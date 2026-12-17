/* Runs a list of prompts in motion-lab.html and records what Unity measured (paste into the console, or
   import it there). LabSweep.run(["tennis forehand", ...]) then read LabSweep.results. Nothing calls the AI. */
// Timers in a worker: a browser slows a page's own timers to one a second or less when nobody is looking at it.
window.labWait = window.labWait || (function () {
  var w = new Worker(URL.createObjectURL(new Blob(["onmessage=function(e){setTimeout(function(){postMessage(e.data[0])},e.data[1])}"]))), n = 0, due = {};
  w.onmessage = function (e) { var f = due[e.data]; delete due[e.data]; f(); };
  return function (ms) { return new Promise(function (r) { due[++n] = r; w.postMessage([n, ms]); }); };
})();
window.LabSweep = (function () {
  var $ = function (id) { return document.getElementById(id); }, self = { results: [], busy: false, last: null };
  var cur = null;
  CogniEngine.on("planned", function (r) { if (cur) { cur.plan = r; cur.issues = r.validation.issues.slice(); } });
  CogniEngine.on("contact", function (a) { if (cur && cur.plan) cur.events.push({ kind: a.kind, prop: a.prop, by: a.by, cm: +(a.miss * 100).toFixed(1), h: a.height == null ? null : +(a.height * 100).toFixed(1), d: a.d }); });
  var wait = window.labWait;
  self.one = async function (text, script, seconds) {
    script = script || CogniPack.resolveLocal(text);
    cur = { text: text, script: script, events: [], issues: [] };
    self.last = cur;
    if (!script) { cur.error = "no route"; return cur; }
    $("motion-prompt").value = text; $("motion-script").value = script; $("run-script-button").click();
    for (var i = 0; i < 60 && !cur.plan; i++) await wait(100);
    if (!cur.plan) { cur.error = $("motion-status").textContent; return cur; }
    await wait(300);
    var total = +$("frame-slider").max + 1, fps = +$("fps-input").value || 24;
    cur.seconds = total / fps; cur.fps = fps; cur.frames = total;
    var until = performance.now() + (seconds || cur.seconds + 0.4) * 1000, zs = [];
    // What the viewer sees: the athlete, and the target when the drill has one, must stay in the picture (the camera
    // takes a second to get there).
    var seen = 0, hidden = 0, lost = 0, began = performance.now(), inside = function (v) { return v[2] > 0 && v[0] > 0.01 && v[0] < 0.99 && v[1] > 0.01 && v[1] < 0.99; };
    while (performance.now() < until) {
      var st = await CogniEngine.state(), v = st.athlete.view; zs.push([st.athlete.p[0], st.athlete.p[2]]);
      if (v && performance.now() - began > 900) { seen++; if (!inside(v.head)) lost++; if (cur.plan.plan.look && !(v.target && inside(v.target))) hidden++; }
      await wait(60);
    }
    if (seen > 3 && lost / seen > 0.2) cur.issues.push("the athlete is out of the picture " + Math.round(100 * lost / seen) + "% of the time");
    if (seen > 3 && hidden / seen > 0.2) cur.issues.push("the target is out of the picture " + Math.round(100 * hidden / seen) + "% of the time");
    cur.travel = +Math.max.apply(null, zs.map(function (p) { return Math.hypot(p[0], p[1]); })).toFixed(2);
    cur.equip = CogniPack.equipmentFor(text + " " + script, script).map(function (e) { return e.prop + ":" + e.role + (e.by ? "/" + e.by : ""); }).join(" ");
    return cur;
  };
  self.fps = async function () { var n = 0, on = true; (function f() { n++; if (on) requestAnimationFrame(f); })(); await wait(3000); on = false; return n / 3; };
  self.run = async function (list) {
    self.busy = true; self.results = [];
    for (var i = 0; i < list.length; i++) { var t = [].concat(list[i]); try { self.results.push(await self.one(t[0], t[1], t[2])); } catch (e) { self.results.push({ text: t[0], error: String(e), events: [], issues: [] }); } }
    self.busy = false;
  };
  /* Every implement against its sport's rules: [longest side, next side] in metres, and how far off it may be. */
  var RULES = { tennis_racket: [0.685, 0.26], badminton_racket: [0.67, 0.20], squash_racket: [0.685, 0.215], racquetball_racket: [0.559, 0.24], pickleball_paddle: [0.40, 0.195], table_tennis_paddle: [0.255, 0.15],
    baseball_bat: [0.864, 0.066], softball_bat: [0.864, 0.057], cricket_bat: [0.90, 0.108], golf_club: [0.97, 0.095], golf_driver: [1.15, 0.12], golf_putter: [0.88, 0.1], hockey_stick: [1.45, 0.3], field_hockey_stick: [0.93, 0.11],
    lacrosse_stick: [1.04, 0.17], hurley: [0.90, 0.13], javelin: [2.6, 0.033], barbell: [2.2, 0.45], cue_stick: [1.47, 0.03], soccer_ball: [0.22, 0.22], basketball: [0.242, 0.242], volleyball: [0.21, 0.21], tennis_ball: [0.067, 0.067],
    baseball: [0.074, 0.074], softball: [0.097, 0.097], cricket_ball: [0.072, 0.072], golf_ball: [0.0427, 0.0427], american_football: [0.28, 0.17], rugby_ball: [0.29, 0.19], hockey_puck: [0.0762, 0.0762], shuttlecock: [0.09, 0.066],
    lacrosse_ball: [0.064, 0.064], table_tennis_ball: [0.04, 0.04], squash_ball: [0.04, 0.04], pickleball: [0.074, 0.074], handball: [0.19, 0.19], bowling_ball: [0.218, 0.218], shot_put: [0.12, 0.12], discus: [0.22, 0.22], frisbee: [0.27, 0.27] };
  self.gear = async function () {
    var z = (await CogniEngine.query("sizes", {})).sizes, out = [];
    Object.keys(RULES).forEach(function (id) {
      if (!z[id]) { out.push(id + ": not built"); return; }
      var got = z[id].slice().sort(function (a, b) { return b - a; });
      RULES[id].forEach(function (w, i) { if (Math.abs(got[i] - w) > Math.max(0.012, w * 0.08)) out.push(id + " is " + (got[i] * 100).toFixed(1) + " cm " + (i ? "wide" : "long") + ", should be " + (w * 100).toFixed(1)); });
    });
    return out;
  };
  /* Everything wrong in the last run: failed prompts, broken scene rules, contacts more than 1.2 cm off. */
  self.bad = function () {
    return self.results.map(function (r) {
      var w = r.issues.slice(); if (r.error) w.push(r.error);
      r.events.forEach(function (e) { if (e.cm > 1.2) w.push(e.kind + " of " + e.prop + " " + e.cm + " cm off"); });
      return w.length ? r.text + ": " + w.filter(function (x, i) { return w.indexOf(x) === i; }).join("; ") : null;
    }).filter(Boolean);
  };
  self.table = function () {
    return self.results.map(function (r) {
      var ev = {};
      r.events.forEach(function (e) { var k = e.kind + "(" + e.prop + (e.by ? " by " + e.by : "") + ")"; if (!ev[k] || e.cm > ev[k].cm) ev[k] = e; });
      return r.text + " | " + (r.error ? "ERROR " + r.error : Object.keys(ev).map(function (k) { return k + " " + ev[k].cm + "cm" + (ev[k].h == null ? "" : " h" + ev[k].h); }).join("; ") + " | travel " + r.travel + " | " + r.issues.join("; "));
    }).join("\n");
  };
  return self;
})();
/* LabSweep.sheet([[prompt, script?], ...], [frame offsets from contact], "front"): a contact sheet of real frames,
   returned as a canvas (close: how tightly to crop around the athlete). */
LabSweep.sheet = async function (list, frames, view, crop) {
  var c = document.getElementById("unity-canvas"), W = 300, H = 300, o = document.createElement("canvas"), wait = window.labWait;
  o.width = W * frames.length; o.height = (H + 14) * list.length;
  var g = o.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, o.width, o.height); g.font = "12px sans-serif"; crop = crop || 0.8;
  for (var r = 0; r < list.length; r++) {
    var it = [].concat(list[r]), one = await LabSweep.one(it[0], it[1] || null, 0.5);
    if (!one.plan) { g.fillStyle = "#000"; g.fillText(it[0] + ": " + one.error, 3, r * (H + 14) + 11); continue; }
    if (view) document.querySelector('#view-row button[data-view="' + view + '"]').click();
    await wait(1200);
    var key = one.plan.plan.steps.filter(function (x) { return x.by || x.op === "grab" && x.t > 0 || x.op === "fly" && !x.keep; }).pop();
    var tot = one.frames, hf = key ? key.t * one.fps : tot / 2, sl = document.getElementById("frame-slider");
    for (var i = 0; i < frames.length; i++) {
      var f = Math.max(0, Math.min(tot - 1, typeof frames[i] === "string" ? Math.round(parseFloat(frames[i]) * tot) : Math.round(hf) + frames[i]));
      for (var k = 0; k < 2; k++) { sl.value = f; sl.dispatchEvent(new Event("input")); await wait(i ? 150 : 350); }
      var s = c.height * crop;
      await new Promise(function (q) { requestAnimationFrame(function () { g.drawImage(c, (c.width - s) / 2, (c.height - s) / 2, s, s, i * W, r * (H + 14) + 14, W, H); q(); }); });
      g.fillStyle = "#000"; g.fillText((i ? "" : it[0] + "  ") + "f" + f + (typeof frames[i] === "number" ? " (" + (frames[i] >= 0 ? "+" : "") + frames[i] + ")" : ""), i * W + 3, r * (H + 14) + 11);
    }
    sl.dispatchEvent(new Event("change"));
  }
  return o;
};
LabSweep.save = async function (canvas, name) { var b = await new Promise(function (r) { canvas.toBlob(r, "image/jpeg", 0.85); }); return (await fetch("/save?name=" + name, { method: "POST", body: b })).text(); };
