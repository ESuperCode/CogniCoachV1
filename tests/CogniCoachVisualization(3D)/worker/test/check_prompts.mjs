// Runs hard prompts through the real pipeline (planScript: model calls included) several times each and checks
// every script against what the prompt asks for, written by hand in test/hard_prompts.json:
//   expect      motions that must appear in this order (each a regex on the motion name)
//   expect_any  several acceptable orders; one of them must match
//   sides       [motion, nth occurrence, "left" | "right" | "default"]: left = mirrored (side=left or
//               direction=left), right = not mirrored, default = no side or direction argument at all
//   count       [motion, minimum]: total repetitions (times= and " xN" line repeats included)
//   forbid      regex: no motion name may match it
//   OPENAI_API_KEY=... node test/check_prompts.mjs [test/hard_prompts.json] [runs=3] [out.json]
//   ONLY=regex limits the prompts by label.
import { build } from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
await build({ entryPoints: [path.join(here, "entry.mjs")], bundle: true, platform: "node", format: "esm",
  outfile: path.join(here, ".bundle.mjs"), logLevel: "error" });
const E = await import(pathToFileURL(path.join(here, ".bundle.mjs")).href + "?" + Date.now());
E.warmUp();

const [, , fileArg, runsArg, outArg] = process.argv;
let prompts = JSON.parse(fs.readFileSync(fileArg || path.join(here, "hard_prompts.json"), "utf8"));
if (process.env.ONLY) prompts = prompts.filter((p) => new RegExp(process.env.ONLY, "i").test(p.label));
const RUNS = Number(runsArg || 3);
const env = { OPENAI_API_KEY: process.env.OPENAI_API_KEY || "sk-proxy-injected" };

/** script -> [{name, args: {k: v}, reps, line}] in play order */
export function items(script) {
  const out = [];
  script.split("\n").forEach((raw, li) => {
    const m = raw.match(/\s+[x*]\s*(\d+)\s*$/);
    const rep = m ? Number(m[1]) : 1;
    const body = m ? raw.slice(0, -m[0].length) : raw;
    for (const part of body.split("+")) {
      const t = part.trim();
      const nm = (t.match(/^([a-z_][a-z0-9_]*)/) || [])[1];
      if (!nm || nm === "loop") continue;
      const args = {};
      for (const a of ((t.match(/\(([^)]*)\)/) || [])[1] || "").split(",")) {
        const [k, v] = a.split("=").map((s) => s && s.trim());
        if (k && v !== undefined) args[k] = v;
      }
      out.push({ name: nm, args, reps: rep * (Number(args.times) || 1), line: li });
    }
  });
  return out;
}

// motions on one line play together, so their order among themselves does not count
function inOrder(seq, steps) {
  let line = -1;
  const used = new Set();
  const missing = [];
  for (const s of steps) {
    const re = new RegExp(`^(?:${s})$`);
    const j = seq.findIndex((x, k) => !used.has(k) && x.line >= line && re.test(x.name));
    if (j < 0) { missing.push(s); continue; }
    used.add(j);
    line = seq[j].line;
  }
  return missing;
}

export function check(p, script) {
  const seq = items(script);
  const problems = [];
  if (p.expect) {
    const miss = inOrder(seq, p.expect);
    if (miss.length) problems.push(`missing or out of order: ${miss.join(", ")}`);
  }
  if (p.expect_any && !p.expect_any.some((alt) => !inOrder(seq, alt).length)) problems.push(`none of: ${p.expect_any.map((a) => a.join(" > ")).join(" | ")}`);
  for (const [name, nth, want] of p.sides || []) {
    const occ = seq.filter((x) => new RegExp(`^(?:${name})$`).test(x.name))[nth];
    if (!occ) { problems.push(`no ${name} #${nth + 1} for side ${want}`); continue; }
    // the side it is done to, from the motion's own side (a boxing hook is the lead, left hand) and mirroring
    const got = want === "default" ? (occ.args.side || occ.args.direction ? "set" : "default") : E.sideOf(occ.name, occ.args);
    if (got !== want) problems.push(`${name} #${nth + 1} should be ${want}, is ${got}`);
  }
  for (const [name, min] of p.count || []) {
    const n = seq.filter((x) => x.name === name).reduce((a, x) => a + x.reps, 0);
    if (n < min) problems.push(`${name} x${n}, wants ${min}+`);
  }
  if (p.forbid) {
    const bad = seq.filter((x) => new RegExp(p.forbid).test(x.name)).map((x) => x.name);
    if (bad.length) problems.push(`forbidden: ${[...new Set(bad)].join(", ")}`);
  }
  return problems;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const jobs = [];
  for (const p of prompts) for (let r = 0; r < RUNS; r++) jobs.push({ p, r });
  const results = [];
  let next = 0;
  async function worker() {
    while (next < jobs.length) {
      const { p, r } = jobs[next++];
      const t0 = Date.now();
      let script = "", stage = "", err = null, dur = 0, issues = [], distilled = null;
      try {
        const [raw, calls] = await E.planScript(env, p.request);
        script = raw.script;
        stage = calls[0].stage + (calls[0].reason ? ` (${calls[0].reason})` : "");
        const dc = calls.find((c) => c.stage.startsWith("distill"));
        distilled = dc ? dc.movements || dc.reason : null;
        const c = E._c(script, {});
        dur = c.duration_seconds;
        issues = c.report.issues || [];
      } catch (e) { err = String(e.message || e); }
      const problems = err ? [`error: ${err}`] : check(p, script);
      for (const i of issues) problems.push(`compile issue: ${i}`);
      results.push({ label: p.label, run: r, stage, distilled, script, duration: dur, problems, seconds: (Date.now() - t0) / 1000 });
    }
  }
  await Promise.all(Array.from({ length: Number(process.env.CONC || 6) }, worker));
  results.sort((a, b) => prompts.findIndex((p) => p.label === a.label) - prompts.findIndex((p) => p.label === b.label) || a.run - b.run);
  if (outArg) fs.writeFileSync(outArg, JSON.stringify(results, null, 1));
  let pass = 0;
  for (const p of prompts) {
    const rs = results.filter((x) => x.label === p.label);
    const ok = rs.filter((x) => !x.problems.length).length;
    pass += ok;
    console.log(`${ok === rs.length ? "PASS" : "FAIL"} ${ok}/${rs.length} ${p.label}`);
    for (const x of rs) if (x.problems.length) console.log(`   [${x.stage}] ${x.problems.join("; ")}\n     ${x.script.split("\n").join(" / ")}`);
  }
  console.log(`\n${pass}/${results.length} runs pass`);
}
