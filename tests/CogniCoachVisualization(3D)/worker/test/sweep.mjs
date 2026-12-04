// Sends many requests through the real pipeline (planScript: instant phrases, distill + script model calls)
// and records the script each one gets, with automatic red flags. Pair with test/review.mjs to see them.
//   OPENAI_API_KEY=... node test/sweep.mjs requests.json results.json [concurrency=6]
// requests.json: [{ "label": "...", "request": "Drill: Name. What the athlete does ..." }, ...]
//   node test/sweep.mjs --library results.json   uses the site's drill library (CogniCoachV1/data/drills.json)
//   exactly as the site sends it: "<Sport> drill: <name>. <steps>" ("Drill: ..." for General).
import { build } from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
await build({ entryPoints: [path.join(here, "entry.mjs")], bundle: true, platform: "node", format: "esm",
  outfile: path.join(here, ".bundle.mjs"), logLevel: "error" });
const E = await import(pathToFileURL(path.join(here, ".bundle.mjs")).href + "?" + Date.now());
E.warmUp();

const [, , inArg, outFile, concArg] = process.argv;
let requests;
if (inArg === "--library") {
  const lib = JSON.parse(fs.readFileSync(path.join(here, "../../../../CogniCoachV1/data/drills.json"), "utf8")).sports;
  requests = [];
  for (const [sport, s] of Object.entries(lib)) {
    for (const d of s.drills) if (sport === "general") requests.push({ label: `${sport}: ${d.name}`, sport, id: d.id, request: `Drill: ${d.name}. ${d.steps.join(" ")}` });
    else requests.push({ label: `${sport}: ${d.name}`, sport, id: d.id, request: `${sport[0].toUpperCase() + sport.slice(1)} drill: ${d.name}. ${d.steps.join(" ")}` });
  }
} else {
  requests = JSON.parse(fs.readFileSync(inArg, "utf8"));
}
const only = process.env.ONLY ? new RegExp(process.env.ONLY, "i") : null;
if (only) requests = requests.filter((r) => only.test(r.label));
const env = { OPENAI_API_KEY: process.env.OPENAI_API_KEY || "sk-proxy-injected" };

// Automatic red flags on the compiled clip.
const ARM_SKILL = /^(forehand_swing|one_hand_backhand|two_hand_backhand|slice_backhand|serve|tennis_serve|overhand_throw|chest_pass|bounce_pass|one_hand_set_shot|hook_shot|low_two_hand_swing|vertical_two_hand_swing|chip_swing|golf_swing|bat_swing|spike|set|bump|wrist_shot|push_pass|catch|lob_shot|drop_shot|smash|overhead_smash)/;
function flags(script, compiled) {
  const f = [];
  for (const line of script.split("\n")) {
    const names = (line.match(/(?:^|\+)\s*([a-z_][a-z0-9_]*)/g) || []).map((x) => x.replace(/[+\s]/g, ""));
    const arms = names.filter((n) => ARM_SKILL.test(n));
    if (arms.length > 1) f.push(`two arm skills on one line: ${arms.join(" + ")}`);
  }
  let maxPitch = 0;
  for (const fr of compiled.frames) maxPitch = Math.max(maxPitch, Math.abs(fr.positionx || 0), Math.abs(fr.positionz || 0));
  if (maxPitch > 40) f.push(`body tips ${Math.round(maxPitch)} deg`);
  if (compiled.duration_seconds > 11) f.push(`long clip ${compiled.duration_seconds}s`);
  for (const i of compiled.report.issues || []) f.push("issue: " + i);
  return { flags: f, maxPitch: Math.round(maxPitch) };
}

const results = new Array(requests.length);
let next = 0, done = 0;
async function worker() {
  while (next < requests.length) {
    const i = next++;
    const r = requests[i];
    const t0 = Date.now();
    try {
      const [raw, calls] = await E.planScript(env, r.request);
      const compiled = E._c(raw.script, {});
      const dc = calls.find((c) => c.stage.startsWith("distill"));
      results[i] = { ...r, title: raw.title, script: raw.script, stage: calls[0].stage, reason: calls[0].reason, calls: calls.map((c) => `${c.stage} ${c.seconds}s${c.reason ? " " + c.reason : ""}`), seconds: (Date.now() - t0) / 1000,
        distilled: dc && dc.movements, duration: compiled.duration_seconds, ...flags(raw.script, compiled) };
    } catch (e) {
      results[i] = { ...r, script: "", error: String(e.message || e), flags: ["error"] };
    }
    done++;
    if (done % 10 === 0) process.stderr.write(`${done}/${requests.length}\n`);
  }
}
await Promise.all(Array.from({ length: Number(concArg || 6) }, worker));
fs.writeFileSync(outFile, JSON.stringify(results, null, 1));
const flagged = results.filter((r) => r.flags.length);
console.log(`${results.length} requests, ${flagged.length} flagged`);
for (const r of flagged) console.log(`- ${r.label}: ${r.flags.join("; ")}`);
const stages = {};
for (const r of results) stages[r.stage] = (stages[r.stage] || 0) + 1;
console.log("stages:", JSON.stringify(stages));
