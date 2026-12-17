// Measures every motion of the library (the base database and worker/motions) for the faults of motions/faults.mjs.
//   node --import ./motions/json_hook.mjs motions/audit.mjs [--stats] [--json out.json] [name...]
import fs from "node:fs";
import { measure, seam, faultsOf } from "./faults.mjs";
import { MOTIONS as DB } from "../src/db.js";
import "./probe.mjs";
const args = process.argv.slice(2), stats = args.includes("--stats"), ji = args.indexOf("--json"), only = args.filter((a, i) => !a.startsWith("--") && (ji < 0 || i !== ji + 1));
const rows = [];
for (const name of Object.keys(DB).sort()) {
  if (only.length && !only.some((o) => name.includes(o))) continue;
  const m = DB[name], script = name + (m.kind === "cycle" ? "(times=2)" : "");
  try {
    const x = measure(script); delete x.r; delete x.pts; x.glide = !!m.glide;
    if (m.kind === "cycle") x.seam = seam(name);
    rows.push({ name, kind: m.kind, ...x, faults: faultsOf(x, m.kind) });
  } catch (e) { rows.push({ name, kind: m.kind, error: e.message, faults: ["does not compile"] }); }
}
if (stats) {
  const q = (k, f = (r) => r[k]) => { const v = rows.map(f).filter((x) => typeof x === "number").sort((a, b) => a - b); const at = (p) => v[Math.min(v.length - 1, Math.floor(p * v.length))]; console.log(k.padEnd(12), "p50", at(0.5), "p90", at(0.9), "p97", at(0.97), "p99", at(0.99), "max", v[v.length - 1]); };
  for (const k of ["slide", "trunkAccel", "limbAccel", "jerkJump", "floor", "still"]) q(k);
  q("seamRatio", (r) => r.seam && r.seam.ratio);
}
if (ji >= 0) fs.writeFileSync(args[ji + 1], JSON.stringify(rows, null, 1));
const bad = rows.filter((r) => r.faults.length);
for (const r of bad) console.log(`${r.name} [${r.kind}]: ${r.faults.join("; ")}`);
console.log(`${rows.length} motions measured, ${bad.length} with faults`);
