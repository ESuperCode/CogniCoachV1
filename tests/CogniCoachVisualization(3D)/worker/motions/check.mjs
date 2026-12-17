// Every motion of worker/motions, measured: compiles, no limb through the body, no joint pops, both sides.
//   node --import ./motions/json_hook.mjs motions/check.mjs [name...]
import { track } from "./probe.mjs"; import { MOTIONS } from "./all.mjs"; import { senders, facingFault } from "./facing.mjs"; import { strokeFaults, strokeNames } from "./strokes.mjs";
let bad = 0, n = 0; const only = process.argv.slice(2);
for (const [name, m] of MOTIONS) {
  if (only.length && !only.some((o) => name.includes(o))) continue;
  const out = []; n++;
  try { const { r, pts } = track(name + (m.kind === "cycle" ? "(times=2)" : ""));
    for (const i of r.report.issues) out.push(i); if (r.report.max_arm_penetration_m > 0.03) out.push("arm inside the body " + r.report.max_arm_penetration_m);
    if (r.report.max_joint_step_m > 0.42) out.push("joint jumps " + r.report.max_joint_step_m);
    const low = Math.min(...pts.flatMap((p) => [p.right_hand[1], p.left_hand[1], p.head[1] - 0.12].map((y) => y + p.rooty)));   // below standing floor level
    const ground = !m.variants[""].keys.some((k) => k[1].body && k[1].body.air > 0); if (ground && low < -0.97) out.push("a hand or the head is " + ((-0.8 - low) * 100).toFixed(0) + " cm under the floor");
    // Floor moves that are flown by hand (air above 0) get no help from the floor: nothing may sink into it.
    if (/^(flares|six_step|breaking_)/.test(name)) { const deep = Math.min(...pts.flatMap((p) => ["right_hand", "left_hand", "right_foot", "left_foot"].map((j) => p[j][1] + p.rooty))); if (deep < -0.96) out.push("a hand or foot is " + ((-0.8 - deep) * 100).toFixed(0) + " cm under the floor"); }
  } catch (e) { out.push("does not compile: " + e.message); }
  if (out.length) { bad++; console.log(name + ": " + out.join("; ")); }
}
for (const s of strokeNames()) { if (only.length && !only.some((o) => s.includes(o))) continue; const f = strokeFaults(s).out; if (f.length) { bad++; console.log(s + ": " + f.join("; ")); } }
for (const s of senders()) { if (only.length && !only.some((o) => s.includes(o))) continue; const f = facingFault(s); if (f) { bad++; console.log(s + ": " + f); } }
console.log(`${n} motions checked, ${bad} with problems`); process.exitCode = bad ? 1 : 0;
