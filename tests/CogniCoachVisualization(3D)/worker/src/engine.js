// Text -> motion script -> frames. A port of the script pipeline in motion_engine.py:
// instant phrases, request-specific catalog retrieval, ONE gpt-5-mini call, then the compiler.
import { ALIASES, CATALOG, ENGINE_DATA_VERSION, MOTIONS, MOTION_NAMES, NAME_ALIASES, RECIPES } from "./db.js";
import { compileScript, ScriptError } from "./script.js";
import { sportGate } from "./sport_gate.js";

export const ENGINE_VERSION = `${ENGINE_DATA_VERSION}-worker3`;
export const VIEWS = ["front", "side", "three_quarter", "back"];
// Only the cheap text model - deliberately not configurable.
export const MODEL = "gpt-5-mini";
const SPARSE_EPS_DEG = 0.05;

const obj = (props) => ({ type: "object", properties: props, required: Object.keys(props), additionalProperties: false });
const SCRIPT_SCHEMA = obj({
  canonical_name: { type: "string" },
  steps: { type: "array", items: { type: "string" } },
  title: { type: "string" },
  what_happens: { type: "array", items: { type: "string" } },
  camera_view: { type: "string", enum: VIEWS },
  script: { type: "string" },
});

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

const RECIPE_INDEX = RECIPES.map(([sport, phrase, script]) => ({
  pw: contentWords(phrase),
  sw: new Set(alphaWords(sport).map(rstripS)),
  sport: sport.split(" ")[0].toLowerCase(),
  phrase,
  script,
  line: `${sport.split(" ")[0].toLowerCase()} ${phrase}: ${script.replace(/\n/g, " / ")}`,
}));

export function relevantRecipes(text, n = 8) {
  const words = contentWords(text);
  const scored = [];
  for (const r of RECIPE_INDEX) {
    const score = 2 * overlap(words, r.pw) + overlap(words, r.sw);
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
3. title, what_happens (2-5 short bullets describing what the animated athlete does, in order, in
   present tense, e.g. "Drives out of a crouched start", "Accelerates into an upright sprint". Describe
   the movement only: never instructions, form tips, effort levels or keep/stay/focus phrasing),
   camera_view (side for forward/back motion and swimming, front for side-to-side motion,
   three_quarter otherwise).
4. script: the steps written in the motion language below.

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
  sequence (the viewer loops the clip) and skip equipment setup, partners and the reasons it helps.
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
export async function callModel(env, instructions, input, { effort, schema, name, maxTokens, timeoutMs, model }) {
  if (!env.OPENAI_API_KEY) {
    const e = new Error("OPENAI_API_KEY is not configured for the motion service.");
    e.status = 503;
    throw e;
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), Math.max(500, timeoutMs));
  const t0 = Date.now();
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
      }),
    });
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
    clearTimeout(timer);
  }
}

// Model scripts for long drill descriptions sometimes copy the plan's full counts (push_up(times=10),
// "x10", hold=30): the clip shows one representative rep and loops, so counts and holds are capped.
export function tidyModelScript(script) {
  return script
    .replace(/\btimes\s*=\s*(\d+)/g, (m, n) => (Number(n) > 3 ? "times=3" : m))
    .replace(/\bhold\s*=\s*(\d+(?:\.\d+)?)/g, (m, n) => (Number(n) > 1.5 ? "hold=1.5" : m))
    .replace(/(\s[x*]\s*)(\d+)\s*$/gm, (m, x, n) => (Number(n) > 3 ? `${x}3` : m));
}

const TWO_HAND_SWING = /\b(golf|club|clubs|tee|iron|driver|wedge|bunker|fairway|bat|bats|batting|batter|hitting|hitter|swings?|swinging|drives?|pull shot|cut shot|sweep shot)\b/;
const COMBAT = /\b(box|boxing|boxer|fight|fighting|fighter|kickbox\w*|martial|mma|muay|karate|taekwondo|sparring|shadow ?box\w*|punch\w*|guard|jabs?|uppercuts?|hooks?|combos?|heavy bag|double end|speed bag|slips?|parry|bob and weave|clinch|elbow strikes?|roundhouse|one two|1 2)\b/;
const YOGA = /\b(yoga|pose|poses|stretch\w*|flow|cool.?down|mobility|flexibility|salutation|vinyasa|pilates|balance hold|warrior (one|two|three|[123]|i{1,3})|lotus|cross.?legged|bound angle|half moon|asana)\b/;
const CLUB_SWING = /\b(golf|club|clubs|tee|iron|driver|wedge|bunker|fairway|chip|pitch shot|hockey|stick|hurling|hurley|camogie|shinty|croquet|slapshot|slap shot|scythe)\b/;

// Motions that only make sense in one context. The fast model sometimes picks them by a shared word
// ("crow hop" -> crow_pose, an approach's "arm swing" -> arm_swings); they stay only when the request
// itself calls for that context. A replacement (or null = drop) is used otherwise.
const CONTEXT_MOTIONS = {
  // "arm swing" is also the spike or jump arm action: the warm-up exercise needs a warm-up
  arm_swings: { ok: /\barm circles?\b|\b(warm.?up|loosen|mobility|dynamic)\b.*\barm swings?\b|\barm swings?\b.*\b(warm.?up|loosen|mobility|dynamic)\b/, use: null },
  goalkeeper_set: { ok: /\bgoal.?keep|\bkeeper\b|\bgoalie\b|\bsaves?\b/, use: null },
  tip_off_ready: { ok: /\btip.?off\b|\bjump ball\b|\btip.?in\b/, use: null },
  crow_pose: { ok: /\byoga\b|\bcrow pose\b/, use: (t) => (/\bcrow.?hop/.test(t) ? "stride_step" : null) },
  chest_trap: { ok: /\bchest (trap|control)|\btrap\b.*\bchest\b|\bchest\b.*\b(soccer|football)\b/, use: null },
  guard: { ok: COMBAT, use: null },
  high_v: { ok: /\bcheer|\bhigh v\b/, use: null },
  // two-hand club / bat poses and the club swing: never in a racket sport (a tennis "finish over the
  // shoulder" is part of forehand_swing)
  swing_top: { ok: TWO_HAND_SWING, use: null },
  swing_finish: { ok: TWO_HAND_SWING, use: null },
  low_two_hand_swing: { ok: CLUB_SWING, use: null },
  // the CrossFit wall ball shot; lacrosse "wall ball" is throwing and catching with the stick
  wall_ball: { ok: /\b(medicine|med ball|crossfit|squat|thruster|wod)\b/, use: (t) => (/\blacrosse|\bstick\b/.test(t) ? "overhand_throw" : null) },
  six_step: { ok: /\bbreak.?danc|\bb.?boy|\bsix.?step\b/, use: null },
  shoulder_stand: { ok: /\byoga\b|\bshoulder.?stand\b|\bcandle\b/, use: null },
  // the center snaps the ball; a quarterback "under center" takes the snap
  center_snap: { ok: /\b(long.?snap\w*|snapper|snap(s|ping)? the ball|hikes? the ball|hiking the ball|center snaps?)\b/, use: null },
  // a box step-up and the step-aerobics steps need a box, bench or step
  step_up: { ok: /\b(box|bench|step.?ups?|stairs?|platform|onto (a|the) step)\b/, use: null },
  knee_up_step: { ok: /\b(aerobic|step class|on the step|onto the step|step platform|stepper)\b/, use: () => "knee_drive" },
  basic_step: { ok: /\b(aerobic|step class|on the step|onto the step|step platform|stepper)\b/, use: null },
  v_step: { ok: /\b(aerobic|step class|on the step|onto the step|step platform|stepper)\b/, use: null },
  repeater_step: { ok: /\b(aerobic|step class|on the step|onto the step|step platform|stepper)\b/, use: null },
  // a running long jump needs a runway or pit; "jump forward" is a standing broad jump
  long_jump: { ok: /\b(long.?jump\w*|pit|sand|runway|run.?up|approach|triple jump)\b/, use: () => "broad_jump" },
  precision_jump_landing: { ok: /\b(parkour|precision)\b/, use: null },
  // a boxing stance only in combat sports; an "athletic stance" is stance
  fighting_stance: { ok: COMBAT, use: () => "stance" },
  // a crouched track start only when the request starts from a crouch or blocks
  sprint_start: { ok: /\b(sprint starts?|crouch\w*|blocks?|starting position|on your marks|three.point|four.point|falling starts?|block starts?|drive phase|low start)\b/, use: null },
  // hands up as a passing target is not a high hand contesting a shot
  hands_target: { ok: /^(?![\s\S]*\b(contest\w*|high hand|closeout|close out|hand up)\b)/, use: () => "one_arm_up" },
  overhead_two_hand_strike: { ok: /\b(kendo|axe|chop\w*|sledge\w*|hammer|wood)\b/, use: null },
  lateral_bound: { ok: /\b(bound\w*|skater|lateral jumps?|leap\w*|lateral hops?)\b/, use: null },
  balance_point: { ok: /\b(balance point|pitch\w*|throw\w*|leg lift|knee lift|wind.?up)\b/, use: null },
  kick_save: { ok: /\b(kick save|pad save|leg pad|stack the pads)\b/, use: null },
  kb_windmill: { ok: /\b(kettlebell|kb|dumbbell)\b/, use: null },
  // yoga poses by a shared word ("Warrior Sprints", "Cobra Strike", "Tree drill") are not yoga
  warrior_pose: { ok: YOGA, use: null }, warrior_one: { ok: YOGA, use: null }, warrior_three: { ok: YOGA, use: null },
  reverse_warrior: { ok: YOGA, use: null }, tree_pose: { ok: YOGA, use: null }, triangle_pose: { ok: YOGA, use: null },
  chair_pose: { ok: YOGA, use: () => "squat" }, eagle_pose: { ok: YOGA, use: null }, dancer_pose: { ok: YOGA, use: null },
  half_moon: { ok: YOGA, use: null }, mountain_pose: { ok: YOGA, use: () => "stand" }, downward_dog: { ok: /\b(yoga|pose|stretch\w*|flow|cool.?down|mobility|flexibility|salutation|vinyasa|pilates|down.?dog|inchworm|bear)\b/, use: null },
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

export function oneSkillPerLine(script) {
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
        const ga = CORE_GENERIC.has(a.name), gb = CORE_GENERIC.has(b.name);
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
    const items = body.split("+").map((x) => x.trim()).filter(Boolean);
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
  "stickhandling", "putt", "bunt", "dunk", "sculling"]);
const stemS = (w) => w.replace(/s$/, "");
const PHRASE_MOTION = (() => {
  const out = [];
  for (const n of MOTION_NAMES) {
    if (NOT_NAMED.has(n) || !(n.includes("_") || ONE_WORD.has(n))) continue;
    const ph = n.replace(/_/g, " ");
    out.push([` ${ph} `, n], [` ${ph}s `, n]);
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
export function namedMotions(text) {
  // phrases never run across punctuation ("cheek to the side, chest up" does not name side_chest)
  const flat = ` ${String(text).toLowerCase().replace(/-/g, " ").split(/[.,;:!?()]+/)
    .map((c) => alphaWords(c).join(" ")).join(" | ")} `;
  const found = [];
  for (const [ph, n] of PHRASE_MOTION) {
    if (!found.includes(n) && flat.includes(ph) && contextFilter(n, text) === n && sportGate(n, text) === n) found.push(n);
  }
  return found;
}

// A spike, attack or jump smash is hit in the air: the arm strike gets its jump (the model sometimes put
// the strike after a crouch, or the jump on the line before, so the hit came after the landing).
const ATTACK = /\b(spik\w*|jump smash\w*|jump(s|ing)? and (hit|smash|spike|attack)\w*|approach\w*|attack\w*|kill)\b/;
export function attackJump(script, requestText) {
  const text = requestText.toLowerCase();
  if (!ATTACK.test(text) || (/\bserv\w*/.test(text) && !/\b(approach\w*|spik\w*|attack\w*|jump smash)/.test(text))) return script;
  const lines = script.split("\n");
  const out = [];
  for (const line of lines) {
    if (!/\boverhead_arm_strike\b/.test(line) || /\b(jump|jumping_overhead_serve)\b/.test(line.replace(/\bjump_load\b/g, ""))) { out.push(line); continue; }
    const prev = out.length ? out[out.length - 1].trim() : "";
    if (/^jump(\([^)]*\))?$/.test(prev)) out.pop();
    const strike = (line.match(/overhead_arm_strike(\([^)]*\))?/) || ["overhead_arm_strike"])[0];
    out.push(`jump(height=high) + ${/delay\s*=/.test(strike) ? strike : strike.replace(/^overhead_arm_strike(\(([^)]*)\))?/, (m, a, args) => `overhead_arm_strike(${args ? args + ", " : ""}delay=0.1)`)}`);
  }
  return out.join("\n");
}

const scriptNames = (script) => new Set((script.match(/(?:^|\+)\s*([a-z_][a-z0-9_]*)/gm) || []).map((x) => x.replace(/[+\s]/g, "")));
export const missingNamed = (script, must) => { const have = scriptNames(script); return must.filter((n) => !have.has(n)); };

/** The clean-up chain after the script model. requestText = what the request says; guessText = the model's own
 * summary of it (only used to tell the sport when the request names none). */
export function cleanScript(script, requestText, guessText = "") {
  let s = resolveNames(tidyModelScript(script || ""));
  s = contextFilter(s, requestText);
  s = sportGate(s, requestText, guessText);
  s = attackJump(s, requestText);
  return oneSkillPerLine(s);
}

// A held pose is the whole drill only when the description does not move on from it ("Standing starts:
// lean until you have to step, then sprint" is a start, not a stance).
const MOVES_ON = /\b(sprint|run|jog|jump|hop|bound|throw|swing|shoot|kick|step|accelerate|drive out|explode)/i;
// A description that names a side or a further phase ("slide right, then left") needs the model; the stored
// script of the name is then given to it as a hint.
const ADDS_PHASES = /\b(left|right|then|after|followed by|finish(es|ing)? with|before|into an?)\b/i;
function nameShortcut(movement, named = nameScript(drillName(movement))) {
  if (!named) return null;
  if (ADDS_PHASES.test(movement.replace(/^\s*(?:[a-z][a-z -]{1,30} )?drill:[^.]*\./i, ""))) return null;
  const poseOnly = !named.script.includes("\n") && named.script.split("+").every((it) => {
    const m = motionOf((it.trim().match(/^([a-z_][a-z0-9_]*)/) || [, ""])[1]);
    return m && m.kind === "pose";
  });
  return poseOnly && MOVES_ON.test(movement.replace(/^\s*(?:[a-z][a-z -]{1,30} )?drill:[^.]*\./i, "")) ? null : named;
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

const SCRIPT_EFFORT = "minimal";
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

/** Text -> motion script in ONE fast model call; a local database match answers when the model fails. */
export async function planScript(env, movement, extra = "") {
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
        effort: SCRIPT_EFFORT, schema: SCRIPT_SCHEMA, name: "motion_script", maxTokens: 3000, timeoutMs: budget * 1000,
      });
      raw.script = cleanScript(raw.script, original, subject);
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
          fixed.script = cleanScript(fixed.script, original, subject);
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
      if (distilled && distilled.title) raw.title = distilled.title;
      return [raw, [{ stage, ...meta, script: raw.script }, ...calls]];
    } catch (exc) {
      if (exc.status === 503) throw exc;
      lastExc = exc;
    }
  }
  const fallback = (local && local.exact ? local : null) || (distilled && nameScript(distilled.title)) ||
    recipeFallback(`${movement} ${subject} ${extra}`) || { ...READY, title: (drillName(movement) || movement.trim()).slice(0, 60) };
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
