// Puts the motions and sports of worker/motions/*.mjs on top of the base database and writes everything that uses them:
//   src/data/motion_data.json (Worker), dist/motion-compiler.js (browser), ../motion-phrases.js, ../motion-sports.js (pages)
//     node --import ./motions/json_hook.mjs motions/build.mjs        (from the worker folder)
// base_data.json is what export_worker_data.py exports from motion_database.py.
import { readFileSync, writeFileSync } from "node:fs";
import { MOTIONS, SPORTS } from "./all.mjs"; import { isGlide, isGrip } from "./kit.mjs";
const at = (p) => new URL(p, import.meta.url), read = (p) => readFileSync(at(p), "utf8");
const D = JSON.parse(read("./base_data.json"));

const BASE = new Set(Object.keys(D.motions));
// ---- motions
const label = (m) => {
  const p = new Set(m.parts), arms = p.has("right_arm") || p.has("left_arm"), legs = p.has("right_leg") || p.has("left_leg");
  return { cycle: "c", action: "a", pose: "p" }[m.kind] + "; " + (p.has("body") || arms && legs ? "full" : legs ? "legs" : arms ? "arms" : "trunk");
};
for (const [name, m] of MOTIONS) {
  const { source, sports, ...entry } = m;
  if (!D.motions[name]) D.order.push(name);
  D.motions[name] = entry;
  D.catalog[name] = `- ${name} [${label(m)}] ${m.comment.split(/[:.]/)[0]}`;
}
for (const name in D.motions) { if (isGlide(name)) D.motions[name].glide = 1; else delete D.motions[name].glide; }
for (const name in D.motions) { if (isGrip(name)) D.motions[name].grip = 1; else delete D.motions[name].grip; }
// An older phrase or recipe that says the name of a new motion plays that motion, not the stand-in it had before.
const FRESH = [...MOTIONS.keys()].filter((n) => !BASE.has(n)).sort((a, b) => b.length - a.length);
const meant = (phrase, script) => {
  const key = "_" + phrase.toLowerCase().replace(/[^a-z0-9 ]/g, " ").trim().split(/\s+/).join("_") + "_", n = FRESH.find((m) => key.includes(`_${m}_`));
  return n && !script.includes(n) && key.length - n.length <= 14 ? n : script;
};
D.aliases = D.aliases.map(([p, s]) => [p, meant(p, s)]);
D.recipes = D.recipes.map(([sport, p, s]) => [sport, p, meant(`${sport} ${p}`, s)]);
// Words that are exactly the name of a motion play that motion; a stand-in name is now a motion of its own.
for (const n of Object.keys(D.motions)) delete D.name_aliases[n];
const own = (p) => p.toLowerCase().trim().replace(/[^a-z0-9]+/g, "_").replace(/(up|down|jump|push|press|curl|row|squat)s$/, "$1");
const exact = (p, s) => { const n = own(p); return D.motions[n] && !new RegExp(`\\b${n}\\b`).test(s) ? (console.log(`  "${p}": ${s.replace(/\n/g, " | ")} -> ${n}`), D.motions[n].kind === "cycle" ? `${n}(times=3)` : n) : s; };
D.aliases = D.aliases.map(([p, s]) => [p, exact(p, s)]);
// ---- sports: every move is a recipe ("sport", "move", script) and an instant phrase "sport move"
const taken = new Set(D.aliases.map((a) => a[0])), sports = {}, names = (x) => x.replace(/\([^)]*\)/g, " ").match(/[a-z_][a-z0-9_]*/g) || [];
D.sports = {};
for (const [id, s] of SPORTS) {
  const title = s.title, list = Object.entries(s.moves), own = list.filter(([p]) => !s.train.includes(p)), Title = title[0].toUpperCase() + title.slice(1);
  for (const [phrase, script] of own) {
    const full = `${title} ${phrase}`.toLowerCase();
    D.recipes.push([Title, phrase, script, id]);                 // the 4th field: only for requests that name this sport
    if (!taken.has(full)) { taken.add(full); D.aliases.push([full, script]); }
  }
  D.sports[id] = { title, words: s.words.source, only: [...MOTIONS.keys()].filter((n) => !BASE.has(n) && s.owns && s.owns.test(n)), use: [...new Set(list.flatMap(([, x]) => names(x)))] };
  sports[id] = { title, words: s.words.source, wear: s.wear, equip: s.equip, ...(s.core ? { core: 1 } : {}), ...(s.first ? { first: 1 } : {}), ...(s.alt.length ? { alt: s.alt } : {}), ...(s.owns ? { owns: s.owns.source } : {}), moves: list, training: s.train.length };
}
const json = JSON.stringify(D);
writeFileSync(at("../src/data/motion_data.json"), json);

// ---- the browser compiler: the modules of src/, each in its own function (no bundler needed)
const mods = ["data", "db", "difflib", "rig", "script", "sport_gate", "engine", "client"], out = [];
for (const m of mods) {
  if (m === "data") { out.push(`M["data/motion_data"]={default:${json}};`); continue; }
  let src = read(`../src/${m}.js`), names = [];
  src = src.replace(/^import\s+\*\s+as\s+(\w+)\s+from\s+"\.\/([\w/]+)\.js(?:on)?";/gm, 'const $1 = M["$2"];')
    .replace(/^import\s+(\w+)\s+from\s+"\.\/([\w/]+)\.js(?:on)?";/gm, 'const $1 = M["$2"].default;')
    .replace(/^import\s+\{([^}]*)\}\s+from\s+"\.\/([\w/]+)\.js";/gm, (_, l, f) => `const {${l.replace(/\s+as\s+/g, ": ")}} = M["${f}"];`)
    .replace(/^export\s+\{([^}]*)\};/gm, (_, l) => { names.push(...l.split(",").map((x) => x.trim()).filter(Boolean)); return ""; })
    .replace(/^export\s+((?:async\s+)?(?:function\*?|class|const|let)\s+(\w+))/gm, (_, d, n) => { names.push(n); return d; });
  if (/^(import|export)\b/m.test(src)) throw new Error("bundle: an import or export form is not handled in " + m);
  src = src.split("\n").filter((l) => !/^\s*\/\//.test(l)).map((l) => l.replace(/\r$/, "")).join("\n");
  out.push(`(function(){\n${src}\nM["${m}"]={${[...new Set(names)].join(",")}};\n})();`);
}
writeFileSync(at("../dist/motion-compiler.js"), `/* CogniCoach motion compiler - generated by worker/motions/build.mjs from worker/src; do not edit. */\nvar CogniCoachMotion=(function(){"use strict";var M={};\n${out.join("\n")}\nreturn M.client;})();\n`);

// ---- phrases for the page's own resolver
const sportAlias = new Set([...SPORTS.values()].flatMap((s) => Object.keys(s.moves).map((p) => `${s.title} ${p}`.toLowerCase())));
const known = new Set(D.aliases.map((a) => a[0].toLowerCase()));
const extra = D.order.filter((n) => !known.has(n.replace(/_/g, " "))).map((n) => [n.replace(/_/g, " "), n]);
writeFileSync(at("../../motion-phrases.js"), `/* Generated by worker/motions/build.mjs from the motion database; do not edit. */\n(function (r) {\n  r.CogniPhrases = ${JSON.stringify({ aliases: [...D.aliases.filter((a) => !sportAlias.has(a[0])), ...extra], recipes: D.recipes.filter((r) => !r[3]) })};\n  r.CogniSports = ${JSON.stringify(sports)};\n})(typeof self !== "undefined" ? self : this);\n`);
console.log(`${D.order.length} motions (${MOTIONS.size} from worker/motions), ${D.recipes.length} recipes, ${D.aliases.length} phrases, ${SPORTS.size} sports, data ${(json.length / 1e6).toFixed(2)} MB`);
