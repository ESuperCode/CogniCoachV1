// Measures a compiled script for whole classes of fault that the compiler's own report does not see.
//   import { measure, FAULTS } from "./faults.mjs";  measure(script) -> { slide, accel, seam, floor, range, still, grip, ... }
// Every number is in metres, seconds or degrees. The thresholds (LIMITS) were set from the measured spread over the whole
// library (motions/audit.mjs prints it): each sits clearly above what correct motions reach, see CLOUD_REPORT.md.
import * as me from "../src/rig.js";
import { track } from "./probe.mjs";

const U = me.UNIT_TO_M, FPS = 30;
// The ankle of a foot standing flat on the floor (the compiler stands the sole on y = 0 after rooty).
export const ANKLE_FLOOR = (me.HIP_OFFSET[1] - me.THIGH - me.SHIN) * U;
const PLANT = 0.025;                         // an ankle within 2.5 cm of its flat-foot height carries weight
const JOINTS = ["pelvis", "chest", "neck", "head", "right_shoulder", "right_elbow", "right_hand", "right_hip", "right_knee", "right_foot", "left_shoulder", "left_elbow", "left_hand", "left_hip", "left_knee", "left_foot"];
const TRUNK = new Set(["pelvis", "chest", "neck", "head", "right_shoulder", "left_shoulder", "right_hip", "left_hip"]);

export const LIMITS = {
  slide: 0.06,        // m: two planted feet may not change their distance apart by more than this
  trunkAccel: 140,    // m/s^2 at the trunk (pelvis, chest, head, shoulders, hips); a hard landing reaches about 100
  limbAccel: 900,     // m/s^2 at hands, feet, elbows, knees (a fastball hand peaks near 1000 measured at 30 fps)
  jerkJump: 5.0,      // a pop: a joint's acceleration more than this many times the larger of its neighbours two frames away...
  popMin: 150,        // ... and above this (m/s^2); slower onsets are the normal start of a key (C1 splines)
  seam: 3.0,          // the step across a loop's seam may be at most this many times the largest step inside it (+2 cm)
  floor: 0.03,        // m: no joint (radius included) below the floor while flying
  still: 0.06,        // m: an action or cycle must move some joint (relative to the pelvis) more than this
  grip: 0.05,         // m: two hands on one implement may not drift apart by more than this
  knee: [-6, 162], elbow: [-8, 160], spineLean: [-70, 100], neckTurn: 95, neckNod: [-75, 75],
};

const W = (p, j) => [p[j][0], p[j][1] + p.rooty, p[j][2]];
const d3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Joint angles of a frame that have a human range: knee and elbow bend, spine lean, neck nod and turn. */
function angles(f) {
  const out = {};
  for (const s of ["right", "left"]) {
    const k = me.frameRotation(f, s + "knee"), e = me.frameRotation(f, s + "elbow");
    out[s + "_knee"] = Math.atan2(k[7], k[4]) * 180 / Math.PI;           // rx(+knee)
    out[s + "_elbow"] = -Math.atan2(e[7], e[4]) * 180 / Math.PI;         // rx(-elbow)
  }
  out.spine = f.spinex || 0; out.nod = f.neckx || 0; out.turn = f.necky || 0;
  return out;
}

/** All measurements of one script. opts.grip: the two hands hold one implement for the whole script. */
export function measure(script, opts = {}) {
  const { r, pts } = track(script, opts.side || "right", !!opts.raw), n = pts.length, res = { frames: n, issues: [] };
  // ---- feet sliding while both are planted
  let slide = 0, span = null;
  for (let i = 0; i < n; i++) {
    const p = pts[i], rf = W(p, "right_foot"), lf = W(p, "left_foot");
    const planted = rf[1] < ANKLE_FLOOR + PLANT && lf[1] < ANKLE_FLOOR + PLANT;
    const gap = Math.hypot(rf[0] - lf[0], rf[2] - lf[2]);
    if (!planted) { span = null; continue; }
    if (!span) span = { lo: gap, hi: gap, at: i };
    span.lo = Math.min(span.lo, gap); span.hi = Math.max(span.hi, gap);
    if (span.hi - span.lo > slide) { slide = span.hi - span.lo; res.slideAt = span.at; }
  }
  res.slide = +slide.toFixed(3);
  // ---- acceleration and sudden jumps in it (frames are 1/30 s apart; the end hold is excluded)
  // measured in the body's own heading, so a steady spin is not a jolt (its turning is checked on its own below)
  const yaw = r.frames.map((f) => (f.positiony || 0) * Math.PI / 180), H = (i, j) => { const v = W(pts[i], j), c = Math.cos(yaw[i]), s = Math.sin(yaw[i]); return [c * v[0] - s * v[2], v[1], s * v[0] + c * v[2]]; };
  let trunk = 0, limb = 0, jump = 0; const acc = (j, i) => { const a = H(i, j), b = H(i - 1, j), c = H(i - 2, j); return Math.hypot(a[0] - 2 * b[0] + c[0], a[1] - 2 * b[1] + c[1], a[2] - 2 * b[2] + c[2]) * FPS * FPS; };
  for (const j of JOINTS) {
    const A = []; for (let i = 2; i < n; i++) A[i] = acc(j, i);
    for (let i = 2; i < n; i++) {
      if (TRUNK.has(j)) { if (A[i] > trunk) { trunk = A[i]; res.trunkAt = [j, i]; } } else if (A[i] > limb) { limb = A[i]; res.limbAt = [j, i]; }
      if (i >= 4 && i < n - 2) { const near = Math.max(A[i - 2], A[i + 2]); if (A[i] > LIMITS.popMin && A[i] / Math.max(near, 1) > jump) { jump = A[i] / Math.max(near, 1); res.jumpAt = [j, i, +A[i].toFixed(0)]; } }
    }
  }
  let spin = 0; for (let i = 2; i < n; i++) spin = Math.max(spin, Math.abs((r.frames[i].positiony || 0) - 2 * (r.frames[i - 1].positiony || 0) + (r.frames[i - 2].positiony || 0)));
  res.turnAccel = +spin.toFixed(1);      // degrees per frame, per frame
  res.trunkAccel = Math.round(trunk); res.limbAccel = Math.round(limb); res.jerkJump = +jump.toFixed(2);
  // ---- joint angles beyond the human range
  let worst = null; const out = (name, v, lo, hi) => { const over = v < lo ? lo - v : v > hi ? v - hi : 0; if (over > 0 && (!worst || over > worst[2])) worst = [name, +v.toFixed(0), +over.toFixed(0)]; };
  for (const f of r.frames) {
    const a = angles(f);
    for (const s of ["right", "left"]) { out(s + " knee", a[s + "_knee"], ...LIMITS.knee); out(s + " elbow", a[s + "_elbow"], ...LIMITS.elbow); }
    out("spine lean", a.spine, ...LIMITS.spineLean); out("neck nod", a.nod, ...LIMITS.neckNod); out("neck turn", a.turn, -LIMITS.neckTurn, LIMITS.neckTurn);
  }
  res.range = worst;
  // ---- through the floor (the compiler stands the lowest point on it unless the body flies)
  let low = 0;
  for (const p of pts) for (const j of ["right_hand", "left_hand", "right_foot", "left_foot", "right_knee", "left_knee", "right_elbow", "left_elbow"]) {
    const y = W(p, j)[1] - (/foot/.test(j) ? ANKLE_FLOOR : ANKLE_FLOOR - me.SOLE_DROP * U + me.LIMB_RADIUS * U);
    if (y < low) { low = y; res.floorAt = j; }
  }
  res.floor = +(-low).toFixed(3);
  // ---- any visible movement at all (relative to the pelvis, plus the body's own height and turn)
  let still = 0; const p0 = pts[0];
  for (const p of pts) { for (const j of JOINTS) still = Math.max(still, d3(W(p, j), W(p0, j))); }
  const f0 = r.frames[0]; for (const f of r.frames) still = Math.max(still, Math.abs((f.positiony || 0) - (f0.positiony || 0)) / 180, Math.abs((f.positionx || 0) - (f0.positionx || 0)) / 180);
  res.still = +still.toFixed(3);
  // ---- two hands on one implement
  // grip true: the whole script; grip "held": the hold inside it (the longest run of frames with the hands within 35 cm,
  // without the hand coming onto the implement at its start and leaving it at its end, where the gap only closes or opens)
  if (opts.grip) {
    let d = pts.map((p) => d3(p.right_hand, p.left_hand));
    if (opts.grip === "held") {
      let best = [0, -1]; for (let i = 0; i < d.length; i++) { if (d[i] >= 0.35) continue; let e = i; while (e + 1 < d.length && d[e + 1] < 0.35) e++; if (e - i > best[1] - best[0]) best = [i, e]; i = e; }
      let [a, b] = best; const med = d.slice(a, b + 1).sort((x, y) => x - y)[(b - a) >> 1];
      while (a < b && Math.abs(d[a] - med) > 0.01 && Math.abs(d[a + 1] - med) <= Math.abs(d[a] - med)) a++;
      while (b > a && Math.abs(d[b] - med) > 0.01 && Math.abs(d[b - 1] - med) <= Math.abs(d[b] - med)) b--;
      d = d.slice(a, b + 1);
    }
    let lo = 9, hi = 0; for (const g of d) { lo = Math.min(lo, g); hi = Math.max(hi, g); } res.grip = +(hi - lo).toFixed(3); res.gripMean = +((hi + lo) / 2).toFixed(3);
  }
  res.report = r.report; res.r = r; res.pts = pts;
  return res;
}

/** The step across a looping clip's seam against the largest step inside it. */
export function seam(script) {
  const { r, pts } = track(script.replace(/\n?loop\s*$/, "") + "\nloop"), n = pts.length;
  let inner = 0; for (let i = 1; i < n; i++) for (const j of JOINTS) inner = Math.max(inner, d3(W(pts[i], j), W(pts[i - 1], j)));
  let s = 0; for (const j of JOINTS) s = Math.max(s, d3(W(pts[0], j), W(pts[n - 1], j)));
  const turn = Math.abs(((r.frames[0].positiony || 0) - (r.frames[n - 1].positiony || 0)) % 360);
  return { step: +s.toFixed(3), inner: +inner.toFixed(3), ratio: +(s / Math.max(inner, 0.01)).toFixed(2), turn: Math.min(turn, 360 - turn) };
}

/** The faults of a measurement, as words (empty when clean). kind: "action" | "cycle" | "pose". */
export function faultsOf(m, kind) {
  const L = LIMITS, f = [];
  if (m.slide > L.slide && !m.glide) f.push(`planted feet slide ${(m.slide * 100).toFixed(0)} cm`);
  if (m.trunkAccel > L.trunkAccel) f.push(`trunk jolts ${m.trunkAccel} m/s2 (${m.trunkAt.join(" frame ")})`);
  if (m.limbAccel > L.limbAccel) f.push(`limb jolts ${m.limbAccel} m/s2 (${m.limbAt.join(" frame ")})`);
  if (m.jerkJump > L.jerkJump) f.push(`sudden change of speed x${m.jerkJump} (${m.jumpAt.join(" ")})`);
  if (m.range) f.push(`${m.range[0]} at ${m.range[1]} deg, ${m.range[2]} beyond human range`);
  if (m.floor > L.floor) f.push(`${m.floorAt} ${(m.floor * 100).toFixed(0)} cm under the floor`);
  if (kind !== "pose" && m.still < L.still) f.push(`hardly moves (${(m.still * 100).toFixed(1)} cm)`);
  if (m.grip !== undefined && m.grip > L.grip) f.push(`hands on one implement drift ${(m.grip * 100).toFixed(0)} cm apart`);
  return f;
}

/** Where the body goes when a planted foot cannot slide (how the player moves a clip): each frame the lower foot, if on
 *  the floor, stays where it is and the body moves by the opposite of that foot's own motion. Returns metres [x, z] in
 *  the athlete's starting frame (+z forward, +x right) and the path length. An estimate: the player's own rules are in Unity. */
export function travel(script, side = "right") {
  const { pts } = track(script, side); let x = 0, z = 0, path = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], on = (j) => a[j][1] + a.rooty <= ANKLE_FLOOR + PLANT, sp = (j) => Math.hypot(b[j][0] - a[j][0], b[j][2] - a[j][2]);
    const cands = ["right_foot", "left_foot"].filter(on); if (!cands.length) continue;
    const k = cands.sort((p, q) => sp(p) - sp(q))[0];          // of the feet on the floor, the one that moves least holds
    const dx = -(b[k][0] - a[k][0]), dz = -(b[k][2] - a[k][2]); x += dx; z += dz; path += Math.hypot(dx, dz);
  }
  return { x: +x.toFixed(2), z: +z.toFixed(2), path: +path.toFixed(2) };
}
