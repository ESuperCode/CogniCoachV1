// CogniCoach Motion Script - parser + compiler. A port of motion_script.py (see that file for the
// language description). Motions on one line play together, the next line plays after it.
import * as me from "./rig.js";
import { getCloseMatches } from "./difflib.js";
import { MOTIONS, MOTION_NAMES, NAME_ALIASES, NEUTRAL, buildKeys, hasMotion } from "./db.js";

export const FPS = 30;
const BLEND_SECONDS = 0.22;
const END_HOLD_SECONDS = 0.4;
const MAX_HOLD = 3.0;
const MAX_SECONDS = 12.0;

const ARM_PARAMS = ["raise", "dir", "twist", "elbow"];
const LEG_PARAMS = ["raise", "dir", "twist", "knee"];
const PART_PARAMS = {
  body: ["pitch", "turn", "roll", "root", "air"],
  pelvis: ["tilt", "twist", "side"],
  spine: ["lean", "twist", "side"],
  neck: ["nod", "turn", "tilt"],
  right_arm: ARM_PARAMS, left_arm: ARM_PARAMS,
  right_leg: LEG_PARAMS, left_leg: LEG_PARAMS,
};
const PARTS = Object.keys(PART_PARAMS);
const GROUPS = {
  arms: ["right_arm", "left_arm"], legs: ["right_leg", "left_leg"],
  upper: ["spine", "neck", "right_arm", "left_arm"],
  lower: ["pelvis", "right_leg", "left_leg"],
  all: PARTS,
};
const GENERIC_POSES = new Set(["stand", "stance", "ready_arms", "arms_hang", "fighting_stance", "wide_defensive_stance",
  "hands_on_hips", "arms_out", "guard"]);
const GENERIC_PARAMS = new Set(["side", "speed", "times", "hold", "delay", "start", "end"]);
const KIND_RANK = { action: 3, cycle: 2, pose: 1 };
const LIMB_SIGN = { right_arm: 1, left_arm: -1, right_leg: 1, left_leg: -1 };
const BEND = { right_arm: "elbow", left_arm: "elbow", right_leg: "knee", left_leg: "knee" };
const STAND_SOLE_Y = me.HIP_OFFSET[1] - me.THIGH - me.SHIN - me.SOLE_DROP;
const ARMS = new Set(["right_arm", "left_arm"]);

export class ScriptError extends Error {}

const copyPose = (pose) => {
  const out = {};
  for (const p in pose) out[p] = { ...pose[p] };
  return out;
};

// ---------------------------------------------------------------------------
// Part parameters -> joint rotations
// ---------------------------------------------------------------------------
function limbMatrix(v, sign) {
  if (v.q) return me.quatToMatrix(me.qnormalize(v.q));
  return me.limbLocalRotation(v.raise, v.dir, v.twist, sign);
}

function partRotations(pose) {
  const b = pose.body, pv = pose.pelvis, sp = pose.spine, nk = pose.neck;
  const rot = {
    body: me.eulerToMatrix(b.pitch, b.turn, -b.roll),
    hip: me.eulerToMatrix(pv.tilt, pv.twist, -pv.side),
    spine: me.eulerToMatrix(sp.lean, sp.twist, -sp.side),
    neck: me.eulerToMatrix(nk.nod, nk.turn, -nk.tilt),
  };
  const hipT = me.transpose(rot.hip);
  for (const [side, sign] of [["right", 1], ["left", -1]]) {
    const a = pose[side + "_arm"];
    rot[side + "shoulder"] = limbMatrix(a, sign);
    rot[side + "elbow"] = me.rx(-a.elbow);
    const lg = pose[side + "_leg"];
    rot[side + "hip"] = me.mul(hipT, limbMatrix(lg, sign));
    rot[side + "knee"] = me.rx(lg.knee);
  }
  return rot;
}

// Extra time for a line to take up its first pose when the hands have far to go and the feet stay put (a finished
// swing back to the ready position): the usual short blend would whip the arms there.
function easeSeconds(from, to, before) {
  const at = (p) => me.forwardKinematics(me.worldRotations(partRotations(p)));
  const a = at(from), b = at(to), c = at(before), gap = (p, q, k) => Math.hypot(p[k][0] - q[k][0], p[k][1] - q[k][1], p[k][2] - q[k][2]), far = (k) => gap(a, b, k);
  if (Math.max(gap(a, c, "right_foot"), gap(a, c, "left_foot")) > 1.5) return 0;      // still running or stepping: carry on
  if (from.body.air > 0 || to.body.air > 0 || Math.max(far("right_foot"), far("left_foot")) > 12) return 0;
  return Math.max(0, Math.min(0.45, 0.0128 * Math.max(far("right_hand"), far("left_hand")) - 0.35));
}

function supportLow(center, rot, half) {
  return center[1] - Math.sqrt((rot[3] * half[0]) ** 2 + (rot[4] * half[1]) ** 2 + (rot[5] * half[2]) ** 2);
}

function groundOffset(pos, world) {
  const r = me.LIMB_RADIUS;
  const lows = [pos.right_foot[1] - me.SOLE_DROP, pos.left_foot[1] - me.SOLE_DROP,
    pos.right_knee[1] - r, pos.left_knee[1] - r,
    pos.right_hand[1] - r, pos.left_hand[1] - r,
    pos.right_elbow[1] - r, pos.left_elbow[1] - r, pos.head[1] - 8.0];
  if (world) {
    lows[lows.length - 1] = supportLow(pos.head, world.neck, me.HEAD_HALF);
    lows.push(supportLow(pos.pelvis, world.hip, me.PELVIS_HALF));
    lows.push(supportLow(me.mulv(world.spine, [0, me.TORSO_HALF[1], 0]), world.spine, me.TORSO_HALF));
  }
  return -(Math.min(...lows) - STAND_SOLE_Y) * me.UNIT_TO_M;
}

// ---------------------------------------------------------------------------
// Splines
// ---------------------------------------------------------------------------
// wind: a cycle whose angle keeps turning (a spin) ends a whole turn away from where it began; the curve carries on
// through the seam instead of running back (Track.sample adds the turns already made).
function spline(ts, ys, period, qSeam, wind = 0) {
  if (period && ts.length > 1 && ts[ts.length - 1] >= period - 1e-4) {
    ts = ts.slice(0, -1);
    ys = ys.slice(0, -1);
    if (qSeam) qSeam = qSeam.slice(0, -1);
  }
  if (ts.length === 1) return { c: ys[0] };
  let x, y;
  if (period) {
    let first = ys[0], second = ys[1], last = ys[ys.length - 1];
    if (qSeam && me.qdot(qSeam[0], qSeam[qSeam.length - 1]) < 0) {
      first = -first; second = -second; last = -last;
    }
    x = [ts[ts.length - 1] - period, ...ts, period, period + ts[1]];
    y = [last - wind, ...ys, first + wind, second + wind];
  } else {
    x = ts; y = ys;
  }
  return { x, y, m: me.pchipSlopes(x, y), wind };
}
// Whole turns a cycle's keys go round (0 unless the last key is more than half a turn from the first).
function winding(ys) {
  const d = ys[ys.length - 1] - ys[0];
  return Math.abs(d) >= 180 ? 360 * Math.round(d / 360) || 360 * Math.sign(d) : 0;
}

const evalSpline = (sp, u) => ("c" in sp ? sp.c : me.hermite(sp.x, sp.y, sp.m, u));

const mirrorPart = (p) => p.replace(/right/g, "@").replace(/left/g, "right").replace(/@/g, "left");

function mirrorPose(pose) {
  const out = {};
  for (const p in pose) {
    const v = { ...pose[p] };
    if (p === "spine" || p === "pelvis") { v.twist = -v.twist; v.side = -v.side; }
    else if (p === "neck") { v.turn = -v.turn; v.tilt = -v.tilt; }
    else if (p === "body") { v.turn = -v.turn; v.roll = -v.roll; }
    else if (v.q) { const [w, x, y, z] = v.q; v.q = [w, x, -y, -z]; }
    out[mirrorPart(p)] = v;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Motion tracks (sampling a stored motion)
// ---------------------------------------------------------------------------
class Track {
  constructor(name, args) {
    const motion = MOTIONS[name];
    this.motion = motion;
    this.name = name;
    this.kind = motion.kind;
    this.hard = [...motion.parts];
    this.soft = [...(motion.soft || [])];
    this.speed = Number(args.speed ?? 1);
    this.times = Math.trunc(Number(args.times ?? 1));
    this.hold = Number(args.hold ?? 0);
    this.delay = Number(args.delay ?? 0);
    this.mirror = args.side === "left";
    this.start = Math.min(0.95, Math.max(0, Number(args.start ?? 0)));
    this.end = Math.max(this.start + 0.05, Math.min(1, Number(args.end ?? 1)));
    const own = {};
    for (const k in args) if (!GENERIC_PARAMS.has(k)) own[k] = args[k];
    const built = buildKeys(name, own);
    const keys = built.keys;
    this.loop = this.kind === "cycle";
    this.period = keys.length ? keys[keys.length - 1][0] : 0;
    if (this.loop) this.period = Number(built.period || motion.period || this.period);
    this._keys = keys;
    this._curveCache = null;
  }

  // Curves are built on first use, so validating a script (Worker side) stays cheap.
  get curves() {
    if (!this._curveCache) this._curveCache = this._curves(this._keys);
    return this._curveCache;
  }

  _curves(keys) {
    const parts = [...this.hard, ...this.soft];
    const state = {};
    const perPart = {};
    for (const p of parts) { state[p] = { ...NEUTRAL[p] }; perPart[p] = []; }
    keys = [...keys].sort((a, b) => a[0] - b[0]);
    keys.forEach(([t, kv, hold], idx) => {
      const mentioned = new Set();
      for (const p in kv) {
        for (const p2 of GROUPS[p] || [p]) {
          if (p2 in state) {
            Object.assign(state[p2], kv[p]);
            mentioned.add(p2);
          }
        }
      }
      for (const p of parts) {
        if (idx === 0 || mentioned.has(p) || hold) {
          const lst = perPart[p];
          if (lst.length && Math.abs(lst[lst.length - 1][0] - t) < 1e-4) lst[lst.length - 1] = [t, { ...state[p] }];
          else lst.push([t, { ...state[p] }]);
        }
      }
    });
    const curves = {};
    const period = this.loop ? this.period : null;
    for (const p of parts) {
      const ts = perPart[p].map((e) => e[0]);
      const col = (k) => perPart[p].map((e) => e[1][k]);
      if (p in LIMB_SIGN) {
        const qs = [];
        for (const [, v] of perPart[p]) {
          let q = me.matrixToQuat(me.limbLocalRotation(v.raise, v.dir, v.twist, LIMB_SIGN[p]));
          if (qs.length && me.qdot(q, qs[qs.length - 1]) < 0) q = [-q[0], -q[1], -q[2], -q[3]];
          qs.push(q);
        }
        curves[p] = {
          q: [0, 1, 2, 3].map((c) => spline(ts, qs.map((q) => q[c]), period, qs)),
          [BEND[p]]: spline(ts, col(BEND[p]), period),
        };
      } else {
        const c = {};
        for (const k of PART_PARAMS[p]) c[k] = spline(ts, col(k), period, null, period && p === "body" && k !== "root" && k !== "air" ? winding(col(k)) : 0);
        curves[p] = c;
      }
    }
    return curves;
  }

  get length() {
    if (this.kind === "pose") return this.delay + this.hold;
    const span = this.kind === "action" ? this.period * (this.end - this.start) : this.period;
    return this.delay + (this.times * span) / this.speed + this.hold;
  }

  sample(tLine) {
    let tau = (tLine - this.delay) * this.speed;
    let u, turns = 0;
    if (this.kind === "cycle") {
      u = this.period > 0 ? me.pmod(tau, this.period) : 0;
      turns = this.period > 0 ? Math.floor(tau / this.period + 1e-9) : 0;
    } else if (this.kind === "pose" && this.period > 0 && this.motion.loop_pose) {
      u = me.pmod(tau, this.period);
    } else {
      const span = this.period * (this.end - this.start);
      if (this.times > 1 && span > 0) {
        const total = span * this.times;
        tau = Math.min(Math.max(tau, 0), total);
        u = tau >= total ? span : me.pmod(tau, span);
      } else {
        u = Math.min(Math.max(tau, 0), span);
      }
      u += this.period * this.start;
    }
    let out = {};
    for (const p in this.curves) {
      const pv = this.curves[p];
      if (pv.q) {
        out[p] = { q: me.qnormalize(pv.q.map((sp) => evalSpline(sp, u))), [BEND[p]]: evalSpline(pv[BEND[p]], u) };
      } else {
        const o = {};
        for (const k in pv) o[k] = evalSpline(pv[k], u) + (turns && pv[k].wind ? pv[k].wind * turns : 0);
        out[p] = o;
      }
    }
    if (this.mirror) out = mirrorPose(out);
    return out;
  }

  owned() {
    let parts = [...this.hard.map((p) => [p, true]), ...this.soft.map((p) => [p, false])];
    if (this.mirror) parts = parts.map(([p, h]) => [mirrorPart(p), h]);
    return parts;
  }

  hardSet() {
    return new Set(this.owned().filter(([, h]) => h).map(([p]) => p));
  }
}

// ---------------------------------------------------------------------------
// Parser
// ---------------------------------------------------------------------------
const ITEM_RE = /^\s*([a-z_][a-z0-9_]*)\s*(?:\((.*?)\))?\s*((?:[a-z_]+\s*=\s*[^\s,()]+[\s,]*)*)$/;

function pyValue(text) {
  text = text.trim();
  if (text.includes(".")) {
    if (/^\s*[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?\s*$/.test(text)) return parseFloat(text);
  } else if (/^\s*[+-]?\d+\s*$/.test(text)) {
    return parseInt(text, 10);
  }
  return text.replace(/^['"]+|['"]+$/g, "").toLowerCase();
}

export function parse(script) {
  const lines = [], errors = [];
  let loop = false;
  let flat = "", depth = 0;
  for (const ch of script) {
    depth += ch === "(" ? 1 : 0;
    depth -= ch === ")" ? 1 : 0;
    flat += (ch === "/" || ch === ";") && depth <= 0 ? "\n" : ch;
  }
  const raws = flat.split(/\r\n|\r|\n/);
  raws.forEach((raw, i) => {
    const no = i + 1;
    let text = raw.split("#")[0].trim();
    if (!text) return;
    const named = text.match(/^([a-z_][a-z0-9_]*)\s*=\s*([a-z_][a-z0-9_]*(?:\s*\(.*\))?(?:\s*\+.*)?)$/s);
    if (named && !GENERIC_PARAMS.has(named[1])) text = named[2].trim();
    if (text.toLowerCase() === "loop") { loop = true; return; }
    if (/\s+loop$/.test(text.toLowerCase())) { loop = true; text = text.slice(0, -4).trim(); }
    let repeat = 1;
    const m = text.match(/\s+[x*]\s*(\d+)\s*$/);
    if (m) { repeat = parseInt(m[1], 10); text = text.slice(0, m.index); }
    let d = 0, cur = "";
    const parts = [];
    for (const ch of text) {
      d += ch === "(" ? 1 : 0;
      d -= ch === ")" ? 1 : 0;
      if (ch === "+" && d === 0) { parts.push(cur); cur = ""; } else cur += ch;
    }
    parts.push(cur);
    const items = [];
    for (const part of parts) {
      const stray = part.match(/^\s*([a-z_]+)\s*=\s*([^\s,()]+)\s*$/);
      if (stray && items.length && stray[1] !== "x") {
        items[items.length - 1][1][stray[1]] = pyValue(stray[2]);
        continue;
      }
      const mm = part.match(ITEM_RE);
      if (!mm) {
        errors.push(`line ${no}: cannot read '${part.trim()}' (use name or name(key=value, ...))`);
        continue;
      }
      const args = {};
      const argText = (mm[2] || "") + "," + (mm[3] || "").trim().replace(/\s+(?=[a-z_]+\s*=)/g, ",");
      for (const a of argText.split(",").map((x) => x.trim()).filter(Boolean)) {
        if (!a.includes("=")) {
          errors.push(`line ${no}: argument '${a}' must be key=value`);
          continue;
        }
        const eq = a.indexOf("=");
        args[a.slice(0, eq).trim().toLowerCase()] = pyValue(a.slice(eq + 1));
      }
      items.push([mm[1].toLowerCase(), args]);
    }
    // hands(left=fist, right=point, wrist=snap): what the wrists and fingers do while the line plays (see hands.js on the page).
    const hands = items.filter((it) => it[0] === "hands" || it[0] === "hand" || it[0] === "wrist" || it[0] === "wrists" || it[0] === "fingers").map((it) => it[1]);
    if (hands.length) {
      for (let k = items.length - 1; k >= 0; k--) if (hands.includes(items[k][1])) items.splice(k, 1);
      if (!items.length) items.push(["stand", { hold: Math.max(0.6, Math.min(MAX_HOLD, Number(hands[0].hold) || 0.7 * (Number(hands[0].times) || 1) + 0.6)) }], ["hands_up_ready", {}]);
    }
    if (items.length) lines.push({ items, repeat: Math.max(1, Math.min(10, repeat)), no, hands });
  });
  if (!lines.length) errors.push("the script has no motions");
  return { lines, loop, errors };
}

// ---------------------------------------------------------------------------
// Compiler
// ---------------------------------------------------------------------------
const isNum = (v) => typeof v === "number";

function checkArgs(name, args, where) {
  const errs = [];
  const spec = MOTIONS[name].params || {};
  for (const [k, v] of Object.entries(args)) {
    if (GENERIC_PARAMS.has(k)) {
      if (k === "side" && v !== "left" && v !== "right") errs.push(`${where}: side must be left or right`);
      else if (k !== "side" && !isNum(v)) errs.push(`${where}: ${k} must be a number`);
      continue;
    }
    if (!(k in spec)) {
      const known = Object.keys(spec).sort().join(", ") || "none";
      errs.push(`${where}: ${name} has no parameter '${k}' (its parameters: ${known})`);
      continue;
    }
    const s = spec[k];
    if (s.range) {
      if (!isNum(v) || !(s.range[0] <= v && v <= s.range[1])) errs.push(`${where}: ${k} must be a number from ${s.range[0]} to ${s.range[1]}`);
    } else if (!s.choices.includes(v)) {
      errs.push(`${where}: ${k} must be one of ${s.choices.join(", ")}`);
    }
  }
  return errs;
}

const isSubset = (a, b) => { for (const x of a) if (!b.has(x)) return false; return true; };
const isProperSubset = (a, b) => a.size < b.size && isSubset(a, b);
const intersect = (a, b) => new Set([...a].filter((x) => b.has(x)));
const union = (a, b) => new Set([...a, ...b]);

function lineLength(tracks) {
  const acts = tracks.filter((t) => t.kind === "action").map((t) => t.length);
  const cyc = tracks.filter((t) => t.kind === "cycle").map((t) => t.length);
  const poses = tracks.filter((t) => t.kind === "pose").map((t) => t.length);
  const L = acts.length ? Math.max(...acts) : cyc.length ? Math.max(...cyc) : Math.max(0.6, ...poses);
  return Math.max(L, poses.length ? Math.max(...poses) : 0);
}

const smooth = (u) => u * u * (3 - 2 * u);

/**
 * Compile a script. Lenient (default): problems are repaired on the spot - near-miss names are
 * corrected, unknown motions and bad parameters are dropped, two motions that drive the same body
 * part on one line play one after the other, over-long clips are trimmed (all listed in
 * report.warnings). strict=true turns them into errors. validateOnly=true stops before animating.
 */
const HEADING_TURNS = /^(turn|pivot_turn|drag_back_turn)$/;
export function compileScript(script, { dominantSide = "right", fps = FPS, strict = false, validateOnly = false, raw = false } = {}) {
  const parsed = parse(script);
  const { lines, loop } = parsed;
  let errors = parsed.errors;
  const warnings = [];
  if (!strict && errors.length) {
    for (const e of errors) if (e !== "the script has no motions") warnings.push(e + " - skipped");
    errors = errors.filter((e) => e === "the script has no motions");
  }
  const built = [];
  for (const line of lines) {
    const sublines = [[]];
    for (let [name, args] of line.items) {
      const where = `line ${line.no} '${name}'`;
      if (!hasMotion(name) && Object.prototype.hasOwnProperty.call(NAME_ALIASES, name)) {
        const am = NAME_ALIASES[name].match(ITEM_RE);
        const aliasArgs = {};
        for (const a of (am[2] || "").split(",").map((x) => x.trim()).filter(Boolean)) {
          const eq = a.indexOf("=");
          aliasArgs[a.slice(0, eq).trim()] = pyValue(a.slice(eq + 1));
        }
        warnings.push(`${where}: read as '${NAME_ALIASES[name]}'`);
        name = am[1];
        args = { ...aliasArgs, ...args };
      }
      if (!hasMotion(name)) {
        const guess = getCloseMatches(name, MOTION_NAMES, 1, 0.75);
        if (guess.length) {
          warnings.push(`${where}: unknown motion, used '${guess[0]}'`);
          name = guess[0];
        }
      }
      if (!hasMotion(name)) {
        const close = getCloseMatches(name, MOTION_NAMES, 5, 0.45);
        const msg = `${where}: unknown motion` + (close.length ? ` (similar: ${close.join(", ")})` : "");
        (strict ? errors : warnings).push(msg + (strict ? "" : " - skipped"));
        continue;
      }
      const errs = checkArgs(name, args, where);
      if (errs.length) {
        if (strict) { errors.push(...errs); continue; }
        warnings.push(...errs.map((e) => e + " - ignored"));
        const kept = {};
        for (const [k, v] of Object.entries(args)) if (!checkArgs(name, { [k]: v }, where).length) kept[k] = v;
        args = kept;
      }
      if (isNum(args.hold) && args.hold > MAX_HOLD) {
        warnings.push(`${where}: hold=${args.hold} shortened to ${MAX_HOLD.toFixed(0)} s`);
        args = { ...args, hold: MAX_HOLD };
      }
      const tr = new Track(name, args);
      const target = sublines[sublines.length - 1];
      const newHard = tr.hardSet();
      const clash = target.filter((o) => intersect(o.hardSet(), newHard).size > 0);
      const overlay = (o) => {
        const oldHard = o.hardSet();
        if (GENERIC_POSES.has(tr.name) || GENERIC_POSES.has(o.name)) return false;
        return (isProperSubset(newHard, oldHard) && (o.kind === "pose" || o.kind === "cycle")) ||
          (isProperSubset(oldHard, newHard) && (tr.kind === "pose" || tr.kind === "cycle"));
      };
      const trunkShare = (o) => isSubset(intersect(o.hardSet(), newHard), new Set(["spine", "neck"])) &&
        intersect(union(o.hardSet(), newHard), ARMS).size > 0;
      if (clash.length) {
        if (strict && !clash.every((o) => overlay(o) || trunkShare(o))) {
          for (const o of clash) {
            const parts = [...intersect(o.hardSet(), newHard)].sort();
            errors.push(`line ${line.no}: '${tr.name}' and '${o.name}' both drive ${parts.join(", ")}; ` +
              "put them on different lines or pick motions that use different body parts");
          }
          continue;
        }
        if (GENERIC_POSES.has(tr.name)) {
          warnings.push(`line ${line.no}: '${tr.name}' dropped - '${clash[0].name}' already drives those parts`);
          continue;
        }
        const poses = clash.filter((o) => GENERIC_POSES.has(o.name));
        if (poses.length === clash.length) {
          for (const o of poses) target.splice(target.indexOf(o), 1);
          warnings.push(`line ${line.no}: '${poses.map((o) => o.name).join(", ")}' dropped - '${tr.name}' drives those parts`);
          target.push(tr);
          continue;
        }
        if (clash.every(trunkShare)) {
          target.push(tr);
          continue;
        }
        if (clash.every(overlay)) {
          const lower = new Set(["body", "right_leg", "left_leg"]);
          if (tr.kind === "pose" && intersect(newHard, lower).size &&
            clash.every((o) => o.kind !== "pose" && isProperSubset(newHard, o.hardSet()))) {
            warnings.push(`line ${line.no}: '${tr.name}' dropped - '${clash[0].name}' already has its posture`);
            continue;
          }
          const posture = clash.filter((o) => o.kind === "pose" && intersect(o.hardSet(), lower).size &&
            tr.kind !== "pose" && isProperSubset(o.hardSet(), newHard));
          for (const o of posture) {
            target.splice(target.indexOf(o), 1);
            warnings.push(`line ${line.no}: '${o.name}' dropped - '${tr.name}' already has its posture`);
          }
          target.push(tr);
          continue;
        }
        warnings.push(`line ${line.no}: '${tr.name}' and '${clash[0].name}' drive the same body parts - ` +
          `'${tr.name}' plays right after it`);
        sublines.push([tr]);
      } else {
        target.push(tr);
      }
    }
    for (const tracks of sublines) {
      if (!tracks.length) continue;
      const owners = new Map();
      for (const tr of tracks) {
        for (const [part, hard] of tr.owned()) {
          if (!owners.has(part)) { owners.set(part, [tr, hard]); continue; }
          const [cur, curHard] = owners.get(part);
          if ((part === "spine" || part === "neck") && hard && curHard) {
            const trArm = tr.owned().some(([p, h]) => ARMS.has(p) && h);
            const curArm = cur.owned().some(([p, h]) => ARMS.has(p) && h);
            if (trArm !== curArm) {
              if (trArm) owners.set(part, [tr, hard]);
              continue;
            }
          }
          if (hard && !curHard) {
            owners.set(part, [tr, hard]);
          } else if (hard === curHard) {
            const th = tr.hardSet(), ch = cur.hardSet();
            const a = [KIND_RANK[tr.kind], -tr.owned().length], b = [KIND_RANK[cur.kind], -cur.owned().length];
            const rankBetter = a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]);
            if (isProperSubset(th, ch) || (!isProperSubset(ch, th) && rankBetter)) owners.set(part, [tr, hard]);
          }
        }
      }
      built.push({ tracks, repeat: line.repeat, no: line.no, owners, hands: line.hands });
    }
  }
  if (errors.length) throw new ScriptError(errors.join("\n"));
  if (!built.length) throw new ScriptError("the script has no usable motions");
  if (validateOnly) return { warnings };

  // Keep the clip short: trim repetitions (largest first) until it fits.
  const total = () => built.reduce((s, b) => s + lineLength(b.tracks) * b.repeat, 0);
  let trimmed = false;
  while (total() > MAX_SECONDS) {
    const cands = [];
    for (const b of built) for (const tr of b.tracks) if (tr.times > 1) cands.push(tr);
    const reps = [];
    built.forEach((b, i) => { if (b.repeat > 1) reps.push([b.repeat, i]); });
    let maxRep = null;
    for (const r of reps) if (!maxRep || r[0] > maxRep[0] || (r[0] === maxRep[0] && r[1] > maxRep[1])) maxRep = r;
    const maxTimes = cands.length ? Math.max(...cands.map((c) => c.times)) : -Infinity;
    if (reps.length && (!cands.length || maxRep[0] >= maxTimes)) {
      built[maxRep[1]].repeat -= 1;
    } else if (cands.length) {
      cands.find((c) => c.times === maxTimes).times -= 1;
    } else {
      break;
    }
    trimmed = true;
  }
  if (total() > MAX_SECONDS) {
    const holds = [];
    for (const b of built) for (const tr of b.tracks) if (tr.hold > 0) holds.push(tr);
    if (holds.length) {
      const excess = total() - MAX_SECONDS;
      const sumH = holds.reduce((s, tr) => s + tr.hold, 0);
      for (const tr of holds) tr.hold = Math.max(0.2, tr.hold - (excess * tr.hold) / sumH);
      trimmed = true;
    }
  }
  if (trimmed) warnings.push(`repetitions / holds trimmed so the clip stays under ${MAX_SECONDS.toFixed(0)} s`);

  // timeline
  let pose = copyPose(NEUTRAL);
  const samples = [];
  const lineInfo = [];
  let first = true;
  // Where the athlete faces: a turn (turn, pivot_turn, a drag-back) leaves the body facing its new way, and every line
  // after it is done facing that way (a shuttle runs back after the turn instead of snapping round to the start).
  let heading = 0;
  for (const { tracks, repeat, no, owners, hands } of built) {
    const L = lineLength(tracks);
    const bodyOwner = owners.get("body"), turns = !!(bodyOwner && HEADING_TURNS.test(bodyOwner[0].name));
    const face = (p) => { if (heading && owners.has("body")) p.body = { ...p.body, turn: p.body.turn + heading }; return p; };
    // a line on its feet (both legs owned, the body not) is upright: a tilt, height or air left from a lying,
    // bent-over or airborne line before it goes (warrior three, then eagle pose; a crab walk, then stand)
    const upright = !owners.has("body") && owners.has("right_leg") && owners.has("left_leg");
    let eased = 0;
    for (let r = 0; r < repeat; r++) {
      let startPose = copyPose(pose);
      let blendFrom = startPose;
      if (upright) {
        blendFrom = copyPose(pose);
        startPose.body = { ...startPose.body, pitch: NEUTRAL.body.pitch, roll: NEUTRAL.body.roll, root: NEUTRAL.body.root, air: NEUTRAL.body.air };
      }
      const opening = copyPose(startPose);
      for (const [part, [tr]] of owners) opening[part] = tr.sample(0)[part];
      face(opening);
      const ease = first ? 0 : easeSeconds(blendFrom, opening, samples[Math.max(0, samples.length - 4)][0]), wait = me.pyRound(ease * fps);
      eased += wait / fps;
      // a line shorter than its blend (a held pose with no time given) lasts until the blend is done: cut short, the
      // pose would snap the rest of the way in one frame
      const n = Math.max(Math.max(1, me.pyRound(L * fps)) + wait, first ? 0 : Math.ceil((BLEND_SECONDS + ease) * fps) + 1);
      for (let i = 0; i < n; i++) {
        const t = Math.max(0, i - wait) / fps;
        const cur = copyPose(startPose);
        const sampled = new Map(tracks.map((tr) => [tr, tr.sample(t)]));
        for (const [part, [tr]] of owners) cur[part] = sampled.get(tr)[part];
        face(cur);
        const w = first ? 1 : smooth(Math.min(1, i / fps / (BLEND_SECONDS + ease)));
        const legs = owners.get("right_leg") || owners.get("left_leg");
        const ra = owners.get("right_arm"), la = owners.get("left_arm"), held = ra && la && ra[0] === la[0] && ra[0].motion.grip;
        samples.push([cur, { w, start: blendFrom, glide: !!(legs && legs[0].motion.glide), grip: held ? (ra[0].mirror ? "left" : "right") : null }]);
      }
      const last = copyPose(startPose);
      const endSamples = new Map();
      for (const [part, [tr]] of owners) {
        if (!endSamples.has(tr)) endSamples.set(tr, tr.sample(L - 1e-6));
        last[part] = endSamples.get(tr)[part];
      }
      face(last);
      if (turns) heading = wrap180(last.body.turn);
      pose = last;
      first = false;
    }
    const parts = {};
    for (const [p, [tr]] of owners) parts[p] = tr.name;
    lineInfo.push({ line: no, seconds: me.pyRound(L * repeat + eased, 2), parts, ...(hands && hands.length ? { hands } : {}) });
  }
  if (!loop) {
    const held = samples.length ? samples[samples.length - 1][1].grip : null;
    for (let i = 0; i < Math.trunc(END_HOLD_SECONDS * fps); i++) samples.push([copyPose(pose), { w: 1, start: pose, grip: held, endHold: true }]);
  }

  let frames = buildFrames(samples, loop, fps, raw);
  if (dominantSide === "left") frames = frames.map(mirrorFrame);
  const report = check(frames);
  const ground = !samples.some(([s]) => Math.abs(s.body.pitch) > 45 || Math.abs(s.body.roll) > 45 ||
    (s.body.air > 0.9 && Math.abs(s.body.pitch) > 30));
  report.warnings = warnings;
  return { frames, fps, loop, lines: lineInfo, report, ground, duration_seconds: me.pyRound(frames.length / fps, 2) };
}

// ---------------------------------------------------------------------------
// Frames
// ---------------------------------------------------------------------------
const ARM_WAYPOINTS = [
  { raise: 60, dir: 95, twist: 0, elbow: 30 },
  { raise: 110, dir: 60, twist: 0, elbow: 30 },
  { raise: 45, dir: 30, twist: 0, elbow: 60 },
  { raise: 80, dir: 90, twist: 0, elbow: 10 },
  { raise: 90, dir: 20, twist: 0, elbow: 20 },
  { raise: 40, dir: 95, twist: 0, elbow: 15 },
  { raise: 140, dir: 80, twist: 0, elbow: 20 },
];

const slerpM = (a, b, u) => me.quatToMatrix(me.slerp(me.matrixToQuat(a), me.matrixToQuat(b), u));

function slerpDir(qa, qb, u) {
  const d = Math.max(-1, Math.min(1, me.qdot(qa, qb)));
  if (Math.abs(d) > 0.9995) {
    return me.qnormalize([qa[0] + (qb[0] - qa[0]) * u, qa[1] + (qb[1] - qa[1]) * u,
      qa[2] + (qb[2] - qa[2]) * u, qa[3] + (qb[3] - qa[3]) * u]);
  }
  const th = Math.acos(d);
  const a = Math.sin((1 - u) * th) / Math.sin(th), b = Math.sin(u * th) / Math.sin(th);
  return [a * qa[0] + b * qb[0], a * qa[1] + b * qb[1], a * qa[2] + b * qb[2], a * qa[3] + b * qb[3]];
}

// One leg of a blend, frame after frame (prev: what the last frame chose).
// mode 0: of the two ways round, the one whose result follows on from the last frame (it can lock onto the long way).
// mode 1: the target keeps the sign it had the frame before, and a new leg (seg changes) starts the short way.
// Neither is right everywhere: the arm route below tries both for each arm and keeps the one that stays out of the body
// (mode 0 alone took surf_snap into defensive_wall the long way and jumped to the short way in the last frame, an arm
// 6 cm into the body; mode 1 alone sent other arms through the trunk the short way).
function slerpSteady(a, b, u, prev, seg = 0, mode = 0) {
  const qa = me.matrixToQuat(a);
  let qb = me.matrixToQuat(b);
  if (mode === 1) {
    const ref = prev && prev.seg === seg ? prev.qb : qa;
    if (me.qdot(ref, qb) < 0) qb = qb.map((v) => -v);
    return { q: slerpDir(qa, qb, u), qb, seg };
  }
  if (me.qdot(qa, qb) < 0) qb = qb.map((v) => -v);
  let q = slerpDir(qa, qb, u);
  if (prev) {
    const q2 = slerpDir(qa, qb.map((v) => -v), u);
    if (Math.abs(me.qdot(q2, prev.q)) > Math.abs(me.qdot(q, prev.q)) + 1e-6) q = q2;
  }
  return { q, qb, seg };
}

// along: the [w, rotations] the blend really passes; the pose it heads for moves on while the blend runs.
function armRoutePenetration(r0, along, side, wp, mode = 0) {
  let worst = 0;
  const sh = side + "shoulder", el = side + "elbow";
  const last = new Map();
  for (const [u, r1] of along) {
    const rot = {};
    for (const j in r1) {
      const via = wp && (j === sh || j === el);
      const m = j === sh || j === el ? mode : 0;
      const st = !via ? slerpSteady(r0[j], r1[j], u, last.get(j), 0, m) : u < 0.5 ? slerpSteady(r0[j], wp[j], u / 0.5, last.get(j), 1, m) : slerpSteady(wp[j], r1[j], (u - 0.5) / 0.5, last.get(j), 2, m);
      last.set(j, st); rot[j] = me.quatToMatrix(st.q);
    }
    const world = me.worldRotations(rot);
    worst = Math.max(worst, bodyPenetration(world, me.forwardKinematics(world), side));
  }
  return worst;
}

const wrap180 = (d) => d - 360 * Math.round(d / 360);

// ---------------------------------------------------------------------------
// Steps: a foot does not skate along the floor
// ---------------------------------------------------------------------------
// While both feet are on the floor they cannot change their distance apart: Unity locks a planted foot, so one of them
// would skate. Where they do (a lunge, a stance change, a shuffle, the blend into a wider stance) the foot that moves
// more (the right one when they move alike) is lifted on a low arc for that part, the way a step is taken, and the
// other one carries the weight. Gliding moves (skates, skis, boards: motion.glide) are left alone.
const STEP = { toe: 0.005 / me.UNIT_TO_M, knee: 0.12 / me.UNIT_TO_M, plant: 0.025 / me.UNIT_TO_M, skim: 0.06 / me.UNIT_TO_M, speed: 0.002 / me.UNIT_TO_M, least: 0.04 / me.UNIT_TO_M, rise: 0.35, lo: 0.03 / me.UNIT_TO_M, hi: 0.1 / me.UNIT_TO_M };
const ANKLE_STAND = me.HIP_OFFSET[1] - me.THIGH - me.SHIN;
function legPositions(rot, scal) {
  const world = me.worldRotations({ ...rot, body: me.eulerToMatrix(scal.pitch, scal.turn, -scal.roll) }), pos = me.forwardKinematics(world);
  return { world, pos, ground: groundOffset(pos, world) / me.UNIT_TO_M + scal.root / me.UNIT_TO_M };
}
// Lift the ankle of one leg by h (rig units), keeping the hip, the knee's plane and the foot's place on the floor.
function liftLeg(rot, scal, side, h) {
  const { world, pos } = legPositions(rot, scal), H = pos[side + "_hip"], A = pos[side + "_foot"];
  const to = [A[0], A[1] + h, A[2]], T = me.THIGH, S = me.SHIN;
  const d1 = Math.min(T + S - 0.05, me.norm3(me.sub(to, H)));
  const bend = 180 - Math.acos(Math.max(-1, Math.min(1, (T * T + S * S - d1 * d1) / (2 * T * S)))) * 180 / Math.PI;
  // swing the hip-to-ankle line onto the new target (shortest rotation), then turn the thigh about its hinge until the
  // bent leg reaches it
  const u0 = unit3(me.sub(A, H)), u1 = unit3(me.sub(to, H)), swing = rotBetween(u0, u1);
  // the bent leg in the thigh's own frame (knee hinge = local x), turned about that hinge onto the target direction
  const base = me.mul(swing, world[side + "hip"]), b = bend * Math.PI / 180, v = [0, -T - S * Math.cos(b), -S * Math.sin(b)];
  const w = me.tmulv(base, me.sub(to, H)), k = (Math.atan2(w[2], w[1]) - Math.atan2(v[2], v[1])) * 180 / Math.PI;
  const best = [0, me.mul(base, me.rx(k))];
  const out = { ...rot };
  out[side + "hip"] = me.mul(me.transpose(world.hip), best[1]);
  out[side + "knee"] = me.rx(bend);
  return out;
}
const unit3 = (v) => { const n = me.norm3(v) || 1; return [v[0] / n, v[1] / n, v[2] / n]; };
function rotBetween(a, b) {
  const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], s = me.norm3(c), co = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  if (s < 1e-9) return me.I3();
  const k = [c[0] / s, c[1] / s, c[2] / s], t = 1 - co, [x, y, z] = k;
  return [t * x * x + co, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + co, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + co];
}
export function liftSteps(recs) {
  const n = recs.length, info = recs.map(({ rot, scal }) => {
    const { pos, ground } = legPositions(rot, scal), up = (j) => pos[j][1] + ground - ANKLE_STAND;
    const ok = !(scal.air > 0.5) && Math.abs(scal.pitch) < 35 && Math.abs(scal.roll) < 35 && up("right_knee") > STEP.knee && up("left_knee") > STEP.knee;
    const hr = up("right_foot"), hl = up("left_foot");
    return { r: pos.right_foot, l: pos.left_foot, h: { r: hr, l: hl }, down: ok && Math.min(hr, hl) < STEP.plant && Math.max(hr, hl) < STEP.skim };
  });
  const gap = (i) => [info[i].r[0] - info[i].l[0], info[i].r[2] - info[i].l[2]], lifts = { r: new Array(n).fill(0), l: new Array(n).fill(0) };
  const moving = (i) => i > 0 && info[i].down && info[i - 1].down && !recs[i].glide && Math.hypot(...gap(i).map((g, k) => g - gap(i - 1)[k])) > STEP.speed;
  for (let i = 1; i < n; i++) {
    if (!moving(i)) continue;
    // one step runs while the gap keeps changing the same way (a foot that goes out and comes back is two steps)
    const vel = (j) => gap(j).map((g, k) => g - gap(j - 1)[k]), d0 = vel(i), same = (j) => { const v = vel(j); return v[0] * d0[0] + v[1] * d0[1] > 0; };
    let e = i; while (e + 1 < n && same(e + 1) && (moving(e + 1) || (e + 2 < n && moving(e + 2)) || (e + 3 < n && moving(e + 3)))) e++;
    const s0 = i - 1, len = Math.hypot(...gap(e).map((g, k) => g - gap(s0)[k]));
    if (len >= STEP.least) {
      const mv = (k) => Math.hypot(info[e][k][0] - info[s0][k][0], info[e][k][2] - info[s0][k][2]);
      // the foot that is already off the floor more (a heel rising, a toe-off) is the one stepping; else the one that moves
      let hr = 0, hl = 0; for (let j = s0; j <= e; j++) { hr += info[j].h.r; hl += info[j].h.l; }
      const off = (hr - hl) / (e - s0 + 1), side = off > STEP.toe ? "right" : off < -STEP.toe ? "left" : mv("l") > mv("r") * 1.2 ? "left" : "right", key = side[0];
      // progress along the foot's own path, so the arc peaks halfway along the step
      const path = [0]; for (let j = s0 + 1; j <= e; j++) path.push(path[path.length - 1] + Math.hypot(info[j][key][0] - info[j - 1][key][0], info[j][key][2] - info[j - 1][key][2]));
      const total = path[path.length - 1] || 1, peak = Math.max(STEP.lo, Math.min(STEP.hi, STEP.rise * len));
      for (let j = s0 + 1; j < e; j++) { const u = path[j - s0] / total; lifts[key][j] = Math.max(lifts[key][j], peak * Math.sin(Math.PI * u) - Math.max(0, info[j].h[key])); }
    }
    i = e;
  }
  // smoothed, so that a lift never starts or stops from one frame to the next (a foot that leaves the floor on its own
  // before the arc is over keeps the rest of its lift and loses it gradually)
  for (const [key, side] of [["r", "right"], ["l", "left"]]) {
    const l = lifts[key]; if (!l.some((x) => x > 0)) continue;
    let a = l.map((_, j) => { let m = 0; for (let d = -3; d <= 3; d++) m = Math.max(m, l[j + d] || 0); return m; });
    for (let pass = 0; pass < 2; pass++) { const c = a; a = c.map((_, j) => { let t = 0; for (let d = -2; d <= 2; d++) t += (c[j + d] || 0) * (3 - Math.abs(d)); return t / 9; }); }
    for (let j = 0; j < n; j++) if (a[j] > 0.2) recs[j].rot = liftLeg(recs[j].rot, recs[j].scal, side, a[j]);
  }
}

// ---------------------------------------------------------------------------
// Grips: two hands on one implement keep their distance apart
// ---------------------------------------------------------------------------
// A bat, club, stick or sword is rigid: the hands on it cannot drift apart or together, but authored keys blended one
// joint at a time do (a cricket drive let them wander 17 cm). In the moves that hold one implement in both hands
// (motion.grip, kit.mjs isGrip) the lead hand (the right, the left when mirrored) keeps its path and the other hand is
// put back on the line through both at the span's own typical distance, the arm reaching it by turning at the shoulder
// and bending the elbow. A span begins and ends over a few frames so that nothing jumps.
const GRIP_NEAR = 0.35 / me.UNIT_TO_M, GRIP_EASE = 6;
function reachArm(rot, scal, side, to) {
  const world = me.worldRotations({ ...rot, body: me.eulerToMatrix(scal.pitch, scal.turn, -scal.roll) }), pos = me.forwardKinematics(world);
  const S = pos[side + "_shoulder"], A = pos[side + "_hand"], U = me.UPPER_ARM, F = me.FOREARM;
  const d1 = Math.max(Math.abs(U - F) + 0.5, Math.min(U + F - 0.05, me.norm3(me.sub(to, S))));
  const bend = 180 - Math.acos(Math.max(-1, Math.min(1, (U * U + F * F - d1 * d1) / (2 * U * F)))) * 180 / Math.PI;
  const swing = rotBetween(unit3(me.sub(A, S)), unit3(me.sub(to, S))), base = me.mul(swing, world[side + "shoulder"]), b = bend * Math.PI / 180;
  const v = [0, -U - F * Math.cos(b), F * Math.sin(b)], w = me.tmulv(base, me.sub(to, S)), k = (Math.atan2(w[2], w[1]) - Math.atan2(v[2], v[1])) * 180 / Math.PI;
  const out = { ...rot };
  out[side + "shoulder"] = me.mul(me.transpose(world.spine), me.mul(base, me.rx(k)));
  out[side + "elbow"] = me.rx(-bend);
  return out;
}
// a reach that would swing the elbow round much further than the hand moves (an arm nearly straight, where the elbow's
// plane is ill-defined) is not taken
function steady(rec, rot, side, moved) {
  const pose = (r) => me.forwardKinematics(me.worldRotations({ ...r, body: me.eulerToMatrix(rec.scal.pitch, rec.scal.turn, -rec.scal.roll) }));
  const a = pose(rec.rot)[side + "_elbow"], b = pose(rot)[side + "_elbow"];
  return me.norm3(me.sub(a, b)) > moved + 1.5 ? rec.rot : rot;
}
const GRIP_PEN = 0.03; // m: as deep as the compile report lets an arm into the body before it calls it an issue
function armPen(rot) {
  const w = me.worldRotations({ ...rot, body: me.I3() }), p = me.forwardKinematics(w);
  return Math.max(bodyPenetration(w, p, "right"), bodyPenetration(w, p, "left"));
}
function handsOf(rec) {
  const world = me.worldRotations({ ...rec.rot, body: me.eulerToMatrix(rec.scal.pitch, rec.scal.turn, -rec.scal.roll) }), pos = me.forwardKinematics(world);
  return { right: pos.right_hand, left: pos.left_hand };
}
export function keepGrip(recs) {
  const n = recs.length;
  for (let i = 0; i < n; i++) {
    if (!recs[i].grip) continue;
    let e = i; while (e + 1 < n && recs[e + 1].grip === recs[i].grip) e++;
    const lead = recs[i].grip, trail = lead === "right" ? "left" : "right", hs = [];
    for (let j = i; j <= e; j++) hs.push(handsOf(recs[j]));
    const ds = hs.map((h) => me.norm3(me.sub(h[trail], h[lead]))), moving = ds.filter((d, k) => !recs[i + k].endHold),
      // the grip width comes from the move itself, not the still end hold, so a move holds the same width alone or in a drill
      near = (moving.length >= 3 ? moving : ds).filter((d) => d < GRIP_NEAR).sort((a, b) => a - b);
    if (near.length >= 3) {
      const D = near[Math.floor(near.length / 2)];
      // where the hands meet the line through them is lost: the last good one stands (else the next one ahead)
      const dirs = hs.map((h, k) => ds[k] > 0.5 ? unit3(me.sub(h[trail], h[lead])) : null);
      for (let k = 1; k < dirs.length; k++) if (!dirs[k]) dirs[k] = dirs[k - 1];
      for (let k = dirs.length - 2; k >= 0; k--) if (!dirs[k]) dirs[k] = dirs[k + 1];
      // the move each frame needs, faded out as the hands come apart to let go and smoothed over time, so that the
      // correction never starts or stops from one frame to the next
      // hands that come apart for a moment between two holds (a few frames) were never meant to let go
      const on = ds.map((d) => d < GRIP_NEAR);
      for (let k = 0; k < on.length; k++) { if (on[k]) continue; let q = k; while (q < on.length && !on[q]) q++; if (k > 0 && q < on.length && q - k <= 8) for (let r = k; r < q; r++) on[r] = true; k = q; }
      let wt = ds.map((d, k) => !on[k] || !dirs[k] ? 0 : d >= GRIP_NEAR ? 1 : Math.min(1, (GRIP_NEAR - d) / (0.4 * (GRIP_NEAR - D) || 1)));
      for (let pass = 0; pass < 2; pass++) { const w0 = wt; wt = w0.map((x, k) => { let t = 0, ws = 0; for (let q = -2; q <= 2; q++) { if (w0[k + q] === undefined) continue; t += w0[k + q] * (3 - Math.abs(q)); ws += 3 - Math.abs(q); } return Math.min(x, t / ws) || t / ws; }); }
      const cs = hs.map((h, k) => !dirs[k] ? [0, 0, 0] : me.scale(me.sub(me.add(h[lead], me.scale(dirs[k], D)), h[trail]), wt[k]));
      const reach = (j, f) => {
        const c = cs[j - i]; if (me.norm3(c) < 0.2 || f <= 0) return recs[j].rot;
        const ease = f * Math.min(1, i === 0 ? 1 : (j - i + 1) / GRIP_EASE, e === n - 1 ? 1 : (e - j + 1) / GRIP_EASE), h = hs[j - i];
        const to = me.add(h[trail], me.scale(c, ease)), r = { ...recs[j] };
        r.rot = steady(r, reachArm(r.rot, r.scal, trail, to), trail, me.norm3(c) * ease);
        // an arm already straight cannot reach further: the lead hand comes the rest of the way along the same line
        const h2 = handsOf(r), miss = me.sub(to, h2[trail]);
        if (me.norm3(miss) > 0.3) r.rot = steady(r, reachArm(r.rot, r.scal, lead, me.sub(h2[lead], miss)), lead, me.norm3(miss));
        return r.rot;
      };
      // the hands never close up through the body (a stick swung across the hips, a handle pulled to the belly): each
      // frame takes as much of the correction as keeps the arms out of the body, and that share changes smoothly
      const okPen = (j) => Math.max(GRIP_PEN, armPen(recs[j].rot) + 0.005);
      const share = [];
      for (let j = i; j <= e; j++) { const ok = okPen(j); let f = 1; while (f > 0 && armPen(reach(j, f)) > ok) f -= 0.25; share.push(Math.max(0, f)); }
      let sm = share.map((_, k) => Math.min(...share.slice(Math.max(0, k - 3), k + 4)));
      for (let pass = 0; pass < 2; pass++) { const s0 = sm; sm = s0.map((_, k) => { let t = 0, ws = 0; for (let q = -2; q <= 2; q++) { if (s0[k + q] === undefined) continue; t += s0[k + q] * (3 - Math.abs(q)); ws += 3 - Math.abs(q); } return t / ws; }); }
      const out = [];
      for (let j = i; j <= e; j++) { const ok = okPen(j); let f = sm[j - i], r = reach(j, f); while (f > 0 && armPen(r) > ok) { f = Math.max(0, f - 0.1); r = reach(j, f); } out.push(r); }
      for (let j = i; j <= e; j++) recs[j].rot = out[j - i];
    }
    i = e;
  }
}

const AIR_CLEAR = 0.04;
// raw: without the step and flight passes (only for the tests that show the checks catch what those passes remove)
function buildFrames(samples, loop, fps, raw = false) {
  const frames = [];
  const prevE = {};
  const routes = new Map();
  let prevBlend = new Map();
  let prevBlendKey = null, lastTurn = null;
  const airs = [];
  const recs = [];
  for (const [pose, blend] of samples) {
    let rot = partRotations(pose);
    const w = blend.w;
    let scal = pose.body;
    if (w < 1) {
      const r0 = partRotations(blend.start);
      const key = blend.start;
      if (!routes.has(key)) {
        const r = {}, all = samples.filter((q) => q[1].start === key && q[1].w > 0 && q[1].w < 1), along = all.map((q) => [q[1].w, partRotations(q[0])]);
        for (const [side, sign] of [["right", 1], ["left", -1]]) {
          const plain = armRoutePenetration(r0, along, side);
          if (plain <= 0.03) continue;
          let best = [armRoutePenetration(r0, along, side, undefined, 1), { mode: 1 }];
          for (const wpa of ARM_WAYPOINTS) {
            const wp = { ...rot };
            wp[side + "shoulder"] = me.limbLocalRotation(wpa.raise, wpa.dir, wpa.twist, sign);
            wp[side + "elbow"] = me.rx(-wpa.elbow);
            for (const mode of [0, 1]) { const d = armRoutePenetration(r0, along, side, wp, mode); if (d < best[0]) best = [d, { wp, mode }]; }
          }
          if (best[0] <= 0.03 || best[0] < plain - 0.02) r[side] = best[1];
        }
        routes.set(key, r);
      }
      if (prevBlendKey !== key) {
        prevBlend = new Map();
        prevBlendKey = key;
      }
      const blended = {};
      for (const j in rot) {
        let src = r0[j], dst = rot[j], u = w;
        const side = j === "rightshoulder" || j === "rightelbow" ? "right" : j === "leftshoulder" || j === "leftelbow" ? "left" : null;
        const route = side ? routes.get(key)[side] : undefined, wp = route && route.wp, mode = route ? route.mode : 0;
        if (wp) {
          if (w < 0.5) { src = r0[j]; dst = wp[j]; u = w / 0.5; } else { src = wp[j]; dst = rot[j]; u = (w - 0.5) / 0.5; }
        }
        const st = slerpSteady(src, dst, u, prevBlend.get(j), wp ? (w < 0.5 ? 1 : 2) : 0, mode);
        prevBlend.set(j, st);
        blended[j] = me.quatToMatrix(st.q);
      }
      rot = blended;
      const s0 = blend.start.body;
      scal = {};
      // the turn blends the short way round (a spin may have ended whole turns away from the next line's start)
      for (const k in pose.body) scal[k] = s0[k] + (k === "turn" || k === "pitch" || k === "roll" ? wrap180(pose.body[k] - s0[k]) : pose.body[k] - s0[k]) * w;
    }
    recs.push({ rot, scal, glide: blend.glide, grip: w >= 1 ? blend.grip : null, endHold: !!blend.endHold });
  }
  if (!raw) liftSteps(recs);
  if (!raw) keepGrip(recs);
  for (const { rot, scal } of recs) {
    const world = me.worldRotations(rot);
    const pos = me.forwardKinematics(world);
    const f = {};
    for (const j of me.JOINT_NAMES) {
      const e = me.closestEuler(rot[j], prevE[j]);
      prevE[j] = e;
      f[j + "x"] = me.pyRound(e[0], 2);
      f[j + "y"] = me.pyRound(e[1], 2);
      f[j + "z"] = me.pyRound(e[2], 2);
    }
    // the facing never jumps by whole turns from one frame to the next (Unity may interpolate the number itself)
    const ang = [scal.pitch, scal.turn, -scal.roll];
    lastTurn = lastTurn === null ? ang : lastTurn.map((a, i) => a + wrap180(ang[i] - a));
    f.positionx = me.pyRound(lastTurn[0], 2);
    f.positiony = me.pyRound(lastTurn[1], 2);
    f.positionz = me.pyRound(lastTurn[2], 2);
    const air = Math.max(0, Math.min(1, scal.air));
    // in the air the feet are off the floor: a flight authored with its height at the floor's (a take-off, the feet
    // moving apart in a jumping jack) would leave planted-looking feet skating, so the feet clear the floor by up to
    // AIR_CLEAR as the body leaves it (only the feet: a roll or a dive is carried by its own height)
    const g = groundOffset(pos, world);
    const gFeet = -(Math.min(pos.right_foot[1], pos.left_foot[1]) - me.SOLE_DROP - STAND_SOLE_Y) * me.UNIT_TO_M;
    const upright = Math.max(0, Math.min(1, (40 - Math.max(Math.abs(scal.pitch), Math.abs(scal.roll))) / 20));
    const standing = Math.max(0, Math.min(1, ((pos.pelvis[1] - Math.min(pos.right_foot[1], pos.left_foot[1])) * me.UNIT_TO_M - 0.5) / 0.2));
    const base = (1 - air) * g + scal.root, clear = air * upright * standing * AIR_CLEAR, need = gFeet + clear - base;
    f.rooty = me.pyRound(base + Math.max(0, Math.min(need, clear)), 3);
    airs.push(air);
    frames.push(f);
  }
  if (!raw) joinFlights(frames, airs);
  return frames;
}

// A flight's height is authored on its own, the ground under the body before and after it is measured: where the two
// disagree the body would jump up or down in one frame at take-off or touch-down (or where a support changes, a hand
// taking the weight from a foot). Such a step is spread over the frames on the flying side of it (up to 8 frames, a
// quarter of a second), so the body arrives where the ground phase starts instead of teleporting there.
const STEP_M = 0.06;
export function joinFlights(frames, airs) {
  const n = frames.length, y0 = frames.map((f) => f.rooty), y = y0.slice();
  for (let i = 2; i < n; i++) {
    const v = y0[i - 1] - y0[i - 2], e = y0[i] - y0[i - 1] - Math.max(-0.12, Math.min(0.12, v));
    if (Math.abs(e) < STEP_M || Math.abs(airs[i] - airs[i - 1]) < 0.2) continue;
    const landing = airs[i - 1] > airs[i] || (airs[i - 1] > 0 && airs[i] === 0), K = 8;
    if (landing) {
      // the frames before i come down to meet the ground: add e, fully at i-1, fading out K frames earlier
      let k = 0; while (k < K && i - 1 - k >= 0 && (k === 0 || airs[i - 1 - k] > 0 || k < 3)) k++;
      for (let j = 1; j <= k; j++) { const u = (k - j + 1) / k, w = u * u * (3 - 2 * u); y[i - j] += e * w; }
    } else {
      let k = 0; while (k < K && i + k < n && (k === 0 || airs[i + k] > 0 || k < 3)) k++;
      for (let j = 0; j < k; j++) { const u = (k - j) / k, w = u * u * (3 - 2 * u); y[i + j] -= e * w; }
    }
  }
  for (let i = 0; i < n; i++) frames[i].rooty = me.pyRound(y[i], 3);
}

function mirrorFrame(f) {
  const out = {};
  for (const k in f) {
    const k2 = mirrorPart(k);
    let v = f[k];
    if ("yz".includes(k2[k2.length - 1]) && k2 !== "rooty") v = -v;
    out[k2] = v + 0;
  }
  out.positiony = -(f.positiony || 0) + 0;
  out.positionz = -(f.positionz || 0) + 0;
  return out;
}

// Rounded body volumes matching the rendered rig (rig units): elliptic chest and hips, ellipsoid head.
export function bodyPenetration(world, pos, side) {
  // Scalar math, no allocations: this runs for every frame (check) and every blend candidate.
  const r = me.LIMB_RADIUS * 0.8;
  const sh = pos[side + "_shoulder"], el = pos[side + "_elbow"], ha = pos[side + "_hand"];
  const S = world.spine, H = world.hip, N = world.neck;
  const thx = me.TORSO_HALF[0] + r, thz = me.TORSO_HALF[2] + r, tlo = -r, thi = 2 * me.TORSO_HALF[1] + r, tmin = Math.min(thx, thz);
  const phx = me.PELVIS_HALF[0] + r, phz = me.PELVIS_HALF[2] + r, plo = -me.PELVIS_HALF[1] - r, phi = me.PELVIS_HALF[1] + r, pmin = Math.min(phx, phz);
  const hx0 = me.HEAD_HALF[0] + r, hy0 = me.HEAD_HALF[1] + r, hz0 = me.HEAD_HALF[2] + r;
  const hy = me.HEAD_HALF[1];
  const cx = pos.neck[0] + N[1] * hy, cy = pos.neck[1] + N[4] * hy, cz = pos.neck[2] + N[7] * hy;
  let best = 0;
  for (let s = 0; s < 2; s++) {
    let ax, ay, az, bx, by, bz;
    if (s === 0) {
      ax = sh[0] + (el[0] - sh[0]) * 0.35; ay = sh[1] + (el[1] - sh[1]) * 0.35; az = sh[2] + (el[2] - sh[2]) * 0.35;
      bx = el[0]; by = el[1]; bz = el[2];
    } else {
      ax = el[0]; ay = el[1]; az = el[2]; bx = ha[0]; by = ha[1]; bz = ha[2];
    }
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    for (let i = 0; i < 9; i++) {
      const u = i / 8;
      const px = ax + dx * u, py = ay + dy * u, pz = az + dz * u;
      // chest (spine frame), q = S^T p
      let qy = S[1] * px + S[4] * py + S[7] * pz;
      if (tlo < qy && qy < thi) {
        const qx = S[0] * px + S[3] * py + S[6] * pz, qz = S[2] * px + S[5] * py + S[8] * pz;
        const e = Math.hypot(qx / thx, qz / thz);
        if (e < 1 && (1 - e) * tmin > best) best = (1 - e) * tmin;
      }
      // hips (hip frame)
      qy = H[1] * px + H[4] * py + H[7] * pz;
      if (plo < qy && qy < phi) {
        const qx = H[0] * px + H[3] * py + H[6] * pz, qz = H[2] * px + H[5] * py + H[8] * pz;
        const e = Math.hypot(qx / phx, qz / phz);
        if (e < 1 && (1 - e) * pmin > best) best = (1 - e) * pmin;
      }
      // head (neck frame)
      const rx = px - cx, ry = py - cy, rz = pz - cz;
      const hqx = N[0] * rx + N[3] * ry + N[6] * rz, hqy = N[1] * rx + N[4] * ry + N[7] * rz, hqz = N[2] * rx + N[5] * ry + N[8] * rz;
      const e = Math.sqrt((hqx / hx0) ** 2 + (hqy / hy0) ** 2 + (hqz / hz0) ** 2);
      if (e < 1 && (1 - e) * hx0 > best) best = (1 - e) * hx0;
    }
  }
  return best * me.UNIT_TO_M;
}

function check(frames) {
  let worstPen = 0, pops = 0, prev = null, prev2 = null;
  const bad = frames.filter((f) => !Object.values(f).every(Number.isFinite)).length;
  if (bad) return { max_arm_penetration_m: 0, max_joint_step_m: 0, issues: [`${bad} frames are not finite (NaN)`] };
  for (const f of frames) {
    const local = {};
    for (const j of me.JOINT_NAMES) local[j] = me.frameRotation(f, j);
    local.body = me.I3();
    const world = me.worldRotations(local);
    const pos = me.forwardKinematics(world);
    for (const side of ["right", "left"]) worstPen = Math.max(worstPen, bodyPenetration(world, pos, side));
    if (prev && prev2) {
      for (const k in pos) {
        const a = pos[k], b = prev[k], c = prev2[k];
        pops = Math.max(pops, Math.hypot(a[0] - 2 * b[0] + c[0], a[1] - 2 * b[1] + c[1], a[2] - 2 * b[2] + c[2]) * me.UNIT_TO_M);
      }
    }
    prev2 = prev;
    prev = pos;
  }
  const issues = [];
  if (worstPen > 0.03) issues.push(`an arm passes ${(worstPen * 100).toFixed(0)} cm into the body`);
  if (pops > 1.5) issues.push(`a joint changes speed abruptly (${pops.toFixed(2)} m/frame^2)`);
  return { max_arm_penetration_m: me.pyRound(worstPen, 3), max_joint_step_m: me.pyRound(pops, 3), issues };
}
