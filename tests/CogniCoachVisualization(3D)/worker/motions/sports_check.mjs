// Checks the sports registry: real motions, real gear, at least MIN different moves each (not counting more repeats of one).
import { SPORTS, MOTIONS } from "./all.mjs"; import { MIN, problems, key } from "./registry.mjs";
import { createRequire } from "node:module"; import fs from "node:fs"; import vm from "node:vm";
const ctx = vm.createContext({}); ctx.self = ctx; vm.runInContext(fs.readFileSync(new URL("../../gear.js", import.meta.url), "utf8"), ctx);
const G = ctx.CogniGear, props = new Set(G.PROPS.concat(G.STATIONS).map((p) => p.id)), bad = [...problems];
const unity = new Set(fs.readFileSync(new URL("./unity_props.txt", import.meta.url), "utf8").split(/\s+/));
const rows = [];
for (const [id, s] of SPORTS) {
  for (const k of [s, ...s.alt.map((a) => a[1])]) {
    for (const w of k.wear || []) if (!G.GEAR[w]) bad.push(`${id}: no gear "${w}"`);
    for (const e of k.equip || []) { const [p] = e.split(":"); if (!props.has(p) && !unity.has(p)) bad.push(`${id}: no prop "${p}"`); }
  }
  const own = new Set(Object.entries(s.moves).filter(([p]) => !s.train.includes(p)).map(([, x]) => key(x))).size;
  if (s.distinct < MIN) bad.push(`${id}: ${s.distinct} different moves (needs ${MIN})`);
  const singles = new Set(Object.values(s.moves).join(" ").replace(/\([^)]*\)/g, " ").match(/[a-z_0-9]+/g)).size;
  rows.push(`${id} ${own}+${s.train.length} (${singles})`);
}
if (!process.argv.includes("--quiet")) console.log(rows.join(", ")); console.log(`\n${SPORTS.size} sports, ${bad.length} problems`); console.log([...new Set(bad)].slice(0, 150).join("\n"));
process.exitCode = bad.length ? 1 : 0;
