// Authoring kit for motions written in JavaScript (worker/motions/*.mjs). Poses are given where they matter, in metres:
// put a hand or a foot at a point and the joint angles are solved exactly (two-bone IK), instead of guessing angles.
//
//   origin = middle of the pelvis, +x = the athlete's right, +y = up, +z = forward. A point is in the BODY frame (as if the
//   athlete stood upright; the body's pitch / roll turns it along) unless its last entry is "w": then the axes are the world's.
//
//   K(t, { body: B(pitch, turn, roll, root, air), pelvis: P(), spine: S(lean, twist, side), neck: N(nod, turn, tilt),
//          rh: [x, y, z, elbow hint], lh: ..., rf: [x, up from the floor, z, toe-out], lf: ..., drop: metres the hips sink })
//   right_arm / left_arm / right_leg / left_leg take plain angles (A, L) when that is simpler.
import * as me from "../src/rig.js";
import { bodyPenetration } from "../src/script.js";

const U = me.UNIT_TO_M, R2D = 180 / Math.PI, D2R = Math.PI / 180;
export const A = (raise, dir = 0, twist = 0, elbow = 10) => ({ raise, dir, twist, elbow });
export const L = (raise, dir = 0, twist = 8, knee = 4) => ({ raise, dir, twist, knee });
export const S = (lean = 3, twist = 0, side = 0) => ({ lean, twist, side });
export const P = (tilt = 0, twist = 0, side = 0) => ({ tilt, twist, side });
export const N = (nod = 0, turn = 0, tilt = 0) => ({ nod, turn, tilt });
export const B = (pitch = 0, turn = 0, roll = 0, root = 0, air = 0) => ({ pitch, turn, roll, root, air });
export const ARMS = ["right_arm", "left_arm"], LEGS = ["right_leg", "left_leg"], TRUNK = ["spine", "neck"], FULL = ["body", ...ARMS, ...LEGS, "spine", "neck", "pelvis"];
const STAND = -(me.HIP_OFFSET[1] - me.THIGH - me.SHIN) * U;        // pelvis middle above the ankles, standing (m)
export const REACH = (me.UPPER_ARM + me.FOREARM) * U, LEG = (me.THIGH + me.SHIN) * U;
export const HINT = { down: [0, -1, 0], out: [1, -0.35, 0], back: [0.25, -0.35, -1], up: [0.5, 1, 0], high: [0.7, 0.8, 0.3], fwd: [0, -0.2, 1], in: [-0.6, -0.8, 0] };

const unit = (v) => { const n = Math.hypot(...v) || 1; return [v[0] / n, v[1] / n, v[2] / n]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const round = (x) => Math.round(x * 100) / 100;

// Rotation matrix of a limb hanging along -Y -> raise, dir, twist.
function limbAngles(m, sign) {
  const u = [-m[1], -m[4], -m[7]], raise = Math.acos(Math.max(-1, Math.min(1, -u[1]))) * R2D;
  const dir = Math.hypot(u[0], u[2]) < 1e-4 ? 0 : Math.atan2(sign * u[0], u[2]) * R2D;
  const r0 = me.limbLocalRotation(raise, dir, 0, sign), rest = me.mul(me.transpose(r0), m);
  return { raise: round(raise), dir: round(dir), twist: round(sign * Math.atan2(rest[2], rest[0]) * R2D) };
}
// Two bones a + b from the origin to `to`; the middle joint goes toward `hint`. Returns the first bone's rotation and the bend.
function twoBone(to, hint, a, b, bendSign) {
  let d = Math.hypot(...to), dir = unit(to);
  d = Math.max(Math.abs(a - b) + 1e-3, Math.min(a + b - 1e-4, d));
  const ca = (a * a + d * d - b * b) / (2 * a * d), sa = Math.sqrt(Math.max(0, 1 - ca * ca));
  let h = me.sub(hint, me.scale(dir, dot(hint, dir)));
  if (Math.hypot(...h) < 0.05) h = me.sub([0, 0, bendSign], me.scale(dir, dot([0, 0, bendSign], dir)));
  h = unit(h);
  const mid = me.add(me.scale(dir, a * ca), me.scale(h, a * sa)), u = unit(mid);
  // The bend moves the far bone away from the hinted side: local +Z for an arm, -Z for a leg.
  let z = me.scale(me.sub(h, me.scale(u, dot(h, u))), bendSign); z = unit(z);
  const y = me.scale(u, -1), x = cross(y, z);
  const bend = 180 - Math.acos(Math.max(-1, Math.min(1, (a * a + b * b - d * d) / (2 * a * b)))) * R2D;
  return { m: [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]], bend: round(bend) };
}

// Body part rotations of a pose, as script.js applies them.
const bodyRot = (b) => me.eulerToMatrix(b.pitch, b.turn, -b.roll), spineRot = (s) => me.eulerToMatrix(s.lean, s.twist, -s.side), hipRot = (p) => me.eulerToMatrix(p.tilt, p.twist, -p.side);

// How deep (m) an arm given in the chest's frame is inside the body, measured the way the compiler's own check does.
function inTrunk(r, side, sp, pose) {
  const sign = side === "right" ? 1 : -1, sh = me.mulv(sp, [sign * me.SHOULDER_OFFSET[0], me.SHOULDER_OFFSET[1], 0]), a = r.bend * D2R, m = me.mul(sp, r.m);
  const el = me.add(sh, me.mulv(m, [0, -me.UPPER_ARM, 0])), ha = me.add(el, me.mulv(m, [0, -Math.cos(a) * me.FOREARM, Math.sin(a) * me.FOREARM]));
  const nk = pose.neck || N(), world = { spine: sp, hip: hipRot(pose.pelvis), neck: me.mul(sp, me.eulerToMatrix(nk.nod, nk.turn, -nk.tilt)) };
  return bodyPenetration(world, { [side + "_shoulder"]: sh, [side + "_elbow"]: el, [side + "_hand"]: ha, neck: me.mulv(sp, me.NECK_OFFSET) }, side);
}
function solveHand(pt, side, pose) {
  const sign = side === "right" ? 1 : -1, sp = spineRot(pose.spine), world = pt[pt.length - 1] === "w", hintName = typeof pt[3] === "string" && pt[3] !== "w" ? pt[3] : Array.isArray(pt[3]) ? pt[3] : "down";
  let h = Array.isArray(hintName) ? hintName.slice() : HINT[hintName].slice(); if (!Array.isArray(hintName)) h[0] *= sign;
  let to = pt.slice(0, 3);
  if (world) { const bt = me.transpose(bodyRot(pose.body)); to = me.mulv(bt, to); h = me.mulv(bt, h); }
  const sh = me.scale(me.mulv(sp, [sign * me.SHOULDER_OFFSET[0], me.SHOULDER_OFFSET[1], 0]), U), t = me.transpose(sp);
  // The elbow goes where the hint says unless that puts the arm through the trunk: then it turns outward just enough.
  const hl = unit(me.mulv(t, h));
  let best = null, least = 9;
  // ... and if no elbow clears it, the hand itself moves out and forward a few centimetres at a time.
  for (let j = 0; j < 8 && least > 0.018; j++) for (let k = 0; k <= 12; k++) {
    const tl = me.mulv(t, me.sub(me.add(to, me.mulv(sp, [sign * j * 0.025, 0, j * 0.03])), sh));
    const e = k > 6 ? (k - 6) : 0, hk = [hl[0] + sign * Math.min(k, 6) * 0.32, hl[1] + k * 0.03, hl[2] + e * 0.4], r = twoBone(tl, hk, me.UPPER_ARM * U, me.FOREARM * U, -1), deep = inTrunk(r, side, sp, pose);
    if (deep < least - 0.004) { least = deep; best = r; }
    if (deep < 0.015) break;
  }
  return { ...limbAngles(best.m, sign), elbow: best.bend };
}
// [x, up, z, toe-out, knee hint]: the ankle, "up" metres above standing floor level when the hips have sunk by pose.drop.
function solveFoot(pt, side, pose) {
  const sign = side === "right" ? 1 : -1, hp = hipRot(pose.pelvis), world = pt[pt.length - 1] === "w", toe = typeof pt[3] === "number" ? pt[3] : 8;
  let to = [pt[0], pt[1] - STAND + (pose.drop || 0), pt[2]];
  const a = toe * D2R * sign; let h = Array.isArray(pt[4]) ? pt[4].slice() : [Math.sin(a), 0, Math.cos(a)];
  if (world) { const bt = me.transpose(bodyRot(pose.body)); to = me.mulv(bt, to); h = me.mulv(bt, h); }
  const hip = me.scale(me.mulv(hp, [sign * me.HIP_OFFSET[0], me.HIP_OFFSET[1], 0]), U);
  const r = twoBone(me.sub(to, hip), h, me.THIGH * U, me.SHIN * U, 1);
  return { ...limbAngles(r.m, sign), knee: r.bend };
}

const NEUTRAL = { body: B(), pelvis: P(), spine: S(3), neck: N(), drop: 0 };
export const K = (t, pose, opt) => [t, pose, opt || {}];
/** Merge poses left to right. */
export const on = (...ps) => Object.assign({}, ...ps);

const LIMB = { rh: ["right_arm", solveHand, "right"], lh: ["left_arm", solveHand, "left"], rf: ["right_leg", solveFoot, "right"], lf: ["left_leg", solveFoot, "left"] };
const SMOOTH = ["body", "pelvis", "spine", "neck"];

// Keys -> stored keyframes. dense: the targets themselves travel on a smooth curve and the joints are solved every `dense`
// seconds, so two hands stay on one handle (and a foot on one spot) all the way between the keys.
export function bake(keys, { dense = 0, period = 0 } = {}) {
  const state = { ...NEUTRAL, body: { ...NEUTRAL.body } }, full = [];
  for (const [t, pose, opt] of keys) {
    for (const p in pose) state[p] = typeof pose[p] === "object" && !Array.isArray(pose[p]) && !pose[p].raise && SMOOTH.includes(p) ? { ...pose[p] } : pose[p];
    for (const [a, b] of [["rh", "right_arm"], ["lh", "left_arm"], ["rf", "right_leg"], ["lf", "left_leg"]]) { if (a in pose) delete state[b]; else if (b in pose) delete state[a]; }
    full.push({ t, pose: { ...state }, keys: Object.keys(pose), hold: opt.hold });
  }
  const solve = (pose, parts) => {
    const out = {};
    for (const p of SMOOTH) if (parts.has(p)) out[p] = Object.fromEntries(Object.entries(pose[p]).map(([k, v]) => [k, round(v)]));
    for (const k in LIMB) {
      const [part, fn, side] = LIMB[k];
      if (!parts.has(k) && !parts.has(part)) continue;
      out[part] = pose[k] ? fn(pose[k], side, pose) : pose[part];
    }
    return out;
  };
  const used = new Set(full.flatMap((f) => f.keys));
  // A solved limb depends on the trunk: it is solved again at every key.
  const always = [...used].filter((p) => p in LIMB);
  if (!dense) return full.map((f) => { const r = [round4(f.t), solve(f.pose, new Set([...f.keys, ...always]))]; if (f.hold) r.push(1); return r; });
  const ks = period && full[full.length - 1].t < period - 1e-3 ? [...full, { ...full[0], t: period }] : full, ts = ks.map((f) => f.t), T = ts[ts.length - 1], n = Math.max(2, Math.round(T / dense));
  // Cyclic tangents: extend by one key on both sides.
  const ext = period ? [{ ...ks[ks.length - 2], t: ks[ks.length - 2].t - period }, ...ks, { ...ks[1], t: ks[1].t + period }] : ks, ex = ext.map((f) => f.t);
  const at = (get, t) => { const ys = ext.map((f) => get(f.pose)); return me.hermite(ex, ys, smoothSlopes(ex, ys), t); };
  const near = (t) => { let b = 0; ts.forEach((x, i) => { if (Math.abs(x - t) < Math.abs(ts[b] - t)) b = i; }); return ks[b].pose; };
  const times = new Set(); for (let i = 0; i <= n; i++) times.add(round4(T * i / n));
  const out = [];
  for (const t of [...times].sort((a, b) => a - b)) {
    if (period && t >= period - 1e-3) break;
    const ref = near(t), pose = { drop: at((p) => p.drop || 0, t) };
    for (const p of SMOOTH) { pose[p] = {}; for (const c in NEUTRAL[p]) pose[p][c] = c === "air" ? ref[p].air : at((q) => q[p][c], t); }
    for (const k in LIMB) {
      const part = LIMB[k][0];
      if (ks.every((f) => f.pose[k])) {
        pose[k] = [0, 1, 2].map((i) => at((q) => q[k][i], t));
        // Elbow and toe hints blend too (as directions).
        if (k === "rh" || k === "lh") {
          const s = k === "rh" ? 1 : -1, hv = (q) => { const h = q[k][3]; if (Array.isArray(h)) return h; const v = unit(HINT[typeof h === "string" && h !== "w" ? h : "down"]); return [v[0] * s, v[1], v[2]]; };
          pose[k].push([0, 1, 2].map((i) => at((q) => hv(q)[i], t)));
        } else pose[k].push(at((q) => (typeof q[k][3] === "number" ? q[k][3] : 8), t));
        const r = ref[k]; if (Array.isArray(r[4])) pose[k].push(r[4]); if (r[r.length - 1] === "w") pose[k].push("w");
      } else if (ks.every((f) => f.pose[part])) { pose[part] = {}; for (const c in ks[0].pose[part]) pose[part][c] = at((q) => q[part][c], t); }
      else if (ks.some((f) => f.pose[k] || f.pose[part])) throw new Error("dense: give " + part + " the same way in every key");
    }
    out.push([t, solve(pose, new Set([...used, ...always]))]);
  }
  return out;
}
// Catmull-Rom slopes, flattened at turning points so a target never overshoots its keys.
function smoothSlopes(x, y) { return me.pchipSlopes(x, y); }
const round4 = (x) => Math.round(x * 1e4) / 1e4;

// ------------------------------------------------------------------------------------------------- registry
export const MOTIONS = new Map(), SPORTS = new Map();
// Motions whose hands would cut through the body on the way between two keys: their targets get points in between.
export const SOURCE = new Map();
export function fill(keys, steps = 2, wide = 0) {
  let st = {}; const full = keys.map(([t, p, o]) => { st = { ...st, ...p }; const q = { ...st }; if (wide) for (const [k, g] of [["rh", 1], ["lh", -1]]) if (Array.isArray(q[k])) q[k] = [q[k][0] + g * wide, q[k][1], q[k][2] + wide / 2, ...q[k].slice(3)]; return [t, q, o]; }), out = [];
  const mix = (a, b, u) => (typeof a === "number" && typeof b === "number" ? a + (b - a) * u : Array.isArray(a) && Array.isArray(b) ? a.map((x, i) => mix(x, b[i], u)) : a && typeof a === "object" && b && typeof b === "object" ? Object.fromEntries(Object.keys(a).map((k) => [k, mix(a[k], b[k] === undefined ? a[k] : b[k], u)])) : u < 0.5 ? a : b);
  full.forEach(([t, p, o], i) => {
    out.push([t, p, o]); const n = full[i + 1];
    if (n && ["rh", "lh"].every((k) => !p[k] === !n[1][k] && (!p[k] || typeof p[k][3] === typeof n[1][k][3]))) for (let q = 1; q <= steps; q++) { const u = q / (steps + 1); out.push([t + (n[0] - t) * u, mix(p, n[1], u * u * (3 - 2 * u)), {}]); }
  });
  return out;
}
/** motion("name", "Comment: ...", "cycle" | "action" | "pose", keys, { period, dense, soft, parts }) */
export function motion(name, comment, kind, keys, opt = {}) {
  if (!/^[a-z][a-z0-9_]*$/.test(name)) throw new Error("bad motion name " + name);
  const period = kind === "cycle" ? opt.period : 0;
  if (kind === "cycle" && !(period > keys[keys.length - 1][0])) throw new Error(name + ": a cycle needs a period after its last key");
  SOURCE.set(name, [comment, kind, keys, opt]);
  const baked = bake(keys, { dense: opt.dense || 0, period });
  const parts = [...new Set(baked.flatMap((k) => Object.keys(k[1])))].filter((p) => !(opt.soft || []).includes(p));
  MOTIONS.set(name, { comment, kind, parts, soft: opt.soft || [], params: {}, variants: { "": { keys: baked } }, ...(period ? { period } : {}), source: "js" });
}
/** The same motion to the other side, played right then left... helpers for symmetric cycles. */
export function swap(pose) {
  const o = {}, m = { rh: "lh", lh: "rh", rf: "lf", lf: "rf", right_arm: "left_arm", left_arm: "right_arm", right_leg: "left_leg", left_leg: "right_leg" };
  for (const k in pose) {
    const v = pose[k];
    if (Array.isArray(v)) { const c = v.slice(); c[0] = -c[0]; if (Array.isArray(c[3])) c[3] = [-c[3][0], c[3][1], c[3][2]]; if (Array.isArray(c[4])) c[4] = [-c[4][0], c[4][1], c[4][2]]; o[m[k]] = c; }
    else if (k === "spine" || k === "pelvis") o[k] = { ...v, twist: -v.twist, side: -v.side };
    else if (k === "neck") o[k] = { ...v, turn: -v.turn, tilt: -v.tilt };
    else if (k === "body") o[k] = { ...v, turn: -v.turn, roll: -v.roll };
    else o[m[k] || k] = v;
  }
  return o;
}
/** Right half + its mirror image = one full cycle. */
export const both = (keys, half) => [...keys, ...keys.map(([t, p, o]) => [t + half, swap(p), o])];
/** sport("skateboarding", { words, venue, gear }, { "ollie": "script", ... }) */
export function sport(id, info, moves) {
  const s = SPORTS.get(id) || { moves: {} };
  SPORTS.set(id, { ...s, ...info, moves: { ...s.moves, ...moves } });
}

// ------------------------------------------------------------------------------------------------- shorthand for authors
/** Feet on the floor: right x, right z, left x, left z (x outward), hips sunk by drop, toes out. */
export const F = (rx = 0.14, rz = 0, lx = 0.14, lz = 0, drop = 0.03, toeR = 10, toeL = toeR) => ({ rf: [rx, 0, rz, toeR], lf: [-lx, 0, lz, toeL], drop });
/** Both hands from one: mirrored across the body. */
export const H2 = (x, y, z, hint = "down") => ({ rh: [x, y, z, hint], lh: [-x, y, z, hint] });
/** Both hands on one handle: the right at a point, the left offset from it. */
export const GRIP = (x, y, z, dx = -0.08, dy = 0, dz = 0, hr = "out", hl = "out") => ({ rh: [x, y, z, hr], lh: [x + dx, y + dy, z + dz, hl] });
export const T = (lean = 3, twist = 0, side = 0, nod = 0, turn = 0, tilt = 0) => ({ spine: S(lean, twist, side), neck: N(nod, turn, tilt) });
/** act(name, comment, [t, poses...], ...) : an action from merged poses. The list's last item may be options. */
export function act(name, comment, ...keys) { motion(name, comment, "action", keys.map(([t, ...p]) => K(t, on(...p)))); }
export function hold(name, comment, ...poses) { motion(name, comment, "pose", [K(0.4, on(...poses))]); }
export function cyc(name, comment, period, ...keys) { motion(name, comment, "cycle", keys.map(([t, ...p]) => K(t, on(...p))), { period }); }
/** A left-right cycle from its right half. */
export function alt(name, comment, period, ...keys) { const k = keys.map(([t, ...p]) => K(t, on(...p))); motion(name, comment, "cycle", both(k, period / 2), { period }); }
/** Airborne: the whole body, lifted by h metres. */
export const AIR = (h, pitch = 0, turn = 0, roll = 0) => ({ body: B(pitch, turn, roll, h, 1) });
export const GND = (turn = 0, pitch = 0, roll = 0) => ({ body: B(pitch, turn, roll, 0, 0) });

// Moves on skates, skis, boards and other runners, and slides on the floor: the feet glide over the surface by design, so
// the compiler does not turn their sliding into steps (script.js liftSteps) and the slide check leaves them alone.
const GLIDE_YES = /skat|^ski_|_ski|snowboard|surf|curling|slide|telemark|luge|skeleton_start|sled_ride|toboggan|plow|snowplough|scooter|wakeboard|stroking|carving|double_pole|hockey_stop|board_|kneeboard|jet_ski|shot_put_glide|spread_eagle|ina_bauer|shoot_the_duck|kick_double_pole|mono_ski/;
const GLIDE_NO = /skater_hop|^(a|b)_skip|stop_and_stick|nordic_curl|sled_push|sled_drag|herringbone|bobsled_start|dog_sled_push|paraglide|hang_glide|baseball_pitch_slider|shuffleboard_push|biathlon/;
export const isGlide = (name) => GLIDE_YES.test(name) && !GLIDE_NO.test(name);

// Moves where both hands hold one rigid implement (a bat, club, stick, sword, bar or handle) for the whole move: the hands
// keep their distance apart along it (the compiler's keepGrip pass). Not here, on purpose, the moves where a hand really
// slides or lets go: ax_chop (the top hand slides down the handle), stickhandling (the top hand rolls the stick, the lower
// one slides), lacrosse shots (overhead_two_hand_strike: the top hand slides down the shaft), hurley_strike (the hands
// come together for the strike), axe_throw and caber_toss (let go), bunt (the top hand slides up the barrel), windsurf_uphaul (hand over hand on the rope),
// fishing_reel (one hand turns the reel), the cricket shots (their keys throw the bottom hand 20 cm off the bat at contact: held on, the arm goes through the body; they need re-authoring), and catches and passes of a ball (no implement between the hands).
const HELD_BOTH = new Set(("two_hand_backhand golf_bunker_shot hammer_throw " +
  "sweep_shot saucer_pass wrist_shot backhand_stick_pass softball_slap_hit vertical_two_hand_swing sword_diagonal_cut " +
  "field_hockey_drag_flick push_pass two_hand_ground_strike kendo_kote_strike kendo_suburi kendo_men_strike kendo_do_strike kendo_tsuki " +
  "chip_swing low_two_hand_swing forward_defense reverse_stick croquet_swing putt level_two_hand_swing sweeping sweep_pause_drill " +
  "wakeboard_start upright_row seated_cable_row pallof_press bunt hockey_slap_shot hockey_one_timer").split(" "));
export function isGrip(name) { return HELD_BOTH.has(name); }
