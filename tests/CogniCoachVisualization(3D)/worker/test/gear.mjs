// Fits every sport's gear to every one of its moves and checks what comes out: nothing missing, every number finite,
// every part on an anchor that exists, sizes that are sizes.   node test/gear.mjs
import { createRequire } from "node:module"; import fs from "node:fs"; import vm from "node:vm";
import { track } from "../motions/probe.mjs"; import { SPORTS } from "../motions/all.mjs";
const ctx = vm.createContext({ console }); ctx.self = ctx;
for (const f of ["motion-phrases.js", "sport-kit.js", "gear.js"]) { const p = new URL("../../" + f, import.meta.url); if (fs.existsSync(p)) vm.runInContext(fs.readFileSync(p, "utf8"), ctx); }
const G = ctx.CogniGear, ON = new Set("world board hands ride seat chest pelvis head rski lski rlevel llevel rblade lblade rfoot lfoot rhand lhand rfore lfore rshin lshin rthigh lthigh rupper lupper".split(" "));
const bad = new Map(), say = (k, w) => { if (!bad.has(k)) bad.set(k, w); };
const cache = new Map();
function samples(script) {
  if (cache.has(script)) return cache.get(script);
  const { r, pts } = track(script), dt = 1 / (r.fps || 30), out = [];
  let x = 0, z = 0;
  pts.forEach((p, i) => {
    const lo = Math.min(p.left_foot?.[1] ?? p.left_ankle[1], p.right_foot?.[1] ?? p.right_ankle[1], p.head[1] - 0.1), y = -lo + 0.05, at = (v) => [v[0] + x, v[1] + y, v[2] + z];
    out.push({ t: i * dt, Pelvis: at(p.pelvis), Chest: at(p.chest || p.neck), Head: at(p.head), LeftHand: at(p.left_hand), RightHand: at(p.right_hand), LeftFoot: at(p.left_foot || p.left_ankle), RightFoot: at(p.right_foot || p.right_ankle) });
  });
  cache.set(script, out); return out;
}
let n = 0; const grounds = new Set();
const LIB = JSON.parse(fs.readFileSync(new URL("../src/data/motion_data.json", import.meta.url), "utf8")).motions, seen = new Set();
const { kitOf } = ctx.CogniKit, REG = ctx.CogniKit.list();
for (const [id, s] of SPORTS) for (const [phrase, script] of Object.entries(s.moves)) {
  const kit = kitOf(REG.find((x) => x.id === id), script), wear = kit.wear, key = `${id}: ${phrase}`;
  let S; try { S = samples(script); } catch (e) { say(key, "does not compile: " + e.message); continue; }
  if (wear.length) fitAll(key, wear, S, script, "");
  // Nobody plays on nothing: every sport's move has water, snow, a mat, a court or a pitch under it.
  const at = {}; for (const e of (kit.equip || []).map((x) => typeof x === "string" ? { prop: x.split(":")[0], role: x.split(":")[1] || "station" } : x)) if (e.role === "station") at[e.prop] = { p: [0, 0, 8], yaw: 180 };
  const app = G.apparatus(script, phrase).wear, all = wear.concat(app), OWN = /^(snow|ice|rink|oval|curling_sheet|water|lake|road|race_track|velodrome|dirt|trail|sand|tatami|wrestling_mat|boxing_ring|octagon|dohyo|piste|piste_gravel|street|dojo|stage|floor_mat|track_lanes|lawn|wheel_court|arena|ski_jump|trampoline|climbing_wall|sky|stair_flight)$/;
  for (const hit of [null, { p: [0.3, 0.6], dir: [0.1, 0.99] }]) {
    let g = null; try { g = G.playedOn(id, all, at, { samples: S, script, words: phrase, hit }); } catch (e) { say(key + " ground", "ground threw " + e.message); continue; }
    if (g) { grounds.add(g.kind); for (const d of g.parts) if ([...(d.p || []), ...(d.r || []), ...(d.s || []), ...(d.pts || [])].some((v) => !Number.isFinite(v)) || (d.s || []).some((v) => v < 0)) say(`${key} ground ${g.kind}`, "a part with a bad number"); }
    else if (!all.some((w) => OWN.test(w)) && !at.pool && !at.deep_pool && !at.padel_court) say(`${id} ground ${all.join(" ")}`, `"${phrase}" is played on nothing`);
  }
}
// What exercises hang on, sit on or push, for the whole library and not only the sports.
for (const m of Object.keys(LIB)) for (const words of ["", "rings", "treadmill rowing machine stationary bike"]) { const a = G.apparatus(m, words); if (a.wear.length) { seen.add(m); fitAll(`${m} ${words}`, a.wear, samples(m), m, words); } }
function fitAll(key, wear, S, script, words) {
  let f;
  for (const left of [false, true]) {
    try { f = G.fit(wear, S, { script, left, words }); } catch (e) { say(key, "threw " + e.message); continue; }
    n++;
    for (const m of f.missing) say(key + " " + m, "missing " + m);
    if (f.lift && f.lift.some((y) => !Number.isFinite(y))) say(key + " lift", "bad lift");
    if (f.slide && f.slide.some((y) => !Number.isFinite(y))) say(key + " slide", "bad slide");
    for (const g of f.gear) {
      const names = new Set(g.parts.map((d) => d.n).filter(Boolean));
      for (const d of g.parts) {
        const nums = [...(d.p || []), ...(d.r || []), ...(d.s || []), ...(d.q || []), ...(d.pts || []), ...(d.track || []), ...(d.osc || [])];
        if (nums.some((v) => !Number.isFinite(v))) say(`${key} ${g.id}`, "a number that is none");
        if (d.on && !ON.has(d.on)) say(`${key} ${g.id} ${d.on}`, `unknown anchor "${d.on}"`);
        for (const k of ["par", "to"]) if (d[k] && !names.has(d[k]) && !ON.has(d[k])) say(`${key} ${g.id} ${d[k]}`, `no part called "${d[k]}"`);
        if (d.sh && d.s && d.s.some((v) => v < 0)) say(`${key} ${g.id}`, "a negative size");
      }
    }
  }
}
// Every gear id draws something on a plain walk (an empty drawing shipped for dance_heels, flag_rag and swim_float).
// These three draw only for their own moves: a partner for a throw, a spotter for a hand spot, bars over a hurdle step.
{
  const ONLY_FOR = new Set(["grapple_partner", "hand_spot", "hurdle_bars"]), S = samples("walk(times=2)");
  for (const id of Object.keys(G.GEAR)) {
    if (ONLY_FOR.has(id)) continue;
    let f; try { f = G.fit([id], S, { script: "walk(times=2)" }); } catch (e) { say(id + " alone", "threw " + e.message); continue; }
    if (!f.gear.some((g) => g.parts.length)) say(id + " alone", "draws nothing");
  }
}
console.log(`fitted gear to ${n} moves (right and left handed), ${grounds.size} kinds of court and pitch, ${bad.size} problems`);
console.log([...bad].slice(0, 60).map(([k, w]) => `  ${k} - ${w}`).join("\n"));
process.exitCode = bad.size ? 1 : 0;
