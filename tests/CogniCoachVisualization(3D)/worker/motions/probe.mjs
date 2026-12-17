// World positions through a motion's frames, for checking by numbers: node motions/probe.mjs <motion> [points...]
import * as me from "../src/rig.js";
import { compileScript } from "../src/script.js";
import { MOTIONS as DB, MOTION_NAMES } from "../src/db.js";
import { MOTIONS } from "./all.mjs"; import { isGlide, isGrip } from "./kit.mjs";
for (const [n, m] of MOTIONS) { if (!DB[n]) MOTION_NAMES.push(n); DB[n] = m; }
for (const n in DB) if (isGlide(n)) DB[n].glide = 1;
for (const n in DB) if (isGrip(n)) DB[n].grip = 1;
export function track(script, side = "right", raw = false) {
  const r = compileScript(script, { strict: true, dominantSide: side, raw }), U = me.UNIT_TO_M;
  return { r, pts: r.frames.map((f) => {
    const local = {}; for (const j of me.JOINT_NAMES) local[j] = me.frameRotation(f, j);
    local.body = me.eulerToMatrix(f.positionx || 0, f.positiony || 0, f.positionz || 0);
    const p = me.forwardKinematics(me.worldRotations(local)), o = {}; for (const k in p) o[k] = p[k].map((x) => +(x * U).toFixed(3)); o.rooty = f.rooty || 0; return o;
  }) };
}
if (process.argv[2] && process.argv[1].endsWith("probe.mjs")) {
  const { r, pts } = track(process.argv[2]), ks = process.argv.slice(3);
  console.log(r.report || r.issues || "", pts.length);
  pts.forEach((p, i) => { if (i % 3 === 0) console.log(i, ks.map((k) => k + " " + p[k].join(",")).join(" | ")); });
}
