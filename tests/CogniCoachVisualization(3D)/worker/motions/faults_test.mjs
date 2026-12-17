// npm test: the fault checks of motions/faults.mjs over every motion and every multi-step sport drill.
//   1. Deliberately broken motions must be caught, one per kind of fault (so a check that stops working is noticed).
//   2. No motion or drill may have a fault that motions/known_faults.json does not list. That file only shrinks: a fault
//      that is gone is reported, and `--update` rewrites the file (it refuses to add entries unless --allow-new is given,
//      which must be written down in CLOUD_REPORT.md with the reason).
//   node --import ./motions/json_hook.mjs motions/faults_test.mjs [--update] [--allow-new] [--skip-drills]
import fs from "node:fs";
import { measure, seam, faultsOf } from "./faults.mjs";
import { motion, K, B, L, A, H2, F, GND, AIR, T, on, SPORTS } from "./kit.mjs";
import { MOTIONS as DB, MOTION_NAMES } from "../src/db.js";
import "./probe.mjs";
const args = process.argv.slice(2), KNOWN = new URL("./known_faults.json", import.meta.url);
const kindOf = (text) => (text.match(/^(planted feet slide|trunk jolts|limb jolts|sudden change|.* beyond human range|.* under the floor|hardly moves|hands on one implement|loop seam|does not compile)/) || [, "other"])[1]
  .replace(/^.* beyond human range$/, "range").replace(/^.* under the floor$/, "floor").replace(/ .*$/, "") || "other";
let failed = 0; const fail = (m) => { failed++; console.log("FAIL " + m); };

// ---- 1. broken on purpose
const add = (name, kind, keys, opt) => { motion(name, "test", kind, keys, opt); };
import { MOTIONS as KIT } from "./kit.mjs";
const put = (name) => { if (!DB[name]) MOTION_NAMES.push(name); DB[name] = KIT.get(name); };
const stand = on(GND(), F(0.14, 0, 0.14, 0, 0.03), T(3), H2(0.25, -0.3, 0.05, "down"));
add("zz_skate", "action", [K(0, stand), K(1, on(stand, F(0.5, 0, 0.14, 0, 0.03))), K(2, stand)]);
add("zz_jolt", "action", [K(0, stand), K(0.6, stand), K(0.633, on(stand, { body: B(0, 0, 0, 0.5, 1) })), K(1.2, on(stand, { body: B(0, 0, 0, 0.5, 1) }))]);
add("zz_pop", "action", [K(0, stand), K(0.5, stand), K(0.533, on(stand, { rh: [0.3, 0.6, 0.5, "out"] })), K(0.566, stand), K(1.2, stand)]);
add("zz_floor", "action", [K(0, on(stand, AIR(0))), K(0.6, on(AIR(-0.5), F(0.14, 0, 0.14, 0, 0.03))), K(1.2, on(AIR(0), F(0.14, 0, 0.14, 0, 0.03)))]);
add("zz_knee", "action", [K(0, stand), K(0.6, { right_leg: L(0, 0, 8, -40) }), K(1.2, stand)]);
add("zz_still", "action", [K(0, stand), K(1.2, stand)]);
add("zz_grip", "action", [K(0, on(stand, { rh: [0.05, 0, 0.4, "out"], lh: [-0.05, 0, 0.4, "out"] })), K(1.2, on(stand, { rh: [0.3, 0, 0.4, "out"], lh: [-0.3, 0, 0.4, "out"] }))]);
add("zz_flight", "action", [K(0, stand), K(0.4, on(stand, { drop: 0.3 })), K(0.6, on(AIR(0.8), { right_leg: L(20, 0, 0, 30), left_leg: L(20, 0, 0, 30) })), K(0.9, on(AIR(0.8), { right_leg: L(20, 0, 0, 30), left_leg: L(20, 0, 0, 30) })), K(0.933, on(GND(), F(0.14, 0, 0.14, 0, 0.35))), K(1.6, stand)]);
for (const n of ["zz_skate", "zz_jolt", "zz_pop", "zz_floor", "zz_knee", "zz_still", "zz_grip", "zz_flight"]) put(n);
const expect = (what, script, kind, opts = {}) => {
  const m = measure(script, opts), f = faultsOf(m, "action"), k = f.map(kindOf);
  if (!k.includes(kind)) fail(`the ${kind} check did not catch ${what} (${f.join("; ") || "no fault"})`);
  return m;
};
expect("feet skating apart on the floor", "zz_skate", "planted", { raw: true });
if (faultsOf(measure("zz_skate"), "action").some((f) => kindOf(f) === "planted")) fail("the step pass did not lift the skating foot");
expect("the body jumping 50 cm in one frame", "zz_jolt", "trunk", { raw: true });
expect("a hand flicked 1 m out and back in two frames", "zz_pop", "sudden");
expect("the body sunk 50 cm into the floor", "zz_floor", "floor");
expect("a knee bent 40 degrees backwards", "zz_knee", "range");
expect("an action that does not move", "zz_still", "hardly");
expect("two hands sliding 50 cm apart on one bar", "zz_grip", "hands", { grip: true });
expect("a landing 35 cm below the flight", "zz_flight", "trunk", { raw: true });
if (faultsOf(measure("zz_flight"), "action").some((f) => kindOf(f) === "trunk")) fail("the flight pass did not join the landing");
{ const s = seam("zz_pop\nzz_knee"); if (!(s.ratio < 3)) fail("loop seam of a clean clip measured as a jump " + JSON.stringify(s)); }
for (const n of ["zz_skate", "zz_jolt", "zz_pop", "zz_floor", "zz_knee", "zz_still", "zz_grip", "zz_flight"]) { delete DB[n]; MOTION_NAMES.splice(MOTION_NAMES.indexOf(n), 1); KIT.delete(n); }
console.log(failed ? "the fault checks missed a broken example" : "the fault checks catch all 8 deliberately broken motions");

// ---- 2. every motion and drill against the known faults
const water = new Set(); for (const [, s] of SPORTS) if (s.wear.some((w) => /^(water|lake|wave|swim_cap|fins|scuba_tank|snorkel_tube|dive_mask|kayak|canoe|slalom_kayak|raft|dragon_boat|outrigger|flyboard)$/.test(w))) for (const x of Object.values(s.moves)) for (const n of x.match(/[a-z_][a-z0-9_]*/g) || []) water.add(n);
const now = {};
const note = (key, faults, isWater) => { const k = [...new Set(faults.map(kindOf).filter((c) => !(isWater && c === "floor")))].sort(); if (k.length) now[key] = k; };
for (const name of Object.keys(DB).sort()) {
  const m = DB[name], script = name + (m.kind === "cycle" ? "(times=2)" : "");
  try { const x = measure(script); x.glide = !!m.glide; note(name, faultsOf(x, m.kind), water.has(name)); } catch (e) { now[name] = ["does"]; }
}
let drills = 0;
if (!args.includes("--skip-drills")) {
  const seen = new Set();
  for (const [id, s] of SPORTS) for (const [phrase, script] of Object.entries(s.moves)) {
    if (!script.includes("\n") || seen.has(script)) continue; seen.add(script); drills++;
    const names = script.match(/[a-z_][a-z0-9_]*/g) || [];
    try { const x = measure(script); x.glide = names.some((n) => DB[n] && DB[n].glide); note(`${id}: ${phrase}`, faultsOf(x, "action"), names.some((n) => water.has(n))); } catch (e) { now[`${id}: ${phrase}`] = ["does"]; }
  }
}
const known = fs.existsSync(KNOWN) ? JSON.parse(fs.readFileSync(KNOWN, "utf8")) : {};
let fresh = 0, gone = 0;
for (const [k, cls] of Object.entries(now)) for (const c of cls) if (!(known[k] || []).includes(c)) { fresh++; if (!args.includes("--update")) fail(`new fault: ${k} - ${c}`); }
for (const [k, cls] of Object.entries(known)) for (const c of cls) if (!(now[k] || []).includes(c) && (drills || k.includes(":") === false)) gone++;
if (args.includes("--update")) {
  if (fresh && !args.includes("--allow-new")) { console.log(`refusing to add ${fresh} new faults to the known list (use --allow-new and write down why)`); process.exitCode = 1; }
  else { fs.writeFileSync(KNOWN, JSON.stringify(Object.fromEntries(Object.entries(now).sort()), null, 0).replace(/\],"/g, '],\n"') + "\n"); console.log(`known_faults.json written: ${Object.keys(now).length} entries`); }
}
const total = Object.values(now).reduce((t, c) => t + c.length, 0);
console.log(`${Object.keys(DB).length} motions and ${drills} multi-step drills: ${total} known faults left, ${fresh} new, ${gone} fixed since the list was written`);
if (failed) process.exitCode = 1;
