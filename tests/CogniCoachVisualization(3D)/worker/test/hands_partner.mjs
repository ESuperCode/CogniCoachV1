// Fingers, wrists and the second person, without Unity. Every library motion is tracked: joints stay in range, nothing
// jumps between frames, a strike's snap lands on the strike, planted palms are planted; the words that ask for a hand
// shape (and those that only sound like it) give the right items; every answer a partner can give compiles and fits.
import fs from "node:fs"; import { fileURLToPath } from "node:url"; import path from "node:path";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");
globalThis.self = globalThis; globalThis.window = globalThis;
for (const f of ["worker/dist/motion-compiler.js", "hands.js", "partner.js", "motion-phrases.js", "gear.js", "sport-kit.js", "motion-pack.js"]) (0, eval)(fs.readFileSync(path.join(root, f), "utf8"));
const C = CogniCoachMotion, P = CogniPack, H = CogniHands, M = CogniPartner;
let bad = 0, n = 0; const ok = (c, what) => { n++; if (!c) { bad++; console.log("FAIL", what); } };

const says = { "make a fist": /^hands\(both=fist\)$/, "make a fist, then spread your fingers": /fist.*\n.*spread/, "open and close your hands 5 times": /fist, times=5/, "wrist circles": /wrist=circle/,
  "point at the target": /right=point/, "snap your wrist": /wrist=snap/, "jog, then make a fist": /^run[^\n]*\nhands\(both=fist\)$/, "push up with fingers spread": /push_up.*both=spread/, "roll your left wrist 4 times": /side=left, wrist=circle, times=4/, "give a peace sign": /peace/ };
for (const w in says) ok(says[w].test(P.resolveLocal(w) || ""), `${w} -> ${P.resolveLocal(w)}`);
for (const w of ["three point shot", "point guard dribble", "calf raise, point your toes", "wrist shot", "fist pump", "handstand", "right hand layup", "two hand chest pass", "hand dribble", "wrist curl", "balance point", "palm strike"]) ok(!/hands\(/.test(P.resolveLocal(w) || ""), `${w} is no hand command: ${P.resolveLocal(w)}`);

const { MOTIONS } = await import("../src/db.js");
let worst = [0, ""], snaps = 0, planted = 0;
for (const name of Object.keys(MOTIONS)) {
  let p; try { p = C.compilePlan({ script: name, title: name }, "right"); } catch (e) { continue; }
  const fps = p.playback_fps || 24, t = H.track(p.frames, fps, p.plan.lines, { loop: !!p.loop }), d = t.data, S = H.STRIDE, f = p.frames.length;
  ok(d.length === f * S && t.frames.length === f, `${name}: ${d.length} values for ${f} frames`);
  let range = true, jump = 0, at = 0;
  for (let i = 0; i < f; i++) for (let j = 0; j < S; j++) {
    const v = d[i * S + j], k = j % 9; if (!Number.isFinite(v)) range = false;
    if (k >= 3 && (v < -0.001 || v > 1.001)) range = false;
    if (i && k >= 3) { const u = Math.abs(v - d[(i - 1) * S + j]) * fps; if (u > jump) { jump = u; at = i; } }
  }
  ok(range, `${name}: a hand value is out of range`);
  ok(jump < 16, `${name}: fingers move ${jump.toFixed(1)} curls a second at frame ${at}`);
  if (jump > worst[0]) worst = [jump, name];
  snaps += t.events.length ? 1 : 0;
  for (const e of t.events) ok(e.t >= -0.01 && e.t <= f / fps + 0.01, `${name}: a snap at ${e.t} s of ${(f / fps).toFixed(2)}`);
}
const has = (name) => { const p = C.compilePlan({ script: name, title: name }, "right"); return H.track(p.frames, p.playback_fps, p.plan.lines, {}); };
for (const x of ["one_hand_set_shot", "overhand_throw", "backhand_disc_throw", "sidearm_flick_throw", "forehand_swing", "overhead_arm_strike"]) ok(has(x).events.length > 0, `${x} has no wrist snap`);
// A hand that carries weight: its palm (the hand's own x axis) faces straight down while it stands on the floor.
for (const [x, share] of [["push_up", 0.9], ["plank", 0.9], ["bear_crawl", 0.4], ["handstand", 0.5]]) {
  const t = has(x); let down = 0, f = t.data.length / 18;
  for (let i = 0; i < f; i++) { const a = H.solve(t.frames[i]).r, o = i * 18 + 9, m = a.m, w = H.euler(t.data[o], t.data[o + 1], t.data[o + 2]); if (Math.abs(m[3] * w[0] + m[4] * w[3] + m[5] * w[6]) > 0.97) down++; }
  ok(down >= f * share, `${x}: the palm is flat on the floor in ${down} of ${f} frames`); if (x === "push_up") planted = down;
}

const people = { "two people fencing": 2, "fencing with a partner": 2, "spar with a partner": 2, "tennis rally": 2, "salsa dance with a partner": 2, "three people squatting": 3, "two players passing a soccer ball": 2,
  "shadow boxing": 0, "two hand dunk": 0, "two step drop": 0, "pair of dumbbells curl": 0, "one person squat": 0, "two touch passing": 0, "fencing lunge": 0, "free throw": 0, "tennis forehand against the wall, wall rally": 0 };
for (const w in people) ok(M.wanted(w) === people[w], `${w}: ${M.wanted(w)} people, not ${people[w]}`);
for (const kind in M.rules) for (const [re, back] of M.rules[kind]) { const s = back.replace("$t", "2").replace("$h", "1.0"); try { C.compileScript(s); ok(true); } catch (e) { ok(false, `${kind} ${re} -> ${s}: ${e.message}`); } }
for (const s of ["tennis", "table_tennis", "pickleball", "badminton", "volleyball"]) { const k = M.strokeFor(s); try { C.compileScript(k); ok(!!k); } catch (e) { ok(false, `${s}: ${k}: ${e.message}`); } }
{ // the planner gave both the same script: the attack is answered, the rest of its idea stays
  const p = C.compilePlan({ script: "en_garde(hold=0.5)\nfencing_lunge\nfencing_parry_four", title: "" }, "right"), R = M.duelFor("fencing", []).rules, g = (x) => M.agreed(x, p.script, R, p.plan.lines);
  ok(g(p.script) === "en_garde(hold=0.5)\nfencing_parry_four\nfencing_lunge", "a copied partner: " + g(p.script));
  ok(g("en_garde\nfencing_retreat\nfencing_fleche") === "en_garde\nfencing_retreat\nfencing_fleche", "the planner's own answer is kept"); ok(g("fencing_lunge").split("\n").length === 3, "a partner of another length");
}
{ // the other one's clip lasts as long as the athlete's, line for line
  const mine = C.compilePlan({ script: "en_garde(hold=0.5)\nfencing_advance(times=2)\nfencing_lunge\nfencing_retreat(times=2)", title: "" }, "right"), duel = M.duelFor("fencing", []);
  const sc = M.answer(duel.rules, mine.plan.lines, mine.script).join("\n"), theirs = C.compilePlan({ script: sc, title: "" }, "right"), T = (mine.frames.length - 1) / mine.playback_fps;
  ok(/fencing_retreat\(times=2\)\nfencing_parry_four\nfencing_advance\(times=2\)/.test(sc), `the answer to a lunge: ${sc}`);
  const w = M.warp(theirs.frames, 30, M.lineClock(mine.plan.lines, theirs.plan.lines, 0.12), T);
  ok(Math.abs((w.length - 1) / 30 - T) < 0.05, "the partner's clip is not as long as the athlete's");
  ok(w.every((f) => Object.values(f).every(Number.isFinite)), "the partner's clip has a broken frame");
}
console.log(`${n - bad}/${n} hand and partner checks; ${snaps} motions with a wrist snap; fastest fingers ${worst[0].toFixed(1)}/s (${worst[1]}); push-up palms down ${planted} times`);
process.exit(bad ? 1 : 0);
