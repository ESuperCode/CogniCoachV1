/* Equipment that is worn, ridden or stood on, the scenery of each sport, and hand props Unity does not have itself.
   Everything is data: shapes (box, rod, ball, torus, disc, cone, grid, loft, wheel) on an anchor of the body, which
   Unity's GearRig builds and moves. Ridden gear is FITTED: it is given the body's measured positions through the clip
   (feet, hands, hips) and puts its pedals under the feet, its bars in the hands and its wheels on the ground.
   Metres and degrees; the athlete faces +Z, the right hand is +X. */
(function (root) {
  "use strict";
  var DT = 0.04, WATERLINE = 0.3;
  var BLK = "#16181C", STEEL = "#B9C0C8", WHITE = "#F4F6F8", RED = "#D2342C", BLUE = "#2463C4", YEL = "#F2C230", GRN = "#2E8B57", ORG = "#EE7B22", WOOD = "#B98A55", DARK = "#2B2F36", BROWN = "#6B4527", ICE = "#DDEBF3", SNOW = "#F3F7FB", SAND = "#DCC38F", WATER = "#2F8FBF", LEATHER = "#7A4A25";
  function num(x) { return Math.round(x * 1e4) / 1e4; }
  function part(sh, on, p, s, c, o) { var d = { sh: sh, on: on, p: p.map(num), s: s.map(num), c: c }; for (var k in o || {}) d[k] = o[k]; return d; }
  function box(on, p, s, c, o) { return part("box", on, p, s, c, o); }
  function ball(on, p, s, c, o) { return part("ball", on, p, [].concat(s), c, o); }
  function rod(on, pts, r, c, o) { return part("rod", on, [0, 0, 0], [r], c, Object.assign({ pts: [].concat.apply([], pts).map(num) }, o)); }
  function disc(on, p, r, h, c, o) { return part("disc", on, p, [r, h], c, o); }
  function torus(on, p, r, t, c, o) { return part("torus", on, p, [r, t], c, o); }
  function cone(on, p, r0, r1, h, c, o) { return part("cone", on, p, [r0, r1, h], c, o); }
  function wheel(on, p, r, w, c, o) { return part("wheel", on, p, [r, w], c || BLK, o); }
  function loft(on, p, rows, c, o) { return part("loft", on, p, [], c, Object.assign({ pts: [].concat.apply([], rows).map(num) }, o)); }
  function grid(on, p, rows, c, o) { return part("grid", on, p, [], c, Object.assign({ cols: rows[0].length / 3, pts: [].concat.apply([], rows).map(num) }, o)); }
  function link(on, p, to, q, r, c, o) { return Object.assign({ on: on, p: p.map(num), to: to, q: q.map(num), s: [r], c: c }, o); }
  function node(n, on, p, o) { return Object.assign({ n: n, on: on, p: p.map(num) }, o); }
  function STONE() { return par([loft("", [0, 0, 0], [[0, 0.1, 0.1, 0], [0.03, 0.14, 0.14, 0], [0.085, 0.14, 0.14, 0], [0.114, 0.1, 0.1, 0]], "#7C8288", { sm: 0.8 }), disc("", [0, 0.116, 0], 0.1, 0.008, RED), rod("", [[0, 0.12, -0.05], [0, 0.155, -0.04], [0, 0.155, 0.06]], 0.012, RED)], "cst"); }
  function par(list, n) { list.forEach(function (d) { d.par = n; delete d.on; }); return list; }
  function both(fn) { return fn("r", 1).concat(fn("l", -1)); }
  function lerp(a, b, u) { return a + (b - a) * u; }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }

  // ------------------------------------------------------------------------------------------------ measuring the body
  // c: what a fit function works with. Every y it sees already includes the lift given so far.
  function context(samples, opts) {
    var last = samples[samples.length - 1].t, base = 0, curve = null, shift = null, side = null, c = { s: samples, last: last, opts: opts || {}, parts: [], script: (opts && opts.script) || "" };
    function up(t) { return base + (curve ? curve(t) : 0); }
    function pt(q, k) { var v = q[k]; return [v[0] + (side ? side[Math.min(side.length - 1, Math.round(q.t / DT))] : 0), v[1] + up(q.t), v[2] + (shift ? shift[Math.min(shift.length - 1, Math.round(q.t / DT))] : 0)]; }
    c.pt = pt;
    c.mid = function (q) { var r = pt(q, "RightFoot"), l = pt(q, "LeftFoot"); return [(r[0] + l[0]) / 2, (r[1] + l[1]) / 2, (r[2] + l[2]) / 2]; };
    c.hands = function (q) { var r = pt(q, "RightHand"), l = pt(q, "LeftHand"); return [(r[0] + l[0]) / 2, (r[1] + l[1]) / 2, (r[2] + l[2]) / 2]; };
    c.at = function (t) { var b = samples[0]; for (var i = 0; i < samples.length; i++) if (Math.abs(samples[i].t - t) < Math.abs(b.t - t)) b = samples[i]; return b; };
    // The middle value of each coordinate over the clip.
    c.med = function (fn, from) { var v = samples.filter(function (q) { return q.t >= (from || 0); }).map(fn); return [0, 1, 2].map(function (k) { var a = v.map(function (x) { return x[k]; }).sort(function (p, q) { return p - q; }); return a[Math.floor(a.length / 2)]; }); };
    c.min = function (fn) { return Math.min.apply(null, samples.map(fn)); }; c.max = function (fn) { return Math.max.apply(null, samples.map(fn)); };
    c.raise = function (y) { base += y; };
    c.curve = function (fn) { curve = fn; };
    c.up = up;
    // How far forward the body is carried (over a box, or held back on a belt): fn(sample, t) in time order.
    c.slide = function (fn) { var o = []; for (var t = 0; t <= last + DT; t += DT) o.push(num(fn(c.at(Math.min(t, last)), t))); shift = o; };
    c.slid = function () { return shift; };
    // The same to the right (round a pole).
    c.sway = function (fn) { var o = []; for (var t = 0; t <= last + DT; t += DT) o.push(num(fn(c.at(Math.min(t, last)), t))); side = o; }; c.swayed = function () { return side; };
    // When the lines whose moves match are played: [[from, to], ...]. Without line times: all the time.
    c.windows = function (re) { var ls = c.opts.lines || [], t0 = 0, out = []; ls.forEach(function (l, i) { var t1 = i === ls.length - 1 ? last : t0 + (+l.seconds || 0); if (Object.keys(l.parts || {}).some(function (k) { return re.test(l.parts[k]); })) { var p = out[out.length - 1]; if (p && Math.abs(p[1] - t0) < 0.01) p[1] = t1; else out.push([t0, t1]); } t0 = t1; }); return out.length ? out : [[0, last]]; };
    // Only the lines that really play it (windows() falls back to the whole clip, which is wrong for "if it happens").
    c.only = function (re) { var ls = c.opts.lines || []; if (!ls.length) return re.test(c.script || "") ? [[0, last]] : []; var w = c.windows(re); return ls.some(function (l) { return Object.keys(l.parts || {}).some(function (k) { return re.test(l.parts[k]); }); }) ? w : []; };
    // Keeps a point of the body (the hands on a bar, the hips on a seat) at one height, and the hands at one place.
    c.pin = function (k, y, re) {
      var w = c.windows(re), share = function (t) { var m = 0; w.forEach(function (a) { var v = Math.min(a[0] <= 0.01 ? 1 : clamp((t - a[0] + 0.25) / 0.3, 0, 1), a[1] >= last - 0.06 ? 1 : clamp((a[1] + 0.25 - t) / 0.3, 0, 1)); m = Math.max(m, v); }); return m * m * (3 - 2 * m); };
      var zs = samples.filter(function (q) { return share(q.t) > 0.95; }).map(function (q) { return raw(q, k)[2]; }).sort(function (a, b) { return a - b; }), z = zs.length ? zs[Math.floor(zs.length / 2)] : 0, r0 = base;
      c.slide(function (q, t) { return (z - raw(q, k)[2]) * share(t); });
      curve = function (t) { return (y - r0 - raw(between(t), k)[1]) * share(t); };
      c.held = [0, y, z];
    };
    function between(t) { for (var i = 1; i < samples.length; i++) if (samples[i].t >= t) { var a = samples[i - 1], b = samples[i], u = clamp((t - a.t) / Math.max(1e-4, b.t - a.t), 0, 1), o = { t: t }; ["Pelvis", "LeftHand", "RightHand", "LeftFoot", "RightFoot"].forEach(function (k) { o[k] = [0, 1, 2].map(function (j) { return a[k][j] + (b[k][j] - a[k][j]) * u; }); }); return o; } return samples[samples.length - 1]; }
    c.add = function () { for (var i = 0; i < arguments.length; i++) c.parts = c.parts.concat(arguments[i]); };
    // A path of [x, y, z, pitch, yaw, roll] values through the clip, for a part on the "world" anchor.
    c.track = function (fn) { var out = [DT]; for (var t = 0; t <= last + DT; t += DT) { var v = fn(c.at(Math.min(t, last)), t); for (var k = 0; k < 6; k++) out.push(num(v[k] || 0)); } return out; };
    c.lift = function () { var out = []; for (var t = 0; t <= last + DT; t += DT) out.push(num(up(Math.min(t, last)))); return out; };
    return c;
  }
  function has(c, re) { return re.test(c.script); }

  // ------------------------------------------------------------------------------------------------ on the body
  function shoe(s, c, h) { return [box(s + "foot", [0, 0.055, 0.0], [0.105, 0.1, 0.29, 0.04], c), box(s + "foot", [0, 0.13, -0.06], [0.1, h || 0.12, 0.13, 0.04], c)]; }
  function shell(c, vis) { return [ball("head", [0, 0.035, -0.005], [0.108, 0.105, 0.132], c, { sm: 0.8 })].concat(vis || []); }
  // The arrow: on the string while it is drawn, away at the release, in the target's middle 18 m off. Then the next one.
  function arrowFlight(c) {
    if (!/archery_(shot|draw)/.test(c.script)) return;
    var R = c.opts.left ? "Left" : "Right", O = c.opts.left ? "Right" : "Left", go = -1, from = null, still = 0, last = null, TZ = 17.7, TY = 1.3, V = 55;
    var gap = function (q) { var a = c.pt(q, R + "Hand"), b = c.pt(q, O + "Hand"); return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); };
    c.add([node("arrow", "world", [0, 0, 0], { track: c.track(function (q, t) {
      var a = c.pt(q, R + "Hand"), b = c.pt(q, O + "Hand"), g = gap(q), v = last ? Math.hypot(a[0] - last[0], a[1] - last[1], a[2] - last[2]) / DT : 0; last = a;
      if (go < 0) { if (v < 0.5 && g > 0.7) still += DT; else { if (still > 0.2 && v > 0.9) { go = t; } else if (g < 0.6) still = 0; } }
      else if (g < 0.5 && t - go > 0.6) { go = -1; still = 0; }
      var p = [b[0], b[1], b[2] + 0.12], T = (TZ - b[2]) / V;
      if (go < 0) { // nock at the string hand, or (nothing drawn yet) on the resting string
        return [b[0], b[1] + 0.02, Math.max(a[2] < b[2] - 0.15 ? a[2] + 0.05 : b[2] - 0.2, b[2] - 0.75), 0, 0, 0]; }
      if (!from || t === go) from = p;
      var u = t - go, vy = (TY - from[1] + 4.9 * T * T) / T; if (u >= T) return [0, TY, TZ - 0.62, 0, 0, 0];
      return [from[0] * (1 - u / T), from[1] + vy * u - 4.9 * u * u, from[2] + V * u - 0.7, -Math.atan2(vy - 9.8 * u, V) * 57.3, 0, 0]; }) })]);
    c.add(par([rod("", [[0, 0, 0], [0, 0, 0.76]], 0.004, DARK), cone("", [0, 0, 0.76], 0.006, 0.001, 0.03, STEEL, { r: [90, 0, 0] }), box("", [0, 0.012, 0.05], [0.002, 0.022, 0.06, 0.001], YEL), box("", [0.01, -0.006, 0.05], [0.022, 0.002, 0.06, 0.001], RED)], "arrow"));
  }
  var WEAR = {
    bike_helmet: function () { return shell(WHITE, [box("head", [0, 0.11, -0.04], [0.03, 0.02, 0.2, 0.008], RED), box("head", [0.045, 0.1, -0.04], [0.025, 0.02, 0.19, 0.008], RED), box("head", [-0.045, 0.1, -0.04], [0.025, 0.02, 0.19, 0.008], RED)]); },
    skate_helmet: function () { return shell(BLK, [box("head", [0, 0.045, 0.13], [0.13, 0.012, 0.05, 0.005], BLK)]); },
    kayak_helmet: function () { return shell(YEL, [box("head", [0.105, -0.02, 0], [0.02, 0.09, 0.11, 0.01], YEL), box("head", [-0.105, -0.02, 0], [0.02, 0.09, 0.11, 0.01], YEL)]); },
    ski_helmet: function () { return shell(RED, [box("head", [0, 0.01, 0.1], [0.17, 0.075, 0.06, 0.03], "#1B2A3A", { sm: 0.95 })]); },
    full_helmet: function () { return [ball("head", [0, 0.0, 0.0], [0.125, 0.145, 0.15], BLUE, { sm: 0.9 }), box("head", [0, 0.015, 0.105], [0.19, 0.08, 0.09, 0.035], "#101418", { sm: 0.98 }), box("head", [0, -0.085, 0.09], [0.15, 0.06, 0.1, 0.03], WHITE)]; },
    fencing_mask: function () { return [ball("head", [0, 0, 0.012], [0.118, 0.142, 0.135], "#3A3F46", { sm: 0.3 }), box("head", [0, -0.14, 0.05], [0.16, 0.09, 0.1, 0.03], WHITE), ball("head", [0, 0.03, -0.035], [0.12, 0.125, 0.11], WHITE), box("chest", [0, 0.28, 0.0], [0.37, 0.4, 0.25, 0.11], WHITE, { sm: 0.2 })]; },
    kendo_gear: function () { return [ball("head", [0, 0.0, 0.0], [0.118, 0.14, 0.135], "#1D2740", { sm: 0.2 })].concat([-0.06, -0.03, 0, 0.03, 0.06, 0.09].map(function (y) { return box("head", [0, y - 0.02, 0.128], [0.14, 0.008, 0.02, 0.003], STEEL, { mt: 0.8 }); }), [box("head", [0, 0.0, 0.135], [0.01, 0.2, 0.02, 0.003], STEEL, { mt: 0.8 }), box("head", [0.12, -0.12, 0], [0.12, 0.02, 0.18, 0.008], "#1D2740", { r: [0, 0, -35] }), box("head", [-0.12, -0.12, 0], [0.12, 0.02, 0.18, 0.008], "#1D2740", { r: [0, 0, 35] }), box("chest", [0, 0.22, 0.02], [0.35, 0.34, 0.27, 0.1], "#1A1A1E", { sm: 0.85 }), box("pelvis", [0, -0.08, 0.13], [0.3, 0.22, 0.03, 0.01], "#1D2740")]); },
    head_guard: function () { return [ball("head", [0, 0.03, -0.02], [0.115, 0.12, 0.13], RED, { sm: 0.5 }), box("head", [0.1, -0.03, 0.02], [0.04, 0.1, 0.12, 0.02], RED), box("head", [-0.1, -0.03, 0.02], [0.04, 0.1, 0.12, 0.02], RED)]; },
    batting_helmet: function () { return shell("#1E3F7A", [box("head", [0, 0.05, 0.14], [0.16, 0.012, 0.09, 0.005], "#1E3F7A"), box("head", [0.1, -0.03, 0.0], [0.02, 0.1, 0.1, 0.01], "#1E3F7A")]); },
    cricket_helmet: function () { return shell("#1E3F7A", [box("head", [0, 0.05, 0.14], [0.17, 0.012, 0.08, 0.005], "#1E3F7A")].concat([-0.08, -0.045, -0.01].map(function (y) { return box("head", [0, y, 0.14], [0.15, 0.007, 0.03, 0.003], STEEL, { mt: 0.8 }); }))); },
    hockey_helmet: function () { return shell(BLK, [box("head", [0, 0.0, 0.125], [0.17, 0.08, 0.02, 0.01], "#A9C4D6", { al: 0.45 })]); },
    football_helmet: function () { return [ball("head", [0, 0.025, -0.01], [0.13, 0.135, 0.155], RED, { sm: 0.9 })].concat([-0.03, -0.065, -0.1].map(function (y) { return box("head", [0, y, 0.155], [0.16, 0.01, 0.02, 0.004], WHITE); }), [box("chest", [0, 0.44, 0], [0.5, 0.16, 0.3, 0.07], WHITE)]); },
    riding_helmet: function () { return shell("#1A1A1E", [box("head", [0, 0.045, 0.13], [0.15, 0.012, 0.08, 0.005], "#1A1A1E")]); },
    cowboy_hat: function () { return [disc("head", [0, 0.085, 0], 0.2, 0.012, "#C9A36B"), cone("head", [0, 0.09, 0], 0.105, 0.085, 0.11, "#C9A36B")]; },
    swim_cap: function () { return [ball("head", [0, 0.03, -0.012], [0.099, 0.103, 0.12], YEL, { sm: 0.85 }), box("head", [0.035, 0.008, 0.105], [0.05, 0.03, 0.02, 0.01], "#16324A", { sm: 0.95 }), box("head", [-0.035, 0.008, 0.105], [0.05, 0.03, 0.02, 0.01], "#16324A", { sm: 0.95 })]; },
    blindfold: function () { return [box("head", [0, 0.012, 0.02], [0.2, 0.06, 0.2, 0.06], BLK, { sm: 0.1 })]; },
    ear_defenders: function () { return [torus("head", [0, 0.03, 0], 0.115, 0.009, BLK, { r: [90, 0, 0] }), ball("head", [0.102, -0.005, 0], [0.03, 0.045, 0.035], RED), ball("head", [-0.102, -0.005, 0], [0.03, 0.045, 0.035], RED), box("head", [0, 0.015, 0.1], [0.15, 0.04, 0.03, 0.012], "#F0B429", { al: 0.6 })]; },
    boxing_gloves: function () { return both(function (s) { return [ball(s + "hand", [0, -0.03, 0.01], [0.07, 0.095, 0.082], RED, { sm: 0.75 }), ball(s + "hand", [s === "r" ? -0.055 : 0.055, -0.01, 0.03], [0.028, 0.055, 0.03], RED, { sm: 0.75 }), box(s + "fore", [0, -0.235, 0], [0.1, 0.08, 0.1, 0.04], WHITE)]; }); },
    mma_gloves: function () { return both(function (s) { return [ball(s + "hand", [0, -0.015, 0.012], [0.052, 0.062, 0.05], BLK), box(s + "fore", [0, -0.25, 0], [0.08, 0.05, 0.08, 0.03], RED)]; }); },
    padded_gloves: function () { return both(function (s) { return [box(s + "hand", [0, -0.01, 0.005], [0.11, 0.15, 0.1, 0.035], DARK), box(s + "fore", [0, -0.21, 0], [0.12, 0.13, 0.12, 0.04], RED)]; }); },
    keeper_gloves: function () { return both(function (s) { return [box(s + "hand", [0, -0.05, 0], [0.12, 0.19, 0.06, 0.028], GRN), box(s + "fore", [0, -0.25, 0], [0.09, 0.06, 0.09, 0.03], WHITE)]; }); },
    fielding_glove: function (c) { var s = c.opts.left ? "r" : "l"; return [ball(s + "hand", [0, -0.07, 0.02], [0.12, 0.15, 0.05], LEATHER, { sm: 0.3 }), ball(s + "hand", [s === "r" ? -0.1 : 0.1, -0.04, 0.03], [0.04, 0.09, 0.035], LEATHER, { sm: 0.3 })]; },
    batting_pads: function () { return both(function (s) { return [box(s + "shin", [0, -0.2, 0.065], [0.15, 0.5, 0.06, 0.03], WHITE, { sm: 0.3 })].concat([-0.35, -0.2, -0.05].map(function (y) { return box(s + "shin", [0, y, 0.06], [0.158, 0.012, 0.075, 0.005], "#C9CED4"); }), [box(s + "thigh", [0, -0.38, 0.06], [0.15, 0.13, 0.06, 0.03], WHITE)]); }); },
    // Studs under the shoe: front and heel, as on a molded football boot.
    cleats: function () { return both(function (s) { return [[-0.03, 0.1], [0.03, 0.1], [-0.035, 0.05], [0.035, 0.05], [0, 0.075], [-0.028, -0.07], [0.028, -0.07]].map(function (q) { return cone(s + "foot", [q[0], -0.012, q[1]], 0.005, 0.008, 0.013, "#1A1C20"); }); }); },
    // Sprint spikes: a stiff plate with pins under the forefoot only.
    track_spikes: function () { return both(function (s) { return [[-0.03, 0.09], [0.03, 0.09], [-0.035, 0.045], [0.035, 0.045], [0, 0.12], [0, 0.03]].map(function (q) { return cone(s + "foot", [q[0], -0.01, q[1]], 0.0015, 0.004, 0.01, STEEL); }); }); },
    shin_guards: function () { return both(function (s) { return [box(s + "shin", [0, -0.22, 0.05], [0.1, 0.28, 0.04, 0.02], WHITE)]; }); },
    knee_pads: function () { return both(function (s) { return [box(s + "shin", [0, 0, 0.045], [0.13, 0.15, 0.08, 0.035], BLK), box(s + "fore", [0, 0, -0.03], [0.1, 0.12, 0.07, 0.03], BLK)]; }); },
    flag_belt: function () { return [torus("pelvis", [0, 0.07, 0], 0.172, 0.014, BLK), box("pelvis", [0.185, -0.1, 0], [0.012, 0.34, 0.05, 0.004], YEL), box("pelvis", [-0.185, -0.1, 0], [0.012, 0.34, 0.05, 0.004], YEL), box("pelvis", [0, -0.1, -0.15], [0.05, 0.34, 0.012, 0.004], YEL)]; },
    martial_belt: function () { return [torus("pelvis", [0, 0.06, 0], 0.168, 0.02, BLK), box("pelvis", [0.035, -0.06, 0.16], [0.04, 0.22, 0.012, 0.004], BLK, { r: [0, 0, 8] }), box("pelvis", [-0.035, -0.06, 0.16], [0.04, 0.22, 0.012, 0.004], BLK, { r: [0, 0, -8] }), ball("pelvis", [0, 0.06, 0.165], [0.03, 0.025, 0.02], BLK)]; },
    mawashi: function () { return [torus("pelvis", [0, 0.06, 0], 0.17, 0.045, "#23365E", { sm: 0.2 }), box("pelvis", [0, -0.1, 0.06], [0.15, 0.24, 0.2, 0.05], "#23365E", { sm: 0.2 })]; },
    life_jacket: function () { return [box("chest", [0, 0.28, 0], [0.39, 0.36, 0.3, 0.1], ORG, { sm: 0.25 }), box("chest", [0, 0.2, 0.0], [0.4, 0.035, 0.31, 0.015], BLK), box("chest", [0, 0.34, 0.0], [0.4, 0.035, 0.31, 0.015], BLK)]; },
    climbing_harness: function () { return [torus("pelvis", [0, 0.08, 0], 0.168, 0.017, RED), torus("rthigh", [0, -0.09, 0], 0.1, 0.013, RED), torus("lthigh", [0, -0.09, 0], 0.1, 0.013, RED)]; },
    // The pipe at the lips; the dart leaves it at the puff and stays in the target.
    blow_pipe: function (c) {
      var puffs = c.windows(/^blowgun_shot$/).map(function (w) { return w[0] + (w[1] - w[0]) * 0.56; }), Z = 4.07, Y = 1.5;
      c.add([rod("head", [[0, -0.052, 0.1], [0, -0.052, 1.32]], 0.0115, WOOD), cone("head", [0, -0.052, 0.1], 0.02, 0.013, 0.05, DARK, { r: [90, 0, 0] })]);
      if (puffs.length) c.add([node("puff", "world", [0, 0, 0], { track: c.track(function (q, t) {
        var go = puffs.filter(function (p) { return p <= t; }).pop(), h = c.pt(q, "Head"); if (go === undefined) return [0, -0.3, 0, 0, 0, 0];
        var u = clamp((t - go) / 0.12, 0, 1), y0 = h[1] - 0.05, z0 = h[2] + 1.3; return [h[0] * (1 - u), y0 + (Y - y0) * u, z0 + (Z - z0) * u, 0, 0, 0]; }) })].concat(par([rod("", [[0, 0, -0.12], [0, 0, 0]], 0.002, STEEL), cone("", [0, 0, -0.13], 0.011, 0.002, 0.04, YEL, { r: [90, 0, 0] })], "puff")));
    },
    quiver: function (c) { arrowFlight(c); var x = c.opts.left ? -0.2 : 0.2; return [cone("pelvis", [x, -0.28, -0.02], 0.035, 0.05, 0.36, LEATHER)].concat([0, 1, 2].map(function (i) { return rod("pelvis", [[x + i * 0.02 - 0.02, 0.05, -0.02], [x + i * 0.02 - 0.02, 0.2, -0.03]], 0.004, [RED, YEL, WHITE][i]); })); },
    crampons: function () { return both(function (s) { return shoe(s, "#33415C", 0.2).concat([-0.1, 0, 0.1].map(function (z) { return cone(s + "foot", [0, -0.03, z], 0.004, 0.02, 0.03, STEEL); }), [box(s + "foot", [0, 0.0, 0.17], [0.05, 0.01, 0.06, 0.004], STEEL)]); }); },
    ski_boots: function () { return both(function (s) { return shoe(s, DARK, 0.14).concat([box(s + "shin", [0, -0.3, 0], [0.13, 0.2, 0.14, 0.05], DARK)]); }); },
    fins: function () { return both(function (s) { return [box(s + "foot", [0, 0.03, 0.03], [0.11, 0.07, 0.24, 0.03], BLUE), box(s + "foot", [0, 0.01, 0.36], [0.2, 0.015, 0.46, 0.007], BLUE)]; }); },
    harness_rope: function () { return [box("chest", [0, 0.28, 0], [0.38, 0.09, 0.28, 0.04], ORG), node("pullpt", "world", [0, 0.9, -5]), link("chest", [0, 0.28, -0.14], "pullpt", [0, 0, 0], 0.018, "#C9B27A")]; }
  };

  // ------------------------------------------------------------------------------------------------ on the feet
  function poles(c, len, col) {
    var fl = c.opts.floor || 0;
    ["Right", "Left"].forEach(function (S) {
      var s = S[0].toLowerCase(), sign = s === "r" ? 1 : -1;
      c.add([node("tip" + s, "world", [0, 0, 0], { track: c.track(function (q) {
        var h = c.pt(q, S + "Hand"), o = c.pt(q, (S === "Right" ? "Left" : "Right") + "Hand"), hip = c.pt(q, "Pelvis"), y = h[1] - fl - 0.02;
        // Planted under a hand that is in front, trailing behind one that has pushed past the hip, along the body in a tuck.
        var close = Math.abs(h[0] - o[0]) < 0.3 && h[2] - hip[2] > 0.3, a = close ? 78 : lerp(8, 62, clamp((0.45 - (h[2] - hip[2])) / 0.6, 0, 1));
        a = Math.max(a * Math.PI / 180, y < len ? Math.acos(clamp(y / len, -0.2, 1)) : 0);
        return [h[0] + sign * 0.05, h[1] - len * Math.cos(a), h[2] - len * Math.sin(a)];
      }) }), disc("world", [0, 0.07, 0], 0.045, 0.008, col || ORG)]);
      c.parts[c.parts.length - 1].par = "tip" + s;
      c.add([link(s + "hand", [0, 0, 0], "tip" + s, [0, 0, 0], 0.008, STEEL, { mt: 0.8, sm: 0.8 })], cone(s + "hand", [0, -0.03, 0], 0.016, 0.018, 0.12, BLK));
    });
  }
  function skis(len, wid, col, o) {
    o = o || {};
    return function (c) {
      c.raise(0.045);
      c.add(WEAR.ski_boots(), both(function (s) {
        var z = o.back || 0.06, a = s + (o.flat ? "foot" : "ski");
        return [box(a, [0, -0.033, z], [wid, 0.018, len - 0.16, 0.006], col), box(a, [0, -0.012, z + len / 2 - 0.02], [wid * 0.94, 0.014, 0.18, 0.006], col, { r: [-18, 0, 0] }), box(a, [0, -0.014, 0], [wid * 0.8, 0.022, 0.32, 0.008], BLK)]
          .concat(o.twin ? [box(a, [0, -0.014, z - len / 2 + 0.02], [wid * 0.94, 0.014, 0.16, 0.006], col, { r: [18, 0, 0] })] : []);
      }));
      if (o.poles) poles(c, o.poles);
    };
  }
  function skates(kind) {
    return function (c) {
      var h = kind === "roller" ? 0.085 : kind === "inline" ? 0.095 : 0.06, long = kind === "speed" ? 0.42 : 0.29, col = kind === "figure" ? WHITE : kind === "roller" ? "#F0E3D0" : BLK;
      c.raise(h);
      c.add(both(function (s) {
        var a = s + "foot", p = shoe(s, col, kind === "speed" ? 0.06 : 0.17);
        if (kind === "inline") return p.concat([box(a, [0, -0.03, 0], [0.025, 0.05, 0.27, 0.008], STEEL)], [-0.12, -0.04, 0.04, 0.12].map(function (z) { return disc(a, [0, -0.058, z], 0.037, 0.022, ORG, { r: [0, 0, 90], spin: 700 }); }));
        if (kind === "roller") return p.concat([box(a, [0, -0.02, 0], [0.06, 0.02, 0.24, 0.006], STEEL)], [[-0.09, -0.05], [0.09, -0.05], [-0.09, 0.05], [0.09, 0.05]].map(function (q) { return disc(a, [q[1], -0.056, q[0]], 0.029, 0.032, RED, { r: [0, 0, 90], spin: 700 }); }), [ball(a, [0, -0.04, 0.16], 0.025, YEL)]);
        return p.concat([box(a, [0, -0.044, long > 0.3 ? 0.03 : 0], [0.005, 0.032, long, 0.002], STEEL, { mt: 0.9, sm: 0.9 }), box(a, [0, -0.015, 0.08], [0.03, 0.032, 0.05, 0.008], STEEL), box(a, [0, -0.015, -0.08], [0.03, 0.032, 0.04, 0.008], STEEL)]);
      }));
    };
  }
  // Boards under both feet. spins: how the board turns under the rider while the feet are off it.
  function deck(len, wid, thick, col, o) {
    o = o || {};
    return function (c) {
      var lift = thick + (o.wheels ? 0.085 : o.fin ? 0.02 : 0.02) + (o.float || 0), low = c.min(function (q) { return Math.min(c.pt(q, "RightFoot")[1], c.pt(q, "LeftFoot")[1]); });
      c.raise(lift);
      var flip = has(c, /heelflip/) ? -1 : has(c, /kickflip|varial/) ? 1 : 0, shove = has(c, /shove|varial|360_shuv/) ? 180 : 0, t0 = 0, t1 = 0;
      if (flip || shove) {
        var fly = c.s.filter(function (q) { return Math.min(c.pt(q, "RightFoot")[1], c.pt(q, "LeftFoot")[1]) > low + lift + 0.12; });
        if (fly.length) { t0 = fly[0].t; t1 = fly[fly.length - 1].t; }
      }
      // Lying on it to paddle: the board is under the chest, not the feet, until the rider stands up.
      var lying = function (q) { return clamp((0.45 - (q.Head[1] - q.Pelvis[1])) / 0.2, 0, 1); }, flat_ = o.surf && c.s.filter(function (q) { return lying(q) > 0.5; }).length > c.s.length * 0.15;
      if (flat_) c.add([node("deck", "world", [0, 0, 0], { track: c.track(function (q) {
        var u = lying(q), m = c.mid(q), b = c.pt(q, "Chest"), p = c.pt(q, "Pelvis"), r = c.pt(q, "RightFoot"), l = c.pt(q, "LeftFoot"), yaw = o.face ? 0 : Math.atan2(l[0] - r[0], l[2] - r[2]) * 180 / Math.PI;
        return [lerp(m[0], (b[0] + p[0]) / 2, u), low + lift, lerp(m[2], (b[2] + p[2]) / 2 - (len < 1.3 ? 0.05 : 0.2), u), 0, Math.abs(yaw) > 120 || u > 0.5 ? 0 : yaw * (1 - u), 0];
      }) })]);
      else c.add([node("deck", o.face ? "ride" : "board", [0, 0, 0], t1 > t0 ? { track: c.track(function (q, t) { var u = clamp((t - t0) / (t1 - t0), 0, 1); u = u * u * (3 - 2 * u); var e = Math.sin(u * Math.PI); return [0, -0.12 * e, 0, 0, shove * u, 360 * flip * u]; }) } : {})]);
      var y = -thick / 2, b = [];
      if (o.surf) b = [loft("", [0, y, -len / 2], [0, 0.08, 0.25, 0.5, 0.75, 0.92, 1].map(function (u) { var w = Math.sin(Math.PI * Math.pow(u, 0.8)) * 0.5 + 0.08 * (1 - u); return [u * len, Math.max(0.01, wid * Math.min(0.5, w)), Math.max(0.006, thick / 2 * Math.min(1, w * 3)), u > 0.75 ? -(u - 0.75) * 0.5 : 0]; }), col, { r: [90, 0, 0], sm: 0.85 }), box("", [0, y, 0], [0.01, thick + 0.004, len * 0.86, 0.002], o.stripe || RED)].concat([0, 0.09, -0.09].map(function (x) { return box("", [x, y - thick / 2 - 0.05, -len * 0.4 + Math.abs(x)], [0.008, 0.1, 0.08, 0.003], BLK, { r: [20, 0, 0] }); }));
      else b = [box("", [0, y, 0], [wid, thick, len - wid * 0.7, 0.006], col), box("", [0, y + 0.022, len / 2 - wid * 0.22], [wid * 0.92, thick, wid * 0.7, 0.006], col, { r: [-14, 0, 0] }), box("", [0, y + 0.022, -len / 2 + wid * 0.22], [wid * 0.92, thick, wid * 0.7, 0.006], col, { r: [14, 0, 0] })];
      if (o.grip) b.push(box("", [0, 0.0005, 0], [wid * 0.97, 0.002, len - wid * 0.75, 0.001], BLK, { sm: 0.05 }));
      if (o.bind) b.push(box("", [0, 0.012, len * 0.16], [0.25, 0.025, 0.14, 0.01], BLK), box("", [0, 0.012, -len * 0.16], [0.25, 0.025, 0.14, 0.01], BLK));
      if (o.wheels) [1, -1].forEach(function (k) { var z = k * len * 0.28; b.push(box("", [0, y - 0.035, z], [0.16, 0.025, 0.045, 0.008], STEEL, { mt: 0.8 })); [1, -1].forEach(function (x) { b.push(disc("", [x * 0.088, y - 0.05, z], 0.029, 0.034, WHITE, { r: [0, 0, 90], spin: 900 })); }); });
      c.add(par(b, "deck"));
      if (o.after) o.after(c);
    };
  }
  function sail(c) {
    var h = c.med(c.hands), y0 = -h[1] + WATERLINE + 0.12;
    c.add([rod("hands", [[-0.62, y0, 0.02], [-0.7, 0.4, 0.02], [-0.62, 2, 0.02], [-0.42, 3.3, 0.02]], 0.022, DARK), rod("hands", [[-0.7, 0.02, 0.02], [-0.3, 0.0, 0.0], [0.6, 0.0, 0.0], [1.2, 0.04, 0.05]], 0.015, BLK), rod("hands", [[-0.7, 0.02, 0.06], [0, 0.0, 0.34], [0.8, 0.02, 0.28], [1.2, 0.04, 0.05]], 0.015, BLK),
      grid("hands", [0, 0, 0], [[-0.62, y0 + 0.15, 0.03, -0.2, y0 + 0.3, 0.09, 0.3, y0 + 0.5, 0.1], [-0.68, 0.1, 0.03, 0.2, 0.1, 0.2, 1.15, 0.1, 0.1], [-0.66, 1.2, 0.03, 0.05, 1.2, 0.19, 0.85, 1.2, 0.12], [-0.6, 2.2, 0.03, -0.05, 2.25, 0.13, 0.5, 2.3, 0.1], [-0.42, 3.28, 0.03, -0.3, 3.25, 0.04, -0.1, 3.2, 0.05]], "#E9F3FA", { al: 0.45 }),
      grid("hands", [0, 0, 0.004], [[-0.68, 0.5, 0.034, 0.1, 0.5, 0.2, 1.0, 0.5, 0.12], [-0.67, 0.95, 0.034, 0.08, 0.95, 0.2, 0.9, 0.95, 0.125]], RED, { al: 0.5 })]);
  }
  function kite(c) {
    var h = c.med(c.hands), side = c.opts.left ? -1 : 1, K = [side * 5, 8.5, 9], rows = [0, 1, 2].map(function (r) { return [].concat.apply([], [-1, -0.7, -0.35, 0, 0.35, 0.7, 1].map(function (u) { return [u * 2.6, -1.1 * u * u, (r - 1) * 0.75 * (1 - 0.45 * u * u) + 0.1]; })); });
    c.add([node("kite", "world", K, { r: [-35, side * 25, side * -18], bob: [0.5, 0.35, 0, 0.16, 0] })], par([grid("", [0, 0, 0], rows, RED), grid("", [0, 0.01, 0], rows.map(function (r) { return r.slice(6, 15); }), WHITE)], "kite"),
      [rod("hands", [[-0.27, 0, 0], [0.27, 0, 0]], 0.014, BLK), link("hands", [-0.25, 0, 0], "kite", [-2.5, -1.1, 0], 0.006, WHITE), link("hands", [0.25, 0, 0], "kite", [2.5, -1.1, 0], 0.006, WHITE), link("pelvis", [0, 0.05, 0.12], "kite", [0, 0, 0.6], 0.006, ORG)]);
    return h;
  }
  function towed(c) {
    c.add([node("tow", "world", [0, WATERLINE + 1.7, 13.4]), link("hands", [0, 0, 0], "tow", [0, 0, 0], 0.008, YEL), rod("hands", [[-0.15, 0, 0], [0.15, 0, 0]], 0.015, BLK),
      loft("world", [0, WATERLINE + 0.16, 12.6], [[0, 0.95, 0.34, 0], [1.5, 1.05, 0.36, 0], [3.6, 0.95, 0.34, 0.06], [4.8, 0.4, 0.2, 0.22], [5.2, 0.05, 0.04, 0.3]].map(function (r) { return [r[0], r[1], r[2], -r[3]]; }), WHITE, { r: [90, 0, 0], sm: 0.9 }),
      box("world", [0, WATERLINE + 0.34, 14], [1.6, 0.35, 2.4, 0.12], BLUE), box("world", [0, WATERLINE + 0.8, 15.2], [1.5, 0.5, 0.05, 0.02], "#9CC6DD", { al: 0.5, r: [-25, 0, 0] }), rod("world", [[-0.8, WATERLINE + 0.4, 13.6], [-0.7, WATERLINE + 1.7, 13.4], [0.7, WATERLINE + 1.7, 13.4], [0.8, WATERLINE + 0.4, 13.6]], 0.035, STEEL)]);
  }

  // ------------------------------------------------------------------------------------------------ ridden
  // Offsets from the point between the feet, in the rider's own frame when the hips are level.
  function seatOf(c) { return c.med(function (q) { var m = c.mid(q), p = c.pt(q, "Pelvis"); return [0, p[1] - m[1], p[2] - m[2]]; }); }
  function barsOf(c) { return c.med(function (q) { var m = c.mid(q), p = c.hands(q); return [0, p[1] - m[1], p[2] - m[2]]; }); }
  function footHeight(c, y) { var m = c.med(c.mid)[1]; c.raise(y - m); }
  // Getting on: standing on the ground first, then up on the machine.
  function mounting(c, y) {
    var end = c.mid(c.s[c.s.length - 1])[1], rise = y - end, on = c.s.filter(function (q) { return c.mid(q)[1] > end * 0.6 + 0.02; })[0], t1 = on ? on.t : c.last * 0.5;
    c.curve(function (t) { var u = clamp((t - t1 + 0.4) / 0.6, 0, 1); return rise * u * u * (3 - 2 * u); });
  }
  function bike(kind) {
    var small = kind === "bmx", mtb = kind === "mtb", R = small ? 0.255 : mtb ? 0.35 : 0.335, w = small ? 0.026 : mtb ? 0.03 : 0.014, col = { bmx: ORG, mtb: GRN, road: RED, track: BLUE, tt: BLK, city: "#3E7C8C" }[kind] || RED, H = 0.28;
    return function (c) {
      var onto = has(c, /_mount\b/), a = onto ? "world" : "ride", o = [0, 0, 0];
      if (onto) { mounting(c, H); var e = c.mid(c.s[c.s.length - 1]); o = e; } else footHeight(c, H);
      var lastQ = c.s[c.s.length - 1], bar = onto ? [0, c.hands(lastQ)[1] - o[1], c.hands(lastQ)[2] - o[2]] : barsOf(c), sit = onto ? [0, c.pt(lastQ, "Pelvis")[1] - o[1], c.pt(lastQ, "Pelvis")[2] - o[2]] : seatOf(c);
      var rear = small ? -0.36 : -0.41, front = Math.max(bar[2] + (small ? 0.06 : 0.08), small ? 0.52 : 0.58), yw = R - H, parts = [], bx = small ? 0.33 : mtb ? 0.34 : 0.2;
      var seatY = small ? Math.min(0.42, sit[1] - 0.2) : sit[1] > 0.84 ? 0.66 : sit[1] - 0.14, seatZ = small ? -0.2 : Math.min(-0.08, sit[2] < 0.05 ? sit[2] - 0.02 : -0.16), head = [0, Math.max(0.36, bar[1] - (small ? 0.3 : 0.06)), front - 0.16];
      function q(v) { return [v[0] + o[0], v[1] + o[1], v[2] + o[2]]; }
      function tube(pts, r, cc) { parts.push(rod(a, pts.map(q), r, cc || col, { sm: 0.8 })); }
      if (kind === "tt" || kind === "track") parts.push(disc(a, q([0, yw, rear]), R - 0.012, 0.02, DARK, { r: [0, 0, 90], spin: 900 }));
      parts.push(wheel(a, q([0, yw, rear]), R, w, BLK, { spin: 900 }), wheel(a, q([0, yw, front]), R, w, BLK, { spin: 900 }));
      tube([[0, 0, 0], [0, seatY - 0.08, seatZ + 0.02]], 0.017); tube([[0, 0, 0], head], 0.021); tube([[0, seatY - (small ? 0.04 : 0.16), seatZ + 0.04], [0, head[1] + 0.05, head[2] - 0.02]], 0.017);
      tube([[0.045, yw, rear], [0.03, 0, 0]], 0.009); tube([[-0.045, yw, rear], [-0.03, 0, 0]], 0.009); tube([[0.045, yw, rear], [0.015, seatY - 0.18, seatZ + 0.04]], 0.008); tube([[-0.045, yw, rear], [-0.015, seatY - 0.18, seatZ + 0.04]], 0.008);
      tube([head, [0, yw + R + 0.05, front - 0.05]], 0.018, BLK); [1, -1].forEach(function (s) { tube([[s * 0.05, yw + R + 0.05, front - 0.05], [s * 0.05, yw, front]], mtb ? 0.016 : 0.01, mtb ? BLK : col); }); tube([[-0.05, yw + R + 0.05, front - 0.05], [0.05, yw + R + 0.05, front - 0.05]], 0.014, BLK);
      tube([[0, seatY - 0.08, seatZ + 0.02], [0, seatY - 0.02, seatZ]], 0.013, STEEL);
      parts.push(box(a, q([0, seatY, seatZ + 0.02]), [small ? 0.09 : 0.06, 0.035, 0.26, 0.016], BLK), box(a, q([0, seatY + 0.004, seatZ - 0.06]), [small ? 0.12 : 0.14, 0.04, 0.12, 0.018], BLK));
      var B = [0, bar[1] - 0.005, bar[2]];
      if (kind === "road" || kind === "track") { tube([head, [0, bar[1] - 0.02, bar[2] - 0.1]], 0.013, BLK); tube([[-0.2, bar[1] - 0.02, bar[2] - 0.1], [0.2, bar[1] - 0.02, bar[2] - 0.1]], 0.013, BLK); [1, -1].forEach(function (s) { tube([[s * 0.2, bar[1] - 0.02, bar[2] - 0.1], [s * 0.2, bar[1] - 0.015, bar[2] + 0.01], [s * 0.2, bar[1] - 0.08, bar[2] + 0.05], [s * 0.2, bar[1] - 0.15, bar[2] - 0.0], [s * 0.2, bar[1] - 0.16, bar[2] - 0.12]], 0.013, BLK); }); }
      else if (kind === "tt") { tube([head, [0, head[1] + 0.05, bar[2] - 0.28]], 0.014, BLK); tube([[-0.22, bar[1] - 0.14, bar[2] - 0.28], [0.22, bar[1] - 0.14, bar[2] - 0.28]], 0.013, BLK); [1, -1].forEach(function (s) { tube([[s * 0.06, bar[1] - 0.12, bar[2] - 0.3], [s * 0.06, bar[1] - 0.04, bar[2] - 0.02], [s * 0.06, bar[1] + 0.03, bar[2] + 0.03]], 0.012, BLK); }); }
      else if (small) { tube([head, [0, head[1] + 0.06, head[2] - 0.02]], 0.015, BLK); tube([[-bx, bar[1], bar[2]], [-0.14, bar[1] + 0.005, bar[2] + 0.01], [-0.04, head[1] + 0.07, head[2]], [0.04, head[1] + 0.07, head[2]], [0.14, bar[1] + 0.005, bar[2] + 0.01], [bx, bar[1], bar[2]]], 0.011, STEEL); tube([[-0.11, bar[1] - 0.05, bar[2] + 0.0], [0.11, bar[1] - 0.05, bar[2]]], 0.009, STEEL); }
      else { tube([head, [0, B[1], B[2]]], 0.015, BLK); tube([[-bx, B[1], B[2]], [bx, B[1], B[2]]], 0.013, BLK); }
      parts.push(Object.assign(node("crank", a, o), { crank: true }));
      parts = parts.concat(par([disc("", [0.05, 0, 0], 0.095, 0.006, STEEL, { r: [0, 0, 90] }), box("", [0.085, 0, 0.085], [0.018, 0.028, 0.19, 0.008], BLK), box("", [-0.085, 0, -0.085], [0.018, 0.028, 0.19, 0.008], BLK)], "crank"));
      if (!onto) parts = parts.concat([box("rfoot", [0, -0.012, 0.05], [0.1, 0.02, 0.09, 0.006], BLK), box("lfoot", [0, -0.012, 0.05], [0.1, 0.02, 0.09, 0.006], BLK)]);
      c.add(parts);
    };
  }
  var GAIT = [[/gallop|jockey/, 1.9, 40], [/canter|horse_jump|polo_|lasso|archery_mounted/, 1.1, 30], [/rising_trot|sitting_trot/, 1.33, 24], [/horse_walk/, 0.83, 16], [/bronc|bull/, 1.15, 34]];
  function horse(kind) {
    return function (c) {
      var bull = kind === "bull", col = bull ? "#4A3728" : "#7B4A2A", dark = bull ? "#2E2119" : "#2B1B12", a = "ride", o = [0, 0, 0], g = [0, 0.4, 0], standing = has(c, /vaulting_stand/), fixed = has(c, /mount\b|vaulting/);
      GAIT.forEach(function (x) { if (!g[2] && x[0].test(c.script)) g = [0, x[1], x[2]]; });
      var sit, lastQ = c.s[c.s.length - 1], TOP = bull ? 1.34 : 1.46;
      if (fixed) { var f = standing ? c.med(c.mid) : has(c, /mount\b/) ? c.pt(lastQ, "Pelvis") : c.pt(c.s[0], "Pelvis"); a = "world"; if (standing) c.raise(TOP + 0.02 - f[1]); else if (!has(c, /mount\b/)) c.raise(TOP + 0.12 - f[1]); sit = standing ? c.med(c.mid) : has(c, /mount\b/) ? c.pt(lastQ, "Pelvis") : c.pt(c.s[0], "Pelvis"); if (!standing) sit[1] -= 0.12; }
      else { sit = seatOf(c); var sl = c.min(function (q) { return c.pt(q, "Pelvis")[1]; }); c.raise(TOP + 0.12 - sl); var lowest = c.min(function (q) { return c.pt(q, "Pelvis")[1] - c.mid(q)[1]; }); sit = [0, lowest - 0.12, sit[2]]; }
      // q: from the top of the back, at the middle of the saddle.
      function q(x, y, z) { return [sit[0] + x, sit[1] + y, sit[2] + z]; }
      var L = TOP - 0.34, pr = [];
      pr.push(loft(a, q(0, -0.3, -0.82), [[0, 0.06, 0.1, 0.02], [0.12, 0.22, 0.24, 0], [0.4, 0.27, 0.29, 0], [0.85, 0.28, 0.31, 0.02], [1.25, 0.26, 0.31, 0], [1.5, 0.19, 0.25, -0.04], [1.62, 0.07, 0.12, -0.08]], col, { r: [90, 0, 0], sm: 0.35 }));
      if (bull) pr.push(ball(a, q(0, 0.0, 0.5), [0.2, 0.2, 0.28], col), loft(a, q(0, -0.12, 0.72), [[0, 0.17, 0.2, 0], [0.2, 0.15, 0.17, 0], [0.42, 0.12, 0.13, 0], [0.62, 0.085, 0.09, 0]], col, { r: [110, 0, 0] }), rod(a, [q(0.1, -0.1, 0.95), q(0.34, -0.06, 0.98), q(0.4, 0.12, 1.04)], 0.022, "#E6DCC5"), rod(a, [q(-0.1, -0.1, 0.95), q(-0.34, -0.06, 0.98), q(-0.4, 0.12, 1.04)], 0.022, "#E6DCC5"));
      else pr.push(loft(a, q(0, -0.16, 0.58), [[0, 0.13, 0.25, 0], [0.25, 0.1, 0.18, 0], [0.5, 0.08, 0.13, 0], [0.72, 0.07, 0.11, 0]], col, { r: [40, 0, 0], sm: 0.35 }),
        loft(a, q(0, 0.4, 0.98), [[0, 0.07, 0.085, 0], [0.12, 0.085, 0.11, 0], [0.34, 0.06, 0.075, 0], [0.5, 0.05, 0.058, 0], [0.56, 0.03, 0.035, 0]], col, { r: [125, 0, 0], sm: 0.35 }),
        box(a, q(0, 0.22, 0.72), [0.035, 0.66, 0.11, 0.015], dark, { r: [40, 0, 0], sm: 0.2 }), cone(a, q(0.05, 0.44, 0.98), 0.022, 0.004, 0.12, col), cone(a, q(-0.05, 0.44, 0.98), 0.022, 0.004, 0.12, col));
      pr.push(Object.assign(node("tail", a, q(0, -0.16, -0.82)), { r: [18, 0, 0], osc: [9, g[1] || 0.4, 0, 0, 0, 1] })); pr = pr.concat(par([loft("", [0, -0.68, 0], [[0, 0.02, 0.02, 0], [0.2, 0.05, 0.05, 0], [0.5, 0.045, 0.045, 0], [0.7, 0.03, 0.03, 0]], dark, { sm: 0.15 })], "tail"));
      // Over a fence the front legs fold up under the chest and the back legs trail, then reach for the ground.
      var rest0 = c.med(function (q) { return c.pt(q, "Pelvis"); })[1], jumps = has(c, /horse_jump/) && !fixed;
      function leg(amp, ph, over, base) {
        if (!jumps) return g[2] ? { osc: [amp, g[1], ph, 1, 0, 0] } : {};
        return { track: c.track(function (q, t) { var u = clamp((c.pt(q, "Pelvis")[1] - rest0 - 0.1) / 0.35, 0, 1); return [0, 0, 0, (amp * Math.sin((t * g[1] + ph) * 2 * Math.PI)) * (1 - u) + (over - base) * u, 0, 0]; }) };
      }
      [["fr", 0.15, 0.5, 0], ["fl", -0.15, 0.5, 0.45], ["br", 0.16, -0.56, 0.55], ["bl", -0.16, -0.56, 0.05]].forEach(function (k) {
        var back = k[0][0] === "b", up = L * 0.52, lo = L * 0.48;
        pr.push(node("leg" + k[0], a, q(k[1], -0.34, k[2]), leg(g[2], k[3], back ? 42 : -62, 0)));
        pr = pr.concat(par([loft("", [0, -up, 0], [[0, 0.045, 0.05, 0], [up * 0.5, 0.065, 0.08, 0], [up, 0.1, back ? 0.17 : 0.13, 0]], col, { sm: 0.35 })], "leg" + k[0]));
        pr.push(Object.assign({ n: "shin" + k[0], par: "leg" + k[0], p: [0, num(-up), 0], r: [g[2] ? g[2] * 0.6 : 0, 0, 0] }, leg(g[2] * 0.6, k[3] + 0.25, back ? 30 : 118, g[2] * 0.6)));
        pr = pr.concat(par([loft("", [0, -lo, 0], [[0, 0.055, 0.065, 0.01], [0.07, 0.042, 0.048, 0], [lo * 0.35, 0.03, 0.034, 0], [lo, 0.042, 0.048, 0]], dark, { sm: 0.35 })], "shin" + k[0]));
      });
      if (!bull && !fixed || has(c, /horse_mount/)) pr.push(box(a, q(0, 0.015, -0.02), [0.3, 0.05, 0.42, 0.025], "#3A2415", { sm: 0.6 }), box(a, q(0, 0.055, -0.2), [0.26, 0.07, 0.08, 0.03], "#3A2415"), box(a, q(0.27, -0.2, 0.02), [0.03, 0.4, 0.34, 0.012], "#3A2415"), box(a, q(-0.27, -0.2, 0.02), [0.03, 0.4, 0.34, 0.012], "#3A2415"), box(a, q(0, -0.01, -0.03), [0.5, 0.03, 0.52, 0.012], WHITE));
      if (fixed && !has(c, /horse_mount/)) pr.push(box(a, q(0, 0.0, 0.0), [0.5, 0.04, 0.8, 0.015], BLUE), torus(a, q(0, -0.28, 0.28), 0.33, 0.02, LEATHER, { r: [90, 0, 0] }));
      if (!bull) { pr.push(node("bit", a, q(0, 0.2, 1.26))); if (!fixed) pr.push(link("rhand", [0, 0, 0], "bit", [0.06, 0, 0], 0.006, BLK), link("lhand", [0, 0, 0], "bit", [-0.06, 0, 0], 0.006, BLK)); pr.push(torus(a, q(0, 0.24, 1.2), 0.07, 0.007, BLK, { r: [35, 0, 0] })); }
      else pr.push(link("rhand", [0, 0, 0], "bit", [0, 0, 0], 0.013, "#D9C9A0"), node("bit", a, q(0, -0.06, 0.24)));
      if (!fixed) both(function (s, k) { pr.push(torus(s + "foot", [0, 0.06, 0.04], 0.085, 0.008, STEEL, { r: [90, 0, 0], mt: 0.8 }), node("st" + s, a, q(k * 0.28, -0.05, 0.04)), link(s + "foot", [0, 0.14, 0.04], "st" + s, [0, 0, 0], 0.008, LEATHER)); return []; });
      c.add(pr);
    };
  }
  function moto(kind) {
    return function (c) {
      var mx = kind === "motocross", jet = kind === "jet_ski", sit, bar, col = mx ? YEL : RED, a = "ride";
      footHeight(c, jet ? 0.36 : mx ? 0.42 : 0.4); sit = seatOf(c); bar = barsOf(c);
      if (jet) {
        c.add([loft(a, [0, -0.06, -1.1], [[0, 0.42, 0.2, 0], [0.9, 0.5, 0.24, 0], [1.9, 0.42, 0.26, -0.03], [2.6, 0.16, 0.14, -0.14], [2.85, 0.02, 0.02, -0.2]], WHITE, { r: [90, 0, 0], sm: 0.9 }), box(a, [0, 0.2, -0.3], [0.3, 0.34, 1.0, 0.1], BLUE), box(a, [0, 0.39, -0.32], [0.32, 0.08, 0.86, 0.04], BLK), box(a, [0, 0.36, 0.5], [0.36, 0.36, 0.7, 0.14], BLUE, { r: [18, 0, 0] }),
          rod(a, [[0, 0.5, 0.42], [0, bar[1], bar[2] + 0.02]], 0.025, BLK), rod(a, [[-0.32, bar[1], bar[2]], [0.32, bar[1], bar[2]]], 0.015, BLK)]); return;
      }
      var R = 0.3, yw = R - (mx ? 0.42 : 0.4), f = Math.max(0.78, bar[2] + 0.2), rr = -0.62, sy = Math.min(0.46, sit[1] - 0.13);
      c.add([wheel(a, [0, yw, rr], R, mx ? 0.05 : 0.07, BLK, { spin: 1400 }), wheel(a, [0, yw, f], R, mx ? 0.04 : 0.05, BLK, { spin: 1400 }), box(a, [0, 0.02, 0.06], [0.3, 0.32, 0.42, 0.06], "#50565E", { mt: 0.6, sm: 0.6 }), box(a, [0, sy, -0.28], [0.22, 0.09, 0.62, 0.04], BLK), loft(a, [0, sy + 0.03, -0.06], [[0, 0.08, 0.07, 0], [0.2, 0.15, 0.12, 0], [0.42, 0.12, 0.1, 0], [0.5, 0.06, 0.05, 0]], col, { r: [90, 0, 0], sm: 0.9 }), box(a, [0, sy + 0.04, -0.66], [0.16, 0.07, 0.34, 0.03], col, { r: [12, 0, 0] }),
        rod(a, [[0.07, yw, rr], [0.1, 0, -0.1]], 0.022, STEEL), rod(a, [[-0.07, yw, rr], [-0.1, 0, -0.1]], 0.022, STEEL), rod(a, [[0.085, yw, f], [0.085, bar[1] - 0.04, bar[2] + 0.04]], 0.024, STEEL), rod(a, [[-0.085, yw, f], [-0.085, bar[1] - 0.04, bar[2] + 0.04]], 0.024, STEEL), rod(a, [[-0.36, bar[1], bar[2]], [-0.1, bar[1] - 0.03, bar[2] + 0.05], [0.1, bar[1] - 0.03, bar[2] + 0.05], [0.36, bar[1], bar[2]]], 0.014, BLK), rod(a, [[0.14, -0.12, 0.2], [0.18, -0.06, -0.3], [0.17, 0.1, -0.75]], 0.04, STEEL, { mt: 0.8 }), rod(a, [[-0.24, -0.03, 0], [0.24, -0.03, 0]], 0.014, BLK)]);
      if (mx) c.add([box(a, [0, yw + R + 0.16, f + 0.02], [0.14, 0.02, 0.6, 0.008], col, { r: [8, 0, 0] }), box(a, [0, bar[1] - 0.06, bar[2] + 0.14], [0.2, 0.2, 0.02, 0.01], WHITE)]);
      else c.add([loft(a, [0, bar[1] - 0.2, bar[2] + 0.0], [[0, 0.2, 0.18, 0], [0.22, 0.19, 0.2, 0.02], [0.42, 0.1, 0.12, 0.06], [0.5, 0.03, 0.04, 0.08]], col, { r: [90, 0, 0], sm: 0.95 }), box(a, [0.16, -0.02, 0.25], [0.03, 0.4, 0.5, 0.015], col), box(a, [-0.16, -0.02, 0.25], [0.03, 0.4, 0.5, 0.015], col), box(a, [0, bar[1] + 0.06, bar[2] + 0.24], [0.28, 0.2, 0.02, 0.01], "#9CC6DD", { al: 0.5, r: [-45, 0, 0] })]);
    };
  }
  function car(kind) {
    return function (c) {
      var kart = kind === "kart", a = "world"; var p0 = c.med(function (q) { return c.pt(q, "Pelvis"); }); c.raise((kart ? 0.22 : 0.3) - p0[1]);
      var p = c.med(function (q) { return c.pt(q, "Pelvis"); }), f = c.med(c.mid), h = c.med(c.hands), y = 0.3, zF = f[2] + (kart ? 0.1 : 0.5), zR = p[2] - (kart ? 0.45 : 1.5), x = kart ? 0.6 : 0.82, R = kart ? 0.14 : 0.34, W = kart ? 0.16 : 0.34;
      [[x, zF], [-x, zF], [x, zR], [-x, zR]].forEach(function (k) { c.add([disc(a, [k[0], R, k[1]], R, W, BLK, { r: [0, 0, 90], spin: 1500, sm: 0.15 }), disc(a, [k[0], R, k[1]], R * 0.6, W + 0.01, STEEL, { r: [0, 0, 90], spin: 1500, mt: 0.8 }), box(a, [k[0], R, k[1]], [W + 0.014, 0.03, R * 1.1, 0.005], RED, { spin: 1500 })]); });
      c.add([torus("hands", [0, 0, 0], kart ? 0.16 : 0.15, 0.015, BLK, { r: [90, 0, 0] }), box("hands", [0, 0, 0.01], [0.2, 0.07, 0.03, 0.012], BLK), rod(a, [h, [0, h[1] - 0.2, h[2] + 0.45]], 0.018, STEEL)]);
      if (kart) c.add([box(a, [0, 0.08, (zF + zR) / 2], [0.85, 0.03, zF - zR + 0.5, 0.01], DARK), box(a, [0, 0.14, zF + 0.28], [1.0, 0.12, 0.28, 0.05], RED), box(a, [0.62, 0.14, (zF + zR) / 2], [0.16, 0.14, 0.7, 0.05], RED), box(a, [-0.62, 0.14, (zF + zR) / 2], [0.16, 0.14, 0.7, 0.05], RED), box(a, [0, 0.16, p[2]], [0.4, 0.12, 0.36, 0.05], BLK), box(a, [0, 0.36, p[2] - 0.22], [0.4, 0.42, 0.06, 0.03], BLK, { r: [-18, 0, 0] }), box(a, [0.36, 0.2, zR + 0.12], [0.24, 0.22, 0.3, 0.05], STEEL), rod(a, [[-0.6, 0.14, zR], [0.6, 0.14, zR]], 0.018, STEEL), rod(a, [[-0.6, 0.14, zF], [0.6, 0.14, zF]], 0.014, STEEL)]);
      else c.add([loft(a, [0, y, zR - 0.4], [[0, 0.2, 0.18, 0], [0.9, 0.36, 0.3, 0], [zF - zR - 0.6, 0.34, 0.2, 0], [zF - zR + 0.3, 0.22, 0.17, 0], [zF - zR + 1.3, 0.1, 0.09, 0.07]], RED, { r: [90, 0, 0], sm: 0.95 }), box(a, [0.55, y - 0.04, p[2] - 0.35], [0.42, 0.3, 1.5, 0.12], RED, { sm: 0.95 }), box(a, [-0.55, y - 0.04, p[2] - 0.35], [0.42, 0.3, 1.5, 0.12], RED, { sm: 0.95 }), box(a, [0, 0.06, (zF + zR) / 2], [1.3, 0.03, zF - zR, 0.01], BLK), box(a, [0, 0.11, zF + 0.95], [1.75, 0.025, 0.36, 0.01], WHITE), box(a, [0.87, 0.18, zF + 0.95], [0.02, 0.18, 0.4, 0.008], RED), box(a, [-0.87, 0.18, zF + 0.95], [0.02, 0.18, 0.4, 0.008], RED), box(a, [0, 0.92, zR - 0.42], [1.05, 0.03, 0.34, 0.01], WHITE), box(a, [0.52, 0.72, zR - 0.4], [0.02, 0.5, 0.46, 0.008], RED), box(a, [-0.52, 0.72, zR - 0.4], [0.02, 0.5, 0.46, 0.008], RED), loft(a, [0, y + 0.12, p[2] - 1.0], [[0, 0.08, 0.1, 0], [0.4, 0.17, 0.28, 0], [0.62, 0.13, 0.36, 0], [0.7, 0.1, 0.3, 0]], RED, { r: [90, 0, 0] }), torus(a, [0, y + 0.22, p[2] + 0.12], 0.33, 0.02, BLK, {}), rod(a, [[0, y + 0.3, h[2] + 0.45], [0, p[1] + 0.72, h[2] + 0.1]], 0.022, BLK), rod(a, [[0, p[1] + 0.72, h[2] + 0.1], [0.28, p[1] + 0.74, p[2] + 0.1], [0.2, p[1] + 0.6, p[2] - 0.4]], 0.025, BLK), rod(a, [[0, p[1] + 0.72, h[2] + 0.1], [-0.28, p[1] + 0.74, p[2] + 0.1], [-0.2, p[1] + 0.6, p[2] - 0.4]], 0.025, BLK)].concat([[x, zF], [-x, zF], [x, zR], [-x, zR]].map(function (k) { return rod(a, [[k[0] * 0.85, R, k[1]], [k[0] * 0.2, R, k[1] - 0.2]], 0.014, BLK); })));
    };
  }
  function wheelchair(kind) {
    return function (c) {
      var a = "ride", hand = kind === "hand_cycle", race = kind === "racing";
      if (hand) {
        var p1 = c.med(function (q) { return c.pt(q, "Pelvis"); }); c.raise(0.3 - p1[1]); var h = c.med(c.hands), p = c.med(function (q) { return c.pt(q, "Pelvis"); }), f = c.med(c.mid);
        c.add([wheel("world", [0.34, 0.3, p[2] - 0.35], 0.3, 0.014, BLK, { spin: 700, r: [0, 0, 8] }), wheel("world", [-0.34, 0.3, p[2] - 0.35], 0.3, 0.014, BLK, { spin: 700, r: [0, 0, -8] }), wheel("world", [0, 0.3, f[2] + 0.12], 0.3, 0.014, BLK, { spin: 700 }), rod("world", [[0, 0.2, p[2] - 0.35], [0, 0.18, p[2] + 0.3], [0.0, 0.62, h[2] + 0.1], [0, 0.3, f[2] + 0.12]], 0.022, RED), rod("world", [[-0.34, 0.3, p[2] - 0.35], [0.34, 0.3, p[2] - 0.35]], 0.018, STEEL), box("world", [0, 0.21, p[2]], [0.34, 0.06, 0.4, 0.03], BLK), box("world", [0, 0.42, p[2] - 0.34], [0.34, 0.5, 0.05, 0.03], BLK, { r: [-52, 0, 0] }), rod("hands", [[-0.2, 0, 0], [0.2, 0, 0]], 0.012, BLK), disc("world", [0, h[1], h[2]], 0.1, 0.008, STEEL, { r: [0, 0, 90], spin: 300 }), link("hands", [0, 0, 0], "hc", [0, 0, 0], 0.01, STEEL), node("hc", "world", h), rod("world", [h, [0, 0.62, h[2] + 0.1]], 0.014, STEEL)]); return;
      }
      footHeight(c, race ? 0.3 : 0.14); var s = seatOf(c), R = 0.31, y = -(race ? 0.3 : 0.14), sz = s[2], sy = s[1] - 0.12;
      [1, -1].forEach(function (k) { c.add([wheel(a, [k * 0.33, y + R, sz - 0.02], R, 0.013, BLK, { r: [0, 0, k * 13], spin: 260 }), torus(a, [k * 0.375, y + R, sz - 0.02], R - 0.03, 0.008, STEEL, { r: [0, 0, 90 + k * 13], mt: 0.8 }), box(a, [k * 0.215, sy + 0.1, sz], [0.015, 0.2, 0.36, 0.008], BLUE)]); if (!race) c.add([disc(a, [k * 0.16, y + 0.045, 0.0], 0.045, 0.03, BLK, { r: [0, 0, 90], spin: 900 }), rod(a, [[k * 0.16, y + 0.06, 0], [k * 0.16, y + 0.2, 0.0], [k * 0.19, sy - 0.02, sz + 0.2]], 0.014, RED)]); });
      c.add([box(a, [0, sy, sz + 0.02], [0.4, 0.05, 0.4, 0.02], BLK), box(a, [0, sy + 0.2, sz - 0.2], [0.4, 0.3, 0.035, 0.015], BLK), rod(a, [[-0.3, y + R, sz - 0.02], [0.3, y + R, sz - 0.02]], 0.02, RED), box(a, [0, -0.02, 0.04], [0.34, 0.02, 0.24, 0.008], RED), rod(a, [[0.19, sy - 0.02, sz + 0.2], [0.16, -0.02, 0.0]], 0.014, RED), rod(a, [[-0.19, sy - 0.02, sz + 0.2], [-0.16, -0.02, 0.0]], 0.014, RED)]);
      if (race) c.add([wheel(a, [0, y + 0.25, 1.1], 0.25, 0.012, BLK, { spin: 800 }), rod(a, [[0, sy - 0.03, sz], [0, y + 0.3, 0.5], [0, y + 0.25, 1.1]], 0.022, RED)]);
    };
  }
  // Para ice hockey: a bucket on two blades, and a short stick in each hand (spikes at the butt, blade on the ice).
  function sledge(c) {
    var p = c.med(function (q) { return c.pt(q, "Pelvis"); }); c.raise(0.27 - p[1]); p = c.med(function (q) { return c.pt(q, "Pelvis"); });
    var f = c.med(c.mid), y = p[1] - 0.13, z = p[2], fz = Math.max(f[2], z + 0.6);
    c.add([node("sdg", "world", [0, 0, 0], { track: c.track(function (q) { return c.pt(q, "Pelvis").map(function (v, i) { return i === 1 ? 0 : v - [p[0], 0, z][i]; }); }) })]);
    c.add(par([loft("", [p[0], y - 0.03, z], [[0, 0.17, 0.15, 0], [0.1, 0.21, 0.19, 0], [0.2, 0.22, 0.21, -0.01]], BLK), rod("", [[0.14, y - 0.02, z], [0.1, y - 0.04, fz], [-0.1, y - 0.04, fz], [-0.14, y - 0.02, z]], 0.014, STEEL, { mt: 0.8 }), rod("", [[-0.13, f[1] - 0.04, fz - 0.06], [0.13, f[1] - 0.04, fz - 0.06]], 0.016, STEEL), box("", [0.04, 0.05, z - 0.02], [0.006, 0.1, 0.3, 0.002], STEEL, { mt: 0.9 }), box("", [-0.04, 0.05, z - 0.02], [0.006, 0.1, 0.3, 0.002], STEEL, { mt: 0.9 }), box("", [0, 0.04, fz - 0.1], [0.05, 0.06, 0.05, 0.01], BLK)], "sdg"));
    ["Right", "Left"].forEach(function (S, i) { var s = S[0].toLowerCase(), k = i ? -1 : 1;
      c.add([node("tip" + s, "world", [0, 0, 0], { track: c.track(function (q) { var h = c.pt(q, S + "Hand"); return [h[0] + k * 0.16, Math.max(0.03, h[1] - 0.62), h[2] + 0.34]; }) }), link(s + "hand", [0, 0.02, -0.05], "tip" + s, [0, 0, 0], 0.013, WOOD)], par([box("", [0, 0, 0.1], [0.02, 0.06, 0.22, 0.008], BLK)], "tip" + s)); });
  }
  function sled(kind) {
    return function (c) {
      var lastQ = c.s[c.s.length - 1], start = has(c, /_start/), TOP = kind === "bobsled" ? 0.2 : 0.14;
      var back = kind === "bobsled" ? 0.98 : -0.1, pe = c.pt(lastQ, "Pelvis"), prone = kind === "skeleton", low = prone || kind === "luge" ? pe[1] - (kind === "luge" && pe[1] > 0.5 ? 0.14 : 0.13) : pe[1] - 0.13;
      // Once aboard, the sled goes wherever the hips go; before that it is pushed ahead (hands on it), the runner on the ice.
      var on0 = c.s.map(function (q) { return c.pt(q, "Pelvis")[1] < pe[1] + 0.16 ? 1 : 0; }), runs = start && kind !== "luge" && on0.indexOf(0) >= 0, rise = TOP - low;
      function on(t) { if (!runs) return 1; var n = 0, v = 0; c.s.forEach(function (q, i) { if (q.t >= t - 0.02 && q.t <= t + 0.36) { n++; v += on0[i]; } }); return n ? v / n : on0[on0.length - 1]; }
      var held = c.s.filter(function (q, i) { return !on0[i]; }), bar = held.length ? held.map(function (q) { return c.hands(q)[1]; }).sort(function (p, q) { return p - q; })[Math.floor(held.length / 2)] : 0.78;
      bar = clamp(bar - 0.03, 0.6, 1.05);
      if (!runs) c.raise(rise); else c.curve(function (t) { return rise * on(t); });
      c.add([node("sled", "world", [0, 0, 0], { track: c.track(function (q, t) { var u = on(t), p = c.pt(q, "Pelvis"), h = prone ? c.pt(q, "RightHand") : c.hands(q); return [p[0] * u + (prone ? h[0] - 0.17 : 0) * (1 - u), 0, p[2] * u + (h[2] + back) * (1 - u)]; }) })]);
      if (kind === "bobsled") c.add(par([loft("", [0, 0.36, 0.0], [[-0.55, 0.3, 0.2, 0], [0.3, 0.31, 0.22, 0], [1.2, 0.3, 0.24, 0], [1.8, 0.18, 0.17, 0.05], [2.05, 0.03, 0.04, 0.1]], RED, { r: [90, 0, 0], sm: 0.95 }), box("", [0.3, 0.46, 0.1], [0.03, 0.34, 1.5, 0.012], RED), box("", [-0.3, 0.46, 0.1], [0.03, 0.34, 1.5, 0.012], RED), box("", [0, 0.12, 0.1], [0.5, 0.03, 1.5, 0.01], DARK), rod("", [[-0.3, 0.6, -0.7], [-0.3, bar, -0.98], [0.3, bar, -0.98], [0.3, 0.6, -0.7]], 0.018, STEEL)].concat([1, -1].map(function (k) { return rod("", [[k * 0.3, 0.015, -0.6], [k * 0.3, 0.015, 1.3], [k * 0.3, 0.1, 1.5]], 0.014, STEEL, { mt: 0.9 }); }), [1, -1].map(function (k) { return box("", [k * 0.28, 0.08, 0.3], [0.04, 0.13, 0.4, 0.015], DARK); })), "sled"));
      else c.add(par([box("", [0, 0.1, prone ? 0.28 : -0.28], [0.36, 0.035, prone ? 0.9 : 1.15, 0.015], prone ? DARK : BLUE), box("", [0.19, 0.12, prone ? 0.2 : -0.2], [0.05, 0.05, 0.6, 0.02], BLK), box("", [-0.19, 0.12, prone ? 0.2 : -0.2], [0.05, 0.05, 0.6, 0.02], BLK)].concat([1, -1].map(function (k) { return rod("", [[k * 0.17, 0.012, prone ? -0.3 : -0.7], [k * 0.17, 0.012, prone ? 0.75 : 0.35], [k * 0.17, 0.12, prone ? 0.86 : 0.62]], 0.012, STEEL, { mt: 0.9 }); }), [1, -1].map(function (k) { return box("", [k * 0.17, 0.05, prone ? 0.2 : -0.2], [0.02, 0.08, 0.3, 0.006], STEEL); })), "sled"));
      if (kind === "luge" && start) { var hd = c.hands(c.at(0.5)); c.add([rod("world", [[0.55, 0, hd[2]], [0.45, hd[1], hd[2]], [0.34, hd[1], hd[2]]], 0.02, STEEL), rod("world", [[-0.55, 0, hd[2]], [-0.45, hd[1], hd[2]], [-0.34, hd[1], hd[2]]], 0.02, STEEL)]); }
      return;
    };
  }

  // ------------------------------------------------------------------------------------------------ boats (water at WATERLINE)
  function afloat(c, y) { var p = c.med(function (q) { return c.pt(q, "Pelvis"); }); c.raise(y - p[1]); }
  function hull(a, len, w, h, col, p, o) { return loft(a, [p[0], p[1], p[2] - len / 2], [[0, 0.01, 0.02, -h * 0.5], [len * 0.1, w * 0.45, h * 0.75, 0], [len * 0.35, w, h, 0], [len * 0.65, w, h, 0], [len * 0.9, w * 0.45, h * 0.75, 0], [len, 0.01, 0.02, -h * 0.5]], col, Object.assign({ r: [90, 0, 0], sm: 0.9 }, o)); }
  function blade(n, z, w, l, col, o) { return par([box("", [0, 0, z], [w, 0.012, l, 0.005], col, o)], n); }
  function row(kind) {
    return function (c) {
      afloat(c, WATERLINE + 0.36); var p = c.med(function (q) { return c.pt(q, "Pelvis"); }), f = c.med(c.mid), w = "world", zL = f[2] - 0.28, lockY = WATERLINE + 0.42, sweep = kind === "sweep", H = c.med(c.hands);
      c.add([hull(w, 8, 0.27, 0.16, WHITE, [0, WATERLINE + 0.04, f[2] - 0.2]), box(w, [0, WATERLINE + 0.17, f[2] - 0.45], [0.36, 0.03, 1.8, 0.012], DARK), box(w, [0, WATERLINE + 0.32, f[2] + 0.12], [0.34, 0.26, 0.03, 0.01], BLK, { r: [40, 0, 0] }), rod(w, [[0.1, WATERLINE + 0.2, f[2] - 0.3], [0.1, WATERLINE + 0.2, f[2] - 1.1]], 0.008, STEEL), rod(w, [[-0.1, WATERLINE + 0.2, f[2] - 0.3], [-0.1, WATERLINE + 0.2, f[2] - 1.1]], 0.008, STEEL), box("seat", [0, -0.14, 0], [0.3, 0.035, 0.24, 0.015], WOOD)]);
      (sweep ? [1] : [1, -1]).forEach(function (k) {
        var n = k > 0 ? "lockr" : "lockl", x = k * (sweep ? 0.8 : 0.78), s = k > 0 ? "r" : "l";
        c.add([node(n, w, [x, lockY, zL]), rod(w, [[k * 0.22, WATERLINE + 0.2, zL - 0.35], [x, lockY - 0.04, zL], [k * 0.22, WATERLINE + 0.2, zL + 0.35]], 0.014, STEEL), cone(w, [x, lockY - 0.05, zL], 0.02, 0.02, 0.1, BLK), Object.assign(link(sweep ? "hands" : s + "hand", [0, 0, 0], n, [0, 0, 0], 0.019, "#1F2329", { ext: sweep ? 2.55 : 2.0, sm: 0.7 }), { n: "oar" + s })], blade("oar" + s, sweep ? 2.75 : 2.2, 0.26, 0.5, RED, { r: [0, 0, 90] }));
      });
      return [p, H];
    };
  }
  function paddleBoat(kind) {
    return function (c) {
      var kay = kind === "kayak" || kind === "slalom_kayak" || kind === "surf_ski", short = kind === "slalom_kayak", raft = kind === "raft", dragon = kind === "dragon_boat", out = kind === "outrigger";
      afloat(c, WATERLINE + (kay ? 0.14 : 0.36)); var a = kay ? "ride" : "world", f = c.med(c.mid), p = c.med(function (q) { return c.pt(q, "Pelvis"); }), o = kay ? [0, WATERLINE - f[1], p[2] - f[2] + 0.2] : [0, WATERLINE, p[2]], len = short ? 3.2 : kay ? 5 : dragon ? 9 : 4.8, wid = short ? 0.31 : kay ? 0.25 : dragon ? 0.55 : raft ? 0.9 : 0.38, col = kay ? (short ? YEL : BLUE) : dragon ? RED : raft ? ORG : GRN;
      if (raft) c.add([1, -1].map(function (k) { return rod(a, [[k * 0.35, WATERLINE + 0.4, o[2] + 2.0], [k * 0.95, WATERLINE + 0.26, o[2] + 1.2], [k * 0.95, WATERLINE + 0.22, o[2] - 1.2], [k * 0.35, WATERLINE + 0.36, o[2] - 2.0]], 0.25, col, { sm: 0.5 }); }), [box(a, [0, WATERLINE + 0.08, o[2]], [1.6, 0.06, 3.4, 0.02], BLK), rod(a, [[-0.8, WATERLINE + 0.22, o[2] - 0.05], [0.8, WATERLINE + 0.22, o[2] - 0.05]], 0.15, col)]);
      else if (kay) c.add([hull(a, len, wid, 0.15, col, [0, o[1] + 0.04, o[2]]), torus(a, [0, o[1] + 0.2, p[2] - f[2] + 0.06], 0.24, 0.02, BLK, { r: [0, 0, 0] }), cone("pelvis", [0, -0.03, 0.0], 0.27, 0.16, 0.14, BLK, { sm: 0.2 })]);
      else {
        // An open boat: the skin through its ribs, with gunwales and a seat.
        var rows = [-1, -0.85, -0.5, 0, 0.5, 0.85, 1].map(function (u) { var w = wid * Math.sqrt(1 - Math.pow(Math.abs(u), 2.2)) + 0.012, e = Math.pow(Math.abs(u), 3) * 0.16; return [].concat.apply([], [[-1, 0.26], [-0.85, 0.06], [-0.4, -0.08], [0, -0.1], [0.4, -0.08], [0.85, 0.06], [1, 0.26]].map(function (r) { return [r[0] * w, WATERLINE + r[1] + e, o[2] + u * len / 2]; })); });
        c.add([grid(a, [0, 0, 0], rows, col, { sm: 0.8 }), rod(a, rows.map(function (r) { return r.slice(0, 3); }), 0.014, WOOD), rod(a, rows.map(function (r) { return r.slice(18, 21); }), 0.014, WOOD), box("seat", [0, -0.15, 0], [wid * 1.4, 0.03, 0.25, 0.01], WOOD)]);
        if (dragon) c.add([loft(a, [0, WATERLINE + 0.3, o[2] + len / 2], [[0, 0.1, 0.12, 0], [0.4, 0.09, 0.1, 0], [0.75, 0.13, 0.16, 0], [1.05, 0.08, 0.1, -0.02]], YEL, { r: [40, 0, 0] }), cone(a, [0.07, WATERLINE + 0.95, o[2] + len / 2 + 0.45], 0.025, 0.004, 0.24, RED), cone(a, [-0.07, WATERLINE + 0.95, o[2] + len / 2 + 0.45], 0.025, 0.004, 0.24, RED)]);
        if (out) c.add([rod(a, [[0, WATERLINE + 0.3, o[2] + 0.7], [-1.3, WATERLINE + 0.16, o[2] + 0.7]], 0.02, WOOD), rod(a, [[0, WATERLINE + 0.3, o[2] - 0.7], [-1.3, WATERLINE + 0.16, o[2] - 0.7]], 0.02, WOOD), hull(a, 2.4, 0.08, 0.08, YEL, [-1.3, WATERLINE + 0.04, o[2]])]);
      }
      if (kay) c.add([rod("hands", [[-1.08, 0, 0], [1.08, 0, 0]], 0.015, BLK), box("hands", [1.22, 0, 0.02], [0.44, 0.17, 0.02, 0.008], WHITE), box("hands", [-1.22, 0, 0.02], [0.44, 0.02, 0.17, 0.008], WHITE)]);
      else single(c);
    };
  }
  // A single-bladed paddle or pole-like tool held in both hands: from the top hand past the lower one.
  function single(c, ext, w, l, col) {
    var r = c.med(function (q) { return c.pt(q, "RightHand"); }), k = c.med(function (q) { return c.pt(q, "LeftHand"); }), top = r[1] > k[1] ? "r" : "l", low = top === "r" ? "l" : "r";
    c.add([Object.assign(link(top + "hand", [0, 0, 0], low + "hand", [0, 0, 0], 0.016, WOOD, { ext: ext || 0.55 }), { n: "paddle" })], blade("paddle", (ext || 0.55) + 0.2, w || 0.2, l || 0.5, col || WOOD), [rod(top + "hand", [[-0.05, 0.0, 0], [0.05, 0.0, 0]], 0.017, WOOD)]);
  }
  function sailboat(kind) {
    return function (c) {
      var w = "world", y = WATERLINE + 0.42, yacht = kind === "yacht", p0;
      if (yacht) {
        var low = c.min(function (q) { return Math.min(c.pt(q, "RightFoot")[1], c.pt(q, "LeftFoot")[1]); }); c.raise(WATERLINE + 0.7 - low); var H = c.med(c.hands), winch = has(c, /winch/), D = WATERLINE + 0.68;
        c.add([loft(w, [0, WATERLINE + 0.25, -5], [[0, 1.2, 0.4, 0], [3, 1.6, 0.45, 0], [7, 1.3, 0.45, 0], [10, 0.5, 0.35, -0.1], [11.4, 0.03, 0.05, -0.3]], WHITE, { r: [90, 0, 0] }), box(w, [0, D - 0.03, -1], [2.5, 0.05, 7, 0.02], "#C8B08A")]);
        if (winch) c.add([cone(w, [0, D, H[2]], 0.12, 0.07, H[1] - D - 0.05, STEEL), rod(w, [[-0.28, H[1], H[2]], [0.28, H[1], H[2]]], 0.02, BLK), torus(w, [0, H[1], H[2]], 0.16, 0.012, STEEL, { r: [0, 0, 90], spin: 520 })]);
        var mz = winch ? H[2] + 1.6 : H[2] + 0.12; c.add([rod(w, [[0, D, mz], [0, D + 8, mz - 0.1]], 0.07, STEEL), rod(w, [[0, D + 1.5, mz], [0.5, D + 1.4, mz - 3.6]], 0.05, STEEL), grid(w, [0, 0, 0], [[0, D + 1.6, mz, 0.5, D + 1.6, mz - 1.8, 0.5, D + 1.5, mz - 3.5], [0, D + 4.5, mz - 0.05, 0.4, D + 4.5, mz - 1.2, 0.45, D + 4.4, mz - 2.3], [0, D + 7.9, mz - 0.1, 0.1, D + 7.9, mz - 0.3, 0.15, D + 7.8, mz - 0.5]], "#EAF1F6")]);
        if (!winch) c.add([rod(w, [[0.06, D + 0.4, mz - 0.1], [0.06, D + 7.5, mz - 0.1]], 0.009, RED)]);
        return;
      }
      afloat(c, y + 0.13); p0 = c.pt(c.s[0], "Pelvis"); var trap = has(c, /trapeze/), f = c.mid(c.s[0]), gx = trap ? f[0] - 0.02 : p0[0], W2 = 0.72, cx = gx - W2, z = p0[2];
      if (trap) { c.raise(y - f[1]); }
      c.add([loft(w, [cx, WATERLINE + 0.14, z - 2.0], [[0, 0.62, 0.2, 0], [1.5, 0.74, 0.24, 0], [2.8, 0.6, 0.24, 0], [3.9, 0.2, 0.2, -0.04], [4.3, 0.02, 0.05, -0.12]], WHITE, { r: [90, 0, 0] }), box(w, [cx, y - 0.1, z - 0.7], [0.75, 0.04, 2.2, 0.015], "#3D6E9E"), box(w, [gx, y - 0.02, z - 0.6], [0.24, 0.07, 2.4, 0.03], WHITE), box(w, [cx - W2, y - 0.02, z - 0.6], [0.24, 0.07, 2.4, 0.03], WHITE), box(w, [cx, y - 0.04, z - 0.5], [0.06, 0.02, 2.0, 0.008], BLK),
        rod(w, [[cx, y - 0.1, z + 0.9], [cx, y + 5.4, z + 0.8]], 0.035, STEEL), node("boom", w, [cx - 0.35, y + 0.78, z - 1.6]), rod(w, [[cx, y + 0.82, z + 0.88], [cx - 0.35, y + 0.78, z - 1.6]], 0.026, STEEL),
        grid(w, [0, 0, 0], [[cx, y + 0.9, z + 0.86, cx - 0.36, y + 0.9, z - 0.4, cx - 0.35, y + 0.86, z - 1.55], [cx, y + 2.4, z + 0.84, cx - 0.4, y + 2.45, z - 0.2, cx - 0.42, y + 2.5, z - 1.2], [cx, y + 4, z + 0.82, cx - 0.26, y + 4, z + 0.2, cx - 0.36, y + 4, z - 0.5], [cx, y + 5.35, z + 0.8, cx - 0.05, y + 5.3, z + 0.7, cx - 0.1, y + 5.2, z + 0.55]], "#F2F6F9"), grid(w, [0, 0, 0], [[cx, y + 0.3, z + 2.2, cx - 0.3, y + 0.4, z + 1.2, cx - 0.4, y + 0.5, z + 0.5], [cx, y + 4, z + 0.9, cx - 0.04, y + 3.95, z + 0.85, cx - 0.05, y + 3.9, z + 0.8]], "#DCE9F2"),
        box(w, [cx, WATERLINE - 0.1, z - 2.1], [0.03, 0.6, 0.22, 0.01], WOOD), node("rud", w, [cx, y + 0.04, z - 2.0]), link("rhand", [0, 0, 0], "rud", [0, 0, 0], 0.012, WOOD), link("lhand", [0, 0, 0], "boom", [0, 0, 0], 0.009, RED)]);
      if (trap) c.add([node("mast", w, [cx, y + 4, z + 0.82]), link("pelvis", [0, 0.1, 0.14], "mast", [0, 0, 0], 0.006, STEEL)]);
    };
  }

  // ------------------------------------------------------------------------------------------------ scenery (on "world", under and around)
  function ground(col, size, o) { return function () { return [box("world", [0, -0.012, 0], [size || 26, 0.03, size || 26, 0.005], col, Object.assign({ sm: 0.15 }, o))]; }; }
  function pass(list, speed, span) { return list.map(function (d) { d.scroll = [speed, span]; return d; }); }
  function trees(speed) { var out = []; [[-6, 4], [7, 10], [-8, 17], [6.5, 23], [-6.5, 30], [8, 36]].forEach(function (p, i) { var h = 2.4 + (i % 3) * 0.6; out.push(cone("world", [p[0], 0, p[1]], 0.1, 0.07, 0.7, BROWN), cone("world", [p[0], 0.5, p[1]], 0.95, 0.02, h, "#2F5D43"), cone("world", [p[0], 0.5 + h * 0.4, p[1]], 0.7, 0.01, h * 0.8, "#376B4D")); }); return pass(out, speed, 42); }
  function gates(speed) { var out = []; [0, 1, 2, 3, 4, 5].forEach(function (i) { var x = i % 2 ? 1.5 : -1.5, col = i % 2 ? RED : BLUE; out.push(rod("world", [[0, 0, 0], [0, 1.8, 0]], 0.014, col), box("world", [0, 1.3, 0], [0.5, 0.35, 0.01, 0.004], col)); out[out.length - 2].p = [x, 0, i * 7]; out[out.length - 1].p = [x + (x > 0 ? 0.25 : -0.25), 1.3, i * 7]; }); return pass(out, speed, 42); }
  // While a hand holds on and the body pulls past it, the hand stays where it is and the body goes up by as much.
  function climbUp(c, re) {
    var names = (String(c.script).match(/[a-z_]+/g) || []);
    if (!names.some(function (n) { return re.test(n); })) return;
    var w = c.windows(re), feet = Math.min(c.pt(c.s[0], "RightFoot")[1], c.pt(c.s[0], "LeftFoot")[1]), got = [0], h = 0;
    for (var i = 1; i < c.s.length; i++) {
      var a = c.s[i - 1], b = c.s[i], on = w.some(function (v) { return b.t >= v[0] && b.t <= v[1]; });
      if (on) h += Math.max(0, a.RightHand[1] - b.RightHand[1], a.LeftHand[1] - b.LeftHand[1]);
      got.push(h);
    }
    c.raise(0.36 - feet);
    c.curve(function (t) { for (var i = 1; i < c.s.length; i++) if (c.s[i].t >= t) { var d = c.s[i].t - c.s[i - 1].t; return got[i - 1] + (got[i] - got[i - 1]) * clamp((t - c.s[i - 1].t) / Math.max(1e-4, d), 0, 1); } return h; });
  }
  var SCENE = {
    snow: function (c) { var run = /cut|carv|turn|tuck|wedge|stride|skat|double|ride|slalom|mogul|glide|herring|flat|board_|ski_/.test(c.script); return ground(SNOW, 44)(c).concat(trees(run ? 7 : 0)); },
    slalom_gates: function () { return gates(7); },
    ski_jump: function (c) { return ground(SNOW, 60)(c).concat(trees(14)); },
    moguls: function () { var o = []; for (var i = 0; i < 12; i++) o.push(ball("world", [(i % 2 ? 1 : -1) * 1.1, -0.15, i * 2.5], [0.9, 0.4, 0.9], "#E4EDF5", { sm: 0.1 })); return pass(o, 5, 30); },
    rail: function () { return [rod("world", [[0.0, 0.0, -2.2], [0.0, 0.36, -2.2]], 0.03, DARK), rod("world", [[0, 0, 2.2], [0, 0.36, 2.2]], 0.03, DARK), rod("world", [[0, 0.36, -3], [0, 0.36, 3]], 0.035, RED)]; },
    halfpipe: function () { var wall = function (k) { var rows = [-10, 10].map(function (z) { return [].concat.apply([], [0, 15, 30, 45, 60, 75, 90].map(function (a) { var r = a * Math.PI / 180; return [k * (2 + 2.4 * Math.sin(r)), 2.4 - 2.4 * Math.cos(r) + 0.01, z]; })); }); return grid("world", [0, 0, 0], rows, "#E6EEF5"); }; return [wall(1), wall(-1)]; },
    ice: ground(ICE, 30, { sm: 0.95 }),
    rink: function (c) { return ground(ICE, 30, { sm: 0.95 })(c).concat([box("world", [0, 0.005, 5], [26, 0.004, 0.3, 0.001], RED), box("world", [0, 0.005, -6], [26, 0.004, 0.3, 0.001], BLUE), torus("world", [0, 0.003, 5], 3, 0.02, BLUE), box("world", [0, 0.55, 14.9], [30, 1.1, 0.1, 0.03], WHITE), box("world", [0, 0.12, 14.84], [30, 0.2, 0.02, 0.005], YEL)]); },
    oval: function (c) { return ground(ICE, 30, { sm: 0.95 })(c).concat([-2.2, 2.2].map(function (x) { return box("world", [x, 0.005, 0], [0.06, 0.004, 28, 0.001], BLUE); }), pass([0, 1, 2, 3, 4, 5].map(function (i) { return cone("world", [-2.2, 0, i * 4], 0.06, 0.01, 0.16, ORG); }), 9, 24)); },
    curling_sheet: function (c) { return ground(ICE, 34, { sm: 0.9 })(c).concat([disc("world", [0, 0.0045, 10], 1.83, 0.003, BLUE), disc("world", [0, 0.006, 10], 1.22, 0.003, WHITE), disc("world", [0, 0.0075, 10], 0.61, 0.003, RED), disc("world", [0, 0.009, 10], 0.15, 0.003, WHITE)]); },
    water: function (c) {
      if (has(c, /superman|streamline|flutter|dolphin|front_crawl|breaststroke|survival_float|sculling|tread_water/)) { var fl = c.med(function (q) { return c.pt(q, "Pelvis"); })[1], up = has(c, /survival_float|tread_water|deep_water/); c.raise(WATERLINE - (up ? 0.62 : 0.06) - fl); }
      var o = [box("world", [0, WATERLINE - 0.17, 0], [40, 0.34, 40, 0.01], WATER, { al: 0.82, sm: 0.95 })], still = /easy_oars|artistic|boost|brace|roll\b|draw/.test(c.script), dir = /row/.test(c.script) ? -1 : 1; for (var i = 0; i < 14; i++) o.push(box("world", [((i * 37) % 19) - 9, WATERLINE + 0.004, i * 2], [0.9 + (i % 3) * 0.5, 0.006, 0.05, 0.002], "#D6EDF7", { al: 0.7, scroll: [still ? 0.2 : dir * 3.2, 28] })); return o; },
    lane_buoys: function () { var o = []; [-3, 3].forEach(function (x) { for (var i = 0; i < 8; i++) o.push(ball("world", [x, WATERLINE + 0.04, i * 3.5], 0.1, i % 4 ? YEL : RED)); }); return pass(o, -3.2, 28); },
    slalom_poles: function () { var o = []; [[-1.5, 2, GRN], [1.6, 8, RED], [-1.4, 14, GRN], [1.5, 20, GRN]].forEach(function (g) { [0, 1].forEach(function (k) { o.push(cone("world", [g[0] + k * 0.9 - 0.45, WATERLINE + 0.15, g[1]], 0.025, 0.025, 1.4, g[2]), cone("world", [g[0] + k * 0.9 - 0.45, WATERLINE + 0.6, g[1]], 0.027, 0.027, 0.3, WHITE)); }); }); return pass(o, 2.5, 26); },
    wave: function () { var rows = [-9, -4, 0, 4, 9].map(function (x) { return [].concat.apply([], [[-1.2, 0.05], [-2.2, 0.35], [-3.0, 1.05], [-3.3, 1.8], [-3.1, 2.3], [-2.6, 2.5], [-2.2, 2.35]].map(function (p) { return [x, WATERLINE + p[1] * (1 - Math.abs(x) * 0.045), p[0]]; })); }); return [grid("world", [0, 0, 0], rows, "#2E9BB8", { al: 0.88, sm: 0.95 }), rod("world", rows.map(function (r) { return r.slice(18, 21); }), 0.12, WHITE)].concat([-6, -3, 0, 3, 6].map(function (x, i) { return ball("world", [x, WATERLINE + 2.25 * (1 - Math.abs(x) * 0.045), -2.3], [0.5, 0.16, 0.22], WHITE, { bob: [0, 0.07, 0.05, 0.7, i * 0.2] }); })); },
    road: function (c) { var still = /track_stand|mount\b|pit/.test(c.script); return [box("world", [0, -0.008, 0], [7, 0.024, 44, 0.004], "#4A4E54", { sm: 0.1 })].concat(pass([0, 1, 2, 3, 4, 5, 6, 7].map(function (i) { return box("world", [1.6, 0.006, i * 5], [0.12, 0.004, 2.2, 0.001], WHITE); }), still ? 0 : 9, 40)); },
    race_track: function () { var o = [box("world", [0, -0.008, 0], [11, 0.024, 60, 0.004], "#3D4147", { sm: 0.1 })]; for (var i = 0; i < 20; i++) [-5.6, 5.6].forEach(function (x) { o.push(box("world", [x, 0.01, i * 2], [0.5, 0.04, 2, 0.005], i % 2 ? RED : WHITE, { scroll: [22, 40] })); }); return o; },
    velodrome: function (c) { return [box("world", [0, -0.008, 0], [8, 0.024, 44, 0.004], "#C99B63", { sm: 0.5 }), box("world", [-1.2, 0.006, 0], [0.05, 0.004, 44, 0.001], BLK), box("world", [-0.4, 0.006, 0], [0.05, 0.004, 44, 0.001], RED), box("world", [2, 0.006, 0], [0.05, 0.004, 44, 0.001], BLUE)].concat(pass([0, 1, 2, 3, 4].map(function (i) { return box("world", [3.95, 0.5, i * 8], [0.06, 1, 0.1, 0.01], WHITE); }), /track_stand/.test(c.script) ? 0 : 11, 40)); },
    dirt: function (c) { var o = [box("world", [0, -0.008, 0], [9, 0.024, 44, 0.004], "#9A7350", { sm: 0.05 })], j = /pump|jump|hop|table|flip|whip|drop|standing/.test(c.script); if (j) o = o.concat(pass([0, 1, 2, 3].map(function (i) { return ball("world", [2.6, -0.25, i * 6], [1.1, 0.75, 1.6], "#8A6444", { sm: 0.05 }); }), 5, 24)); return o; },
    trail: function (c) { return SCENE.dirt(c).concat(trees(4)); },
    sand: ground(SAND, 26, { sm: 0.05 }),
    tatami: function () { var o = []; for (var i = -3; i <= 3; i++) for (var j = -2; j <= 2; j++) o.push(box("world", [i, -0.005, j * 2], [0.99, 0.035, 1.99, 0.006], Math.max(Math.abs(i), Math.abs(j) * 1.6) > 2.9 ? "#C2473B" : "#E3C564", { sm: 0.1 })); return o; },
    wrestling_mat: function () { return [box("world", [0, -0.006, 0], [10, 0.036, 10, 0.01], "#2A5CA8", { sm: 0.15 }), disc("world", [0, 0.013, 0], 4.5, 0.004, "#E8B23A"), disc("world", [0, 0.0145, 0], 3.6, 0.004, "#2A5CA8"), disc("world", [0, 0.016, 0], 0.5, 0.004, RED)]; },
    boxing_ring: function () { var o = [box("world", [0, -0.006, 0], [6.4, 0.036, 6.4, 0.01], "#DCE4EC")]; [[3, 3], [3, -3], [-3, 3], [-3, -3]].forEach(function (p, i) { o.push(cone("world", [p[0], 0, p[1]], 0.05, 0.05, 1.5, i === 0 ? RED : i === 3 ? BLUE : WHITE)); }); [0.45, 0.8, 1.15, 1.45].forEach(function (y, i) { o.push(rod("world", [[-3, y, -3], [3, y, -3], [3, y, 3], [-3, y, 3], [-3, y, -3]], 0.014, i % 2 ? WHITE : RED)); }); return o; },
    octagon: function () { var pts = [], o = [disc("world", [0, 0.004, 0], 4.4, 0.012, "#D7DCE2")]; for (var i = 0; i <= 8; i++) { var a = (i + 0.5) * Math.PI / 4; pts.push([4.4 * Math.sin(a), 1.75, 4.4 * Math.cos(a)]); if (i < 8) o.push(cone("world", [4.4 * Math.sin(a), 0, 4.4 * Math.cos(a)], 0.05, 0.05, 1.8, BLK)); } o.push(rod("world", pts, 0.035, RED), rod("world", pts.map(function (p) { return [p[0], 0.9, p[2]]; }), 0.008, BLK), rod("world", pts.map(function (p) { return [p[0], 0.45, p[2]]; }), 0.008, BLK)); return o; },
    dohyo: function () { return [cone("world", [0, -0.02, 0], 3.4, 3.1, 0.03, "#C9A36B", { sm: 0.05 }), torus("world", [0, 0.02, 0], 2.27, 0.05, "#E5D3A1", { sm: 0.05 }), box("world", [0, 0.012, 0.35], [0.8, 0.005, 0.06, 0.002], WHITE), box("world", [0, 0.012, -0.35], [0.8, 0.005, 0.06, 0.002], WHITE)]; },
    piste: function () { return [box("world", [0, -0.007, 0], [1.6, 0.03, 14, 0.006], "#8F99A4", { mt: 0.5, sm: 0.5 }), box("world", [0, 0.011, 2], [1.6, 0.004, 0.05, 0.001], WHITE), box("world", [0, 0.011, -0.2], [1.6, 0.004, 0.05, 0.001], WHITE), box("world", [1.1, 0.5, 2], [0.2, 0.3, 0.12, 0.02], BLK), ball("world", [1.1, 0.72, 2], 0.05, RED), cone("world", [1.1, 0, 2], 0.03, 0.03, 0.4, STEEL)]; },
    street: ground("#A7ACB2", 18, { sm: 0.15 }),
    dojo: ground("#B98A55", 14, { sm: 0.6 }),
    stage: ground("#D8DCE4", 14, { sm: 0.4 }),
    floor_mat: function () { return [box("world", [0, -0.006, 0], [12, 0.036, 12, 0.01], "#3D6FB4", { sm: 0.1 }), box("world", [0, 0.013, 6], [12, 0.004, 0.08, 0.001], WHITE), box("world", [0, 0.013, -6], [12, 0.004, 0.08, 0.001], WHITE), box("world", [6, 0.013, 0], [0.08, 0.004, 12, 0.001], WHITE), box("world", [-6, 0.013, 0], [0.08, 0.004, 12, 0.001], WHITE)]; },
    high_jump: function (c) { var q = c.s.reduce(function (a, b) { return c.pt(b, "Pelvis")[1] > c.pt(a, "Pelvis")[1] ? b : a; }), p = c.pt(q, "Pelvis"), e = c.pt(c.s[c.s.length - 1], "Pelvis"), y = p[1] - 0.24, scis = /scissors/.test(c.script); if (scis) y = p[1] - 0.2; c.land = [p[2], 0.55]; return [rod("world", [[p[0] - 2, y, p[2]], [p[0] + 2, y, p[2]]], 0.015, YEL), cone("world", [p[0] - 2.05, 0, p[2]], 0.03, 0.03, y + 0.35, WHITE), cone("world", [p[0] + 2.05, 0, p[2]], 0.03, 0.03, y + 0.35, WHITE), box("world", [p[0], 0.06, Math.max(e[2], p[2]) + (scis ? 1.9 : 1.7)], [4.4, 0.14, 3, 0.05], BLUE)]; },
    vault_pit: function (c) { var q = c.s.reduce(function (a, b) { return c.pt(b, "Pelvis")[1] > c.pt(a, "Pelvis")[1] ? b : a; }), p = c.pt(q, "Pelvis"), y = p[1] - 0.3; return [rod("world", [[p[0] - 2.2, y, p[2]], [p[0] + 2.2, y, p[2]]], 0.015, YEL), cone("world", [p[0] - 2.25, 0, p[2]], 0.05, 0.04, y + 0.4, WHITE), cone("world", [p[0] + 2.25, 0, p[2]], 0.05, 0.04, y + 0.4, WHITE), box("world", [0, 0.1, p[2] + 2.1], [5, 0.24, 4, 0.08], BLUE)]; },
    // The ring lies under the whole throw; a throw that would turn its way out of it is drawn in to fit.
    throw_circle: function (c) {
      var shot = !/discus|hammer/.test(c.script + " " + c.opts.words), R = shot || /hammer/.test(c.script) ? 1.0675 : 1.25, lo = 1e9, hi = -1e9, x = c.med(c.mid)[0];
      c.s.forEach(function (q) { ["RightFoot", "LeftFoot"].forEach(function (k) { var z = c.pt(q, k)[2]; lo = Math.min(lo, z); hi = Math.max(hi, z); }); });
      var span = hi - lo, room = 2 * R - 0.3, k = span > room ? Math.max(0, (room - 0.75) / (span - 0.75)) : 1, z0 = c.pt(c.s[0], "Pelvis")[2], mid = (lo + hi) / 2;
      if (k < 1) { c.slide(function (q) { return (k - 1) * (q.Pelvis[2] - z0); }); mid = z0 + (mid - z0) * k; }
      c.ring = [x, mid, R];
      return [torus("world", [x, 0.008, mid], R, 0.016, WHITE), disc("world", [x, 0.005, mid], R, 0.01, "#A9AEB5")].concat(shot ? [box("world", [x, 0.05, mid + R + 0.06], [1.2, 0.1, 0.11, 0.02], WHITE)] : []);
    },
    // The diving board: its end under the feet, the rest running back over the pool's edge to its stand.
    springboard: function (c) {
      var b = c.opts.board || { height: 2, dir: 1, z: 0 }, d = b.dir, end = b.z + d * 0.16, y = b.height - 0.035;
      return [box("world", [0, y, end - d * 2.4], [0.5, 0.05, 4.8, 0.012], "#BFD3DC"), box("world", [0, y + 0.027, end - d * 2.4], [0.46, 0.004, 4.7, 0.001], "#5E8FA6", { sm: 0.05 }), rod("world", [[-0.3, y - 0.07, end - d * 2.7], [0.3, y - 0.07, end - d * 2.7]], 0.045, STEEL)]
        .concat([1, -1].map(function (x) { return box("world", [x * 0.34, (y - 0.05) / 2, end - d * 2.7], [0.1, y - 0.05, 0.5, 0.02], WHITE); }), [1, -1].map(function (x) { return rod("world", [[x * 0.36, y + 0.95, end - d * 4.8], [x * 0.36, y + 0.95, end - d * 2.7], [x * 0.36, y, end - d * 2.5]], 0.02, STEEL); }), [box("world", [0, y / 2, end - d * 4.6], [0.6, y, 0.12, 0.02], WHITE)]);
    },
    track_lanes: function () { var o = [box("world", [0, -0.008, 0], [8.6, 0.024, 44, 0.004], "#B5482F", { sm: 0.05 })]; for (var i = -3; i <= 3; i++) o.push(box("world", [i * 1.22 + 0.61, 0.006, 0], [0.05, 0.004, 44, 0.001], WHITE)); return o; },
    high_bar: function (c) { var q = c.s.reduce(function (a, b) { return c.hands(b)[1] < c.hands(a)[1] ? a : b; }), h = c.hands(c.s[0]); c.raise(Math.max(0, 2.75 - h[1])); h = c.hands(c.s[0]); return [rod("world", [[-1.2, h[1], h[2]], [1.2, h[1], h[2]]], 0.015, STEEL, { mt: 0.9 }), cone("world", [-1.2, 0, h[2]], 0.04, 0.03, h[1], WHITE), cone("world", [1.2, 0, h[2]], 0.04, 0.03, h[1], WHITE), rod("world", [[-1.2, h[1], h[2]], [-2.6, 0, h[2] + 1.6]], 0.006, STEEL), rod("world", [[1.2, h[1], h[2]], [2.6, 0, h[2] + 1.6]], 0.006, STEEL), rod("world", [[-1.2, h[1], h[2]], [-2.6, 0, h[2] - 1.6]], 0.006, STEEL), rod("world", [[1.2, h[1], h[2]], [2.6, 0, h[2] - 1.6]], 0.006, STEEL), box("world", [0, 0.02, 0], [3, 0.08, 8, 0.03], BLUE)].concat(q ? [] : []); },
    parallel_bars: function (c) { var f = function (q) { return c.hands(q); }, h = c.med(f); c.raise(Math.max(0, 1.75 - h[1])); h = c.med(f); var o = [box("world", [0, 0.02, 0], [3, 0.08, 6, 0.03], BLUE)]; [1, -1].forEach(function (k) { o.push(rod("world", [[k * 0.26, h[1] - 0.02, h[2] - 1.75], [k * 0.26, h[1] - 0.02, h[2] + 1.75]], 0.024, WOOD)); [-1.1, 1.1].forEach(function (z) { o.push(cone("world", [k * 0.26, 0, h[2] + z], 0.035, 0.03, h[1] - 0.04, STEEL)); }); }); return o; },
    pommel: function (c) { var h = c.med(c.hands); c.raise(Math.max(0, 1.12 - h[1])); h = c.med(c.hands); return [box("world", [h[0], h[1] - 0.22, h[2]], [1.6, 0.24, 0.36, 0.1], LEATHER), cone("world", [h[0] + 0.5, 0, h[2]], 0.06, 0.05, h[1] - 0.32, STEEL), cone("world", [h[0] - 0.5, 0, h[2]], 0.06, 0.05, h[1] - 0.32, STEEL), torus("world", [h[0] + 0.22, h[1] - 0.06, h[2]], 0.1, 0.018, STEEL, { r: [0, 90, 90] }), torus("world", [h[0] - 0.22, h[1] - 0.06, h[2]], 0.1, 0.018, STEEL, { r: [0, 90, 90] }), box("world", [0, 0.02, 0], [4, 0.08, 4, 0.03], BLUE)]; },
    beam: function (c) { var bx = c.med(function (q) { var a = c.pt(q, "RightFoot"), b = c.pt(q, "LeftFoot"); return Math.abs(a[1] - b[1]) < 0.06 ? [(a[0] + b[0]) / 2, 0, 0] : a[1] < b[1] ? a : b; })[0], low = c.min(function (q) { return Math.min(c.pt(q, "RightFoot")[1], c.pt(q, "LeftFoot")[1]); }); c.raise(1.25 - low); return [box("world", [bx, 1.17, 0], [0.12, 0.15, 5, 0.03], "#D9B78A"), cone("world", [bx, 0, 2], 0.08, 0.05, 1.1, STEEL), cone("world", [bx, 0, -2], 0.08, 0.05, 1.1, STEEL), box("world", [0, 0.02, 0], [4, 0.08, 7, 0.03], BLUE)]; },
    vault_table: function (c) { var q = c.s.filter(function (b) { return c.pt(b, "Pelvis")[1] > c.hands(b)[1] + 0.2; })[0], h = q ? c.hands(q) : [0, 1.2, 0.6], y = clamp(h[1] - 0.03, 0.9, 1.35); return [box("world", [0, y - 0.13, h[2]], [0.95, 0.26, 1.1, 0.1], RED), cone("world", [0, 0, h[2]], 0.3, 0.16, y - 0.24, STEEL), box("world", [0, 0.02, h[2] + 3], [3, 0.1, 4, 0.04], BLUE)]; },
    trampoline: function () { var rows = [-2.1, -1, 0, 1, 2.1].map(function (z) { return [].concat.apply([], [-1.1, -0.5, 0, 0.5, 1.1].map(function (x) { return [x, 0.006, z]; })); }); return [grid("world", [0, 0, 0], rows, "#F1F3F5"), rod("world", [[-1.4, 0.02, -2.5], [1.4, 0.02, -2.5], [1.4, 0.02, 2.5], [-1.4, 0.02, 2.5], [-1.4, 0.02, -2.5]], 0.04, BLUE), box("world", [0, 0.012, 0], [0.9, 0.004, 0.03, 0.001], RED), box("world", [0, 0.012, 0], [0.03, 0.004, 0.9, 0.001], RED), box("world", [1.75, 0.02, 0], [0.6, 0.06, 5, 0.02], BLUE), box("world", [-1.75, 0.02, 0], [0.6, 0.06, 5, 0.02], BLUE)]; },
    // The holds are where the hands and feet take hold, and stay there while the body climbs past them.
    climbing_wall: function (c) {
      climbUp(c, /^(climbing|speed_climb)$/);
      var LIMBS = ["RightHand", "LeftHand", "RightFoot", "LeftFoot"], z = c.max(function (q) { return Math.max(c.pt(q, "RightHand")[2], c.pt(q, "LeftHand")[2], c.pt(q, "RightFoot")[2] + 0.1, c.pt(q, "LeftFoot")[2] + 0.1); }) + 0.07, ice = /ice_climb/.test(c.script);
      var top = Math.max(4.6, c.max(function (q) { return c.hands(q)[1]; }) + 0.7), o = [box("world", [0, top / 2, z + 0.1], [5, top, 0.2, 0.02], ice ? "#CFE4F0" : "#B9BEC6", { sm: ice ? 0.9 : 0.1 })], cols = [RED, YEL, GRN, BLUE, ORG], at = [];
      c.wallTop = [top, z];
      if (ice) return o;
      LIMBS.forEach(function (k) {
        var foot = /Foot/.test(k), take = function (q) { var p = c.pt(q, k), y = p[1] - (foot ? 0.1 : 0.04), n = p[2] + (foot ? 0.1 : 0.02); if (y > 0.15 && z - p[2] < 0.5 && !at.some(function (v) { return Math.hypot(v[0] - p[0], v[1] - y) < 0.09; })) at.push([p[0], y, n]); };
        take(c.s[0]);
        for (var i = 2; i < c.s.length - 2; i++) { var y0 = c.pt(c.s[i - 2], k)[1], y1 = c.pt(c.s[i], k)[1], y2 = c.pt(c.s[i + 2], k)[1]; if (y1 - y0 > 0.004 && y2 - y1 < 0.004) take(c.s[i + 1]); }
      });
      for (var i = 0; i < 60; i++) { var x = ((i * 53) % 46) / 10 - 2.3, y = 0.3 + ((i * 29) % 60) / 60 * (top - 0.5); if (!at.some(function (v) { return Math.hypot(v[0] - x, v[1] - y) < 0.22; })) o.push(ball("world", [x, y, z - 0.01], [0.05 + (i % 3) * 0.02, 0.035, 0.045], cols[i % 5], { sm: 0.2 })); }
      at.forEach(function (v) { var d = Math.max(0.05, (z - v[2]) / 2 + 0.02); o.push(ball("world", [v[0], v[1], z - d + 0.02], [0.075, 0.03, d], ORG, { sm: 0.2 })); });
      return o;
    },
    climb_rope: function (c) { climbUp(c, /^rope_climb$/); var h = c.med(c.hands), top = Math.max(5.5, c.max(function (q) { return c.hands(q)[1]; }) + 0.8); return [rod("world", [[h[0], 0.05, h[2]], [h[0], top, h[2]]], 0.02, "#C9B27A", { sm: 0.1 })]; },
    vault_box: function (c) { var q = c.s.reduce(function (a, b) { return c.pt(b, "Pelvis")[1] > c.pt(a, "Pelvis")[1] ? b : a; }), wall = /cat_leap|wall_/.test(c.script); if (wall) { var z = c.max(function (b) { return Math.max(c.pt(b, "RightHand")[2], c.pt(b, "RightFoot")[2] + 0.12); }) + 0.05, top = /cat/.test(c.script) ? c.hands(c.s[c.s.length - 1])[1] - 0.03 : 3; return [box("world", [0, top / 2, z + 0.4], [4, top, 0.8, 0.03], "#8C939C")]; } var m = Math.min(c.pt(q, "RightFoot")[1], c.pt(q, "LeftFoot")[1], c.pt(q, "Pelvis")[1] - 0.25), h = clamp(m - 0.06, 0.35, 1.0); return [box("world", [0, h / 2, c.pt(q, "Pelvis")[2]], [2.2, h, 0.5, 0.04], "#B98A55", { sm: 0.2 })]; },
    range: function () { var o = []; [-1.6, -0.8, 0, 0.8, 1.6].forEach(function (x) { o.push(box("world", [x, 1.4, 10], [0.5, 0.5, 0.03, 0.01], WHITE), disc("world", [x, 1.4, 9.98], 0.18, 0.006, BLK, { r: [90, 0, 0] }), disc("world", [x, 1.4, 9.975], 0.09, 0.006, YEL, { r: [90, 0, 0] }), cone("world", [x, 0, 10.02], 0.02, 0.02, 1.2, STEEL)); }); return o; },
    clays: function () { return [0, 0.33, 0.66].map(function (u) { return disc("world", [-7, 2.2, 12], 0.1, 0.03, ORG, { track: [0.5].concat([].concat.apply([], [0, 1, 2, 3, 4, 5, 6].map(function (i) { var k = ((i / 6) + u) % 1; return [k * 14, 3.4 * Math.sin(Math.PI * k), k * 6, 0, 0, 0]; }))) }); }).slice(0, 1).concat([box("world", [-7, 0.35, 12], [0.7, 0.7, 0.7, 0.05], GRN)]); },
    lake: function () { return [box("world", [0, -0.006, 12.6], [40, 0.03, 24, 0.005], WATER, { al: 0.9, sm: 0.95 }), box("world", [0, 0.04, 0.55], [2.4, 0.06, 1.9, 0.02], WOOD)]; },
    lawn: ground("#5E9B57", 22, { sm: 0.05 }),
    piste_gravel: ground("#CDBb95".toUpperCase(), 14, { sm: 0.02 }),
    horse_fence: function (c) { var o = [], z = 0; [0.25, 0.5, 0.75, 1.0].forEach(function (y, i) { o.push(rod("world", [[-1.6, y, z], [1.6, y, z]], 0.05, i % 2 ? WHITE : RED)); }); [-1.75, 1.75].forEach(function (x) { o.push(box("world", [x, 0.7, z], [0.2, 1.4, 0.6, 0.03], WHITE)); });
      // The ground comes toward the horse, so each fence passes under it at the top of the jump.
      var low = c.min(function (q) { return c.pt(q, "Pelvis")[1]; }), tops = c.s.filter(function (q, i) { var y = c.pt(q, "Pelvis")[1], p = c.s[i - 1], n = c.s[i + 1]; return y > low + 0.35 && p && n && c.pt(p, "Pelvis")[1] < y && c.pt(n, "Pelvis")[1] <= y; }).map(function (q) { return q.t; });
      if (!tops.length) tops = [c.last + 1];
      o.forEach(function (d) { d.on = undefined; d.par = "fence"; });
      return [node("fence", "world", [0, 0, 0], { track: c.track(function (q, t) { var m = tops.reduce(function (a, b) { return Math.abs(b - t) < Math.abs(a - t) ? b : a; }); return [0, 0, clamp((m - t) * 5.2, -7, 9) - 0.15]; }) })].concat(o); },
    arena: ground("#D3B98C", 30, { sm: 0.03 }),
    steeple: function (c) { var q = c.s.filter(function (b) { return Math.min(c.pt(b, "RightFoot")[1], c.pt(b, "LeftFoot")[1]) > 0.5; })[0], z = q ? c.pt(q, "Pelvis")[2] : 0.4; return [box("world", [0, 0.82, z], [3.6, 0.13, 0.13, 0.02], WHITE), box("world", [0, 0.82, z], [0.5, 0.134, 0.134, 0.02], RED), box("world", [1.7, 0.4, z], [0.1, 0.8, 0.6, 0.02], WHITE), box("world", [-1.7, 0.4, z], [0.1, 0.8, 0.6, 0.02], WHITE), box("world", [0, 0.0, z + 2], [3.6, 0.02, 3.6, 0.005], WATER, { al: 0.9, sm: 0.95 })]; },
    goalball_court: function () { return [box("world", [0, 0.005, 1.2], [9, 0.008, 0.05, 0.002], WHITE), box("world", [0, 0.005, -1.6], [9, 0.008, 0.05, 0.002], WHITE), rod("world", [[-4.5, 0, 13], [-4.5, 1.3, 13], [4.5, 1.3, 13], [4.5, 0, 13]], 0.06, RED)]; },
    wheel_court: ground("#C99B63", 16, { sm: 0.5 })
  };

  // ------------------------------------------------------------------------------------------------ carried as part of the body's gear
  function shaft(ext, r, col, more) { return function (c) { c.add([Object.assign(link("lhand", [0, 0, 0], "rhand", [0, 0, 0], r, col, { ext: ext }), { n: "shaft" }), ball("lhand", [0, 0, 0], r * 1.2, col)], more ? par(more(), "shaft") : []); }; }
  var HOLD = {
    shinai: shaft(0.78, 0.014, "#D9B978", function () { return [disc("", [0, 0, 0.06], 0.042, 0.008, LEATHER, { r: [90, 0, 0] })]; }),
    longsword: shaft(0.95, 0.012, STEEL, function () { return [box("", [0, 0, 0.05], [0.24, 0.02, 0.02, 0.006], DARK), box("", [0, 0, 0.5], [0.04, 0.008, 0.9, 0.003], STEEL, { mt: 0.9, sm: 0.9 })]; }),
    bo_staff: function (c) { c.add([rod("hands", [[-0.9, 0, 0], [0.9, 0, 0]], 0.015, WOOD)]); },
    escrima_sticks: function (c) { c.add(both(function (s) { return [node("stk" + s, s + "hand", [0, 0, 0], { r: [60, 0, 0] })].concat(par([rod("", [[0, -0.1, 0], [0, 0.56, 0]], 0.014, WOOD)], "stk" + s)); })); },
    axe: shaft(0.28, 0.016, WOOD, function () { return [box("", [0, -0.05, 0.24], [0.02, 0.2, 0.1, 0.006], STEEL, { mt: 0.8 })]; }),
    fishing_rod: shaft(2.1, 0.008, DARK, function () { return [disc("", [0, -0.05, -0.16], 0.035, 0.05, STEEL, { r: [0, 0, 90], spin: 300 }), rod("", [[0, 0, 2.1], [0, -0.9, 2.9]], 0.0025, WHITE)]; }),
    fly_rod: function (c) { var s = c.opts.left ? "l" : "r", o = s === "r" ? "l" : "r"; c.add([node("flyrod", s + "hand", [0, 0, 0], { r: [60, 0, 0] })], par([rod("", [[0, -0.14, 0], [0, 2.4, 0]], 0.006, "#4B6B4E"), rod("", [[0, -0.14, 0], [0, 0.1, 0]], 0.013, "#D8B98A"), disc("", [0, -0.12, 0.05], 0.045, 0.025, STEEL, { r: [0, 0, 90] }), rod("", [[0, 2.4, 0], [0, 2.2, 0.9], [0, 1.4, 2.2]], 0.003, "#E8E05A")], "flyrod"), [node("flyring", s + "hand", [0, 0.06, 0]), link(o + "hand", [0, 0, 0], "flyring", [0, 0, 0], 0.003, "#E8E05A")]); },
    vault_pole: function (c) {
      // Carried, then planted: the far end drops into the box and stays there while the hands swing over it.
      var h0 = c.s.reduce(function (a, b) { return c.pt(b, "RightHand")[1] > c.pt(a, "RightHand")[1] && b.t < c.last * 0.4 ? b : a; }), tp = h0.t, box0 = [0, 0.02, c.pt(h0, "Pelvis")[2] + 1.1], top = c.s.reduce(function (a, b) { return c.pt(b, "Pelvis")[1] > c.pt(a, "Pelvis")[1] ? b : a; }).t;
      c.add([node("ptop", "world", [0, 0, 0], { track: c.track(function (q) { var h = c.pt(q, "RightHand"); if (q.t <= top - 0.1) return h; var u = clamp((q.t - top + 0.1) / 0.8, 0, 1); return [0.3 * u, lerp(3.6, 0.3, u), box0[2] - 4 * u - 0.3]; }) }), node("pend", "world", [0, 0, 0], { track: c.track(function (q) { var l = c.pt(q, "LeftHand"), r = c.pt(q, "RightHand"); if (q.t >= tp) return box0; var d = [l[0] - r[0], l[1] - r[1], l[2] - r[2]], n = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]) || 1, u = clamp((q.t - tp + 0.25) / 0.25, 0, 1); return [lerp(r[0] + d[0] / n * 3.2, box0[0], u), lerp(r[1] + d[1] / n * 3.2, box0[1], u), lerp(r[2] + d[2] / n * 3.2, box0[2], u)]; }) }), link("ptop", [0, 0, 0], "pend", [0, 0, 0], 0.02, YEL)]);
      c.parts[c.parts.length - 1].par = "ptop"; delete c.parts[c.parts.length - 1].on;
    },
    caber: function (c) { var t = c.s.filter(function (q) { return c.hands(q)[1] > 1.6; })[0] || c.s[c.s.length - 1], tr = t.t; c.add([node("caber", "world", [0, 0, 0], { track: c.track(function (q) { var h = c.hands(q.t < tr ? q : t), u = clamp((q.t - tr) / 0.9, 0, 1); return [h[0], (q.t < tr ? h[1] - 0.05 : h[1] + 2.2 * Math.sin(Math.PI * Math.min(1, u)) * 0.6 - (h[1] - 0.2) * u * u), h[2] + 2.6 * u, 170 * u, 0, 0]; }) })], par([rod("", [[0, 0, 0], [0, 4.4, 0]], 0.095, "#9B744B", { sm: 0.1 })], "caber")); },
    yoke: function (c) { c.add([rod("chest", [[-0.7, 0.5, -0.12], [0.7, 0.5, -0.12]], 0.04, BLK), rod("seat", [[-0.66, 0.5, 0], [-0.66, -0.75, 0]], 0.03, RED), rod("seat", [[0.66, 0.5, 0], [0.66, -0.75, 0]], 0.03, RED)], [-1, 1].map(function (k) { return disc("seat", [k * 0.82, -0.45, 0], 0.22, 0.12, BLK, { r: [0, 0, 90] }); }), [-1, 1].map(function (k) { return rod("seat", [[k * 0.66, -0.75, -0.5], [k * 0.66, -0.75, 0.5]], 0.03, RED); })); },
    farmers_handles: function (c) { c.add(both(function (s) { return [rod(s + "hand", [[0, 0, -0.6], [0, 0, 0.6]], 0.016, STEEL), disc(s + "hand", [0, 0, 0.45], 0.2, 0.08, BLK, { r: [90, 0, 0] }), disc(s + "hand", [0, 0, -0.45], 0.2, 0.08, BLK, { r: [90, 0, 0] })]; })); },
    log_bar: function (c) { c.add([rod("hands", [[-0.62, 0, 0.03], [0.62, 0, 0.03]], 0.13, WOOD, { sm: 0.1 }), disc("hands", [0.78, 0, 0.03], 0.22, 0.14, BLK, { r: [0, 0, 90] }), disc("hands", [-0.78, 0, 0.03], 0.22, 0.14, BLK, { r: [0, 0, 90] })]); },
    ribbon: function (c) { var s = c.opts.left ? "l" : "r", o = [node("rib", s + "hand", [0, 0, 0], { r: [60, 0, 0] })], n = 22; o = o.concat(par([rod("", [[0, -0.05, 0], [0, 0.5, 0]], 0.006, WHITE)], "rib")); for (var i = 0; i < n; i++) { var p = i ? "ribs" + (i - 1) : "rib"; o.push({ n: "ribs" + i, par: p, p: i ? [0, 0.16, 0] : [0, 0.5, 0], osc: [26, 1.6, num(-i * 0.14), i % 2 ? 0.3 : 1, 0, 1] }); o.push({ sh: "box", par: "ribs" + i, p: [0, 0.08, 0], s: [0.055, 0.17, 0.004, 0.001], c: i % 2 ? "#E2407C" : "#F06A9B" }); } c.add(o); },
    rhythmic_hoop: function (c) { var s = c.opts.left ? "l" : "r"; c.add([torus(s + "hand", [0, 0, 0.4], 0.4, 0.011, ORG, { r: [0, 0, 90] })]); },
    rhythmic_clubs: function (c) { c.add(both(function (s) { return [node("cl" + s, s + "hand", [0, 0, 0], { r: [60, 0, 0] })].concat(par([cone("", [0, 0, 0], 0.01, 0.012, 0.22, WHITE), cone("", [0, 0.2, 0], 0.013, 0.032, 0.18, RED), ball("", [0, 0.39, 0], 0.033, RED), ball("", [0, -0.02, 0], 0.017, RED)], "cl" + s)); })); },
    rhythmic_rope: function (c) { c.add([rod("hands", [[-0.25, 0, 0], [-0.3, -0.35, 0.12], [-0.12, -0.75, 0.2], [0.12, -0.75, 0.2], [0.3, -0.35, 0.12], [0.25, 0, 0]], 0.01, "#E2407C")]); },
    pompoms: function (c) { c.add(both(function (s) { var o = []; for (var i = 0; i < 12; i++) { var a = i * 2.4, b = i * 0.5; o.push(box(s + "hand", [0.05 * Math.cos(a), 0.05 * Math.sin(a), 0.02], [0.03, 0.26, 0.012, 0.004], i % 2 ? RED : WHITE, { r: [num(a * 57), num(b * 57), num(a * 31)] })); } o.push(ball(s + "hand", [0, 0, 0], 0.09, RED)); return o; })); },
    baton: function (c) { var s = c.opts.left ? "l" : "r"; c.add([node("bat", s + "hand", [0, 0, 0], { spin: 520 })], par([rod("", [[0, -0.34, 0], [0, 0.34, 0]], 0.006, STEEL, { mt: 0.9 }), ball("", [0, 0.35, 0], 0.028, WHITE), ball("", [0, -0.35, 0], 0.022, WHITE)], "bat")); },
    lasso: function (c) { var s = c.opts.left ? "l" : "r"; c.add([torus(s + "hand", [0, 0.02, 0.45], 0.45, 0.008, "#D9C48F", { r: [6, 0, 0], osc: [10, 1.6, 0, 1, 0, 1] }), torus((s === "r" ? "l" : "r") + "hand", [0, -0.06, 0], 0.11, 0.016, "#D9C48F", { r: [0, 0, 90] }), link((s === "r" ? "l" : "r") + "hand", [0, 0, 0], s + "hand", [0, 0, 0], 0.007, "#D9C48F")]); },
    ice_axes: function (c) { c.add(both(function (s) { return [node("ax" + s, s + "hand", [0, 0, 0], { r: [30, 0, 0] })].concat(par([rod("", [[0, -0.06, 0], [0, 0.22, 0.04], [0, 0.42, 0.02]], 0.014, BLK), rod("", [[0, 0.42, -0.1], [0, 0.43, 0.02], [0, 0.36, 0.18]], 0.01, STEEL)], "ax" + s)); })); },
    climb_rope_line: function (c) { var w = c.wallTop || [4.6, c.max(function (q) { return c.hands(q)[2]; })]; c.add([node("belay", "world", [0, w[0] - 0.1, w[1] - 0.12]), link("pelvis", [0, 0.04, 0.14], "belay", [0, 0, 0], 0.007, BLUE)]); },
    tow_rope_ski: function (c) { towed(c); },
    // A speargun: 1.1 m barrel ahead of the right hand's grip, butt behind it, the spear along the top.
    speargun: function (c) { var s = c.opts.left ? "l" : "r"; c.add([node("sg", s + "hand", [0, 0, 0])], par([rod("", [[0, 0.16, 0], [0, -1.0, 0]], 0.014, DARK), rod("", [[0, 0.05, 0.02], [0, -1.25, 0.02]], 0.004, STEEL, { mt: 0.9 }), box("", [0, 0.02, -0.05], [0.025, 0.1, 0.03, 0.006], DARK)], "sg")); },
    // Ski jumping skis (2.4 m). The rig has no ankle pitch, so skis fixed to the foot stood at right angles to the shin
    // and a lying-forward flight showed them pointing at the sky. They sit on the level sole anchor (the sole, turned
    // only with the athlete): flat on the snow while a foot is down, and in the air tips up about 10 deg, opened in a V.
    jumping_skis: function (c) {
      c.raise(0.045); c.add(WEAR.ski_boots());
      var low = c.min(function (q) { return Math.min(c.pt(q, "RightFoot")[1], c.pt(q, "LeftFoot")[1]); });
      ["Right", "Left"].forEach(function (S) {
        var s = S[0].toLowerCase(), k = s === "r" ? 1 : -1;
        c.add([node("jski" + s, s + "level", [0, -0.03, 0], { track: c.track(function (q) {
          var up = clamp((c.pt(q, S + "Foot")[1] - low - 0.06) / 0.3, 0, 1); up = up * up * (3 - 2 * up);
          return [0, 0, 0, -10 * up, k * 12 * up, 0];
        }) })], par([box("", [0, 0, 0.12], [0.11, 0.018, 2.24, 0.006], YEL), box("", [0, 0.02, 1.33], [0.104, 0.014, 0.18, 0.006], YEL, { r: [-18, 0, 0] }), box("", [0, 0.02, 0], [0.088, 0.022, 0.32, 0.008], BLK)], "jski" + s));
      });
    },
    // A paintball marker cradled along the forearm while the hands are busy (crawling, reloading): a 30 cm body,
    // 25 cm barrel out past the hand, the hopper on top and the air tank as the stock back along the arm.
    paintball_marker: function (c) { var s = c.opts.left ? "l" : "r"; c.add([box(s + "fore", [0, -0.2, 0.07], [0.04, 0.3, 0.07, 0.012], DARK), rod(s + "fore", [[0, -0.33, 0.08], [0, -0.6, 0.08]], 0.011, BLK),
      ball(s + "fore", [0, -0.17, 0.15], [0.09, 0.13, 0.09], "#2E7D32", { sm: 0.6 }), cone(s + "fore", [0, -0.04, 0.07], 0.03, 0.03, 0.2, STEEL)]); },
    // Dance heels (latin and ballroom): a closed shoe on a 6 cm heel; the strap round the ankle.
    dance_heels: function () { return both(function (s) { return [box(s + "foot", [0, 0.05, 0.05], [0.09, 0.05, 0.22, 0.03], "#C79A6B"), box(s + "foot", [0, 0.085, -0.02], [0.092, 0.035, 0.1, 0.015], "#C79A6B"), cone(s + "foot", [0, -0.01, -0.07], 0.009, 0.014, 0.06, DARK), torus(s + "foot", [0, 0.11, -0.03], 0.045, 0.005, "#C79A6B", { r: [90, 0, 0] })]; }); },
    // A rag tucked in at the back of the waistband (rag tag, a flag to pull): 30 cm hanging, 8 cm wide.
    flag_rag: function () { return [box("pelvis", [0.06, -0.1, -0.15], [0.08, 0.3, 0.008, 0.003], RED, { r: [0, 0, 6] })]; },
    // A swimming kickboard (44 x 30 x 3 cm foam) held out in front by both hands.
    swim_float: function () { return [box("hands", [0, -0.01, 0.12], [0.3, 0.03, 0.44, 0.012], "#2E86DE", { sm: 0.3 })]; },
    // An arm wrestling table: pads under the elbow, a peg for the free hand, and the other arm in the grip.
    arm_table: function (c) {
      var q = c.s[0], h = c.pt(q, "RightHand"), y = clamp(h[1] - 0.3, 0.85, 1.1), z = h[2] + 0.02, l = c.pt(q, "LeftHand"), s = c.opts.left ? "l" : "r";
      c.add([box("world", [0, y - 0.04, z + 0.12], [0.92, 0.05, 0.66, 0.02], DARK), box("world", [0.2, y, z - 0.04], [0.2, 0.05, 0.2, 0.02], RED), box("world", [-0.2, y, z + 0.26], [0.2, 0.05, 0.2, 0.02], BLUE), cone("world", [l[0], y - 0.02, l[2]], 0.016, 0.016, 0.16, STEEL), cone("world", [0, 0, z + 0.12], 0.05, 0.05, y - 0.06, STEEL), box("world", [0, 0.02, z + 0.12], [0.8, 0.04, 0.6, 0.02], DARK), node("foe", "world", [-0.06, y + 0.04, z + 0.36]),
        link(s + "hand", [0, -0.02, 0.04], "foe", [0, 0, 0], 0.038, BLUE), ball(s + "hand", [0, -0.02, 0.045], [0.045, 0.055, 0.04], BLUE)]);
    },
    // Shuffleboard: the cue's head stays on the court behind the disc; the disc is let go at the end of each push.
    shuffle_set: function (c) {
      var s = c.opts.left ? "Left" : "Right", LEN = 1.5, head = function (q) { var h = c.pt(q, s + "Hand"); return [h[0] * 0.8, 0.03, h[2] + Math.sqrt(Math.max(0.1, LEN * LEN - h[1] * h[1]))]; };
      var v = 0, at = null, free = false, pz = null, X = head(c.s[0])[0];
      var tr = c.track(function (q) { var h = head(q), d = pz == null ? 0 : (h[2] - pz) / DT; pz = h[2]; if (at == null) at = h[2] + 0.12;
        if (!free) { if (h[2] + 0.12 > at || v === 0) at = Math.max(at, h[2] + 0.12); v = Math.max(v * 0.98, d); if (v > 0.8 && d < v * 0.6) { free = true; v = clamp(v * 1.9, 3.2, 5.5); } } else { at += v * DT; v = Math.max(0, v - 1.3 * DT); if (d < -0.5 && v < 2.2) { free = false; at = h[2] + 0.12; v = 0; } }
        return [X, 0.016, at]; });
      c.add([box("world", [X, -0.006, 5.5], [1.83, 0.02, 13, 0.004], "#3E7D6B", { sm: 0.4 }), node("cuehead", "world", [0, 0, 0], { track: c.track(head) }), link(s[0].toLowerCase() + "hand", [0, 0, -0.12], "cuehead", [0, 0.01, 0], 0.012, WOOD)], par([box("", [0, -0.01, 0.02], [0.17, 0.025, 0.05, 0.01], DARK)], "cuehead"), [disc("world", [0, 0, 0], 0.075, 0.025, RED, { track: tr, sm: 0.8 })]);
      var line = function (a, b) { return rod("world", [[X + a[0], 0.008, a[1]], [X + b[0], 0.008, b[1]]], 0.012, WHITE); };
      c.add([line([-0.9, 11], [0.9, 11]), line([0, 7.6], [-0.9, 11]), line([0, 7.6], [0.9, 11]), line([-0.3, 8.7], [0.3, 8.7]), line([-0.6, 9.9], [0.6, 9.9]), line([0, 8.7], [0, 11]), disc("world", [X + 0.35, 0.02, 9.2], 0.075, 0.025, "#1C1F25"), disc("world", [X - 0.3, 0.02, 10.3], 0.075, 0.025, "#1C1F25")]);
    },
    tug_rope: function (c) { var h = c.med(c.hands); c.add([rod("world", [[h[0], h[1], h[2] - 0.6], [h[0], h[1], h[2] + 9]], 0.024, "#C9B27A"), box("world", [h[0], h[1], h[2] + 3], [0.02, 0.2, 0.1, 0.004], RED)]); },
    tackle_shield: function (c) { var h = c.med(c.hands); c.add([box("world", [0, 0.75, h[2] + 0.35], [0.5, 1.2, 0.3, 0.1], BLUE)]); }
  };

  // Everything wearable by id: simple lists are wrapped so that all take the context.
  var GEAR = {};
  function reg(map) { Object.keys(map).forEach(function (k) { GEAR[k] = function (c) { var r = map[k](c); if (Array.isArray(r) && r.length && r[0] && typeof r[0] === "object" && !Array.isArray(r[0])) c.add(r); }; }); }
  reg(WEAR); reg(SCENE); reg(HOLD);
  var RIDE = {
    alpine_skis: skis(1.68, 0.075, RED, { poles: 1.12 }), race_skis: skis(1.6, 0.068, BLUE, { poles: 1.12 }), park_skis: skis(1.72, 0.09, YEL, { poles: 1.0, twin: true }), cross_country_skis: skis(1.95, 0.045, WHITE, { poles: 1.42 }), skate_skis: skis(1.85, 0.044, GRN, { poles: 1.5 }), roller_skis: skis(0.7, 0.05, STEEL, { poles: 1.42 }), water_ski: function (c) { c.raise(WATERLINE); skis(1.65, 0.16, ORG, { flat: true })(c); towed(c); },
    figure_skates: skates("figure"), hockey_skates: skates("hockey"), speed_skates: skates("speed"), inline_skates: skates("inline"), roller_skates: skates("roller"),
    snowboard: deck(1.54, 0.27, 0.014, BLUE, { bind: true }), skateboard: deck(0.8, 0.205, 0.012, WOOD, { wheels: true, grip: true }), longboard: deck(1.02, 0.23, 0.014, WOOD, { wheels: true, grip: true }), mountainboard: deck(1.05, 0.24, 0.02, GRN, { wheels: true, bind: true }), sandboard: deck(1.4, 0.27, 0.014, ORG, { bind: true }),
    surfboard: deck(1.85, 0.5, 0.06, WHITE, { surf: true, float: WATERLINE - 0.03 }), bodyboard: deck(1.05, 0.54, 0.06, YEL, { surf: true, float: WATERLINE - 0.03 }), sup_board: deck(3.2, 0.78, 0.11, "#49B6B0", { surf: true, face: true, float: WATERLINE - 0.04, after: function (c) { single(c, 0.7, 0.19, 0.42, DARK); } }), windsurf_board: deck(2.5, 0.62, 0.11, YEL, { surf: true, float: WATERLINE - 0.04, after: sail }), kite_board: deck(1.4, 0.42, 0.02, ORG, { bind: true, float: WATERLINE, after: kite }), wake_board: deck(1.4, 0.42, 0.025, "#7A3FC0", { bind: true, float: WATERLINE, after: towed }), skim_board: deck(1.2, 0.5, 0.016, GRN, { surf: true, float: 0.01 }),
    road_bike: bike("road"), track_bike: bike("track"), tt_bike: bike("tt"), bmx_bike: bike("bmx"), mountain_bike: bike("mtb"), city_bike: bike("city"),
    horse: horse("horse"), bull: horse("bull"), motorbike: moto("road"), motocross_bike: moto("motocross"), jet_ski: moto("jet_ski"), race_car: car("formula"), go_kart: car("kart"),
    sports_wheelchair: wheelchair("court"), racing_wheelchair: wheelchair("racing"), hand_cycle: wheelchair("hand_cycle"), bobsled: sled("bobsled"), luge_sled: sled("luge"), skeleton_sled: sled("skeleton"), hockey_sledge: sledge,
    scull: row("scull"), sweep_shell: row("sweep"), kayak: paddleBoat("kayak"), slalom_kayak: paddleBoat("slalom_kayak"), surf_ski: paddleBoat("surf_ski"), canoe: paddleBoat("canoe"), dragon_boat: paddleBoat("dragon_boat"), outrigger: paddleBoat("outrigger"), raft: paddleBoat("raft"), dinghy: sailboat("dinghy"), yacht: sailboat("yacht")
  };
  Object.keys(RIDE).forEach(function (k) { GEAR[k] = function (c) { RIDE[k](c); }; });

  // ------------------------------------------------------------------------------------------------ air, small wheels, sleds and the rest
  function aloft(c, y) { var p = c.med(function (q) { return c.pt(q, "Pelvis"); }); c.raise(y - p[1]); return c.med(function (q) { return c.pt(q, "Pelvis"); }); }
  // Up in the air only while the flying moves last: a launch starts on the ground, a landing ends there.
  function flightOf(c, re, y) {
    var w = c.only(re); if (!w.length) return false;
    var p = c.med(function (q) { return c.pt(q, "Pelvis"); })[1];
    c.curve(function (t) { var m = 0; w.forEach(function (a) { m = Math.max(m, Math.min(a[0] <= 0.02 ? 1 : clamp((t - a[0]) / 1.2, 0, 1), a[1] >= c.last - 0.06 ? 1 : clamp((a[1] - t) / 1.2, 0, 1))); }); m = m * m * (3 - 2 * m); return (y - p) * m; });
    return true;
  }
  function canopy(c, span, deep, high, col, col2, open) {
    var rows = [0, 1, 2].map(function (r) { return [].concat.apply([], [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1].map(function (u) { return [u * span / 2 * (1 - 0.1 * u * u), -high * 0.34 * u * u, (r - 1) * deep / 2 * (1 - 0.5 * u * u)]; })); });
    // Thrown out of the pack it streams up, then fills.
    var wing = open ? node("wing", "world", [0, 0, 0], { grow: [open, open + 1.1], track: c.track(function (q, t) { var p = c.pt(q, "Pelvis"), u = clamp((t - open) / 0.7, 0, 1); return [p[0], p[1] + lerp(0.2, high, u), p[2] + lerp(-0.15, 0.15, u), lerp(-70, 0, clamp((t - open - 0.3) / 0.9, 0, 1)), 0, 0]; }) }) : node("wing", "pelvis", [0, high, 0.15], { osc: [3, 0.22, 0, 0, 0, 1] });
    c.add([wing], par([grid("", [0, 0, 0], rows, col), grid("", [0, 0.015, 0], rows.map(function (r) { return r.slice(9, 18); }), col2)], "wing"));
    c.add(both(function (s, k) { return [-0.9, -0.45, -0.12].map(function (u) { return link("pelvis", [k * 0.17, 0.3, 0.06], "wing", [-k * u * span / 2, -high * 0.34 * u * u, 0], 0.004, WHITE); }).concat([link(s + "hand", [0, 0, 0], "wing", [k * span * 0.38, -high * 0.2, -deep * 0.3], 0.004, YEL)]); }));
  }
  function packOn(c, col, s) { c.add([box("chest", [0, 0.02, -0.19], s || [0.32, 0.46, 0.17, 0.05], col), rod("chest", [[0.12, 0.2, -0.12], [0.13, 0.16, 0.14], [0.12, -0.2, 0.12]], 0.014, BLK), rod("chest", [[-0.12, 0.2, -0.12], [-0.13, 0.16, 0.14], [-0.12, -0.2, 0.12]], 0.014, BLK)]); }
  function dog(id, x, z, col, ph) {
    return [node(id, "world", [x, 0.42, z], { bob: [0, 0.03, 0, 2.6, ph] })].concat(par([loft("", [0, 0, -0.34], [[0, 0.07, 0.08, 0], [0.16, 0.11, 0.13, 0], [0.5, 0.12, 0.15, 0], [0.66, 0.08, 0.1, -0.06]], col, { r: [90, 0, 0] }), ball("", [0, 0.2, 0.44], [0.075, 0.08, 0.1], col), cone("", [0, 0.18, 0.5], 0.045, 0.025, 0.1, WHITE, { r: [90, 0, 0] }), cone("", [0.045, 0.26, 0.41], 0.025, 0.004, 0.07, DARK), cone("", [-0.045, 0.26, 0.41], 0.025, 0.004, 0.07, DARK), rod("", [[0, 0.1, 0.28], [0, 0.2, 0.42]], 0.06, col), rod("", [[0, 0.06, -0.34], [0, 0.2, -0.46], [0, 0.26, -0.4]], 0.025, WHITE)], id),
      [[0.07, 0.24, 0], [-0.07, 0.24, 0.5], [0.07, -0.26, 0.45], [-0.07, -0.26, 0.95]].reduce(function (o, l, i) { return o.concat([{ n: id + "l" + i, par: id, p: [l[0], -0.06, l[1]], osc: [34, 2.6, l[2] + ph, 1, 0, 0] }], par([rod("", [[0, 0, 0], [0, -0.18, l[1] > 0 ? 0.02 : -0.04], [0, -0.34, 0.02]], 0.024, col)], id + "l" + i)); }, []));
  }
  var MORE = {
    paraglider: function (c) { flightOf(c, /paraglide_(fly|turn|spiral|flare)/, 3.4); canopy(c, 8.6, 2.2, 5.6, ORG, WHITE); c.add([box("pelvis", [0, -0.1, -0.14], [0.42, 0.34, 0.34, 0.1], BLUE), box("pelvis", [0, 0.22, -0.2], [0.38, 0.5, 0.16, 0.06], BLUE)]); },
    hang_glider: function (c) {
      var p = aloft(c, 3.2), h = c.med(c.hands), top = p[1] + 1.25, zc = p[2] + 0.35;
      c.add([node("hg", "world", [0, 0, 0], { track: c.track(function (q) { var r = c.pt(q, "RightHand"), l = c.pt(q, "LeftHand"); return [0, (r[1] + l[1]) / 2 - h[1], 0, 0, 0, num(clamp(Math.atan2(r[1] - l[1], r[0] - l[0]) * 57.3, -30, 30))]; }) })]);
      c.add(par([grid("", [0, 0, 0], [[0, top, zc + 1.5, 0, top, zc + 1.5, 0, top, zc + 1.5], [-2.4, top - 0.1, zc + 0.2, 0, top + 0.08, zc + 0.2, 2.4, top - 0.1, zc + 0.2], [-4.8, top - 0.22, zc - 1.2, 0, top, zc - 1.0, 4.8, top - 0.22, zc - 1.2]], RED), grid("", [0, 0.02, 0], [[0, top, zc + 1.5, 0, top, zc + 1.5, 0, top, zc + 1.5], [-1.2, top, zc + 0.2, 0, top + 0.08, zc + 0.2, 1.2, top, zc + 0.2], [-1.4, top - 0.04, zc - 1.0, 0, top, zc - 1.0, 1.4, top - 0.04, zc - 1.0]], WHITE),
        rod("", [[0, top - 0.02, zc + 1.5], [0, top - 0.02, zc - 1.1]], 0.02, STEEL), rod("", [[-0.5, h[1], h[2]], [0.5, h[1], h[2]]], 0.014, BLK), rod("", [[0.5, h[1], h[2]], [0.05, top, zc + 0.1]], 0.016, STEEL), rod("", [[-0.5, h[1], h[2]], [-0.05, top, zc + 0.1]], 0.016, STEEL)], "hg"));
      c.add([node("hang", "world", [0, top, zc - 0.1]), link("pelvis", [0, 0.1, -0.12], "hang", [0, 0, 0], 0.008, BLK)]); packOn(c, DARK, [0.3, 0.7, 0.12, 0.05]);
    },
    parachute_pack: function (c) { aloft(c, 2.6); var w = c.only(/skydive_pull/); if (w.length) canopy(c, 5.4, 2.2, 4.4, BLUE, YEL, w[0][0] + 1.15); packOn(c, RED); },
    parachute: function (c) { aloft(c, 2.6); canopy(c, 5.4, 2.2, 4.4, BLUE, YEL); packOn(c, RED); },
    wingsuit: function (c) {
      aloft(c, 2.6); packOn(c, DARK);
      c.add(both(function (s, k) { return [node("ws" + s, "pelvis", [k * 0.1, 0, 0]), link(s + "hand", [0, 0, 0], "ws" + s, [0, 0, 0], 0.02, RED), link(s + "foot", [0, 0, 0], s === "r" ? "wsl" : "wsr", [0, 0, 0], 0.02, RED)]; }));
      ["Right", "Left"].forEach(function (S) { var H = c.med(function (q) { return c.pt(q, S + "Hand"); }), P = c.med(function (q) { return c.pt(q, "Pelvis"); }), C = c.med(function (q) { return c.pt(q, "Chest"); }), R = c.med(function (q) { return c.pt(q, "RightFoot"); }), L = c.med(function (q) { return c.pt(q, "LeftFoot"); });
        c.add([grid("world", [0, 0.02, 0], [C.concat(H), P.concat([(H[0] + P[0]) / 2, (H[1] + P[1]) / 2, (H[2] + P[2]) / 2])], RED)]); if (S === "Right") c.add([grid("world", [0, 0.02, 0], [P.concat(P), R.concat(L)], RED)]); });
    },
    flyboard: function (c) {
      var m = c.med(c.mid); c.raise(2.1 - m[1]);
      c.add(both(function (s) { return [box(s + "foot", [0, -0.045, 0.02], [0.2, 0.07, 0.42, 0.03], BLUE), node("jet" + s, s + "foot", [0, -0.1, 0.02]), cone(s + "foot", [0, -0.1, 0.02], 0.05, 0.11, 0.9, "#DFF2FA", { r: [180, 0, 0], al: 0.75 })]; }));
      c.add([node("sea", "world", [0, WATERLINE, m[2] - 0.2]), link("rfoot", [0, -0.9, 0], "sea", [0.1, 0, 0], 0.12, "#DFF2FA"), link("lfoot", [0, -0.9, 0], "sea", [-0.1, 0, 0], 0.12, "#DFF2FA"), disc("world", [0, WATERLINE + 0.02, m[2] - 0.2], 0.9, 0.02, WHITE, { al: 0.6 })]);
    },
    // A board on a mast above the water, and the wing the rider holds up in the hands.
    wing_foil: function (c) {
      deck(1.5, 0.55, 0.1, WHITE, { surf: true, float: WATERLINE + 0.42 })(c); c.add([box("board", [0, -0.5, 0], [0.02, 0.8, 0.12, 0.006], DARK), box("board", [0, -0.88, 0.1], [0.75, 0.015, 0.16, 0.006], DARK), box("board", [0, -0.88, -0.45], [0.36, 0.012, 0.1, 0.005], DARK), rod("board", [[0, -0.88, 0.2], [0, -0.88, -0.5]], 0.016, DARK)]);
      var rows = [0, 1, 2].map(function (r) { return [].concat.apply([], [-1, -0.6, -0.2, 0.2, 0.6, 1].map(function (u) { return [u * 1.7, 0.95 - 0.75 * u * u, (1 - r) * 0.62 * (1 - 0.55 * u * u)]; })); });
      c.add([grid("hands", [0, 0, 0], rows, ORG, { al: 0.95 }), rod("hands", rows[0].reduce(function (o, v, i) { if (i % 3 === 0) o.push(rows[0].slice(i, i + 3)); return o; }, []), 0.055, ORG), rod("hands", [[0, 0.93, 0.6], [0, 0.9, -0.5]], 0.04, WHITE), rod("hands", [[-0.28, 0.02, 0], [0.28, 0.02, 0]], 0.014, BLK), rod("hands", [[-0.26, 0.02, 0], [-0.2, 0.9, 0.1]], 0.006, BLK), rod("hands", [[0.26, 0.02, 0], [0.2, 0.9, 0.1]], 0.006, BLK)]);
    },
    kneeboard: function (c) { var f = c.min(function (q) { return c.pt(q, "Pelvis")[1]; }); c.raise(WATERLINE + 0.42 - f); var p = c.med(function (q) { return c.pt(q, "Pelvis"); }); c.add([node("kb", "world", [0, WATERLINE + 0.05, p[2] + 0.1], { bob: [0, 0.02, 0, 0.8, 0] })], par([loft("", [0, 0, -0.65], [[0, 0.2, 0.03, 0], [0.4, 0.27, 0.045, 0], [1.0, 0.24, 0.04, 0], [1.3, 0.06, 0.02, -0.06]], BLUE, { r: [90, 0, 0] }), box("", [0, 0.05, 0], [0.4, 0.05, 0.7, 0.02], BLK)], "kb")); towed(c); },
    tow_tube: function (c) { var p = aloft(c, WATERLINE + 0.42); c.add([torus("world", [0, WATERLINE + 0.16, p[2] + 0.05], 0.5, 0.2, YEL), disc("world", [0, WATERLINE + 0.12, p[2] + 0.05], 0.42, 0.06, RED)]); towed(c); },
    kick_scooter: function (c) {
      // The scooter goes where the standing foot goes; when the rider hops it comes up with the feet.
      var low = function (q) { return Math.min(c.pt(q, "RightFoot")[1], c.pt(q, "LeftFoot")[1]); }, f = c.min(low), push = has(c, /_push/); c.raise(0.1 - f); f = 0.1;
      var l = function (q) { return c.pt(q, "LeftFoot"); }, rel = c.med(function (q) { var h = c.hands(q), a = l(q); return [h[0] - a[0], h[1] - a[1], h[2] - a[2]]; }), back = push ? 0.05 : 0.17, hop = has(c, /hop/);
      c.add([node("sc", "world", [0, 0, 0], { track: c.track(function (q) { return [0, hop ? Math.max(0, low(q) - f) : 0, l(q)[2], 0, 0, 0]; }) })], par([box("", [0, 0.065, -back], [0.12, 0.025, 0.56, 0.01], BLK), wheel("", [0, 0.055, -back - 0.34], 0.055, 0.014, BLU2, { spin: 1200 }), wheel("", [0, 0.055, rel[2] + 0.1], 0.055, 0.014, BLU2, { spin: 1200 }), rod("", [[0, 0.07, -back + 0.25], [0, 0.16, rel[2] + 0.06]], 0.018, STEEL), rod("", [[0, 0.06, rel[2] + 0.1], [0, 0.45, rel[2] + 0.06]], 0.018, STEEL)], "sc"), [link("", [0, 0.44, rel[2] + 0.06], "bars", [0, 0, 0], 0.016, STEEL, { par: "sc" }), rod("hands", [[-0.28, 0, 0], [0.28, 0, 0]], 0.014, BLK)]);
      c.parts.splice(c.parts.length - 2, 0, node("bars", "hands", [0, 0, 0]));
    },
    unicycle: function (c) { var s; footHeight(c, 0.3); s = seatOf(c); c.add([wheel("ride", [0, 0.0, 0], 0.3, 0.025, BLK, { spin: 260 }), rod("ride", [[0.06, 0, 0], [0.06, 0.34, 0], [0, 0.4, s[2] * 0.4], [0, s[1] - 0.16, s[2]]], 0.014, STEEL), rod("ride", [[-0.06, 0, 0], [-0.06, 0.34, 0], [0, 0.4, s[2] * 0.4]], 0.014, STEEL), box("ride", [0, s[1] - 0.13, s[2]], [0.14, 0.06, 0.28, 0.03], BLK)]); c.add(both(function (k, d) { return [box(k + "foot", [0, -0.015, 0.05], [0.1, 0.02, 0.09, 0.006], BLK), node("uh" + k, "ride", [d * 0.07, 0, 0]), link(k + "foot", [-d * 0.04, -0.015, 0.05], "uh" + k, [0, 0, 0], 0.011, STEEL)]; })); },
    pogo_stick: function (c) { c.raise(0.28); c.add([node("pg", "world", [0, 0, 0], { track: c.track(function (q) { var m = c.mid(q), h = c.hands(q); return [0, m[1], m[2], num(Math.atan2(h[2] - m[2], h[1] - m[1]) * 57.3), 0, 0]; }) })], par([rod("", [[0, -0.3, 0], [0, 0.1, 0]], 0.018, STEEL), rod("", [[0, 0, 0], [0, 0.98, 0]], 0.028, RED), ball("", [0, -0.3, 0], 0.032, BLK), box("", [0, -0.03, 0.02], [0.36, 0.025, 0.1, 0.008], BLK), rod("", [[-0.18, 0.96, 0], [0.18, 0.96, 0]], 0.015, BLK)], "pg")); },
    hula_hoop_ring: function (c) { c.add([node("hh", "pelvis", [0, 0.02, 0], { r: [8, 0, 0], spin: 0 })]); c.add([torus("world", [0, 0, 0], 0.46, 0.014, "#E2407C", { track: c.track(function (q, t) { var p = c.pt(q, "Pelvis"), a = t * 6.6; return [p[0] + 0.27 * Math.sin(a), p[1] + 0.06 + 0.02 * Math.sin(a * 2), p[2] + 0.27 * Math.cos(a), num(-5 * Math.cos(a)), 0, num(5 * Math.sin(a))]; }) })]); },
    slack_line: function (c) {
      c.raise(0.5); var f = c.min(function (q) { return Math.min(c.pt(q, "RightFoot")[1], c.pt(q, "LeftFoot")[1]); }), z0 = c.min(function (q) { return c.mid(q)[2]; }) - 2, z1 = c.max(function (q) { return c.mid(q)[2]; }) + 3, y = f - 0.006;
      c.add([box("world", [0, y, (z0 + z1) / 2], [0.05, 0.006, z1 - z0, 0.001], YEL)]); [[z0, -1], [z1, 1]].forEach(function (a) { c.add([cone("world", [0, 0, a[0] + a[1] * 0.15], 0.17, 0.13, 3.4, BROWN, { sm: 0.05 }), torus("world", [0, y, a[0] + a[1] * 0.15], 0.165, 0.025, "#4F8F4C"), ball("world", [0, 3.7, a[0] + a[1] * 0.2], [1.3, 1.1, 1.3], "#3F7D45", { sm: 0.05 })]); });
    },
    dance_pole: function (c) {
      // Round the pole, not round oneself: the hands stay on it and the body is carried about them.
      if (has(c, /pole_(spin|sit|invert)/)) { var h0 = c.hands(c.s[0]), raw = c.s.map(function (q) { return c.hands(q); }), near = function (q) { var i = c.s.indexOf(q); return raw[Math.max(0, i)]; }; if (has(c, /pole_spin/)) { c.slide(function (q) { return h0[2] - near(q)[2]; }); c.sway(function (q) { return h0[0] - near(q)[0]; }); } }
      var h = has(c, /pole_spin/) ? c.hands(c.s[0]) : c.med(c.hands); c.add([rod("world", [[h[0], 0.02, h[2]], [h[0], 3.6, h[2]]], 0.0225, STEEL, { mt: 0.9, sm: 0.95 }), disc("world", [h[0], 0.02, h[2]], 0.16, 0.03, DARK), disc("world", [h[0], 3.6, h[2]], 0.16, 0.03, DARK)]); },
    aerial_silks: function (c) { climbUp(c, /^rope_climb$/); var h = c.med(c.hands), top = Math.max(6, c.max(function (q) { return c.hands(q)[1]; }) + 1.5); c.add([node("rig", "world", [h[0], top, h[2]]), link("hands", [0.02, 0, 0], "rig", [0.05, 0, 0], 0.028, "#B3246B"), link("hands", [-0.02, 0, 0], "rig", [-0.05, 0, 0], 0.028, "#B3246B"), node("tail", "world", [h[0], 0.04, h[2]]), link("hands", [0.02, 0, 0], "tail", [0.06, 0, 0], 0.028, "#B3246B"), link("hands", [-0.02, 0, 0], "tail", [-0.06, 0, 0], 0.028, "#B3246B"), rod("world", [[h[0] - 1.2, top, h[2]], [h[0] + 1.2, top, h[2]]], 0.04, STEEL)]); },
    sit_ski: function (c) {
      var p = c.med(function (q) { return c.pt(q, "Pelvis"); }); c.raise(0.46 - p[1]); p = c.med(function (q) { return c.pt(q, "Pelvis"); }); var f = c.med(c.mid), y = p[1] - 0.13, z = p[2];
      c.add([box("world", [0, y - 0.02, z], [0.38, 0.05, 0.4, 0.02], BLK), box("world", [0, y + 0.12, z - 0.2], [0.38, 0.26, 0.05, 0.02], RED), rod("world", [[0.12, y - 0.02, z + 0.1], [0.12, f[1] - 0.06, f[2]]], 0.014, STEEL), rod("world", [[-0.12, y - 0.02, z + 0.1], [-0.12, f[1] - 0.06, f[2]]], 0.014, STEEL)].concat([0.14, -0.14].reduce(function (o, x) { return o.concat([box("world", [x, 0.02, z + 0.2], [0.045, 0.02, 1.7, 0.006], BLUE), box("world", [x, 0.035, z + 1.1], [0.045, 0.016, 0.22, 0.005], BLUE, { r: [-16, 0, 0] }), rod("world", [[x, 0.03, z - 0.14], [x, y - 0.04, z - 0.14]], 0.014, STEEL), rod("world", [[x, 0.03, z + 0.3], [x, y - 0.06, z + 0.16]], 0.014, STEEL)]); }, [])));
      c.add(both(function (s, k) { var S = k > 0 ? "RightHand" : "LeftHand"; return [node("sp" + s, "world", [0, 0, 0], { track: c.track(function (q) { var h = c.pt(q, S), a = clamp((h[2] - z) * 0.9, -1.0, 0.25), l = Math.sqrt(Math.max(0.05, 1.25 - h[1] * h[1])); return [h[0] + k * 0.05, Math.max(0.02, h[1] - 0.9), h[2] - Math.max(0.2, l - 0.2) * (a > 0 ? 0.7 : 1)]; }) }), link(s + "hand", [0, 0.03, 0], "sp" + s, [0, 0, 0], 0.009, WHITE)]; }));
    },
    mono_ski: function (c) {
      var p = c.med(function (q) { return c.pt(q, "Pelvis"); }); c.raise(0.62 - p[1]); p = c.med(function (q) { return c.pt(q, "Pelvis"); }); var lean = function (q) { var r = c.pt(q, "RightFoot"), l = c.pt(q, "LeftFoot"); return Math.atan2(r[1] - l[1], r[0] - l[0]) * 57.3; };
      c.add([node("mono", "world", [0, 0, 0], { track: c.track(function (q) { var a = c.pt(q, "Pelvis"), g = lean(q); return [a[0] + Math.sin(g / 57.3) * (a[1] - 0.02), 0.02, a[2], 0, num(g * 0.6), num(g)]; }) })], par([box("", [0, 0, 0.2], [0.075, 0.018, 1.7, 0.006], RED), box("", [0, 0.025, 1.12], [0.075, 0.016, 0.2, 0.005], RED, { r: [-16, 0, 0] }), rod("", [[0, 0.02, 0], [0, 0.2, -0.16], [0, 0.4, 0.02]], 0.03, STEEL), rod("", [[0, 0.04, 0.16], [0, 0.4, 0.06]], 0.022, YEL), loft("", [0, 0.4, 0.04], [[0, 0.13, 0.2, 0], [0.1, 0.19, 0.26, 0], [0.18, 0.2, 0.25, -0.01]], BLUE), box("", [0, 0.72, -0.2], [0.4, 0.4, 0.06, 0.025], BLUE)], "mono"));
      c.add(both(function (s, k) { var S = k > 0 ? "RightHand" : "LeftHand"; return [node("or" + s, "world", [0, 0, 0], { track: c.track(function (q) { var h = c.pt(q, S); return [h[0] + k * 0.12, 0.03, h[2] + 0.16]; }) }), link(s + "hand", [0, 0, 0], "or" + s, [0, 0.02, 0], 0.013, STEEL)].concat(par([box("", [0, 0, 0.04], [0.06, 0.014, 0.42, 0.005], RED)], "or" + s)); }));
    },
    toboggan: function (c) { var p = c.med(function (q) { return c.pt(q, "Pelvis"); }), f = c.med(c.mid); c.raise(0.28 - p[1]); c.add([0.2, 0.07, -0.07, -0.2].map(function (x) { return rod("world", [[x, 0.1, p[2] - 0.4], [x, 0.1, f[2] + 0.05], [x, 0.24, f[2] + 0.22], [x, 0.36, f[2] + 0.12]], 0.02, WOOD); }).concat([0.16, -0.16].map(function (x) { return rod("world", [[x, 0.02, p[2] - 0.5], [x, 0.02, f[2]], [x, 0.16, f[2] + 0.2]], 0.014, STEEL); }), [link("hands", [0, 0, 0], "tip", [0, 0, 0], 0.008, RED), node("tip", "world", [0, 0.34, f[2] + 0.14])])); },
    dog_sled: function (c) {
      var m = c.med(c.mid), h = c.med(c.hands), run = has(c, /dog_sled_push/); if (!run) c.raise(0.08 - c.min(function (q) { return Math.min(c.pt(q, "RightFoot")[1], c.pt(q, "LeftFoot")[1]); })); h = c.med(c.hands);
      c.add([-0.22, 0.22].reduce(function (o, x) { return o.concat([rod("world", [[x, 0.04, h[2] - 0.7], [x, 0.04, h[2] + 1.5], [x * 0.6, 0.3, h[2] + 1.8]], 0.018, WOOD), rod("world", [[x, 0.05, h[2] + 0.1], [x, h[1] - 0.05, h[2]]], 0.016, WOOD), rod("world", [[x, 0.34, h[2] + 0.1], [x, 0.3, h[2] + 1.5]], 0.014, WOOD)]); }, []), [rod("world", [[-0.24, h[1] - 0.05, h[2]], [0, h[1] + 0.02, h[2]], [0.24, h[1] - 0.05, h[2]]], 0.016, WOOD), box("world", [0, 0.24, h[2] + 0.8], [0.4, 0.2, 1.3, 0.05], RED), rod("world", [[0, 0.3, h[2] + 1.8], [0, 0.42, h[2] + 6.4]], 0.008, BLK)]);
      [[0.32, 3.2, "#8E9299", 0], [-0.32, 3.2, "#4A4F57", 0.3], [0.32, 4.8, "#C9B79A", 0.6], [-0.32, 4.8, "#8E9299", 0.8], [0.32, 6.3, "#4A4F57", 0.15], [-0.32, 6.3, "#E4E1DA", 0.5]].forEach(function (d, i) { c.add(dog("dog" + i, d[0], h[2] + d[1], d[2], d[3])); });
    },
    snowmobile: function (c) {
      footHeight(c, 0.36); var a = "ride", s = seatOf(c), b = barsOf(c); s[1] = Math.min(s[1], 0.62);
      c.add([box(a, [0, -0.16, -0.35], [0.38, 0.26, 1.25, 0.12], BLK), box(a, [0, 0.02, -0.3], [0.62, 0.05, 1.3, 0.02], DARK), box(a, [0, s[1] / 2 - 0.08, -0.35], [0.26, Math.max(0.1, s[1] - 0.12), 0.9, 0.04], DARK), box(a, [0, s[1] - 0.17, -0.35], [0.3, 0.14, 0.95, 0.05], BLK), loft(a, [0, 0.12, 0.1], [[0, 0.3, 0.2, 0], [0.45, 0.34, 0.24, 0], [0.9, 0.2, 0.16, 0.06], [1.15, 0.05, 0.05, 0.14]], GRN, { r: [90, 0, 0], sm: 0.9 }), box(a, [0, b[1] + 0.02, b[2] + 0.26], [0.34, 0.3, 0.02, 0.01], "#9CC6DD", { al: 0.5, r: [-35, 0, 0] }), rod(a, [[0, 0.2, b[2] + 0.2], [0, b[1], b[2]]], 0.02, STEEL), rod(a, [[-0.34, b[1], b[2]], [0.34, b[1], b[2]]], 0.014, BLK)].concat([0.42, -0.42].reduce(function (o, x) { return o.concat([rod(a, [[x, -0.33, 0.2], [x, -0.33, 1.2], [x, -0.2, 1.4]], 0.03, YEL), rod(a, [[x, -0.32, 0.7], [x * 0.4, 0.0, 0.75]], 0.016, STEEL)]); }, [])));
    },
    quad_bike: function (c) {
      footHeight(c, 0.36); var a = "ride", s = seatOf(c), b = barsOf(c), f = Math.max(0.6, b[2] + 0.15); s[1] = Math.min(s[1], 0.62);
      [[0.44, f], [-0.44, f], [0.44, -0.6], [-0.44, -0.6]].forEach(function (k) { c.add([wheel(a, [k[0], -0.1, k[1]], 0.26, 0.1, BLK, { spin: 1200 }), rod(a, [[k[0], -0.1, k[1]], [0, -0.04, k[1]]], 0.02, STEEL), box(a, [k[0], 0.2, k[1]], [0.26, 0.04, 0.5, 0.02], RED)]); });
      c.add([box(a, [0, 0, 0], [0.3, 0.26, 0.8, 0.06], DARK), box(a, [0, s[1] / 2 - 0.06, -0.3], [0.24, Math.max(0.1, s[1] - 0.1), 0.6, 0.05], DARK), box(a, [0, s[1] - 0.2, -0.3], [0.28, 0.14, 0.7, 0.05], BLK), loft(a, [0, 0.2, 0.05], [[0, 0.16, 0.14, 0], [0.35, 0.2, 0.14, 0], [0.75, 0.1, 0.08, 0.04]], RED, { r: [90, 0, 0], sm: 0.9 }), rod(a, [[0, 0.2, b[2] + 0.1], [0, b[1], b[2]]], 0.02, STEEL), rod(a, [[-0.36, b[1], b[2]], [0.36, b[1], b[2]]], 0.014, BLK), box(a, [0.2, -0.03, 0.02], [0.18, 0.03, 0.4, 0.01], DARK), box(a, [-0.2, -0.03, 0.02], [0.18, 0.03, 0.4, 0.01], DARK)]);
    },
    powerboat: function (c) {
      var p = aloft(c, WATERLINE + 0.56), h = c.med(c.hands), z = p[2];
      c.add([node("pb", "world", [0, WATERLINE, z], { bob: [0, 0.05, 0, 0.9, 0] })], par([loft("", [0, 0.06, -2.2], [[0, 0.8, 0.34, 0], [2, 0.9, 0.36, 0], [4.2, 0.6, 0.3, -0.08], [5.6, 0.05, 0.06, -0.3]], RED, { r: [90, 0, 0], sm: 0.95 }), box("", [0, 0.36, 1.1], [1.1, 0.1, 1.5, 0.05], WHITE), box("", [0, 0.36, -0.22], [0.5, 0.5, 0.1, 0.04], BLK), box("", [0.5, 0.46, 0.3], [0.16, 0.26, 2.2, 0.06], WHITE), box("", [-0.5, 0.46, 0.3], [0.16, 0.26, 2.2, 0.06], WHITE), box("", [0, 0.36, 0.06], [0.5, 0.12, 0.5, 0.04], BLK), box("", [0, 0.62, 0.95], [1.1, 0.34, 0.03, 0.01], "#9CC6DD", { al: 0.5, r: [-40, 0, 0] }), box("", [0.25, 0.3, -2.4], [0.3, 0.7, 0.3, 0.08], BLK), box("", [-0.25, 0.3, -2.4], [0.3, 0.7, 0.3, 0.08], BLK)], "pb"), [torus("hands", [0, 0, 0], 0.17, 0.014, BLK, { r: [70, 0, 0] }), rod("world", [h, [0, h[1] - 0.15, h[2] + 0.4]], 0.02, STEEL)]);
    }
  };
  var BLU2 = "#2463C4";
  Object.keys(MORE).forEach(function (k) { RIDE[k] = MORE[k]; GEAR[k] = function (c) { RIDE[k](c); }; });
  // Held, worn or set up, without lifting the body.
  var KIT = {
    sky: function () { var o = [box("world", [0, 0.02, 0], [90, 0.02, 90, 0.005], "#5E8F55", { sm: 0.05 })]; for (var i = 0; i < 9; i++) o.push(box("world", [((i * 37) % 40) - 20, 0.05 + i * 0.012, ((i * 23) % 44) - 18], [7 + i % 4 * 2, 0.012, 6 + i % 3 * 3, 0.002], ["#7BA35A", "#C2B063", "#4D7F49"][i % 3], { sm: 0.05, scroll: [2.4, 44] })); for (i = 0; i < 6; i++) o.push(ball("world", [(i % 2 ? 1 : -1) * (13 + i * 2), 4.5 + (i % 3) * 1.6, i * 6], [2.4, 0.5, 1.5], "#E9F0F6", { sm: 0, scroll: [3.4, 40] })); return o; },
    scuba_tank: function (c) { c.add([cone("chest", [0, -0.3, -0.21], 0.088, 0.088, 0.5, YEL, { sm: 0.8 }), ball("chest", [0, 0.2, -0.21], [0.088, 0.06, 0.088], YEL), cone("chest", [0, 0.24, -0.21], 0.025, 0.025, 0.06, STEEL), node("reg", "head", [0, -0.05, 0.125]), link("chest", [0.04, 0.27, -0.2], "reg", [0.04, 0, 0], 0.011, BLK), disc("head", [0, -0.05, 0.135], 0.032, 0.035, BLK, { r: [90, 0, 0] })]); packOn(c, DARK, [0.3, 0.42, 0.08, 0.03]); },
    dive_mask: function () { return [box("head", [0, 0.035, 0.115], [0.16, 0.075, 0.05, 0.02], "#9CC6DD", { al: 0.6 }), box("head", [0, 0.035, 0.105], [0.175, 0.09, 0.035, 0.02], BLK), torus("head", [0, 0.035, 0], 0.112, 0.008, BLK)]; },
    snorkel_tube: function () { return [rod("head", [[0, -0.055, 0.125], [0.07, -0.065, 0.12], [0.115, -0.02, 0.06], [0.12, 0.18, 0.0], [0.11, 0.27, -0.04]], 0.011, ORG)]; },
    snowshoes: function () { return both(function (s) { return [torus(s + "foot", [0, -0.01, 0.1], 0.13, 0.012, RED), torus(s + "foot", [0, -0.01, -0.08], 0.1, 0.012, RED), box(s + "foot", [0, -0.01, 0.02], [0.2, 0.006, 0.5, 0.003], DARK), box(s + "foot", [0, 0.06, -0.02], [0.115, 0.11, 0.28, 0.03], DARK)]; }); },
    walking_poles: function (c) { c.add(both(function (s, k) { return [node("wp" + s, s + "hand", [0, 0, 0], { r: [0, 0, 0] }), node("wg" + s, "world", [0, 0, 0], { track: c.track(function (q) { var h = c.pt(q, k > 0 ? "RightHand" : "LeftHand"), l = Math.min(1.1, h[1]); return [h[0] + k * 0.04, 0, h[2] - Math.sqrt(Math.max(0, 1.21 - l * l)) * 0.6]; }) }), link(s + "hand", [0, 0.04, 0], "wg" + s, [0, 0.01, 0], 0.008, STEEL)]; })); },
    // A flight of steps that comes down to meet each foot, like an escalator the climber keeps pace with.
    stair_flight: function (c) {
      var H = 0.17, D = 0.28, o = [], R = function (q) { return c.pt(q, "RightFoot"); }, L = function (q) { return c.pt(q, "LeftFoot"); };
      // The foot that is going back is the one standing: the steps go with it. Steps are alike, so a jump of two is not seen.
      var tr = c.track(function (q, t) { var n = c.at(Math.min(c.last, t + DT)), p = c.at(Math.max(0, t - DT)), f = R(n)[2] - R(p)[2] < L(n)[2] - L(p)[2] ? R(q) : L(q); return [0, f[1], f[2]]; });
      // Between two values the jump itself must not be drawn: keep the path in one piece, then bring it back near the start.
      for (var i = 7; i + 5 < tr.length; i += 6) { var dz = tr[i + 2] - tr[i - 4], k = Math.round(dz / (2 * D)); tr[i + 1] = num(tr[i + 1] - k * 2 * H); tr[i + 2] = num(tr[i + 2] - k * 2 * D); }
      var down = Math.ceil((tr[3] - tr[tr.length - 4]) / D) + 6; c.add([node("st", "world", [0, 0, 0], { track: tr })]);
      for (i = -5; i < down + 4; i++) o.push(box("", [0, i * H - 0.02 - H / 2, i * D], [1.5, H, D, 0.004], i % 2 ? "#8E959E" : "#B4BAC2", { sm: 0.1 }));
      c.add(par(o, "st")); var p = c.med(function (q) { return c.pt(q, "Pelvis"); });
      c.add([rod("world", [[-0.8, p[1] - 0.55, p[2] - 0.9], [-0.8, p[1] + 1.15, p[2] + 1.9]], 0.025, STEEL)]);
    },
    // The stone stands in front of the stick's head until the arm is at its fastest, then runs on alone.
    curling_stick: function (c) {
      var S = c.opts.left ? "Left" : "Right", head = function (q) { var h = c.pt(q, S + "Hand"), l = 1.35; return [h[0] * 0.95, 0.12, h[2] + Math.sqrt(Math.max(0.15, l * l - h[1] * h[1]))]; }, top = -1, go = 0;
      for (var i = 1; i < c.s.length; i++) { var v = (head(c.s[i])[2] - head(c.s[i - 1])[2]) / Math.max(1e-3, c.s[i].t - c.s[i - 1].t); if (v > top) { top = v; go = c.s[i].t; } }
      var from = head(c.at(go)), V = clamp(top * 1.5, 1.4, 2.4);
      c.add([node("csh", "world", [0, 0, 0], { track: c.track(head) }), link(S[0].toLowerCase() + "hand", [0, 0, -0.1], "csh", [0, 0, 0], 0.012, WHITE), node("cst", "world", [0, 0, 0], { track: c.track(function (q, t) { var u = t - go, h = head(q); return u < 0 ? [h[0], 0, h[2]] : [from[0] * Math.max(0, 1 - u / 6), 0, from[2] + V * u - 0.08 * u * u, 0, u * 40, 0]; }) })],
        par([loft("", [0, 0, 0], [[0, 0.1, 0.1, 0], [0.03, 0.14, 0.14, 0], [0.085, 0.14, 0.14, 0], [0.114, 0.1, 0.1, 0]], "#7C8288", { sm: 0.8 }), disc("", [0, 0.116, 0], 0.1, 0.008, RED), rod("", [[0, 0.12, -0.05], [0, 0.155, -0.04], [0, 0.155, 0.06]], 0.012, RED)], "cst"));
    },
    // The ball comes round the pole into the striking hand, and is sent on round it.
    // The brush head stays on the ice and scrubs to and fro in front of the sliding stone.
    // The delivery: the curler slides out behind the stone, lets go, and the stone runs on (to a spot in front of the brush if a sweep follows).
    curling_run: function (c) {
      var w = c.windows(/^curling_delivery$/), n = Math.max(1, +(/curling_delivery\([^)]*times=(\d+)/.exec(c.script) || [])[1] || 1), a = w[0][0], T = (w[0][1] - a) / n, k = 2.8 / Math.max(2.8, T) * (T < 2.8 ? 2.8 / T : 1), D = 1.9;
      var u = function (t) { return clamp(t - a, 0, n * T - 0.001) % T * k; }, r = function (t) { return Math.floor(clamp(t - a, 0, n * T - 0.001) / T); }, e = function (v) { v = clamp((v - 0.6) / 2.2, 0, 1); return D * (1 - (1 - v) * (1 - v)) * Math.min(1, v * 6); };
      c.slide(function (q, t) { return r(t) * D + e(u(t)); });
      var sweep = has(c, /sweeping/), end = c.at(Math.min(c.last, a + n * T + 0.6)), h = function (q) { return c.pt(q, "RightHand"); }, hand = c.opts.left ? "LeftHand" : "RightHand"; h = function (q) { return c.pt(q, hand); };
      c.add([node("cst", "world", [0, 0, 0], { track: c.track(function (q, t) {
        var v = u(t), t1 = a + r(t) * T + 1.95 / k, p = h(v < 1.95 && t <= w[0][1] ? q : c.at(t1)); if (v < 1.95 && t <= w[0][1]) return [p[0], 0, p[2] + 0.02, 0, 0, 0];
        var s = t - t1; if (sweep) { var goal = c.pt(end, "Pelvis")[2] + 1.5; return [p[0], 0, lerp(p[2] + 0.02, Math.max(goal, p[2] + 0.4), 1 - Math.exp(-s * 1.3)), 0, s * 50, 0]; }
        return [p[0], 0, p[2] + 0.02 + 1.9 * s - 0.04 * s * s, 0, s * 50, 0]; }) })], STONE());
    },
    curling_brush: function (c) {
      var both = has(c, /curling_delivery/), sw = c.windows(/^sweeping$/), in1 = function (t) { return !both || sw.some(function (x) { return t >= x[0] - 0.05 && t <= x[1]; }); }, qs = c.s.filter(function (q) { return in1(q.t); }), mean = function (f) { return qs.reduce(function (o, q) { var v = f(q); return [o[0] + v[0] / qs.length, o[1] + v[1] / qs.length, o[2] + v[2] / qs.length]; }, [0, 0, 0]); };
      var m = mean(c.hands), hi = both ? (c.opts.left ? "r" : "l") : c.med(function (q) { return [0, c.pt(q, "RightHand")[1] - c.pt(q, "LeftHand")[1], 0]; })[1] > 0 ? "r" : "l", side = c.opts.left ? 1 : -1;
      var head = function (q, t) { if (!in1(t)) { var g = c.pt(q, c.opts.left ? "RightHand" : "LeftHand"); return [g[0] + side * 0.55, 0.035, g[2] + 0.5]; } var h = c.hands(q); return [h[0] + (h[0] - m[0]) * 1.2, 0.035, h[2] + 0.62 + (h[2] - m[2]) * 1.4]; };
      c.add([node("bh", "world", [0, 0, 0], { track: c.track(head) }), link(hi + "hand", [0, 0.05, 0], "bh", [0, 0.02, 0], 0.013, YEL)], par([box("", [0, 0, 0], [0.2, 0.04, 0.075, 0.012], BLK), box("", [0, -0.02, 0], [0.19, 0.02, 0.07, 0.004], BLUE)], "bh"));
      if (!both) c.add([node("cst", "world", [m[0], 0, m[2] + 1.15], { osc: [8, 0.12, 0, 0, 1, 0] })], STONE());
    },
    // The partner of a throw or takedown: stands in the grips, goes over, down or back with the throw, and lies there.
    // [seconds into the move at normal speed, right, hips up, ahead, pitch (+ over its own front), roll]
    grapple_partner: function (c) {
      var OVER = [[0, 0, 0.9, 0.66, 0, 0], [0.42, 0, 0.9, 0.5, 0, 0], [0.66, 0, 1.0, 0.34, 25, 0], [0.86, 0, 1.16, -0.04, 95, 0], [1.02, 0, 0.86, -0.55, 180, 0], [1.16, 0, 0.2, -0.95, 255, 0], [1.26, 0, 0.14, -1.0, 270, 0]], BACK = function (a, b, z) { return [[0, 0, 0.9, 0.66, 0, 0], [a, 0, 0.9, 0.68, 0, 0], [(a + b) / 2, 0, 0.72, z * 0.8, -38, 0], [b, 0, 0.14, z, -90, 0]]; };
      var P = {
        hip_throw: OVER, shoulder_throw: OVER.map(function (k) { return [k[0] * 0.84].concat(k.slice(1)); }), judo_uchi_mata: OVER.map(function (k) { return [k[0] * 0.95].concat(k.slice(1)); }),
        judo_osoto_gari: BACK(0.72, 1.12, 1.5), wrestling_double_leg: BACK(0.72, 1.2, 1.45), single_leg_takedown: BACK(0.5, 1.0, 1.6), judo_foot_sweep: [[0, 0, 0.9, 0.68, 0, 0], [0.56, 0, 0.9, 0.68, 0, 0], [0.8, 0.22, 0.62, 0.72, 0, 46], [1.0, 0.45, 0.16, 0.74, 0, 90]],
        judo_tomoe_nage: [[0, 0, 0.9, 0.66, 0, 0], [0.5, 0, 0.92, 0.6, 12, 0], [0.9, 0, 1.02, 0.1, 70, 0], [1.15, 0, 1.05, -0.6, 150, 0], [1.4, 0, 0.3, -1.4, 245, 0], [1.5, 0, 0.14, -1.5, 270, 0]], wrestling_suplex: [[0, 0, 0.9, 0.4, 0, 0], [0.45, 0, 0.9, 0.22, 0, 0], [0.8, 0, 1.2, -0.28, 42, 0], [1.1, 0, 1.2, -1.0, 112, 0], [1.35, 0, 0.5, -1.7, 205, 0], [1.5, 0, 0.14, -1.85, 262, 0]],
        wrestling_snap_down: [[0, 0, 0.9, 0.72, 10, 0], [0.3, 0, 0.88, 0.74, 14, 0], [0.6, 0, 0.62, 0.95, 78, 0]], wrestling_arm_drag: [[0, 0, 0.9, 0.74, 8, 0], [0.5, 0.12, 0.88, 0.7, 14, 0]], clinch_hold: [[0, 0, 0.92, 0.42, 4, 0]]
      };
      // Every throw of the drill, every repetition: the partner is up and in the grips again when the next one starts.
      var ls = c.opts.lines && c.opts.lines.length ? c.opts.lines : [{ seconds: c.last, parts: {} }], rows = String(c.opts.script || c.script).split(/\n/), re = new RegExp("\\b(" + Object.keys(P).join("|") + ")\\b(?:\\(([^)]*)\\))?"), segs = [], t0 = 0;
      ls.forEach(function (l, i) {
        var t1 = i === ls.length - 1 ? c.last : t0 + (+l.seconds || 0), m = re.exec(Object.keys(l.parts || {}).map(function (k) { return l.parts[k]; }).join(" ")) || (ls.length === 1 && re.exec(c.script)), row = m && re.exec(rows[(l.line || i + 1) - 1] || "") || [];
        var arg = function (k) { var a = new RegExp(k + "=([\\d.]+)").exec(row[2] || ""); return a ? +a[1] : 1; };
        if (m) for (var n = Math.max(1, arg("times")), T = (t1 - t0) / n, k = 0; k < n; k++) segs.push({ name: m[1], a: t0 + k * T, b: t0 + (k + 1) * T, sp: arg("speed"), o: c.pt(c.at(t0 + k * T), "Pelvis") });
        t0 = t1;
      });
      if (!segs.length) return;
      var s = c.opts.left ? -1 : 1, pose = function (g, t, q) {
        var K = P[g.name], u = clamp(t - g.a, 0, g.b - g.a) * g.sp, k = K[K.length - 1], h = g.name === "judo_uchi_mata" ? c.pt(c.at(clamp(t, g.a, g.a + 0.9 / g.sp)), "Pelvis") : g.o;
        for (var i = 1; i < K.length; i++) if (u < K[i][0]) { var v = (u - K[i - 1][0]) / (K[i][0] - K[i - 1][0]); k = K[i].map(function (x, j) { return lerp(K[i - 1][j], x, v); }); break; }
        return [h[0] + s * k[1], k[2], h[2] + k[3], k[4], 180, s * k[5]];
      };
      c.add([node("gp", "world", [0, 0, 0], { track: c.track(function (q, t) {
        var i = 0; while (i < segs.length - 1 && t >= segs[i + 1].a - 0.25) i++;
        var now = pose(segs[i], t); if (!i || t > segs[i].a + 0.3) return now;
        var was = pose(segs[i - 1], segs[i - 1].b), v = (t - segs[i].a + 0.25) / 0.55; v = v * v * (3 - 2 * v); if (was[3] > 180) was[3] -= 360;
        return now.map(function (x, j) { return lerp(was[j], x, v); });
      }) })]);
      var G = "#DDE1E6", SK = "#9097A0"; c.add(par([loft("", [0, -0.1, 0], [[0, 0.15, 0.1, 0], [0.12, 0.155, 0.11, 0], [0.3, 0.14, 0.1, 0], [0.5, 0.19, 0.115, 0], [0.6, 0.13, 0.08, 0], [0.66, 0.055, 0.055, 0]], G, { sm: 0.1 }), torus("", [0, 0.04, 0], 0.145, 0.018, RED), ball("", [0, 0.7, 0.02], [0.082, 0.115, 0.1], SK), cone("", [0, 0.54, 0], 0.05, 0.045, 0.1, SK),
        rod("", [[0.19, 0.42, 0], [0.24, 0.17, 0.1], [0.14, 0.12, 0.34]], 0.042, G, { sm: 0.1 }), rod("", [[-0.19, 0.42, 0], [-0.24, 0.17, 0.1], [-0.14, 0.12, 0.34]], 0.042, G, { sm: 0.1 }), ball("", [0.135, 0.12, 0.38], [0.04, 0.035, 0.055], SK), ball("", [-0.135, 0.12, 0.38], [0.04, 0.035, 0.055], SK),
        rod("", [[0.09, -0.06, 0], [0.13, -0.46, 0.06], [0.14, -0.82, -0.02]], 0.062, G, { sm: 0.1 }), rod("", [[-0.09, -0.06, 0], [-0.13, -0.46, 0.06], [-0.14, -0.82, -0.02]], 0.062, G, { sm: 0.1 }), box("", [0.14, -0.865, 0.04], [0.09, 0.07, 0.24, 0.03], SK), box("", [-0.14, -0.865, 0.04], [0.09, 0.07, 0.24, 0.03], SK)], "gp"));
    },
    // A tackle bag: it stands where the arms close, and goes over with the drive.
    tackle_bag: function (c) {
      var w = c.windows(/^form_tackle$/)[0] || [0, c.last], qs = c.s.filter(function (q) { return q.t >= w[0] && q.t <= w[1]; }), gap = function (q) { return Math.abs(c.pt(q, "RightHand")[0] - c.pt(q, "LeftHand")[0]) - c.hands(q)[2] * 0.2; }, g = qs.reduce(function (a, q) { return gap(q) < gap(a) - 0.005 ? q : a; }, qs[0]), hit = g.t - 0.15, h = c.hands(g), p0 = c.pt(g, "Pelvis");
      c.add([node("tbag", "world", [0, 0, 0], { track: c.track(function (q, t) { var u = clamp((t - hit) / 0.75, 0, 1); var k = c.hands(q); return t < hit || t > w[1] + 0.1 ? [0, 0, h[2] + 0.12, 0, 0, 0] : [lerp(0, k[0], u), 0.14 * u, lerp(h[2] + 0.12, k[2] + 0.1, u), -20 * u, 0, 0]; }) })], par([cone("", [0, 0, 0], 0.17, 0.17, 1.4, RED), cone("", [0, 0.55, 0], 0.173, 0.173, 0.25, WHITE), ball("", [0, 1.4, 0], [0.17, 0.06, 0.17], RED)], "tbag"));
    },
    // Nothing to see: the hands stay where they are planted and the hips travel round them.
    hand_spot: function (c) {
      var w = c.windows(/^(flares|six_step)$/), z = c.s.map(function (q) { var r = c.pt(q, "RightHand"), l = c.pt(q, "LeftHand"), d = r[1] - l[1], k = clamp(0.5 - d / 0.3, 0, 1); return [lerp(l[0], r[0], k), lerp(l[2], r[2], k)]; }), m = z[0];
      var go = function (j) { return function (q, t) { var i = c.s.indexOf(q), on = !w.length || w.some(function (a) { return t >= a[0] && t <= a[1]; }) ? 1 : 0; return on * (m[j] - z[Math.max(0, i)][j]) ; }; };
      c.slide(go(1)); c.sway(go(0));
    },
    tetherball_pole: function (c) {
      var v = [], k = DT * 2; c.s.forEach(function (q) { var n = c.at(Math.min(c.last, q.t + k)), b = null; ["RightHand", "LeftHand"].forEach(function (S) { var a = c.pt(q, S), e = c.pt(n, S), s = (e[2] - a[2]) / Math.max(0.02, n.t - q.t); if (e[1] < 1.15) s *= 0.35; if (!b || s > b.s) b = { s: s, p: e, t: n.t }; }); v.push(b); });
      var top = Math.max.apply(null, v.map(function (b) { return b.s; })), hits = []; if (top > 2) v.forEach(function (b) { if (b.s < top * 0.6) return; var p = hits[hits.length - 1]; if (p && b.t - p.t < 0.6) { if (b.s > p.s) hits[hits.length - 1] = b; } else hits.push(b); });
      var H = hits.length ? hits[0].p : [0.3 * (c.opts.left ? -1 : 1), 1.4, c.med(c.mid)[2] + 0.6], s = H[0] < 0 ? -1 : 1, R = 0.85, X = H[0] - s * R, Z = H[2];
      var ang = function (t) { if (!hits.length) return t * 3; if (t < hits[0].t) return (t - hits[0].t) * 2.6; for (var i = 0; i < hits.length; i++) { var n = hits[i + 1]; if (!n) return 14 * (1 - Math.exp(-(t - hits[i].t) * 0.5)); if (t < n.t) return (t - hits[i].t) / (n.t - hits[i].t) * 2 * Math.PI * Math.max(1, Math.round((n.t - hits[i].t) * 0.9)); } return 0; };
      c.add([cone("world", [X, 0, Z], 0.035, 0.03, 3.05, STEEL), disc("world", [X, 0.01, Z], 3, 0.012, "#C98F5E"), node("top", "world", [X, 3.0, Z]), node("tb", "world", [0, 0, 0], { track: c.track(function (q, t) { var a = ang(t); return [X + s * R * Math.cos(a), H[1] + 0.14 * (1 - Math.cos(a)), Z + R * Math.sin(a)]; }) }), link("", [0, 0.1, 0], "top", [0, 0, 0], 0.006, WHITE, { par: "tb" })], par([ball("", [0, 0, 0], 0.11, YEL)], "tb"));
    },
    hopscotch_grid: function (c) { var z = -0.2; c.add([[0], [0], [-1, 1], [0], [-1, 1], [0], [-1, 1]].reduce(function (o, r, i) { r.forEach(function (u) { var x = u * 0.22, zz = z + i * 0.42; [[x, zz - 0.21, 0.44, 0.03], [x, zz + 0.21, 0.44, 0.03], [x - 0.22, zz, 0.03, 0.42], [x + 0.22, zz, 0.03, 0.42]].forEach(function (b) { o.push(box("world", [b[0], 0.006, b[1]], [b[2], 0.006, b[3], 0.001], i % 2 ? YEL : WHITE)); }); }); return o; }, [])); },
    flown_kite: function (c) { var s = c.opts.left ? -1 : 1; c.add([node("fk", "world", [s * 1.2, 4.6, 5.6], { r: [-40, 0, 0], bob: [0.5, 0.4, 0, 0.3, 0], osc: [10, 0.4, 0, 0, 0, 1] }), link("hands", [0, 0, 0], "fk", [0, 0, 0], 0.005, WHITE), rod("hands", [[-0.08, 0, 0], [0.08, 0, 0]], 0.02, ORG)], par([grid("", [0, 0, 0], [[0, 0.9, 0, 0, 0.9, 0], [-0.6, 0.2, 0.05, 0.6, 0.2, 0.05], [0, -0.9, 0, 0, -0.9, 0]], RED), rod("", [[0, 0.9, 0], [0, -0.9, 0]], 0.012, YEL), rod("", [[-0.6, 0.2, 0.05], [0.6, 0.2, 0.05]], 0.012, YEL), rod("", [[0, -0.9, 0], [0.12, -1.5, -0.1], [-0.1, -2.1, -0.2], [0.1, -2.7, -0.3]], 0.02, YEL)], "fk")); },
    drone_set: function (c) { c.add([box("hands", [0, 0, 0.03], [0.17, 0.11, 0.04, 0.02], BLK), rod("hands", [[0, 0.05, 0.03], [0, 0.17, 0.06]], 0.004, STEEL), box("head", [0, 0.03, 0.14], [0.17, 0.09, 0.08, 0.02], WHITE), torus("head", [0, 0.03, 0], 0.115, 0.01, BLK), node("dr", "world", [0, 0, 0], { track: c.track(function (q, t) { var a = t * 1.5; return [1.7 * Math.sin(a), 1.9 + 0.4 * Math.sin(a * 2), 4 + 1.3 * Math.cos(a), 20, num(a * 57.3 + 90), -25]; }) })], par([box("", [0, 0, 0], [0.09, 0.05, 0.16, 0.015], RED)].concat([[1, 1], [1, -1], [-1, 1], [-1, -1]].reduce(function (o, k) { return o.concat([rod("", [[0, 0, 0], [k[0] * 0.13, 0.01, k[1] * 0.13]], 0.008, BLK), disc("", [k[0] * 0.13, 0.03, k[1] * 0.13], 0.075, 0.004, STEEL, { al: 0.5, spin: 1500 })]); }, [])), "dr")); [[-1.7, 3.2], [1.6, 4.6]].forEach(function (g) { c.add([torus("world", [g[0], 1.9, g[1]], 0.6, 0.04, ORG, { r: [90, 30, 0] }), rod("world", [[g[0], 0, g[1]], [g[0], 1.3, g[1]]], 0.025, DARK)]); }); },
    chess_table: function (c) { var p = c.pt(c.s[0], "Pelvis"), t = c.med(c.hands), y = Math.max(0.66, p[1] + 0.2), z = p[2] + 0.62; c.add([box("world", [0, y - 0.03, z], [0.8, 0.045, 0.7, 0.01], WOOD), rod("world", [[0, y - 0.04, z], [0, 0.02, z]], 0.04, DARK), disc("world", [0, 0.015, z], 0.28, 0.03, DARK), box("world", [0, p[1] - 0.14, p[2]], [0.42, 0.06, 0.42, 0.02], WOOD), rod("world", [[0.17, 0, p[2] - 0.17], [0.17, p[1] - 0.15, p[2] - 0.17]], 0.018, WOOD), rod("world", [[-0.17, 0, p[2] - 0.17], [-0.17, p[1] - 0.15, p[2] - 0.17]], 0.018, WOOD), rod("world", [[0.17, 0, p[2] + 0.17], [0.17, p[1] - 0.15, p[2] + 0.17]], 0.018, WOOD), rod("world", [[-0.17, 0, p[2] + 0.17], [-0.17, p[1] - 0.15, p[2] + 0.17]], 0.018, WOOD), box("world", [0, y, z], [0.42, 0.02, 0.42, 0.003], "#E8D9B8")]);
      for (var i = 0; i < 32; i++) c.add([box("world", [((i % 4) * 2 + (Math.floor(i / 4) % 2)) * 0.05 - 0.175, y + 0.011, Math.floor(i / 4) * 0.05 - 0.175 + z], [0.05, 0.004, 0.05, 0.0005], "#6B4527")]);
      [[0, WHITE], [1, WHITE], [6, BLK], [7, BLK]].forEach(function (r) { for (var k = 0; k < 8; k++) { var tall = r[0] === 0 || r[0] === 7; c.add([cone("world", [k * 0.05 - 0.175, y + 0.013, r[0] * 0.05 - 0.175 + z], 0.016, 0.007, tall ? 0.055 : 0.035, r[1]), ball("world", [k * 0.05 - 0.175, y + (tall ? 0.072 : 0.052), r[0] * 0.05 - 0.175 + z], tall ? 0.011 : 0.009, r[1])]); } }); },
    foosball_table: function (c) { var h = c.med(c.hands), y = Math.max(0.7, h[1]), z = h[2] + 0.5; c.add([box("world", [0, y - 0.18, z], [1.25, 0.06, 0.72, 0.01], "#2E8B57"), box("world", [0, y - 0.08, z - 0.38], [1.4, 0.28, 0.04, 0.01], WOOD), box("world", [0, y - 0.08, z + 0.38], [1.4, 0.28, 0.04, 0.01], WOOD), box("world", [0.68, y - 0.08, z], [0.04, 0.28, 0.76, 0.01], WOOD), box("world", [-0.68, y - 0.08, z], [0.04, 0.28, 0.76, 0.01], WOOD)]); [[0.6, 0.34], [-0.6, 0.34], [0.6, -0.34], [-0.6, -0.34]].forEach(function (k) { c.add([cone("world", [k[0], 0, z + k[1]], 0.05, 0.05, y - 0.2, DARK)]); });
      [-0.52, -0.37, -0.22, -0.07, 0.08, 0.23, 0.38, 0.53].forEach(function (x, i) { var mine = i % 4 < 2; c.add([rod("world", [[x, y, z - (mine ? 0.52 : 0.42)], [x, y, z + (mine ? 0.42 : 0.52)]], 0.008, STEEL), cone("world", [x, y, z + (mine ? -0.5 : 0.5)], 0.016, 0.016, 0.1, BLK, { r: [90, 0, 0] })]); [-0.2, 0, 0.2].forEach(function (u) { c.add([box("world", [x, y - 0.03, z + u], [0.025, 0.12, 0.03, 0.006], mine ? RED : BLUE)]); }); }); },
    gaming_desk: function (c) { var p = c.pt(c.s[0], "Pelvis"), h = c.med(c.hands), y = h[1] - 0.05; c.add([box("world", [0, y - 0.025, h[2] + 0.2], [1.5, 0.035, 0.7, 0.008], DARK), rod("world", [[0.68, 0, h[2] + 0.2], [0.68, y - 0.04, h[2] + 0.2]], 0.03, BLK), rod("world", [[-0.68, 0, h[2] + 0.2], [-0.68, y - 0.04, h[2] + 0.2]], 0.03, BLK), box("world", [-0.1, y + 0.005, h[2] + 0.04], [0.4, 0.025, 0.15, 0.006], BLK), box("world", [0, y + 0.3, h[2] + 0.42], [0.75, 0.43, 0.03, 0.008], BLK), box("world", [0, y + 0.3, h[2] + 0.403], [0.71, 0.39, 0.005, 0.002], "#3E7BD6", { sm: 0.9 }), box("world", [0, y + 0.04, h[2] + 0.45], [0.06, 0.12, 0.04, 0.01], BLK), box("world", [0, p[1] - 0.14, p[2] + 0.02], [0.5, 0.1, 0.48, 0.04], BLK), box("world", [0, p[1] + 0.36, p[2] - 0.22], [0.48, 0.85, 0.09, 0.04], RED, { r: [-8, 0, 0] }), rod("world", [[0, p[1] - 0.18, p[2]], [0, 0.08, p[2]]], 0.03, STEEL), disc("world", [0, 0.05, p[2]], 0.3, 0.05, BLK), torus("head", [0, 0.02, 0], 0.115, 0.012, BLK, { r: [0, 0, 90] }), ball("head", [0.1, 0, 0], [0.025, 0.045, 0.04], BLK), ball("head", [-0.1, 0, 0], [0.025, 0.045, 0.04], BLK)]); },
    // Three balls in a cascade: each is thrown from one hand, crosses under the one before it and lands in the other.
    juggling_balls: function (c) { [RED, YEL, BLUE].forEach(function (col, i) { c.add([ball("world", [0, 0, 0], 0.036, col, { track: c.track(function (q, t) { var T = 0.9, u = ((t + i * T / 1.5) % (2 * T)) / T, first = u < 1, v = first ? u : u - 1, a = c.pt(q, first ? "RightHand" : "LeftHand"), b = c.pt(q, first ? "LeftHand" : "RightHand"), s = clamp((v - 0.28) / 0.72, 0, 1), air = s > 0; return air ? [lerp(a[0] * 0.8, b[0], s), lerp(a[1], b[1], s) + 0.05 + 4 * 0.62 * s * (1 - s), lerp(a[2], b[2], s) + 0.06] : [lerp(a[0], a[0] * 0.8, v / 0.28), a[1] + 0.05, a[2] + 0.06]; }) })]); }); },
    yo_yo: function (c) { var s = c.opts.left ? "Left" : "Right"; c.add([node("yy", "world", [0, 0, 0], { track: c.track(function (q, t) { var h = c.pt(q, s + "Hand"), d = 0.06 + 0.78 * Math.abs(Math.sin(t * 2.6)); return [h[0], Math.max(0.05, h[1] - d), h[2] + 0.05]; }) }), link(s[0].toLowerCase() + "hand", [0, 0, 0.03], "yy", [0, 0, 0], 0.004, WHITE)], par([disc("", [0.011, 0, 0], 0.03, 0.016, RED, { r: [0, 0, 90], spin: 1500 }), disc("", [-0.011, 0, 0], 0.03, 0.016, RED, { r: [0, 0, 90], spin: 1500 })], "yy")); },
    jousting_armour: function () { return [ball("head", [0, 0.01, 0], [0.12, 0.14, 0.135], STEEL, { mt: 0.9, sm: 0.8 }), box("head", [0, 0.02, 0.13], [0.15, 0.012, 0.03, 0.004], BLK), box("chest", [0, 0.02, 0], [0.4, 0.44, 0.27, 0.1], STEEL, { mt: 0.9, sm: 0.8 }), box("head", [0, 0.17, -0.02], [0.02, 0.12, 0.2, 0.008], RED)]; },
    lance: function (c) { var s = c.opts.left ? "l" : "r"; c.add([node("lc", "world", [0, 0, 0], { track: c.track(function (q) { var h = c.pt(q, c.opts.left ? "LeftHand" : "RightHand"); return [h[0], h[1], h[2], has(c, /peg/) ? 24 : 2, c.opts.left ? 7 : -7, 0]; }) })], par([cone("", [0, 0, -0.7], 0.03, 0.03, 0.7, WHITE, { r: [90, 0, 0] }), cone("", [0, 0, 0.05], 0.09, 0.025, 0.14, RED, { r: [90, 0, 0] }), cone("", [0, 0, 0.0], 0.034, 0.014, 2.5, WHITE, { r: [90, 0, 0] }), torus("", [0, 0, 1.0], 0.026, 0.008, RED, { r: [90, 0, 0] }), torus("", [0, 0, 1.7], 0.022, 0.008, RED, { r: [90, 0, 0] })], "lc")); },
    rescue_tube: function (c) { c.add([node("rt", "world", [0, 0, 0], { track: c.track(function (q) { var p = c.pt(q, "Pelvis"); return [p[0] - 0.1, Math.max(0.08, p[1] - 0.75), p[2] - 1.5]; }) }), link("chest", [0, 0.1, -0.12], "rt", [0, 0, 0.5], 0.006, WHITE)], par([box("", [0, 0, 0], [0.16, 0.09, 1.0, 0.04], RED)], "rt")); }
  };
  reg(KIT);

  // ------------------------------------------------------------------------------------------------ what the body hangs on, sits on or pushes
  // Each of these is fitted to the measured body, and pins it where the apparatus holds it (the hands on a bar, the hips on a seat).
  function raw(q, k) { return k === "Hands" ? [0, 1, 2].map(function (i) { return (q.LeftHand[i] + q.RightHand[i]) / 2; }) : q[k]; }
  function post(x, z, h, r) { return cone("world", [x, 0, z], r || 0.035, r || 0.03, h, DARK); }
  function pad(p, s, o) { return box("world", p, s.concat(0.025), BLK, Object.assign({ sm: 0.35 }, o)); }
  function cable(c, from, at) { var n = "pul" + c.parts.length; c.add([node(n, "world", at), link(from, [0, 0, 0], n, [0, 0, 0], 0.004, STEEL), disc("world", at, 0.05, 0.02, STEEL, { r: [0, 0, 90] })]); }
  function tower(x, z, h) { return [box("world", [x, h / 2, z], [0.16, h, 0.16, 0.02], DARK)].concat([0, 1, 2, 3, 4, 5].map(function (i) { return box("world", [x, 0.12 + i * 0.07, z + (z < 0 ? 0.13 : -0.13)], [0.3, 0.06, 0.1, 0.008], i % 2 ? "#50565F" : BLK); })); }
  function handle(on, w) { return rod(on, [[-w, 0, 0], [w, 0, 0]], 0.013, STEEL); }
  function seat(c, back) {
    if (!c.held) c.pin("Pelvis", c.med(function (q) { return c.pt(q, "Pelvis"); })[1], /./);
    var p = c.med(function (q) { return c.pt(q, "Pelvis"); }), t = p[1] - 0.13;
    c.add([pad([0, t - 0.04, p[2] + 0.1], [0.36, 0.08, 0.44]), rod("world", [[0, t - 0.08, p[2] + 0.08], [0, 0.04, p[2] + 0.08]], 0.035, DARK), box("world", [0, 0.025, p[2] + 0.08], [0.5, 0.05, 0.6, 0.015], DARK)]);
    if (back) c.add([pad([0, t + 0.36, p[2] - 0.19], [0.34, 0.62, 0.08]), rod("world", [[0, t + 0.3, p[2] - 0.22], [0, 0.04, p[2] - 0.2]], 0.03, DARK)]);
    return p;
  }
  function stool(z, top, o) {
    o = o || {}; var x = o.x || 0, l = (o.l || 1.15), out = [pad([x, top - 0.04, z], [o.w || 0.34, 0.08, l])];
    [-0.36, 0.36].forEach(function (k) { out.push(rod("world", [[x, top - 0.08, z + k * l], [x, 0.03, z + k * l]], 0.028, DARK), rod("world", [[x - 0.24, 0.03, z + k * l], [x + 0.24, 0.03, z + k * l]], 0.028, DARK)); });
    return out;
  }
  function plyo(z, h, d) { return [box("world", [0, h / 2, z], [0.72, h, d || 0.6, 0.02], ORG, { sm: 0.2 }), box("world", [0, h - 0.004, z], [0.7, 0.012, (d || 0.6) - 0.02, 0.004], BLK)]; }
  var GYM = {
    // Each hurdle stands where both legs clear it best, and no higher than they do.
    hurdle_bars: function (c) {
      var steps = (String(c.script).match(/hurdle_(step|trail_leg)(\([^)]*\))?/g) || []).reduce(function (n, m) { var t = /times\s*=\s*(\d+)/.exec(m); return n + (t ? +t[1] : 1); }, 0), bar = /steeple/.test(c.opts.words);
      c.windows(/^hurdle_/).forEach(function (w, i, all) {
        var n = Math.max(1, Math.round(steps / all.length)), d = (w[1] - w[0]) / n;
        for (var j = 0; j < n; j++) {
          var near = c.s.filter(function (q) { return q.t >= w[0] + j * d && q.t <= w[0] + (j + 1) * d; }), best = 0, at = null, z0 = Math.min.apply(null, near.map(function (q) { return c.pt(q, "Pelvis")[2]; })), z1 = Math.max.apply(null, near.map(function (q) { return c.pt(q, "Pelvis")[2]; }));
          for (var z = z0 - 0.2; z <= z1 + 0.5; z += 0.04) {
            var low = 9; c.s.forEach(function (q) { ["RightFoot", "LeftFoot"].forEach(function (k) { var p = c.pt(q, k); if (Math.abs(p[2] - z) < 0.16) low = Math.min(low, p[1]); }); });
            if (low < 9 && low > best) { best = low; at = z; }
          }
          if (at === null || best < 0.3) continue;
          var h = clamp(best - 0.13, 0.25, bar ? 0.914 : 0.99);
          if (bar) c.add([box("world", [0, h - 0.065, at], [3.6, 0.13, 0.13, 0.02], WHITE), box("world", [0, h - 0.065, at], [0.6, 0.134, 0.134, 0.02], RED), box("world", [1.75, h / 2 - 0.03, at], [0.1, h - 0.06, 0.6, 0.02], WHITE), box("world", [-1.75, h / 2 - 0.03, at], [0.1, h - 0.06, 0.6, 0.02], WHITE)]);
          else c.add([box("world", [0, h - 0.035, at], [1.2, 0.07, 0.02, 0.004], WHITE), box("world", [0, h - 0.035, at], [0.3, 0.072, 0.023, 0.004], RED)], [0.5, -0.5].map(function (x) { return rod("world", [[x, h - 0.04, at + 0.015], [x, 0.03, at + 0.015], [x, 0.02, at - 0.6]], 0.016, STEEL); }));
        }
      });
    },
    pull_bar: function (c) {
      c.pin("Hands", 2.35, /pull_up|muscle_up|dead_hang|toes_to_bar|knee_raise|_lever|skin_the_cat|hang/);
      var z = c.held[2]; c.add([rod("world", [[-0.9, 2.35, z], [0.9, 2.35, z]], 0.016, STEEL, { mt: 0.8 }), post(-0.92, z, 2.42, 0.045), post(0.92, z, 2.42, 0.045)]);
      [-0.92, 0.92].forEach(function (x) { c.add([rod("world", [[x, 1.1, z], [x, 0.03, z - 0.6]], 0.025, DARK), rod("world", [[x, 1.1, z], [x, 0.03, z + 0.6]], 0.025, DARK)]); });
    },
    ring_set: function (c) {
      c.pin("Hands", has(c, /iron_cross|support|l_sit|dips/) ? 1.55 : 2.3, /./); var z = c.held[2];
      c.add([rod("world", [[-1.5, 4.4, z], [1.5, 4.4, z]], 0.03, STEEL), post(-1.5, z, 4.4, 0.05), post(1.5, z, 4.4, 0.05), node("ra", "world", [0.25, 4.4, z]), node("la", "world", [-0.25, 4.4, z])].concat(both(function (s) { return [torus(s + "hand", [0, -0.03, 0.0], 0.095, 0.014, WOOD, { r: [0, 0, 90] }), link(s + "hand", [0, 0.06, 0], s + "a", [0, 0, 0], 0.009, WHITE)]; })));
    },
    dip_bars: function (c) {
      var low = has(c, /l_sit|planche/), y = low ? 0.4 : 1.3, k = low ? 0.22 : 0.45; c.pin("Hands", y, /dips|support_hold|l_sit|planche/);
      var z = c.held[2], x = Math.max(0.25, c.med(function (q) { return [Math.abs(c.pt(q, "RightHand")[0]), 0, 0]; })[0]);
      [-x, x].forEach(function (a) { c.add([rod("world", [[a, y, z - k], [a, y, z + k]], 0.019, STEEL), rod("world", [[a, y, z - k * 0.9], [a, 0.02, z - k * 0.9]], 0.02, DARK), rod("world", [[a, y, z + k * 0.9], [a, 0.02, z + k * 0.9]], 0.02, DARK), rod("world", [[a, 0.02, z - 0.5], [a, 0.02, z + 0.5]], 0.022, DARK)]); });
    },
    press_bench: function (c) {
      var p = c.med(function (q) { return c.pt(q, "Pelvis"); }), h = c.med(function (q) { return c.pt(q, "Head"); }), d = [h[1] - p[1], h[2] - p[2]], L = Math.hypot(d[0], d[1]) || 1; d = [d[0] / L, d[1] / L];
      var n = [d[1], -d[0]]; if (n[0] > 0) n = [-n[0], -n[1]];
      var m = [p[1] + d[0] * 0.42 + n[0] * 0.17, p[2] + d[1] * 0.42 + n[1] * 0.17], th = Math.atan2(d[0], -d[1]) * 57.3, level = Math.abs(th) < 12;
      c.add([pad([0, m[0], m[1]], [0.3, 0.08, level ? 1.25 : 1.0], { r: [num(th), 0, 0] }), rod("world", [[0, m[0] - 0.03, m[1] - 0.3], [0, 0.03, m[1] - 0.3]], 0.032, DARK), rod("world", [[0, Math.min(m[0], p[1] - 0.16), p[2] - 0.05], [0, 0.03, p[2] - 0.05]], 0.032, DARK), rod("world", [[-0.28, 0.03, m[1] - 0.3], [0.28, 0.03, m[1] - 0.3]], 0.03, DARK), rod("world", [[-0.28, 0.03, p[2] - 0.05], [0.28, 0.03, p[2] - 0.05]], 0.03, DARK), rod("world", [[0, 0.03, m[1] - 0.3], [0, 0.03, p[2] - 0.05]], 0.03, DARK)]);
      if (th > 12) c.add([pad([0, p[1] - 0.17, p[2] + 0.16], [0.3, 0.08, 0.42], { r: [-8, 0, 0] })]);
      if (th < -12) { var f = c.med(c.mid); c.add([rod("world", [[-0.24, f[1] + 0.04, f[2] - 0.1], [0.24, f[1] + 0.04, f[2] - 0.1]], 0.05, BLK), rod("world", [[0, f[1], f[2] - 0.1], [0, 0.03, p[2] + 0.3]], 0.03, DARK)]); }
      if (has(c, /press/) && !/dumb/.test(c.opts.words || "")) { var b = c.med(c.hands); c.add([post(-0.62, b[2] - 0.3, 1.15), post(0.62, b[2] - 0.3, 1.15), rod("world", [[-0.62, 0.03, b[2] - 0.5], [-0.62, 0.03, b[2] + 0.1]], 0.03, DARK), rod("world", [[0.62, 0.03, b[2] - 0.5], [0.62, 0.03, b[2] + 0.1]], 0.03, DARK)]); }
    },
    plyo_set: function (c) {
      // The body moves forward over the box exactly as far as the hips (or the feet) have risen with it.
      var dj = has(c, /depth_jump/), jump = has(c, /box_jump/), h = jump ? 0.5 : 0.4, span = dj ? 0.55 : jump ? 0.62 : 0.42, w = c.windows(/box_jump|step_up|depth_jump/), s0 = c.at(w[0][0]), low = Math.min(s0.LeftFoot[1], s0.RightFoot[1]), f0 = c.mid(s0)[2], done = 0;
      function ease(k) { return k * k * (3 - 2 * k); }
      if (dj) {
        c.slide(function (q, t) { var k = clamp((low - Math.min(q.LeftFoot[1], q.RightFoot[1])) / h, 0, 1); done = t < 0.05 ? 0 : Math.max(done, k); return span * ease(done); });
        c.add(plyo(f0 - 0.12, h)); return;
      }
      var step = has(c, /step_up/);
      c.slide(function (q) { var k = step ? (q.Pelvis[1] - s0.Pelvis[1]) / (h * 0.97) : (Math.min(q.LeftFoot[1], q.RightFoot[1]) - low) / h; k = clamp(k, 0, 1); return span * (step ? k : ease(k)); });
      c.add(plyo(f0 + span + (step ? 0.1 : 0.06), h));
    },
    squat_box: function (c) { var q = c.s.reduce(function (a, b) { return c.pt(b, "Pelvis")[1] < c.pt(a, "Pelvis")[1] ? b : a; }), p = c.pt(q, "Pelvis"); c.add(plyo(p[2] - 0.06, Math.max(0.2, p[1] - 0.15), 0.44)); },
    wall_pad: function (c) { var p = c.med(function (q) { return c.pt(q, "Pelvis"); }); c.add([box("world", [0, 1.3, p[2] - 0.24], [3.2, 2.6, 0.16, 0.01], "#8C939C")]); },
    flat_seat: function (c) { seat(c); },
    leg_press: function (c) {
      c.pin("Pelvis", 0.5, /leg_press/);
      var p = c.med(function (q) { return c.pt(q, "Pelvis"); }), h = c.med(function (q) { return c.pt(q, "Head"); }), f = c.med(c.mid), dy = h[1] - p[1], dz = h[2] - p[2], L = Math.hypot(dy, dz), th = Math.atan2(dy, -dz) * 57.3, fa = Math.atan2(f[1] - p[1], f[2] - p[2]) * 57.3;
      c.add([pad([0, p[1] + dy * 0.45 - 0.17 * Math.abs(dz) / L, p[2] + dz * 0.45 - 0.17 * dy / L], [0.4, 0.09, 0.95], { r: [num(th), 0, 0] }), pad([0, p[1] - 0.17, p[2] + 0.1], [0.4, 0.09, 0.34]), box("world", [0, 0.04, p[2] + 0.3], [0.7, 0.08, 2.4, 0.02], DARK), rod("world", [[0, p[1] + dy * 0.5 - 0.2, p[2] + dz * 0.5 - 0.1], [0, 0.06, p[2] + dz * 0.6]], 0.04, DARK)]);
      c.add([node("plt", "world", [0, 0, 0], { track: c.track(function (q) { var m = c.mid(q); return [0, m[1], m[2], num(-fa), 0, 0]; }) })]);
      c.add(par([box("", [0, 0.0, 0.07], [0.62, 0.5, 0.04, 0.01], STEEL), disc("", [0.42, 0.0, 0.2], 0.2, 0.1, BLK, { r: [0, 0, 90] }), disc("", [-0.42, 0.0, 0.2], 0.2, 0.1, BLK, { r: [0, 0, 90] }), rod("", [[-0.46, 0, 0.2], [0.46, 0, 0.2]], 0.02, STEEL)], "plt"));
      [-0.36, 0.36].forEach(function (x) { var u = Math.sin(fa / 57.3), v = Math.cos(fa / 57.3); c.add([rod("world", [[x, 0.1, f[2] - 0.3], [x, 0.35 + Math.max(0.35, u), f[2] - 0.1 + 1.3 * v]], 0.03, RED)]); });
    },
    lat_tower: function (c) { var p = seat(c), h = c.med(c.hands); c.add(tower(0, p[2] + 0.95, 2.3)); c.add([handle("hands", 0.5), rod("world", [[0, 2.28, p[2] + 0.95], [0, 2.28, h[2]]], 0.035, DARK), rod("world", [[-0.22, p[1] + 0.12, p[2] + 0.42], [0.22, p[1] + 0.12, p[2] + 0.42]], 0.05, BLK)]); cable(c, "hands", [0, 2.22, h[2]]); },
    row_station: function (c) {
      c.pin("Pelvis", 0.52, /cable_row/); var p = seat(c), f = c.med(c.mid), h = c.med(c.hands); c.add(tower(0, f[2] + 0.75, 1.8));
      c.add([box("world", [0, f[1] + 0.08, f[2] + 0.12], [0.5, 0.34, 0.03, 0.01], STEEL, { r: [-25, 0, 0] }), box("world", [0, 0.1, (p[2] + f[2]) / 2 + 0.2], [0.12, 0.08, f[2] - p[2] + 0.7, 0.02], DARK), handle("hands", 0.09)]); cable(c, "hands", [0, Math.max(0.5, h[1]), f[2] + 0.64]);
    },
    leg_machine: function (c) {
      c.pin("Pelvis", 0.58, /leg_extension|hip_abduction|hip_adduction|seated_calf_raise/); var p = seat(c, true), f = c.med(c.mid), inn = has(c, /adduction/);
      if (has(c, /leg_extension/)) c.add([node("shin", "world", [0, 0, 0], { track: c.track(function (q) { var m = c.mid(q); return [0, m[1] + 0.1, m[2] + 0.07]; }) }), node("kn", "world", [0.3, p[1] - 0.08, p[2] + 0.4])].concat(par([rod("", [[-0.26, 0, 0], [0.3, 0, 0]], 0.05, BLK)], "shin"), par([link("", [0, 0, 0], "shin", [0.3, 0, 0], 0.022, STEEL)], "kn"), tower(0.48, p[2] - 0.1, 1.4)));
      else if (has(c, /calf/)) c.add([box("world", [0, Math.max(0.03, f[1] - 0.05), f[2] + 0.06], [0.5, 0.06, 0.16, 0.02], DARK), pad([0, p[1] + 0.09, p[2] + 0.34], [0.5, 0.09, 0.16])]);
      else {
        // A pad on the outside (or the inside) of each knee.
        ["Right", "Left"].forEach(function (S, i) { var k = (i ? -1 : 1) * (inn ? -0.09 : 0.1), n = "kp" + i; c.add([node(n, "world", [0, 0, 0], { track: c.track(function (q) { var a = c.pt(q, "Pelvis"), b = c.pt(q, S + "Foot"); return [(a[0] + b[0] * 2) / 3 + k, p[1] + 0.0, p[2] + 0.3]; }) })]); c.add(par([box("", [0, 0, 0], [0.06, 0.16, 0.2, 0.02], BLK)], n)); });
        c.add(tower(0, p[2] - 0.42, 1.4));
      }
    },
    curl_bench: function (c) {
      c.pin("Pelvis", 0.62, /leg_curl/); var p = c.med(function (q) { return c.pt(q, "Pelvis"); }); c.add(stool(p[2] + 0.22, p[1] - 0.12, { l: 1.5 }));
      c.add([node("cal", "world", [0, 0, 0], { track: c.track(function (q) { var m = c.mid(q); return [0, m[1] + 0.1, m[2] + 0.03]; }) }), node("kn", "world", [0.28, p[1] - 0.1, p[2] - 0.4])]);
      c.add(par([rod("", [[-0.24, 0, 0], [0.28, 0, 0]], 0.05, BLK)], "cal")); c.add(par([link("", [0, 0, 0], "cal", [0.28, 0, 0], 0.022, STEEL)], "kn")); c.add(tower(0.46, p[2] - 0.3, 1.3));
    },
    preacher_pad: function (c) { var e = c.med(function (q) { return c.pt(q, "Chest"); }); c.add([pad([0, e[1] - 0.02, e[2] + 0.3], [0.62, 0.07, 0.36], { r: [48, 0, 0] }), rod("world", [[0, e[1] - 0.06, e[2] + 0.3], [0, 0.03, e[2] + 0.36]], 0.035, DARK), box("world", [0, 0.025, e[2] + 0.36], [0.5, 0.05, 0.5, 0.015], DARK)]); },
    hack_frame: function (c) {
      var p0 = c.pt(c.s[0], "Pelvis"); c.add([node("hck", "world", [0, 0, 0], { track: c.track(function (q) { var p = c.pt(q, "Chest"); return [0, p[1], p[2] - 0.19, -6, 0, 0]; }) })]);
      c.add(par([box("", [0, 0, 0], [0.44, 0.8, 0.07, 0.025], BLK), box("", [0.2, 0.38, 0.16], [0.1, 0.09, 0.3, 0.03], BLK), box("", [-0.2, 0.38, 0.16], [0.1, 0.09, 0.3, 0.03], BLK), disc("", [0.46, 0, -0.04], 0.21, 0.08, BLK, { r: [0, 0, 90] }), disc("", [-0.46, 0, -0.04], 0.21, 0.08, BLK, { r: [0, 0, 90] })], "hck"));
      [-0.32, 0.32].forEach(function (x) { c.add([rod("world", [[x, 0.06, p0[2] + 0.1], [x, 1.9, p0[2] - 0.42]], 0.026, RED)]); }); c.add([box("world", [0, 0.03, p0[2] + 0.2], [0.8, 0.06, 0.7, 0.02], DARK)]);
    },
    thrust_bench: function (c) { var h = c.med(function (q) { var a = c.pt(q, "Chest"), b = c.pt(q, "Head"); return [0, a[1] * 0.45 + b[1] * 0.55, a[2] * 0.45 + b[2] * 0.55]; }); c.add([pad([0, 0.3, h[2] - 0.06], [1.2, 0.1, 0.38]), box("world", [0, 0.13, h[2] - 0.06], [1.0, 0.24, 0.3, 0.02], DARK)]); },
    back_pad: function (c) {
      var p = c.med(function (q) { return c.pt(q, "Pelvis"); }), f = c.med(c.mid);
      if (has(c, /reverse_hyper/)) { c.add([pad([0, p[1] - 0.17, p[2] + 0.36], [0.4, 0.09, 0.8])]); [[0.22, 0.5], [-0.22, 0.5], [0.22, 0.1], [-0.22, 0.1]].forEach(function (a) { c.add([post(a[0], p[2] + a[1], p[1] - 0.2)]); }); return; }
      c.add([pad([0, p[1] - 0.06, p[2] + 0.13], [0.4, 0.1, 0.3], { r: [-40, 0, 0] }), rod("world", [[0, p[1] - 0.08, p[2] + 0.12], [0, 0.04, p[2] + 0.1]], 0.035, DARK), rod("world", [[-0.24, f[1] + 0.14, f[2] - 0.05], [0.24, f[1] + 0.14, f[2] - 0.05]], 0.05, BLK), box("world", [0, 0.03, p[2] - 0.15], [0.5, 0.05, 1.1, 0.015], DARK), rod("world", [[0.26, f[1] + 0.14, f[2] - 0.05], [0.26, 0.04, f[2] - 0.05]], 0.025, DARK), rod("world", [[-0.26, f[1] + 0.14, f[2] - 0.05], [-0.26, 0.04, f[2] - 0.05]], 0.025, DARK)]);
    },
    dip_bench: function (c) { c.pin("Hands", 0.47, /bench_dip/); var z = c.held[2]; c.add([pad([0, 0.4, z - 0.12], [1.1, 0.09, 0.32]), box("world", [0, 0.18, z - 0.12], [0.9, 0.34, 0.2, 0.02], DARK)]); },
    push_bench: function (c) {
      var dec = has(c, /decline_push_up/); c.pin("Hands", dec ? c.med(c.hands)[1] : 0.47, /push_up/);
      var p = dec ? c.med(c.mid) : c.held, y = dec ? Math.max(0.2, p[1] - 0.06) : 0.45, z = p[2] + (dec ? -0.02 : 0.1); c.add([pad([0, y - 0.04, z], [1.1, 0.08, 0.34]), box("world", [0, (y - 0.08) / 2, z], [0.9, y - 0.08, 0.22, 0.02], DARK)]);
    },
    row_bar: function (c) { c.pin("Hands", 1.0, /inverted_row/); var z = c.held[2]; c.add([rod("world", [[-0.75, 1.0, z], [0.75, 1.0, z]], 0.015, STEEL, { mt: 0.8 })]); [-0.76, 0.76].forEach(function (x) { c.add([post(x, z, 1.5), rod("world", [[x, 0.03, z - 0.4], [x, 0.03, z + 0.4]], 0.03, DARK)]); }); },
    knee_bench: function (c) { var o = c.opts.left ? "RightHand" : "LeftHand", h = c.med(function (q) { return c.pt(q, o); }); c.add(stool(h[2] - 0.42, Math.max(0.3, h[1] - 0.03), { x: h[0] * 0.8, l: 1.2, w: 0.3 })); },
    cable_station: function (c) {
      var z = c.med(c.hands)[2];
      if (has(c, /crossover/)) { [1.7, -1.7].forEach(function (x) { c.add(tower(x, 0.1, 2.3)); }); c.add([rod("world", [[-1.7, 2.3, 0.1], [1.7, 2.3, 0.1]], 0.035, DARK)]); cable(c, "rhand", [1.6, 2.15, 0.1]); cable(c, "lhand", [-1.6, 2.15, 0.1]); return; }
      if (has(c, /pallof/)) { c.add(tower(-1.6, z, 2.0)); c.add([handle("hands", 0.05)]); cable(c, "hands", [-1.5, 1.05, z]); return; }
      if (has(c, /pull_through/)) { c.add(tower(0, -1.5, 2.0)); cable(c, "hands", [0, 0.16, -1.36]); return; }
      var face = has(c, /face_pull/), far = c.max(function (q) { return c.hands(q)[2]; }) + (face ? 0.9 : has(c, /straight_arm/) ? 0.45 : 0.35); c.add(tower(0, far + 0.12, 2.3)); c.add([handle("hands", has(c, /crunch|face_pull/) ? 0.1 : 0.25)]); cable(c, "hands", [0, face ? 1.5 : 2.2, far]);
    },
    push_sled: function (c) {
      var drag = has(c, /sled_drag/), y = c.med(c.hands)[1]; c.add([node("psl", "world", [0, 0, 0], { track: c.track(function (q) { return [0, 0, c.hands(q)[2] + (drag ? 1.9 : 0.5)]; }) })]);
      c.add(par([box("", [0, 0.07, 0], [0.62, 0.05, 1.0, 0.015], RED), rod("", [[0.27, 0.03, -0.5], [0.27, 0.03, 0.5], [0.27, 0.12, 0.6]], 0.022, STEEL), rod("", [[-0.27, 0.03, -0.5], [-0.27, 0.03, 0.5], [-0.27, 0.12, 0.6]], 0.022, STEEL), rod("", [[0, 0.08, 0.1], [0, 0.5, 0.1]], 0.025, STEEL), disc("", [0, 0.14, 0.1], 0.225, 0.05, BLK), disc("", [0, 0.2, 0.1], 0.225, 0.05, BLK), disc("", [0, 0.26, 0.1], 0.225, 0.05, BLK)].concat([1, -1].map(function (k) { return rod("", [[k * 0.18, 0.08, -0.45], [k * 0.18, Math.max(0.95, y + 0.2), -0.5]], 0.022, DARK); })), "psl"));
      if (drag) c.add([link("hands", [0, 0, 0], "psl", [0, 0.1, -0.5], 0.012, WHITE)]);
    },
    big_tire: function (c) {
      // Turns about its far edge with the hands under the near one, then falls over by itself once they have pushed it past upright.
      var R = 0.52, r = 0.16, h0 = c.hands(c.s[0]), pz = h0[2] + 2 * R - 0.03, at = function (q) { var h = c.hands(q); return Math.atan2(Math.max(0, h[1] - 0.06), Math.max(0.02, pz - h[2])) * 57.3; }, w = c.windows(/tire_flip/), t0 = w[0][0], top = c.s.reduce(function (a, b) { return at(b) > at(a) + 0.5 ? b : a; }), a1 = Math.min(96, at(top)), a0 = at(c.s[0]), best = 0;
      c.add([node("tir", "world", [0, 0, 0], { track: c.track(function (q, t) { var a; if (t >= top.t) { var u = clamp((t - top.t) / 0.8, 0, 1); a = a1 + (180 - a1) * u * u; } else { best = Math.max(best, at(q)); a = (best - a0) * a1 / Math.max(1, a1 - a0); } return [0, 0.02 + (a > 90 ? 2 * r * Math.sin((a - 90) / 57.3) : 0), pz, a, 0, 0]; }) })]);
      c.add(par([torus("", [0, r, -R], R - r, r, "#17191D", { sm: 0.15 }), torus("", [0, r, -R], R - 0.03, 0.05, "#24272D"), torus("", [0, r * 1.6, -R], R - 0.06, 0.045, "#24272D"), torus("", [0, r * 0.4, -R], R - 0.06, 0.045, "#24272D")], "tir"));
    },
    speed_bag_rig: function (c) {
      var h = c.med(c.hands), y = h[1] + 0.12, z = h[2] + 0.12; c.add([disc("world", [0, y + 0.36, z], 0.3, 0.04, WOOD), rod("world", [[0, y + 0.38, z + 0.2], [0, y + 0.38, z + 0.75], [0, 0.05, z + 0.75]], 0.04, DARK), box("world", [0, 0.03, z + 0.7], [0.8, 0.06, 0.5, 0.02], DARK), node("sbg", "world", [0, y + 0.34, z], { osc: [38, 3.2, 0, 1, 0, 0] })]);
      c.add(par([rod("", [[0, 0, 0], [0, -0.08, 0]], 0.012, STEEL), loft("", [0, -0.34, 0], [[0, 0.02, 0.02, 0], [0.05, 0.085, 0.085, 0], [0.12, 0.095, 0.095, 0], [0.2, 0.06, 0.06, 0], [0.27, 0.02, 0.02, 0]], RED, { sm: 0.8 })], "sbg"));
    },
    wave_ropes: function (c) {
      // Each wave the hand makes runs down the rope to the post.
      var N = 7, far = 4.6; c.add([post(0, c.med(c.hands)[2] + far, 0.35, 0.05)]);
      ["Right", "Left"].forEach(function (S) {
        var s = S[0].toLowerCase(), h0 = c.med(function (q) { return c.pt(q, S + "Hand"); }), prev = s + "hand";
        [1, 2, 3, 4, 5, 6, 7].forEach(function (i) {
          var u = i / N, nm = "rp" + s + i;
          c.add([node(nm, "world", [0, 0, 0], { track: c.track(function (q, t) { var p = c.pt(c.at(Math.max(0, t - u * 0.75)), S + "Hand"); return [h0[0] * (1 - u * 0.75), Math.max(0.03, 0.03 + h0[1] * Math.pow(1 - u, 2) + (p[1] - h0[1]) * (1 - u) * 1.15), h0[2] + far * u]; }) })]);
          c.add(i === 1 ? [link(prev, [0, 0, 0], nm, [0, 0, 0], 0.02, "#1D1F24")] : par([link("", [0, 0, 0], nm, [0, 0, 0], 0.02, "#1D1F24")], prev)); prev = nm;
        });
      });
    },
    skip_rope: function (c) {
      // The rope passes under the feet at the top of each jump and over the head in between.
      var lo = function (q) { return Math.min(c.pt(q, "LeftFoot")[1], c.pt(q, "RightFoot")[1]); }, base = c.min(lo), tops = [];
      c.s.forEach(function (q, i) { var p = c.s[i - 1], n = c.s[i + 1]; if (p && n && lo(q) > base + 0.015 && lo(p) < lo(q) && lo(n) <= lo(q) && (!tops.length || q.t - tops[tops.length - 1] > 0.18)) tops.push(q.t); });
      var P = tops.length > 1 ? (tops[tops.length - 1] - tops[0]) / (tops.length - 1) : 0.5, t0 = tops.length ? tops[0] : 0.2, w = c.med(function (q) { return [Math.abs(c.pt(q, "RightHand")[0] - c.pt(q, "LeftHand")[0]) / 2, 0, 0]; })[0], R = c.med(c.hands)[1] - base;
      c.add([node("skr", "world", [0, 0, 0], { track: c.track(function (q, t) { var m = c.hands(q), k = 0; for (var i = 0; i < tops.length; i++) if (tops[i] <= t) k = i; var a = tops[k] === undefined ? t0 : tops[k], b = tops[k + 1] === undefined ? a + P : tops[k + 1]; return [m[0], m[1], m[2], 360 * (t - a) / (b - a), 0, 0]; }) })]);
      var pts = []; for (var i = 0; i <= 12; i++) { var u = -1 + i / 6; pts.push([w * u * (1 + 0.25 * (1 - u * u)), -R * (1 - Math.pow(Math.abs(u), 3)), 0]); }
      c.add(par([rod("", pts, 0.006, "#E2407C")], "skr")); c.add(both(function (s) { return [rod(s + "hand", [[0, -0.06, 0], [0, 0.07, 0]], 0.013, BLK)]; }));
    },
    treadmill: function (c) {
      var z = c.pt(c.s[0], "Pelvis")[2], z0 = c.s[0].Pelvis[2]; c.slide(function (q) { return -(q.Pelvis[2] - z0); }); c.raise(0.2);
      c.add([box("world", [0, 0.1, z - 0.1], [0.86, 0.18, 1.9, 0.03], DARK), box("world", [0, 0.192, z - 0.12], [0.54, 0.012, 1.8, 0.004], BLK), box("world", [0, 1.33, z + 0.84], [0.8, 0.28, 0.08, 0.03], DARK, { r: [-20, 0, 0] }), box("world", [0, 1.35, z + 0.8], [0.4, 0.14, 0.03, 0.008], "#59C3E8", { r: [-20, 0, 0] })]);
      [0.4, -0.4].forEach(function (x) { c.add([rod("world", [[x, 0.15, z + 0.66], [x, 1.25, z + 0.82]], 0.032, STEEL), rod("world", [[x, 1.1, z + 0.78], [x, 1.06, z + 0.35]], 0.02, BLK)]); });
    },
    rower: function (c) {
      var p = c.med(function (q) { return c.pt(q, "Pelvis"); }); c.raise(0.46 - p[1]);
      var f = c.med(c.mid), z0 = c.min(function (q) { return c.pt(q, "Pelvis")[2]; }) - 0.3, fz = f[2] + 0.62;
      c.add([box("world", [0, 0.28, (z0 + f[2]) / 2], [0.08, 0.06, f[2] - z0 + 0.2, 0.01], STEEL), post(0, z0 + 0.05, 0.26), rod("world", [[-0.3, 0.03, z0 + 0.05], [0.3, 0.03, z0 + 0.05]], 0.03, DARK), node("rst", "world", [0, 0, 0], { track: c.track(function (q) { return [0, 0, c.pt(q, "Pelvis")[2]]; }) }), disc("world", [0, 0.42, fz], 0.29, 0.14, DARK, { r: [0, 0, 90] }), box("world", [0, 0.1, fz], [0.5, 0.14, 0.4, 0.03], DARK), rod("world", [[0, 0.6, fz - 0.04], [0, 1.05, fz - 0.2]], 0.02, STEEL), box("world", [0, 1.1, fz - 0.22], [0.24, 0.16, 0.04, 0.01], BLK, { r: [-15, 0, 0] }), handle("hands", 0.22), node("chn", "world", [0, 0.56, fz - 0.2]), link("hands", [0, 0, 0], "chn", [0, 0, 0], 0.005, STEEL)].concat(par([box("", [0, 0.31, 0], [0.26, 0.05, 0.24, 0.02], BLK)], "rst"), [1, -1].map(function (k) { return box("world", [k * 0.13, f[1] + 0.02, f[2] + 0.08], [0.13, 0.32, 0.03, 0.01], DARK, { r: [38, 0, 0] }); })));
    },
    spin_bike: function (c) {
      var x0 = c.s[0].Pelvis[2]; c.slide(function (q) { return -(q.Pelvis[2] - x0); });
      footHeight(c, 0.34); var b = barsOf(c), s = seatOf(c), o = c.mid(c.s[0]), m = c.med(c.mid), y = m[1], z = m[2], hb = c.med(c.hands), p = c.med(function (q) { return c.pt(q, "Pelvis"); }), sy = p[1] - 0.14, sz = p[2] - 0.04;
      c.add([disc("world", [0, y + 0.02, z + 0.45], 0.25, 0.05, STEEL, { r: [0, 0, 90] }), rod("world", [[0, y, z], [0, sy - 0.03, sz]], 0.03, RED), rod("world", [[0, y, z], [0, y + 0.02, z + 0.45], [0, hb[1] - 0.04, hb[2] - 0.04]], 0.03, RED), rod("world", [[0, y, z], [0, 0.04, z - 0.45]], 0.03, DARK), rod("world", [[0, y + 0.02, z + 0.45], [0, 0.04, z + 0.62]], 0.03, DARK), rod("world", [[-0.28, 0.035, z - 0.45], [0.28, 0.035, z - 0.45]], 0.032, DARK), rod("world", [[-0.28, 0.035, z + 0.62], [0.28, 0.035, z + 0.62]], 0.032, DARK), pad([0, sy, sz], [0.18, 0.05, 0.26]), rod("world", [[-0.22, hb[1] - 0.02, hb[2] + 0.08], [-0.22, hb[1] - 0.02, hb[2] - 0.06], [0.22, hb[1] - 0.02, hb[2] - 0.06], [0.22, hb[1] - 0.02, hb[2] + 0.08]], 0.015, BLK)]);
    },
    landmine: function (c) { var s = c.opts.left ? "l" : "r"; c.add([node("lmn", "world", [0, 0.06, 1.7]), link(s + "hand", [0, 0, 0], "lmn", [0, 0, 0], 0.014, STEEL), box("world", [0, 0.04, 1.72], [0.3, 0.08, 0.3, 0.02], DARK)]); }
  };
  reg(GYM);
  // Which exercise needs what under, over or around the body, and the props it replaces; the last one when the words say rings.
  var NEEDS = [
    [/^stair_climber$/, "stair_flight"], [/^(flares|six_step)$/, "hand_spot"], [/^form_tackle$/, "tackle_bag", /tackling_dummy_spot/], [/^(hip_throw|shoulder_throw|judo_osoto_gari|judo_foot_sweep|judo_uchi_mata|judo_tomoe_nage|wrestling_double_leg|single_leg_takedown|wrestling_suplex|wrestling_snap_down|wrestling_arm_drag|clinch_hold)$/, "grapple_partner", /wrestling_dummy/],
    [/^(hurdle_step|hurdle_trail_leg)$/, "hurdle_bars", /^hurdle$|steeplechase_barrier/],
    [/^(pull_up|kipping_pull_up|muscle_up|dead_hang|toes_to_bar|hanging_knee_raise|front_lever|back_lever|skin_the_cat)$/, "pull_bar", /pullup_bar|gym_rings/, "ring_set"],
    [/^iron_cross$/, "ring_set", /gym_rings/], [/^(dips|support_hold|l_sit)$/, "dip_bars", /dip_bars|parallel_bars|gym_rings/, "ring_set"],
    [/^(bench_press|skull_crusher|lie_on_bench|incline_press|decline_press)$/, "press_bench", /^bench$|squat_rack/], [/^(box_jump|step_up|depth_jump)$/, "plyo_set", /plyo_box|^bench$/], [/^box_squat$/, "squat_box", /plyo_box|^bench$/],
    [/^wall_sit$/, "wall_pad", /target_wall/], [/^leg_press$/, "leg_press"], [/^lat_pulldown$/, "lat_tower"], [/^seated_cable_row$/, "row_station"], [/^(leg_extension|hip_abduction|hip_adduction|seated_calf_raise)$/, "leg_machine", /^bench$/], [/^lying_leg_curl$/, "curl_bench"],
    [/^preacher_curl$/, "preacher_pad"], [/^hack_squat$/, "hack_frame", /barbell/], [/^sit_on_bench$/, "flat_seat", /^bench$|squat_rack/], [/^hip_thrust$/, "thrust_bench", /^bench$/], [/^(back_extension|reverse_hyper)$/, "back_pad"], [/^bench_dip$/, "dip_bench", /^bench$/], [/^(decline_push_up|incline_push_up)$/, "push_bench", /^bench$/], [/^inverted_row$/, "row_bar", /pullup_bar/], [/^one_arm_row$/, "knee_bench", /^bench$/],
    [/^(cable_crossover|triceps_pushdown|face_pull|cable_crunch|cable_pull_through|pallof_press|straight_arm_pulldown)$/, "cable_station", /resistance_band/], [/^(sled_push|sled_drag)$/, "push_sled"], [/^tire_flip$/, "big_tire"], [/^speed_bag$/, "speed_bag_rig", /punching_bag/], [/^battle_ropes$/, "wave_ropes", /battle_rope_end/], [/^jump_rope$/, "skip_rope", /jump_rope/], [/^landmine_press$/, "landmine", /barbell/]
  ];
  var WORDS = [[/tread ?mill/, /^(run|walk|high_knees|butt_kicks)$/, "treadmill"], [/rowing machine|\berg(ometer)?\b|indoor row/, /^rowing/, "rower"], [/(stationary|spin|exercise|gym) (bike|cycle)|\bspin(ning)? class/, /^cycling/, "spin_bike"]];
  // -> { wear: gear ids, drop: props the page would have placed instead, alone: nothing of the sport's own scenery }
  function apparatus(script, words) {
    var n = (String(script || "").toLowerCase().replace(/\([^)]*\)/g, " ").match(/[a-z_][a-z0-9_]*/g) || []), out = { wear: [], drop: [], alone: false }, t = String(words || "").toLowerCase();
    WORDS.forEach(function (w) { if (w[0].test(t) && n.some(function (x) { return w[1].test(x); })) { out.wear.push(w[2]); out.alone = true; } });
    NEEDS.forEach(function (r) { if (n.some(function (x) { return r[0].test(x); })) { var id = r[3] && /\brings?\b/.test(t) && !/boxing ring/.test(t) ? r[3] : r[1]; if (out.wear.indexOf(id) < 0) out.wear.push(id); if (r[2]) out.drop.push(r[2]); } });
    return out;
  }

  // Fits the gear to the measured body. -> { gear: [{id, parts}], lift: [...], liftDt, missing: [...] }
  function fit(ids, samples, opts) {
    var c = context(samples, opts), out = [], missing = [], scene = {};
    // What raises the body (boards, boats, a bar) is fitted first, so that the rest sees where the body really is.
    var order = ids.filter(function (id) { return RIDE[id]; }).concat(ids.filter(function (id) { return GYM[id]; }), ids.filter(function (id) { return !RIDE[id] && !GYM[id] && SCENE[id]; }), ids.filter(function (id) { return !RIDE[id] && !GYM[id] && !SCENE[id]; }));
    order.forEach(function (id) {
      if (!GEAR[id]) { missing.push(id); return; }
      c.parts = []; GEAR[id](c); scene[id] = 1;
      c.parts.forEach(function (d) { if (d.p && d.p.some(function (x) { return !isFinite(x); })) missing.push(id + " (bad position)"); });
      out.push({ id: id, parts: c.parts });
    });
    var lift = c.lift();
    return { gear: out, lift: lift.some(function (y) { return Math.abs(y) > 1e-3; }) ? lift : null, slide: c.slid(), sway: c.swayed(), liftDt: DT, missing: missing, water: !!scene.water, ring: c.ring || null };
  }

  // ------------------------------------------------------------------------------------------------ what each sport is played on
  // A court or pitch in its real size, laid out from the goal, net, plate or wall the drill uses, so that the lines always
  // agree with the equipment. F draws in the field's own frame: u across, v out from the origin toward its forward side.
  var TURF = "#4F8F4C", TURF2 = "#478444", HALL = "#C8985E", HARD = "#2F63A3", HARD2 = "#3C7D5A", CLAY = "#A8704A", RUBBER = "#2B2F35", LINE = "#F4F7FA", CARPET = "#2F4F46";
  function Field(x, z, yaw) {
    var s = Math.sin(yaw * Math.PI / 180), k = Math.cos(yaw * Math.PI / 180), parts = [], f = { parts: parts, yaw: yaw };
    f.at = function (u, v, y) { return [x + u * k + v * s, y || 0, z - u * s + v * k]; };
    f.pad = function (u, v, w, l, col, top, o) { parts.push(box("world", f.at(u, v, (top || 0.003) - 0.015), [w, 0.03, l, 0.004], col, Object.assign({ sm: 0.1, r: [0, yaw, 0] }, o))); return f; };
    // Two tones of grass, cut in bands.
    f.grass = function (w, v0, v1, band) { f.pad(0, (v0 + v1) / 2, w, v1 - v0, TURF, 0.002, { sm: 0.05 }); for (var v = v0, i = 0; v < v1 - 0.1; v += band, i++) if (i % 2) f.pad(0, Math.min(v + band / 2, v1 - band / 2), w, band, TURF2, 0.0045, { sm: 0.05 }); return f; };
    f.line = function (u, v, w, l, col) { parts.push(box("world", f.at(u, v, 0.0065), [w, 0.005, l, 0.001], col || LINE, { r: [0, yaw, 0], sm: 0.2 })); return f; };
    f.rect = function (u0, u1, v0, v1, t, col) { t = t || 0.05; return f.line((u0 + u1) / 2, v0, u1 - u0 + t, t, col).line((u0 + u1) / 2, v1, u1 - u0 + t, t, col).line(u0, (v0 + v1) / 2, t, v1 - v0, col).line(u1, (v0 + v1) / 2, t, v1 - v0, col); };
    // a0..a1 in degrees, 0 = straight out from the origin, positive to the u side
    f.arc = function (u, v, r, a0, a1, t, col) { var n = Math.max(6, Math.ceil(Math.abs(a1 - a0) / 7)), rows = [[], []]; t = t || 0.05; for (var i = 0; i <= n; i++) { var a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; [r - t / 2, r + t / 2].forEach(function (q, j) { var p = f.at(u + q * Math.sin(a), v + q * Math.cos(a), 0.009); rows[j].push(p[0], p[1], p[2]); }); } parts.push(grid("world", [0, 0, 0], rows, col || LINE)); return f; };
    f.ring = function (u, v, r, t, col) { return f.arc(u, v, r, 0, 360, t, col); };
    f.spot = function (u, v, r, col, top) { parts.push(disc("world", f.at(u, v, (top || 0.008) - 0.005), r, 0.01, col || LINE, { sm: 0.1 })); return f; };
    f.plate = function (u, v) { parts.push(box("world", f.at(u, v + 0.11, 0.0085), [0.43, 0.012, 0.22, 0.001], WHITE, { r: [0, yaw, 0] }), box("world", f.at(u, v, 0.0085), [0.305, 0.011, 0.305, 0.001], WHITE, { r: [0, yaw + 45, 0] })); return f; };
    f.add = function (list) { [].push.apply(parts, list); return f; };
    return f;
  }
  function netCourt(half, len, col, around, draw) { return function (f) { f.pad(0, 0, half * 2 + 7, len * 2 + 8, around, 0.002).pad(0, 0, half * 2, len * 2, col, 0.0045); f.rect(-half, half, -len, len); draw(f, half, len); }; }
  function both1(fn) { fn(1); fn(-1); }
  var PLAYED_ON = {
    tennis: netCourt(5.485, 11.885, HARD, HARD2, function (f, h, l) { f.line(4.115, 0, 0.05, l * 2).line(-4.115, 0, 0.05, l * 2).line(0, 0, 0.05, 12.8); both1(function (k) { f.line(0, k * 6.4, 8.23, 0.05).line(0, k * (l - 0.1), 0.05, 0.2); }); }),
    pickleball: netCourt(3.05, 6.7, HARD, HARD2, function (f, h, l) { both1(function (k) { f.pad(0, k * 1.065, h * 2, 2.13, "#B5533C", 0.0055).line(0, k * 2.13, h * 2, 0.05).line(0, k * (2.13 + l) / 2, 0.05, l - 2.13); }); }),
    platform_tennis: netCourt(3.05, 6.7, "#3E7A52", "#2F5F45", function (f, h, l) { f.line(2.44, 0, 0.05, l * 2).line(-2.44, 0, 0.05, l * 2).line(0, 0, 0.05, 7.32); both1(function (k) { f.line(0, k * 3.66, 4.88, 0.05); }); }),
    badminton: netCourt(3.05, 6.7, "#2E7D5B", HALL, function (f, h, l) { f.line(2.59, 0, 0.04, l * 2).line(-2.59, 0, 0.04, l * 2); both1(function (k) { f.line(0, k * 1.98, h * 2, 0.04).line(0, k * (l - 0.76), h * 2, 0.04).line(0, k * (1.98 + l) / 2, 0.04, l - 1.98); }); }),
    volleyball: netCourt(4.5, 9, "#D08A4E", "#2F6D8F", function (f, h) { f.line(0, 0, h * 2, 0.05); both1(function (k) { f.line(0, k * 3, h * 2, 0.05); }); }),
    sitting_volleyball: netCourt(3, 5, "#D08A4E", "#2F6D8F", function (f, h) { f.line(0, 0, h * 2, 0.05); both1(function (k) { f.line(0, k * 2, h * 2, 0.05); }); }),
    sepak_takraw: netCourt(3.05, 6.7, "#2E7D5B", "#B5533C", function (f, h) { f.line(0, 0, h * 2, 0.04); both1(function (k) { f.ring(0, k * 4.2, 0.3, 0.04); both1(function (s) { f.arc(s * h, 0, 0.9, k > 0 ? 0 : 180, (k > 0 ? 0 : 180) - s * k * 90, 0.04); }); }); }),
    fistball: function (f) { f.grass(22, -22, 22, 4).rect(-10, 10, -21, 21, 0.1).line(0, 0, 20, 0.1).line(0, 3, 20, 0.1).line(0, -3, 20, 0.1); },
    beach_tennis: function (f) { f.pad(0, 0, 18, 26, SAND, 0.003).rect(-4, 4, -8, 8, 0.05, HARD); },
    beach_volleyball: function (f) { f.pad(0, 0, 18, 26, SAND, 0.003).rect(-4, 4, -8, 8, 0.05, HARD); },
    teqball: function (f) { f.pad(0, 0, 12, 16, "#C2573B", 0.003).rect(-5.5, 5.5, -7.5, 7.5); },
    table_tennis: function (f) { f.pad(0, 0, 8, 14, "#A23B3B", 0.003); both1(function (k) { f.add([-1, 0, 1].map(function (i) { return box("world", f.at(i * 2.35, k * 6.8, 0.36), [2.3, 0.72, 0.04, 0.01], HARD, { r: [0, f.yaw, 0] }); })); }); },
    squash: function (f) { room(f, 3.2, 9.75, 4.57, HALL); f.line(0, 5.49, 6.4, 0.05, RED).line(0, 7.6, 0.05, 4.2, RED); both1(function (k) { f.rect(Math.min(k * 1.6, k * 3.2), Math.max(k * 1.6, k * 3.2), 5.49, 7.09, 0.05, RED); }); f.add([[0.48, 0.05], [1.78, 0.05], [4.5, 0.05]].map(function (q) { return box("world", f.at(0, 0.02, q[0]), [6.4, q[1], 0.02, 0.005], RED, { r: [0, f.yaw, 0] }); })); },
    racquetball: function (f) { room(f, 3.05, 12.2, 6.1, HALL); f.line(0, 6.1, 6.1, 0.05, RED).line(0, 4.57, 6.1, 0.05, RED); both1(function (k) { f.line(k * 2.6, 5.33, 0.05, 1.52, RED); }); },
    paddleball: function (f) { f.pad(0, 5.2, 12, 14, "#6E7B86", 0.003); wall(f, 3.05, 4.88, "#C9D2DA"); f.rect(-3.05, 3.05, 0.1, 10.4).line(0, 4.88, 6.1, 0.05); },
    pelota: function (f) { f.pad(0, 14, 14, 30, "#8C949B", 0.003); [4, 7, 10, 14].forEach(function (v) { f.line(0, v, 10, 0.06); }); f.line(-5, 14, 0.08, 28, RED).line(5, 14, 0.08, 28, RED); },
    // The whole pitch (105 x 68), both ends marked: a shot from anywhere said stands on it.
    soccer: function (f) {
      f.grass(80, -6, 111, 5.25).rect(-34, 34, 0, 105, 0.12).line(0, 52.5, 68, 0.12).ring(0, 52.5, 9.15, 0.12).spot(0, 52.5, 0.15);
      [[0, 1], [105, -1]].forEach(function (e) { var v = e[0], d = e[1];
        f.rect(-20.16, 20.16, Math.min(v, v + d * 16.5), Math.max(v, v + d * 16.5), 0.12).rect(-9.16, 9.16, Math.min(v, v + d * 5.5), Math.max(v, v + d * 5.5), 0.12).spot(0, v + d * 11, 0.12)
          .arc(0, v + d * 11, 9.15, d > 0 ? -53 : 127, d > 0 ? 53 : 233, 0.12);
        both1(function (k) { f.arc(k * 34, v, 1, d > 0 ? (k > 0 ? -90 : 0) : (k > 0 ? 180 : 90), d > 0 ? (k > 0 ? 0 : 90) : (k > 0 ? 270 : 180), 0.12); }); });
    },
    // Ultimate: 37 x 100 with 18 m end zones and the brick marks; the athlete stands in the central zone, attacking +v.
    ultimate: function (f) { f.grass(45, -4, 104, 5).rect(-18.5, 18.5, 0, 100, 0.1).line(0, 18, 37, 0.1).line(0, 82, 37, 0.1).spot(0, 36, 0.15).spot(0, 64, 0.15); },
    // A park or playing field for games played on any grass.
    park: function (f) { f.grass(44, -16, 40, 5); },
    archery: function (f) { f.grass(30, -8, 76, 5).line(0, 0, 26, 0.08).line(0, -3, 26, 0.05, "#C9D2DA"); [-9, -3, 3, 9].forEach(function (u) { f.line(u, 35, 0.04, 70); }); f.line(0, 70, 26, 0.08); },
    disc_golf: function (f) { f.grass(30, -8, 70, 6).pad(0, 0.5, 1.5, 4, "#8C949B", 0.0065); },
    croquet: function (f) { f.grass(34, -14, 30, 4).pad(0, 0, 25.6, 32, "#5FA05A", 0.0045, { sm: 0.05 }).rect(-12.8, 12.8, -16, 16, 0.06); },
    lawn_bowls: function (f) { f.pad(0, 14, 40, 44, "#5FA05A", 0.003, { sm: 0.05 }); [-6, -1, 4, 9].forEach(function (u) { f.line(u - 2.5, 14, 0.03, 40); }); f.pad(0, 0, 0.6, 0.36, RUBBER, 0.0055); },
    polo: function (f) { f.grass(150, -20, 150, 8).rect(-73, 73, -10, 140, 0.15); },
    kabaddi: function (f) { f.pad(0, 0, 16, 14, "#C2573B", 0.002).pad(0, 0, 13, 10, "#D9B26A", 0.0045).rect(-6.5, 6.5, -5, 5).line(0, 0, 13, 0.05).line(0, 3.75, 13, 0.05).line(0, -3.75, 13, 0.05); },
    kho_kho: function (f) { f.pad(0, 0, 33, 19, "#C2573B", 0.002).pad(0, 0, 29, 16, "#D9B26A", 0.0045).rect(-14.5, 14.5, -8, 8).line(0, 0, 23.5, 0.3); both1(function (k) { f.add([cone("world", f.at(k * 11.75, 0, 0), 0.05, 0.05, 1.2, WOOD)]); }); },
    cornhole: function (f) { f.grass(14, -4, 14, 4); [0, 8.2].forEach(function (v) { f.add([box("world", f.at(0, v + 0.6, 0.15), [0.61, 0.04, 1.22, 0.01], WOOD, { r: [-10, f.yaw, 0] })]); }); },
    horseshoes: function (f) { f.grass(12, -4, 18, 4); [0, 12.2].forEach(function (v) { f.pad(0, v, 1.1, 1.8, SAND, 0.0055).add([cone("world", f.at(0, v, 0), 0.013, 0.013, 0.38, STEEL)]); }); },
    futsal: function (f) { f.pad(0, 9, 24, 26, "#2F6D8F", 0.002).pad(0, 10, 20, 20, HALL, 0.0045).line(0, 0, 20, 0.08).line(10, 10, 0.08, 20).line(-10, 10, 0.08, 20).line(0, 20, 20, 0.08).spot(0, 6, 0.06).spot(0, 10, 0.06).line(0, 6, 5, 0.08).arc(2.5, 0, 6, 0, 90, 0.08).arc(-2.5, 0, 6, 0, -90, 0.08).ring(0, 20, 3, 0.08); },
    blind_football: function (f) { f.pad(0, 9, 24, 26, TURF2, 0.002).pad(0, 10, 20, 20, TURF, 0.0045).line(0, 0, 20, 0.08).spot(0, 6, 0.06).line(0, 6, 5, 0.08).arc(2.5, 0, 6, 0, 90, 0.08).arc(-2.5, 0, 6, 0, -90, 0.08); both1(function (k) { f.add([box("world", f.at(k * 10, 10, 0.5), [0.06, 1, 20, 0.02], "#E8EDF2", { r: [0, f.yaw, 0] })]); }); },
    beach_soccer: function (f) { f.pad(0, 12, 28, 34, SAND, 0.003).line(0, 0, 26, 0.08, HARD); },
    basketball: function (f, o) { hoopCourt(f, o && o.street ? "#8E979F" : HALL, o && o.street ? "#B5533C" : HARD); },
    netball: function (f) { f.pad(0, 12, 20, 32, HARD2, 0.002).pad(0, 15.25, 15.25, 30.5, HARD, 0.0045).rect(-7.625, 7.625, 0, 30.5).arc(0, 0, 4.9, -90, 90).line(0, 10.17, 15.25, 0.05).line(0, 20.33, 15.25, 0.05).ring(0, 15.25, 0.45); },
    korfball: function (f) { f.pad(0, 6, 20, 26, HALL, 0.003).rect(-9, 9, -6.67, 18).spot(0, 2.5, 0.075, RED).arc(0, 0, 2.5, -180, 180, 0.04, RED); },
    tchoukball: function (f) { f.pad(0, 7, 18, 20, HALL, 0.003).line(0, -0.1, 15, 0.05).arc(0, 0, 3, -90, 90, 0.05, RED); },
    handball: function (f) { f.pad(0, 9, 24, 26, "#B5533C", 0.002).pad(0, 10, 20, 20, HARD, 0.0045).line(0, 0, 20, 0.06).line(10, 10, 0.06, 20).line(-10, 10, 0.06, 20).line(0, 20, 20, 0.06).line(0, 6, 3, 0.06).arc(1.5, 0, 6, 0, 90, 0.06).arc(-1.5, 0, 6, 0, -90, 0.06).line(0, 7, 1, 0.06).line(0, 4, 0.15, 0.06); for (var a = 5; a < 66; a += 8) { f.arc(1.5, 0, 9, a, a + 4, 0.06).arc(-1.5, 0, 9, -a, -a - 4, 0.06); } for (var u = -1.2; u <= 1.21; u += 0.6) f.line(u, 9, 0.3, 0.06); },
    beach_handball: function (f) { f.pad(0, 10, 18, 28, SAND, 0.003).line(0, 0, 12, 0.08, HARD).line(0, 6, 12, 0.08, HARD); },
    goalball: function (f) { f.pad(0, 5.7, 14, 22, HARD2, 0.002).pad(0, 5.7, 9, 14.6, HALL, 0.0025); },
    dodgeball: function (f) { f.pad(0, 4, 14, 22, "#2F6D8F", 0.002).pad(0, 4.4, 9, 18, HALL, 0.0045).rect(-4.5, 4.5, -4.6, 13.4).line(0, 4.4, 9, 0.06, RED).line(0, 1.4, 9, 0.04).line(0, 7.4, 9, 0.04); },
    rugby: function (f) { f.grass(44, -8, 34, 5.5).line(0, 0, 44, 0.12).line(0, 22, 44, 0.1); for (var u = -20; u <= 20; u += 4) f.line(u, 5, 2, 0.1).line(u, 10, 1.2, 0.1); both1(function (k) { f.line(k * 5, 12, 0.1, 1.2).line(k * 15, 12, 0.1, 1.2); }); },
    rugby_league: function (f) { f.grass(44, -8, 34, 5); [0, 10, 20, 30].forEach(function (v) { f.line(0, v, 44, 0.12); }); for (var u = -20; u <= 20; u += 4) f.line(u, 5, 0.6, 0.1); },
    american_football: function (f, o) { var g = o && o.posts ? 9.14 : 0, L = Math.max(42, o && o.len || 0), nL = Math.ceil((L - g + 2) / 4.572); f.grass(50, -4, L, 4.572); if (g) f.pad(0, g / 2, 48.8, g, HARD, 0.0055).line(0, 0, 48.8, 0.15); for (var i = 0; i < nL; i++) { f.line(0, g + i * 4.572 - (g ? 0 : 2), 48.8, 0.1); for (var j = 1; j < 5; j++) both1(function (k) { f.line(k * 2.82, g + i * 4.572 - (g ? 0 : 2) + j * 0.914, 0.6, 0.08); }); } },
    australian_football: function (f) { f.grass(60, -6, 44, 6).line(0, 0, 60, 0.12).rect(-3.2, 3.2, 0, 9, 0.12).arc(0, 0, 40, -48, 48, 0.12); },
    gaelic: function (f) { f.grass(48, -5, 38, 5.5).line(0, 0, 48, 0.12).rect(-7, 7, 0, 4.5, 0.12).rect(-9.5, 9.5, 0, 13, 0.12).line(0, 13, 48, 0.1).line(0, 20, 48, 0.1).arc(0, 20, 13, -90, 90, 0.1).spot(0, 11, 0.1); },
    field_hockey: function (f) { f.pad(0, 14, 44, 42, "#2F6FB0", 0.002).pad(0, 14, 48, 46, TURF, 0.0005).line(0, 0, 44, 0.075).line(0, 14.63, 3.66, 0.075).arc(1.83, 0, 14.63, 0, 90, 0.075).arc(-1.83, 0, 14.63, 0, -90, 0.075).spot(0, 6.475, 0.075); },
    shinty: function (f) { f.grass(44, -4, 34, 5.5).line(0, 0, 44, 0.1).rect(-9.1, 9.1, 0, 9.14, 0.1); },
    lacrosse: function (f) { f.grass(44, -14, 30, 5.5).ring(0, 0, 2.74, 0.06).line(0, 0, 1.83, 0.06).rect(-12, 12, -13, 18, 0.1); },
    floorball: function (f) { f.pad(0, 7, 20, 26, HARD, 0.003).rect(-2, 2, -0.65, 3.35, 0.05).rect(-1.25, 1.25, 0, 1, 0.05); f.add([box("world", f.at(0, -3.5, 0.25), [20, 0.5, 0.04, 0.02], WHITE, { r: [0, f.yaw, 0] })]); },
    quadball: function (f) { f.grass(36, -14, 30, 5.5).line(0, 0, 30, 0.08).line(0, 11, 30, 0.08); },
    // Home plate sits under the ball where the bat meets it; the field opens up where the ball is hit.
    home_plate: function (f, o) { var s = o.box || 1; f.grass(60, -9, 46, 5.5).spot(0, 0.5, 4, CLAY, 0.0065); infield(f, o.bases || 27.43); f.plate(0, 0); both1(function (k) { f.rect(Math.min(k * 0.37, k * (0.37 + 1.22 * s)), Math.max(k * 0.37, k * (0.37 + 1.22 * s)), -0.91, 0.91, 0.06); }); },
    mound: function (f, o) { f.grass(60, -24, o.far + 6, 5.5); f.spot(0, 0, 2.74, CLAY, 0.0065).spot(0, o.far, 4, CLAY, 0.0065).line(0, -0.05, 0.61, 0.15).plate(0, o.far); both1(function (k) { f.rect(Math.min(k * 0.37, k * 1.59), Math.max(k * 0.37, k * 1.59), o.far - 0.91, o.far + 0.91, 0.06); }); },
    infield: function (f, o) { f.grass(40, -14, 26, 5.5).pad(0, 4, 5, 30, CLAY, 0.0065).line(2.1, 4, 0.08, 30); f.add([box("world", f.at(0, o.base, 0.035), [0.38, 0.07, 0.38, 0.02], WHITE, { r: [0, f.yaw, 0] })]); },
    cricket: function (f, o) { if (o.batting) f.add([-0.11, 0, 0.11].map(function (u) { return cone("world", f.at(u, 0, 0), 0.018, 0.016, 0.71, "#E8D3A6"); }).concat([box("world", f.at(0, 0, 0.72), [0.23, 0.014, 0.014, 0.004], "#E8D3A6", { r: [0, f.yaw, 0] })]));  f.grass(50, -12, 34, 5.5).pad(0, 9.2, 3.05, 22.6, "#C9B27E", 0.0065, { sm: 0.05 }); [0, 20.12].forEach(function (v, i) { var d = i ? -1 : 1; f.line(0, v, 2.64, 0.05).line(0, v + d * 1.22, 3.66, 0.05); both1(function (k) { f.line(k * 1.32, v + d * 0.3, 0.05, 2.4); }); }); },
    tee: function (f) { f.grass(30, -6, 46, 5).pad(0, 0, 5, 5, "#63A65C", 0.0065, { sm: 0.05 }); both1(function (k) { f.add([ball("world", f.at(k * 1.6, 0.4, 0.05), 0.05, RED)]); }); f.add([cone("world", f.at(0, 42, 0), 0.02, 0.015, 2.2, WHITE), box("world", f.at(0.28, 42, 2), [0.5, 0.32, 0.01, 0.004], RED, { r: [0, f.yaw, 0] })]).spot(0, 42, 5, "#7CC074", 0.0065); },
    green: function (f, o) { f.grass(26, -8, 18, 4).spot(0, 2, 6.5, "#7CC074", 0.0065).spot(0, o.cup || 4, 0.054, BLK, 0.0085); f.add([cone("world", f.at(0, o.cup || 4, 0), 0.01, 0.008, 2, WHITE), box("world", f.at(0.23, o.cup || 4, 1.8), [0.42, 0.3, 0.01, 0.004], RED, { r: [0, f.yaw, 0] })]); },
    bunker: function (f) { f.grass(26, -10, 22, 5).spot(0, 0, 3, SAND, 0.0065).spot(0, 12, 5, "#7CC074", 0.0065); f.add([cone("world", f.at(0, 12, 0), 0.01, 0.008, 2, WHITE), box("world", f.at(0.23, 12, 1.8), [0.42, 0.3, 0.01, 0.004], RED, { r: [0, f.yaw, 0] })]); },
    throws: function (f) { f.grass(44, -8, 44, 5.5); both1(function (k) { var a = k * 17.46; f.add([box("world", f.at(Math.sin(a * Math.PI / 180) * 21, Math.cos(a * Math.PI / 180) * 21, 0.0065), [0.06, 0.005, 40, 0.001], LINE, { r: [0, f.yaw + a, 0] })]); }); [15, 25, 35].forEach(function (r) { f.arc(0, 0, r, -17, 17, 0.05); }); },
    ice: function (f) { f.pad(0, 4, 8, 30, ICE, 0.003, { sm: 0.9 }); },
    mat: function (f) { f.pad(0, 0, 12, 14, "#3D6FB4", 0.003); },
    range: function (f) { f.pad(0, 3, 12, 18, "#8C949B", 0.003); [-3, -1, 1, 3].forEach(function (u) { f.line(u, 5, 0.05, 12); }); f.line(0, 0.7, 12, 0.08, RED); },
    darts: function (f) { f.pad(0, 1.6, 4, 5.4, "#7A4B33", 0.003, { sm: 0.4 }).line(0, 2.37, 0.9, 0.04); wall(f, 1.6, 2.6, "#3A4650", -0.1); },
    axe_throwing: function (f) { f.pad(0, 2.2, 5, 7, RUBBER, 0.003).line(0, 3.66, 3, 0.06, RED); both1(function (k) { f.add([box("world", f.at(k * 1.7, 2.6, 0.9), [0.05, 1.8, 1.6, 0.02], WOOD, { r: [0, f.yaw, 0] })]); }); },
    bowling: function (f) { f.pad(0, -2.8, 7, 5.4, HALL, 0.003, { sm: 0.8 }).line(0, -0.05, 7, 0.06, BLK); both1(function (k) { f.pad(k * 1.9, 9.15, 1.05, 18.3, "#C9A06A", 0.03, { sm: 0.8 }).pad(k * 1.27, 9.15, 0.2, 18.3, DARK, 0.015); }); },
    billiards: function (f) { f.pad(0, 0, 9, 10, CARPET, 0.003); },
    gym: function (f) { f.pad(0, 0, 10, 10, RUBBER, 0.003, { sm: 0.15 }); for (var i = -4; i <= 4; i++) f.line(i * 1.1, 0, 0.012, 10, "#3A4048").line(0, i * 1.1, 10, 0.012, "#3A4048"); },
    platform: function (f) { PLAYED_ON.gym(f); f.pad(0, 0, 4, 4, RUBBER, 0.0085).pad(0, 0, 2, 4, HALL, 0.0095, { sm: 0.5 }).rect(-2, 2, -2, 2, 0.05, RED); },
    studio: function (f) { f.pad(0, 0, 10, 10, HALL, 0.003, { sm: 0.5 }); for (var i = -8; i <= 8; i++) f.line(i * 0.6, 0, 0.008, 10, "#A87B48"); },
    course: function (f) { f.grass(16, -8, 22, 5).pad(0, 7, 3.4, 30, CLAY, 0.0065, { sm: 0.05 }); }
  };
  function hoopCourt(f, col, key) {
    var b = -1.325, r = 0.25, t = 0.05;   // the baseline 1.575 m behind the middle of the ring
    f.pad(0, b + 7, 21, 20, key, 0.002, { sm: 0.4 }).pad(0, b + 7, 15, 14, col, 0.0045, { sm: 0.4 }).pad(0, b + 2.9, 4.9, 5.8, key, 0.0055, { sm: 0.4 });
    f.rect(-7.5, 7.5, b, b + 14, t).rect(-2.45, 2.45, b, b + 5.8, t).ring(0, b + 5.8, 1.8, t).arc(0, b + 14, 1.8, 90, 270, t).arc(0, r, 1.25, -90, 90, t);
    f.arc(0, r, 6.75, -77.9, 77.9, t); both1(function (k) { f.line(k * 6.6, b + 1.5, t, 3); });
  }
  function wall(f, half, h, col, back) { f.add([box("world", f.at(0, (back === undefined ? 0 : back) - 0.02, h / 2), [half * 2, h, 0.05, 0.01], col, { r: [0, f.yaw, 0], sm: 0.3 })]); }
  // Front wall, floor, and side and back walls as a low glass rail, so that the player stays in view.
  function room(f, half, len, h, col) { f.pad(0, len / 2, half * 2, len, col, 0.003, { sm: 0.5 }); wall(f, half, h, "#E6EBEF"); both1(function (k) { f.add([box("world", f.at(k * half, len / 2, 0.2), [0.05, 0.4, len, 0.01], "#CFE3EE", { r: [0, f.yaw, 0], al: 0.35 })]); }); f.add([box("world", f.at(0, len, 0.2), [half * 2, 0.4, 0.05, 0.01], "#CFE3EE", { r: [0, f.yaw, 0], al: 0.35 })]); }
  function infield(f, side) {
    var d = side / Math.SQRT2, q = Math.min(d, 22);
    both1(function (k) { var a = k * 45 * Math.PI / 180, n = q * Math.SQRT2; f.add([box("world", f.at(Math.sin(a) * n / 2, Math.cos(a) * n / 2, 0.0065), [0.08, 0.005, n, 0.001], LINE, { r: [0, f.yaw + k * 45, 0] }), box("world", f.at(k * d, d, 0.035), [0.38, 0.07, 0.38, 0.02], WHITE, { r: [0, f.yaw + 45, 0] })]); });
    f.spot(0, side * 0.672, 2.74, CLAY, 0.0065).line(0, side * 0.672, 0.61, 0.15);
  }
  // What lies under each sport; "from" says which piece of the equipment its lines are measured from.
  var SPORT_GROUND = {
    ultimate: "ultimate", disc_golf: "disc_golf", archery: "archery", compound_archery: "archery", croquet: "croquet", lawn_bowls: "lawn_bowls", polo: "polo", kabaddi: "kabaddi", kho_kho: "kho_kho", cornhole: "cornhole", horseshoes: "horseshoes",
    roundnet: "park", molkky: "park", boomerang: "park", kite_flying: "park", tag_games: "park", tug_of_war: "park", highland_games: "park", tai_chi: "park", slacklining: "park", lumberjack: "park", tetherball: "park", tamburello: "park", footgolf: "park", paintball: "park", clay_shooting: "park",
    tennis: "tennis", soft_tennis: "tennis", wheelchair_tennis: "tennis", pickleball: "pickleball", platform_tennis: "platform_tennis", badminton: "badminton", para_badminton: "badminton", volleyball: "volleyball", sitting_volleyball: "sitting_volleyball",
    sepak_takraw: "sepak_takraw", fistball: "fistball", beach_tennis: "beach_tennis", beach_volleyball: "beach_volleyball", footvolley: "beach_volleyball", teqball: "teqball", table_tennis: "table_tennis", para_table_tennis: "table_tennis", squash: "squash", racquetball: "racquetball",
    paddleball: "paddleball", american_handball: "paddleball", pelota: "pelota", soccer: "soccer", futsal: "futsal", blind_football: "blind_football", beach_soccer: "beach_soccer", basketball: "basketball", basketball_3x3: "basketball", wheelchair_basketball: "basketball", netball: "netball",
    korfball: "korfball", tchoukball: "tchoukball", handball: "handball", beach_handball: "beach_handball", goalball: "goalball", dodgeball: "dodgeball", kickball: "home_plate", rugby_union: "rugby", rugby_sevens: "rugby", rugby_league: "rugby_league", american_football: "american_football", flag_football: "american_football",
    australian_football: "australian_football", gaelic_football: "gaelic", hurling: "gaelic", field_hockey: "field_hockey", shinty: "shinty", lacrosse: "lacrosse", floorball: "floorball", quadball: "quadball", baseball: "home_plate", softball: "home_plate", wiffle_ball: "home_plate", rounders: "home_plate", cricket: "cricket",
    golf: "tee", darts: "darts", axe_throwing: "axe_throwing", knife_throwing: "axe_throwing", drone_racing: "studio", torball: "goalball", chess: "studio", foosball: "studio", esports: "studio", slamball: "basketball", throwball: "volleyball", ring_tennis: "volleyball", crossminton: "badminton", padbol: "tennis", stone_throw: "throws", weight_throw: "throws", crossbow: "range", surf_lifesaving: "beach_soccer", blowgun: "axe_throwing", lapta: "home_plate", stoolball: "cricket", ten_pin_bowling: "bowling", billiards: "billiards", jump_rope: "gym", yoga: "studio", pilates: "studio", calisthenics: "gym", weightlifting: "platform", powerlifting: "platform", crossfit: "gym", strongman: "gym", kettlebell_sport: "gym",
    obstacle_racing: "course", modern_pentathlon: "course", triathlon: "course", parkour: "gym", arm_wrestling: "gym", shot_put: "throws", discus: "throws", hammer_throw: "throws", javelin: "throws", decathlon: "throws", bobsleigh: "ice", luge: "ice", skeleton: "ice", artistic_gymnastics: "mat", bodybuilding: "studio", sport_climbing: "gym", bouldering: "gym", rifle_shooting: "range", pistol_shooting: "range", shooting: "range", shuffleboard: "gym"
  };
  // With no sport named, the equipment says where the drill happens.
  var STATION_GROUND = { tennis_net: "tennis", pickleball_net: "pickleball", badminton_net: "badminton", volleyball_net: "volleyball", sitting_net: "sitting_volleyball", sepak_net: "sepak_takraw", table_tennis_table: "table_tennis", soccer_goal: "soccer", basketball_hoop: "basketball", netball_post: "netball", korfball_post: "korfball",
    tchoukball_frame: "tchoukball", handball_goal: "handball", rugby_posts: "rugby", field_goal_posts: "american_football", afl_posts: "australian_football", gaelic_goal: "gaelic", lacrosse_goal: "lacrosse", cricket_stumps: "cricket", golf_mat: "tee", dartboard: "darts", axe_target: "axe_throwing", bowling_lane: "bowling", billiards_table: "billiards", yoga_mat: "studio" };
  var GROUND_SCENES = /^(sky|snow|ice|rink|oval|curling_sheet|water|lake|road|race_track|velodrome|dirt|trail|sand|tatami|wrestling_mat|boxing_ring|octagon|dohyo|piste|street|dojo|stage|floor_mat|track_lanes|lawn|parquet|arena|ski_jump|court|hall|springboard)$/;
  // How far the net stands from a player on the baseline, by court.
  var NET_FAR = { tennis: 11.9, pickleball: 6.7, platform_tennis: 6.7, badminton: 6.7, volleyball: 6, sitting_volleyball: 2.6, sepak_takraw: 3.4, fistball: 5, beach_tennis: 6, beach_volleyball: 5, teqball: 3.2, table_tennis: 2.1, billiards: 1.2 };
  function netFar(sport) { var k = SPORT_GROUND[sport]; return k && NET_FAR[k] || 0; }
  // Fields laid from the athlete: the field's origin this far behind them, its +v the way they face.
  var BEHIND = { ultimate: 40, park: 0, archery: 0, disc_golf: 0, croquet: 0, lawn_bowls: 0, polo: 60, kabaddi: 0, kho_kho: 0, cornhole: 0, horseshoes: 0 };
  // at: where each station stands { prop: { p, yaw } }; hit: where bat or club meets the ball and which way it goes.
  function playedOn(sport, wears, at, o) {
    var ids = Object.keys(at), kind = SPORT_GROUND[sport], own = wears.filter(function (w) { return GROUND_SCENES.test(w) && !/^(lawn|street|parquet|sand|hall|court)$/.test(w); });
    if (own.length || wears.indexOf("wheel_court") >= 0 && !/tennis|basketball/.test(sport) || at.pool || at.deep_pool || at.water_polo_goal || at.padel_court) return null;
    if (wears.some(function (w) { return GYM[w] && w !== "hurdle_bars"; }) && !/platform/.test(kind || "")) kind = "gym";
    if (!kind && !sport) ids.forEach(function (id) { kind = kind || STATION_GROUND[id]; });
    if (!kind) return null;
    var net = ids.filter(function (id) { return /_net$|_table$|fistball_line/.test(id); })[0], aim = ids.filter(function (id) { return /_goal$|_hoop$|_post|_posts$|_hoops$|_frame$|_wall$|fronton|dartboard|axe_target|bowling_lane/.test(id); })[0];
    var s0 = o.samples[0], me = s0.Pelvis, s9 = o.samples[o.samples.length - 1].Pelvis, x = 0, z = 0, yaw = 0, info = {}, A = at[net] || at[aim], far = NET_FAR;
    if (A) { x = A.p[0]; z = A.p[2]; yaw = aim === "bowling_lane" || net ? 0 : A.yaw; }
    else if (far[kind]) z = far[kind];
    else if (kind === "throws" && o.ring) { x = o.ring[0]; z = o.ring[1]; }
    else if (kind === "goalball") { x = 0; z = 0; }
    // A long throw starts further back, so that its catch is still on the field (a full-field huck from the end zone).
    else if (BEHIND[kind] != null) { var back = BEHIND[kind]; if (kind === "ultimate" && o.reach) back = Math.max(10, Math.min(back, 96 - (o.reach - me[2]))); x = me[0] * (kind === "ultimate" ? 0.4 : 1); z = me[2] - back; yaw = 0; }
    else if (/^(gym|platform|studio|course|dodgeball|range|ice|mat)$/.test(kind)) { x = me[0]; z = kind === "course" ? me[2] : (me[2] + s9[2]) / 2; }
    else { x = me[0]; z = me[2] + (kind === "american_football" ? -6 : /soccer|handball|futsal|floorball|lacrosse/.test(kind) ? 13 : 9); yaw = kind === "american_football" ? 0 : 180;
      // No goal to face and a long pass: the goal line goes beyond the receiver, who then stands on the field.
      if (kind !== "american_football" && o.reach && o.reach + 6 > z) z = o.reach + 6; }
    if (/squash|racquetball|paddleball/.test(kind)) z -= 0.13;
    if (kind === "basketball" && sport === "basketball_3x3") info.street = true;
    if (kind === "american_football") { info.posts = !!at.field_goal_posts; if (o.reach) info.len = Math.min(110, o.reach - z + 8); }   // long enough for the longest pass
    if (/^(home_plate|tee|cricket)$/.test(kind)) {
      var h = o.hit, soft = /softball|wiffle/.test(sport), reach = soft ? 13.1 : sport === "kickball" ? 12.8 : 18.44;
      if (kind === "cricket") { if (h) { x = h.p[0]; z = h.p[1] - 1.6; yaw = 0; info.batting = true; } else { x = A ? A.p[0] : me[0] - 0.3; z = A ? A.p[2] - 20.12 : me[2] - 1; yaw = 0; } }
      else if (kind === "tee") {
        if (h) { x = h.p[0]; z = h.p[1]; yaw = Math.atan2(h.dir[0], h.dir[1]) * 180 / Math.PI; }
        if (/putt/.test(o.script) && !/chip|full|drive/.test(o.script)) { kind = "green"; info.cup = o.cup || 4; } else if (/bunker|sand/.test(o.words)) kind = "bunker";
      } else if (h) { x = h.p[0]; z = h.p[1]; yaw = Math.atan2(h.dir[0], h.dir[1]) * 180 / Math.PI; info.bases = soft || sport !== "baseball" ? 18.3 : 27.43; info.box = soft ? 0.8 : 1; }
      else if (/pitch|windmill|long_toss/.test(o.script)) { kind = "mound"; x = me[0]; z = me[2] - 0.15; info.far = reach; }
      else { kind = "infield"; x = me[0]; z = me[2]; info.base = s9[2] - me[2] > 2 ? s9[2] - me[2] : 1.2; }
    }
    var f = Field(x, z, yaw); PLAYED_ON[kind](f, info);
    return { id: "ground", kind: kind, parts: f.parts };
  }

  // ------------------------------------------------------------------------------------------------ hand props and stations Unity builds from here
  // Handles run along +Y from the hand. sweet: where the ball is met.
  function imp(id, label, cat, action, alt, sweetY, parts, o) { return Object.assign({ id: id, label: label, category: cat, kind: "Implement", hold: "OneHand", action: action, alt: alt, mass: 0.5, sweet: [0, sweetY, 0], sweetR: 0.08, gain: 1.45, speed: 8, angle: 20, box: [0.05, sweetY * 1.1, 0.05, 0, sweetY * 0.55, 0], parts: parts }, o); }
  function bal(id, label, r, mass, action, alt, speed, angle, parts, o) { return Object.assign({ id: id, label: label, category: "Balls", kind: "Ball", hold: r > 0.1 ? "TwoHandBall" : "Palm", aero: "Ball", action: action, alt: alt, mass: mass, radius: r, rest: r, bounce: 0.6, friction: 0.5, speed: speed, angle: angle, parts: parts }, o); }
  function sph(r, col, stripes) { return [ball("", [0, 0, 0], r, col, { sm: 0.5 })].concat((stripes || []).map(function (s, i) { return torus("", [0, 0, 0], r * 0.99, r * 0.035, s, { r: [i * 90, i * 45, 0] }); })); }
  function grip(y, r, c) { return rod("", [[0, -0.02, 0], [0, y, 0]], r || 0.015, c || BLK); }
  // A solid paddle: a flat face with a rounded outline, a rim, holes in rows, a short handle.
  function face(id, label, cat, w, h, y, col, o) {
    var ac = /padel/.test(id) ? ["pickleball_third_shot_drop", "padel_bandeja"] : ["forehand_swing", "punch_volley"], holes = [], d = h - w;
    if (o && o.holes) [-0.07, -0.035, 0, 0.035, 0.07].forEach(function (u) { [-0.07, -0.035, 0, 0.035, 0.07].forEach(function (v) { if (Math.hypot(u, v) < w * 0.75) holes.push(disc("", [0, y + u, v], 0.0075, 0.0325, BLK, { r: [0, 0, 90] })); }); });
    return imp(id, label, cat, ac[0], ac[1], y, [grip(y - h - 0.02, 0.016), rod("", [[0, y - h - 0.05, 0], [0, y - h + 0.03, 0.05]], 0.009, DARK), rod("", [[0, y - h - 0.05, 0], [0, y - h + 0.03, -0.05]], 0.009, DARK),
      disc("", [0, y - d, 0], w, 0.03, col, { r: [0, 0, 90], sm: 0.3 }), disc("", [0, y + d, 0], w, 0.03, col, { r: [0, 0, 90], sm: 0.3 }), torus("", [0, y - d, 0], w, 0.009, WHITE, { r: [0, 0, 90] }), torus("", [0, y + d, 0], w, 0.009, WHITE, { r: [0, 0, 90] })].concat(holes), { gain: 1.5, box: [0.03, h * 2, w * 2, 0, y, 0] });
  }
  function stick(id, label, len, foot, col, o) { return imp(id, label, "Sticks", "wrist_shot", "two_hand_ground_strike", len, [grip(0.3, 0.016), rod("", [[0, 0.1, 0], [0, len - 0.04, 0]], 0.013, col)].concat(foot), Object.assign({ gain: 1.5 }, o)); }
  var PROPS = [
    imp("epee", "Epee", "Combat", "fencing_lunge", "en_garde", 1.02, [grip(0.17, 0.013), cone("", [0, 0.15, 0], 0.067, 0.02, 0.05, STEEL, { mt: 0.9, sm: 0.9 }), cone("", [0, 0.18, 0], 0.009, 0.0065, 0.88, STEEL, { mt: 0.9 }), ball("", [0, 1.06, 0], 0.009, RED)], { gripRot: [170, 0, 0], pointIn: 1 }),
    imp("sabre", "Sabre", "Combat", "sabre_head_cut", "sabre_parry_five", 0.95, [grip(0.16, 0.013), cone("", [0, 0.14, 0], 0.06, 0.02, 0.05, STEEL, { mt: 0.9, sm: 0.9 }), rod("", [[0, 0.15, 0.055], [0, 0.04, 0.065], [0, -0.02, 0.01]], 0.006, STEEL, { mt: 0.9 }), cone("", [0, 0.18, 0], 0.009, 0.0065, 0.84, STEEL, { mt: 0.9 })], { gripRot: [156, 0, 0], pointIn: 0.5 }),
    imp("polo_mallet", "Polo mallet", "Sticks", "polo_forehand", "polo_backhand", 1.3, [grip(0.14, 0.017, RED), rod("", [[0, 0.12, 0], [0, 1.3, 0]], 0.009, "#C9A36B"), cone("", [-0.12, 1.3, 0], 0.024, 0.024, 0.24, WHITE, { r: [0, 0, -90] })]),
    imp("gateball_mallet", "Gateball mallet", "Sticks", "croquet_swing", "croquet_swing", 0.85, [grip(0.3, 0.015), rod("", [[0, 0.2, 0], [0, 0.85, 0]], 0.012, STEEL), cone("", [0, 0.85, -0.12], 0.025, 0.025, 0.24, RED, { r: [90, 0, 0] })]),
    imp("lawn_mallet", "Mallet", "Sticks", "croquet_swing", "croquet_swing", 0.85, [grip(0.3, 0.015), rod("", [[0, 0.2, 0], [0, 0.85, 0]], 0.012, WOOD), cone("", [0, 0.85, -0.12], 0.035, 0.035, 0.24, WOOD, { r: [90, 0, 0] })]),
    face("padel_racket", "Padel racket", "Rackets", 0.125, 0.14, 0.32, BLUE, { holes: true }), face("beach_tennis_paddle", "Beach tennis paddle", "Rackets", 0.12, 0.13, 0.32, YEL, { holes: true }), face("platform_paddle", "Platform tennis paddle", "Rackets", 0.115, 0.13, 0.31, GRN, { holes: true }), face("paddleball_paddle", "Wooden paddle", "Rackets", 0.1, 0.12, 0.28, WOOD),
    stick("floorball_stick", "Floorball stick", 0.98, [box("", [0, 0.99, 0.09], [0.02, 0.07, 0.24, 0.01], ORG)], WHITE), stick("bandy_stick", "Bandy stick", 0.95, [rod("", [[0, 0.9, 0], [0, 0.98, 0.07], [0, 0.96, 0.2], [0, 0.88, 0.27]], 0.02, "#E9D9B8")], "#E9D9B8"), stick("ringette_stick", "Ringette stick", 1.05, [cone("", [0, 1.02, 0], 0.016, 0.012, 0.06, RED)], BLUE), stick("shinty_caman", "Shinty caman", 0.95, [rod("", [[0, 0.86, 0], [0, 0.95, 0.05], [0, 0.95, 0.15]], 0.026, "#D8B98A")], "#D8B98A"), stick("roller_hockey_stick", "Roller hockey stick", 0.95, [rod("", [[0, 0.9, 0], [0, 0.97, 0.08], [0, 0.95, 0.2]], 0.018, "#D8B98A")], "#D8B98A"),
    imp("underwater_stick", "Underwater hockey stick", "Sticks", "wrist_shot", "push_pass", 0.26, [grip(0.12, 0.014), box("", [0, 0.2, 0.02], [0.02, 0.2, 0.06, 0.008], WHITE)]),
    imp("xistera", "Pelota basket", "Sticks", "pelota_basket_throw", "pelota_basket_throw", 0.62, [box("", [0, 0.02, 0], [0.09, 0.14, 0.06, 0.025], LEATHER), grid("", [0, 0, 0], [0, 1, 2, 3, 4, 5].map(function (i) { var y = 0.06 + i * 0.12, z = 0.05 * i * i * 0.16 * 1.6; return [-0.05, y, z + 0.03, 0, y, z - 0.01, 0.05, y, z + 0.03]; }), "#D8B36C")]),
    imp("pelota_bat", "Pelota bat", "Sticks", "forehand_swing", "one_hand_backhand", 0.42, [grip(0.2, 0.016), loft("", [0, 0.2, 0], [[0, 0.012, 0.02, 0], [0.12, 0.012, 0.045, 0], [0.3, 0.012, 0.07, 0], [0.36, 0.01, 0.03, 0]], WOOD)]),
    imp("softball_bat", "Softball bat", "Bats", "level_two_hand_swing", "bunt", 0.66, [grip(0.26, 0.013), cone("", [0, 0.2, 0], 0.013, 0.028, 0.35, "#39A0A8", { sm: 0.85 }), cone("", [0, 0.55, 0], 0.028, 0.028, 0.28, "#39A0A8", { sm: 0.85 })], { gain: 1.55 }), imp("rounders_bat", "Rounders bat", "Bats", "forehand_swing", "bunt", 0.36, [grip(0.16, 0.013), cone("", [0, 0.14, 0], 0.013, 0.026, 0.32, WOOD)], { gain: 1.4 }), imp("lapta_bat", "Lapta bat", "Bats", "level_two_hand_swing", "bunt", 0.6, [grip(0.26, 0.014), cone("", [0, 0.2, 0], 0.014, 0.03, 0.55, WOOD)], { gain: 1.5 }),
    imp("hockey_goalie_stick", "Goalie stick", "Sticks", "goalie_stance", "goalie_stance", 0.95, [grip(0.4, 0.014), box("", [0, 0.72, 0], [0.025, 0.5, 0.09, 0.008], WHITE), box("", [0, 1.0, 0.12], [0.025, 0.1, 0.36, 0.008], WHITE)]),
    imp("axe_hatchet", "Throwing axe", "Target sports", "axe_throw", "axe_throw", 0.38, [rod("", [[0, -0.04, 0], [0, 0.4, 0]], 0.014, WOOD), box("", [0, 0.36, 0.05], [0.018, 0.09, 0.13, 0.005], STEEL, { mt: 0.8 })], { kind: "Throwable", speed: 10, angle: 10 }),
    imp("throwing_knife", "Throwing knife", "Target sports", "axe_throw", "axe_throw", 0.2, [grip(0.1, 0.009), box("", [0, 0.18, 0], [0.004, 0.17, 0.026, 0.001], STEEL, { mt: 0.9 })], { kind: "Throwable", speed: 10, angle: 8 }),
    imp("riding_crop", "Riding crop", "Riding", "jockey_whip_finish", "", 0.6, [grip(0.16, 0.009), rod("", [[0, 0.1, 0], [0, 0.6, 0]], 0.004, BLK), box("", [0, 0.63, 0], [0.004, 0.07, 0.03, 0.001], BLK)]),
    imp("target_rifle", "Target rifle", "Target sports", "rifle_aim_standing", "prone_aim", 0.75, [grip(0.1, 0.018), box("", [0, 0.16, 0.06], [0.04, 0.44, 0.07, 0.015], BLUE), box("", [0, -0.2, 0.1], [0.035, 0.3, 0.12, 0.015], BLUE), rod("", [[0, 0.3, 0.07], [0, 0.95, 0.07]], 0.011, BLK), rod("", [[0, 0.02, 0.13], [0, 0.3, 0.13]], 0.014, BLK)], { aimLine: true }),
    imp("biathlon_rifle", "Biathlon rifle", "Target sports", "biathlon_prone_load", "rifle_aim_standing", 0.75, [grip(0.1, 0.018), box("", [0, 0.14, 0.06], [0.04, 0.5, 0.06, 0.015], WOOD), box("", [0, -0.2, 0.09], [0.035, 0.3, 0.1, 0.015], WOOD), rod("", [[0, 0.3, 0.07], [0, 0.86, 0.07]], 0.011, BLK), box("", [0, 0.2, 0.0], [0.03, 0.1, 0.06, 0.01], BLK)], { aimLine: true }),
    imp("shotgun", "Shotgun", "Target sports", "clay_shoot_swing", "shotgun_mount", 0.8, [grip(0.1, 0.018, WOOD), box("", [0, -0.16, 0.06], [0.035, 0.32, 0.11, 0.015], WOOD), box("", [0, 0.34, 0.05], [0.04, 0.24, 0.045, 0.015], WOOD), rod("", [[0, 0.1, 0.07], [0, 1.0, 0.07]], 0.011, DARK), rod("", [[0, 0.1, 0.095], [0, 1.0, 0.095]], 0.011, DARK)], { aimLine: true }),
    imp("crossbow", "Crossbow", "Target sports", "rifle_aim_standing", "prone_aim", 0.4, [grip(0.1, 0.018, WOOD), box("", [0, 0.12, 0.06], [0.04, 0.6, 0.06, 0.015], WOOD), box("", [0, -0.22, 0.09], [0.035, 0.2, 0.11, 0.015], WOOD), rod("", [[-0.36, 0.28, 0.07], [-0.2, 0.39, 0.07], [0, 0.42, 0.07], [0.2, 0.39, 0.07], [0.36, 0.28, 0.07]], 0.012, BLK), rod("", [[-0.36, 0.28, 0.1], [0, 0.1, 0.1], [0.36, 0.28, 0.1]], 0.002, WHITE), rod("", [[0, 0.1, 0.105], [0, 0.48, 0.105]], 0.004, YEL), torus("", [0, 0.5, 0.07], 0.045, 0.006, BLK)], { aimLine: true }),
    imp("target_pistol", "Target pistol", "Target sports", "rapid_fire_pistol", "pistol_aim", 0.24, [box("", [0, 0.02, 0.0], [0.04, 0.1, 0.06, 0.012], WOOD), box("", [0, 0.16, -0.06], [0.034, 0.32, 0.045, 0.008], DARK), box("", [0, 0.07, -0.04], [0.036, 0.12, 0.06, 0.008], BLK), rod("", [[0, 0.3, -0.065], [0, 0.4, -0.065]], 0.009, STEEL), box("", [0, 0.31, -0.088], [0.006, 0.012, 0.014, 0.001], RED)], { gripRot: [170, 0, 0] }),
    imp("blowgun", "Blowgun", "Target sports", "dart_throw", "", 0.9, [rod("", [[0, -0.1, 0], [0, 1.1, 0]], 0.011, WOOD)]),
    imp("compound_bow", "Compound bow", "Target sports", "archery_shot", "archery_draw", 0, [box("", [0, 0, 0], [0.03, 0.16, 0.05, 0.012], BLK), rod("", [[0, 0.08, 0.0], [0, 0.3, 0.05], [0, 0.48, -0.08]], 0.014, GRN), rod("", [[0, -0.08, 0.0], [0, -0.3, 0.05], [0, -0.48, -0.08]], 0.014, GRN), disc("", [0, 0.49, -0.08], 0.045, 0.015, BLK, { r: [0, 0, 90] }), disc("", [0, -0.49, -0.08], 0.045, 0.015, BLK, { r: [0, 0, 90] }), rod("", [[0, 0.49, -0.12], [0, -0.49, -0.12]], 0.002, WHITE), rod("", [[0, 0.0, 0.03], [0, 0.0, 0.45]], 0.008, BLK)], { gripRot: [61, 181, 90] }),
    bal("polo_ball", "Polo ball", 0.04, 0.13, "polo_forehand", "underhand_toss", 25, 8, sph(0.04, WHITE)), bal("padel_ball", "Padel ball", 0.033, 0.058, "underhand_toss", "overhand_throw", 18, 15, sph(0.033, "#D7E94A", [WHITE])), bal("beach_tennis_ball", "Beach tennis ball", 0.033, 0.045, "underhand_toss", "overhand_throw", 18, 15, sph(0.033, "#E7D23C", [ORG])), bal("floorball", "Floorball", 0.036, 0.023, "underhand_toss", "", 18, 10, sph(0.036, WHITE, [STEEL, STEEL]), { rest: 0.036 }), bal("bandy_ball", "Bandy ball", 0.032, 0.062, "underhand_toss", "", 22, 6, sph(0.032, "#E2407C")), bal("ringette_ring", "Ringette ring", 0.08, 0.2, "underhand_toss", "", 18, 4, [torus("", [0, 0, 0], 0.07, 0.017, BLUE)], { rest: 0.017, bounce: 0.2 }), bal("shinty_ball", "Shinty ball", 0.03, 0.075, "underhand_toss", "", 25, 20, sph(0.03, WHITE)), bal("roller_hockey_ball", "Roller hockey ball", 0.036, 0.155, "underhand_toss", "", 22, 5, sph(0.036, ORG)),
    bal("pelota", "Pelota ball", 0.032, 0.125, "pelota_basket_throw", "overhand_throw", 40, 8, sph(0.032, "#EFE6D2")), bal("goalball", "Goalball", 0.12, 1.25, "goalball_throw", "underhand_roll", 14, 2, sph(0.12, BLUE, [BLK])), bal("korfball", "Korfball", 0.108, 0.45, "korfball_penalty", "chest_pass", 8, 52, sph(0.108, YEL, [BLK, BLK])), bal("tchoukball", "Tchoukball", 0.09, 0.42, "tchoukball_throw", "overhand_throw", 18, 10, sph(0.09, "#E8702A", [BLK]), { hold: "Palm" }), bal("fistball", "Fistball", 0.105, 0.36, "underhand_serve", "overhead_arm_strike", 18, 18, sph(0.105, WHITE, [BLK, BLK])), bal("rhythmic_ball", "Rhythmic gymnastics ball", 0.095, 0.4, "rhythmic_ball_roll", "underhand_toss", 6, 70, sph(0.095, "#B0419B"), { hold: "Palm" }), bal("gaelic_football", "Gaelic football", 0.11, 0.48, "gaelic_point_kick", "gaelic_fist_pass", 20, 30, sph(0.11, WHITE, [BLK, BLK, BLK])), bal("australian_football", "Australian football", 0.095, 0.48, "drop_punt", "afl_handball", 20, 32, [loft("", [0, -0.14, 0], [[0, 0.02, 0.02, 0], [0.05, 0.07, 0.07, 0], [0.14, 0.092, 0.092, 0], [0.23, 0.07, 0.07, 0], [0.28, 0.02, 0.02, 0]], RED, { sm: 0.5 }), rod("", [[0, 0.05, 0.092], [0, -0.05, 0.092]], 0.005, WHITE)]), bal("beach_volleyball", "Beach volleyball", 0.107, 0.27, "underhand_serve", "overhead_two_hand_set", 12, 30, sph(0.107, YEL, [BLUE, BLUE])), bal("beach_soccer_ball", "Beach soccer ball", 0.11, 0.42, "instep_kick", "chip_kick", 18, 22, sph(0.11, ORG, [WHITE, BLUE])), bal("futsal_ball", "Futsal ball", 0.1, 0.42, "instep_kick", "inside_foot_kick", 20, 12, sph(0.1, "#EDE13B", [BLK, BLK])), bal("roundnet_ball", "Roundnet ball", 0.05, 0.07, "roundnet_spike", "underhand_toss", 10, 20, sph(0.05, YEL)), bal("wiffle_ball", "Wiffle ball", 0.036, 0.02, "overhand_throw", "underhand_toss", 14, 15, sph(0.036, WHITE, [STEEL, STEEL])), bal("stool_ball", "Stoolball", 0.033, 0.08, "underhand_toss", "overhand_throw", 18, 15, sph(0.033, WHITE)), bal("teqball", "Teqball", 0.11, 0.43, "instep_kick", "juggle_ball", 12, 30, sph(0.11, WHITE, [BLUE])), bal("cycle_ball", "Cycle ball", 0.09, 0.55, "underhand_toss", "", 10, 10, sph(0.09, RED)),
    bal("boule", "Boule", 0.037, 0.72, "petanque_throw", "underhand_roll", 7, 35, sph(0.037, STEEL), { bounce: 0.1 }), bal("jack_ball", "Jack", 0.016, 0.02, "underhand_toss", "", 6, 30, sph(0.016, YEL), { bounce: 0.1 }), bal("lawn_bowl", "Lawn bowl", 0.06, 1.4, "lawn_bowl_delivery", "underhand_roll", 4, 2, [ball("", [0, 0, 0], [0.06, 0.056, 0.06], "#3B1F58", { sm: 0.9 }), disc("", [0, 0, 0], 0.02, 0.115, YEL)], { bounce: 0.1 }), bal("five_pin_ball", "Five-pin ball", 0.062, 1.6, "underhand_roll", "", 7, 1, sph(0.062, GRN), { bounce: 0.1 }), bal("hammer_weight", "28 lb weight", 0.11, 12.7, "weight_over_bar", "", 8, 80, [box("", [0, -0.12, 0], [0.16, 0.2, 0.16, 0.03], DARK), torus("", [0, 0.01, 0], 0.05, 0.012, STEEL, { r: [90, 0, 0] })], { hold: "Palm", bounce: 0.05 }),
    bal("quoit", "Quoit", 0.08, 0.5, "underhand_toss", "", 7, 35, [torus("", [0, 0, 0], 0.07, 0.014, ORG)], { hold: "Palm", rest: 0.015, bounce: 0.1 }), bal("molkky_pin", "Throwing pin", 0.03, 0.4, "underhand_toss", "", 6, 25, [rod("", [[0, -0.11, 0], [0, 0.11, 0]], 0.03, WOOD)], { bounce: 0.2 }), bal("golf_disc", "Golf disc", 0.106, 0.175, "disc_golf_drive", "sidearm_flick_throw", 22, 8, [disc("", [0, 0, 0], 0.104, 0.012, ORG), torus("", [0, -0.004, 0], 0.1, 0.007, ORG)], { kind: "Throwable", hold: "Palm", aero: "Disc", rest: 0.012, bounce: 0.2 })
  ];
  function postPair(x, hBar, hTop, col) { return [cone("", [x, 0, 0], 0.07, 0.05, hTop, col, { col: true }), cone("", [-x, 0, 0], 0.07, 0.05, hTop, col, { col: true })].concat(hBar ? [rod("", [[-x, hBar, 0], [x, hBar, 0]], 0.05, col)] : []); }
  function netting(x0, x1, y0, y1, z, n, col) { var o = []; for (var i = 0; i <= n; i++) { var y = lerp(y0, y1, i / n); o.push(rod("", [[x0, y, z], [x1, y, z]], 0.004, col || WHITE)); } var m = Math.round((x1 - x0) / ((y1 - y0) / n)); for (i = 0; i <= m; i++) { var x = lerp(x0, x1, i / m); o.push(rod("", [[x, y0, z], [x, y1, z]], 0.004, col || WHITE)); } return o; }
  var STATIONS = [
    { id: "rugby_posts", parts: postPair(2.8, 3, 8, WHITE).concat([box("", [2.8, 0.9, 0], [0.4, 1.8, 0.4, 0.08], BLUE), box("", [-2.8, 0.9, 0], [0.4, 1.8, 0.4, 0.08], BLUE)]) },
    { id: "afl_posts", parts: postPair(3.2, 0, 10, WHITE).concat(postPair(9.6, 0, 6, WHITE)) },
    { id: "gaelic_goal", parts: postPair(3.25, 2.5, 7, WHITE).concat(netting(-3.25, 3.25, 0, 2.5, -1.2, 8)) },
    { id: "korfball_post", parts: [cone("", [0, 0, 0], 0.04, 0.04, 3.5, STEEL, { col: true }), cone("", [0, 3.25, 0.22], 0.195, 0.205, 0.25, YEL, { al: 0.9 }), disc("", [0, 0.01, 0], 0.35, 0.03, BLK)] },
    { id: "tchoukball_frame", parts: [rod("", [[-0.5, 0.1, 0.35], [0.5, 0.1, 0.35], [0.5, 0.95, -0.3], [-0.5, 0.95, -0.3], [-0.5, 0.1, 0.35]], 0.02, STEEL)].concat([1, 2, 3, 4, 5, 6, 7].map(function (i) { var u = i / 8; return rod("", [[-0.5, lerp(0.1, 0.95, u), lerp(0.35, -0.3, u)], [0.5, lerp(0.1, 0.95, u), lerp(0.35, -0.3, u)]], 0.004, WHITE); }), [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (i) { var x = i * 0.1 - 0.5; return rod("", [[x, 0.1, 0.35], [x, 0.95, -0.3]], 0.004, WHITE); }), [rod("", [[-0.5, 0.95, -0.3], [-0.5, 0, -0.6]], 0.015, STEEL), rod("", [[0.5, 0.95, -0.3], [0.5, 0, -0.6]], 0.015, STEEL)]) },
    { id: "disc_golf_basket", parts: [cone("", [0, 0, 0], 0.025, 0.025, 1.4, STEEL), torus("", [0, 1.35, 0], 0.27, 0.02, YEL), torus("", [0, 0.75, 0], 0.33, 0.014, STEEL), disc("", [0, 0.6, 0], 0.32, 0.01, STEEL), torus("", [0, 0.6, 0], 0.33, 0.014, STEEL)].concat([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(function (i) { var a = i * Math.PI / 6; return rod("", [[0.26 * Math.sin(a), 1.35, 0.26 * Math.cos(a)], [0.12 * Math.sin(a), 0.95, 0.12 * Math.cos(a)], [0.04 * Math.sin(a), 0.7, 0.04 * Math.cos(a)]], 0.005, STEEL); })) },
    { id: "roundnet_net", parts: [torus("", [0, 0.2, 0], 0.46, 0.018, BLK), disc("", [0, 0.2, 0], 0.45, 0.004, YEL, { al: 0.6 })].concat([0, 1, 2, 3, 4].map(function (i) { var a = i * Math.PI * 0.4; return rod("", [[0.46 * Math.sin(a), 0.2, 0.46 * Math.cos(a)], [0.52 * Math.sin(a), 0, 0.52 * Math.cos(a)]], 0.016, BLK); })) },
    { id: "padel_court", parts: netting(-5, 5, 0, 0.88, 0, 8, "#3A3F46").concat([box("", [0, 0.9, 0], [10, 0.05, 0.02, 0.005], WHITE), box("", [0, -0.006, 0], [10, 0.024, 20, 0.004], "#2F6FB5", { sm: 0.1 }), box("", [0, 1.5, 10], [10, 3, 0.02, 0.004], "#BFE0EE", { al: 0.22 }), box("", [0, 1.5, -10], [10, 3, 0.02, 0.004], "#BFE0EE", { al: 0.22 }), box("", [5, 1.5, 8], [0.02, 3, 4, 0.004], "#BFE0EE", { al: 0.22 }), box("", [-5, 1.5, 8], [0.02, 3, 4, 0.004], "#BFE0EE", { al: 0.22 })]) },
    { id: "sepak_net", parts: netting(-3.05, 3.05, 0.82, 1.52, 0, 8, "#3A3F46").concat([box("", [0, 1.53, 0], [6.1, 0.05, 0.02, 0.005], WHITE)], postPair(3.05, 0, 1.55, BLUE)) },
    { id: "beach_volleyball_net", parts: netting(-4.25, 4.25, 1.43, 2.43, 0, 8, YEL).concat([box("", [0, 2.42, 0], [8.5, 0.07, 0.02, 0.005], BLUE), box("", [0, 1.43, 0], [8.5, 0.07, 0.02, 0.005], BLUE)], postPair(4.6, 0, 2.55, YEL)) },
    { id: "sitting_net", parts: netting(-3.25, 3.25, 0.35, 1.15, 0, 7, "#3A3F46").concat([box("", [0, 1.14, 0], [6.5, 0.07, 0.02, 0.005], WHITE)], postPair(3.4, 0, 1.25, STEEL)) },
    { id: "beach_tennis_net", parts: netting(-4, 4, 0.7, 1.7, 0, 8, "#3A3F46").concat([box("", [0, 1.7, 0], [8, 0.06, 0.02, 0.005], ORG)], postPair(4, 0, 1.75, ORG)) },
    { id: "fistball_line", parts: [rod("", [[-5, 2, 0], [5, 2, 0]], 0.02, RED)].concat(postPair(5, 0, 2.05, WHITE)) },
    { id: "gate_hoops", parts: [-1, 0, 1].map(function (x) { return rod("", [[x * 0.8 - 0.11, 0, x], [x * 0.8 - 0.11, 0.19, x], [x * 0.8 + 0.11, 0.19, x], [x * 0.8 + 0.11, 0, x]], 0.008, WHITE); }) },
    { id: "boules_jack", parts: [ball("", [0, 0.016, 0], 0.016, YEL), ball("", [0.25, 0.037, 0.12], 0.037, STEEL, { mt: 0.8, sm: 0.8 }), ball("", [-0.3, 0.037, -0.2], 0.037, STEEL, { mt: 0.8, sm: 0.8 })] },
    { id: "bowls_jack", parts: [ball("", [0, 0.032, 0], 0.032, WHITE), ball("", [0.35, 0.06, 0.1], 0.06, "#8A1F2B"), ball("", [-0.28, 0.06, -0.3], 0.06, "#8A1F2B")] },
    { id: "stake", parts: [cone("", [0, 0, 0], 0.015, 0.015, 0.38, STEEL), box("", [0, 0.01, 0], [0.9, 0.02, 0.9, 0.005], SAND)] },
    { id: "cornhole_board", parts: [box("", [0, 0.2, 0], [0.61, 0.03, 1.22, 0.008], WOOD, { r: [10, 0, 0], col: true }), disc("", [0, 0.285, -0.36], 0.076, 0.034, BLK, { r: [10, 0, 0] }), box("", [0.25, 0.14, -0.5], [0.04, 0.28, 0.04, 0.008], WOOD), box("", [-0.25, 0.14, -0.5], [0.04, 0.28, 0.04, 0.008], WOOD)] },
    { id: "axe_target", parts: [box("", [0, 1.4, 0], [1.2, 1.5, 0.12, 0.01], WOOD, { col: true }), torus("", [0, 1.5, 0.065], 0.4, 0.01, RED, { r: [90, 0, 0] }), torus("", [0, 1.5, 0.065], 0.24, 0.01, BLUE, { r: [90, 0, 0] }), disc("", [0, 1.5, 0.064], 0.08, 0.006, RED, { r: [90, 0, 0] }), box("", [0.5, 0.35, 0], [0.09, 0.7, 0.09, 0.01], WOOD), box("", [-0.5, 0.35, 0], [0.09, 0.7, 0.09, 0.01], WOOD)] },
    { id: "chop_block", parts: [cone("", [0, 0, 0], 0.2, 0.18, 0.5, "#9B744B", { col: true, sm: 0.05 })] },
    { id: "pinsetter", parts: [].concat.apply([], [[0, 0], [-0.15, 0.26], [0.15, 0.26], [-0.3, 0.52], [0, 0.52], [0.3, 0.52]].map(function (p) { return [loft("", [p[0], 0, p[1]], [[0, 0.026, 0.026, 0], [0.11, 0.06, 0.06, 0], [0.24, 0.026, 0.026, 0], [0.33, 0.032, 0.032, 0], [0.38, 0.01, 0.01, 0]], WHITE)]; })) },
    { id: "skittles", parts: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(function (i) { return cone("", [((i % 4) - 1.5) * 0.09, 0, Math.floor(i / 4) * 0.09], 0.028, 0.028, 0.15, WOOD); }) },
    { id: "teq_table", parts: [grid("", [0, 0, 0], [-1.5, -1, -0.5, 0, 0.5, 1, 1.5].map(function (z) { var y = 0.76 - 0.09 * z * z; return [-0.85, y, z, 0, y, z, 0.85, y, z]; }), "#1C1F25", { col: true }), box("", [0, 0.83, 0], [1.7, 0.14, 0.02, 0.005], "#BFE0EE", { al: 0.5 }), cone("", [0.5, 0, 0], 0.2, 0.05, 0.7, STEEL), cone("", [-0.5, 0, 0], 0.2, 0.05, 0.7, STEEL)] },
    { id: "fronton", parts: [box("", [0, 5, 0], [10, 10, 0.2, 0.02], "#5E9B57", { col: true }), box("", [0, 0.9, 0.11], [10, 0.08, 0.02, 0.005], WHITE)] },
    { id: "wrestling_dummy", parts: [loft("", [0, 0.05, 0], [[0, 0.1, 0.1, 0], [0.5, 0.15, 0.13, 0], [1, 0.19, 0.14, 0], [1.3, 0.2, 0.13, 0], [1.45, 0.07, 0.07, 0]], "#7A4A25"), ball("", [0, 1.62, 0], [0.1, 0.13, 0.11], "#7A4A25"), rod("", [[-0.2, 1.3, 0], [-0.3, 1.1, 0.35]], 0.05, "#7A4A25"), rod("", [[0.2, 1.3, 0], [0.3, 1.1, 0.35]], 0.05, "#7A4A25")] },
    { id: "wicket_stool", parts: [box("", [0, 1.4, 0], [0.3, 0.3, 0.03, 0.01], WOOD), cone("", [0, 0, -0.02], 0.03, 0.025, 1.3, WOOD)] },
    { id: "low_goal", parts: [rod("", [[-0.8, 0, 0], [-0.8, 1.15, 0], [0.8, 1.15, 0], [0.8, 0, 0]], 0.03, RED)].concat(netting(-0.8, 0.8, 0, 1.15, -0.5, 6)) },
    { id: "wide_goal", parts: [rod("", [[-1.75, 0, 0], [-1.75, 2.1, 0], [1.75, 2.1, 0], [1.75, 0, 0]], 0.05, RED)].concat(netting(-1.75, 1.75, 0, 2.1, -1, 7)) },
    { id: "quidditch_hoops", parts: [].concat.apply([], [[-1.2, 0.9], [0, 1.8], [1.2, 1.35]].map(function (h) { return [cone("", [h[0], 0, 0], 0.02, 0.02, h[1], YEL), torus("", [h[0], h[1] + 0.42, 0], 0.42, 0.02, YEL, { r: [90, 0, 0] })]; })) },
    { id: "cage_goal", parts: [torus("", [0, 1.6, 0], 0.45, 0.03, ORG, { r: [90, 0, 0] }), cone("", [0, 0, -0.03], 0.04, 0.035, 1.15, STEEL)] }
  ].map(function (s) { s.parts.forEach(function (d) { delete d.on; }); return s; });
  PROPS.forEach(function (p) { p.parts.forEach(function (d) { delete d.on; }); });

  // What the athlete wears for the sport (the kit is dressed in Unity; studs and caps are gear). -> { feet, top, bottom,
  // toes (degrees pointed in the air), wear: gear ids to add }
  var BAREFOOT = /^(judo|jujitsu|bjj|karate|taekwondo|sumo|kung_fu|capoeira|sambo|self_defence|naginata|kendo|gymnastics|artistic_gymnastics|trampolining|acrobatic_gymnastics|rhythmic_gymnastics|tumbling|tricking|yoga|pilates|beach_volleyball|footvolley|beach_soccer|beach_handball|beach_tennis|kabaddi|kho_kho|surfing|bodyboarding|skimboarding|body_surfing|slacklining|tai_chi|dance|breaking|aerial_silks|pole_dancing)$/;
  var POINTED = /^(gymnastics|artistic_gymnastics|trampolining|acrobatic_gymnastics|rhythmic_gymnastics|tumbling|diving|ballet|cheerleading|aerial_silks|pole_dancing|artistic_swimming|figure_skating|ice_dance)$/;
  var STUDDED = /^(soccer|american_football|rugby_union|rugby_sevens|rugby_league|lacrosse|field_hockey|baseball|softball|ultimate|gaelic_football|hurling|camogie|australian_football|cricket|shinty|quadball|kickball|flag_football|touch_rugby|polo|footgolf|tag_games)$/;
  var SPIKED = /^(sprinting|relay|hurdles|steeplechase|long_jump|triple_jump|high_jump|pole_vault|javelin|decathlon|heptathlon)$/;
  function outfit(sport, o) {
    o = o || {}; var out = { feet: "", top: "", bottom: "", toes: 0, wear: [] }, sp = sport || "";
    var wet = o.pool || /^(swimming|open_water_swimming|finswimming|freediving|water_polo|diving|artistic_swimming|underwater_hockey|underwater_rugby|synchronized_swimming)$/.test(sp) || (o.swims && !o.boat);
    if (wet) { out.feet = "bare"; out.top = sp === "water_polo" ? "#1E3F7A" : "#16335E"; out.bottom = out.top; out.toes = 70; if (!/diving|artistic/.test(sp) && (o.wears || []).indexOf("swim_cap") < 0) out.wear.push("swim_cap"); return out; }
    if (BAREFOOT.test(sp)) out.feet = "bare";
    if (POINTED.test(sp)) out.toes = 55;
    if (STUDDED.test(sp)) out.wear.push("cleats");
    if (SPIKED.test(sp)) out.wear.push("track_spikes");
    if (/^(judo|jujitsu|bjj|sambo|karate|taekwondo|kung_fu|self_defence)$/.test(sp)) { out.top = "#F4F6F8"; out.bottom = "#F4F6F8"; }
    if (sp === "sumo") { out.top = "skin"; out.bottom = "#2B2F36"; }
    if (/^(boxing|kickboxing|muay_thai|mma|savate)$/.test(sp)) { out.top = "skin"; out.bottom = sp === "mma" ? "#16181C" : "#C0262D"; }
    return out;
  }
  root.CogniGear = { netFar: netFar, outfit: outfit, fit: fit, GEAR: GEAR, SCENE: SCENE, PROPS: PROPS, STATIONS: STATIONS, WATERLINE: WATERLINE, rides: Object.keys(RIDE).concat("chess_table", "foosball_table", "gaming_desk", "curling_stick", "stair_flight", "drone_set", "flown_kite", "lance", "yo_yo", "juggling_balls", "rescue_tube"), scenes: Object.keys(SCENE), apparatus: apparatus, gym: Object.keys(GYM), playedOn: playedOn, grounds: SPORT_GROUND };
})(typeof self !== "undefined" ? self : this);
