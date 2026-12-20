/* LabGrid.run("name", [prompt | [prompt, script]...], {frames, view}): many prompts photographed in the lab, 14 to a page
   (two columns of wide frames), saved through the test server's /save. Progress: LabGrid.done / .issues. Needs lab_sweep.js. */
window.LabGrid = (function () {
  var self = { done: 0, total: 0, issues: {}, busy: false, ms: 0 }, wait = window.labWait;
  function drawn() { return new Promise(function (r) { requestAnimationFrame(function () { requestAnimationFrame(r); }); }); }
  self.run = async function (name, list, o) {
    o = o || {}; var fr = o.frames || [0.2, 0.5, 0.8], W = o.w || 240, H = o.h || 170, per = o.per || 14, c = document.getElementById("unity-canvas"), sl = document.getElementById("frame-slider");
    self.busy = true; self.done = 0; self.total = list.length; self.issues = {};
    for (var i = 0; i < list.length; i += per) {
      var out = document.createElement("canvas"); out.width = 2 * W * fr.length + 8; out.height = (per / 2) * (H + 13);
      var g = out.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, out.width, out.height); g.font = "11px sans-serif";
      for (var j = i; j < Math.min(list.length, i + per); j++) {
        var it = [].concat(list[j]), t0 = performance.now(), x0 = ((j - i) % 2) * (W * fr.length + 8), y0 = Math.floor((j - i) / 2) * (H + 13), one;
        try { one = await LabSweep.one(it[0], it[1] || null, 0.05); } catch (e) { one = { error: String(e), issues: [] }; }
        g.fillStyle = "#000"; g.fillText(it[0] + " | " + String(one.script).replace(/\n/g, " / ").slice(0, 90), x0 + 2, y0 + 10);
        if (one.error || one.issues.length) self.issues[it[0]] = one.error || one.issues.join("; ");
        if (one.plan) {
          if (o.view) { document.querySelector('#view-row button[data-view="' + o.view + '"]').click(); await wait(700); }
          for (var k = 0; k < fr.length; k++) {
            // live: as a visitor sees it, from the start, never skipping a frame (a skipped one loses the steps between).
            if (o.live) { if (!k) document.getElementById("run-script-button").click(); var want = fr[k] * (one.frames - 1), till = performance.now() + 15000; if (!k) { await wait(250); while (+sl.value > want && performance.now() < till) await wait(10); } while (+sl.value < want && performance.now() < till) await wait(8); }
            else { sl.value = Math.round(fr[k] * (one.frames - 1)); sl.dispatchEvent(new Event("input")); await wait(k ? 60 : 250); await drawn(); }
            await new Promise(function (q) { var tries = 0; requestAnimationFrame(function shot() { if (!self.probe) { self.probe = document.createElement("canvas"); self.probe.width = self.probe.height = 4; } var pg = self.probe.getContext("2d", { willReadFrequently: true }); pg.clearRect(0, 0, 4, 4); pg.drawImage(c, 0, 0, 4, 4); if (!pg.getImageData(1, 1, 1, 1).data[3] && tries++ < 60) { requestAnimationFrame(shot); return; } var h = c.height * (o.crop || 1), w = Math.min(c.width, h * W / H); h = w * H / W; g.drawImage(c, (c.width - w) / 2, (c.height - h) / 2, w, h, x0 + k * W, y0 + 13, W - 1, H); q(); }); });
          }
          if (!o.live) sl.dispatchEvent(new Event("change"));
        }
        self.done = j + 1; self.ms = performance.now() - t0;
      }
      await LabSweep.save(out, name + String(Math.floor(i / per)).padStart(2, "0") + ".jpg");
    }
    self.busy = false;
  };
  return self;
})();
/* LabTrack("prompt", rows): the sampled path of the hips and both feet as a table; LabPlan("prompt"): the plan itself. */
window.LabPlan = async function (t) {
  if (!window.labFit) { window.labFit = CogniGear.fit; CogniGear.fit = function (i, s, o) { window.labSamples = s; window.labOpts = o; return labFit(i, s, o); }; }
  var a = await LabSweep.one(t, null, 0.05); return a.plan && a.plan.plan;
};
window.LabTrack = async function (t, n) {
  await LabPlan(t); var m = labSamples.length, k = Math.ceil(m / (n || 12));
  return t + " | " + (labOpts && labOpts.script) + "\n" + labSamples.filter(function (q, i) { return i % k === 0; }).map(function (q) { return [q.t].concat(q.Pelvis, q.RightFoot, q.LeftFoot).map(function (v) { return +v.toFixed(2); }).join(" "); }).join("\n");
};
