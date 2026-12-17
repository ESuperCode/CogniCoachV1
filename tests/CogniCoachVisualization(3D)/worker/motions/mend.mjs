// An arm can cut through the body BETWEEN two clean keys. Every motion is compiled once here; one that does is rebuilt with the hands
// led along a straight path, and if that is not enough with the hands a few centimetres further out, until it is clean.
import { SOURCE, MOTIONS, fill, motion } from "./kit.mjs";
import { compileScript } from "../src/script.js";
import { MOTIONS as DB, MOTION_NAMES } from "../src/db.js";
const depth = (name, m) => { if (!DB[name]) MOTION_NAMES.push(name); DB[name] = m; return compileScript(name + (m.kind === "cycle" ? "(times=2)" : ""), { strict: true }).report.max_arm_penetration_m; };
const step = (name, m) => { DB[name] = m; return compileScript(name + (m.kind === "cycle" ? "(times=2)" : ""), { strict: true }).report.max_joint_step_m; };
export function mend() {
  const left = [];
  for (const [name, [comment, kind, keys, opt]] of [...SOURCE]) {
    let best = depth(name, MOTIONS.get(name)), keep = MOTIONS.get(name);
    if (best > 0.03) for (const [steps, wide] of [[2, 0], [4, 0], [2, 0.03], [4, 0.06], [2, 0.09], [4, 0.12], [2, 0.16], [6, 0.2], [6, 0.26]]) {
      motion(name, comment, kind, fill(keys, steps, wide), opt); const d = depth(name, MOTIONS.get(name));
      if (d < best) { best = d; keep = MOTIONS.get(name); } if (d <= 0.03) break;
    }
    // Too fast for the joints: the same move, a little slower.
    if (kind === "action") for (let i = 0; i < 4 && step(name, keep) > 0.42; i++) keep = { ...keep, variants: Object.fromEntries(Object.entries(keep.variants).map(([v, x]) => [v, { ...x, keys: x.keys.map((k) => [Math.round(k[0] * 1.1 * 1000) / 1000, ...k.slice(1)]) }])) };
    MOTIONS.set(name, keep); DB[name] = keep; if (best > 0.03) left.push(name);
  }
  return left;
}
