// How cleanly any motion follows any other: random pairs, counted by what the compiler's own check says of the change-over.
//   node --import ./motions/json_hook.mjs motions/pairs.mjs [count] [seed] [-v]
import { compileScript } from "../src/script.js"; import { MOTIONS as DB, MOTION_NAMES } from "../src/db.js"; import { MOTIONS } from "./all.mjs";
for (const [n, m] of MOTIONS) { if (!DB[n]) MOTION_NAMES.push(n); DB[n] = m; }
const N = +process.argv[2] || 600; let s = +process.argv[3] || 7; const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648, names = MOTION_NAMES.filter((n) => DB[n].kind !== "part");
const pen = (t) => { try { return compileScript(t, { strict: true }).report.max_arm_penetration_m; } catch { return null; } };
const alone = {}; let n = 0, bad = 0; const worst = [];
for (let i = 0; i < N; i++) { const a = names[Math.floor(rnd() * names.length)], b = names[Math.floor(rnd() * names.length)], p = pen(a + "\n" + b); if (p === null) continue; n++; if (p <= 0.03) continue;
  for (const k of [a, b]) alone[k] ??= pen(k) || 0; if (p > Math.max(alone[a], alone[b]) + 0.01) { bad++; worst.push([p, a + " | " + b]); } }
worst.sort((x, y) => y[0] - x[0]); console.log(`${n} pairs, ${bad} put an arm into the body on the way (${(100 * bad / n).toFixed(1)}%)`); if (process.argv.includes("-v")) worst.slice(0, 20).forEach((w) => console.log((w[0] * 100).toFixed(0) + " cm  " + w[1]));
process.exitCode = bad ? 1 : 0;
