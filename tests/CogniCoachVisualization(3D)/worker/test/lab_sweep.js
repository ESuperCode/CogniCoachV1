/* Runs a list of prompts in motion-lab.html and records what Unity measured (paste into the console, or
   import it there). LabSweep.run(["tennis forehand", ...]) then read LabSweep.results. Nothing calls the AI. */
window.LabSweep = (function () {
  var $ = function (id) { return document.getElementById(id); }, self = { results: [], busy: false, last: null };
  var cur = null;
  CogniEngine.on("planned", function (r) { if (cur) { cur.plan = r; cur.issues = r.validation.issues.slice(); } });
  CogniEngine.on("contact", function (a) { if (cur && cur.plan) cur.events.push({ kind: a.kind, prop: a.prop, by: a.by, cm: +(a.miss * 100).toFixed(1), h: a.height == null ? null : +(a.height * 100).toFixed(1), d: a.d }); });
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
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
    while (performance.now() < until) { var st = await CogniEngine.state(); zs.push([st.athlete.p[0], st.athlete.p[2]]); await wait(60); }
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
  var c = document.getElementById("unity-canvas"), W = 300, H = 300, o = document.createElement("canvas"), wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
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
