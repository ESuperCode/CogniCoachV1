// Text -> motion script -> frames. A port of the script pipeline in motion_engine.py:
// instant phrases, request-specific catalog retrieval, ONE gpt-5.6-luna call, then the compiler.
import { ALIASES, CATALOG, ENGINE_DATA_VERSION, MOTIONS, MOTION_NAMES, NAME_ALIASES, RECIPES, sportsNamed } from "./db.js";
import { compileScript, ScriptError } from "./script.js";
import { sportFamilies, sportGate } from "./sport_gate.js";

export const ENGINE_VERSION = `${ENGINE_DATA_VERSION}-worker11`;
export const VIEWS = ["front", "side", "three_quarter", "back"];
// Only the cheap text model - deliberately not configurable.
export const MODEL = "gpt-5.6-luna";
const SPARSE_EPS_DEG = 0.05;

const obj = (props) => ({ type: "object", properties: props, required: Object.keys(props), additionalProperties: false });
const SCRIPT_SCHEMA = obj({
  canonical_name: { type: "string" },
  steps: { type: "array", items: { type: "string" } },
  title: { type: "string" },
  script: { type: "string" },
  // what a second person does, when there is one ("" otherwise)
  partner_script: { type: "string" },
  camera_view: { type: "string", enum: VIEWS },
  // Where and how the ball / projectile travels (the viewer plans the exact flight from it).
  trajectory: obj({
    applies: { type: "boolean" },
    target_side: { type: "number" },
    target_height: { type: "number" },
    distance_m: { type: "number" },
    speed: { type: "string", enum: ["soft", "medium", "hard", "max"] },
    arc: { type: "string", enum: ["flat", "normal", "high", "lob"] },
    curve: { type: "number" },
    spin: { type: "string", enum: ["none", "topspin", "backspin", "sidespin", "knuckle"] },
  }),
  // Last on purpose: the answer streams, and everything the animation needs is there before the cues are.
  what_happens: { type: "array", items: { type: "string" } },
});
const PLAN_END = /,\s*"what_happens"\s*:/;

// ---------------------------------------------------------------------------
// Retrieval: recipes and the per-request catalog
// ---------------------------------------------------------------------------
const STOP = new Set(["the", "and", "then", "with", "into", "from", "for", "a", "an", "of", "to", "on", "in", "at", "your", "do",
  "does", "drill", "player", "athlete", "takes", "while", "after", "before"]);
const rstripS = (w) => w.replace(/s+$/, "");
const alphaWords = (text) => text.toLowerCase().match(/[a-z]+/g) || [];
const contentWords = (text) => new Set(alphaWords(text).filter((w) => !STOP.has(w) && w.length > 2).map(rstripS));
const overlap = (a, b) => { let n = 0; for (const x of a) if (b.has(x)) n++; return n; };

// Python tuple ordering for (number, number, string) sorted in reverse.
const cmpDesc = (a, b) => {
  for (let i = 0; i < a.length; i++) {
    if (a[i] === b[i]) continue;
    return a[i] < b[i] ? 1 : -1;
  }
  return 0;
};

const RECIPE_INDEX = RECIPES.map(([sport, phrase, script, id]) => ({
  id,
  pw: contentWords(phrase),
  sw: new Set(alphaWords(sport).map(rstripS)),
  sport: sport.split(" ")[0].toLowerCase(),
  phrase,
  script,
  line: `${sport.split(" ")[0].toLowerCase()} ${phrase}: ${script.replace(/\n/g, " / ")}`,
}));

export function relevantRecipes(text, n = 8) {
  const words = contentWords(text), here = new Set(sportsNamed(text).map((s) => s.id));
  const scored = [];
  for (const r of RECIPE_INDEX) {
    if (r.id && !here.has(r.id)) continue;                      // a sport's own move: only for that sport
    const score = 2 * overlap(words, r.pw) + (r.id ? 2 : overlap(words, r.sw));
    if (score >= 2) scored.push([score, -r.pw.size, r.line]);
  }
  scored.sort(cmpDesc);
  return scored.slice(0, n).map((x) => x[2]);
}

const CORE = 30;
const CATALOG_N = 70;
const CORE_EXTRA = ["seated", "sit_on_bench", "lie_on_back", "lie_face_down", "kneel", "half_kneel", "table_top", "stride_step",
  "crossover_step", "cutting_step", "stop_and_stick", "catch", "overhand_throw", "chest_pass", "balance_point"];
const stems = (text) => new Set(alphaWords(text).filter((w) => !STOP.has(w) && w.length > 2).map((w) => rstripS(w).slice(0, 6)));
const CORE_NAMES = MOTION_NAMES.slice(0, CORE);
const CORE_SET = new Set(CORE_NAMES);
let catIndex = null;

export function catalogIndex() {
  if (catIndex) return catIndex;
  const used = new Map(MOTION_NAMES.map((n) => [n, new Set()]));
  for (const [phrase, script] of ALIASES) {
    const st = stems(phrase);
    for (const name of new Set(script.match(/[a-z_0-9]+/g) || [])) {
      if (used.has(name)) for (const s of st) used.get(name).add(s);
    }
  }
  catIndex = MOTION_NAMES.map((name) => [name, stems(name.replace(/_/g, " ")), used.get(name), stems(MOTIONS[name].comment)]);
  return catIndex;
}

export function relevantCatalog(request, n = CATALOG_N) {
  const index = catalogIndex();
  const names = [...CORE_NAMES, ...CORE_EXTRA.filter((x) => x in MOTIONS && !CORE_SET.has(x))];
  if (!request) return MOTION_NAMES.map((nm) => CATALOG[nm]).join("\n");
  const q = stems(request);
  const hinted = new Set();
  for (const h of relevantRecipes(request)) {
    const tail = h.includes(":") ? h.slice(h.indexOf(":") + 1) : h;
    for (const w of tail.match(/[a-z_0-9]+/g) || []) if (w in CATALOG) hinted.add(w);
  }
  const have = new Set(names);
  // Everything in the library of the sport the request names.
  for (const s of sportsNamed(request)) for (const nm of s.use) if (!have.has(nm) && nm in CATALOG) { have.add(nm); names.push(nm); }
  const scored = [];
  for (const [name, nw, aw, cw] of index) {
    const sc = 3 * overlap(q, nw) + 2 * overlap(q, aw) + overlap(q, cw) + (hinted.has(name) ? 4 : 0);
    if (sc > 0 && !have.has(name)) scored.push([sc, -name.length, name]);
  }
  scored.sort(cmpDesc);
  names.push(...scored.slice(0, n).map((x) => x[2]));
  const rw = new Set(alphaWords(request.replace(/-/g, " ")));
  const named = MOTION_NAMES.filter((nm) => nm.length > 3 && nm.split("_").every((p) => rw.has(p)) && !CORE_SET.has(nm) &&
    nm.split("_").length >= 2);
  if (named.length) {
    const namedSet = new Set(named);
    return "Motions NAMED in the request - use them for those steps:\n" + named.map((nm) => CATALOG[nm]).join("\n") +
      "\n\nOther motions:\n" + names.filter((nm) => !namedSet.has(nm)).map((nm) => CATALOG[nm]).join("\n");
  }
  return names.map((nm) => CATALOG[nm]).join("\n");
}

export function scriptInstructions(request = "") {
  return `
You turn a coaching request into a short animation script for a 3D athlete, built from a database
of stored, high-quality motions. You decide WHAT the athlete does; the motions already know HOW.

Fill the fields in order:
1. canonical_name: the core movement or drill in 2-6 words.
2. steps: what the athlete does, in order, as 1-8 plain steps (e.g. "sprint forward", "touch the cone
   with the right hand", "backpedal to the start"). Drop story, setting and chatter.
3. title: the name of the drill in 2-6 words.
4. script: the steps written in the motion language below.
5. partner_script: "" unless a SECOND PERSON takes part (two people fencing, sparring with a partner, a rally,
   partner dance). Then: what that person does, in the same language and with the same number of lines, line k
   happening while line k of script does, as a real answer to it (a lunge is parried: fencing_parry_four; an
   advance is given ground: fencing_retreat; a jab is slipped), never a copy of script. "One lunges and the other parries":
   the lunge is in script, the parry in partner_script on the same line. script is always the first person's own part.
6. camera_view (side for forward/back motion and swimming, front for side-to-side motion,
   three_quarter otherwise), trajectory (see below).
7. what_happens: 2-5 short bullets describing what the animated athlete does, in order, in
   present tense, e.g. "Drives out of a crouched start", "Accelerates into an upright sprint". Describe
   the movement only: never instructions, form tips, effort levels or keep/stay/focus phrasing.

THE MOTION LANGUAGE
- Each line lists motions from the CATALOG: name or name(param=value, ...). Use ONLY exact catalog
  names. A FULL BODY motion needs nothing else on its line.
- Motions joined with + on ONE line play at the SAME time. The next line starts when the line before
  it ends (the engine blends between lines).
- Each motion drives only some body parts (listed in the catalog). Build a full-body skill by putting
  a lower-body motion (stance, fighting_stance, run, stride_step, jump ...) on the same line as an
  upper-body motion (forehand, guard, jab, shoot ...). Two motions that both DRIVE the same part
  cannot share a line; "soft" parts simply give way.
- Parts that nothing drives on a line keep their previous pose, but it is clearer to repeat held
  motions (e.g. fighting_stance + guard) on every line where they apply.
- Every motion also accepts: side=left (mirror it: shuffle(side=left) moves left, jab is already the
  left hand), speed=0.5..2, times=N (repeat), hold=seconds (hold the end), delay=seconds (start later
  than the rest of its line - e.g. jump + shoot(delay=0.35)).
- FINGERS AND WRISTS: every motion already moves them (grips, snaps, follow-throughs). Only when the request itself
  asks for a hand shape or a wrist movement, join hands(...) to the line with +:
  hands(both=fist|open|spread|flat|relaxed|point|thumbs_up|peace|ok|pinch|claw), hands(right=point, left=relaxed),
  hands(both=fist, times=4) opens and closes, hands(wrist=circle|snap|wave|back|bent|straight, times=3).
- Add " x3" at the end of a line to repeat the whole line. A final line "loop" makes the clip loop
  (continuous drills: running, swimming, skipping, shuffles).
- The athlete is right-handed (the engine mirrors everything for left-handers).
- LEFT AND RIGHT: a motion goes to the athlete's right or uses the right hand / leg unless its catalog
  line says otherwise (cutting_step cuts to the right, two_hand_side_pass passes to the left, jab and
  hook are the left hand). When a step names the other side (cut left, slide left, left leg, a left
  roundhouse, pass to the right), mirror that motion with side=left (slip uses direction=left); a
  motion already on the named side needs no side. A drill that goes one way and comes back (shuffle
  left, then back to the middle) uses the other side for the way back.
- Motions already contain their natural supporting action as SOFT parts: soccer_kick has calm balance
  arms, run pumps the arms, jump swings the arms, stance leans the trunk. Do NOT add an arm motion on
  top of a kick, run or jump unless the request needs a specific arm action (guard, dribble, shoot,
  carrying, hands high). Never add arms_out / arms_overhead just for balance.
- Many actions contain their own starting position (start_dive begins crouched on the block,
  sprint_start begins in the blocks, three_point_stance, catcher_crouch ...). Do not put a separate
  setup or "stand" line before or with them, and never put a pose on the same line as a motion that
  drives the same body parts.
- Start straight into the movement (a short ready stance is fine before a sport skill). When the
  request starts from a named position (goalkeeper set, fielding ready position, goalie stance, help-side
  stance, batting stance, two- or three-point stance), the first line is that pose. Never insert
  a pose from a different activity (no plank before swimming, no stance before a swim stroke).
- Use the fewest motions that show the request; usually 1-5 lines and under 8 seconds. For a drill
  that is not in the catalog, chain catalog motions that match its steps.
- Requests are often full drill descriptions from a training plan (distances, laps, sets, reps, rest,
  setup, coaching emphasis, why the drill helps). Animate ONE representative repetition: each distinct
  phase once, in the order described, with small counts (times=1-3). Never write out the full laps,
  sets, reps or rounds, never add rest or recovery holds over 1 second, never repeat the whole
  sequence (the viewer loops the clip) and skip equipment setup and the reasons it helps (what a partner does goes in partner_script).
  At most 8 lines and about 10 seconds.
- Phases that differ only in coaching emphasis ("focus on the catch", then "focus on breathing") are
  the same motion: show that motion once, not once per emphasis.
- Form and technique cues (hip drive, arm swing, knee drive, trunk bracing, posture, breathing, elbows
  at 90 degrees, quick feet) describe HOW the main movement is done, and the stored motions already
  have good form. Never turn a cue into its own motion: an "arm swing" cue in a sprint is the run's own
  arm action, never arm_swings. Rest, recovery and transitions are never animated (no stand or
  hands_on_hips lines for resting).
- ONE skill per line: never put two swings, strokes, throws, shots or passes on the same line, and never
  two leg or whole-body movements (no high_knees + run, no run + sprint_start). A skill motion already
  contains its whole stroke - set-up, contact, follow-through and finish (forehand_swing finishes over the
  left shoulder, jumping_overhead_serve has its own jump) - so never add a second swing or a finish pose
  for the follow-through. swing_top and swing_finish are only for two-hand club or bat swings (golf,
  baseball, cricket); low_two_hand_swing is only a golf club or stick swing.
- Racket sports (tennis, badminton, pickleball, squash, padel, table tennis) use the racket motions:
  forehand_swing, one_hand_backhand, two_hand_backhand, punch_volley, backhand_block, drop_shot (drop,
  dink, net shot), lob_shot (lob, lift), overhead_arm_strike (smash, overhead clear; with jump for a
  jump smash), underhand_serve (pickleball serve, badminton high serve). Never a golf, bat or stick swing.
- Choose motions by what the body does in THIS sport, not by shared words: a motion from another
  activity is wrong even if its name matches (crow_pose is a yoga pose, not a baseball crow hop; a
  swimming "catch" is part of the stroke, not a ball catch; guard is a boxing guard; chest_trap is a
  soccer chest control; arm_swings is only the warm-up exercise of opening and crossing the arms,
  never the arm swing of a run, approach or jump). Add an
  upper-body motion only when the step names a specific arm skill of the sport (a throw, a shot, a
  ball catch, a block, a punch, a swing).
- Match the described action exactly: a swimming push-off from the wall is streamline + a kick (not
  start_dive, which is a dive from the blocks); a crow hop before a throw is stride_step then
  overhand_throw; a volleyball approach is stride_step lines then jump + the arm swing; charging a
  ground ball is run, then low_scoop; contesting a shot is one_arm_up or arms_up_block (hands_target
  only calls for a pass); getting up from the ground is get_up_from_floor (never a push_up); a rugby
  or football sidestep is cutting_step; a football kick slide is pass_block_set then backpedal, and
  punching the hands into a blocker is push_block; tucking the ball and running is run + ball_carry;
  stride_step is only the stride of a throw, pitch, crow hop or approach (burst steps are run); a
  hurdle rhythm drill shows two hurdles with the run between them.

SETTING IS NOT MOTION: things the ball or athlete goes over, around or past (a wall of defenders, a net,
cones, a keeper, a bar) are scenery, never motions for the athlete (no defensive_wall in a free kick). Keep the
athlete's dominant side (right) unless the request names the other foot or hand.

TRAJECTORY (field "trajectory"): when the request has a ball, puck, shuttle or thrown object, describe its flight
so the viewer can animate it exactly; otherwise applies=false and neutral values.
- target_side: -1 = the athlete's far left of the target (goal, court, table), 0 = centre, 1 = far right.
  "top bins"/"top corner"/"upper 90" = target_height 0.95 and side +-0.9; "far post" for a right-footer is -0.85;
  "near post" 0.85; "down the line" 0.8; "cross-court" -0.8; "middle" 0.
- target_height: 0 = along the ground, 0.5 = mid height, 1 = just under the bar / top of the target.
- distance_m: how far it should travel when there is no target (0 = the skill's normal distance).
- speed: soft | medium | hard | max. arc: flat | normal | high | lob (chips, lobs, floaters are lob).
- curve: -1..1 sideways bend in the air (negative bends to the athlete's left; a right-footed inside curl is
  about -0.8, an outside-of-the-foot shot +0.7; 0 = straight).
- spin: topspin (dips), backspin (floats, holds up), sidespin (with curve), knuckle (no spin, wobbles), none.

Syntax examples:
stance(width=wide, depth=0.5) + ready_arms
stance(width=wide, depth=0.5) + forehand
run(pace=sprint, times=2)

The script field holds ONLY script lines: no notes, comments, explanations or invented names. If no
catalog motion fits a step, leave that step out or use the closest catalog motion. When the catalog has
a motion named for the requested skill (discus_spin, pole_vault, sit_spin, fencing_lunge ...), use it.

CATALOG - the basic building blocks plus the database motions that match this request
(name(params) [kind a=action c=cycle p=pose; body parts it drives] description):
${relevantCatalog(request)}
`.trim();
}

// ---------------------------------------------------------------------------
// Instant scripts without the model
// ---------------------------------------------------------------------------
const words3 = (text) => alphaWords(text).filter((w) => w.length > 2);
const FILLER = new Set(["basketball", "soccer", "football", "tennis", "baseball", "softball", "volleyball", "swimming",
  "swim", "cricket", "rugby", "golf", "hockey", "track", "a", "the", "proper", "basic", "simple",
  "technique", "drill", "practice", "form", "position", "from", "line", "on", "at", "in", "place",
  "during", "side", "underwater", "properly", "correctly", "how", "to", "do"]);
const titleCase = (s) => s.replace(/[A-Za-z]+/g, (w) => w[0].toUpperCase() + w.slice(1).toLowerCase());
const SIDE_VIEW = new Set(["freestyle", "breaststroke", "butterfly", "backstroke", "push_up", "plank", "mountain_climbers"]);

export function localScript(movement) {
  const text = words3(movement).join(" ");
  let alias = ALIASES.get(text) || ALIASES.get(text.replace(/s+$/, ""));
  if (!alias) {
    const words = text.split(" ").filter(Boolean);
    let bestKey = null, anyKey = null;
    for (const key of ALIASES.keys()) {
      const kw = key.split(/\s+/).filter(Boolean);
      if (kw.length < 2 || kw.length > words.length) continue;
      for (let i = 0; i <= words.length - kw.length; i++) {
        let eq = true;
        for (let j = 0; j < kw.length; j++) if (words[i + j] !== kw[j]) { eq = false; break; }
        if (!eq) continue;
        if (anyKey === null || kw.length > anyKey.split(/\s+/).filter(Boolean).length) anyKey = key;
        const extra = words.filter((w, j) => !(i <= j && j < i + kw.length));
        if (extra.filter((w) => !FILLER.has(w)).length <= 1 &&
          (bestKey === null || kw.length > bestKey.split(/\s+/).filter(Boolean).length)) bestKey = key;
      }
    }
    alias = bestKey ? ALIASES.get(bestKey) : undefined;
    if (!alias && anyKey) {
      return { canonical_name: anyKey, steps: [], title: movement.trim().slice(0, 60), coaching_cues: [],
        camera_view: "three_quarter", script: ALIASES.get(anyKey), exact: false };
    }
  }
  if (alias) {
    return { canonical_name: text, steps: [], title: titleCase(text), coaching_cues: [], camera_view: "three_quarter",
      script: alias, exact: true };
  }
  const textWords = text.split(" ").filter(Boolean);
  const textWordSet = new Set(textWords);
  let best = null, score = 0;
  for (const name of MOTION_NAMES) {
    const m = MOTIONS[name];
    const names = [name.replace(/_/g, " ")];
    if (names.includes(text)) { best = name; score = 99; break; }
    let sc = 0;
    for (const nm of names) {
      const nw = nm.split(/\s+/).filter(Boolean);
      const hits = nw.filter((w) => textWordSet.has(w) || text.includes(w.replace(/s+$/, ""))).length;
      sc = Math.max(sc, (3 * hits) / nw.length);
    }
    sc += (0.5 * overlap(new Set(words3(m.comment)), textWordSet)) / Math.max(3, textWords.length);
    if (sc > score) { best = name; score = sc; }
  }
  if (best === null || score < 1.5) return null;
  const m = MOTIONS[best];
  const lower = m.parts.some((p) => p === "right_leg" || p === "left_leg" || p === "body");
  const item = best + (m.kind === "cycle" ? "(times=2)" : "");
  let script;
  if (lower) script = item;
  else if (m.parts.some((p) => p === "right_arm" || p === "left_arm") && ["jab", "cross", "hook", "uppercut"].includes(best)) {
    script = `fighting_stance + guard\nfighting_stance + guard + ${item}`;
  } else {
    script = `stance(depth=0.3) + ready_arms\nstance(depth=0.3) + ${item}`;
  }
  return { canonical_name: best.replace(/_/g, " "), steps: [m.comment], title: titleCase(best.replace(/_/g, " ")),
    coaching_cues: [], camera_view: m.parts.length && m.parts.includes("body") && SIDE_VIEW.has(best) ? "side" : "three_quarter",
    script, exact: score >= 99 };
}

// ---------------------------------------------------------------------------
// The model call (OpenAI Responses API, structured output)
// ---------------------------------------------------------------------------
// early: a pattern. The answer is streamed and comes back as soon as what stands before the match is complete; the
// rest follows in meta.rest (a promise of the whole object).
export async function callModel(env, instructions, input, { effort, schema, name, maxTokens, timeoutMs, model, early }) {
  if (!env.OPENAI_API_KEY) {
    const e = new Error("OPENAI_API_KEY is not configured for the motion service.");
    e.status = 503;
    throw e;
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), Math.max(500, timeoutMs));
  const t0 = Date.now();
  let streaming = false;
  try {
    const resp = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      signal: ctrl.signal,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.OPENAI_API_KEY}` },
      body: JSON.stringify({
        model: model || MODEL,
        instructions,
        input,
        reasoning: { effort },
        store: false,
        text: { format: { type: "json_schema", name, strict: true, schema } },
        max_output_tokens: maxTokens,
        // the same instructions go to the same machine, where they are already read
        prompt_cache_key: `cognicoach-${name}`,
        ...(early ? { stream: true } : {}),
      }),
    });
    if (early && resp.ok && resp.body && /event-stream/.test(resp.headers.get("Content-Type") || "")) {
      const took = () => Math.round((Date.now() - t0) / 100) / 10;
      streaming = true;
      let gotPart, failPart;
      const part = new Promise((ok, no) => { gotPart = ok; failPart = no; });
      const rest = readStream(resp.body, early, (o) => gotPart(o)).finally(() => clearTimeout(timer));
      rest.then((r) => gotPart(r.object), failPart);
      const first = await part;
      const meta = { seconds: took(), input_tokens: null, output_tokens: null };
      Object.defineProperty(meta, "rest", { enumerable: false, value: rest.then((r) => {
        meta.full_seconds = took(); meta.input_tokens = r.usage.input_tokens ?? null; meta.output_tokens = r.usage.output_tokens ?? null;
        meta.cached_tokens = (r.usage.input_tokens_details || {}).cached_tokens ?? null;
        return r.object;
      }) });
      meta.rest.catch(() => {});
      return [first, meta];
    }
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(`OpenAI HTTP ${resp.status}: ${(data.error && data.error.message || "").slice(0, 160)}`);
    if (data.status === "incomplete") throw new Error(`Model output incomplete: ${JSON.stringify(data.incomplete_details)}`);
    let text = data.output_text || "";
    if (!text) {
      for (const item of data.output || []) {
        if (item.type !== "message") continue;
        for (const c of item.content || []) if (c.type === "output_text") text += c.text;
      }
    }
    const usage = data.usage || {};
    return [JSON.parse(text.trim()), { seconds: Math.round((Date.now() - t0) / 100) / 10,
      input_tokens: usage.input_tokens ?? null, output_tokens: usage.output_tokens ?? null }];
  } finally {
    if (!streaming) clearTimeout(timer);
  }
}

/** Reads a streamed answer. onPart gets the object made of everything before the first match of `early`. */
export async function readStream(body, early, onPart) {
  const reader = body.getReader(), dec = new TextDecoder();
  let buf = "", text = "", sent = false, usage = {}, done = false;
  const handle = (line) => {
    if (!line.startsWith("data:")) return;
    const raw = line.slice(5).trim();
    if (!raw || raw === "[DONE]") return;
    const ev = JSON.parse(raw);
    if (ev.type === "response.output_text.delta") {
      text += ev.delta;
      if (sent) return;
      const m = early.exec(text);
      if (!m) return;
      let o = null;
      try { o = JSON.parse(text.slice(0, m.index).trim() + "}"); } catch (e) { return; }
      sent = true; onPart(o);
    } else if (ev.type === "response.completed") { usage = ev.response && ev.response.usage || {}; done = true; }
    else if (ev.type === "response.incomplete") throw new Error("Model output incomplete");
    else if (ev.type === "response.failed" || ev.type === "error") throw new Error(`OpenAI stream: ${((ev.response && ev.response.error || ev).message || "failed").slice(0, 160)}`);
  };
  for (;;) {
    const r = await reader.read();
    if (r.done) break;
    buf += dec.decode(r.value, { stream: true });
    let at;
    while ((at = buf.indexOf("\n")) >= 0) { const l = buf.slice(0, at).replace(/\r$/, ""); buf = buf.slice(at + 1); handle(l); }
  }
  if (buf.trim()) handle(buf.trim());
  if (!done && !text) throw new Error("the model's answer broke off");
  return { object: JSON.parse(text.trim()), usage };
}

// Model scripts for long drill descriptions sometimes copy the plan's full counts (push_up(times=10),
// "x10", hold=30): the clip shows one representative rep and loops, so counts and holds are capped.
export function tidyModelScript(script) {
  return script
    .replace(/\btimes\s*=\s*(\d+)/g, (m, n) => (Number(n) > 3 ? "times=3" : m))
    // "times=0" draws nothing: the model meant once
    .replace(/,?\s*\btimes\s*=\s*0\b\s*,?/g, (m) => (/^,.*,$/.test(m.trim()) ? ", " : ""))
    .replace(/\bhold\s*=\s*(\d+(?:\.\d+)?)/g, (m, n) => (Number(n) > 1.5 ? "hold=1.5" : m))
    .replace(/(\s[x*]\s*)(\d+)\s*$/gm, (m, x, n) => (Number(n) > 3 ? `${x}3` : m))
    // "backpedal(times=2) loop": the loop keyword on a line of its own
    .replace(/^(.*\S)\s+loop\s*$/gm, "$1\nloop")
    // "run(pace=sprint) / long_jump": two lines the model wrote on one
    .replace(/\s+\/\s+(?=[a-z_][a-z0-9_]*(\(|\s|$))/gm, "\n")
    // "jump(height=low) (hold=0.2)": a second argument group joins the first; "stop_and_stick( )" has none
    .replace(/\(([^()]*)\)\s*\(([^()]*)\)/g, (m, a, b) => `(${[a, b].map((x) => x.trim().replace(/,\s*$/, "")).filter(Boolean).join(", ")})`)
    .replace(/\(\s*,?\s*\)/g, "")
    .replace(/,\s*\)/g, ")")
    // a repeat marker in the middle of a line ("grapevine x1 + clap") cannot be read: it repeats the line
    .split("\n").map((line) => {
      let n = 1;
      const t = line.replace(/\s+[x*]\s*(\d+)\s*(?=\+)/g, (m, k) => { n = Math.max(n, Number(k)); return " "; });
      if (t === line) return line;
      return n > 1 && !/\s[x*]\s*\d+\s*$/.test(t) ? `${t.trimEnd()} x${Math.min(n, 3)}` : t;
    }).join("\n");
}

const TWO_HAND_SWING = /\b(golf|club|clubs|tee|iron|driver|wedge|bunker|fairway|bat|bats|batting|batter|hitting|hitter|swings?|swinging|backswing|downswing|drives?|pull shot|cut shot|sweep shot)\b/;
const SQUAT_JUMP = /\b(squat jumps?|jump squats?|box jumps?)\b/;
const COMBAT = /\b(box|boxing|boxer|fight|fighting|fighter|kickbox\w*|martial|mma|muay|karate|taekwondo|sparring|shadow ?box\w*|punch\w*|guard|jabs?|uppercuts?|hooks?|combos?|heavy bag|double end|speed bag|slips?|parry|bob and weave|clinch|elbow strikes?|roundhouse|one two|1 2)\b/;
const YOGA = /\b(yoga|pose|poses|stretch\w*|flow|cool.?down|mobility|flexibility|salutation|vinyasa|pilates|balance hold|warrior (one|two|three|[123]|i{1,3})|lotus|cross.?legged|bound angle|half moon|asana|reverse warrior|crescent|reclined|downward dog|down dog)\b/;
// "go up strong with two hands" at the basket: a two-hand finish, not an outlet throw
const BAT_NO_CATCH = (t) => /\b(bat|batter\w*|batting|swing\w*|bunt\w*|slap\w*)\b/.test(t) && !/\b(catch\w*|receiv\w*|targets?|pass\w*|feed\w*)\b/.test(t);
const BATON = /\bbaton\b/;
// a pass the athlete makes, and one that only comes to them ("fire a one-timer as the pass arrives")
const OWN_PASS = /\b(push pass\w*|saucer\w*|(make|makes|making|hit|hits|send|sends|play|plays|give|gives|feed|feeds|dish|dishes|zip|zips|fire|fires|slide|slides) (a |the |it |your |another )?(\w+ )?pass\b|pass(es|ing)? (it|the (puck|ball)|back|across|ahead|up|to|along|off|out|forward))/;
const PASS_RECEIVED = /\b(the |a )?pass(es)? (arrives?|arriving|comes?|coming|is (played|coming)|from (a|your|the) (teammate|partner))\b|\b(receive|receives|receiving|catch|catches|catching|take|takes|taking|collect\w*|accept\w*) (the |a )?(\w+ )?pass\b/;
// "contest the shot": the shooter is the opponent
const CONTEST_SHOT = /\b(contest\w*|block\w*|challeng\w*|clos\w* out on|guard\w*|run\w* at|sprint\w* (at|toward|towards)) (the |a |his |her |their )?(shot|shooter|jumper)\b|\bthe shooter\b/;
const CONTEST_SHOT_G = new RegExp(CONTEST_SHOT.source, "g");
const HIGH_JUMP = /\b(high.?jump\w*|over the bar|fosbury|flop|crossbar)\b/;
const DANCE = /\b(danc\w*|salsa|waltz|ballet|jazz|hip.?hop|tango|ballroom|cha.?cha|bachata|merengue|foxtrot|swing dance|line dance|choreo\w*|moonwalk\w*)\b/;
const SIT_DOWN = /\bsit(s|ting)? (down|on (the )?(floor|ground|mat|grass))\b/;
const KEEPER = (t) => /\b(goal.?keep\w*|keeper|goalie)\b/.test(t) || (/\bsoccer\b/.test(t) && /\bcatch\w*/.test(t));
const ARMS_UP_BLOCK = /\b(block\w*|contest\w*|wall|hands? (up|high)|arms? (up|high|overhead)|jump ball|tip\w*|rebound\w*|deflect\w*|swat\w*|reject\w*|defend\w*|defens\w*|close.?out|stuff\w*|smother\w*|charge down|celebrat\w*|cheer\w*|rais\w*|reach\w*|both arms|star|jacks?|y pose|high v|touchdown|goal|line.?outs?|lifts?|lifter\w*|jumpers?|jump ball|win the ball)\b/;
const ARMS_UP_USE = (t) => (/\b(catch\w*|grab\w*|snag\w*|take (the|a) (high )?ball|mark)\b/.test(t) ? "two_hand_catch_high" : null);
const BACK_OFF = /\b(transition\w*|mov(e|es|ing)|drop(s|ping)?|get|gets|go|goes|come|comes|retreat\w*) back (off|away from|from) the net\b|\bback off the net\b/;
const OVERARM = /\b(overarm|over arm|overhand|one.?hand\w*|with one arm)\b/;
const BB_FINISH = (t) => /\bbasketball\b/.test(t) && /\b(go(es)? up|finish\w*|score\w*|lay\w*|power|put.?back|at the (rim|basket)|strong)\b/.test(t) && !/\b(outlet|throw\w*|inbound\w*|pass\w* (it )?(over|ahead|up ?court|down ?court))\b/.test(t);
// a rugby player on the ground places the ball back: no throw
const PLACE_BALL = (t) => /\b(place|places|placing|present\w*) (the ball|it)\b/.test(t);
const HEADER = /\b(head(s|ing)? (it|the ball|a ball|the cross|a cross|the clearance)|headers?)\b/;
const DRAG_BACK = /\b(drag(s|ging)? (the ball )?(behind|back|across)|cruyff)\b/;
const CHIP_SHOT = /\b(chip\w*|putting.style|bump.and.run|pitch(ing)? (shot|it)|short game)\b/;
const CLUB_SWING = /\b(golf|club|clubs|tee|iron|driver|wedge|bunker|fairway|chip|pitch shot|hockey|stick|hurling|hurley|camogie|shinty|croquet|slapshot|slap shot|scythe)\b/;

// Motions that only make sense in one context. The fast model sometimes picks them by a shared word
// ("crow hop" -> crow_pose, an approach's "arm swing" -> arm_swings); they stay only when the request
// itself calls for that context. A replacement (or null = drop) is used otherwise.
const ARMS_OUT_ASKED = /\b(arms?|hands) (out|wide|spread|out wide|out to the sides?|to the sides?)\b/;
// "run around your backhand" (to hit a forehand) is the only backhand the request names
const AROUND_BH = (t) => /\baround (your|the|his|her|their) backhands?\b/.test(t) && !/\bbackhand/.test(t.replace(/\baround (your|the|his|her|their) backhands?\b/g, ""));
const ARMS_UP_ASKED = /\b(overhead|above (your|the) head|over (your|the) head|arms? up|hands up|reach\w* up|high v|to the (sky|ceiling))\b/;
const CAUGHT_PASS = (k) => new RegExp(`\\b(catch\\w*|receiv\\w*|tak\\w*|get\\w*|collect\\w*|secur\\w*) (the|a|his|her|their|your teammate'?s?) ${k} pass`);
const THROWN_PASS = (k) => new RegExp(`\\b(throw\\w*|mak\\w*|giv\\w*|deliver\\w*|feed\\w*|send\\w*|hit\\w*|fir\\w*|zip\\w*) (a|the|it with a) ${k} pass|\\b${k} pass(es)? (it|the ball|back|to)\\b`);
// a ball caught above the head: the request says it is high
const HIGH_BALL = /\b(high\w*|overhead|above (your|the) head|over (your|the) head|lob\w*|rebound\w*|alley|tip\w*|leap\w*|jump(s|ing)? (up )?(to|and) (catch|grab|snag|win|meet|take)|marks?|lineout|kick.?offs?|punts?|fly balls?|pop.?ups?|in the air|aerial|up top|outlet|hail mary|deep ball|bomb|up and over)\b/;
const CHEST_CATCH = /\bcatcher|\bcatch(es|ing)? the pitch\b|\b(at|to) (chest|waist|stomach|belly) (height|level)\b|\bchest.?high\b|\binto (your|the) (chest|body|stomach|belly)\b|\bbasket catch/;
const CONTEXT_MOTIONS = {
  // "arm swing" is also the spike or jump arm action: the warm-up exercise needs a warm-up
  arm_swings: { ok: /\barm circles?\b|\b(warm.?ups?|loosen|mobility|dynamic)\b.*\barm swings?\b|\barm swings?\b.*\b(warm.?ups?|loosen|mobility|dynamic)\b/, use: null },
  goalkeeper_set: { ok: /\bgoal.?keep|\bkeeper\b|\bgoalie\b|\bsaves?\b/, use: null },
  tip_off_ready: { ok: /\btip.?off\b|\bjump ball\b|\btip.?in\b/, use: null },
  crow_pose: { ok: /\byoga\b|\bcrow pose\b/, use: (t) => (/\bcrow.?hop/.test(t) ? "stride_step" : null) },
  // a keeper catches the ball at the chest
  chest_trap: { ok: { test: (t) => /\bchest (trap|control)|\btrap\b.*\bchest\b|\bchest\b.*\b(soccer|football)\b|\b(soccer|football)\b.*\bchest\b|\b(on|off|with) (your|the) chest\b|\bchest (it|the ball)\b/.test(t)
    && !(KEEPER(t) && /\bcatch\w*/.test(t) && !/\b(trap\w*|control\w*|cushion\w*)\b/.test(t)) }, use: (t) => (KEEPER(t) ? "catch" : null) },
  guard: { ok: COMBAT, use: null },
  high_v: { ok: /\bcheer|\bhigh v\b/, use: null },
  // two-hand club / bat poses and the club swing: never in a racket sport (a tennis "finish over the
  // shoulder" is part of forehand_swing)
  swing_top: { ok: TWO_HAND_SWING, use: null },
  swing_finish: { ok: { test: (t) => TWO_HAND_SWING.test(t.replace(/\bswing(s|ing)? (your|the|both|each) legs?\b/g, "")) }, use: null },
  // a golf chip is a short stroke, not the full swing
  low_two_hand_swing: { ok: { test: (t) => CLUB_SWING.test(t) && !(CHIP_SHOT.test(t) && /\bgolf\b/.test(t) && !/\b(driver|drive|full swing|tee shot)\b/.test(t)) },
    use: (t) => (CHIP_SHOT.test(t) && /\bgolf\b/.test(t) ? "chip_swing" : null) },
  // the CrossFit wall ball shot; lacrosse "wall ball" is throwing and catching with the stick
  wall_ball: { ok: { test: (t) => /\b(medicine|med ball|crossfit|squat|thruster|wod)\b/.test(t) || (/\bwall ?balls?\b/.test(t) && !/\blacrosse|\bstick\b/.test(t)) }, use: (t) => (/\blacrosse|\bstick\b/.test(t) ? "overhand_throw" : null) },
  six_step: { ok: /\bbreak.?danc|\bb.?boy|\bsix.?step\b/, use: null },
  shoulder_stand: { ok: /\byoga\b|\bshoulder.?stand\b|\bcandle\b/, use: null },
  // the center snaps the ball; a quarterback "under center" takes the snap
  // the punter or quarterback catches the snap; the snapper is someone else
  center_snap: { ok: { test: (t) => /\b(snapper|snap(s|ping)? the ball|hikes? the ball|hiking the ball|center snaps?)\b/.test(t)
    || (/\blong.?snap\w*/.test(t) && !/\b(catch\w*|receiv\w*|tak\w*|field\w*|get\w*|secur\w*|handl\w*) (the |a )?(long )?snap\b/.test(t)) }, use: null },
  // a box step-up and the step-aerobics steps need a box, bench or step
  // the over-the-shoulder catch is for a ball dropping in from behind
  over_shoulder_catch: { ok: /\b(over (the|your) (shoulder|head)|deep|fades?|go route|streak|fly route|bomb|behind (you|your)|running away|downfield|post route|wheel route|corner route)\b/,
    use: (t) => (HIGH_BALL.test(t) && !CHEST_CATCH.test(t) ? "two_hand_catch_high" : "catch") },
  // gym and warm-up moves the model takes from a shared word ("pull your stick across your face", "circle behind
  // them on your knees", "push the ball out", "push back to your base")
  box_out: { ok: /\b(box(es|ing)? ?out|boxout|rebound\w*|shield\w*|hold\w* off|seal\w*|screen\w* (the|your) (man|opponent))\b/, use: null },
  face_pull: { ok: /\b(face.?pulls?|cable|band|rope|pull day|back day|rear delts?|upper back|posture|gym)\b/, use: null },
  knee_hug: { ok: /\b(knee hugs?|hug\w* (your|the|each|one) knees?|knees? to (your |the )?chest|warm\w*|stretch\w*|mobility|dynamic)\b/, use: null },
  hip_circles: { ok: /\b(hip circles?|circl\w* (your|the) hips|hips? (in )?circles?|warm\w*|mobility|loosen\w*|hula)\b/, use: null },
  prone_reach: { ok: /\b(prone|face.?down|on (your|the) (stomach|belly)|lie\w*|lying|superman|swimmers?|y.?raise|reach\w* (forward|out) on|slid\w*|pancake|head.?first)\b/, use: null },
  step_over: { ok: /\b(step.?overs?|scissors?|rainbow|tricks?|feint\w*|fake\w*|over the ball|around the ball|stepovers?|step (down|off|over)|box(?! jumps?)|hurdles?|cones?|ladder)\b/, use: null },
  push_block: { ok: { test: (t) => !/\bpush\w* (back|off|away) (to|toward|towards|into|from)\b/.test(t) || /\b(block\w*|lineman|linemen|punch\w* (your|the|both) hands|pass pro|shiver|engage\w*|hand fight\w*)\b/.test(t) },
    use: (t) => (/\bpush\w* back\b/.test(t) ? "backpedal" : null) },
  touch_low: { ok: /\b(touch\w*|tee\w*|tap\w* (the )?(floor|ground|line|cone|toes?)|reach\w* (down|low|to the (floor|ground))|pick\w* (it |the ball |the cone )?up|bend\w* down|scoop\w*|toes?)\b/, use: null },
  // the tackler has no ball: the ball carrier is the other player
  ball_carry: { ok: { test: (t) => !/\b(tackl\w*|ball carrier'?s?|wrap\w* (your )?arms)\b/.test(t) || /\b(carry\w*|tuck\w*|secure\w*|with the ball|ball in|run with|after the catch)\b/.test(t.replace(/\bball carrier'?s?\b/g, "")) }, use: null },
  // the punter's kick in American football is the punt, not the Australian drop punt
  drop_punt: { ok: { test: (t) => !/\b(punt\w*|punter|long snap\w*)\b/.test(t) || /\b(drop.?punt\w*|gaelic|aussie|afl|australian|footy)\b/.test(t) }, use: () => "punt_kick" },
  // the toss of a jump or overhead serve is not an underhand serve
  underhand_serve: { ok: { test: (t) => /\b(underhand|under.?arm)\b/.test(t) || !/\b(toss\w*|jump\w*|overhead|overhand)\b/.test(t) }, use: null },
  // "step up in the pocket" is a step forward, not the box step-up
  step_up: { ok: /^\s*step.?ups?\s*$|\b(box(?! jumps?)|bench|step-ups?|step ?ups|step.?ups? (onto|on to|on)|stairs?|platform|onto (a|the) step|(do|perform|alternat\w*|single.?leg|weighted|dumbbell|lateral) (a |\w+ )?step.?ups?)\b/,
    use: (t) => (/\bbox jumps?\b/.test(t) ? "box_jump" : null) },
  // three box jumps are jumps onto the box (unless another jump is asked for as well)
  jump: { ok: { test: (t) => !/\bbox jumps?\b/.test(t) || /\bjump(s|ing|ed)?\b/.test(t.replace(/\bbox jumps?\b/g, " ")) }, use: () => "box_jump" },
  // a forward jump; "jump to meet the ball" goes up
  broad_jump: { ok: /\b(broad|forward|ahead|as far|standing long|long jump\w*|frog\w*|bound\w*|leap\w*|distance|over (the|a) (line|cone|hurdle|bag|mini)|across|out)\b/, use: () => "jump" },
  hockey_stop: { ok: /\b(stop\w*|snow|brake|halt\w*|stops? and starts?)\b/, use: null },
  bicycle_crunch: { ok: /\b(bicycle\w*|criss.?cross|elbows? to (the |your )?(opposite )?knees?|cross.?body|oblique\w*|twist\w*|alternat\w*)\b/, use: () => "crunch" },
  roll_up: { ok: /\b(roll.?ups?|roll(s|ing)? (up|down)|pilates|teaser|sit.?ups?|spine|vertebra\w*|curl (up|down))\b/, use: null },
  reverse_lunge: { ok: /\b(reverse|step(s|ping)? back\w*|backward\w*|lunges? back|back lunges?|alternat\w*|both legs|each leg)\b/, use: () => "stand" },
  // a golf chip "with a putting-style stroke" is the chip
  putt: { ok: { test: (t) => !/\b(chip\w*|bump.and.run|pitch(ing)? shots?)\b/.test(t) || /\bputt(s|ed|er|ers)?\b|\bputting(?![ -]style)\b/.test(t) }, use: () => "chip_swing" },
  knee_up_step: { ok: /\b(aerobic|step class|on the step|onto the step|step platform|stepper)\b/, use: () => "knee_drive" },
  basic_step: { ok: /\b(aerobic|step class|on the step|onto the step|step platform|stepper)\b/, use: null },
  v_step: { ok: /\b(aerobic|step class|on the step|onto the step|step platform|stepper)\b/, use: null },
  repeater_step: { ok: /\b(aerobic|step class|on the step|onto the step|step platform|stepper)\b/, use: null },
  // a running long jump needs a runway or pit; "jump forward" is a standing broad jump
  long_jump: { ok: { test: (t) => /\b(long.?jump\w*|pit|sand|runway|run.?up|approach|triple jump)\b/.test(t) && !(HIGH_JUMP.test(t) && !/\blong.?jump/.test(t)) }, use: (t) => (HIGH_JUMP.test(t) ? "jump" : "broad_jump") },
  precision_jump_landing: { ok: /\b(parkour|precision)\b/, use: null },
  // a boxing stance only in combat sports; an "athletic stance" is stance
  fighting_stance: { ok: COMBAT, use: () => "stance" },
  // a crouched track start only when the request starts from a crouch or blocks
  // a lineman exploding off the ball charges into the block; the track start drives out into a sprint
  sprint_start: { ok: { test: (t) => /\b(sprint starts?|crouch\w*|blocks?|starting position|on your marks|three.point|four.point|falling starts?|block starts?|drive phase|low start|track start)\b/.test(t)
    && !/\b(blocker|pass rush\w*|rush\w*|lineman|linemen|off the ball|fire out|drive block\w*|engage\w*)\b/.test(t) },
    use: (t) => (/\b(blocker|pass rush\w*|rush\w*|lineman|linemen|off the ball|fire out|drive block\w*|engage\w*)\b/.test(t) ? "charge_from_crouch" : null) },
  // hands up as a passing target is not a high hand contesting a shot
  // (a batter's hands are on the bat: no target hands unless something is caught)
  hands_target: { ok: { test: (t) => !/\b(contest\w*|high hand|closeout|close out|hand up)\b/.test(t) && !BAT_NO_CATCH(t) }, use: (t) => (BAT_NO_CATCH(t) ? null : "one_arm_up") },
  overhead_two_hand_strike: { ok: /\b(kendo|axe|chop\w*|sledge\w*|hammer|wood|swords?|katana|two.?hand(ed)? strikes?)\b/, use: null },
  lateral_bound: { ok: /\b(bound\w*|skater|lateral jumps?|leap\w*|lateral hops?)\b/, use: null },
  kick_save: { ok: /\b(kick save|pad save|leg pad|stack the pads)\b/, use: null },
  kb_windmill: { ok: /\b(kettlebell|kb|dumbbell)\b/, use: null },
  // hands on hips is a rest, and rest is not animated
  // the barbell back squat holds a bar behind the neck: dumbbells or a front rack are a plain squat
  // a deadlift caught in the front rack is a clean
  // ("single-leg deadlifts" are the single-leg RDL)
  deadlift: { ok: { test: (t) => (!/\b(clean\w*|catch\w* (it |the bar )?(in|into) (a |the )?(front )?rack)\b/.test(t) || /\bdeadlifts?\b/.test(t))
    && !(/\b(single|one).?leg(ged)? (romanian )?deadlifts?\b/.test(t) && !/\bdeadlifts?\b/.test(t.replace(/\b(single|one).?leg(ged)? (romanian )?deadlifts?\b/g, " "))) },
    use: (t) => (/\b(single|one).?leg(ged)? (romanian )?deadlifts?\b/.test(t) ? "single_leg_rdl" : "power_clean") },
  // "sprint and poke check the puck carrier" is a stick poke, not a slapshot
  two_hand_ground_strike: { ok: { test: (t) => !/\bpoke.?check\w*/.test(t) || /\b(shoot\w*|shot|slap\w*|one.?tim\w*|blast\w*)\b/.test(t) }, use: () => null },
  // "land forward" after a karate kick: back to the fighting stance with the guard up, not a stop with the arms dropped
  stop_and_stick: { ok: { test: (t) => !/\b(karate|taekwondo|kickbox\w*|muay thai|boxing|boxer|mma|kung fu|fighting stance)\b/.test(t)
    || !/\bland(s|ing)? (it )?(forward|back|down|in front)\b/.test(t) || /\b(stop\w*|stick\w*|chop\w*|plant\w*|freez\w*|brak\w*|decelerat\w*)\b/.test(t) }, use: () => "fighting_stance" },
  arms_hang: { ok: { test: (t) => !/\b(karate|taekwondo|kickbox\w*|muay thai|boxing|boxer|mma|kung fu|fighting stance)\b/.test(t) || ARM_POSE_ASKED.arms_hang.test(t)
    || /\b(drop|lower) (your |the )?(hands|arms|guard)\b/.test(t) }, use: () => null },
  // "drop your hips under them and throw them over your shoulder" is the shoulder throw, not a hip throw
  hip_throw: { ok: { test: (t) => !/\b(shoulder throw|seoi|over (your|the|his|her|their) (right |left )?shoulder)\b/.test(t) || /\b(hip throw|o.?goshi|harai)\b/.test(t) }, use: () => null },
  // "sit up and do curls" is sitting up, not the sit-up exercise
  sit_up: { ok: { test: (t) => { const verb = /\bsit(s|ting)? up (and|then|straight|tall|on|onto|to|in|at|with)\b|\bsit(s|ting)? up\s*[,.;!]/g;
    return (!verb.test(t) || /\bsit.?ups?\b/.test(t.replace(verb, ""))) && (!SIT_DOWN.test(t) || /\bsit.?ups?\b/.test(t))
      && !(/\bv.?ups?\b/.test(t) && !/\bsit.?ups?\b/.test(t)); } },
    use: (t) => (SIT_DOWN.test(t) ? "seated" : null) },
  lie_on_back: { ok: { test: (t) => !SIT_DOWN.test(t) || /\b(lie|lies|lying|lay|lays|laying|on (your|the) back|supine|roll\w* (onto|on to|back))\b/.test(t) }, use: () => "seated" },
  back_squat: { ok: /\b(back squats?|barbell\w*|gym|leg day|squat rack|power rack|leg press|bar on (your |the )?(upper )?back|powerlift\w*|smith|high.?bar|low.?bar)\b/, use: () => "squat" },
  // the lineman's pass set: a quarterback "sets his feet" in a plain stance
  pass_block_set: { ok: { test: (t) => /\b(pass (pro|protection|block\w*|sets?)|kick.?slid\w*|block\w*|lineman|linemen|offensive line|o.?line|tackles?|guards?|punch\w*)\b/.test(t)
    && !(/\b(chip\w*|jam\w*)\b/.test(t) && !/\b(pass (pro|protection|block\w*|sets?)|kick.?slid\w*)\b/.test(t)) }, use: (t) => (/\b(chip\w*|jam\w*)\b/.test(t) ? "push_block" : "stance") },
  // the weightlifting push press needs a weight ("press coverage" is a football jam)
  push_press: { ok: { test: (t) => !/\b(football|receivers?|coverage|jam\w*|cornerback|line of scrimmage|wideout|dips)\b/.test(t) || /\b(push press\w*|barbell|dumbbells?|kettlebells?|weights?)\b/.test(t) },
    use: (t) => (/\bdips\b/.test(t) && !/\b(football|receivers?|coverage|jam\w*|cornerback|line of scrimmage|wideout)\b/.test(t) ? null : "push_block") },
  // a box jump is a jump up onto the box, not a box squat
  box_squat: { ok: /\bbox squats?\b/, use: (t) => (/\bbox jumps?\b/.test(t) ? "box_jump" : null) },
  // freestyle in a drill about another stroke needs the request to ask for it
  front_crawl: { ok: { test: (t) => !/\b(breaststroke|butterfly|backstroke|back crawl|sidestroke)\b/.test(t) || /\b(freestyle|front crawl|crawl stroke|roll(s|ing)? (over )?(onto|on to|to) (your|the) (front|stomach|belly|chest))\b/.test(t) }, use: null },
  // "turn around and walk back": walking forward the other way, not backpedalling
  backpedal: { ok: { test: (t) => !/\bturn(s|ing)? (all the way |back )?around (and|then|to) (walk|jog|run|go|head|come)\w* back\b/.test(t) || /\b(backpedal\w*|backwards?|back ?peddl\w*)\b/.test(t) }, use: () => "walk" },
  // a yoga forward fold is not a squat
  squat: { ok: { test: (t) => !(YOGA.test(t) && /\b(fold\w* (forward|down|over)|forward fold\w*|uttanasana)\b/.test(t)) || /\b(squat\w*|chair pose|malasana|garland)\b/.test(t) }, use: () => "standing_forward_fold" },
  // "fold forward" in a yoga flow is the forward fold, not a hamstring stretch
  hamstring_stretch: { ok: { test: (t) => !(YOGA.test(t) && /\b(fold\w* (forward|down|over)|forward fold\w*|uttanasana)\b/.test(t)) || /\bhamstring\w*/.test(t) }, use: () => "standing_forward_fold" },
  // the surfer's pop-up; a catcher or a sprawl "pops up" to the feet
  pop_up: { ok: { test: (t) => /\b(surf\w*|board\w*|paddl\w*|waves?|wakeboard\w*|bodyboard\w*|sup)\b/.test(t)
    || !/\b(catch\w*|crouch\w*|sprawl\w*|baseball|softball|wrestl\w*|mma|feet|fielder|squat\w*|ground|floor|burpees?)\b/.test(t) }, use: null },
  // a fielder throws one-handed overarm (a soccer throw-in, lineout or overhead pass is two-handed)
  two_hand_overhead_throw: { ok: { test: (t) => /\b(throw\w*|threw|pass\w*|outlet|slam\w*|toss\w*|heave\w*|hurl\w*|launch\w*|soccer|lineout|overhead)\b/.test(t) && (!/\b(cricket|baseball|softball|keeper|wicket\w*|fielder|fielding|bases?|infield\w*|outfield\w*|cutoff|cut.?off man)\b/.test(t)
    || /\b(two hands?|both hands|overhead|throw.?ins?|soccer|lineout)\b/.test(t)) && !(HEADER.test(t) && !/\bthrow\w*/.test(t)) && !BB_FINISH(t) && !PLACE_BALL(t)
    && !(OVERARM.test(t) && !/\b(two hands|both hands|throw.?ins?|lineout)\b/.test(t)) && !BATON.test(t) },
    use: (t) => (HEADER.test(t) && !/\bthrow\w*/.test(t) ? "head_strike" : BB_FINISH(t) ? "one_hand_set_shot" : PLACE_BALL(t) ? null
      : !/\b(throw\w*|threw|pass\w*|outlet|slam\w*|toss\w*|heave\w*|hurl\w*|launch\w*|soccer|lineout|overhead)\b/.test(t) ? null : BATON.test(t) ? "point" : OVERARM.test(t) && KEEPER(t) ? "goalkeeper_throw" : "overhand_throw") },
  // no ball thrown in a fight; a soccer keeper's overarm throw is the keeper's; a relay baton is handed forward
  overhand_throw: { ok: { test: (t) => !(COMBAT.test(t) && !/\b(ball|medicine|object)\b/.test(t)) && !(/\bsoccer\b/.test(t) && KEEPER(t)) && !BATON.test(t)
    // (a cricket bowler bowls: no throw unless one is asked)
    && !(/\bbowl(s|ing|er)?\b/.test(t) && /\bcricket\b/.test(t) && !/\b(throw\w*|threw|return it|fielding|field the)\b/.test(t))
    // ("pitch the ball underhand", "catch the screen pass", "catch the throw ... and tag the runner": no throw of one's own)
    && !(/\bunderhand\b/.test(t) && !/\b(overhand|overarm|throw\w* (it |the ball )?(deep|downfield|long|overhand|a spiral)|pitch\w* (the ball )?(to|toward) (the )?(plate|batter|home|catcher))\b/.test(t))
    && !(/\bfootball\b/.test(t) && /\bcatch\w* (the |a )?(screen |swing |flat |check.?down )?pass\b/.test(t) && !/\b(throw\w*|threw|quarterback|qb)\b/.test(t))
    && !(/\btag\w*/.test(t) && !/\b(throw\w*|threw)\b/.test(t.replace(/\b(catch\w*|receiv\w*|take\w*|field\w*) the throw\b|\bthrow from\b/g, "")))
    // (a discus, shot or hammer is thrown with its own move; a keeper breaks the stumps with the ball in the gloves)
    && !(/\b(discus|shot put|hammer throw)\b/.test(t) && !/\b(javelin|ball)\b/.test(t))
    && !(/\bcricket\b/.test(t) && /\b(stumps?|stumping|wicket ?keep\w*|keeper)\b/.test(t) && !/\b(throw\w*|threw|return it|bowl\w*)\b/.test(t))
    // (a lineout throw is two-handed over the head)
    && !(/\blineout\b/.test(t) && /\b(both hands|two hands|above your head|over your head|overhead)\b/.test(t) && !/\b(overhand|overarm|one.?hand\w*)\b/.test(t))
    // (a bunt is no throw: "catch the pitch on the bat, drop the bat and sprint to first")
    && !(/\bbunt\w*/.test(t) && !/\b(throw\w*|threw|field\w*|pitch(es|ing)? (to|the ball)|toss\w*)\b/.test(t)) },
    use: (t) => (BATON.test(t) ? "point" : /\bsoccer\b/.test(t) && KEEPER(t) ? "goalkeeper_throw" : null) },
  // the receiver's hand back; the outgoing runner reaching forward with the baton points it ahead
  relay_hand_back: { ok: { test: (t) => !/\b(reach\w* (your |the )?(arm|hand) (forward|out)|forward with the baton|pass(es|ing)? the baton (into|to|forward)|hand(s|ing)? (off |over )?the baton|give\w* the baton)\b/.test(t)
    || /\b(receiv\w*|incoming|hand back|palm up)\b/.test(t) }, use: () => "point" },
  // a press is not a basketball shot
  one_hand_set_shot: { ok: { test: (t) => !(/\bhook shots?\b/.test(t) && !/\b(jump shots?|jumpers?|set shots?|free throws?|pull.?ups?|three|fadeaway|bank)\b/.test(t)) && /\b(shoot\w*|shot|shots|pointers?|basketball|hoop|netball|jumpers?|free throws?|set shot|lay ?ups?|basket|rim|score|finish\w*|pull.?up|fadeaway|three|bank)\b/.test(t)
    && (!CONTEST_SHOT.test(t) || /\b(shoot\w*|shot|lay ?ups?|score|finish\w*|free throws?|pointers?|jumper)\b/.test(t.replace(CONTEST_SHOT_G, " "))) },
    use: (t) => (/\bpress(es)?\b/.test(t) ? "overhead_press" : CONTEST_SHOT.test(t) ? "arms_up_block" : null) },
  // the front rack holds a bar or bells (a javelin carried over the shoulder is not one)
  front_rack: { ok: /\b(bar|barbell|rack|yoke|carry|carries|sandbag|clean\w*|kettlebells?|dumbbells?|bells?|front squat\w*|thruster\w*|jerk\w*|weights?|press\w*|kb|db|wall ball\w*|goblet)\b/, use: null },
  // "bound sideways ... stick the landing on one leg" is the lateral bound, not hops in place
  single_leg_hop: { ok: { test: (t) => !/\bbound\w* (sideways|laterally|side to side|to (your|the) (left|right))\b|\blateral bounds?\b/.test(t) }, use: () => "lateral_bound" },
  // the yoga cobra, not a "Cobra Strike" drill's name
  cobra: { ok: { test: (t) => /\b(yoga|pilates|swan|stretch\w*|poses?|lie|lying|face down|prone|floor|mat|sun salut\w*|back ?bend\w*|upward dog|plank|chaturanga)\b/.test(t)
    || !/\b(strikes?|shots?|ball|kick\w*|punch\w*|soccer|football|basketball|hockey|boxing|mma|throw\w*|pass\w*)\b/.test(t) }, use: null },
  // a kettlebell swing needs a swing ("set the bell down" is a hinge)
  kettlebell_swing: { ok: /\b(swings?|swinging|kbs|russian|american|hip hinge power)\b/, use: (t) => (/\b(set|put|place|lower)\w* (the |your )?(bell|kettlebell|kb|weight|dumbbells?)( back)? down\b/.test(t) ? "hinge" : null) },
  // skater hops go side to side; "skip forward" is a skip
  skater_hop: { ok: /\b(skaters?|lateral\w*|side to side|sideways|bound\w*|speed skat\w*|hops?|hopping|leaps?|left|right)\b/,
    use: (t) => (/\bskip(s|ping)?\b/.test(t) && !/\b(rope|ropes)\b/.test(t) ? "a_skip" : null) },
  // the vertical bat swing is cricket's drive or a chop: a hockey stick strikes along the ice
  vertical_two_hand_swing: { ok: { test: (t) => !/\b(hockey|puck|slap ?shots?|floorball|bandy)\b/.test(t) }, use: () => "two_hand_ground_strike" },
  // a fighter's "switch your feet" is not the base runner's crossover step
  crossover_step: { ok: { test: (t) => (!COMBAT.test(t) || /\bcross ?over\b/.test(t)) && !(/\bchass/.test(t) && !/\bcross ?over\b/.test(t)) }, use: (t) => (/\bchass/.test(t) ? "chasse" : null) },
  // a dive needs a dive; "dig a hard-driven ball" is the forearm pass
  side_dive: { ok: /\b(div\w*|lay ?out\w*|full.?length|extension|pancake|saves?|sprawl\w*|launch\w*|fly|flying|throw yourself|go(es|ing)? to (the )?ground|hit(s|ting)? the (ground|deck|floor)|fall\w*|land\w* on (your|the) side|to ground)\b/, use: (t) => (/\bdig\w*\b/.test(t) ? "forearm_platform" : null) },
  // the defender's poach over the ball: not the ball carrier's
  jackal_position: { ok: /\b(jackal\w*|poach\w*|steal\w*|turnovers?|contest\w* (the |a )?(ruck|ball|breakdown)|counter.?ruck\w*|over the ball|pick (it |the ball )?up|ruck\w*|breakdown)\b/, use: null },
  // a held T with a stick, racket, bat or club in the hands drops it: only when asked
  arms_out: { ok: { test: (t) => !/\b(stick|sticks|racket|racquet|paddle|bat|club|puck|hockey|lacrosse|golf|tennis|badminton|squash|pickleball|cricket|baseball|softball)\b/.test(t) || ARMS_OUT_ASKED.test(t) || /\b(airplane|t.?pose|for balance|balance|signal\w*|umpire|referee|wides?|celebrat\w*)\b/.test(t) }, use: null },
  // the high-jump flop: only over a bar or when the request arches back
  back_arch_flight: { ok: /\b(high.?jump\w*|fosbury|flop\w*|over the bar|bar|arch\w*|limbo|back.?flip\w*|layout|lean\w* back)\b/, use: null },
  // a cut needs a change of direction; "run straight at the defender" is a run
  cutting_step: { ok: { test: (t) => /\b(cut\w*|plant\w*|side ?step\w*|juk\w*|dodg\w*|jink\w*|swerv\w*|change\w* (of )?direction|angle\w*|zig\w*|fake\w*|feint\w*|break\w*|step(s|ping)? (off|to|left|right|inside|outside)|slant|routes?|weav\w*|cones?|swim|pivot\w*|l.?drill|pro agility|shuttle|5.?10.?5|agility|footwork)\b/.test(t.replace(/\bthrow\w* (a |the )?(quick |short |deep )?slant|\bcut ?offs?\b( (man|men|relay|throw))?/g, "")) },
    use: (t) => (/\bturn(s|ing)? (to (your|the) )?(left|right|glove side|throwing side)\b/.test(t) ? "turn" : "run") },
  spinning_back_kick: { ok: { test: (t) => COMBAT.test(t) || (/\bback kicks?\b/.test(t) && !/\b(glute\w*|donkey|kickbacks?|cable|band|hip extension|quadruped|all fours)\b/.test(t)) }, use: null },
  // "slip to the left of a jab": the opponent's jab, slipped, not thrown
  jab: { ok: { test: (t) => !/\b(slip|parr|block|catch|duck|roll|avoid|evad|dodg)\w* (\w+ ){0,4}(a|the|his|her|their|an|your partner'?s?|your opponent'?s?) (incoming )?jabs?\b/.test(t)
    || (t.match(/\bjabs?\b/g) || []).length > 1 }, use: null },
  // a pivot turns the whole body: only when the request turns
  pivot_turn: { ok: { test: (t) => !(DANCE.test(t) && !/\bpivot\w*/.test(t)) && /\b(pivot\w*|turn\w*|spin\w*|rotat\w*|about.?face|reverse|180|360|face (the|your|away|back)|drop step|back to the basket|post\w*|open (your|the) hips|swivel)\b/
    .test(t.replace(/\b(spin|spiral|screw) pass\w*|\bspin(s|ning)? (on )?the ball\b|\bbackspin|\btopspin/g, "")) }, use: (t) => (DANCE.test(t) && /\b(turn\w*|spin\w*|360|circle)\b/.test(t) ? "turn" : null) },
  // a chip over the keeper is the only kick: "follow your shot in" runs after it
  instep_kick: { ok: { test: (t) => !(/\bjuggl\w*/.test(t) && !/\b(shoot\w*|strike|volley\w*|laces|drive|kick (it|the ball) (to|at|into))\b/.test(t)) && (!/\bchip\w*/.test(t) || /\b(laces|instep|strike|drive|blast|power\w*|volley\w*|shoot\w*|cross\w*|clear\w*|then shoot|a shot)\b/.test(t.replace(/\bchip shots?\b/g, ""))) }, use: null },
  back_extension: { ok: /\b(back extensions?|hip extensions?|hyper ?extensions?|roman chair|ghd|bench|extensions?)\b/, use: (t) => (/\bswan/.test(t) ? "cobra" : "superman") },
  // the nose tackle is a player, not a tackle
  form_tackle: { ok: { test: (t) => { const u = t.replace(/\b(nose|defensive|offensive|left|right|d|o) tackles?\b|\b(take|takes|taking|absorb\w*|ride|riding|into) (the |a )?(tackle|hit|contact)\b|\bget(s|ting)? tackled\b/g, "");
    return /\b(tackl\w*|wrap\w*|sack\w*|bring (him|her|them|the \w+) down)\b/.test(u) || u === t; } }, use: (t) => (/\bblock\w*/.test(t) ? "push_block" : null) },
  // "catch the punt", "punt return": nobody punts
  punt_kick: { ok: { test: (t) => /\b(punt|punts|punting|punted)\b/.test(t.replace(/\b(catch\w*|field\w*|receiv\w*|return\w*) (the |a )?punts?\b|\bpunt returns?\b/g, "")) || /\bkick\w*/.test(t) }, use: null },
  // a basketball pass is caught, never a rugby side pass
  two_hand_side_pass: { ok: { test: (t) => !(/\bbasketball\b/.test(t) && !/\b(side pass\w*|lateral\w*|pitch\w*|spin pass\w*|two.?hand\w* (side )?pass\w*)\b/.test(t)) }, use: (t) => (/\bcatch\w*/.test(t) ? "catch" : null) },
  // a head-first slide is no feet-first slide
  feet_first_slide: { ok: { test: (t) => !/\bhead.?first\b/.test(t) || /\bfeet.?first\b/.test(t) }, use: null },
  // a cricket sweep (reverse or not) is the sweep shot, not a level bat swing
  level_two_hand_swing: { ok: { test: (t) => !(/\bcricket\b/.test(t) && /\bsweep/.test(t) && !/\b(pull\w*|hook\w*|cut shot|slash\w*|swing\w*)\b/.test(t)) }, use: () => "sweep_shot" },
  // a lunge right after a slide tackle or dive was the model's way back up: "get up quickly"
  lunge: { ok: { test: (t) => /\blung\w*|\b(split|step\w*) (forward|back)\b/.test(t) || !/\b(slid\w* (in|tackle)|slide tackle|div(e|es|ing)|get(s|ting)? (back )?up)\b/.test(t) }, use: null },
  // "catch the pitch on the bat" (a bunt) catches nothing
  catch: { ok: { test: (t) => { const u = t.replace(/\bcatch\w* (the |a )?(pitch|ball) (on|with|off) (the |your )?bat\b/g, ""); return u === t || /\b(catch\w*|receiv\w*)\b/.test(u); } }, use: null },
  // a shuffle goes sideways: "move forward to the line" is a run in
  shuffle: { ok: { test: (t) => (!/\b(move|moves|moving|step|steps|stepping|walk|walks|walking|run|runs|running|jog\w*|go|goes|going|come|comes|coming|get|close|closing|roll|rolls|rolling|drive|drives|driving|cut|cuts|cutting) (\w+ ){0,2}(forward|up to|toward|towards|in to|into|to the (net|line|kitchen|front|basket|rim|hoop|goal))\b/.test(t)
    || /\b(shuffl\w*|slid\w*|sideways|side to side|lateral\w*|defens\w*|crab)\b/.test(t)
    || (/\b(left|right|across|along)\b/.test(t) && !/\b(loop\w*|(run|runs|running|sprint\w*|curl\w*|swing\w*|go|goes|going) (\w+ )?(around|round) (behind|the back)|around behind|wrap\w* around)\b/.test(t))) && !(BACK_OFF.test(t) && !/\b(shuffl\w*|slid\w*|sideways|lateral\w*)\b/.test(t))
    && !(/\bscrambl\w*/.test(t) && !/\b(shuffl\w*|slid\w*|sideways|lateral\w*)\b/.test(t))
    && !(/\b(run|runs|running|sprint\w*|jog\w*) (\w+ ){0,3}(to|toward|towards) (your|the) (left|right)\b/.test(t) && !/\b(shuffl\w*|slid\w*|sideways|lateral\w*|defens\w*|crab)\b/.test(t))
    && !(/\b(roll(s|ing)? out|rollout)\b/.test(t) && /\b(quarterback|qb|football|snap|pocket|center)\b/.test(t) && !/\b(shuffl\w*|slid\w*|sideways|lateral\w*)\b/.test(t)) },
    use: (t) => (BACK_OFF.test(t) ? "backpedal" : /\bwalk(s|ing)? (\w+ ){0,2}(forward|up to|toward|towards|in to|into|to the)\b/.test(t) ? "walk" : "run") },
  // the boxer's roll under a hook (not rolling the ball with the sole)
  // "field the bunt": the fielder picks up a bunted ball, nobody bunts
  bunt: { ok: { test: (t) => !/\bfield(s|ing)? (the |a )?bunts?\b/.test(t) || /\b(lay(s|ing)? down (a|the) bunt|bunt(s|ing)? (the ball|it|down)|square\w* (up )?to bunt|sacrifice bunt)\b/.test(t) }, use: null },
  // the ball handler comes off the screen; the screener sets it
  set_screen: { ok: { test: (t) => !/\b(off|use|uses|using|around) (of )?(the|a) (ball |high |side )?screens?\b/.test(t) || /\b(set|sets|setting) (a|the) (ball |high |side )?screen\b|\bscreener\b/.test(t) }, use: null },
  saucer_pass: { ok: { test: (t) => /\b(saucer\w*|lift\w*|flip\w*|over (the|a) stick)\b/.test(t) && (OWN_PASS.test(t) || !PASS_RECEIVED.test(t)) }, use: (t) => (OWN_PASS.test(t) ? "push_pass" : null) },
  push_pass: { ok: { test: (t) => OWN_PASS.test(t) || !PASS_RECEIVED.test(t) }, use: null },
  behind_back_dribble: { ok: /\b(behind[ -](the|your)[ -]back|wrap\w* (it |the ball )?(around|behind)|between the legs)\b/, use: () => "hand_dribble" },
  // a half volley is struck first time, without a trap
  foot_trap: { ok: { test: (t) => (/\b(trap\w*|receiv\w*|control\w*|settl\w*|first touch|cushion\w*|touch\w*|kill\w*|stop\w*|pass\w*|cross\w*|throw\w*|serve\w*|feed\w*|rebound\w*|bounce\w*|drop\w*|coming|comes|arriv\w*|toss\w*|wall|partner|coach|clearance|lob\w*|ball (to|at) you|rondo|possession|keep.?away|one.?two|give.?and.?go)\b/.test(t))
    && (!/\b(volley\w*|first time|one.?timers?|without (stopping|controlling|a touch|trapping))\b/.test(t)
    || /\b(trap\w*|receiv\w*|control\w*|settl\w*|first touch|cushion\w*|take (a|the|one|your) (first )?touch|touch (it|the ball)|kill\w*)\b/.test(t)) },
    // ("push the ball out to the left" with nothing coming in: a dribble touch)
    use: (t) => (/\b(volley\w*|first time|one.?timers?|without (stopping|controlling|a touch|trapping))\b/.test(t) ? null : "foot_dribble") },
  // "take two steps": walking steps, not a run
  run: { ok: { test: (t) => !/\b(take |walk(s|ing)? (in |forward |ahead |up )?)(a|one|two|three|four|five|a few|a couple of|\d) (small |short |quick |big )?steps?\b/.test(t)
    || /\b(run\w*|sprint\w*|jog\w*|dash\w*|race\w*|chas\w*|burst\w*|accelerat\w*|explod\w*|attack\w*|driv\w*|fast|quick\w*|hurry)\b/.test(t) }, use: () => "walk" },
  // the soccer block tackle is not a boxer's block
  block_tackle: { ok: { test: (t) => !COMBAT.test(t) || /\b(soccer|football|tackl\w*|ball)\b/.test(t) }, use: null },
  // "push off the wall on your back": a streamline on the back, not the backstroke
  back_crawl: { ok: /\b(backstroke|back ?crawl|back ?stroke|swim\w* on (your|the) back|kick\w* on (your|the) back|elementary)\b/, use: null },
  roll_under: { ok: { test: (t) => COMBAT.test(t) || !/\b(ball|sole|soccer|futsal|foot|feet)\b/.test(t) }, use: null },
  // "sit down on the floor": not on a bench
  sit_on_bench: { ok: { test: (t) => !SIT_DOWN.test(t) || /\b(bench\w*|box|boxes|chair\w*|seat|stool|ledge|step)\b/.test(t) }, use: () => "seated" },
  // the hockey one-timer is the full slap of the pass, not a wrist shot
  wrist_shot: { ok: { test: (t) => !/\bone.?timers?\b/.test(t) || /\b(wrist|snap) shots?\b/.test(t) }, use: () => "two_hand_ground_strike" },
  // a leg spinner is the spin delivery
  straight_arm_bowl: { ok: { test: (t) => !/\b(spinn\w*|spin (bowl\w*|delivery|deliveries)|leg.?(break|spin)\w*|off.?(break|spin)\w*|googl\w*|doosra|flight\w* (the|it))\b/.test(t) }, use: () => "spin_bowl" },
  // a serve is not a forehand ("brush up the back of the ball to hit a kick serve")
  forehand_swing: { ok: { test: (t) => !/\bserv(e|es|ing)\b/.test(t) || /\b(forehand\w*|groundstroke\w*|return\w*|rally\w*|drive\w*|swing\w*|dink\w*)\b/.test(t) }, use: null },
  // a badminton backhand clear is the backhand, not the overhead strike
  overhead_arm_strike: { ok: { test: (t) => !/\bbackhand\b/.test(t) || /\b(overhead|smash\w*|serv\w*|spik\w*|over (your|the) head|jump\w*|forehand\w*|attack\w*|hit(s|ting)? (it )?down)\b/.test(t) }, use: () => "one_hand_backhand" },
  // a one-timer fires the pass without stopping it: no stickhandling first
  stickhandling: { ok: { test: (t) => !/\b(one.?timers?|without stopping)\b/.test(t) || /\b(stickhandl\w*|dribbl\w*|carr(y|ies|ying)|handl\w*|deke\w*|toe drag\w*|puck control)\b/.test(t) }, use: null },
  // a scoop needs a ball on the ground
  low_scoop: { ok: /\b(scoop\w*|pick\w* (it |the ball |the puck )?up|ground ?balls?|grounders?|field\w*|loose ball|fumble\w*|low ball|digs?|digging|retriev\w*|collect\w*|gather\w*|bunt|roller|short.?hop|smother\w*|barrier)\b/, use: null },
  // the soccer outside-foot flick needs a ball; "plant your outside foot and cut" is a cut
  outside_foot_flick: { ok: { test: (t) => !(/\bslid\w* (in|tackle)|\bslide tackle/.test(t) && !/\b(flick\w*|outside of (your|the) (foot|boot))\b/.test(t)) && /\b(flick\w*|ball|pass\w*|outside of (your|the) (foot|boot)|outside.?foot (pass|kick|flick|touch|cut)|dribbl\w*|touch\w*)\b/.test(t) && !(DRAG_BACK.test(t) && !/\boutside\b/.test(t)) },
    use: (t) => (DRAG_BACK.test(t) ? "drag_back_turn" : /\bslid\w* (in|tackle)|\bslide tackle/.test(t) ? null : "cutting_step") },
  // the wrestler's sprawl defends a shot: not a step of the shooter's own takedown
  sprawl: { ok: /\b(sprawl\w*|burpees?|defend\w* (the|a|his|her|their|an|your opponent'?s?) (\w+ )?(shot|takedown)|stuff\w* (the|a) (shot|takedown)|hips? (down|back) (to|on) the (mat|floor))\b/, use: null },
  // arms up to block or contest; "catch the high ball above your head" is a catch
  // ("jump up with both arms extended to catch the ball in the lineout" is the catch, not a block)
  arms_up_block: { ok: { test: (t) => !/\bin the dirt\b|\bblock\w* (the ball |it )?with (your|the) (body|chest)\b/.test(t) && ARMS_UP_BLOCK.test(t)
    && !(ARMS_UP_USE(t) && !/\b(block\w*|contest\w*|tip\w*|deflect\w*|swat\w*|reject\w*|close.?out|stuff\w*|smother\w*|charge down|defend\w*)\b/.test(t)) }, use: (t) => (/\bin the dirt\b/.test(t) ? null : ARMS_UP_USE(t)) },
  // a turn needs the request to turn or come back (a rugby spin pass spins the ball)
  // "twist your body" alone turns the trunk, not the feet
  turn: { ok: { test: (t) => /\b(turn\w*|spin\w*|pivot\w*|rotat\w*|around|about.?face|180|360|fac(e|es|ing)|back|return\w*|shuttle|change\w* direction|reverse|open (your|the) hips|swivel|wall)\b/
    .test(t.replace(/\b(spin|spiral|screw) pass\w*|\bspin(s|ning)? (on )?the ball\b|\bbackspin|\btopspin/g, "")) || (/\btwist\w*/.test(t) && !/\btwist(s|ing)? (your )?(body|torso|upper body|trunk|shoulders|chest)\b/.test(t)) },
    use: (t) => (/\btwist(s|ing)? (your )?(body|torso|upper body|trunk|shoulders|chest)\b/.test(t) ? "torso_twist" : null) },
  // a golf waggle is a small club movement, not a trunk twist
  torso_twist: { ok: { test: (t) => !/\bwaggl\w*/.test(t) || /\b(twist\w*|rotat\w*)\b/.test(t) }, use: null },
  // a spin move needs a spin (or a roll dodge) in the request
  // a wrestler's "spin behind" circles on the knees: not a standing spin
  // (a dancer's "quick spin to the right" is a turn on the spot, not a ball carrier's spin move)
  spin_move: { ok: { test: (t) => /\b(spin\w*|roll(s|ing)? (back|dodge|off)|roll dodges?|360|whirl\w*|reverse pivot)\b/.test(t.replace(/\bspin(s|ning)? (behind|around (them|him|her|your (opponent|partner)))\b/g, ""))
    && !(DANCE.test(t) && !/\bspin moves?\b/.test(t))
    // (a Pilates "roll back down" rolls the spine to the mat)
    && !(/\b(pilates|yoga|mat|lie on your back|lying on your back)\b/.test(t) && !/\b(spin\w*|360|whirl\w*)\b/.test(t)) }, use: (t) => (DANCE.test(t) ? "turn" : null) },
  // a badminton or squash backhand is one-handed
  two_hand_backhand: { ok: { test: (t) => !AROUND_BH(t) && (!/\b(badminton|shuttle\w*|birdie|squash)\b/.test(t) || /\btwo.?hand\w* backhand/.test(t)) }, use: (t) => (AROUND_BH(t) ? null : "one_hand_backhand") },
  one_hand_backhand: { ok: { test: (t) => !AROUND_BH(t) }, use: null },
  slice_backhand: { ok: { test: (t) => !AROUND_BH(t) }, use: null },
  // a tennis unit turn is no dance turn
  unit_turn_right: { ok: { test: (t) => !DANCE.test(t) || /\bunit turn/.test(t) }, use: () => "turn" },
  unit_turn_left: { ok: { test: (t) => !DANCE.test(t) || /\bunit turn/.test(t) }, use: () => "turn" },
  // bar dips are not bench dips; a jump back up to the bar is no serve
  bench_dip: { ok: /\b(bench\w*|chairs?|box\w*|step|couch|sofa|ledge|seat|tricep\w*)\b/, use: (t) => (/\bdips?\b/.test(t) ? "dips" : null) },
  // ("set the ball overhead to the outside hitter" is a set, not a serve)
  jumping_overhead_serve: { ok: { test: (t) => /\b(serv\w*|tennis|volleyball|pickleball|badminton|racket|racquet|spike\w*|squash)\b/.test(t)
    && !(/\bset(s|ting)? (it|the ball)\b/.test(t) && !/\b(serv\w*|spike\w*|smash\w*|attack\w*|hit(s|ting)?|kill\w*)\b/.test(t)) }, use: (t) => (/\bjump/.test(t) ? "jump" : null) },
  // "finish on your toes" is not the cheer jump
  toe_touch_jump: { ok: /\b(toe.?touch\w*|cheer\w*|herkie\w*|pike jumps?|straddle jumps?)\b/, use: null },
  // the pitcher's balance point (leg lift); a catcher pops straight up to throw
  balance_point: { ok: /\b(pitcher|pitching|windup|wind up|balance point|leg lift|knee lift|mound|rubber|deliver\w*|bowl\w*|single.?leg balance|balance on one)\b/, use: null },
  hands_on_hips: { ok: /\b(hands? on (your |the )?hips|akimbo|hip circles?)\b/, use: null },
  // the warm-up leg swings, not a touch on the ball or a kick's back swing
  leg_swing: { ok: /\b(leg swings?|swing (your|the|each) legs?|warm.?ups?|dynamic|mobility|loosen\w*|hip opener\w*)\b/, use: null },
  lateral_leg_swing: { ok: /\b(leg swings?|swing (your|the|each) legs?|warm.?ups?|dynamic|mobility|loosen\w*|hip opener\w*)\b/, use: null },
  // a push-up, burpee or roll only when the request asks for one (not to get up, turn over or drop for a push-up)
  // in a yoga flow "step back to plank, lower down" is the low plank (chaturanga), not a push-up
  push_up: { ok: { test: (t) => /\b(push.?ups?|press.?ups?|pushups?)\b/.test(t.replace(/\bpush(es|ing)? (yourself |your body )?up (into|to|onto|through|in)\b/g, " ")) || (/\b(plank\w*|sprawl\w*|up.?downs?|down.?ups?)\b/.test(t) && !YOGA.test(t)
    && !/\b(back up to (your|the) feet|up to (your|the) feet|(jump|hop|spring|come|return)\w* (back )?to (your|the) feet|get\w* (back )?up|stand\w* (back )?up|pop\w* (back )?up)\b/.test(t)) },
    // a burpee gets back up by itself
    use: (t) => (/\bburpees?\b/.test(t) && !/\b(plank\w*|sprawl\w*)\b/.test(t) ? null : /\b(get\w* (back )?up|to (your )?feet|recover\w*|stand\w* (back )?up|pop\w* up)\b/.test(t) ? "get_up_from_floor" : YOGA.test(t) && /\b(lower\w*|chaturanga)\b/.test(t) ? "low_plank" : null) },
  burpee: { ok: { test: (t) => /\b(burpees?|sprawl\w*|up.?downs?|down.?ups?|squat thrusts?)\b/.test(t) || !/\b(push.?ups?|press.?ups?|pushups?)\b/.test(t) }, use: null },
  forward_roll: { ok: /\b(forward rolls?|roll\w* forward|somersault\w*|tumbl\w*|gymnast\w*|judo|break.?fall\w*|parkour|shoulder rolls?|dive rolls?)\b/, use: null },
  // a basketball defensive stance only in a defensive drill; an athletic stance is stance
  wide_defensive_stance: { ok: { test: (t) => /\b(defens\w*|defender|defend\w*|guard\w*|closeouts?|close out|basketball|on.?ball|jockey\w*|linebackers?|lead\w* off|lead.?offs?|infield\w*)\b/.test(t)
    || (/\b(slides?|sliding|mirror\w*|zig.?zag|lateral|shuffl\w*|wide)\b/.test(t) && !/\bathletic (stance|position)\b/.test(t)) }, use: () => "stance" },
  // "contest with a high hand" is one hand up, not a two-hand catch
  // a catcher takes the pitch in front of the chest, and "at chest height" is not overhead
  // a throw to a base or a pass is caught in front of the body: the overhead catch needs a high ball
  two_hand_catch_high: { ok: { test: (t) => (!/\b(contest\w*|high hand|hand up|head(s|ing)? (the|a|it))\b/.test(t) || /\b(catch\w*|rebound\w*|grab\w*|receiv\w*|lob|alley|tip)\b/.test(t)) && !CHEST_CATCH.test(t)
    && (!/\bcatch\w*/.test(t) || HIGH_BALL.test(t)) },
    use: (t) => (CHEST_CATCH.test(t) || (/\bcatch\w*/.test(t) && !HIGH_BALL.test(t)) ? "catch" : /\bhead(s|ing)? (the|a|it)\b/.test(t) ? "head_strike" : "one_arm_up") },
  // "finish with your arms out" is not overhead
  arms_overhead: { ok: { test: (t) => !/\b(contest\w* with (a|one|your) (high )?hand|a high hand|one hand up)\b/.test(t) && !(ARMS_OUT_ASKED.test(t) && !ARMS_UP_ASKED.test(t)) },
    use: (t) => (ARMS_OUT_ASKED.test(t) ? "arms_out" : "one_arm_up") },
  // "catch the bounce pass": the pass is thrown by someone else
  bounce_pass: { ok: { test: (t) => !CAUGHT_PASS("bounce").test(t) || THROWN_PASS("bounce").test(t) }, use: () => "catch" },
  chest_pass: { ok: { test: (t) => (!CAUGHT_PASS("chest").test(t) || THROWN_PASS("chest").test(t)) && !(/\brugby\b/.test(t) && !/\bchest pass\w*/.test(t)) },
    use: (t) => (/\brugby\b/.test(t) && !/\bchest pass\w*/.test(t) ? "two_hand_side_pass" : "catch") },
  // chaturanga and plank jacks are not the plank of a burpee
  low_plank: { ok: /\b(chaturanga|low plank|yoga|vinyasa|salutation|flow)\b/, use: (t) => (/\bplank\b/.test(t) ? "plank" : null) },
  plank_jacks: { ok: /\bplank.?jacks?\b/, use: null },
  // the faceoff dot is a place on the ice, not the faceoff
  faceoff: { ok: { test: (t) => !/\bface.?offs? (dots?|circles?|spots?|lines?)\b/.test(t) || /\bface.?offs?\b(?! (dots?|circles?|spots?|lines?))/.test(t) }, use: null },
  arm_circles: { ok: /\b(arm circles?|circl\w* (your|the|both) arms|arms? in (small |big |large )?circles|warm\w*|mobility|loosen\w*|shoulder\w*)\b/, use: null },
  // a burpee has its own plank
  plank: { ok: { test: (t) => /\bplank/.test(t) || !/\bburpees?\b/.test(t) }, use: null },
  // a basketball "pull-up jump shot" is a shot off the dribble, not the bar exercise
  pull_up: { ok: { test: (t) => !/\b(jump ?shots?|jumpers?|shoot\w*|basketball|dribbl\w*|hoop)\b/.test(t) || /\b(bar|chin|hang\w*|lats?)\b/.test(t) }, use: () => "one_hand_set_shot" },
  // gym and sport variants the model picks for the plain exercise
  goblet_squat: { ok: /\b(goblet|kettlebell|kb|dumbbell|weight\w*|plate)\b/, use: () => "squat" },
  plank_to_push_up: { ok: /\b(plank\w*|up.?downs?)\b/, use: () => "push_up" },
  grappling_stance: { ok: /\b(wrestl\w*|grappl\w*|jiu|bjj|judo|mma|sumo|takedowns?|shoot|sprawl\w*|clinch)\b/, use: () => "stance" },
  frog_jump: { ok: /\bfrogs?\b/, use: (t) => (/\b(forward|broad|long|across|ahead)\b/.test(t) ? "broad_jump" : "jump") },
  // a basketball / soccer drag-back with the sole; a plain turn otherwise
  drag_back_turn: { ok: /\b(drag.?back|pull.?back|sole|cruyff)\b/, use: () => "pivot_turn" },
  // a post drop step or a quarterback drop; "drop the bat and run" is a run
  drop_step: { ok: /\b(drop.?steps?|post|back.?door|quarterback|qb|drops? back|dropping back|five.?step|three.?step|seven.?step|pass rush\w*|retreat\w*)\b/, use: () => "run" },
  // the basketball jab step fake; a punch in a combat drill
  // a jab step is a fake with the free foot: only when the request jabs or fakes
  jab_step: { ok: { test: (t) => (!COMBAT.test(t) || /\bjab.?steps?\b/.test(t)) && /\b(jab\w*|fake\w*|feint\w*|triple threat|rip through|sell)\b/.test(t) },
    use: (t) => (COMBAT.test(t) && !/\bjab.?steps?\b/.test(t) ? "jab" : null) },
  back_dive: { ok: /\b(diving board|springboard|platform|back dives?|backward dive|pool|swim\w*)\b/, use: null },
  // yoga poses by a shared word ("Warrior Sprints", "Cobra Strike", "Tree drill") are not yoga
  warrior_pose: { ok: YOGA, use: null }, warrior_one: { ok: YOGA, use: null }, warrior_three: { ok: YOGA, use: null },
  reverse_warrior: { ok: { test: (t) => YOGA.test(t) && /\b(reverse|peaceful|reach\w* back|lean\w* back)\b/.test(t) }, use: null }, tree_pose: { ok: YOGA, use: null }, triangle_pose: { ok: YOGA, use: null },
  chair_pose: { ok: YOGA, use: () => "squat" }, eagle_pose: { ok: YOGA, use: null }, dancer_pose: { ok: YOGA, use: null },
  half_moon: { ok: YOGA, use: null }, mountain_pose: { ok: YOGA, use: () => "stand" }, downward_dog: { ok: /\b(yoga|pose|stretch\w*|flow|cool.?down|mobility|flexibility|salutation|vinyasa|pilates|down(ward)?.?dog|inchworm|bear)\b/, use: null },
  butterfly_stretch: { ok: YOGA, use: null }, reclined_butterfly: { ok: YOGA, use: null }, lotus_pose: { ok: YOGA, use: null },
};

// The arguments of a replaced motion that the replacement also takes (counts, holds, side, shared params).
const GENERIC_ARGS = new Set(["side", "speed", "times", "hold", "delay", "start", "end"]);
function keptArgs(item, to) {
  const params = (MOTIONS[to] || {}).params || {};
  const args = ((item.match(/\(([^)]*)\)/) || [])[1] || "").split(",").map((a) => a.trim())
    .filter((a) => { const k = a.split("=")[0].trim(); return a.includes("=") && (GENERIC_ARGS.has(k) || k in params); });
  return args.length ? `(${args.join(", ")})` : "";
}

export function contextFilter(script, requestText) {
  const text = requestText.toLowerCase();
  const out = [];
  for (const line of script.split("\n")) {
    const tail = (line.match(/\s+[x*]\s*\d+\s*$/) || [""])[0];
    const body = tail ? line.slice(0, -tail.length) : line;
    const items = body.split("+").map((x) => x.trim()).filter(Boolean);
    const names = items.map((it) => (it.match(/^([a-z_][a-z0-9_]*)/) || [, ""])[1]);
    const kept = [];
    items.forEach((it, i) => {
      const rule = CONTEXT_MOTIONS[names[i]];
      if (!rule || rule.ok.test(text)) { kept.push(it); return; }
      const rep = rule.use && rule.use(text);
      if (rep && !names.includes(rep)) kept.push(rep + keptArgs(it, rep));
    });
    if (kept.length || !items.length) out.push(kept.length ? kept.join(" + ") + tail : line);
  }
  return out.join("\n");
}

// Two skills on one line both drive the same limbs; the compiler would play the second right after the
// first (a tennis forehand followed by a golf swing, high knees followed by a run). The model means ONE
// movement there, so the extra one goes: a generic building block (run, jump, stance ...) gives way to
// the specific skill, otherwise the first one written stays. Poses are left to the compiler (a guard
// under a jab is fine), and two motions that only share the trunk can play together.
const CORE_GENERIC = new Set(MOTION_NAMES.slice(0, CORE));
const TRUNK = new Set(["spine", "neck"]);
const motionOf = (name) => MOTIONS[name] || MOTIONS[(NAME_ALIASES[name] || "").split("(")[0]];

// Two whole-body poses on one line ("tree_pose + warrior_three") are the model writing a transition: the
// compiler would mix their limbs (tree legs under a warrior three trunk lies the body on the floor). The
// pose already held on the line before goes; two new ones play one after the other.
const LOOSE_POSES = new Set(["stand", "stance", "ready_arms", "arms_hang", "fighting_stance", "wide_defensive_stance",
  "hands_on_hips", "arms_out", "guard"]);
const legPose = (name) => { const m = motionOf(name); return !!m && m.kind === "pose" && !LOOSE_POSES.has(name) &&
  m.parts.some((p) => p === "right_leg" || p === "left_leg" || p === "body"); };
function posePairs(script, text = "") {
  const out = [];
  for (const line of script.split("\n")) {
    const tail = (line.match(/\s+[x*]\s*\d+\s*$/) || [""])[0];
    const items = (tail ? line.slice(0, -tail.length) : line).split("+").map((x) => x.trim()).filter(Boolean);
    const names = items.map((it) => (it.match(/^([a-z_][a-z0-9_]*)/) || [, ""])[1]);
    const legs = names.map((n, i) => legPose(n) ? i : -1).filter((i) => i >= 0);
    if (items.length < 2 || legs.length < 2) { out.push(line); continue; }
    const prev = new Set((out[out.length - 1] || "").split("+").map((x) => (x.trim().match(/^([a-z_][a-z0-9_]*)/) || [, ""])[1]));
    const held = legs.filter((i) => prev.has(names[i]) && i !== legs[legs.length - 1]);
    const keep = items.filter((x, i) => !held.includes(i));
    const kl = keep.map((it) => (it.match(/^([a-z_][a-z0-9_]*)/) || [, ""])[1]).filter(legPose);
    if (kl.length < 2 || !YOGA.test(String(text).toLowerCase())) { out.push(keep.join(" + ") + tail); continue; }
    // still two new poses: the first plays on its own line, the rest of the line goes with the last one
    const first = keep.find((it) => legPose((it.match(/^([a-z_][a-z0-9_]*)/) || [, ""])[1]));
    out.push(first);
    out.push(keep.filter((x) => x !== first).join(" + ") + tail);
  }
  return out.join("\n");
}

export function oneSkillPerLine(script, text = "") {
  script = posePairs(script, text);
  return script.split("\n").map((line) => {
    const tail = (line.match(/\s+[x*]\s*\d+\s*$/) || [""])[0];
    const body = tail ? line.slice(0, -tail.length) : line;
    const items = body.split("+").map((x) => x.trim()).filter(Boolean);
    if (items.length < 2) return line;
    const info = items.map((it) => {
      const name = (it.match(/^([a-z_][a-z0-9_]*)/) || [, ""])[1];
      const m = motionOf(name);
      return { it, name, m, hard: new Set(m ? m.parts : []), skill: !!m && m.kind !== "pose" };
    });
    const drop = new Set();
    for (let i = 0; i < info.length; i++) {
      for (let j = i + 1; j < info.length; j++) {
        const a = info[i], b = info[j];
        if (drop.has(i) || drop.has(j) || !a.skill || !b.skill) continue;
        const shared = [...a.hard].filter((p) => b.hard.has(p));
        if (!shared.length || shared.every((p) => TRUNK.has(p))) continue;
        const ga = CORE_GENERIC.has(a.name) || a.name === "stride_step", gb = CORE_GENERIC.has(b.name) || b.name === "stride_step";
        drop.add(ga && !gb ? i : j);
      }
    }
    if (!drop.size) return line;
    return info.filter((x, i) => !drop.has(i)).map((x) => x.it).join(" + ") + tail;
  }).join("\n");
}

// Names the model invents: the compiler would read them as the closest spelling, which is often another
// movement (forward_lean -> forward_roll put a roll into hill sprints; one_hand_overhead_throw -> a
// two-hand throw). Here a made-up name keeps only a near-identical spelling (a typo, at most two letters
// apart) or a known rename; anything else is dropped from its line.
function editDistance(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 3;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
const KEYWORDS = new Set(["loop"]);
const argMap = (text) => {
  const out = new Map();
  for (const a of String(text || "").split(",")) {
    const eq = a.indexOf("=");
    if (eq > 0) out.set(a.slice(0, eq).trim(), a.slice(eq + 1).trim());
  }
  return out;
};
function mergeAlias(target, rest) {
  const [, to, targs] = target.match(/^([a-z_][a-z0-9_]*)(?:\(([^)]*)\))?/);
  const args = argMap(targs);
  for (const [k, v] of argMap((rest.match(/^\s*\(([^)]*)\)/) || [])[1])) args.set(k, v);
  return to + (args.size ? `(${[...args].map(([k, v]) => `${k}=${v}`).join(", ")})` : "");
}
const LOOSE_ARGS = /([a-z_][a-z0-9_]*)(?:\(([^)]*)\))?((?:\s+(?:side|speed|times|hold|delay|start|end)\s*=\s*[\w.]+)+)/g;
export function resolveNames(script) {
  const out = [];
  for (const raw of script.split("\n")) {
    // the model sometimes adds notes ("# used to ...") or writes "stance(depth=0.2) hold=0.5"
    const line = raw.replace(/\s*(#|\/\/).*$/, "").replace(LOOSE_ARGS, (m, name, args, loose) => {
      const extra = loose.trim().split(/\s+(?=[a-z]+\s*=)/).map((a) => a.replace(/\s+/g, ""));
      return `${name}(${[...(args ? [args.trim()] : []), ...extra].filter(Boolean).join(", ")})`;
    });
    const tail = (line.match(/\s+[x*]\s*\d+\s*$/) || [""])[0];
    const body = tail ? line.slice(0, -tail.length) : line;
    // two names run together with a stray capital ("stanceR_saucer_pass"): both items
    const items = body.split("+").map((x) => x.trim()).filter(Boolean).flatMap((x) => {
      const m = x.match(/^([a-z_][a-z0-9_]*)[A-Z]+_?([a-z][a-z0-9_]*)(.*)$/);
      return m && MOTIONS[m[1]] && MOTIONS[m[2]] ? [m[1], m[2] + m[3]] : [x];
    });
    const kept = [];
    for (const it of items) {
      const name = (it.match(/^([a-z_][a-z0-9_]*)/) || [, ""])[1];
      if (!name || KEYWORDS.has(name) || MOTIONS[name]) { if (name) kept.push(it); continue; }
      // a known rename becomes the database motion here, so every later step sees the real name
      // (sprint(times=2) -> run(pace=sprint, times=2), kick -> instep_kick)
      if (NAME_ALIASES[name]) { kept.push(mergeAlias(NAME_ALIASES[name], it.slice(name.length))); continue; }
      let to = MOTIONS[name.replace(/s$/, "")] ? name.replace(/s$/, "") : null;
      if (!to) {
        let best = 3;
        for (const n of MOTION_NAMES) {
          const d = editDistance(name, n);
          if (d < best) { best = d; to = n; }
        }
      }
      if (to) kept.push(to + it.slice(name.length));
    }
    if (kept.length) out.push(kept.join(" + ") + tail);
  }
  return out.join("\n");
}

// "Drill: <name>. <what the athlete does>" - the site's request format.
// The site sends "<Sport> drill: <name>. ..." when it knows the session's sport.
export function drillName(text) {
  const m = String(text).match(/^\s*(?:[a-z][a-z -]{1,30} )?drill:\s*([^.!?\n]{2,60})[.!?\n]/i);
  return m ? m[1].trim() : "";
}

// A drill whose name IS a known movement ("High knees", "Jump squats") gets its stored script at once.
// Strict: every word of the name belongs to the phrase (no extra words, no numbers), so "Wall ball 100"
// (lacrosse) or "Wall ball fielding" (baseball) never become the CrossFit wall ball shot.
const NAME_FILLER = new Set(["drill", "drills", "technique", "practice", "basic", "simple", "proper"]);
export function nameScript(name) {
  if (!name || /\d/.test(name)) return null;
  const words = alphaWords(name.replace(/-/g, " ")).filter((w) => !NAME_FILLER.has(w));
  const keys = [];
  for (const ws of [words, words.filter((w) => w.length > 2)]) {
    const k = ws.join(" ");
    keys.push(k, k.replace(/s$/, ""), ws.map((w) => w.replace(/s$/, "")).join(" "));
  }
  const key = keys.find((k) => k && ALIASES.has(k));
  if (!key) return null;
  return { canonical_name: key, steps: [], title: titleCase(name), coaching_cues: [], camera_view: "three_quarter",
    script: ALIASES.get(key), exact: true };
}

// Motions the request names outright ("tuck jump", "knee drive", "triple jump", "uppercut", "push-ups"):
// the script must show each of them. Found from motion names written out in the text and from stored
// phrases that stand for one specific motion; generic building blocks (run, jump, stance, catch ...) and
// motions the sport / context rules would not allow in this request are left out.
const NOT_NAMED = new Set(["stand", "stance", "ready_arms", "arms_hang", "guard", "arms_overhead", "arms_out", "hands_on_hips",
  "run", "walk", "turn", "jump", "catch", "get_up_from_floor", "stop_and_stick", "stride_step", "touch_low", "hinge",
  "hands_target", "ball_hold_hip", "ball_carry", "wave", "point", "clap"]);
// distinctive one-word motion names; common words (squat, lunge, catch, hook, dodge, attitude ...) are not enough
const ONE_WORD = new Set(["backpedal", "shuffle", "carioca", "burpee", "deadlift", "uppercut", "breaststroke", "streamline",
  "inchworm", "handstand", "headstand", "cartwheel", "sprawl", "thruster", "pirouette", "sidestroke", "grapevine", "moonwalk",
  "stickhandling", "putt", "bunt", "dunk", "sculling", "faceoff", "plie", "releve", "arabesque", "tendu", "chasse", "parry", "crunch", "cobra", "plank"]);
const stemS = (w) => w.replace(/ce$/, "se").replace(/(ive|e|s)$/, "");
const PHRASE_MOTION = (() => {
  const out = [];
  for (const n of MOTION_NAMES) {
    if (NOT_NAMED.has(n) || !(n.includes("_") || ONE_WORD.has(n))) continue;
    const ph = n.replace(/_/g, " ");
    out.push([` ${ph} `, n], [` ${ph}s `, n]);
    // "bench presses", "lunge matches": the -es plural
    if (/(s|sh|ch|x)$/.test(ph)) out.push([` ${ph}es `, n]);
  }
  // stored phrases for one motion that spell its name a little differently ("push ups", "forward defense")
  for (const [phrase, script] of ALIASES) {
    const acts = [...new Set((script.match(/[a-z_][a-z0-9_]*(?=\s*(\(|\+|$|\n| x))/gm) || []))]
      .filter((n) => MOTIONS[n] && MOTIONS[n].kind !== "pose" && !NOT_NAMED.has(n));
    if (acts.length !== 1 || !acts[0].includes("_")) continue;
    const pw = new Set(phrase.split(/\s+/).map(stemS));
    if (acts[0].split("_").every((w) => pw.has(stemS(w)))) out.push([` ${phrase} `, acts[0]]);
  }
  return out;
})();
// a phrase that names a motion only in some requests (cond on the whole flat text); its place in the text is the phrase's
const gated = (re, cond) => ({ test: (f) => cond(f) && re.test(f), [Symbol.match]: (f) => f.match(re) });
const EXTRA_NAMED = [[/ side ?steps? | side ?stepping | jink\w* /, "cutting_step"], [/ kick ?slid\w* /, "pass_block_set"],
  [/ punch\w* (your |the |both )?hands /, "push_block"], [/ reverse punch\w* /, "cross"], [/ roll dodge/, "spin_move"], [gated(/ roll(s|ing)? back /, (f) => / (lacrosse|stick|cradl\w*|dodg\w*|defender|basketball|dribbl\w*) /.test(f) && !/ (pilates|yoga|mat|lie|lying|spine) /.test(f)), "spin_move"],
  [/ head(s|ing)? (the|a|it) (\w+ )?(ball|cross|cross\w*|corner|pass|clearance|it)\b| head(s|ing)? it (away|clear|out|back|down|on|in|into|toward|towards|to|over|past|home|wide)\b| (a|the|your) (defensive |attacking |diving |glancing |flick )?headers? /, "head_strike"],
  [/ (push|teep) kick\w*| teeps? /, "front_kick"],
  [/ (pull\w*|lift\w*) the (bar|barbell) (up )?(off|from) the (floor|ground)\b.{0,12}catch\w* (it )?(in|into) (a |the )?(front )?rack| power cleans?\b| hang cleans?\b/, "power_clean"], [/ poke(s|ing)? (the ball|it) (away|loose|free|out)| poke tackl\w*/, "lunge"],
  [/ (take|takes|taking|trap\w*|control\w*|kill\w*|cushion\w*|receiv\w*|settl\w*|bring\w* (it |the ball )?down)( it| the ball| the (\w+ )?ball| the cross| the pass)? (on|with|off|onto) (your|the) chest/, "chest_trap"],
  [/ (take|takes|taking|receiv\w*|get|gets|getting|catch\w*) (the )?(long )?snap /, "catch"],
  [/ batting stance /, "side_on_batting_stance"], [/ batting stance /, "hitting_stance"],
  [/ twist(s|ing)? (your )?(body|torso|upper body|trunk|shoulders|chest)\b/, "torso_twist"], [/ single leg stretch(es)? /, "single_leg_stretch"], [/ drag(s|ging)? (the ball )?(behind|back|across)| cruyff/, "drag_back_turn"],
  [/ punt(s|ing)? (it|the ball)\b| (a|the) (high |long |short |spiral |rugby )?punt /, "punt_kick"],
  [/ chip(s|ping)? (it|the ball) (on|onto|to|toward|towards|over)\b| chip shots? /, "chip_swing"],
  [/ (come|comes|coming|get|gets|getting|pop|pops|popping|spring|springs|bounce|bounces)( back)? up (on )?to (your )?feet| (come|comes|coming|get|gets|getting|scramble\w*) back (on )?to (your )?feet/, "get_up_from_floor"],
  [/ pick(s|ing)? (the ball |it )?up (off|from) (the )?(ground|floor|deck|turf)/, "low_scoop"],
  [/ skat(e|es|ing) backwards?\b| backward skating\b/, "backward_skating"],
  [/ (single|one) leg(ged)? (romanian )?(deadlifts?|rdls?)\b/, "single_leg_rdl"], [gated(/ trail(ing)? leg\b/, (f) => / hurdles? /.test(f)), "hurdle_trail_leg"],
  [/ backpedal(l)?ing\b/, "backpedal"], [/ shuffling\b/, "shuffle"], [/ shrug(s|ging)?\b/, "shrugs"],
  [/ on your marks\b/, "blocks_on_your_marks"], [gated(/ set( \|| then\b| and\b| go\b)/, (f) => / on your marks / .test(f) && / blocks? /.test(f)), "blocks_set"],
  [/ jump(s|ing)? (straight |right |vertically )?up (with|and|to (contest|block|challenge|catch|meet|win|grab|take))\b/, "jump"],
  [/ push(es|ing)? (off )?back (to|toward|towards|into) (the )?(center|centre|middle|base|base position|t)\b/, "backpedal"],
  [/ (take|takes|taking) a (deep |small |big |quick )?bow\b| (and|then) bow( \||\s*$)/, "hinge"],
  // "fall backward to take the charge and get back up": up off the floor
  [gated(/ (get|gets|getting|bounce|bounces|pop|pops|spring|springs|jump|jumps) (right |straight |quickly )?back up\b/, (f) => / (fall\w*|fell|dive\w*|charge|floor|ground|mat|lie|lying|roll\w*|tackl\w*|knocked down|sprawl\w*|breakfall\w*) /.test(f)), "get_up_from_floor"],
  [/ touch(es|ing)? (your|the|both) toes\b/, "standing_forward_fold"],
  [gated(/ fold(s|ing)? (forward|down|over)\b| forward fold\b/, (f) => !/ (seated|sitting|sit|sits|kneel\w*|lying|lie|legs straight out) /.test(f)), "standing_forward_fold"],
  [/ (squat jumps?|jump squats?)\b/, "jump"], [/ box jumps?\b/, "box_jump"], [gated(/ teasers?\b/, (f) => / (pilates|core|roll up|lie on your back) /.test(f)), "pilates_teaser"], [gated(/ saws?\b/, (f) => / pilates /.test(f)), "pilates_saw"],
  [/ (up|upward)( facing)? dog\b/, "cobra"], [/ (jog|run|walk|mov|go|shuffl)\w* backwards?\b/, "backpedal"],
  [/ walk(s|ing)? (forward |ahead |back |in |up )?(two|three|four|five|a few|a couple of|\d+) steps\b/, "walk"], [/ kneel(s|ing)? (down )?on (your |one |the )?(right|left|one) knee\b/, "half_kneel"],
  [/ (wrap(s|ping)? up|wrap up) tackle| sack(s|ing)? the (quarterback|qb|passer)\b/, "form_tackle"], [gated(/ jackal(s|ing)?\b/, (f) => / (rugby|ball|ruck|breakdown|tackle\w*) /.test(f)), "jackal_position"],
  [gated(/ (low |shoulder |low shoulder |front on |side on |chop )tackles?\b| tackl(e|es|ing) (the|a) (ball carrier|runner|attacker|ball runner)\b/, (f) => !/ (soccer|futsal|block tackle|slide tackle|sliding tackle) /.test(f)), "form_tackle"],
  [gated(/ drop(s|ping)? back (\w+ )?(steps?|yards?)\b/, (f) => / (football|quarterback|qb|snap|pocket|center) /.test(f)), "backpedal"],
  [/ (fake|fakes|faking) (the |a )?hand ?offs?\b/, "handoff"], [/ hands on (your |the )?hips\b/, "hands_on_hips"], [gated(/ swans?\b/, (f) => / (pilates|yoga|mat|stomach|prone) /.test(f)), "cobra"],
  [/ (take|takes|taking) (one|two|three|a few|a couple of|\d) (small |quick |soft |big )?touch(es)? (forward|ahead|into space|on|up the)\b/, "foot_dribble"],
  [/ (two|three|four|five|six|\d+|do|then|and) lunges?\b/, "lunge"],
  [gated(/ clos(e|es|ing) ?out\b/, (f) => / (basketball|shooter|defens\w*|contest\w*) /.test(f)), "run"],
  [/ slid(e|es|ing) (one|two|three|four|a few|a couple of|\d) (quick |short |small |lateral |big )?steps? /, "shuffle"],
  [gated(/ behind (the|your) back (dribble|dribbles|crossover|move|to)\b/, (f) => / (basketball|dribbl\w*|hand|crossover) /.test(f)), "behind_back_dribble"],
  [gated(/ between (the|your) legs (dribble|dribbles|crossover|move|from|to)\b/, (f) => / (basketball|dribbl\w*|hand|crossover) /.test(f)), "between_legs_dribble"],
  [gated(/ (standing |overhand |topspin )?float serves?\b| (standing|overhand) serves?\b/, (f) => / (volleyball|float|court|net) /.test(f) && !/ jump (float )?serve/.test(f)), "overhead_arm_strike"],
  [/ (catch|catches|catching|field|fields|fielding) (the |a )?punt\b/, "catch"],
  [gated(/ crouch(es|ing)? (down )?(behind|over|at|low behind) (the )?(stumps|wicket|plate)\b/, (f) => / (cricket|stumps|wicket|keeper) /.test(f)), "crouch_hands_low"],
  [/ roll(s|ing)? (over )?onto your back\b(?! for)/, "lie_on_back"],
  [gated(/ (jump ?shots?|pull ?up jumpers?|jumpers?|bank shots?)\b/, (f) => / (basketball|hoop|rim|basket|netball|elbow|key|three|dribbl\w*) /.test(f) && !/ (fake|fakes|faking) (a |the )?(jump ?shot|shot)| fade ?aways? /.test(f)), "one_hand_set_shot"], [/ sit(s|ting)? up (and|then) (stand|get)/, "seated"],
  [gated(/ catch(es|ing)? (the |an |a )?(lob|alley ?oop)\b/, (f) => / (basketball|rim|dunk|basket|hoop) /.test(f)), "alley_oop_catch"],
  [gated(/ (catch|catches|catching|receiv\w*|take|takes|taking) (the |a )?(throw|relay|cutoff throw)\b/, (f) => / (baseball|softball|base|bag|runner|catcher|outfielder|infielder|shortstop|relay|cutoff) /.test(f)), "catch"],
  [gated(/ (set|sets|setting) (a |the )?(ball |high |side |down |back |flare |on ball )?(screen|pick)\b/, (f) => / (basketball|screen|roll|pick|key|wing|elbow|rim|basket) /.test(f) && !/ (football|screen pass) /.test(f)), "set_screen"],
  [gated(/ get(s|ting)? (back )?up( quickly| fast| again| right away)?\b/, (f) => / (slid(e|es|ing)|slide tackle|dive|dives|diving|fall|falls|falling|breakfall|sprawl\w*|lie|lying|floor|ground|on your back|charge) /.test(f)), "get_up_from_floor"],
  [/ turn(s|ing)? (around )?and (backpedal|back ?pedal|run|sprint|jog|shuffle|retreat)\w*/, "turn"],
  [gated(/ pitch(es|ing)? (the ball |it )?(underhand|out to|to the (running )?back|to the tailback|wide)\b/, (f) => / (football|option|quarterback|qb|snap|shotgun|running back|tailback) /.test(f)), "underhand_toss"],
  [gated(/ (tag|tags|tagging) (out )?(the |a )?(runner|base ?runner|sliding runner|bag|him|her)\b| sweep(s|ing)? (the |your )?glove (down|across)\b/, (f) => / (baseball|softball|runner|bag|base|glove|second|catcher|shortstop) /.test(f)), "crouch_hands_low"],
  [gated(/ (reverse )?sweep(s|ing)? (shot|the ball)\b| reverse sweep\b/, (f) => / (cricket|batting|bat|crease|wicket|off side|leg side) /.test(f)), "sweep_shot"],
  [gated(/ pull(s|ing)? the puck\b| drag(s|ging)? the puck\b| (forehand|backhand) to (your |the )?(backhand|forehand)\b/, (f) => / (hockey|puck|stick|goalie|skat\w*) /.test(f)), "stickhandling"],
  [gated(/ (hit|hits|hitting|attack|attacks|attacking|kill|kills|swing|swings|smash\w*|spike\w*|tip|tips) (the ball |it )?(hard |high |sharply |deep )?(down the line|cross ?court|over the (net|block)|into the court|off the block)\b| back row attack\b/, (f) => / (volleyball|setter|hitter|approach|block) /.test(f) && / jump/.test(f)), "overhead_arm_strike"],
  [gated(/ one timers?\b| one tim(e|es|ing) (the|a|it|your)\b/, (f) => / (hockey|puck|stick|skat\w*|ice) /.test(f)), "two_hand_ground_strike"],
  [gated(/ (\d+|one|two|three|four|five|six|eight|ten|some|bar|parallel bar|tricep|triceps|do|then) dips\b| dips (on|between|at) (the )?(bars?|parallel bars|dip station)\b/, (f) => !/ (bench|chair|box|couch|sofa|ledge) dips?\b/.test(f)), "dips"],
  [gated(/ wav(e|es|ing) (with |using )?(both|your|one|the|a|hello|goodbye|bye|to)\b/, (f) => !/ (surf\w*|swim\w*|ocean|crowd|flag|wave pool|waves) /.test(f)), "wave"],
  [gated(/ bank shots? | bank (it|the ball) (in )?off the (glass|backboard) /, (f) => !/ lay ?ups?| lay(s|ing)? (it|the ball) in /.test(f)), "one_hand_set_shot"],
  [gated(/ turn(s|ing)? (around )?(at|for) (the )?(crease|other end|second run|second|two|the next run)\b/, (f) => / (cricket|crease|wicket|bat|batting|runs?) /.test(f)), "turn"], [/ turn(s|ing)? (\w+ )?(a )?(full circle|full turn|full rotation)\b/, "turn"],
  [gated(/ (drive|base|down|reach|double|combo|run|kick out) block(s|ing)?\b| block(s|ing)? (the|a) (nose tackle|defensive tackle|defensive end|linebacker|defender|rusher)\b/, (f) => / (football|snap|stance|lineman|guard|tackle|center) /.test(f)), "push_block"], [/ follow(s|ing)? (your|the) (shot|kick|ball|header|rebound) (in|up|through|home)\b/, "run"],
  [gated(/ jump(s|ing)? (outside|across|around|out of|over) (the )?(kitchen|post|net post|non volley zone)\b/, (f) => / (pickleball|kitchen|erne|tennis|badminton) /.test(f)), "jump"],
  [gated(/ (jam(s|ming)?|chip(s|ping)?) (the |a )?(receiver|wideout|wr|defensive end|end|defender|linebacker|rusher)\b/, (f) => / (football|receiver|quarterback|qb|snap|route|stance) /.test(f)), "push_block"],
  [gated(/ roll(s|ing)? out (\w+ ){0,2}(steps?|yards?|to the|right|left)\b| rollout pass\b/, (f) => / (football|quarterback|qb|snap|pocket|center) /.test(f)), "run"],
  [gated(/ (receiv(e|es|ing)|catch(es|ing)?) (the |a |an )?(entry |inbound(s)? |outlet |return |skip |kick ?out |post |bounce |chest |drop |dump |pocket )?pass(es)?\b/, (f) => / (basketball|rugby|handball|netball|post|block|elbow|wing|rim) /.test(f) && (/ (basketball|netball|handball) /.test(f) || !/ (soccer|futsal|foot|feet|stick|hockey|lacrosse) /.test(f))), "catch"], [/ clap(s|ping)? (your |both )?hands\b/, "clap"],
  [gated(/ releas(e|es|ing) (\w+ ){0,3}(flat|route|seam|downfield|pattern)\b/, (f) => / (football|route|receiver|tight end|quarterback|qb|pass) /.test(f)), "run"],
  [/ skat(e|es|ing) (hard |fast |quickly |hard and fast )?(up|down|forward|ahead|around|to|toward|across|into|through|in on|in with|in toward|in to)/, "skating_stride"],
  [/ (?<!spin )(?<!spinner )bowl(s|ing)? (?!(a |an |the |your )?(leg |off |left arm |slow )?(spin|spinner|break|googly))(with |a |the |at |it|your |over|fast|quick|straight)/, "straight_arm_bowl"],
  [/ (leg|off|arm|wrist|finger) spinn?(er|ers|ing)?\b| spin bowl\w*| bowl\w* (a |an |the |your )?(leg |off |slow )?(spinner|googly|break)/, "spin_bowl"],
  [/ (break(s|ing)? out|swim(s|ming)?|into) (into )?(a )?freestyle | freestyle (stroke|swim\w*|laps?|lengths?) /, "front_crawl"],
  [/ roll(s|ing)? (the ball |it )?out (underarm|underhand|along the ground)| underarm roll| roll(s|ing)? (the ball |it )?(underarm|underhand) /, "underhand_roll"],
  [/ reverse pivot| pivot(s|ing)? (and|to|on|around|away|back|out|off) /, "pivot_turn"],
  [/ spin(s|ning)? (into |with |and )?(a |throw a |into a )?back kick| (spinning|turning) back kick| back kick /, "spinning_back_kick"],
  [/ touch(es|ing)? (the )?(floor|ground|line|cone|deck|grass|turf|mat) | touch(es|ing)? it (with|down|and)/, "touch_low"],
  [/ (finish|end|hold|pose|stand|reach|sweep|raise|lift|stretch)\w* (\w+ ){0,4}(arms|hands) (up )?(overhead|above your head|over your head) /, "arms_overhead"],
  [/ take (two|three|a few|a couple of|2|3|one|a) (small |short |big |quick )?steps? (forward|in|toward|towards|up|ahead|and|then|\|)/, "walk"],
  [/ walk(s|ing)? (your|the|a) (defender|man|opponent|marker|player) /, "walk"],
  [/ cut(s|ting)? (sharply |hard |quickly |back |across |off )?(to the |to your |left|right|inside|outside|in |back |upfield)/, "cutting_step"],
  [/ (agility|speed|footwork) ladder| (through|into|in|along|down|up) the ladder| in in out out| ickey /, "ladder_quick_feet"],
  [/ turn(s|ing)? (around |back )?(and|to) (sprint|run|jog|go|come|head|face|race|drive|shuffle)| turn(s|ing)? around /, "turn"],
  [/ (hit|hits|hitting|play|plays|playing) (a |an |the )?(high |deep |hard )?(overhead|smash)| overhead (clear|smash)/, "overhead_arm_strike"],
  [/ (explod|burst|fir)\w* (off|out of|out from) (the )?(ball|snap)/, "charge_from_crouch"],
  [gated(/ fir(e|es|ing) (off|out|forward|up and out) (of |off |on |at |from )?(the )?(snap|ball|line|stance|whistle|count)\b/, (f) => / (football|snap|three point|lineman|linemen|sumo|tackle|block\w*|defensive end|o line|d line) /.test(f)), "charge_from_crouch"],
  [/ lay ?ups? /, "running_lay_up"], [/ (the |a |do the |for the )hundreds? /, "pilates_hundred"], [/ side volley/, "side_volley_kick"],
  [/ windmill (pitch\w*|throw\w*|delivery|motion)| whip(s|ping)? the ball (around )?in a (full )?circle/, "windmill_throw"],
  [/ kill(s|ing)? (it|the shuttle)| tap(s|ping)? (the shuttle|it) down/, "punch_volley"],
  // a net shot is the soft drop at the net; "set it high with two hands" is the volleyball set
  [/ (play|hit|plays|hits|playing|hitting|for|with|into) (a |the )?(soft |tight |spinning |delicate |gentle |quick )?net shots?/, "drop_shot"],
  [/ set(s|ting)? (it|the ball) (overhead |up )?(high|up high|to the (setter|hitter|target|outside|middle|attacker))| set(s|ting)? (it |the ball )?with (two hands|your fingertips|your fingers|fingertips)/, "overhead_two_hand_set"], [/ cradl\w* /, "stick_cradle"],
  [/ (shoot|shoots|shooting|throw|throws|throwing|pass|passes|passing) (it |the ball )?(overhand|overarm|over arm)\b| (overhand|overarm) (shot|throw|pass)\b/, "overhand_throw"],
  // "pitch the ball, field the comebacker": the pitcher's throw (not the golf pitch)
  [gated(/ pitch(es|ing)? (the ball|it|a strike|a fastball|a curveball|to the (batter|plate|catcher|hitter))\b/, (f) => !/ (golf|green|club|wedge|chip\w*|putt\w*) /.test(f)), "overhand_throw"],
  [/ field(s|ing)? (the |a )?(\w+ )?(grounders?|ground balls?|comebackers?|rollers?|choppers?|bunts?|short hops?)\b| field(s|ing)? it (cleanly|on the run|in front|with)\b/, "low_scoop"],
  [gated(/ slap(s|ping)? (the ball|it)\b| slap (hit|swing)s?\b/, (f) => / (softball|baseball|bat|batter\w*|pitch\w*|bunt\w*|base)\b/.test(f)), "level_two_hand_swing"],
  [/ slap ?shots?\b/, "two_hand_ground_strike"],
  [gated(/ skip(s|ping)? (forward|ahead|along|across|down|in place|high|for|\w+ times)\b/, (f) => !/ (rope|ropes|skipping rope|jump rope)\b/.test(f)), "a_skip"],
  [gated(/ crawl(s|ing)? (forward|backward\w*|ahead|along|across|on (your )?(hands|all fours))/, (f) => !/ (swim\w*|pool|stroke|freestyle|front crawl|back crawl)\b/.test(f)), "bear_crawl"],
  [/(?<! elementary) backstroke(s)?(?! start)\b/, "back_crawl"], [/ warrior (two|2|ii)\b/, "warrior_pose"], [/ roundhouses? /, "roundhouse_kick"],
  [gated(/ cross(es|ing)? (the ball|it)(?! over)( (in|into|across|to the (back|far|near) post|toward|towards|from)\b| with (your |the )?(right |left |weak |strong |outside of your |inside of your )?(foot|boot|laces|instep))/, (f) => / (soccer|football|wing|winger|box|byline|touchline|post) /.test(f) && !/ (basketball|hoop|nba) /.test(f)), "instep_kick"],
  [gated(/ dig(s|ging)? (the|a|an|it|out|up)\b| dig with /, (f) => / (volleyball|serve receive|pass\w*|forearms?|platform)\b/.test(f)), "forearm_platform"],
  [/ jump(s|ing)? and smash| smash(es|ing)? (it|the (ball|shuttle|lob|bird|birdie|overhead))\b| smash(es|ing)? (down|from|cross court|crosscourt)\b/, "overhead_arm_strike"],
  [gated(/(?<! (no|without|stop|never|not|end|kill|pick up your|picking up your|attacker|attackers|opponent|opponents|forward|winger|player|carrier|he|she|they|someone|partner|defender)) dribbl\w* /, (f) => / (soccer|football|futsal) /.test(f)), "foot_dribble"],
  [gated(/(?<! (no|without|stop|never|not|end|kill|pick up your|picking up your|pick up the|one|two|three|attacker|opponent|handler|player|carrier|he|she|they|someone|partner|defender)) dribbl\w* (with|to|at|down|up|toward|towards|into|in|between|behind|left|right|hard|low|past|around|the ball)\b| (one|two|three|a) (hard |quick |low |big |power )?dribbles? /, (f) => / (basketball|hoop|rim|layup|lay up|key|paint|lane|free throw|three point|nba) /.test(f)), "hand_dribble"],
  [/ lay(s|ing)? (it|the ball) (in|up)\b/, "running_lay_up"],
  [/ fadeaway( jump\w*| shot)?\b/, "fadeaway_jump"],
  [/ (two|three|four|2|3|4) step approach/, "stride_step"],
  [/ (finish|finishes|finishing|end|ends|ending) (with|in) (a pose with )?(your |both )?arms (out|wide|spread|out wide|to the sides?)\b/, "arms_out"],
  [/ jump(s|ing)? and (hit|strike|contact) the serve| jump serv(e|es|ing)\b/, "jumping_overhead_serve"],
  [/ jump(s|ing)? (forward|ahead|out) (as far as|and land|land|then|and)?/, "broad_jump"],
  // a spike, or an approach and hit: the attack's arm strike (attackJump gives it its jump)
  [/ spik(e|es|ing)\b|(?<= approach(es|ing)? and) (hit|attack|spike|swing)\b/, "overhead_arm_strike"],
  [/(?<!\b(under|of|from|against|slip\w*|duck\w*|block\w*|parr\w*|avoid\w*|evad\w*|catch\w*|dodg\w*|roll\w*|weav\w*)) (throw(s|ing)? |fire(s|ing)? |land(s|ing)? |double |a |the |left |lead |quick |snappy )jabs?(?! step)( |$)|\| (double )?jabs? (\||then |and )/, "jab"],
  [/ slip(s|ping)? (the|a|an|to|left|right|outside|inside|his|her|their|under|and|it|punch\w*)\b/, "slip"],
  [/ (drive|drives|driving|throw|throws|throwing|fire|fires|firing|land|lands|landing)( a| your| the)?( right| left| rear| lead| front| back)? knee( up| strike| into| through|s)?\b| knee strikes?\b/, "knee_strike"],
  [/ take(s|ing)? (the|a) charge\b/, "take_a_charge"], [/ turn(s|ing)? (with|on|using) the (inside|outside) of (your|the) foot/, "pivot_turn"],
  [/ intercept\w* (the (ball|pass)|it)( at (its|the) (highest|high)| above| high| in the air)|(?<= (jump|jumps|jumping|leap|leaps|leaping) (up )?and) intercept/, "two_hand_catch_high"],
  [/ catchers? s? (stance|crouch|squat|position)\b/, "catcher_crouch"],
  [/ (drop|drops|dropping|fall|falls|falling|go|goes|going|get|gets|getting|sink|sinks|sinking|come|comes|coming)( down)? (on|to|onto) (both|your|his|her|their) knees\b/, "kneel"],
  [/ (kettlebell|dumbbell|kb|db|military|strict|shoulder|standing|seated|single arm|one arm) press(es)?\b/, "overhead_press"],
  [/ (kettlebell|kb|dumbbell|db) (goblet )?squats?\b/, "goblet_squat"],
  [/ bound(s|ing)? (sideways|laterally|side to side|to (your|the) (left|right))| lateral bounds?\b| skater bounds?\b/, "lateral_bound"],
  [gated(/ (pass|passes|passing|dig|digs|digging) (the |a )?(\w+ )?(serve |ball )?with (your |both )?forearms| forearm pass(es)?\b/, (f) => / (volleyball|serve|platform|dig\w*) /.test(f)), "forearm_platform"],
  [/(?<!\b(under|of|from|against|slip\w*|duck\w*|block\w*|parr\w*|avoid\w*|evad\w*|catch\w*|dodg\w*|roll\w*|weav\w*)) (throw(s|ing)? |fire(s|ing)? |land(s|ing)? |a |the |right |rear |straight )cross(?! (body|over|court|field|step|trainer|country|the|it))( |$)/, "cross"],
  [/(?<!\b(under|of|from|against|slip\w*|duck\w*|block\w*|parr\w*|avoid\w*|evad\w*|catch\w*|dodg\w*|roll\w*|weav\w*)) (throw(s|ing)? |fire(s|ing)? |land(s|ing)? |a |the |left |lead )hooks?(?! shot)(?! to the body)( to the head)?( |$)/, "hook"],
  [/ hooks? to the body| body hooks?\b/, "body_hook"],
  // "spin back to your right around the defender": the dribbler's spin move
  [gated(/ spin(s|ning)? (back |hard |away |off |out |quickly |hard back )?(to (your |the )?(left|right)|around|away|off|out|move|into the lane|baseline|middle)\b| spin moves?\b/,
    (f) => / (basketball|dribbl\w*|defender|lane|rim|layup|lay up|rugby|ball carrier|tackler|running back) /.test(f) && !/ (soccer|futsal|dance\w*|ballet|pirouett\w*|skat\w*|figure|swim\w*|bowl\w*|spinner|discus|hammer|taekwondo|karate|kick\w*|sole) /.test(f)), "spin_move"],
  [/ (roll|rolls|rolling|drag|drags|dragging|pull|pulls|pulling) (the ball|it) (back )?(with|under) (your|the) (sole|studs)| sole rolls?\b/, "drag_back_turn"],
  [gated(/ one ?timers?\b/, (f) => / (hockey|puck|stick) /.test(f)), "two_hand_ground_strike"],
  [gated(/(?<! (no|without|stop|never|not|end|attacker|opponent|player|carrier|he|she|they|someone|partner|defender)) dribbl\w* /, (f) => / (hockey|puck|stick|hurling|bandy|floorball) /.test(f) && !/ (soccer|basketball|futsal) /.test(f)), "stickhandling"],
  [/ sit(s|ting)? (down )?(on|onto) (the )?(floor|ground|mat|grass|deck)\b/, "seated"],
  [/ jump(s|ing)? (up )?(to|and) (grab|catch|reach|hang)\w* (on to |onto |from |on |hold of )?(the |a )?(high |pull ?up |chin ?up |horizontal |overhead |top )?bars?\b/, "jump"],
  [gated(/ (grab|grabs|grabbing|hang|hangs|hanging|catch|catches|catching) (on to |onto |from |on |hold of )?(the |a )?(high |pull ?up |chin ?up |horizontal |overhead |top )?bars?\b/,
    (f) => !/ (barbell|deadlift\w*|squat\w*|clean\w*|snatch\w*|bench|press\w*|rack|row\w*) /.test(f)), "dead_hang"],
  [/ swim(s|ming)? (move |your arm )?(over|past|through|by|under) (the |a |your |his |her )?(blocker|defender|tackle|guard|lineman|linemen|man|arm|block|offensive)/, "swim_move"]];
const SPORT_PASS = { lacrosse: "overhand_throw", rugby: "two_hand_side_pass", basketball: "chest_pass", soccer: "inside_foot_kick", hockey: "push_pass", football: "overhand_throw" };
export function namedMotions(text) {
  text = deaccent(text);
  // phrases never run across punctuation ("cheek to the side, chest up" does not name side_chest)
  const flat = ` ${String(text).toLowerCase().replace(/-/g, " ").split(/[.,;:!?()]+/)
    .map((c) => alphaWords(c).join(" ")).join(" | ")} `;
  const found = [], spans = new Map();
  for (const [ph, n] of PHRASE_MOTION) {
    if (!flat.includes(ph)) continue;
    if (!found.includes(n) && contextFilter(n, text) === n && sportGate(n, text) === n) found.push(n);
    if (found.includes(n)) for (let i = flat.indexOf(ph); i >= 0; i = flat.indexOf(ph, i + 1)) spans.set(n, [...(spans.get(n) || []), [i, i + ph.length]]);
  }
  // a name met only inside a longer named motion ("side plank", "bicycle crunches") is that one, not its own
  for (const [n, sp] of spans) {
    if (sp.every(([a, b]) => [...spans].some(([m, sm]) => m !== n && sm.some(([c, d]) => c <= a && d >= b && d - c > b - a))))
      found.splice(found.indexOf(n), 1);
  }
  // words for one motion that are not its name ("sidestep off your right foot", "kick-slide back")
  for (const [re, n] of EXTRA_NAMED) {
    if (found.includes(n) || !re.test(flat) || (/^(jab|cross|hook|slip|parry|knee_strike)$/.test(n) && !COMBAT.test(String(text).toLowerCase()))) continue;
    // a phrase the context turns into another single motion ("throw the ball overarm" for a soccer keeper) names that one
    const c = contextFilter(n, text);
    const m = c === n ? n : /^[a-z_]+$/.test(c || "") && MOTIONS[c] && !NOT_NAMED.has(c) ? c : null;
    if (m && !found.includes(m) && sportGate(m, text) === m) found.push(m);
  }
  // "sprint forward ten yards", "jog 20 meters": a run (not in the water, on ice or on a bike)
  if ((/\b(sprint|run|jog)(s|ning)? (forward|ahead|upfield|downfield|to|toward|towards|back|out|across|around|down|up|straight|at|hard|flat out|full speed|through|away|past|into|after|\d+|two|three|four|five|six|eight|ten|fifteen|twenty|thirty|forty)\b/.test(flat)
    || /\b(sprint|run|jog)\w* (a |the )?(quick |short )?(single|two|three|bye|lap|shuttle)s?\b/.test(flat)
    || /\b(burst\w*|explod\w*|accelerat\w*) (off|out|forward|ahead|upfield|away|past) (of )?(the )?(line|block|blocks|stance)?/.test(flat))
    && !/\b(swim\w*|pool|lap|skat\w*|ice|bike|cycl\w*|row\w*)\b/.test(flat.replace(/ swim(s|ming)? (moves?|over|past|through|by|under|across) /g, " ")) && sportGate("run", text) === "run") found.push("run");
  // "pass to a teammate": that sport's own pass
  const pass = SPORT_PASS[[...sportFamilies(text)].find((f) => SPORT_PASS[f])];
  if (pass && !found.some((n) => /pass|throw|kick/.test(n)) && (/ spin pass/.test(flat) && pass === "two_hand_side_pass"
    || / pass(es|ing)? (the ball |it |the puck )?(back )?(to|across to|off to|up to|over to|out to|along to) (a |your |the |another )?(teammate|partner|player|target|wing|winger|center|centre|guard|forward|defender|keeper|midfielder|receiver|cutter|point|support|scrum half|fly half|first receiver|runner|ball carrier|half ?back)/.test(flat)
    || / make (a|the) pass/.test(flat)) && contextFilter(pass, text) === pass && sportGate(pass, text) === pass) found.push(pass);
  return found;
}

// A spike, attack or jump smash is hit in the air: the arm strike gets its jump (the model sometimes put
// the strike after a crouch, or the jump on the line before, so the hit came after the landing).
const ATTACK = /\b(spik\w*|jump smash\w*|jump(s|ing)? and (hit|smash|spike|attack)\w*|approach\w*|attack\w*|kill)\b/;
export function attackJump(script, requestText) {
  const text = requestText.toLowerCase();
  if (!ATTACK.test(text) || (/\bserv\w*/.test(text) && !/\b(approach\w*|spik\w*|attack\w*|jump smash)/.test(text))) return script;
  // the jump serve's own arm swing is not the attack, unless the request is about a jump serve
  const serveOk = /\bjump(ing)? serv/.test(text);
  const out = [];
  const all = script.split("\n");
  const hasJumpStrike = (l) => /\boverhead_arm_strike\b/.test(l || "") && /\bjump\b/.test((l || "").replace(/\bjump_load\b/g, ""));
  for (let [li, line] of all.entries()) {
    // a strike on the ground right before the model's own jump + strike is the same hit
    if (/\boverhead_arm_strike\b/.test(line) && !hasJumpStrike(line) && hasJumpStrike(all[li + 1])) {
      line = line.replace(/\s+[x*]\s*\d+\s*$/, "").split("+").map((x) => x.trim()).filter((x) => !/^overhead_arm_strike\b/.test(x)).join(" + ");
      if (!line.trim()) continue;
    }
    if (!serveOk) line = line.replace(/\bjumping_overhead_serve(\(([^)]*)\))?/, (m, a, args) => `overhead_arm_strike${a || ""}`).replace(/\bjump_load(\([^)]*\))?\s*\+\s*(?=overhead_arm_strike)/, "");
    if (!/\boverhead_arm_strike\b/.test(line) || /\b(jump|jumping_overhead_serve)\b/.test(line.replace(/\bjump_load\b/g, ""))) { out.push(line); continue; }
    const prev = out.length ? out[out.length - 1].trim() : "";
    if (/^jump(\([^)]*\))?$/.test(prev)) out.pop();
    // the approach on the same line ("stride_step + overhead_arm_strike") stays, as its own line before the jump
    const rest = line.replace(/\s+[x*]\s*\d+\s*$/, "").split("+").map((x) => x.trim())
      .filter((x) => x && !/^(overhead_arm_strike|jump_load)\b/.test(x));
    if (rest.some((x) => /^(stride_step|run|approach)\b/.test(x))) out.push(rest.join(" + "));
    const strike = (line.match(/overhead_arm_strike(\([^)]*\))?/) || ["overhead_arm_strike"])[0];
    out.push(`jump(height=high) + ${/delay\s*=/.test(strike) ? strike : strike.replace(/^overhead_arm_strike(\(([^)]*)\))?/, (m, a, args) => `overhead_arm_strike(${args ? args + ", " : ""}delay=0.1)`)}`);
  }
  return out.join("\n");
}

const scriptNames = (script) => new Set((script.match(/(?:^|\+)\s*([a-z_][a-z0-9_]*)/gm) || []).map((x) => x.replace(/[+\s]/g, "")));
export const missingNamed = (script, must) => {
  const have = scriptNames(script);
  // the sport's own form of it counts: a fencing_lunge is the lunge that was asked for (unless it was asked for as well)
  const own = (n) => [...have].some((x) => x.endsWith("_" + n) && !must.includes(x));
  return must.filter((n) => !have.has(n) && !own(n));
};

// A run pumps its arms, a jump swings them and a hop uses them for balance: a held arm pose on the same line
// ("run + arms_hang", "broad_jump + arms_out") freezes them, so it goes unless the request asks for it.
const SWINGS_ARMS = new Set(["run", "walk", "skip", "a_skip", "b_skip", "bounding", "high_knees", "butt_kicks", "broad_jump", "jump",
  "tuck_jump", "star_jump", "lunge_jump", "long_jump", "triple_jump", "single_leg_hop", "skater_hop", "lateral_bound", "pogo_hops",
  "sprint_start", "race_walk", "depth_jump", "frog_jump", "jumping_jack"]);
const ARM_POSE_ASKED = {
  arms_out: /\barms? (held )?(out|wide|straight out|spread)|\barms? to the sides?|\bairplane|\bt.?pose|\bfor balance\b/,
  arms_hang: /\barms? (down|relaxed|hanging|by your sides?|at your sides?)|\bhands (down|by your sides?|at your sides?)|\bwithout (using )?(your )?arms|\bno arms\b|\bcarry|\bfarmers?\b|\bholding (the |two |a )?(weights?|dumbbells?|kettlebells?|bags?|buckets?)/,
  ready_arms: /\bready (arms|hands)|\bhands (up|ready)\b/,
};
export function freeArms(script, requestText) {
  const text = String(requestText).toLowerCase();
  return script.split("\n").map((line) => {
    const tail = (line.match(/\s+[x*]\s*\d+\s*$/) || [""])[0];
    const items = line.slice(0, line.length - tail.length).split("+").map((x) => x.trim()).filter(Boolean);
    // a squat holds the arms forward or at the chest, not out to the sides
    const squat = items.some((it) => /^(squat|goblet_squat|sumo_squat|wall_sit|chair_pose)$/.test(itemName(it)));
    if (!items.some((it) => SWINGS_ARMS.has(itemName(it))) && !squat) return line;
    const kept = items.filter((it) => { const n = itemName(it); return (squat && !SWINGS_ARMS.has(n) ? n !== "arms_out" : !ARM_POSE_ASKED[n]) || ARM_POSE_ASKED[n].test(text); });
    return kept.length && kept.length < items.length ? kept.join(" + ") + tail : line;
  }).join("\n");
}

/** The clean-up chain after the script model. requestText = what the request says; guessText = the model's own
 * summary of it (only used to tell the sport when the request names none). */
// ---------------------------------------------------------------------------
// Left and right. The model reliably mixed them up when a drill goes both ways ("shuffle left, then right"
// came out right, then left), so the sides the request names are set here: each side word belongs to the
// motion word it describes ("a left hook", "slide to your left", "hop on your left leg"), and the motions of
// that kind in the script get those sides in order. "back" (shuffle back to the middle) is the other way.
// ---------------------------------------------------------------------------
// motion -> [its side when not mirrored, the words a request uses for it, true = it travels (so "back" is the
// other way; for a leg or hand motion "back" says nothing about the side)]
const SIDED = {
  shuffle: ["right", /^(shuffl\w*|slid(e|es|ing)|slides?)$/, true],
  carioca: ["right", /^(carioca|karaoke)$/, true],
  crossover_step: ["right", /^crossover$/, true],
  lateral_bound: ["right", /^bound\w*$/, true],
  skater_hop: ["right", /^skaters?$/, true],
  side_dive: ["right", /^div(e|es|ing)$/, true],
  single_leg_hop: ["right", /^hop(s|ping)?$/],
  grapevine: ["right", /^grapevines?$/, true],
  lateral_lunge: ["right", /^(lateral|side)$/, true],
  roundhouse_kick: ["right", /^roundhouses?$/],
  front_kick: ["right", /^front$/],
  side_kick: ["right", /^side$/],
  knee_drive: ["right", /^knees?$/],
  reverse_lunge: ["right", /^reverse$/],
  lunge: ["right", /^lung(e|es|ing)$/],
  jab: ["left", /^jabs?$/],
  jab_step: ["right", /^jab$/],
  cross: ["right", /^cross$/],
  hook: ["left", /^hooks?$/],
  uppercut: ["right", /^uppercuts?$/],
  slip: ["right", /^slip(s|ping)?$/, true],
  two_hand_side_pass: ["left", /^pass(es|ing)?$/, true],
  hand_dribble: ["right", /^dribbl\w*$/],
  running_lay_up: ["right", /^lay(up|ups)?$/],
  touch_low: ["right", /^touch\w*$/],
  wave: ["right", /^wav(e|es|ing)$/],
  instep_kick: ["right", /^(shoot\w*|shot|strike|kick\w*|finish\w*)$/],
  punt_kick: ["right", /^(punt\w*|kick\w*)$/],
  inside_foot_kick: ["right", /^(pass\w*|kick\w*)$/],
  cutting_step: ["right", /^(cut|cuts|cutting|dodge\w*|juke\w*|sidestep\w*)$/, true],
  leg_swing: ["right", /^swings?$/],
  lateral_leg_swing: ["right", /^swings?$/],
};
const NOT_A_SIDE = /\bright (away|now|after|before|there|here|then|when|as|on|into|through)\b/g;
const CARRY = /\b(steps?|yards?|metres?|meters?|feet|times|reps?|leg|foot|side|way)\b|\b(to|on|onto|toward|towards|with) (your|the) (left|right)\b/;
const itemName = (it) => (it.match(/^([a-z_][a-z0-9_]*)/) || [, ""])[1];

function setSide(item, name, side) {
  const [def] = SIDED[name];
  const m = item.match(/^([a-z_][a-z0-9_]*)(?:\(([^)]*)\))?(.*)$/);
  const args = argMap(m[2]);
  args.delete("side");
  if (name === "slip") { args.delete("direction"); if (side === "left") args.set("direction", "left"); }
  else if (side !== def) args.set("side", "left");
  return m[1] + (args.size ? `(${[...args].map(([k, v]) => `${k}=${v}`).join(", ")})` : "") + m[3];
}

/** Request text -> { motion: [side | null, ...] } for the sided motions in `names`, in the order they are named. */
export function requestSides(text, names) {
  const sided = names.filter((n) => SIDED[n]);
  const out = {};
  if (!sided.length) return out;
  // ("take the return pass": a pass caught, not one made, so no pass back the other way)
  const clauses = String(text).toLowerCase().replace(/-/g, " ").replace(NOT_A_SIDE, "")
    .replace(/\b(take|takes|taking|catch\w*|receiv\w*|collect\w*|get|gets|getting|accept\w*|gather\w*) (the |a |an )?(\w+ )?(pass|feed)\b/g, "$1 ball")
    .split(/[.;!?,]|\bthen\b|\bafter that\b|\bfollowed by\b/);
  let last = null, lastSide = null;
  for (const c of clauses) {
    const w = c.match(/[a-z]+/g) || [];
    // "stand on your left leg ..., then hop twice on the same leg": the side said before
    const same = /\b(the )?same (leg|foot|side|hand|arm)\b/.test(c) ? lastSide : null;
    for (const x of w) if (x === "left" || x === "right") lastSide = x;
    const verbs = [];   // [index, motion]
    w.forEach((x, i) => { for (const n of sided) if (SIDED[n][1].test(x)) verbs.push([i, n]); });
    const sides = new Map();   // verb index -> Set(sides)
    w.forEach((x, i) => {
      if (x !== "left" && x !== "right") return;
      // "a left hook", "left roundhouse kick", "right hand layup": the motion word right after the side
      let v = verbs.find(([j]) => j === i + 1 || j === i + 2);
      const near = !!v;
      // "slide to your left", "hop on your left leg": the motion word before it; else the one after it
      // ("step back with your left leg into a reverse lunge")
      if (!v) v = [...verbs].reverse().find(([j]) => j < i);
      if (!v) v = verbs.find(([j]) => j > i);
      if (!v) return;
      let side = x;
      // "sidestep off your right foot" pushes off the right foot: the cut goes left
      if (v[1] === "cutting_step" && /^(foot|leg)$/.test(w[i + 1] || "") && w.slice(Math.max(0, i - 3), i).some((y) => /^(off|plant\w*)$/.test(y))) {
        side = x === "left" ? "right" : "left";
      }
      // ("a straight right and a left uppercut": the side right before the motion word wins over one further off)
      if (!sides.has(v[0])) sides.set(v[0], new Set());
      if (near && !sides.has(`near${v[0]}`)) sides.set(v[0], new Set()).set(`near${v[0]}`, true);
      if (near || !sides.has(`near${v[0]}`)) sides.get(v[0]).add(side);
    });
    if (verbs.length) {
      for (const [j, n] of verbs) {
        const got = sides.get(j);
        const side = got && got.size === 1 ? [...got][0] : got ? null : same || (SIDED[n][2] && /\b(back|return\w*|recover\w*)\b/.test(c) ? "back" : null);
        (out[n] = out[n] || []).push(side);
      }
      last = verbs[verbs.length - 1][1];
    // ("dribble with your right hand, gather, step left": steps carry only a travelling motion's side)
    // ("hop on your left foot, then turn to your right": the side belongs to the turn, a move of its own)
    } else if (last && w.length <= 7 && CARRY.test(c) && !/\b(plant\w*|turn\w*|pivot\w*|spin\w*|rotat\w*|fac(e|es|ing)|twist\w*|look\w*|lean\w*|reach\w*|point\w*|throw\w*|shoot\w*|kick\w*|punch\w*|swing\w*|roll\w*|rip|rips|ripping|swipe\w*|sweep\w*)\b/.test(c) && (SIDED[last][2] || /\b(times|reps?|leg|foot|side|way)\b|\b(to|on|onto|toward|towards|with) (your|the) (left|right)\b/.test(c))) {
      // "slide three steps right, then three steps left": the second part is the same motion
      const L = w.includes("left"), R = w.includes("right");
      if (L !== R) out[last].push(L ? "left" : "right");
      // "... then back the other way": the travelling motion again, the other way
      else if (!L && SIDED[last][2] && /\b(back|other way|return\w*)\b/.test(c)) out[last].push("back");
    }
  }
  for (const n of Object.keys(out)) {
    let prev = null;
    out[n] = out[n].map((x) => {
      const v = x === "back" ? (prev ? (prev === "left" ? "right" : "left") : null) : x;
      if (v) prev = v;
      return v;
    });
  }
  return out;
}

/** which side a motion item is done to: its own side, or the other one when mirrored (side=left / direction=left) */
export function sideOf(name, args = {}) {
  const def = SIDED[name] ? SIDED[name][0] : "right";
  const mirrored = (args.side === "left") !== (args.direction === "left");
  return mirrored ? (def === "left" ? "right" : "left") : def;
}
// "turn to your left": a turn's degrees are + to the right, so a left turn is negative (one turn said, one drawn)
function turnSides(script, requestText) {
  const said = drillSteps(requestText).toLowerCase().match(/\b(turn|turns|turning|pivot|pivots|pivoting|rotate|rotates|rotating) (back )?(to |toward |towards )?(your |the )(left|right)\b/g) || [];
  const lines = script.split("\n");
  const at = lines.map((l, i) => (/(^|\+\s*)(turn|pivot_turn)\b/.test(l) ? i : -1)).filter((i) => i >= 0);
  if (said.length !== 1 || at.length !== 1) return script;
  const left = /left$/.test(said[0]);
  lines[at[0]] = lines[at[0]].replace(/(^|\+\s*)(turn|pivot_turn)(\(([^)]*)\))?/, (m, pre, n, a, args) => {
    const deg = Number(((args || "").match(/\bdeg\s*=\s*(-?[\d.]+)/) || [])[1] ?? (n === "turn" ? 90 : 180));
    if (Math.abs(deg) === 180 || Math.abs(deg) === 360 || (deg < 0) === left) return m;
    const rest = (args || "").replace(/,?\s*deg\s*=\s*-?[\d.]+/, "").replace(/^\s*,\s*/, "").trim();
    return `${pre}${n}(${[`deg=${-deg}`, rest].filter(Boolean).join(", ")})`;
  });
  return lines.join("\n");
}
export function fixSides(script, requestText) {
  // only a slip reads direction=; on any other motion it is lost in the clip, so it becomes the side
  // ("shuffle(direction=left)" drew a shuffle to the right; with side= given as well the side stands)
  script = script.replace(/\b([a-z_][a-z0-9_]*)\(([^)]*\bdirection\s*=\s*(left|right)\b[^)]*)\)/g, (m, name, args, dir) => {
    if (name === "slip") return m;
    const a = argMap(args);
    a.delete("direction");
    if (!a.has("side") && dir === "left") a.set("side", "left");
    return a.size ? `${name}(${[...a].map(([k, v]) => `${k}=${v}`).join(", ")})` : name;
  });
  script = turnSides(script, requestText);
  const lines = script.split("\n").map((line) => {
    const tail = (line.match(/\s+[x*]\s*\d+\s*$/) || [""])[0];
    const body = tail ? line.slice(0, -tail.length) : line;
    return { items: body.split("+").map((x) => x.trim()).filter(Boolean), tail, raw: line };
  });
  const occ = {};
  lines.forEach((l, li) => l.items.forEach((it, ii) => { const n = itemName(it); if (SIDED[n]) (occ[n] = occ[n] || []).push([li, ii]); }));
  const want = requestSides(drillSteps(requestText), Object.keys(occ));
  const inserts = [];
  for (const [n, places] of Object.entries(occ)) {
    const ms = want[n] || [];
    const known = ms.filter(Boolean);
    let plan = null;
    // the same motion on consecutive lines is one movement the model split up ("grapevine / grapevine")
    const groups = [];
    places.forEach(([li], k) => { if (k && li - places[k - 1][0] <= 1) groups[groups.length - 1].push(k); else groups.push([k]); });
    if (ms.length === places.length) plan = ms;
    else if (known.length === places.length) plan = known;
    else if (groups.length > 1 && known.length === groups.length) { plan = []; groups.forEach((g, gi) => g.forEach((k) => { plan[k] = known[gi]; })); }
    // one side named, the motion shown on several lines: every one goes that way, unless the request then goes back
    // ("shuffle two steps to your right, dive, ... return to the set position": the later ones come back)
    else if (places.length > 1 && ms.length === 1 && known.length === 1) {
      const back = SIDED[n][2] && /\b(back|return\w*|recover\w*)\b/.test(String(requestText).toLowerCase().split(new RegExp(`\\b${known[0]}\\b`)).slice(1).join(" "));
      const other = known[0] === "left" ? "right" : "left";
      plan = places.map((p, k) => (back && !groups[0].includes(k) ? other : known[0]));
    }
    // "hop on your left leg, then on your right": the sides in order; a surplus line of the same motion alone goes
    else if (groups.length === 1 && known.length >= 2 && ms.length === known.length && places.length > known.length
      && places.every(([li]) => lines[li].items.every((it) => itemName(it) === n || (MOTIONS[itemName(it)] && MOTIONS[itemName(it)].kind === "pose")))) {
      plan = places.map((p, k) => (k < known.length ? known[k] : null));
      places.slice(known.length).forEach(([li]) => { lines[li].drop = true; });
    }
    else if (places.length === 1 && known.length && new Set(known).size === 1) plan = [known[0]];
    else if (places.length === 1 && known.length === 2) {
      // one line for "right, then left": play it once each way
      plan = [known[0]];
      inserts.push([places[0][0], places[0][1], n, known[1]]);
    }
    if (!plan) continue;
    places.forEach(([li, ii], k) => { if (plan[k]) lines[li].items[ii] = setSide(lines[li].items[ii], n, plan[k]); });
  }
  const out = [];
  lines.forEach((l, li) => {
    if (l.drop) return;
    out.push(l.items.length ? l.items.join(" + ") + l.tail : l.raw);
    for (const [at, ii, n, side] of inserts) {
      if (at !== li) continue;
      const items = [...l.items];
      items[ii] = setSide(items[ii], n, side);
      out.push(items.join(" + ") + l.tail);
    }
  });
  return out.join("\n");
}

// A drill that starts from a named position ("Start in your fielding ready position", "Stand on your line in the
// goalkeeper set position") shows that position first; the model often went straight to the action.
const START_POSE = (() => {
  const out = [];
  for (const n of MOTION_NAMES) {
    if (MOTIONS[n].kind !== "pose" || NOT_NAMED.has(n) || !n.includes("_")) continue;
    out.push([n.replace(/_/g, " "), n]);
  }
  for (const [phrase, script] of ALIASES) {
    if (!/\b(position|stance|set|ready)\b/.test(phrase) || phrase.split(" ").length < 2) continue;
    const items = script.split("\n")[0].split("+").map((x) => itemName(x.trim()));
    const poses = items.filter((n) => MOTIONS[n] && MOTIONS[n].kind === "pose" && !NOT_NAMED.has(n));
    if (poses.length === 1 && !script.includes("\n")) out.push([phrase, poses[0]]);
  }
  return out.sort((a, b) => b[0].length - a[0].length);
})();
/** the request without its "Sport drill: Name." head (a "name" of more than six words is the first step) */
const deaccent = (t) => String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "");
export function drillSteps(text) {
  const m = String(text).match(/^\s*(?:[a-z][a-z -]{1,30} )?drill:([^.]*)\./i);
  // a name in title case ("Jump Serve", "Catch and Shoot") is a name even when it starts with a verb
  const titleCase = m && m[1].trim().split(/\s+/).every((w) => !/^[a-z]{3,}/.test(w) || /^(and|the|for|with|off|into|from|over|under|to)$/.test(w));
  const isName = m && m[1].trim().split(/\s+/).length <= 6 && (titleCase || !/^(start|stand|begin|from|take|get|set up|do|sprint|run|jog|jump|step|lie|sit|hold|face|line up)\b/i.test(m[1].trim()));
  return isName ? String(text).slice(m[0].length) : String(text).replace(/^\s*(?:[a-z][a-z -]{1,30} )?drill:/i, "");
}
const TRAVEL = new Set(["run", "walk", "shuffle", "backpedal", "carioca", "skating_stride", "crossover_skating", "backward_skating",
  "cutting_step", "crossover_step", "stride_step", "lateral_bound", "bounding", "skip"]);
// the position named first in the sentence ("from child's pose, ... into downward dog": child's pose), the longest on a tie
const firstPose = (flat) => START_POSE.map((e) => [flat.indexOf(` ${e[0]} `), e]).filter(([i]) => i >= 0).sort((a, b) => a[0] - b[0] || b[1][0].length - a[1][0].length).map(([, e]) => e)[0];
export function startPose(script, requestText) {
  const body = drillSteps(requestText);
  const first = (body.split(/[.!?]/)[0] || "").toLowerCase().replace(/-/g, " ").replace(/['\u2019]s\b/g, "s");
  const flat = ` ${(first.match(/[a-z]+/g) || []).join(" ")} `;
  // "from your stance" in wrestling or boxing is that sport's stance
  const own = /\b(from|in|into) (your|a|the) (usual |normal |ready )?stance\b/.test(first)
    ? (/\b(wrestl\w*|grappl\w*|judo|jiu ?jitsu|bjj)\b/.test(requestText.toLowerCase()) ? "grappling_stance"
      : /\b(box\w*|kickbox\w*|muay|karate|taekwondo|mma|martial|fighting)\b/.test(requestText.toLowerCase()) ? "fighting_stance" : null) : null;
  const hit = ((/\b(start|starts|starting|begin|from|stand|set up|get in|get into|take)\b/.test(first) || /^\s*in (your|a|the)\b/.test(first)) && firstPose(flat)) || (own && ["stance", own]);
  const ok = (p) => contextFilter(p, requestText) === p && sportGate(p, requestText) === p;
  // "... and return to the set position", "get into fielding position": the drill ends in that position
  const all = body.toLowerCase().replace(/-/g, " ").split(/[.!?]/).map((x) => x.trim()).filter(Boolean);
  const kept = all.filter((x) => !/^(repeat|rest|do |switch|alternate|keep|go again)/.test(x));
  // ("Do two waltz box steps, ..., and finish in a dance hold": the only sentence is the drill)
  const sentences = kept.length ? kept : all.slice(-1);
  const lastClause = ((sentences[sentences.length - 1] || "").split(/,|;|\bthen\b|\band\b/).pop() || "").trim();
  let endPose = null;
  if (/\b(return\w*|back|reset\w*|recover\w*|get|gets|getting|finish\w*|end|ends|ending|settle\w*)\b[a-z ]*\b(in|into|to)\b/.test(lastClause)) {
    const lc = ` ${(lastClause.match(/[a-z]+/g) || []).join(" ")} `;
    // a position named there that fits this sport ("set position" alone is also a pitcher's set: then it is the start one)
    const h2 = START_POSE.find(([ph, p]) => lc.includes(` ${ph} `) && ok(p));
    endPose = h2 ? h2[1] : hit && /\b(position|stance|set)\b/.test(lc) && ok(hit[1]) ? hit[1] : null;
  } else if (hit && /^((get|go|come) )?(back )?(set|reset|get set)( (up )?again)?$/.test(lastClause) && /\b(again|reset)\b/.test(lastClause)) {
    // "..., then get back up and set again": back in the start position (this sport's one)
    const g = ok(hit[1]) ? hit[1] : sportGate(hit[1], requestText);
    endPose = g && !g.includes("\n") && !g.includes("+") && MOTIONS[itemName(g)] && MOTIONS[itemName(g)].kind === "pose" ? itemName(g) : null;
  }
  let lines = script.split("\n");
  if (endPose && !lines.slice(-1).some((l) => l.split("+").some((it) => itemName(it.trim()) === endPose))) {
    // a last line that only holds some other position is the model's guess at this one ("low_scoop(hold=0.8)")
    const last = lines[lines.length - 1].split("+").map((x) => x.trim());
    const guess = (last.length === 1 && /\bhold\s*=/.test(last[0]) && !namedMotions(requestText).includes(itemName(last[0])) && !TRAVEL.has(itemName(last[0])))
      || last.every((x) => ["stand", "stance", "ready_arms", "arms_hang", "hands_up_ready"].includes(itemName(x)));
    if (guess && lines.length > 1) lines.pop();
    lines.push(`${endPose}(hold=0.5)`);
  }
  if (!hit) return lines.join("\n");
  const pose = hit[1];
  // already there, standing (a pose under a run or shuffle on the first line is not a start position)
  for (const l of lines) {
    const ns = l.split("+").map((it) => itemName(it.trim()));
    if (ns.includes(pose) && !ns.some((n) => TRAVEL.has(n) || (MOTIONS[n] && MOTIONS[n].kind !== "pose"))) return lines.join("\n");
    if (ns.some((n) => MOTIONS[n] && MOTIONS[n].kind !== "pose")) break;
  }
  if (!ok(pose)) {
    // the same position in this sport ("batting stance" in cricket is the side-on stance)
    const g = sportGate(pose, requestText);
    if (!g || g === pose || g.includes("\n") || g.includes("+") || !MOTIONS[itemName(g)] || MOTIONS[itemName(g)].kind !== "pose") return lines.join("\n");
    // (the same position at the end, "set again", is not the start one)
    const lead = [];
    for (const l of lines) { if (l.split("+").some((it) => MOTIONS[itemName(it.trim())] && MOTIONS[itemName(it.trim())].kind !== "pose")) break; lead.push(l); }
    return startPose(lead.some((l) => l.split("+").some((it) => itemName(it.trim()) === itemName(g))) ? lines.join("\n") : `${itemName(g)}(hold=0.5)\n${lines.join("\n")}`, "");
  }
  // a plain stance line in front is replaced by the named position
  const firstItems = lines[0].split("+").map((x) => itemName(x.trim()));
  if (firstItems.every((n) => ["stand", "stance", "ready_arms", "arms_hang", "hands_target", "hands_up_ready"].includes(n))) lines.shift();
  return [`${pose}(hold=0.5)`, ...lines].join("\n");
}

// "throw two jabs", "three tuck jumps": a count the request gives for a motion it names is shown (up to 3).
const NUMBER = { two: 2, three: 3, four: 4, five: 5, six: 6, ten: 10, double: 2, twice: 2, "2": 2, "3": 3, "4": 4, "5": 5 };
export function namedCounts(script, requestText, must) {
  // counts in the steps ("throw two jabs"), not the drill's name ("Double Jab, Cross, Hook")
  const text = ` ${drillSteps(String(requestText)).toLowerCase().replace(/-/g, " ").replace(/[^a-z0-9]+/g, " ")} `;
  let out = script;
  for (const n of new Set([...must, ...scriptNames(script)])) {
    if (!MOTIONS[n] || MOTIONS[n].kind === "pose" || TRAVEL.has(n)) continue;
    const ph = n.replace(/_/g, " ");
    const verb = n.split("_").pop().replace(/(?<=[^s])s$/, "");
    // ("skip forward three times, jump": the count is the skip's, not "three ... jumps")
    const m = text.match(new RegExp(` (two|three|four|five|six|ten|double|2|3|4|5) (?:(?!times |reps |sets |rounds |seconds |minutes |more |steps |strides |yards |meters |metres |feet )\\w+ )?${ph}(?:e?s)? `))
      || (verb.length > 2 && !["step", "turn", "stance", "set", "ready"].includes(verb) && text.match(new RegExp(` ${verb}\\w* (?:\\w+ ){0,2}?(twice|(two|three|four|five|six|ten|2|3|4|5) times) `)));
    if (!m && MOTIONS[n].kind === "action" && verb.length > 2) {
      const clauses = drillSteps(String(requestText)).toLowerCase().replace(/-/g, " ").split(/[,.;:!?]|\bthen\b|\band\b/)
        .map((c) => ` ${c.replace(/[^a-z0-9]+/g, " ").trim()} `).filter((c) => new RegExp(` ${verb}\\w*`).test(c));
      const counts = / (twice|(\w+) times|\d+ reps?|(two|three|four|five|six|ten|\d+) (\w+ )?(reps|sets|rounds|in a row|steps|strides|yards|meters|metres)) /;
      if (clauses.length === 1 && (text.match(new RegExp(` ${verb}\\w*`, "g")) || []).length === 1 && !counts.test(clauses[0])
        && !/ (each|again|repeat\w*|until|keep|continuous\w*|several|few|series|seconds?|minutes?) /.test(clauses[0]) && counts.test(text))
        out = out.split("\n").map((l) => l.replace(new RegExp(`((?:^|\\+)\\s*)${n}\\(([^)]*)\\)`), (full, pre, args) => {
          const a = argMap(args); if (Number(a.get("times") || 1) < 2) return full; a.delete("times");
          return `${pre}${n}${a.size ? `(${[...a].map(([k, v]) => `${k}=${v}`).join(", ")})` : ""}`; })).join("\n");
    }
    if (!m) {
      // "throw two jabs, a right cross": one cross, said once with "a"
      const one = text.match(new RegExp(` (a|an|one|single) (?:(left|right|lead|rear|front|back|quick|hard|fast|big|short|long|high|low) )?${ph} `));
      if (one && (text.match(new RegExp(` ${ph}`, "g")) || []).length === 1 && !/\b(times|reps|each|again|repeat|until|twice)\b/.test(text)) {
        out = out.split("\n").map((l) => (new RegExp(`(?:^|\\+)\\s*${n}\\b`).test(l)
          ? l.replace(new RegExp(`\\b${n}\\(([^)]*)\\)`), (full, args) => { const a = argMap(args); a.delete("times"); return a.size ? `${n}(${[...a].map(([k, v]) => `${k}=${v}`).join(", ")})` : n; })
          : l)).join("\n");
      }
      continue;
    }
    const word = m[1] === "twice" ? "twice" : m[2] || m[1];
    const wantN = Math.min(3, NUMBER[word]);
    // repetitions so far: times= and whole-line repeats (" x3")
    const have = out.split("\n").reduce((acc, l) => {
      const rep = Number((l.match(/\s+[x*]\s*(\d+)\s*$/) || [, 1])[1]);
      return acc + (l.match(new RegExp(`(?:^|\\+)\\s*${n}\\b[^\\n+]*`, "g")) || []).reduce((a, it) => a + rep * Number((it.match(/times\s*=\s*(\d+)/) || [, 1])[1]), 0);
    }, 0);
    // "two kettlebell cleans": a line of only that move again, past the count said, goes (from the end; the first stays)
    if (have > NUMBER[word] && verb !== "step") {
      // "two jumping jacks" written as one jumping_jack(times=3): the one line takes the count said
      const only = out.split("\n").filter((l) => new RegExp(`(?:^|\\+)\\s*${n}\\b`).test(l));
      if (only.length === 1 && !/\s[x*]\s*\d+\s*$/.test(only[0]) && (only[0].match(new RegExp(`(?:^|\\+)\\s*${n}\\b`, "g")) || []).length === 1) {
        out = out.split("\n").map((l) => (l !== only[0] ? l : l.replace(new RegExp(`\\b${n}\\(([^)]*)\\)`), (full, args) => {
          const a = argMap(args); if (!a.has("times")) return full;
          if (wantN > 1) a.set("times", String(wantN)); else a.delete("times");
          return a.size ? `${n}(${[...a].map(([k, v]) => `${k}=${v}`).join(", ")})` : n; }))).join("\n");
        continue;
      }
      let ls = out.split("\n"), extra = have - NUMBER[word];
      const firstAt = ls.findIndex((l) => new RegExp(`(?:^|\\+)\\s*${n}\\b`).test(l));
      for (let i = ls.length - 1; i > firstAt && extra > 0; i--) {
        const its = ls[i].split("+").map((x) => x.trim());
        if (/\s[x*]\s*\d+\s*$/.test(ls[i]) || its.filter((x) => itemName(x) === n).length !== 1 || /times\s*=/.test(its.find((x) => itemName(x) === n))
          || its.some((x) => itemName(x) !== n && MOTIONS[itemName(x)] && MOTIONS[itemName(x)].kind !== "pose")) continue;
        const rest = its.filter((x) => itemName(x) !== n);
        if (rest.length) ls[i] = rest.join(" + "); else ls.splice(i, 1);
        extra--;
      }
      out = ls.join("\n");
      continue;
    }
    if (have >= wantN || have === 0) continue;
    // the first one gets the missing repetitions (on a repeated line, the line repeats more)
    const ls = out.split("\n");
    const li = ls.findIndex((l) => new RegExp(`(?:^|\\+)\\s*${n}\\b`).test(l));
    const rep = ls[li].match(/\s+[x*]\s*(\d+)\s*$/);
    if (rep) {
      const per = have / ls.reduce((a, l) => a + (new RegExp(`(?:^|\\+)\\s*${n}\\b`).test(l) ? 1 : 0), 0) || 1;
      ls[li] = ls[li].replace(/\s+[x*]\s*\d+\s*$/, ` x${Number(rep[1]) + Math.ceil((wantN - have) / per)}`);
      out = ls.join("\n");
      continue;
    }
    out = out.replace(new RegExp(`(^|\\+\\s*)${n}(\\(([^)]*)\\))?`, "m"), (full, pre, g, args) => {
      const a = argMap(args);
      a.set("times", String(wantN - have + Number(a.get("times") || 1)));
      return `${pre}${n}(${[...a].map(([k, v]) => `${k}=${v}`).join(", ")})`;
    });
  }
  return out;
}

// A hurdle drill over several hurdles shows the rhythm: hurdle, the run between, hurdle.
export function hurdleRhythm(script, requestText) {
  if (!/\bhurdles\b/i.test(requestText)) return script;
  const lines = script.split("\n");
  const idx = lines.map((l, i) => (/\bhurdle_step\b/.test(l) ? i : -1)).filter((i) => i >= 0);
  if (idx.length !== 1) return script;
  const at = idx[0];
  const between = lines[at + 1] && /^run\b/.test(lines[at + 1].trim()) ? at + 1 : -1;
  if (between > 0) lines.splice(between + 1, 0, lines[at]);
  else lines.splice(at + 1, 0, "run(pace=sprint)", lines[at]);
  return lines.join("\n");
}

/** The clean-up chain after the script model. requestText = what the request says; guessText = the model's own
 * summary of it (only used to tell the sport when the request names none). */
// hands(...) says what fingers and wrists do: no motion of its own, so the clean-up never sees it. It goes back on the
// line that still has most of the motions it stood with.
const HANDS_ITEM = /^\s*(hands?|wrists?|fingers)\s*\([^()]*\)\s*$/;
function takeHands(script) {
  const held = [];
  const lines = String(script).split("\n").map((line) => {
    const end = (line.match(/\s+[x*]\s*\d+\s*$/) || [""])[0], items = line.slice(0, line.length - end.length).split("+");
    const mine = items.filter((i) => HANDS_ITEM.test(i)), rest = items.filter((i) => !HANDS_ITEM.test(i));
    if (!mine.length) return line;
    const left = rest.length ? rest.join("+").trim() : "stand + hands_up_ready(hold=1.5)";
    held.push([(left.match(/[a-z_][a-z0-9_]*(?=\(|\s|$)/g) || []), mine.map((i) => i.trim())]);
    return left + end;
  });
  return [lines.join("\n"), held];
}
function giveHands(script, held) {
  if (!held.length) return script;
  const lines = script.split("\n");
  let from = 0;
  for (const [names, items] of held) {
    let best = -1, score = 0;
    lines.forEach((l, i) => { const n = names.filter((x) => new RegExp(`\\b${x}\\b`).test(l)).length + (i >= from ? 0.5 : 0); if (l.trim() !== "loop" && n > score) { score = n; best = i; } });
    if (best < 0) continue;
    const end = (lines[best].match(/\s+[x*]\s*\d+\s*$/) || [""])[0];
    lines[best] = `${lines[best].slice(0, lines[best].length - end.length)} + ${items.join(" + ")}${end}`;
    from = best + 1;
  }
  return lines.join("\n");
}

export function cleanScript(script, requestText, guessText = "", must = namedMotions(requestText)) {
  const [bare, held] = takeHands(script || "");
  return giveHands(cleanMotions(bare, requestText, guessText, must), held);
}
function cleanMotions(script, requestText, guessText, must) {
  let s = resolveNames(tidyModelScript(script || ""));
  s = contextFilter(s, requestText);
  s = sportGate(s, requestText, guessText);
  s = oneSkillPerLine(s, requestText);
  s = freeArms(s, requestText);
  s = attackJump(s, requestText);
  s = startPose(s, requestText);
  s = hurdleRhythm(s, requestText);
  s = namedCounts(s, requestText, must);
  s = playOrder(s, requestText);
  s = endTravel(s, requestText);
  s = specialize(s, must);
  s = namedOrder(s, requestText, must);
  return fixSides(s, requestText);
}

// Last resort after the repair call: a motion the request names outright and the script still leaves out goes
// in where the request puts it (after the named motion before it, else before the one after it, else after the
// opening poses). A close stand-in already in the script counts (a hamstring stretch for a forward fold). With no
// named motion to go by, each line is placed by its motion's own words in the request ("change levels and shoot"
// for level_change_shot), and the missing one goes after the last line the request puts before it.
const STAND_INS = { standing_forward_fold: /^(hamstring_stretch|forward_fold)$/,
  backpedal: /^(drop_step)$/, drop_step: /^(backpedal)$/, half_kneel: /^(kneel|one_knee_hands_ready)$/, get_up_from_floor: /^(one_knee_hands_ready|half_kneel)$/ };
const ANCHOR_SKIP = new Set(["one", "two", "hand", "hands", "set", "high", "low", "left", "right", "hold", "arm", "arms", "leg", "legs", "side",
  "ready", "back", "front", "over", "under", "step", "the", "and", "with", "stand", "stance"]);
/** the last script line whose motion words the request names before motion n (-1: none) */
// the words a request uses for a motion besides its own name ("slide two steps" for a shuffle)
const ANCHOR_SYN = { shuffle: ["slide", "slides"], run: ["sprint", "jog"], stop_and_stick: ["plant"], cutting_step: ["cut", "plant"],
  two_hand_catch_high: ["catch", "intercept"], foot_trap: ["receive", "trap", "touch"], backpedal: ["drop"], kettlebell_clean: ["clean"] };
function wordAnchor(lines, requestText, n, info = {}) {
  const flat = ` ${drillSteps(requestText).toLowerCase().replace(/-/g, " ").replace(/[^a-z0-9]+/g, " ")} `;
  const words = flat.split(" ").filter(Boolean);
  const idxOf = (stem, from) => words.findIndex((w, i) => i > from && w.startsWith(stem));
  const target = (n === "run" ? ["sprint", "run", "jog"] : n.split("_")).map(stemS).filter((w) => w.length >= 3 && !ANCHOR_SKIP.has(w));
  // where the request names it: its own words, or the phrase that names it ("roll back" for spin_move)
  const named = inTextOrder(requestText, [n], true, true)[0];
  const nPos = named ? flat.slice(0, named[1][0]).split(" ").filter(Boolean).length : Math.min(...target.map((w) => idxOf(w, -1)).filter((i) => i >= 0));
  if (!Number.isFinite(nPos)) return -1;
  // nothing comes after it in the request: no further clause ("..., then sprint to the corner, catch another pass")
  const toks = drillSteps(requestText).toLowerCase().replace(/-/g, " ").replace(/[,;.!?]+/g, " | ").replace(/[^a-z0-9|]+/g, " ").split(" ").filter(Boolean);
  const after = toks.filter((t) => t !== "|").length > nPos ? toks.slice(toks.findIndex((t, i) => toks.slice(0, i + 1).filter((x) => x !== "|").length > nPos)) : [];
  const cut = after.findIndex((t) => t === "|" || t === "then" || t === "and");
  info.final = cut < 0 || !after.slice(cut + 1).some((t) => t.length >= 3 && t !== "then" && t !== "and");
  let pos = -1, best = -1;
  lines.forEach((l, li) => {
    const stems = l.replace(/\s+[x*]\s*\d+\s*$/, "").split("+").flatMap((it) => [...itemName(it.trim()).split("_"), ...(ANCHOR_SYN[itemName(it.trim())] || [])])
      .map(stemS).filter((w) => w.length >= 3 && !ANCHOR_SKIP.has(w));
    const hits = stems.map((w) => idxOf(w, pos)).filter((i) => i >= 0);
    if (!hits.length) return;
    // a line takes the words of its own phrase ("jump shot"): the next line looks after them (a word only met after
    // the motion's own place, "two_point_stance" in "at its highest point", uses up nothing)
    const first = Math.min(...hits);
    if (first < nPos) best = li;
    info.lastHit = li;
    if (first < nPos) pos = Math.max(...hits.filter((i) => i - first <= 3));
  });
  return best;
}
const FLOOR_MOVES = new Set(["side_dive", "take_a_charge", "form_tackle", "slide_tackle", "feet_first_slide", "back_breakfall", "sprawl", "bicycle_kick", "kick_save",
  "knee_slide", "lie_on_back", "lie_face_down", "forward_roll", "pike_dive", "butterfly_block", "single_leg_takedown", "hip_throw", "shoulder_throw"]);
export function insertMissing(script, requestText, must) {
  const lines = script.split("\n");
  const names = (l) => l.replace(/\s+[x*]\s*\d+\s*$/, "").split("+").map((it) => itemName(it.trim()));
  const has = (n) => lines.some((l) => names(l).some((x) => x === n || (STAND_INS[n] && STAND_INS[n].test(x))));
  const order = inTextOrder(requestText, must);
  const placed = inTextOrder(requestText, must, true).filter((m) => m !== "run");   // named in a known place
  const last = inTextOrder(requestText, must, true).pop();
  for (const n of order) {
    if (has(n) || !MOTIONS[n]) continue;
    const k = placed.indexOf(n);
    const before = k >= 0 ? placed.slice(0, k).reverse().find(has) : null, after = k >= 0 ? placed.slice(k + 1).find(has) : null;
    const lineOf = (m, last) => { const idx = lines.map((l, i) => (names(l).includes(m) ? i : -1)).filter((i) => i >= 0); return last ? idx[idx.length - 1] : idx[0]; };
    const info = {};
    const word = wordAnchor(lines, requestText, n, info);
    let at;
    // (after the last line of the one named before it that still comes before the one named after it)
    const beforeAt = before === null || before === undefined ? undefined : after && lineOf(after, false) !== undefined
      ? lines.map((l, i) => (names(l).includes(before) && i < lineOf(after, false) ? i : -1)).filter((i) => i >= 0).pop() ?? lineOf(before, true) : lineOf(before, true);
    if (before && beforeAt !== undefined) at = Math.max(beforeAt, after && lineOf(after, false) !== undefined && word >= lineOf(after, false) ? -1 : word) + 1;
    else if (word >= 0) at = word + 1;
    else if (after && lineOf(after, false) !== undefined) {
      // (or before an earlier line of a later-named run: "hit a float serve, run to your spot, dig")
      const all = inTextOrder(requestText, must, true), kAll = all.indexOf(n);
      const later = kAll >= 0 ? all.slice(kAll + 1).filter(has).map((m) => lineOf(m, false)).filter((i) => i !== undefined) : [];
      at = Math.min(lineOf(after, false), ...later);
    }
    else { at = 0; while (at < lines.length && names(lines[at]).every((x) => !MOTIONS[x] || MOTIONS[x].kind === "pose")) at++; }
    // the last thing the request names, with no line after its place that the request puts later ("two backpedal
    // steps, approach and hit" over "backpedal / stride_step / jump_load"): it ends the drill, before a finishing pose
    if (word >= 0 && info.lastHit === word && info.final && !(after && has(after)) && last === n) {
      at = lines.length;
      // (not past a held line the request names before it: "pick up the ball with a jump stop and finish with a bank shot")
      while (at > 0 && (lines[at - 1].trim() === "loop" || (at - 1 !== word && names(lines[at - 1]).every((x) => (MOTIONS[x] && MOTIONS[x].kind === "pose" && !/load|ready|set|stance|crouch|grip|address|guard|clinch/.test(x)) || (x === "stop_and_stick" && /\bhold\s*=/.test(lines[at - 1])))))) at--;
    }
    // getting up goes right after the move that put the body on the floor (not after the model's own stand)
    if (n === "get_up_from_floor") { const f = lines.map((l, i) => (names(l).some((x) => FLOOR_MOVES.has(x)) ? i : -1)).filter((i) => i >= 0); if (f.length) at = f[f.length - 1] + 1; }
    if (at >= lines.length && lines.length && lines[lines.length - 1].trim() === "loop") at = lines.length - 1;
    lines.splice(at, 0, n === "run" ? "run(pace=sprint)" : n);
  }
  return lines.join("\n");
}

// A named motion the model wrote as its plain kind ("tuck jump" as jump): the first plain one becomes it.
export function specialize(script, must) {
  let out = script;
  // "jump and hit an overhead clear" written as jump + overhead_ready: the strike
  // (a drop shot after it is the deceptive drop's shown-only clear, unless the ready is in the air: "jump and smash")
  if (must.includes("overhead_arm_strike") && !scriptNames(out).has("overhead_arm_strike") && !scriptNames(out).has("jumping_overhead_serve")
    && (!scriptNames(out).has("drop_shot") || /^[^\n]*\boverhead_ready\b[^\n]*\bjump\b|^[^\n]*\bjump\b[^\n]*\boverhead_ready\b/m.test(out)))
    // ("overhead_ready + jump(delay=0.1)": the ready on the ground, then the jump; the strike goes in the air)
    out = /^[^\n]*\boverhead_ready\b[^\n]*\bjump\b/m.test(out)
      ? out.replace(/^[^\n]*\boverhead_ready\b[^\n]*\bjump\b[^\n]*$/m, "jump(height=high) + overhead_arm_strike(delay=0.1)")
      : out.replace(/\boverhead_ready(\([^)]*\))?/, "overhead_arm_strike");
  // "get back on defense by backpedaling" written as a sprint at the end: the backpedal
  if (must.includes("backpedal") && !scriptNames(out).has("backpedal")) {
    const ls = out.split("\n");
    let k = ls.length - 1; if (k > 0 && ls[k].trim() === "loop") k--;
    if (k > 0 && /^run(\([^)]*\))?$/.test(ls[k].trim())) { ls[k] = ls[k].trim().replace(/^run(\(([^)]*)\))?/, (m, g, a) => { const x = argMap(a || ""); x.delete("pace"); return x.size ? `backpedal(${[...x].map(([kk, v]) => `${kk}=${v}`).join(", ")})` : "backpedal"; }); out = ls.join("\n"); }
  }
  // "roll up into a teaser and hold it" written as a hollow hold (or a V-up): the teaser
  if (must.includes("pilates_teaser") && !scriptNames(out).has("pilates_teaser")) out = out.replace(/^[^\n]*\b(hollow_hold|v_up|boat_pose)\b(\(([^)]*)\))?[^\n]*$/m, (m, n, g, a) => { const h = (a || "").match(/\bhold\s*=\s*[\d.]+/); return h ? `pilates_teaser(${h[0]})` : "pilates_teaser"; });
  // "touch your toes" written as a hinge: the forward fold
  if (must.includes("standing_forward_fold") && !scriptNames(out).has("standing_forward_fold") && !must.includes("hinge")) out = out.replace(/(^|\+\s*)hinge(?=[\s(+]|$)/m, "$1standing_forward_fold");
  // "spin back to your right around the defender" written as a pivot: the spin move (arms tucked, no dribble)
  if (must.includes("spin_move") && !scriptNames(out).has("spin_move")) out = out.replace(/^(?![^\n]*\bball_carry\b)[^\n]*\b(pivot_turn|turn)\b[^\n]*$/m, "spin_move");
  // "spin into a back kick" written as a turn, then a kick: the spinning kick
  for (const n of ["spinning_back_kick", "spinning_hook_kick"]) {
    if (!must.includes(n) || scriptNames(out).has(n)) continue;
    out = out.replace(/^([^\n]*\b(pivot_turn|turn)\b[^\n]*)\n([^\n]*\b(side_kick|front_kick|roundhouse_kick|kick)\b[^\n]*)$/m, (m, a, t, b) => {
      const keep = a.split("+").map((x) => x.trim()).filter((x) => !/^(pivot_turn|turn)\b/.test(x) && MOTIONS[itemName(x)] && MOTIONS[itemName(x)].kind === "pose");
      return [...keep, n].join(" + ");
    });
  }
  for (const n of missingNamed(out, must)) {
    const plain = n.split("_").pop();
    if (!n.includes("_") || !MOTIONS[plain] || NOT_NAMED.has(n)) continue;
    if (!["jump", "kick", "turn", "throw", "pass", "shot"].includes(plain)) continue;
    out = out.replace(new RegExp(`(^|\\+\\s*)${plain}(\\([^)]*\\))?(?=\\s*(\\+|$|\\s[x*]))`, "m"), (m, pre, args) => `${pre}${n}${keptArgs(`${plain}${args || ""}`, n)}`);
  }
  return out;
}

// Two named motions in the wrong order ("kick slide back, then punch" came out punch, then slide): the one the
// request names first is moved in front, when each sits on a line of its own.
/** the named motions in the order the request first names them (the ones not found by name keep their place at the end) */
export function inTextOrder(requestText, must, foundOnly = false, withPos = false) {
  // the steps, not the drill's name ("Pass Pro Kick Slide. From a three-point stance, kick-slide back ...")
  const steps = drillSteps(requestText);
  const flat = ` ${steps.toLowerCase().replace(/-/g, " ").replace(/[^a-z0-9]+/g, " ")} `;
  const pos = (n) => {
    let best = [Infinity, Infinity];
    for (const [ph, m] of PHRASE_MOTION) if (m === n) { const i = flat.indexOf(ph); if (i >= 0 && i < best[0]) best = [i, i + ph.length - 1]; }
    for (const [re, m] of EXTRA_NAMED) if (m === n) { const r = flat.match(re); if (r && r.index < best[0]) best = [r.index, r.index + r[0].length - 1]; }
    if (n === "run" && best[0] === Infinity) { const r = flat.match(/ (sprint|run|jog)/); if (r) best = [r.index, r.index + r[0].length]; }
    if (Object.values(SPORT_PASS).includes(n) && best[0] === Infinity) { const r = flat.match(/ (spin )?pass(es|ing)? /); if (r) best = [r.index, r.index + r[0].length - 1]; }
    return best;
  };
  const out = must.map((n, k) => [n, pos(n), k]).filter(([, p]) => !foundOnly || p[0] < Infinity).sort((a, b) => a[1][0] - b[1][0] || a[2] - b[2]);
  return withPos ? out.map(([n, p]) => [n, p]) : out.map(([n]) => n);
}
export function namedOrder(script, requestText, must) {
  // only motions the steps name (a motion named only in the drill's title has no place in the order)
  // (a run only when a phrase of its own names it, "close out to the shooter", and the script has one run line)
  const flatN = ` ${drillSteps(requestText).toLowerCase().replace(/-/g, " ").replace(/[^a-z0-9]+/g, " ")} `;
  const runLines = script.split("\n").filter((l) => l.split("+").some((it) => itemName(it.trim()) === "run")).length;
  const ownRun = runLines === 1 && EXTRA_NAMED.some(([re, m]) => m === "run" && re.test(flatN));
  const named = inTextOrder(requestText, must.filter((n) => n !== "run" || ownRun), true, true);
  // the flat steps with each run of punctuation kept as "|" (same positions as inTextOrder's)
  const flatP = ` ${drillSteps(requestText).toLowerCase().replace(/-/g, " ").replace(/[^a-z0-9]+/g, (m) => (/[,;.!?]/.test(m) ? "|" : " "))} `;
  const lines = script.split("\n");
  const at = (n) => lines.map((l, i) => (l.replace(/\s+[x*]\s*\d+\s*$/, "").split("+").some((it) => itemName(it.trim()) === n) ? i : -1)).filter((i) => i >= 0);
  const names0 = (l) => l.replace(/\s+[x*]\s*\d+\s*$/, "").split("+").map((it) => itemName(it.trim()));
  for (let k = 0; k + 1 < named.length; k++) {
    // "broad jump burpee": two names side by side are one exercise's name, not an order
    if (named[k + 1][1][0] <= named[k][1][1] && !flatP.slice(named[k + 1][1][0], named[k][1][1] + 1).includes("|")
      && !/ (and|then) /.test(flatP.slice(named[k][1][0], named[k + 1][1][1] + 1))) continue;
    const a = at(named[k][0]), b = at(named[k + 1][0]);
    if (!a.length || !b.length || b[b.length - 1] >= a[0]) continue;   // in order already, mixed, or on one line
    // (a position held under other moves, "waltz_box_step + dance_hold", is no place in the order)
    const held = (n, idx) => MOTIONS[n] && MOTIONS[n].kind === "pose" && idx.every((i) => lines[i].split("+").some((it) => { const m = MOTIONS[itemName(it.trim())]; return m && m.kind !== "pose"; }));
    if (held(named[k][0], a) || held(named[k + 1][0], b)) continue;
    if (a.length === 1) { const [line] = lines.splice(a[0], 1); lines.splice(b[0], 0, line); }
    // ("three box jumps" written as "jump / step_over / jump" after the burpees: the whole run of lines moves,
    // when nothing else the request names sits inside it)
    else if (b.length === 1 && a[0] > b[0] && lines.slice(a[0], a[a.length - 1] + 1).every((l) => names0(l).every((x) => x === named[k][0] || !named.some(([m]) => m === x)))) {
      const block = lines.splice(a[0], a[a.length - 1] - a[0] + 1); lines.splice(b[0], 0, ...block);
    }
    else if (b.length === 1) { const [line] = lines.splice(b[0], 1); lines.splice(a[a.length - 1], 0, line); }
  }
  return lines.join("\n");
}

// Steps the model sometimes drops or puts in the wrong place, set by what the request says:
//  - "charge the ground ball": a run in to the ball before it is fielded;
//  - "catch ..., tuck it and run": the ball is carried after the catch, not before it;
//  - "burst off the line for three steps": several throwing strides in a row are a run;
//  - the cricket forward defence has its own front-foot stride (a stride before it is a second step), and a
//    stride from a two-hand bat grip keeps the grip.
const SELF_SPIN = new Set(["spinning_back_kick", "spinning_hook_kick", "spin_move", "pirouette", "discus_spin", "camel_spin", "sit_spin", "drag_back_turn"]);
const CATCHES = /^(catch|two_hand_catch_high|over_shoulder_catch|high_mark|alley_oop_catch)$/;
const GRIP_POSES = new Set(["side_on_batting_stance", "backlift", "hitting_stance"]);
// "skate hard to the net, and one-time the return pass": the request ends on the shot, so travel the model put
// after it ("strike / skating_stride") came before it: the shot moves after that travel
const CARRIED = /^(stickhandling|hand_dribble|foot_dribble|ball_carry|stick_cradle|stick_ready)$/;
function shotLast(script, requestText, steps) {
  const named = inTextOrder(requestText, namedMotions(requestText), true, true);
  if (!named.length) return script;
  const [lastN, [, end]] = named[named.length - 1];
  // (the request ends with its phrase: a few words at most after it, no further clause)
  const flat = ` ${steps.replace(/[^a-z0-9]+/g, " ")} `;
  const tail = (` ${steps.replace(/[^a-z0-9,;.!?]+/g, " ")} `).slice(0);
  const after = flat.slice(end + 1).trim().split(" ").filter(Boolean);
  if (TRAVEL.has(lastN) || !MOTIONS[lastN] || MOTIONS[lastN].kind === "pose" || !/(shot|strike|throw|kick|pass|swing|serve|dunk|lay_up|punch|smash|volley|catch|drive)/.test(lastN) || after.length > 4 || after.some((w) => w === "then" || w === "and") || !tail) return script;
  const lines = script.split("\n");
  const names = (l) => l.replace(/\s+[x*]\s*\d+\s*$/, "").split("+").map((it) => itemName(it.trim()));
  const idx = lines.map((l, i) => (names(l).includes(lastN) ? i : -1)).filter((i) => i >= 0);
  if (idx.length !== 1) return script;
  const still = (l) => l.trim() === "loop" || names(l).every((n) => !MOTIONS[n] || MOTIONS[n].kind === "pose");
  const travel = (l) => names(l).some((n) => TRAVEL.has(n)) && names(l).every((n) => TRAVEL.has(n) || CARRIED.test(n) || !MOTIONS[n] || MOTIONS[n].kind === "pose");
  const rest = lines.slice(idx[0] + 1);
  if (!rest.some(travel) || !rest.every((l) => travel(l) || still(l))) return script;
  let at = lines.length;
  while (at > idx[0] + 1 && still(lines[at - 1])) at--;
  const [line] = lines.splice(idx[0], 1);
  lines.splice(at - 1, 0, line);
  return lines.join("\n");
}
// "..., turn and accelerate away", "then skate to the net": the request ends on the move away, and the script
// stops before it (the model put its only run at the start, or left it out): the run goes at the end. A run at the
// start, right before the dribble the request starts with, was that same run in the wrong place.
const END_MOVE = /^(\w+ )?(sprint|run|jog|accelerat|explod|burst|skat)\w*( (away|past|off|forward|ahead|back|to|toward|towards|into|upfield|downfield|out|clear|through|hard|on)\b.*)?$/;
export function endTravel(script, requestText) {
  const steps = drillSteps(String(requestText)).toLowerCase().replace(/-/g, " ");
  script = shotLast(script, requestText, steps);
  if (/\b(swim\w*|pool|bike|cycl\w*|rowing)\b/.test(steps)) return script;
  const clauses = steps.split(/[,;.!?]|\bthen\b|\band\b/).map((c) => c.trim()).filter((c) => /[a-z]{3,}/.test(c));
  if (clauses.length < 2) return script;
  const m = clauses[clauses.length - 1].match(END_MOVE);
  // "explode into a tuck jump" ends on the jump, not a run
  if (!m || /\b(backward\w*|in place)\b/.test(m[0]) || /\b(to|and) (shoot|pass|throw|score|finish|kick|strike|hit|catch|jump|tackle|dunk|lay|block|swing)\b/.test(m[0]) || namedMotions(m[0]).some((n) => n !== "run" && !TRAVEL.has(n) && !/skating/.test(n))) return script;
  const onIce = m[2] === "skat" || /\b(hockey|ice|skat\w*)\b/.test(steps);
  if (!onIce && sportGate("run", requestText) !== "run") return script;
  const lines = script.split("\n");
  const names = (l) => l.replace(/\s+[x*]\s*\d+\s*$/, "").split("+").map((it) => itemName(it.trim()));
  const still = (l) => /^\s*loop\b/.test(l) || names(l).every((n) => !MOTIONS[n] || MOTIONS[n].kind === "pose");
  let k = lines.length - 1;
  while (k >= 0 && still(lines[k])) k--;
  const moves = (l) => names(l).some((n) => (onIce ? /skating|crossover_skating/.test(n) : /^(run|sprint_start)$/.test(n)));
  if (k < 0 || moves(lines[k])) return script;
  lines.splice(k + 1, 0, onIce ? "skating_stride" : m[2] === "jog" ? "run(pace=run)" : "run(pace=sprint)");
  const f = lines.findIndex((l) => !still(l));
  if (!onIce && names(lines[f]).join() === "run" && lines[f + 1] && names(lines[f + 1]).some((n) => /dribbl|stickhandling/.test(n))
    && !/^(\w+ )?(sprint|run|jog)/.test(clauses[0])) lines.splice(f, 1);
  return lines.join("\n");
}

export function playOrder(script, requestText) {
  const text = String(requestText).toLowerCase();
  let lines = script.split("\n");
  const names = (l) => l.replace(/\s+[x*]\s*\d+\s*$/, "").split("+").map((it) => itemName(it.trim()));
  // a euro step ("step left, then step right") or a spin move is one move, not one per step
  if (!/\b(two(?![ -]point\b)|three|twice|again|repeat\w*|double|times|reps?|each|both|alternat\w*|series)\b/.test(text)) {
    lines = lines.filter((l, i) => {
      const n = names(l).filter((x) => MOTIONS[x] && MOTIONS[x].kind !== "pose");
      const p = i ? names(lines[i - 1]).filter((x) => MOTIONS[x] && MOTIONS[x].kind !== "pose") : [];
      return !(n.length === 1 && /^(euro_step|spin_move|drag_back_turn|step_over|drop_step|form_tackle|block_tackle|single_leg_takedown|level_change_shot|hip_throw|shoulder_throw)$/.test(n[0]) && p.includes(n[0]));
    });
  }
  // the same one-off skill twice in a row, said once in the singular ("... for a high punt"): once
  lines = lines.filter((l, i) => {
    const n = names(l).filter((x) => MOTIONS[x] && MOTIONS[x].kind !== "pose");
    if (!i || n.length !== 1 || MOTIONS[n[0]].kind !== "action" || l.trim() !== lines[i - 1].trim()) return true;
    const steps = drillSteps(text);
    const said = steps.match(new RegExp(`\\b(\\w+ )?${n[0].split("_")[0]}\\w*`, "g")) || [];
    if (steps.trim().split(/\s+/).length < 6) return true;
    if (!said.length) return /\b(\d+|two|three|four|five|six|ten|twice|times|reps?|sets?|each|again|repeat\w*|until|several|few|series|both (sides|legs|arms|ways|directions)|alternat\w*)\b/.test(steps);
    return !(said.length === 1 && !/s$/.test(said[0])
      && !/^(two|three|four|five|2|3|4|5|double|triple|more|some|several|few|reps?|sets?)\b/.test(said[0]));
  });
  // "jump to meet the ball and head it away": a bare jump, then the header alone, is one jump with the header in the air
  lines = lines.reduce((out, l) => {
    const prev = out.length ? out[out.length - 1] : "";
    if (/^jump(\([^)]*\))?$/.test(prev.trim()) && names(l).length === 1 && /^(head_strike|two_hand_catch_high|arms_up_block|high_mark)$/.test(names(l)[0]) && !/\s[x*]\s*\d+\s*$/.test(l)) {
      const item = l.trim().replace(/delay\s*=\s*0(\.0+)?\b/, "delay=0.15");
      out[out.length - 1] = `${prev.trim()} + ${/delay\s*=/.test(item) ? item : item.replace(/^(\w+)(\(([^)]*)\))?$/, (m, n, a, args) => `${n}(${args ? args + ", " : ""}delay=0.15)`)}`;
    } else out.push(l);
    return out;
  }, []);
  // a drill whose steps never travel ("take the ball on your chest, let it drop, then volley it"): no run between its skills
  {
    const steps = drillSteps(text);
    if (steps.trim().split(/\s+/).length >= 6 && !/\b(run\w*|sprint\w*|jog\w*|dash\w*|chas\w*|rac(e|es|ing)|mov(e|es|ing)|step\w*|approach\w*|go|goes|going|come|comes|coming|toward\w*|forward\w*|back\w*|follow\w*|driv\w*|attack\w*|charg\w*|clos\w*|track\w*|shuffl\w*|skip\w*|hop\w*|bound\w*|leap\w*|lung\w*|across|around|into|onto|down|up|through|past|away|off|out|cut\w*|break\w*|burst\w*|explod\w*|accelerat\w*|travel\w*|lap\w*|length\w*|yards?|meters?|metres?|distance|cone\w*|line|lane|court|field|pitch|wing|corner|basket|goal|net|base|bag|wall|end|side|return\w*|retreat\w*|recover\w*|lead|steal|walk\w*|crawl\w*|skat\w*|swim\w*|cycl\w*|ride|roll\w*|slide|carry\w*|dribbl\w*|weav\w*|chase|pursu\w*|transition\w*|sprint)\b/.test(steps)) {
      const kept = lines.filter((l) => !(names(l).includes("run") && names(l).every((n) => n === "run" || (MOTIONS[n] && MOTIONS[n].kind === "pose"))));
      if (kept.length && kept.length < lines.length) lines = kept;
    }
  }
  // a barbell is "caught in the front rack": that is the lift, not a ball catch
  if (/\b(bar|barbell|clean\w*|snatch\w*|jerk\w*|rack|kettlebells?|dumbbells?)\b/.test(text) && !/\b(ball|balls|pass\w*|throw\w*|toss\w*|frisbee|disc|puck|shuttle\w*|partner)\b/.test(text)) {
    const kept = lines.map((l) => l.replace(/\s+[x*]\s*\d+\s*$/, (m) => m).split("+").map((x) => x.trim()).filter((x) => !CATCHES.test(itemName(x))).join(" + ")).filter((l) => l.trim());
    if (kept.length) lines = kept;
  }
  // "bunt the ball ..., then run to first": the stroke first, then the run
  lines = lines.flatMap((l, i) => {
    const n = names(l);
    if (!n.includes("run") || !n.some((x) => /^(bunt|level_two_hand_swing|low_two_hand_swing|vertical_two_hand_swing|sweep_shot|forward_defense)$/.test(x))) return [l];
    const parts = l.replace(/\s+[x*]\s*\d+\s*$/, "").split("+").map((x) => x.trim());
    const stroke = parts.filter((x) => itemName(x) !== "run").join(" + ");
    return lines[i + 1] && names(lines[i + 1]).includes("run") ? [stroke] : [stroke, parts.find((x) => itemName(x) === "run")];
  });
  // "hop on your left foot three times": the counted hops are one line; the same move again right after it is not asked
  lines = lines.filter((l, i) => {
    if (!i) return true;
    const n = names(l), p = names(lines[i - 1]);
    if (n.length !== 1 || p.length !== 1 || n[0] !== p[0] || !MOTIONS[n[0]] || MOTIONS[n[0]].kind === "pose") return true;
    const verb = n[0].split("_").pop().replace(/e$/, "");
    const said = drillSteps(text).match(new RegExp(`\\b${verb}\\w*`, "g")) || [];
    return !(said.length === 1 && /\btimes\s*=\s*[2-9]/.test(lines[i - 1]) && /\b(two|three|four|five|six|2|3|4|5|6|twice) times\b|\btwice\b/.test(drillSteps(text)));
  });
  // "get back up and set again": a kneel nobody asked for does not stay under the standing set position
  if (!/\b(kneel\w*|knees?|half.?kneel\w*|lunge\w*)\b/.test(text)) {
    lines = lines.map((l) => {
      const n = names(l);
      if (!n.some((x) => /^(kneel|half_kneel|one_knee_hands_ready)$/.test(x)) || !n.some((x) => /^(goalkeeper_set|stance|ready_arms|hands_up_ready|fighting_stance|stand|guard)$/.test(x))) return l;
      return l.split("+").map((x) => x.trim()).filter((x) => !/^(kneel|half_kneel|one_knee_hands_ready)$/.test(itemName(x))).join(" + ");
    });
  }
  // wall ball ("throw it against the wall, catch it, switch hands"): each throw comes back to a catch, once per hand
  if (/\b(wall ?ball|against (the|a) wall|off the wall)\b/.test(text) && /\bcatch\w*/.test(text) && !/\b(times|twice|reps?|\d+|three|four|five|ten)\b/.test(drillSteps(text))) {
    const hand = (l) => (/\bside\s*=\s*left\b/.test(l) ? "left" : "right");
    const orig = lines;
    lines = lines.filter((l, i) => !(i && names(l).includes("overhand_throw") && names(orig[i - 1]).includes("overhand_throw") && hand(l) === hand(orig[i - 1])));
    for (let i = 0; i < lines.length; i++) {
      if (names(lines[i]).includes("overhand_throw") && !(lines[i + 1] && names(lines[i + 1]).some((n) => CATCHES.test(n)))) lines.splice(i + 1, 0, "catch");
    }
  }
  // "burst upfield and catch the deep pass": the run comes before the catch (not a carry after it)
  if (/\b(burst|sprint|run|race|accelerat\w*|explod\w*)\w* (\w+ ){0,3}and catch\b/.test(text) && !/\b(tuck\w*|carry|after the catch|run after)\b/.test(text)) {
    const c = lines.findIndex((l) => names(l).some((n) => CATCHES.test(n)));
    if (c >= 0 && lines[c + 1] && names(lines[c + 1]).includes("run") && !lines.slice(0, c).some((l, i) => i > lines.findIndex((x) => names(x).includes("stop_and_stick")) && names(l).includes("run"))) {
      const [r] = lines.splice(c + 1, 1);
      lines.splice(c, 0, r.split("+").map((x) => x.trim()).filter((x) => itemName(x) !== "ball_carry").join(" + "));
    }
  }
  // "set a screen, then roll hard to the basket": the roll is a run after the screen
  if (/\b(roll|rolls|rolling|dive|dives|diving|slip|slips|slipping) (hard |quickly )?(to|toward|towards|into) (the )?(basket|rim|hoop|lane|paint)\b/.test(text)) {
    const k = lines.findIndex((l) => names(l).includes("set_screen"));
    if (k >= 0 && !lines.slice(k + 1).some((l) => names(l).includes("run"))) lines.splice(k + 1, 0, "run(pace=run)");
  }
  // "wave with both hands": the wave is the arms' move (a raised-arms pose beside it was the model's wave)
  if (/\bwav(e|es|ing)\b/.test(text) && !ARMS_UP_ASKED.test(text) && lines.some((l) => names(l).includes("wave")))
    lines = lines.map((l) => (names(l).includes("arms_overhead") ? ["", l.split("+").map((x) => x.trim()).filter((x) => itemName(x) !== "arms_overhead").join(" + ")] : [l]))
      // (a line left with only the move of the line before it was that move's tail: "arms_overhead + backpedal")
      .filter((l, i, all) => l[l.length - 1].replace(/\s+[x*]\s*\d+\s*$/, "").trim() && !(l.length > 1 && i && names(l[1]).length === 1 && names(all[i - 1][all[i - 1].length - 1]).includes(names(l[1])[0])))
      .map((l) => l[l.length - 1]);
  // "run two and turn at the crease": a half turn to run back (the count belongs to the runs)
  if (/\bturn(s|ing)? (around )?(at|for) (the )?(crease|other end|second run|second|two|the next run)\b/.test(text) && /\b(cricket|crease|wicket|bat|batting|runs?)\b/.test(text))
    lines = lines.map((l) => l.replace(/(^|\+\s*)turn(\([^)]*\))?(?=\s*(\+|$))/, "$1turn(deg=180)"));
  // a dance's "right turn" is a full turn (a quarter or half turn says so)
  if (/\b(danc\w*|salsa|waltz|ballet|jazz|hip.?hop|tango|ballroom|cha.?cha|bachata|merengue|foxtrot|swing dance|line dance|choreo\w*)\b/.test(text)
    && /\b((a|one) (right|left|full|spin|outside|inside) turn|turn (to the )?(right|left)|(a |one |quick |full |fast )spin|spin (to the |to your )?(right|left)|turn (\w+ )?(a )?full (circle|turn|rotation)|full circle)\b/.test(text) && !/\b(quarter|half|90|180|45|270|face (the|your))\b/.test(text)) {
    lines = lines.map((l) => l.replace(/\bturn\(([^)]*)\bdeg\s*=\s*(\d+)/, (m, pre, d) => (Number(d) < 360 ? `turn(${pre}deg=360` : m))
      .replace(/(^|\+\s*)turn(?=\s*(\+|$))/, "$1turn(deg=360)"));
  }
  // a move that goes one way then the other by itself ("a carving turn to the left, then one to the right"): one cycle
  lines = lines.filter((l, i) => {
    const n = names(l);
    if (!i || n.length !== 1 || l.trim() !== lines[i - 1].trim() || !MOTIONS[n[0]] || !/\b(then the other|one side then|alternat\w*)\b/.test(MOTIONS[n[0]].comment || "")) return true;
    const word = n[0].split("_")[0];
    return (drillSteps(text).match(new RegExp(`\\b${word}\\w*`, "g")) || []).length > 2 || /\b(\d+|three|four|five|six|several|times|reps?|until|series)\b/.test(drillSteps(text));
  });
  // the same plain pose written twice in a row ("stand / stand") is one pose
  lines = lines.filter((l, i) => !(i && l.trim() === lines[i - 1].trim() && names(l).every((n) => MOTIONS[n] && MOTIONS[n].kind === "pose") && !/hold\s*=/.test(l)));
  // the jump serve has its own jump: no second jump when the request's only jump is the serve's
  const stepsLow = drillSteps(text);
  if (lines.some((l) => names(l).includes("jumping_overhead_serve"))
    && (stepsLow.match(/\bjump\w*/g) || []).length <= Math.max(1, (stepsLow.match(/\bjump(s|ing)? (and (hit|strike|contact) the serve|serv\w*)/g) || []).length)) {
    lines = lines.filter((l) => !(names(l).includes("jump") && names(l).every((n) => n === "jump" || (MOTIONS[n] && MOTIONS[n].kind === "pose"))));
  }
  // "prepare as if for a clear, then play a drop": the clear is only shown, not hit
  const feint = text.match(/\bas if (for|to (hit|play|throw|shoot|go for|make)) (a |an |the )?(clear|smash|drive|lob|shot|pass|throw|kick)\b/);
  if (feint) {
    const FEINTED = { clear: /^(overhead_arm_strike|lob_shot)$/, smash: /^(overhead_arm_strike|jumping_overhead_serve)$/, lob: /^lob_shot$/,
      drive: /^(forehand_swing|two_hand_backhand|one_hand_backhand)$/, shot: /^(one_hand_set_shot|wrist_shot|instep_kick)$/,
      pass: /^(chest_pass|inside_foot_kick|overhand_throw|two_hand_side_pass)$/, throw: /^overhand_throw$/, kick: /^(instep_kick|punt_kick)$/ }[feint[4]];
    const kept = lines.map((l) => l.replace(/\s+[x*]\s*\d+\s*$/, "").split("+").map((x) => x.trim()).filter((x) => !FEINTED.test(itemName(x))).join(" + "));
    if (kept.some((l, i) => l !== lines[i]) && kept.some((l) => l.trim())) lines = kept.filter((l) => l.trim());
  }
  // "fake a pass, then drag the ball back", "fake an overhand pass ... burst past to shoot": the fake is only shown.
  // The first faked throw is a pump fake; a faked kick or pass the request never makes for real is not drawn
  const fake = drillSteps(text).match(/\b(fak\w*|feint\w*|sell\w*|show\w*) (a |an |the )?(\w+ )?(pass|shot|throw|kick|shoot)\b/);
  if (fake && !feint) {
    const after = drillSteps(text).slice(fake.index + fake[0].length);
    const real = /\b(pass\w*|shoot\w*|shot|throw\w*|kick\w*|strik\w*|finish\w*|score\w*|fire\w*|rip\w*|bury)\b/.test(after);
    const FAKED = /^(chest_pass|bounce_pass|inside_foot_kick|instep_kick|overhand_throw|two_hand_overhead_throw|two_hand_side_pass|one_hand_set_shot|push_pass|wrist_shot|saucer_pass)$/;
    const ARM = /^(chest_pass|bounce_pass|overhand_throw|two_hand_overhead_throw|two_hand_side_pass|one_hand_set_shot)$/;
    const at = lines.map((l, i) => (names(l).some((n) => FAKED.test(n)) ? i : -1)).filter((i) => i >= 0);
    if (at.length && !lines.some((l) => names(l).includes("pump_fake")) && (at.length > 1 || !real)) {
      const i = at[0];
      const parts = lines[i].replace(/\s+[x*]\s*\d+\s*$/, "").split("+").map((x) => x.trim());
      const f = parts.find((x) => FAKED.test(itemName(x)));
      const rest = parts.filter((x) => x !== f);
      lines[i] = (ARM.test(itemName(f)) ? rest.concat("pump_fake") : rest).join(" + ");
      lines = lines.filter((l) => l.trim());
    }
  }
  // "take two steps and punt": steps are walked; a run the request does not ask for goes
  if (/\btake (two|three|a few|a couple of|2|3|one|a) (small |short |big |quick )?steps?\b/.test(text) && !/\b(run\w*|sprint\w*|jog\w*|chase|dash\w*|burst\w*|accelerat\w*|explod\w*|race|hustle|approach\w*|run.?up)\b/.test(text)
    && lines.some((l) => names(l).includes("walk"))) {
    lines = lines.filter((l) => !(names(l).includes("run") && names(l).every((n) => n === "run" || n === "ball_carry" || (MOTIONS[n] && MOTIONS[n].kind === "pose"))));
  }
  // "jump into your delivery stride": one jump, part of the stride
  lines = lines.map((l) => (names(l).includes("delivery_stride") ? l.replace(/\bjump\(([^)]*)\)/, (m, a) => `jump(${a.split(",").map((x) => x.trim()).filter((x) => !/^times\s*=/.test(x)).join(", ")})`).replace(/\bjump\(\)/, "jump") : l));
  // the windmill pitch is the whole throw: no overhand throw, arm circle or second stride after it
  // the model's overhand throw for a named windmill pitch is the pitch
  if (!/\b(overhand|overarm)\b/.test(text) && !lines.some((l) => names(l).includes("windmill_throw")) && namedMotions(text).includes("windmill_throw")) {
    const k = lines.findIndex((l) => names(l).includes("overhand_throw"));
    if (k >= 0) lines[k] = lines[k].replace(/\boverhand_throw\b/, "windmill_throw");
  }
  const wm = lines.findIndex((l) => names(l).includes("windmill_throw"));
  if (wm >= 0 && !/\b(overhand|overarm|arm circles?|again|twice|two|three)\b/.test(text)) {
    lines = lines.map((l, i) => (i <= wm ? l : l.replace(/\s+[x*]\s*\d+\s*$/, "").split("+").map((x) => x.trim())
      .filter((x) => !/^(overhand_throw|arm_circles|stride_step|delivery_stride)\b/.test(x)).join(" + "))).filter((l) => l.trim());
  }
  // charge the ball
  if (/\bcharg\w* (in |at |on )?(the |a )?(slow )?(ground ?ball|grounder|roller|ball|bunt)/.test(text)) {
    const at = lines.findIndex((l) => names(l).includes("low_scoop"));
    if (at >= 0 && !lines.slice(0, at + 1).some((l) => names(l).includes("run"))) lines.splice(at, 0, "run(pace=run)");
  }
  // contest the shot: a hand goes up
  if (/\b(contest\w*|high hand|hand up)\b/.test(text) && /\b(shoot\w*|shot|closeout|close out|basketball)\b/.test(text)
    && !lines.some((l) => names(l).some((n) => /^(arms_up_block|one_arm_up|hands_up_ready)$/.test(n)))) {
    const r = lines.findIndex((l) => names(l).includes("run"));
    const at = r >= 0 ? r + 1 : Math.min(1, lines.length);
    if (lines[at] && names(lines[at]).every((n) => /^(stance|stop_and_stick|wide_defensive_stance|stand|ready_arms|guard)$/.test(n))) {
      lines[at] = lines[at].split("+").map((x) => x.trim()).filter((x) => !/^(ready_arms|guard)\b/.test(x)).concat("one_arm_up").join(" + ");
    } else lines.splice(at, 0, "stop_and_stick + one_arm_up");
  }
  // "catch it at chest height", "catch the pass": a catch is shown, after the run in to the ball
  if (/\bcatch(es|ing)? (it|the ball|a pass|the pass|the throw|a throw|the punt|a punt|the kick|the pitch|the snap|the long snap|the feed|the return|the cross|the shot|a shot)\b/.test(text) && !lines.some((l) => names(l).some((n) => CATCHES.test(n)))
    && !/\bcatch\w* (it |the bar )?(in|into) (a |the )?(front |overhead )?(rack|squat|position)\b/.test(text)
    && contextFilter("catch", text) === "catch") {
    const r = lines.findIndex((l) => names(l).some((n) => TRAVEL.has(n)));
    const pass = lines.findIndex((l) => names(l).some((n) => /pass|throw|shot|kick/.test(n) && !TRAVEL.has(n)));
    const at = pass >= 0 && (r < 0 || pass <= r) ? pass : r >= 0 ? r + 1 : 0;
    lines.splice(at, 0, "stance(depth=0.3) + catch");
  }
  // "Catch the long snap, take two steps and punt": the request starts with the catch, the steps come after it
  // (a catch "while running" is caught on the move: the run in stays before it)
  if (/^(catch|receiv|field|secur)\w* (the|a|it)\b/.test(drillSteps(text).trim()) && !/\b(while|as you|on the) (run\w*|mov\w*|sprint\w*|jog\w*)\b|\bon the run\b|\bat pace\b|\brunning onto\b/.test(text)) {
    const c = lines.findIndex((l) => names(l).some((n) => CATCHES.test(n)));
    let f = 0;
    while (f < c && names(lines[f]).every((n) => !MOTIONS[n] || MOTIONS[n].kind === "pose")) f++;
    if (c > f && lines.slice(f, c).every((l) => names(l).every((n) => /^(walk|run|stride_step|ball_carry|backpedal|drop_step|pivot_turn|turn)$/.test(n) || (MOTIONS[n] && MOTIONS[n].kind === "pose")))) {
      const [cl] = lines.splice(c, 1);
      lines.splice(f, 0, cl);
    }
    // nothing is carried before the ball is caught
    const c2 = lines.findIndex((l) => names(l).some((n) => CATCHES.test(n)));
    if (c2 > 0) lines = lines.map((l, i) => (i >= c2 || !names(l).includes("ball_carry") ? l
      : l.replace(/\s+[x*]\s*\d+\s*$/, "").split("+").map((x) => x.trim()).filter((x) => itemName(x) !== "ball_carry").join(" + "))).filter((l) => l.trim());
  }
  // "post up, catch the entry pass, drop step ... go up strong", "take the snap, roll out and throw": the catch the
  // request starts with, drawn at the end (after the throw, or as the finish's gather in the air), goes first
  {
    const clauses = drillSteps(text).split(/[,.;:!?]|\bthen\b/).map((c) => c.trim()).filter(Boolean);
    const CATCH_SAID = /\b(catch\w*|receiv\w*|tak(e|es|ing) the (\w+ )?(snap|pass|ball|handoff|feed|throw)|gather\w* the (pass|ball))\b/;
    const ci = clauses.findIndex((c) => CATCH_SAID.test(c));
    const cl = lines.map((l, i) => (names(l).some((n) => CATCHES.test(n)) ? i : -1)).filter((i) => i >= 0);
    const acts = lines.map((l, i) => (l.trim() !== "loop" && names(l).some((n) => MOTIONS[n] && MOTIONS[n].kind !== "pose") ? i : -1)).filter((i) => i >= 0);
    const thrown = lines.findIndex((l) => names(l).some((n) => /pass|throw|shot|kick|lay_up|dunk/.test(n) && !CATCHES.test(n)));
    const stepsL = drillSteps(text), throwSaid = stepsL.search(/\b(throw|pass|shoot|shot|lay|layup|kick|finish|score|dunk|go up|rise)\w*/);
    if (ci >= 0 && ci <= 1 && clauses.filter((c) => CATCH_SAID.test(c)).length === 1 && cl.length === 1 && (throwSaid < 0 || stepsL.search(CATCH_SAID) < throwSaid) && acts.length > 1 && cl[0] > acts[0]
      && ((thrown >= 0 && thrown < cl[0]) || (cl[0] === acts[acts.length - 1] && names(lines[cl[0]]).includes("jump"))) && !CATCH_SAID.test(clauses[clauses.length - 1])) {
      const tl = (lines[cl[0]].match(/\s+[x*]\s*\d+\s*$/) || [""])[0];
      const rest = lines[cl[0]].slice(0, lines[cl[0]].length - tl.length).split("+").map((x) => x.trim())
        .map((x) => (CATCHES.test(itemName(x)) ? (BB_FINISH(text) && names(lines[cl[0]]).includes("jump") ? "one_hand_set_shot(delay=0.05)" : "") : x)).filter(Boolean);
      if (rest.length) lines[cl[0]] = rest.join(" + ") + tl; else lines.splice(cl[0], 1);
      const first = lines[0] || "";
      if (first && names(first).every((n) => MOTIONS[n] && MOTIONS[n].kind === "pose") && !/\s[x*]\s*\d+\s*$/.test(first))
        lines[0] = [...first.split("+").map((x) => x.trim()).filter((x) => !/^(hands_target|ready_arms|arms_hang)\b/.test(x)), "catch"].join(" + ");
      else lines.unshift("stance(depth=0.3) + catch");
    }
  }
  // "field the comebacker, turn and throw to first": the throw after the fielding (the pitch before it is another throw)
  if (/\bthrow\w* (it |the ball )?(\w+ )?(to|into|back to|over to|across to|on to) (first|second|third|home|the (base|bag|plate|catcher|cutoff|cut off|pitcher|keeper|wicket\w*|stumps|bowler|first baseman)|first base|second base|third base|home plate)\b/.test(text)) {
    const FIELD = /^(low_scoop|scoop_ground_ball|catch|two_hand_catch_high|over_shoulder_catch|slide_stop|backhand_pick|forehand_pick)$/;
    const fl = lines.map((l, i) => (names(l).some((n) => FIELD.test(n)) ? i : -1)).filter((i) => i >= 0).pop();
    if (fl !== undefined && !lines.slice(fl).some((l) => names(l).some((n) => /throw|toss|flip/.test(n)))) {
      let at = fl + 1;
      while (at < lines.length && names(lines[at]).every((n) => /^(turn|pivot_turn|stride_step|crow_hop|shuffle)$/.test(n) || (MOTIONS[n] && MOTIONS[n].kind === "pose"))) at++;
      if (lines[at - 1] && lines[at - 1].trim() === "loop") at--;
      lines.splice(at, 0, "stride_step + overhand_throw(delay=0.2)");
    }
    // "pitch the ball, field the comebacker": the pitch before the fielding too
    const ff = lines.findIndex((l) => names(l).some((n) => FIELD.test(n)));
    const steps = drillSteps(text);
    const pitchAt = steps.search(/\bpitch(es|ing)? (the ball|it|a strike|to the (batter|plate|catcher|hitter))\b/), fieldAt = steps.search(/\b(field\w*|scoop\w*|catch\w*|glove\w*)\b/);
    if (ff > 0 && pitchAt >= 0 && fieldAt > pitchAt && !lines.slice(0, ff).some((l) => names(l).some((n) => /throw|toss|pitch/.test(n)))) {
      let at = 0;
      while (at < ff && names(lines[at]).every((n) => MOTIONS[n] && MOTIONS[n].kind === "pose")) at++;
      lines.splice(at, 0, /\bsoftball\b/.test(text) ? "windmill_throw" : "stride_step + overhand_throw(delay=0.25)");
    }
  }
  // "roll out ... and throw on the run": the run comes first and the throw is made on it, not a run after the throw
  if (/\b(throw|throws|throwing|pass|passes|passing|shoot|shoots|shooting)\b[^.]*\b(on the run|on the move|while running|while moving)\b/.test(text)) {
    const t = lines.findIndex((l) => names(l).some((n) => /throw|pass|shot/.test(n) && !CATCHES.test(n)));
    const nx = lines[t + 1];
    if (t >= 0 && nx && names(nx).includes("run") && names(nx).every((n) => n === "run" || (MOTIONS[n] && MOTIONS[n].kind === "pose"))
      && lines.slice(t + 2).every((l) => l.trim() === "loop" || names(l).every((n) => MOTIONS[n] && MOTIONS[n].kind === "pose"))
      && !names(lines[t]).includes("run")) {
      lines.splice(t + 1, 1);
      lines.splice(t, 0, nx);
    }
  }
  // a ball held before the first catch, when nothing before the catch has the ball ("walk your defender ..., catch it")
  const fc = lines.findIndex((l) => names(l).some((n) => CATCHES.test(n)));
  const stepText = drillSteps(text);
  const catchAt = stepText.search(/\bcatch\w*/i);
  // every catch said is drawn as a catch (a first catch "in triple threat" may be drawn as the hold)
  const allDrawn = (stepText.match(/\b(catch\w*|receiv\w*)\b/gi) || []).length <= lines.filter((l) => names(l).some((n) => CATCHES.test(n))).length;
  if (fc > 0 && catchAt >= 0 && allDrawn && !/\b(dribbl\w*|carry\w*|carrying|holding|with the ball|ball in|throw\w*|shoot\w*|shot|kick\w*|bounc\w*|pass(es)? (it|the ball)|toss\w*|rebound\w*)\b/i.test(stepText.slice(0, catchAt))) {
    const HELD = /^(ball_hold_hip|ball_carry|hand_dribble|crossover_dribble|behind_back_dribble|between_legs_dribble)\b/;
    lines = lines.map((l, i) => (i >= fc || !names(l).some((n) => HELD.test(n)) ? l
      : l.replace(/\s+[x*]\s*\d+\s*$/, "").split("+").map((x) => x.trim()).filter((x) => !HELD.test(x)).join(" + "))).filter((l) => l.trim());
  }
  // carry after the catch
  const firstCatch = lines.findIndex((l) => names(l).some((n) => CATCHES.test(n)));
  if (firstCatch > 0 && /\b(tuck\w*|secure|ball security|run after|yards after|upfield|after the catch)\b/.test(text)) {
    lines = lines.map((l, i) => {
      if (i >= firstCatch || !names(l).includes("ball_carry")) return l;
      return l.split("+").map((x) => x.trim()).filter((x) => itemName(x) !== "ball_carry").join(" + ");
    }).filter((l) => l.trim());
    const c = lines.findIndex((l) => names(l).some((n) => CATCHES.test(n)));
    if (!lines.slice(c + 1).some((l) => names(l).includes("ball_carry"))) {
      const r = lines.findIndex((l, i) => i > c && names(l).includes("run"));
      if (r > 0) lines[r] = lines[r].replace(/(\s+[x*]\s*\d+)?\s*$/, (m) => ` + ball_carry${m}`);
      else lines.splice(c + 1, 0, "run(pace=run) + ball_carry");
    }
  }
  // "catch it, run straight at the defender, then pass": a run with the ball between the catch and the pass
  if (/\b(run|runs|running|sprint\w*|driv\w*|carry\w*|attack\w*) (\w+ ){0,2}(at|into|toward|towards) (the |a |your )?(defender|tackler|man|line|gap|contact|opponent|them|him|her|space)\b/.test(text)) {
    const c = lines.findIndex((l) => names(l).some((n) => CATCHES.test(n)));
    const p = lines.findIndex((l, i) => i > c && names(l).some((n) => /pass|throw/.test(n)));
    if (c >= 0 && p > c && !lines.slice(c + 1, p).some((l) => names(l).includes("run")) && !names(lines[c]).includes("run")) lines.splice(p, 0, "run + ball_carry");
  }
  // a quarterback "drops back": backward steps before the throw, not a run forward
  if (/\bdrop(s|ping)? back\b|\b(three|five|seven|3|5|7).?step drop\b/.test(text) && /\b(quarterback|qb|football|pass|throw\w*)\b/.test(text)) {
    const thr = lines.findIndex((l) => names(l).includes("overhand_throw"));
    const r = lines.findIndex((l, i) => (thr < 0 || i < thr) && names(l).includes("run"));
    if (r >= 0 && !lines.some((l) => names(l).some((n) => n === "backpedal" || n === "drop_step")))
      lines[r] = lines[r].replace(/\brun(\([^)]*\))?/, (m, a) => `backpedal${(a || "").replace(/,?\s*pace\s*=\s*\w+/, "").replace(/\(\s*,?\s*\)/, "").replace(/\(\s*,\s*/, "(")}`);
  }
  // repeated strides that are not a throw are a run
  if (!/\b(throw\w*|pitch\w*|bowl\w*|crow.?hop|toss\w*|pass\w*|serv\w*|lunge\w*)\b/.test(text)) {
    lines = lines.map((l) => {
      const ns = names(l);
      const rep = Number((l.match(/\s+[x*]\s*(\d+)\s*$/) || [, 1])[1]) * Number((l.match(/\bstride_step\([^)]*times\s*=\s*(\d+)/) || [, 1])[1]);
      if (!ns.includes("stride_step") || rep < 2 || ns.some((n) => n !== "stride_step" && !["stance", "ready_arms", "arms_hang"].includes(n))) return l;
      return `run(pace=sprint, times=${Math.min(3, Math.ceil(rep / 2) + 1)})`;
    });
  }
  // "burst off the line for three steps, plant and cut": the burst is a run before the first move
  if (/\b(burst\w*|explod\w*|accelerat\w*) (off|out of) (the )?(line|blocks?|stance)\b/.test(text)) {
    const first = lines.findIndex((l) => names(l).some((n) => MOTIONS[n] && MOTIONS[n].kind !== "pose"));
    if (first >= 0 && !names(lines[first]).some((n) => n === "run" || n === "charge_from_crouch" || n === "sprint_start")) lines.splice(first, 0, "run(pace=sprint)");
  }
  // a run under a skill ("level_two_hand_swing + run") with the run on the next line: the skill first, then the run
  lines = lines.map((l, i) => {
    const ns = names(l);
    if (ns.length < 2 || !ns.includes("run") || !lines[i + 1] || names(lines[i + 1])[0] !== "run") return l;
    if (!ns.some((n) => MOTIONS[n] && MOTIONS[n].kind === "action" && !TRAVEL.has(n) && n !== "ball_carry")) return l;
    return l.split("+").map((x) => x.trim()).filter((x) => itemName(x) !== "run").join(" + ");
  });
  // "grapevine four steps to the right": one grapevine is four steps, so one grapevine each way (the model wrote
  // one line per step)
  const gv = text.match(/\bgrapevine\w* (four|4|eight|8) steps/);
  if (gv) {
    const per = /four|4/.test(gv[1]) ? 1 : 2;
    const merged = [];
    for (const l of lines) {
      const prev = merged[merged.length - 1];
      const side = (l.match(/\bgrapevine\(([^)]*)\)/) || [, ""])[1].includes("left");
      const legsOnly = (x) => names(x).every((n) => ["grapevine", "clap", "arms_hang", "ready_arms"].includes(n));
      if (names(l).includes("grapevine") && legsOnly(l) && prev && names(prev).includes("grapevine") && legsOnly(prev)
        && (prev.match(/\bgrapevine\(([^)]*)\)/) || [, ""])[1].includes("left") === side) continue;
      merged.push(l);
    }
    lines = merged.map((l) => (names(l).includes("grapevine") ? l.replace(/\s+[x*]\s*\d+\s*$/, "").replace(/\bgrapevine(\(([^)]*)\))?/, (m, a, args) => {
      const am = argMap(args);
      am.set("times", String(per));
      return `grapevine(${[...am].map(([k, v]) => `${k}=${v}`).join(", ")})`;
    }) : l));
  }
  // "... and clap" at the end: the drill ends on the clap
  const tail = (text.replace(/(repeat|rest|switch|alternate)[^.]*\.?\s*$/, "").trim().split(/[.,;]|\bthen\b|\band\b/).filter((x) => x.trim()).pop() || "").trim();
  if (/^(finish with (a )?|end with (a )?)?clap\w*( your hands)?( once| twice)?$/.test(tail) && lines.length && !names(lines[lines.length - 1]).includes("clap")) lines.push("clap");
  // "grapevine to the right, clap, then grapevine back to the left and clap", "shuffle left, touch the ground, shuffle
  // back right, touch the ground again": a clap / touch after each move, on its own
  for (const [mark, said, last] of [["clap", /\bclap\w*/g, /^(finish with (a )?|end with (a )?)?clap/],
    ["touch_low", /\btouch\w* (the )?(floor|ground|line|cone|deck|grass|turf|mat)\b|\btouch\w* it (with|down)\b/g, /^touch\w* (the )?(floor|ground|line|cone|deck|grass|turf|mat)( again)?$/]]) {
    const marks = (drillSteps(text).match(said) || []).length;
    const isMove = (l) => names(l).some((n) => n !== mark && MOTIONS[n] && MOTIONS[n].kind !== "pose");
    if (marks < 2 || !last.test(tail) || /\b(while|as|during) (you )?(clap|touch)|\b(clap|touch)\w* (while|as|during|overhead|above|under)\b/.test(text)
      || lines.filter(isMove).length !== marks) continue;
    const out = [];
    for (const l of lines) {
      if (isMove(l)) {
        const tl = (l.match(/\s+[x*]\s*\d+\s*$/) || [""])[0];
        out.push(l.slice(0, l.length - tl.length).split("+").map((x) => x.trim()).filter((x) => itemName(x) !== mark).join(" + ") + tl, mark);
      } else if (names(l).join() !== mark) out.push(l);
    }
    lines = out.filter((l) => l.trim() !== "loop").concat(out.some((l) => l.trim() === "loop") ? ["loop"] : []);
  }
  // a spinning kick, spin move or pirouette makes its own turn: a bare turn right before it is a second spin
  lines = lines.filter((l, i) => !(lines[i + 1] && names(lines[i + 1]).some((n) => SELF_SPIN.has(n))
    && names(l).some((n) => n === "pivot_turn" || n === "turn") && names(l).every((n) => n === "pivot_turn" || n === "turn" || (MOTIONS[n] && MOTIONS[n].kind === "pose"))));
  // "do one waltz box step": the same line written again and again is shown once
  lines = lines.filter((l, i) => {
    if (!i || l.trim() !== lines[i - 1].trim()) return true;
    const words = names(l).filter((n) => MOTIONS[n] && MOTIONS[n].kind !== "pose").map((n) => n.replace(/_/g, " "));
    return !words.some((w) => new RegExp(`\\b(one|a single|just one|once)\\s+(\\w+\\s+)?${w}\\b`).test(text.replace(/-/g, " ")));
  });
  // the same skill on two lines in a row, each line's only skill ("stance + two_hand_side_pass / stance +
  // two_hand_side_pass(side=left)"; a wind-up, the slapshot and its follow-through each drawn as the strike), said
  // once: one, the line with more on it (or the later one)
  {
    const steps = drillSteps(text).replace(/-/g, " ");
    const own = steps.replace(/\b(take|takes|taking|catch\w*|receiv\w*|collect\w*|get|gets|getting|accept\w*|gather\w*|field\w*) (\w+ ){0,3}(pass|ball|throw|feed|kick)\w*/g, " ")
      .replace(/\b(forehand|backhand) (corner|side|court|alley|wing|tramline)s?\b/g, " ");
    const acts = (l) => names(l).filter((n) => MOTIONS[n] && MOTIONS[n].kind === "action" && !TRAVEL.has(n));
    // the skills besides poses and travel (skating into the shot) must be the same on both lines
    const core = (l) => names(l).filter((n) => MOTIONS[n] && MOTIONS[n].kind !== "pose" && !TRAVEL.has(n)).sort().join();
    const GENERIC = /^(two|one|hand|hands|high|low|level|over|back|front|side|left|right|ground|ready|stance|step|full|half|quick|single|double|jump|jumping|running|overhead|forward|reverse|standing|arm|arms|leg|legs|foot|body|ball)$/;
    lines = lines.reduce((out, l) => {
      const prev = out.length ? out[out.length - 1] : "";
      const a = acts(l), b = prev ? acts(prev) : [];
      if (a.length !== 1 || b.length !== 1 || a[0] !== b[0] || TRAVEL.has(a[0]) || core(l) !== core(prev) || /\s[x*]\s*\d+\s*$/.test(l) || /\s[x*]\s*\d+\s*$/.test(prev)
        || /\btimes\s*=\s*[2-9]/.test(l + prev) || steps.trim().split(/\s+/).length < 6) { out.push(l); return out; }
      const verbs = a[0].split("_").filter((w) => w.length > 2 && !GENERIC.test(w));
      const said = verbs.flatMap((v) => own.match(new RegExp(`\\b(\\w+ )?${v.replace(/e$/, "")}\\w*`, "g")) || []);
      const counted = /\b(\d+|two|three|four|five|six|ten|twice|times|reps?|sets?|each|again|another|repeat\w*|until|several|few|series|both (sides|legs|arms|ways|directions)|alternat\w*|then the other|other side)\b/;
      const once = said.length === 0 ? !counted.test(steps)
        : said.length === 1 && !(/s$/.test(said[0]) && !verbs.includes(said[0].split(" ").pop())) && !/^(two|three|four|five|2|3|4|5|double|triple|more|some|several|few)\b/.test(said[0])
          && !/\b(again|another|twice|repeat\w*|both (sides|ways)|each (side|way)|then the other|other side)\b/.test(steps);
      if (!once) { out.push(l); return out; }
      const travel = (x) => names(x).filter((n) => TRAVEL.has(n));
      // "hit the backhand, then recover to the center" drawn as the stroke again on the run: the run alone
      if (travel(l).some((n) => /^(run|walk|shuffle|backpedal|carioca|skating_stride|crossover_skating|backward_skating)$/.test(n)) && !travel(prev).length) {
        const rest = l.replace(/\s+[x*]\s*\d+\s*$/, "").split("+").map((x) => x.trim()).filter((x) => itemName(x) !== a[0]).join(" + ");
        out.push(rest || l);
        return out;
      }
      // the one kept takes the other's settings it lacks ("squat(depth=0.9)" then "squat + front_rack")
      const [keep, drop] = l.split("+").length >= prev.split("+").length ? [l, prev] : [prev, l];
      // (a stride under the line that goes stays: "stride_step + swing / swing + swing_finish" keeps its step)
      if (travel(drop).some((n) => !travel(keep).includes(n))) { out.push(l); return out; }
      const da = argMap(((drop.match(new RegExp(`\\b${a[0]}\\(([^)]*)\\)`)) || [])[1]) || "");
      out[out.length - 1] = keep.replace(new RegExp(`\\b${a[0]}(\\(([^)]*)\\))?`), (m, g, args) => {
        const ka = argMap(args || "");
        for (const [k, v] of da) if (!ka.has(k) && !/^(delay|hold|times)$/.test(k)) ka.set(k, v);
        return ka.size ? `${a[0]}(${[...ka].map(([k, v]) => `${k}=${v}`).join(", ")})` : a[0];
      });
      return out;
    }, []);
  }
  // "do three deadlifts, then three rows, then shrug": a lone line repeating an earlier counted exercise after
  // other moves is the model splitting the count, so its reps join the first line
  {
    const steps = drillSteps(text).toLowerCase().replace(/-/g, " ");
    const single = (l, n) => names(l).every((m) => m === n || (MOTIONS[m] && MOTIONS[m].kind === "pose"));
    const reps = (l, n) => Number((l.match(new RegExp(`\\b${n}\\([^)]*\\btimes\\s*=\\s*(\\d+)`)) || [, 1])[1]);
    for (let i = 0; i < lines.length; i++) {
      for (const n of names(lines[i])) {
        if (!MOTIONS[n] || MOTIONS[n].kind === "pose" || TRAVEL.has(n) || !single(lines[i], n) || /\s[x*]\s*\d+\s*$/.test(lines[i])) continue;
        const ph = n.replace(/_/g, " ");
        if ((steps.match(new RegExp(`\\b${ph}`, "g")) || []).length !== 1 || !new RegExp(`\\b(two|three|four|five|six|ten|\\d+) ${ph}`).test(steps)) continue;
        // ("two salsa basic steps, a turn, then two more basic steps": the request names it again by its last word)
        const head = n.split("_").pop();
        if (head.length >= 4 && (steps.match(new RegExp(`\\b${head}`, "g")) || []).length > 1) continue;
        const j = lines.findIndex((l, k) => k > i + 1 && names(l).includes(n) && single(l, n) && !/\s[x*]\s*\d+\s*$/.test(l));
        if (j < 0) continue;
        const total = Math.min(3, reps(lines[i], n) + reps(lines[j], n));
        lines[i] = lines[i].replace(new RegExp(`\\b${n}(\\(([^)]*)\\))?`), (m, g, args) => {
          const a = argMap(args || ""); a.set("times", String(total)); return `${n}(${[...a].map(([k, v]) => `${k}=${v}`).join(", ")})`; });
        lines.splice(j, 1);
      }
    }
  }
  // the shot put glide ends with its own put: no second push, turn or throw after it
  lines = lines.filter((l, i) => !(i && lines.slice(0, i).some((x) => names(x).includes("shot_put_glide"))
    && names(l).every((n) => /^(push_throw|pivot_turn|turn|overhand_throw)$/.test(n) || (MOTIONS[n] && MOTIONS[n].kind === "pose"))
    && names(l).some((n) => /^(push_throw|pivot_turn|turn|overhand_throw)$/.test(n))));
  // "jab step, pull it back, jab again": back to the stance between the jabs, not a run
  if (/\b(pull|bring|draw|step)\w* (it|the foot|your foot|that foot) back\b|\breset\w*\b/.test(text))
    lines = lines.map((l, i) => (i && lines[i + 1] && names(l).includes("run") && names(l).every((n) => n === "run" || /^(ball_hold_hip|stick_ready|ready_arms)$/.test(n) || (MOTIONS[n] && MOTIONS[n].kind === "pose"))
      && names(lines[i - 1]).includes("jab_step") && names(lines[i + 1]).includes("jab_step")
      ? l.replace(/\s+[x*]\s*\d+\s*$/, "").split("+").map((x) => x.trim()).map((x) => (itemName(x) === "run" ? "stance(depth=0.5)" : x)).join(" + ") : l));
  // the same skill on both sides of a pose line ("overhand_throw / stand / stride_step + overhand_throw"), said once: the later one
  {
    const steps = drillSteps(text).replace(/-/g, " ");
    const acts = (l) => names(l).filter((n) => MOTIONS[n] && MOTIONS[n].kind === "action" && !TRAVEL.has(n));
    // (a stride between them is the same step into the swing: "level swing / stride_step / level swing")
    const still = (l) => names(l).every((n) => (MOTIONS[n] && MOTIONS[n].kind === "pose") || n === "stride_step");
    lines = lines.filter((l, i) => {
      const nx = lines[i + 1], nn = lines[i + 2];
      if (!nx || !nn || !still(nx) || acts(l).length !== 1 || acts(l).join() !== acts(nn).join() || TRAVEL.has(acts(l)[0]) || names(l).some((n) => MOTIONS[n] && MOTIONS[n].kind === "cycle")) return true;
      const verb = acts(l)[0].split("_").filter((w) => w.length > 3).pop() || "";
      const said = verb ? (steps.match(new RegExp(`\\b${verb.replace(/e$/, "")}\\w*`, "g")) || []).length : 0;
      return said > 1 || /\b(again|twice|another|repeat\w*|both (sides|ways|directions)|each (side|way)|two|three|\d+ times)\b/.test(steps);
    });
  }
  // getting up from a push-up or plank is standing up (the get-up rolls up from lying on the back)
  lines = lines.map((l, i) => (i && names(l).join() === "get_up_from_floor" && names(lines[i - 1]).some((n) => MOTIONS[n] && /\b(plank|push.?ups?|face down|prone|crawl|on hands and (feet|knees)|all fours)\b/i.test(MOTIONS[n].comment || ""))
    && !names(lines[i - 1]).some((n) => MOTIONS[n] && /\b(lying on the back|on the back)\b/i.test(MOTIONS[n].comment || "")) ? "stand" : l));
  // one pose written twice in a row with only its timing changed ("table_top(hold=0.6) / table_top(delay=0)"): once
  lines = lines.filter((l, i) => !(i && names(l).length === 1 && names(lines[i - 1]).length === 1 && names(l)[0] === names(lines[i - 1])[0]
    && MOTIONS[names(l)[0]] && MOTIONS[names(l)[0]].kind === "pose" && l.replace(/\b(hold|delay)\s*=\s*[\d.]+,?\s*/g, "").replace(/\(\s*\)/, "") === lines[i - 1].replace(/\b(hold|delay)\s*=\s*[\d.]+,?\s*/g, "").replace(/\(\s*\)/, "")));
  // hanging from a bar: legs swing under the hang (not standing leg swings), and dropping off lands (no run, rise or golf finish)
  if (lines.some((l) => names(l).includes("dead_hang")) && !/\b(run\w*|sprint\w*|jog\w*|ballet|toes|golf|club)\b/.test(drillSteps(text))) {
    const h = lines.findIndex((l) => names(l).includes("dead_hang"));
    lines = lines.map((l, i) => l.split("+").map((x) => x.trim()).map((x) => (i > h && /^(leg_swing|lateral_leg_swing)\b/.test(x) ? x.replace(/^\w+/, "hanging_knee_raise") : x))
      .filter((x) => !/^(swing_finish|releve|run|hinge)\b/.test(x) && !(i > h && /^arms_overhead\b/.test(x))).join(" + ")).filter((l) => l.trim());
    const sw = drillSteps(text).match(/\bswing(s|ing)? (your|the|both) legs\b(?:[^,.;]*?\b(\w+) times\b|[^,.;]*\b(twice)\b)?/);
    const hi = lines.findIndex((l) => names(l).includes("dead_hang"));
    if (sw && !lines.some((l) => names(l).includes("hanging_knee_raise"))) lines.splice(hi + 1, 0, `hanging_knee_raise(times=${NUMBER[sw[3] || sw[4]] || 2})`);
    if (/\b(drop\w*|land\w*|dismount\w*|let go)\b/.test(text) && !names(lines[lines.length - 1]).some((n) => /^(stop_and_stick|stand)$/.test(n))) lines.push("stop_and_stick");
  }
  // a bare jump right before a jump that strikes ("jump / jump + overhead_arm_strike") is one jump, unless two are asked
  if ((drillSteps(text).toLowerCase().match(/\bjump\w*|\bleap\w*/g) || []).length <= 1 && !/\b(twice|two jumps|double jump|again)\b/.test(text)) {
    lines = lines.filter((l, i) => !(lines[i + 1] && names(l).includes("jump") && names(l).every((n) => n === "jump" || (MOTIONS[n] && MOTIONS[n].kind === "pose"))
      && names(lines[i + 1]).includes("jump") && names(lines[i + 1]).some((n) => MOTIONS[n] && MOTIONS[n].kind === "action" && n !== "jump")));
  }
  // nobody gets up twice in a row
  lines = lines.filter((l, i) => !(i && names(l).join() === "get_up_from_floor" && names(lines[i - 1]).includes("get_up_from_floor")));
  // getting up from kneeling or a crouch is standing up, not a get-up from lying on the back
  lines = lines.map((l, i) => (i && names(l).join() === "get_up_from_floor"
    && names(lines[i - 1]).some((n) => /^(kneel|half_kneel|squat|low_crouch|crouch_hands_low|hands_on_knees|one_knee_hands_ready|stance|grappling_stance|sumo_squat|goblet_squat|horse_stance)$/.test(n))
    && !names(lines[i - 1]).some((n) => MOTIONS[n] && /\b(lying|lie|lies|on the back|face down|prone|supine)\b/i.test(MOTIONS[n].comment || "")) && !names(lines[i - 1]).some((n) => FLOOR_MOVES.has(n)) ? "stand" : l))
    .filter((l, i, a) => !(i && l === "stand" && names(a[i - 1]).includes("stand")));
  // a chip or putt "holds the finish low": the high swing finish is a full swing's
  if (CHIP_SHOT.test(text) || /\bputt\w*/.test(text)) {
    const out = [];
    for (const l of lines) {
      const prev = out.length ? out[out.length - 1] : "";
      if (!prev || !names(l).includes("swing_finish") || !names(prev).concat(names(l)).some((n) => /^(chip_swing|putt)$/.test(n))) { out.push(l); continue; }
      const rest = l.split("+").map((x) => x.trim()).filter((x) => itemName(x) !== "swing_finish").join(" + ");
      // a finish held on its own line: the stroke before it holds its end instead
      const hold = (l.match(/\bswing_finish\([^)]*\bhold=([\d.]+)/) || [])[1];
      if (!rest && hold) out[out.length - 1] = prev.replace(/\b(chip_swing|putt)(\(([^)]*)\))?/, (m, n, a, args) => `${n}(${[args && args.replace(/,?\s*hold=[\d.]+/, "").trim(), `hold=${hold}`].filter(Boolean).join(", ").replace(/^,\s*/, "")})`);
      if (rest) out.push(rest);
    }
    lines = out;
  }
  // "field the bunt and throw underhand to first", "flip the ball to the second baseman": the throw after the
  // fielding is the underhand toss (the pitch before it stays overhand)
  if (/\b(flip(s|ping)? (it|the ball)|(throw|throws|throwing|toss|tosses|tossing|feed|feeds) (it |the ball )?(underhand|underarm))\b/.test(text) && !/\b(overhand|overarm)\b/.test(text)) {
    const f = lines.reduce((k, l, i) => (names(l).some((n) => /^(low_scoop|scoop_ground_ball|catch|two_hand_catch_high)$/.test(n)) ? i : k), -1);
    const t = lines.findIndex((l, i) => i > f && names(l).includes("overhand_throw"));
    if (f >= 0 && t > f) lines[t] = lines[t].replace(/\boverhand_throw(\([^)]*\))?/, "underhand_toss").replace(/^stride_step(\([^)]*\))?\s*\+\s*/, "");
  }
  // "jump straight up with both hands high to contest": the hands go up on the jump, not on the steps before it
  if (/\bjump\w* (straight |right )?up (with|and)\b[^.;]*\b(hands?|arms?)\b/.test(text)) {
    lines = lines.map((l, i) => {
      const nx = lines[i + 1];
      if (!nx || !names(l).includes("arms_up_block") || !names(nx).includes("jump") || names(l).includes("jump")) return l;
      if (!names(nx).includes("arms_up_block") && !names(nx).some((n) => MOTIONS[n] && MOTIONS[n].parts.some((p) => /arm/.test(p)) && n !== "jump")) lines[i + 1] = `${nx.trim()} + arms_up_block`;
      return l.split("+").map((x) => x.trim()).filter((x) => itemName(x) !== "arms_up_block").join(" + ") || "stop_and_stick";
    });
  }
  // "drive your knee up, and land in the pit": the long jump drives the knee itself
  lines = lines.filter((l, i) => !(i && names(l).every((n) => n === "knee_drive" || (MOTIONS[n] && MOTIONS[n].kind === "pose")) && names(l).includes("knee_drive")
    && names(lines[i - 1]).some((n) => /^(long_jump|triple_jump|hurdle_step|high_jump)$/.test(n))));
  // "jump and turn around": the jump comes before the turn (drawn without it, the turn stays on the ground)
  if (/\bjump(s|ing)? (and|to) (turn|spin)\w*/.test(drillSteps(text).toLowerCase())) {
    const k = lines.findIndex((l) => names(l).some((n) => /^(turn|pivot_turn)$/.test(n)));
    if (k >= 0 && !names(lines[k]).includes("jump") && !(k && names(lines[k - 1]).includes("jump"))) lines.splice(k, 0, "jump");
  }
  // "catch the ball at your chest, take two steps, roll it out": one catch said, one drawn (the first)
  // ("..., break forward and catch the ball at its highest point": the catch ends the drill, so the last one is drawn)
  {
    const said = drillSteps(text).toLowerCase().replace(/-/g, " ");
    const hits = [...said.matchAll(/\b(catch\w*|receiv\w*|grab\w*|snag\w*|secure\w*|collect\w*|gather\w*|intercept\w*)/g)];
    if (hits.length === 1) {
      const all = lines.map((l, i) => (names(l).some((n) => CATCHES.test(n)) ? i : -1)).filter((i) => i >= 0);
      const endsOn = !/[,;]|\b(then|and|before|after)\b/.test(said.slice(hits[0].index).replace(/[.!?]\s*$/, ""));
      const keep = endsOn ? all[all.length - 1] : all[0];
      if (all.length) lines = lines.map((l, i) => (i === keep || (!endsOn && i < keep) || !names(l).some((n) => CATCHES.test(n)) ? l
        : l.split("+").map((x) => x.trim()).filter((x) => !CATCHES.test(itemName(x))).join(" + "))).filter((l) => l.trim());
    }
  }
  // "catch the high ball ..., land": one catch in the air, not a second on the landing
  lines = lines.map((l, i) => {
    if (!i || (drillSteps(text).match(/\bcatch\w*/g) || []).length > 1 || !names(lines[i - 1]).some((n) => /jump/.test(n))
      || !names(l).some((n) => /^(stop_and_stick|stand|stance)$/.test(n))) return l;
    const c = names(l).filter((n) => CATCHES.test(n) && names(lines[i - 1]).some((m) => CATCHES.test(m)));
    return c.length && names(l).length > 1 ? l.split("+").map((x) => x.trim()).filter((x) => !c.includes(itemName(x))).join(" + ") : l;
  });
  // a windmill pitch has its own release and follow-through: an overhand throw after it is a second throw
  if (!/\b(overhand|throw\w* to|base|bases|relay|cutoff)\b/.test(text)) {
    lines = lines.map((l, i) => (i && names(lines[i - 1]).includes("windmill_throw") && names(l).includes("overhand_throw")
      ? l.split("+").map((x) => x.trim()).filter((x) => !/^(overhand_throw|stride_step)\b/.test(x)).join(" + ") : l)).filter((l) => l.trim());
  }
  // a bunt is not a full swing
  if (lines.some((l) => names(l).includes("bunt")) && !/\b(swing\w*|slash\w*|hit away)\b/.test(text)) {
    lines = lines.map((l) => l.split("+").map((x) => x.trim()).filter((x) => itemName(x) !== "level_two_hand_swing").join(" + ")).filter((l) => l.trim());
  }
  // the triple jump and the long jump end in their own landing in the pit: no second jump after them
  lines = lines.filter((l, i) => !(i && ((names(lines[i - 1]).includes("triple_jump") && names(l).every((n) => /^(long_jump|jump|broad_jump)$/.test(n)))
    || (names(lines[i - 1]).includes("long_jump") && names(l).every((n) => /^(jump|broad_jump)$/.test(n))))));
  // "sprawl ..., then circle behind your partner on your knees": up on the knees, turning round behind (the model's
  // guesses for it, a push-up, a throw or guard, are not asked)
  {
    const steps = drillSteps(text).toLowerCase().replace(/-/g, " ");
    const at = lines.findIndex((l) => names(l).includes("sprawl"));
    if (at >= 0 && /\b(circl\w*|spin\w*|mov\w*|go|gets?|com\w*|scoot\w*|crawl\w*) (\w+ )?(around |round )?(behind|to the back|around)\b[a-z' ]*\bon (your|both|the) knees\b/.test(steps)) {
      const said = new Set(namedMotions(text));
      // (a named move after it stays, and so does coming back up to the feet)
      // (up from the knees is standing up, not a get-up from lying down)
      const rest = lines.slice(at + 1).filter((l) => names(l).some((n) => said.has(n) && n !== "kneel")
        || names(l).every((n) => /^(stand|stance|grappling_stance|get_up_from_floor|ready_arms|arms_hang)$/.test(n)))
        .map((l) => (names(l).join() === "get_up_from_floor" ? "stand" : l)).filter((l, i, a) => !(i && l === "stand" && names(a[i - 1]).includes("stand")));
      lines = [...lines.slice(0, at + 1), "kneel(hold=0.3) + turn(deg=90)", ...rest];
    }
    // "chip the end with your hands, release into the flat": the block comes first, then the route
    if (/\breleas(e|es|ing) (\w+ ){0,3}(flat|route|seam|downfield|pattern)\b/.test(steps)) {
      const b = lines.map((l, i) => (names(l).includes("push_block") ? i : -1)).filter((i) => i >= 0).pop();
      const r = lines.findIndex((l) => names(l).every((n) => n === "run" || (MOTIONS[n] && MOTIONS[n].kind === "pose")) && names(l).includes("run"));
      if (b !== undefined && r >= 0 && r < b && !lines.slice(b + 1).some((l) => names(l).includes("run"))) { const [l] = lines.splice(r, 1); lines.splice(b, 0, l); }
    }
    // "do two squat jumps" written as squats: each squat drives up into a jump
    if (SQUAT_JUMP.test(steps) && !lines.some((l) => names(l).some((n) => /^(jump|box_jump|tuck_jump|star_jump|jump_squat)$/.test(n)))) {
      // (a box jump's half squat and box squat are its load: one load, then the jumps)
      const sq = (l) => names(l).some((n) => /^(squat|box_squat)$/.test(n)) && names(l).every((n) => /^(squat|box_squat|stand|stance|ready_arms|arms_hang|jump_load)$/.test(n));
      const i = lines.findIndex(sq);
      if (i >= 0) {
        let j = i; while (j + 1 < lines.length && sq(lines[j + 1])) j++;
        const t = lines.slice(i, j + 1).map((l) => (l.match(/\btimes\s*=\s*(\d+)/) || l.match(/\s[x*]\s*(\d+)\s*$/) || [])[1]).find(Boolean);
        lines.splice(i, j - i + 1, "squat(end=0.5)", `jump(height=high${t ? `, times=${t}` : ""})`);
      }
    }
    // the box jump has its own dip: half squats written before it as its load go
    if (!/\bsquat/.test(steps)) {
      const load = (l) => names(l).includes("squat") && names(l).every((n) => /^(squat|stand|stance|ready_arms|arms_hang|jump_load)$/.test(n));
      for (let i = lines.length - 2; i >= 0; i--) if (names(lines[i + 1]).includes("box_jump") && load(lines[i])) lines.splice(i, 1);
    }
    // "take the snap, ..., roll out four steps": the rollout comes after the snap
    if (/\broll(s|ing)? out\b|\brollout\b/.test(steps)) {
      const c = lines.findIndex((l) => names(l).some((n) => CATCHES.test(n) || n === "center_snap"));
      const r = lines.findIndex((l) => names(l).includes("run") && names(l).every((n) => n === "run" || (MOTIONS[n] && MOTIONS[n].kind === "pose")));
      if (c > 0 && r >= 0 && r < c) { const [l] = lines.splice(r, 1); lines.splice(c, 0, l); }
    }
    // "run up the middle, stiff-arm a tackler": the stiff arm is thrown on the run, not before it
    if (/\b(run\w*|sprint\w*|burst\w*|accelerat\w*)\b[^.]*\bstiff.?arm/.test(steps)) {
      const sa = lines.findIndex((l) => names(l).includes("stiff_arm"));
      const r = lines.findIndex((l, i) => i > sa && names(l).includes("run"));
      if (sa >= 0 && r > sa && !lines.slice(0, sa + 1).some((l) => names(l).includes("run"))) {
        const items = lines[sa].split("+").map((x) => x.trim());
        const it = items.find((x) => itemName(x) === "stiff_arm").replace(/\(([^)]*)\)/, (m, a) => { const x = argMap(a); x.delete("delay"); return x.size ? `(${[...x].map(([k, v]) => `${k}=${v}`).join(", ")})` : ""; });
        lines[r] = `${lines[r]} + ${it}`;
        lines[sa] = items.filter((x) => itemName(x) !== "stiff_arm").join(" + ");
        lines = lines.filter((l) => l.trim());
      }
    }
    // the backstroke turn: roll onto the front for one pull into the flip turn (not laps of freestyle)
    if (/\broll(s|ing)? (over )?(onto|on to|to) (your|the) (front|stomach|belly|chest)\b/.test(steps) && /\b(backstroke|back crawl)\b/.test(steps) && !/\b(freestyle|front crawl)\b/.test(steps)) {
      lines = lines.map((l) => l.split("+").map((x) => x.trim()).map((x) => (itemName(x) === "front_crawl" ? "front_crawl(times=1)" : x)).join(" + "));
    }
  }
  // one skill the request names once, written on two lines in a row ("level_two_hand_swing / stride_step +
  // level_two_hand_swing"): shown once, on the later line
  if (!/\b(two(?! (hands?|feet|arms?)\b)|three|twice|again|repeat\w*|double|times|reps?|each|both|alternat\w*|series|combo)\b/.test(text)) {
    for (let i = lines.length - 2; i >= 0; i--) {
      // the next line with an action (a held pose in between does not part them)
      let j = i + 1;
      while (j < lines.length - 1 && names(lines[j]).every((n) => !MOTIONS[n] || MOTIONS[n].kind === "pose")) j++;
      const here = names(lines[i]), next = names(lines[j]);
      const dup = here.find((n) => next.includes(n) && MOTIONS[n] && MOTIONS[n].kind === "action" && !TRAVEL.has(n) && n !== "ball_carry");
      if (!dup) continue;
      const verb = dup.split("_").pop().replace(/e$/, "");
      // only when the request names it exactly once, in the singular, and both are the same side
      const said = drillSteps(text).match(new RegExp(`\\b${verb}\\w*`, "g")) || [];
      if (said.length !== 1 || new RegExp(`^${verb}e?s$`).test(said[0])) continue;
      const sideOf = (l) => ((l.match(new RegExp(`\\b${dup}\\(([^)]*)\\)`)) || [, ""])[1].match(/(side|direction)\s*=\s*(left|right)/) || [, , "right"])[2];
      if (sideOf(lines[i]) !== sideOf(lines[j])) continue;
      const parts = lines[i].replace(/\s+[x*]\s*\d+\s*$/, "").split("+").map((x) => x.trim());
      const rest = parts.filter((x) => itemName(x) !== dup);
      // the later line keeps the earlier one's settings when it has none ("squat(depth=0.9)")
      const mine = parts.find((x) => itemName(x) === dup).replace(/\s*,?\s*delay\s*=\s*[\d.]+\s*,?\s*/, (m) => (/,.*,/.test(m) ? ", " : "")).replace(/\(\s*\)/, "");
      if (mine.includes("(")) lines[j] = lines[j].replace(new RegExp(`\\b${dup}\\b(?!\\()`), mine);
      if (rest.length) lines[i] = rest.join(" + "); else lines.splice(i, 1);
    }
  }
  // the same skill named once, alone again on a later line ("post_up + drop_step / hand_dribble / drop_step"): a stray repeat
  if (!/\b(two(?! (hands?|feet|arms?)\b)|three|twice|again|repeat\w*|double|times|reps?|each|both|alternat\w*|series|combo|back and forth)\b/.test(text)) {
    // which of the two is the stray: the one out of the request's order with the lines between them
    // ("split_step / shuffle / overhead clear / split_step" for "... hit an overhead clear, then split step")
    const posOf = Object.fromEntries(inTextOrder(text, namedMotions(text), true, true).map(([n, p]) => [n, p[0]]));
    const lastAt = new Map();
    for (let j = 0; j < lines.length; j++) {
      const l = lines[j];
      const acts = names(l).filter((n) => MOTIONS[n] && MOTIONS[n].kind === "action" && !TRAVEL.has(n));
      const lone = acts.length === 1 && names(l).every((n) => n === acts[0] || (MOTIONS[n] && MOTIONS[n].kind === "pose"));
      const verb = acts.length === 1 ? acts[0].split("_").pop().replace(/e$/, "") : null;
      const said = verb ? (drillSteps(text).match(new RegExp(`\\b${verb}\\w*`, "g")) || []) : [];
      if (lone && lastAt.has(acts[0]) && acts[0].split("_").every((w) => new RegExp(`\\b${w}`).test(text)) && said.length === 1 && !/s$/.test(said[0]) && !/(left|right)/.test(l)) {
        const i = lastAt.get(acts[0]);
        const between = lines.slice(i + 1, j).flatMap(names).filter((n) => posOf[n] !== undefined);
        if (posOf[acts[0]] !== undefined && between.some((n) => posOf[n] < posOf[acts[0]]) && !/(left|right)/.test(lines[i])) {
          const rest = lines[i].replace(/\s+[x*]\s*\d+\s*$/, "").split("+").map((x) => x.trim()).filter((x) => itemName(x) !== acts[0]);
          if (rest.length) lines[i] = rest.join(" + "); else { lines.splice(i, 1); j--; }
          lastAt.set(acts[0], j);
        } else { lines.splice(j, 1); j--; }
        continue;
      }
      acts.forEach((n) => lastAt.set(n, j));
    }
  }
  // cricket batting: one stroke asked is one stroke (the last, after the footwork); "move back and across" is a step
  if (/\bcricket\b/.test(text) && /\b(bat|batting|batter|batsman|shot|stroke)\b/.test(text)) {
    const STROKE = /^(level_two_hand_swing|sweep_shot|vertical_two_hand_swing|forward_defense|low_two_hand_swing)$/;
    const at = lines.map((l, i) => (names(l).some((n) => STROKE.test(n)) ? i : -1)).filter((i) => i >= 0);
    const kinds = new Set(at.flatMap((i) => names(lines[i]).filter((n) => STROKE.test(n))));
    if (kinds.size === 1 && at.length > 1 && !/\b(two|three|four|five|twice|times|reps?|each|again|repeat\w*|until|series|both|several)\b/.test(drillSteps(text))) {
      lines = lines.map((l, i) => (i === at[at.length - 1] || !at.includes(i) ? l
        : l.replace(/\s+[x*]\s*\d+\s*$/, "").split("+").map((x) => x.trim()).filter((x) => !STROKE.test(itemName(x))).join(" + "))).filter((l) => l.trim());
    }
    if (/\bbatting stance\b/.test(text) && lines.some((l) => names(l).includes("side_on_batting_stance"))) {
      lines = lines.map((l) => l.replace(/\s+[x*]\s*\d+\s*$/, "").split("+").map((x) => x.trim()).filter((x) => itemName(x) !== "stance").join(" + ")).filter((l) => l.trim());
    }
    if (!/\b(run\w*|sprint\w*|jog\w*|dash\w*|chase|single|quick single|between the wickets|run.?up)\b/.test(text)) {
      lines = lines.map((l) => l.replace(/\brun(\([^)]*\))?(?=\s*(\+|$))/, "stride_step"));
      // "move back and across", "onto the back foot": the step goes back, not forward
      if (/\b(mov\w*|step\w*|go|get|press\w*|rock\w*|transfer\w*) (\w+ )?back\b|\bback foot\b|\bback and across\b/.test(text) && !/\b(forward|front foot|step\w* (in|out|down the))\b/.test(text)) {
        lines = lines.map((l) => l.replace(/\bstride_step(\([^)]*\))?(?=\s*(\+|$))/, "backpedal(times=1)")).filter((l, i, a) => !(i && l.trim() === a[i - 1].trim()));
      }
    }
  }
  // cricket: the defence makes its own stride; a stride from the bat grip keeps the grip
  lines = lines.filter((l, i) => !(names(l).join() === "stride_step" && lines[i + 1] && names(lines[i + 1])[0] === "forward_defense"));
  lines = lines.map((l, i) => {
    if (i === 0 || names(l).join() !== "stride_step") return l;
    const held = names(lines[i - 1]).find((n) => GRIP_POSES.has(n));
    return held ? `${l.replace(/(\s+[x*]\s*\d+)?\s*$/, (m) => ` + ${held}${m}`)}` : l;
  });
  return lines.join("\n");
}

// A held pose is the whole drill only when the description does not move on from it ("Standing starts:
// lean until you have to step, then sprint" is a start, not a stance).
const MOVES_ON = /\b(sprint|run|jog|jump|hop|bound|throw|swing|shoot|kick|step|accelerate|drive out|explode)/i;
// A description that names a side or a further phase ("slide right, then left") needs the model; the stored
// script of the name is then given to it as a hint.
const ADDS_PHASES = /\b(left|right|then|after|followed by|finish(es|ing)? with|before|into an?)\b/i;
function nameShortcut(movement, named = nameScript(drillName(movement))) {
  if (!named) return null;
  // the description names a motion the stored script does not have ("... three dolphin kicks and break out")
  if (missingNamed(named.script, namedMotions(movement)).length) return null;
  if (ADDS_PHASES.test(drillSteps(movement))) return null;
  // "Walk your defender in, plant and cut back out, show your hands and catch it": several steps, not just the name
  if (drillSteps(movement).split(/[,;.]|\band\b|\bthen\b/).filter((c) => /[a-z]{3,}/i.test(c)).length >= 3) return null;
  const poseOnly = !named.script.includes("\n") && named.script.split("+").every((it) => {
    const m = motionOf((it.trim().match(/^([a-z_][a-z0-9_]*)/) || [, ""])[1]);
    return m && m.kind === "pose";
  });
  return poseOnly && MOVES_ON.test(drillSteps(movement)) ? null : named;
}

// When the model cannot answer: the best stored recipe of the request's own sport (never another
// sport's skill), else a neutral athletic ready stance - never a loose word match from another activity
// (a golf swing drill once fell back to boxing jabs).
const SPORT_WORDS = ["basketball", "soccer", "tennis", "football", "baseball", "softball", "volleyball", "swimming", "cricket",
  "rugby", "golf", "hockey", "lacrosse", "pickleball", "badminton", "track", "gymnastics", "martial", "wrestling", "yoga"];
const fbStem = (w) => rstripS(w.length >= 7 && w.endsWith("ing") ? w.slice(0, -3) : w);
const fbWords = (text) => new Set(alphaWords(text).filter((w) => !STOP.has(w) && w.length > 2).map(fbStem));
export function recipeFallback(text) {
  const words = fbWords(text);
  const nameWords = fbWords(drillName(text));
  const sports = SPORT_WORDS.filter((s) => words.has(rstripS(s)) || words.has(s));
  let best = null, bestScore = 0;
  for (const r of RECIPE_INDEX) {
    const pw = new Set([...r.pw].map(fbStem));
    const hit = overlap(words, pw);
    if (!hit) continue;
    if (sports.length && !sports.includes(r.sport) && !(r.sport === "warm-ups" && hit >= pw.size)) continue;
    // words of the drill's own name count most; a phrase matched in full beats a partial match
    const score = 2 * hit + (hit === pw.size ? 1 : 0) + 3 * overlap(nameWords, pw) + (sports.includes(r.sport) ? 3 : 0);
    if (score > bestScore) { best = r; bestScore = score; }
  }
  if (!best || bestScore < 3) return null;
  return { canonical_name: best.phrase, steps: [], title: titleCase(best.phrase), coaching_cues: [], camera_view: "three_quarter",
    script: best.script, exact: false };
}
const READY = { canonical_name: "ready stance", steps: [], coaching_cues: [], camera_view: "three_quarter",
  script: "stance(width=wide, depth=0.4) + ready_arms(hold=1)" };

const SCRIPT_EFFORT = "none";   // GPT-5.1+ models take "none" (they reject "minimal")
// Whole request budget (distill + script); the fallback answers after it. Waiting costs nothing on the
// free plan (only CPU time counts), and a slower right answer beats a fast wrong one.
const SCRIPT_TIMEOUT_S = 15;
const DISTILL_TIMEOUT_S = 6;

// ---------------------------------------------------------------------------
// Call 1 (drill descriptions only): description -> the plain sequence of body movements to animate.
// Training-plan text mixes WHAT the athlete does with HOW (form cues), effort, rest, distances,
// logistics and benefits; the script model turned cues like "arm swing" into separate motions.
// ---------------------------------------------------------------------------
const DISTILL_SCHEMA = obj({
  title: { type: "string" },
  sport: { type: "string" },
  movements: { type: "array", items: { type: "string" } },
});

export const DISTILL_INSTRUCTIONS = `
You prepare a sports drill description for a 3D animation. Return the plain physical movements the
athlete's whole body performs, in order, for ONE representative repetition.

- title: the drill's name in 2-6 words. sport: the sport or activity (e.g. "track sprinting", "swimming").
- movements: 1-6 short steps (2-8 words), each a distinct whole-body movement in simple generic words,
  e.g. "crouch in a sprint start", "drive out into a sprint", "swim front crawl", "jog back".
- REMOVE everything that is not a separate movement: form and technique detail (hip drive, arm swing,
  knee drive, early vertical forearm, wrist snap, elbows at 90 degrees, trunk bracing, rotation,
  posture, staying tall, breathing, quick feet, soft landing), effort and intensity (brisk, powerful,
  explosive, non-max, controlled), rest, recovery and transitions, distances, laps, sets, reps, rounds,
  times, stations, setup, equipment, partners, and why the drill helps.
- Arm actions that belong to a movement (the arm swing of a run or an approach, a follow-through) are
  part of that movement, never their own step. Phases that differ only in emphasis are ONE step.
- Keep specific skills the description names (A-skips, a crossover dribble, a jump shot, a spike, a
  crow hop) in their sport's words.
- If the drill names stations or segments without saying what they are, show its core movement once
  (e.g. a sprint warm-up: a sprint start into an acceleration and an upright sprint); never invent
  unrelated exercises.
`.trim();

const wordCount = (t) => (t.match(/[A-Za-z]+/g) || []).length;

/** Long or multi-sentence requests are drill descriptions and go through the distill call first. */
export function needsDistill(text) {
  const sentences = (text.match(/[.!?](\s|$)/g) || []).length;
  return wordCount(text) > 18 || sentences > 1;
}

export async function distillDrill(env, movement, timeoutMs) {
  const [out, meta] = await callModel(env, DISTILL_INSTRUCTIONS, movement.trim(), {
    effort: SCRIPT_EFFORT, schema: DISTILL_SCHEMA, name: "drill_movements", maxTokens: 800, timeoutMs,
  });
  const moves = (out.movements || []).map((m) => String(m).trim()).filter(Boolean).slice(0, 6);
  if (!moves.length) throw new Error("no movements");
  const text = `${out.sport ? out.sport.trim() + ": " : ""}${moves.join(", then ")}`;
  return { text, title: String(out.title || "").trim(), movements: moves, meta };
}

const SECOND_PERSON = /\b(two|2|both|pairs?|couple|three|four) (\w+ )?(people|players|athletes|fencers|boxers|fighters|wrestlers|dancers|partners|of)\b|\b(partner|opponent|sparring|spar|versus|vs|each other|one another|duel|bout|rally)\b/;
/** The second person's lines: plain names that compile, or nothing (the viewer then works out the answer itself). */
function cleanPartner(script) {
  const s = String(script || "").trim();
  if (!s) return "";
  try { const t = resolveNames(tidyModelScript(s)); compileScript(t, { validateOnly: true }); return t; } catch (e) { return ""; }
}

/** Text -> motion script in ONE fast model call; a local database match answers when the model fails. */
export async function planScript(env, movement, extra = "") {
  movement = deaccent(movement);
  const t0 = Date.now();
  const elapsed = () => (Date.now() - t0) / 1000;
  const local = localScript(movement);
  if (local && local.exact && !extra.trim()) {
    return [local, [{ stage: "local", seconds: Math.round(elapsed() * 100) / 100, script: local.script }]];
  }
  const nameHit = extra.trim() ? null : nameScript(drillName(movement));
  const named = nameHit && nameShortcut(movement, nameHit);
  if (named) return [named, [{ stage: "local-name", seconds: Math.round(elapsed() * 100) / 100, script: named.script }]];
  const timeout = Number(env.MOTION_SCRIPT_TIMEOUT || SCRIPT_TIMEOUT_S);
  const calls = [];
  let subject = movement.trim();
  let distilled = null;
  if (needsDistill(subject)) {
    try {
      distilled = await distillDrill(env, subject, DISTILL_TIMEOUT_S * 1000);
      subject = distilled.text;
      calls.push({ stage: "distill", ...distilled.meta, movements: distilled.movements });
    } catch (exc) {
      if (exc.status === 503) throw exc;
      calls.push({ stage: "distill-skipped", seconds: Math.round(elapsed() * 10) / 10,
        reason: `${exc.name === "AbortError" ? "Timeout" : exc.name}: ${String(exc.message).slice(0, 80)}` });
    }
  }
  // The distilled steps lose the drill's name: a named skill ("Triple jump phases", "Split dodge finish")
  // must still reach the model, and so must every motion the request names outright.
  const original = `${movement} ${extra}`;
  const title = drillName(movement) || (distilled && distilled.title) || "";
  const must = namedMotions(original);
  let request = (distilled && title ? `Drill name: ${title} (a name can be a nickname: animate what the athlete does)\n` : "") +
    `Request: ${subject}` + (extra.trim() ? `\nNotes: ${extra.trim()}` : "");
  if (must.length) request += `\nThe request names these motions; the script must use each of them: ${must.join(", ")}`;
  if (distilled && SECOND_PERSON.test(movement.toLowerCase())) request += "\nA second person takes part (see partner_script).";
  if (nameHit) request += `\nStored script for "${nameHit.canonical_name}" (use it for that movement):\n${nameHit.script}`;
  const hints = relevantRecipes(subject + " " + extra);
  if (hints.length) request += "\n\nMost relevant recipes for this request (adapt them):\n" + hints.join("\n");
  const catalogFor = `${subject} ${distilled ? title : ""} ${must.map((n) => n.replace(/_/g, " ")).join(" ")} ${extra}`;
  let lastExc = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    const budget = timeout - elapsed();
    if (attempt && budget < 4) break;
    try {
      const [raw, meta] = await callModel(env, scriptInstructions(catalogFor), request, {
        effort: SCRIPT_EFFORT, schema: SCRIPT_SCHEMA, name: "motion_script", maxTokens: 3000, timeoutMs: budget * 1000, early: PLAN_END,
      });
      if (meta.rest) Object.defineProperty(raw, "rest", { enumerable: false, value: meta.rest.then((full) => { raw.what_happens = full.what_happens || []; return raw; }, () => raw) });
      raw.partner_script = cleanPartner(raw.partner_script);
      raw.script = cleanScript(raw.script, original, subject, must);
      compileScript(raw.script, { validateOnly: true });   // lenient: only fails if nothing usable is left
      let stage = attempt ? "script-retry" : "script";
      // A motion the request names outright is missing: one more call with the draft and what it left out
      // (when there is time; the draft stands otherwise or if the second answer is not better).
      const missing = missingNamed(raw.script, must);
      if (missing.length && timeout - elapsed() >= 5) {
        try {
          const note = `\n\nA first draft of the script was:\n${raw.script}\nIt leaves out ${missing.join(", ")}, which the ` +
            "request names. Write the whole script again, showing every step of the request in order.";
          const [fixed, meta2] = await callModel(env, scriptInstructions(catalogFor), request + note, {
            effort: SCRIPT_EFFORT, schema: SCRIPT_SCHEMA, name: "motion_script", maxTokens: 3000, timeoutMs: (timeout - elapsed()) * 1000,
          });
          fixed.partner_script = cleanPartner(fixed.partner_script);
          fixed.script = cleanScript(fixed.script, original, subject, must);
          compileScript(fixed.script, { validateOnly: true });
          if (missingNamed(fixed.script, must).length < missing.length) {
            Object.assign(raw, fixed);
            stage += "-fixed";
            meta.seconds = Math.round((meta.seconds + meta2.seconds) * 10) / 10;
          }
        } catch (exc) {
          if (exc.status === 503) throw exc;
        }
      }
      if (missingNamed(raw.script, must).length) {
        const filled = cleanScript(insertMissing(raw.script, original, must), original, subject, must);
        try { compileScript(filled, { validateOnly: true }); if (filled !== raw.script) { raw.script = filled; stage += "-filled"; } } catch (exc) { /* keep the draft */ }
      }
      if (distilled && distilled.title) raw.title = distilled.title;
      return [raw, [{ stage, ...meta, script: raw.script }, ...calls]];
    } catch (exc) {
      if (exc.status === 503) throw exc;
      lastExc = exc;
    }
  }
  let fallback = (local && local.exact ? local : null) || (distilled && nameScript(distilled.title)) ||
    recipeFallback(`${movement} ${subject} ${extra}`) || { ...READY, title: (drillName(movement) || movement.trim()).slice(0, 60) };
  // the stored answer, plus the motions the request names that it leaves out (in the order named)
  const lacking = missingNamed(fallback.script, inTextOrder(original, must));
  if (lacking.length && !(local && local.exact)) {
    const script = cleanScript(`${fallback.script}\n${lacking.map((n) => (n === "run" ? "run(pace=sprint)" : n)).join("\n")}`, original, subject, must);
    try { compileScript(script, { validateOnly: true }); fallback = { ...fallback, script }; } catch (exc) { /* keep the stored one */ }
  }
  const reason = lastExc ? `${lastExc.name === "AbortError" ? "Timeout" : lastExc.name}: ${String(lastExc.message).slice(0, 120)}` : "no time left";
  return [fallback, [{ stage: "local-fallback", seconds: Math.round(elapsed() * 10) / 10, reason, script: fallback.script }, ...calls]];
}

// ---------------------------------------------------------------------------
// Responses
// ---------------------------------------------------------------------------
export function mirrorText(text) {
  return String(text).replace(/\b(left|right)\b/gi, (word) => {
    const out = word.toLowerCase() === "left" ? "right" : "left";
    if (word === word.toUpperCase()) return out.toUpperCase();
    return word[0] === word[0].toUpperCase() ? out[0].toUpperCase() + out.slice(1) : out;
  });
}

export function sparse(frames) {
  return frames.map((f) => {
    const s = {};
    for (const k in f) {
      const v = f[k];
      if (k.startsWith("_")) continue;
      if (Math.abs(v) >= SPARSE_EPS_DEG || (k === "rooty" && Math.abs(v) >= 0.001)) s[k] = v;
    }
    return s;
  });
}

export function scriptResponse(env, raw, side, calls, cached) {
  const compiled = compileScript(raw.script || "", { dominantSide: side });
  const text = side === "left" ? mirrorText : (t) => t;
  return {
    frames: sparse(compiled.frames),
    playback_fps: compiled.fps,
    duration_seconds: compiled.duration_seconds,
    loop: compiled.loop,
    camera_view: VIEWS.includes(raw.camera_view) ? raw.camera_view : "three_quarter",
    ground: compiled.ground,
    dominant_side: side,
    title: text(raw.title || ""),
    movement_summary: (raw.steps || []).join("; "),
    coaching_cues: (raw.what_happens || raw.coaching_cues || []).map(text),
    script: raw.script || "",
    plan: { script: raw.script || "", steps: raw.steps ?? null, lines: compiled.lines },
    report: { ...compiled.report, playback_time_scale: 1.0 },
    model: MODEL,
    llm_calls: calls,
    cached,
    engine_version: ENGINE_VERSION,
  };
}

export { ScriptError };

// Warm-up at module load (Worker start-up time, not request CPU time): build the retrieval indexes
// and let the JIT see the hot paths once, so a request's CPU stays well under the free plan's 10 ms.
export function warmUp() {
  catalogIndex();
  scriptInstructions("warm up sprint and backpedal then jump shot and tennis forehand");
  localScript("zig zag cone drill with a crossover dribble");
  compileScript("stance(width=wide, depth=0.5) + forehand\nfighting_stance + guard + jab x2\nrun(pace=sprint)", { validateOnly: true });
}
