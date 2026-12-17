// Every multi-step move of every sport (scripts with more than one line), measured for the faults of motions/faults.mjs,
// above all where one line hands over to the next.   node --import ./motions/json_hook.mjs motions/drills.mjs [--json f]
import fs from "node:fs";
import { measure, seam, faultsOf } from "./faults.mjs";
import { SPORTS } from "./all.mjs";
const rows = [], seen = new Set(), ji = process.argv.indexOf("--json");
for (const [id, s] of SPORTS) for (const [phrase, script] of Object.entries(s.moves)) {
  if (!script.includes("\n") || seen.has(script)) continue; seen.add(script);
  try {
    const x = measure(script); x.glide = /skat|ski|board|surf|curling|sled|luge|bobsleigh|bandy|ice_hockey|ringette/.test(id); delete x.r; delete x.pts;
    x.seam = seam(script);
    rows.push({ id, phrase, script, ...x, faults: faultsOf(x, "action").concat(x.seam.ratio > 3 && x.seam.step > 0.06 ? [`loop seam jumps ${(x.seam.step * 100).toFixed(0)} cm`] : []) });
  } catch (e) { rows.push({ id, phrase, script, faults: ["does not compile: " + e.message] }); }
}
if (ji > 0) fs.writeFileSync(process.argv[ji + 1], JSON.stringify(rows, null, 1));
const bad = rows.filter((r) => r.faults.length);
for (const r of bad) console.log(`${r.id}: "${r.phrase}": ${r.faults.join("; ")}`);
console.log(`${rows.length} multi-step drills measured, ${bad.length} with faults`);
