// Routing test: typed prompts -> the motion the page's own resolver plays (no AI), and the ball each drill gets.
//   node test/routing.mjs
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

let suffixBad = 0;
const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const ctx = { console }; ctx.self = ctx; vm.createContext(ctx);
for (const f of ["motion-phrases.js", "gear.js", "sport-kit.js", "motion-pack.js"]) vm.runInContext(readFileSync(join(root, f), "utf8"), ctx);
const P = ctx.CogniPack;

// prompt -> motions that must be in the script (in this order)
const ROUTES = {
  // reported wrong or missing
  "baseball swing x2": "level_two_hand_swing level_two_hand_swing", "soccer penalty kick 3 times": "instep_kick instep_kick instep_kick",
  "tennis forehand cross court then recover": "forehand_swing ready_arms", "volleyball approach then spike down the line": "run overhead_arm_strike",
  "bowling ball strike": "bowling_stance_approach", "tenpin bowling": "bowling_stance_approach", "bowling": "bowling_stance_approach", "bocce ball": "lawn_bowl_delivery",
  "cricket bowling": "run straight_arm_bowl", "cricket spin bowl": "spin_bowl", "volleyball block": "jump arms_up_block", "soccer header": "head_strike",
  "soccer jumping header": "jump head_strike", "table tennis block": "backhand_block", "table tennis backhand block": "backhand_block", "pistol squat": "pistol_squat",
  "run a hurdle": "run hurdle_step", "hurdles": "run hurdle_step", "push up": "push_up", "pushups": "push_up", "burpee": "burpee", "burpees": "burpee", "plank": "plank",
  "donkey kicks": "donkey_kicks", "triangle pose": "triangle_pose", "mountain climbers": "mountain_climbers",
  // ball sports
  "basketball free throw": "one_hand_set_shot", "basketball chest pass": "chest_pass", "basketball bounce pass": "bounce_pass", "basketball layup": "running_lay_up",
  "basketball dunk": "dunk", "basketball rebound": "jump two_hand_catch_high", "basketball crossover dribble": "crossover_dribble", "basketball defensive slide": "shuffle",
  "soccer curve shot top bins": "instep_kick", "soccer penalty kick low left": "instep_kick", "soccer pass to a teammate": "inside_foot_kick", "soccer step over": "step_over",
  "soccer goalkeeper dive": "side_dive", "soccer throw in": "two_hand_overhead_throw", "bicycle kick": "bicycle_kick",
  "table tennis forehand": "forehand_swing", "table tennis backhand": "backhand_block", "tennis forehand": "forehand_swing", "tennis backhand": "two_hand_backhand",
  "tennis one handed backhand": "one_hand_backhand", "tennis serve": "jumping_overhead_serve", "table tennis serve": "table_tennis_serve", "ping pong forehand serve": "table_tennis_serve", "tennis volley": "punch_volley", "badminton smash": "overhead_arm_strike",
  "pickleball dink": "pickleball_dink", "volleyball spike": "jump overhead_arm_strike", "volleyball set": "overhead_two_hand_set", "volleyball dig": "forearm_platform",
  "baseball pitch": "overhand_throw", "baseball swing": "level_two_hand_swing", "baseball bunt": "bunt", "softball pitch": "windmill_throw", "golf swing": "low_two_hand_swing", "golf putt": "putt",
  "golf chip": "chip_swing", "hockey slap shot": "hockey_slap_shot", "hockey wrist shot": "wrist_shot", "lacrosse shot": "overhead_two_hand_strike",
  "football throw": "overhand_throw", "football punt": "punt_kick", "football tackle": "form_tackle", "rugby pass": "two_hand_side_pass",
  // track, gym, others
  "long jump": "run long_jump", "standing broad jump": "broad_jump", "baseball ground ball to the left": "low_scoop", "field a ground ball and throw to first": "low_scoop overhand_throw",
  "hit a ground ball baseball": "level_two_hand_swing", "soccer chest trap": "chest_trap", "basketball catch and shoot": "catch one_hand_set_shot", "billiards shot": "cue_stroke", "clean and jerk": "power_clean split_jerk", "triple jump": "run triple_jump", "high jump": "run fosbury_flop", "javelin throw": "run long_arm_throw",
  "standing javelin throw": "long_arm_throw", "shot put": "shot_put_glide", "discus throw": "discus_spin", "box jump": "box_jump", "back squat": "back_squat", "front squat": "front_rack squat",
  "bench press": "bench_press", "deadlift": "deadlift", "dumbbell curl": "biceps_curl", "overhead press": "overhead_press", "kettlebell swing": "kettlebell_swing", "pull up": "pull_up",
  "boxing jab": "jab", "uppercut": "uppercut", "rowing": "rowing_stroke", "kayak": "kayak_stroke", "archery": "archery_shot", "pole vault": "pole_vault", "freestyle swimming": "front_crawl",
  // steps
  "basketball crossover dribble then layup": "crossover_dribble running_lay_up", "soccer dribble then shoot": "foot_dribble instep_kick",
  "split step then forehand tennis": "split_step forehand_swing",
  // typed badly
  "tabel tenis backhnd": "backhand_block", "basketbal free thorw": "one_hand_set_shot", "socer penlty kick": "instep_kick", "vollyball spkie": "overhead_arm_strike",
  "badmiton smash": "overhead_arm_strike", "tenis forhand": "forehand_swing", "bnech press": "bench_press", "gofl puttt": "putt", "jvelin throw": "long_arm_throw", "kettelbell swing": "kettlebell_swing",
};
// prompt -> role of the ball: kicked struck:head struck:hands caught thrown held none
const BALLS = {
  "basketball free throw": "thrown", "basketball rebound": "caught", "basketball defensive slide": "none", "soccer header": "struck:head", "soccer curve shot top bins": "kicked",
  "soccer step over": "at_feet", "soccer goalkeeper dive": "caught", "volleyball block": "struck:hands", "volleyball set": "struck:hands", "volleyball spike": "struck:right_hand", "tennis split step": "none",
  "tennis forehand": "struck:tennis_racket", "football stiff arm": "held", "football catch": "caught", "baseball slide into base": "none", "baseball pitch": "thrown",
  "football punt": "kicked", "baseball swing": "struck:baseball_bat", "lacrosse shot": "struck:lacrosse_stick", "basketball chest pass": "thrown",
};

let bad = 0, n = 0;
for (const [text, want] of Object.entries(ROUTES)) {
  n++;
  const script = P.resolveLocal(text), names = P.motionNames(script || "");
  let at = -1;
  const ok = script && want.split(" ").every((w) => { const i = names.indexOf(w, at + 1); if (i < 0) return false; at = i; return true; });
  if (!ok) { bad++; console.log(`WRONG  ${text}\n   got  ${String(script).replace(/\n/g, " / ")}\n   want ${want}`); }
}
for (const [text, want] of Object.entries(BALLS)) {
  n++;
  const eq = P.equipmentFor(text, P.resolveLocal(text)), b = eq.filter((e) => /ball|puck|shuttle/.test(e.prop) && !/racket|paddle|bat|stick|_net|hoop|goal|table$/.test(e.prop))[0];
  const got = !b ? "none" : b.role === "struck" ? "struck:" + b.by : b.role;
  if (got !== want) { bad++; console.log(`BALL   ${text}: got ${got}, want ${want}  (${JSON.stringify(eq)})`); }
}
// prompt -> gear the scene must have, and gear of another sport it must not have.
const GEAR = {
  "soccer": "soccer_ball soccer_goal", "soccer shot": "soccer_ball soccer_goal", "futsal shot": "soccer_goal", "soccer penalty kick": "soccer_ball soccer_goal", "free kick": "soccer_ball soccer_goal",
  "basketball dunk": "basketball basketball_hoop", "slam dunk": "basketball basketball_hoop", "shoot a basketball": "basketball basketball_hoop", "netball shot": "netball netball_post !basketball_hoop",
  "handball shot": "handball handball_goal !baseball", "water polo shot": "water_polo_ball pool water_polo_goal", "frisbee throw": "frisbee !tennis_net !tennis_racket",
  "racquetball forehand": "racquetball_racket racquetball target_wall !tennis_net", "squash forehand": "squash_racket squash_ball target_wall !tennis_net", "badminton backhand": "badminton_racket shuttlecock badminton_net !tennis_net",
  "tennis forehand": "tennis_racket tennis_ball tennis_net !badminton_racket", "table tennis forehand": "table_tennis_paddle table_tennis_table !tennis_net", "pickleball dink": "pickleball_paddle pickleball_net !tennis_net",
  "cricket bowling": "cricket_ball cricket_stumps !bowling_lane", "bowling": "bowling_ball bowling_lane", "field goal kick": "american_football field_goal_posts", "hockey slap shot": "hockey_stick hockey_puck hockey_goal",
  "lacrosse shot": "lacrosse_stick lacrosse_goal", "archery": "recurve_bow archery_target", "darts": "dart dartboard", "freestyle swimming": "pool", "start dive": "pool", "juggle a soccer ball": "soccer_ball", "softball": "softball baseball_bat", "goalkeeper diving save": "soccer_ball soccer_goal", "flutter kicks": "!pool !kickboard", "kickboard flutter kick": "pool kickboard", "pool shot": "!pool", "tread water": "pool", "sepak takraw kick": "sepak_takraw_ball",
};
for (const [text, want] of Object.entries(GEAR)) {
  n++;
  const s = P.resolveLocal(text), got = s ? P.equipmentFor(text + " " + s, s).map((e) => e.prop) : [];
  const wrong = want.split(" ").filter((g) => g[0] === "!" ? got.includes(g.slice(1)) : !got.includes(g));
  if (wrong.length) { bad++; console.log(`GEAR   ${text}: has ${got.join(" ") || "nothing"}; wrong about ${wrong.join(" ")}`); }
}
// Words that put the athlete in the water play a swimming move, never a land exercise in a pool.
for (const text of ["kickboard flutter kick", "pool flutter kick", "flutter kick swimming", "swim sprint", "swimming pull drill", "swimming", "swim laps", "swimming start dive then freestyle", "backstroke swimming", "kickboard", "swimming 3 times"]) {
  n++;
  if (!P.swims(P.resolveLocal(text))) { bad++; console.log(`WATER  ${text}: ${P.resolveLocal(text)}`); }
}
// Every move that plays a ball has gear even when the words name none (blocks, tackles and solo steps aside).
for (const m of P.ballMotions()) {
  if (/^(block_tackle|slide_tackle|solo_toe_tap|overhead_two_hand_strike)$/.test(m)) continue;
  n++;
  if (!P.equipmentFor("", m).some((e) => e.role !== "station")) { bad++; console.log("NOBALL " + m); }
}
// The sports registry: every sport and every move of it, typed as "sport move", plays that move with gear that fits it.
const K = ctx.CogniKit, off = [];
for (const s of K.list()) {
  for (const [phrase, script] of [["", null], ...s.moves.filter((m) => !/^training /.test(m[0]))]) {
    n++;
    const text = `${s.title} ${phrase}`.trim(), got = P.resolveLocal(text) || "", want = K.names(script || got), plays = K.names(got);
    const kit = K.kitFor(P.normalizeText(text).text.toLowerCase(), got);
    // What the page really passes: the words with the motion's own name behind them. The sport must stay the same.
    const suffixed = K.kitFor(P.normalizeText(`${text} ${(String(got).match(/[a-z]+_[a-z_0-9]+/) || [""])[0]} script`).text.toLowerCase(), got);
    if ((kit && kit.sport) !== (suffixed && suffixed.sport)) { suffixBad++; if (suffixBad < 20) console.log(`  "${text}": ${kit && kit.sport} but ${suffixed && suffixed.sport} with the motion's name behind it`); }
    const why = !plays.length ? "plays nothing" : !plays.some((m) => want.includes(m)) ? `plays ${plays.join(" ")} not ${want.join(" ")}` : !kit ? "no sport" : kit.sport !== s.id ? `taken for ${kit.sport}` : phrase && kit.dropped.length ? `lost its ${kit.dropped.join(" ")}` : "";
    if (why) off.push(`${text}: ${why}`);
  }
}
bad += off.length;
if (off.length) console.log(`REGISTRY ${off.length}\n  ` + off.slice(0, process.argv.includes("-v") ? 999 : 25).join("\n  "));
// Every built-in recipe plays the move its own name says. recipe_names.json is the baseline of
// today's exceptions (another name for the move, or a stand-in such as "high jump flop"): it stops new ones, it does not vet these.
const SAME = JSON.parse(readFileSync(join(root, "worker", "test", "recipe_names.json"), "utf8"));
const motions = Object.keys(JSON.parse(readFileSync(join(root, "worker", "src", "data", "motion_data.json"), "utf8")).motions).filter((m) => m.length > 3);
const odd = [];
for (const [phrase, script] of [...ctx.CogniPhrases.recipes.map((r) => [r[0] + " " + r[1], r[2]]), ...ctx.CogniPhrases.aliases]) {
  const key = "_" + phrase.toLowerCase().replace(/[^a-z ]/g, " ").trim().split(/\s+/).join("_") + "_", plays = P.motionNames(script);
  const own = motions.filter((m) => key.includes("_" + m + "_")).sort((a, b) => b.length - a.length)[0];
  if (own && !plays.some((m) => m.includes(own) || own.includes(m))) odd.push(phrase);
}
n++;
if (process.argv.includes("--accept-names")) { const { writeFileSync } = await import("node:fs"); writeFileSync(join(root, "worker", "test", "recipe_names.json"), JSON.stringify(odd, null, 1) + "\n"); }
else { const fresh = odd.filter((p) => !SAME.includes(p)); if (fresh.length) { bad++; console.log("NAMES  recipes that play another move: " + fresh.join(", ")); } }
// The words that shape a ball's flight are real words: the spelling corrector leaves them alone.
for (const w of "fade draw hook slice curl curve bend bins shelf lob loft dink chip driven knuckle topspin backspin grounder homer far near post corner upper lower left right high low hard soft wedge iron driver crow hop line".split(" ")) {
  n++;
  const got = P.normalizeText("golf " + w).text.toLowerCase();
  if (got !== "golf " + w) { bad++; console.log(`SPELL  ${w} became ${got}`); }
}
// Everyday English is never "corrected" into a move word ("shot past the goalie" was "pass the goalie").
for (const w of P.ENGLISH || []) {
  n++;
  const got = P.normalizeText("drill " + w + " now").text.toLowerCase();
  if (got !== "drill " + w + " now") { bad++; console.log(`ENGLISH  ${w} became ${got}`); }
}
// Typos still get fixed.
for (const [typo, want] of [["dribbel", "dribble"], ["forhand", "forehand"], ["volly", "volley"], ["backand", "backhand"]]) {
  n++;
  const got = P.normalizeText(typo).text.toLowerCase();
  if (got !== want) { bad++; console.log(`TYPO  ${typo} became ${got}, want ${want}`); }
}
// Every recipe of the database, said with its sport, reaches a motion of that recipe.
const recipes = ctx.CogniPhrases.recipes;
let miss = 0;
for (const [sport, phrase, script] of recipes) {
  const r = P.resolveLocal(sport.replace(/ positions.*/i, "") + " " + phrase), want = P.motionNames(script), got = P.motionNames(r || "");
  if (!got.some((g) => want.includes(g))) { miss++; if (process.argv.includes("-v")) console.log("recipe", sport, "|", phrase, "->", r); }
}
if (miss > 22) { bad++; console.log(`RECIPE ${miss} database recipes are not reached (22 are known): run with -v to see them`); }
// Prompts typed the way people type them: handedness, counts said first, steps listed with commas, ambiguous words.
// want: motion names in order; left: every motion mirrored (side=left), right: none mirrored.
const PHRASED = [
  ["left handed golf swing", "stance low_two_hand_swing", "left"], ["lefty baseball swing", "stance level_two_hand_swing", "left"],
  ["southpaw jab cross", "fighting_stance guard jab fighting_stance guard cross", "left"], ["left-footed soccer penalty kick", "instep_kick", "left"],
  ["left handed batter bunt", "stance bunt", "left"], ["lefty hockey slap shot", "hockey_slap_shot", "left"], ["baseball swing", "stance level_two_hand_swing", "right"],
  ["socer dribble, pass, then shoot", "foot_dribble inside_foot_kick instep_kick", "right"], ["do 3 push ups then a plank", "push_up plank", "right"],
  ["5 burpees", "burpee burpee burpee burpee burpee", "right"], ["two hand chest pass", "stance chest_pass", "right"],
  ["three point shot", "jump one_hand_set_shot", "right"], ["football three point stance", "three_point_stance", "right"],
  ["jab cross", "fighting_stance guard jab fighting_stance guard cross", "right"], ["jab, cross, hook", "fighting_stance guard jab fighting_stance guard cross fighting_stance guard hook", "right"],
  ["left hand dribble", "stance hand_dribble", "left"], ["kick with your left foot", "instep_kick", "left"],
  ["floater in the lane", "run jump one_hand_set_shot", "right"], ["surf floater", "surf_floater", "right"], ["socer bicycle kik", "bicycle_kick", "right"],
  ["goalie punch the ball", "goalkeeper_set jump overhead_arm_strike", "right"], ["qb dropback and throw", "backpedal stride_step overhand_throw", "right"],
  ["pitcher pickoff to first", "stride_step overhand_throw", "right"], ["cricket yorker", "run cricket_fast_bowl", "right"], ["breaststroke turn", "breaststroke open_turn", "right"],
  ["archery draw and release", "archery_shot", "right"], ["archery draw", "archery_draw", "right"], ["baseball bunt for a hit", "stance bunt", "right"],
  ["switch hitter swing left side", "stance level_two_hand_swing", "left"], ["softball rise ball", "stance windmill_throw", "right"], ["curveball", "stride_step overhand_throw", "right"],
  ["hit a curveball", "stance level_two_hand_swing", "right"], ["first baseman stretch", "long_stretch_reach", "right"], ["double play turn", "catch stride_step overhand_throw", "right"],
  ["tip in", "jump one_hand_set_shot", "right"], ["skyhook", "stance hook_shot", "right"], ["step back three", "backpedal jump one_hand_set_shot", "right"],
  ["chip and run", "chip_swing", "right"], ["tee shot with driver", "stance low_two_hand_swing", "right"], ["soccer nutmeg", "foot_dribble inside_foot_kick", "right"],
  ["throw in then sprint", "two_hand_overhead_throw sprint_start run", "right"], ["dive save left", "goalkeeper_set side_dive", "left-last"], ["penalty save", "goalkeeper_set side_dive", "right"],
  ["relay throw from outfield", "catch stride_step overhand_throw", "right"],
  ["swim with a kickboard", "kickboard_kick", "right"],
  ["freeze tag", "run tag_freeze", "right"], ["hopscotch pick up", "hopscotch_pick_up", "right"], ["juggling reverse cascade", "juggle_three_reverse", "right"],
  ["skydiving backloop", "skydive_backloop", "right"], ["paragliding big ears", "paraglide_fly_big_ears", "right"], ["yo-yo walk the dog", "yo_yo_walk_the_dog", "right"],
  ["chess castling", "chess_castle", "right"], ["esports flick shot", "esports_flick_shot", "right"], ["scuba frog kick", "scuba_frog_kick", "right"],
  ["paintball snake crawl", "paintball_snake_crawl", "right"], ["unicycle idle", "unicycle_idle", "right"], ["pogo high bounce", "pogo_high_bounce", "right"],
  ["sculling", "rowing_stroke", "right"], ["rowing sculling", "rowing_stroke", "right"], ["sculling in the pool", "sculling", "right"], ["swimming sculling", "sculling", "right"],
];
for (const [text, want, side] of PHRASED) {
  n++;
  const s = P.resolveLocal(text) || "", got = P.motionNames(s).join(" "), left = (s.match(/\bside=left/g) || []).length, calls = P.motionNames(s).length;
  const times = (s.match(/times=(\d+)/) || [])[1];
  const ok = got === want && (side === "left" ? left === calls : side === "left-last" ? left === 1 : left === 0) && !(text === "do 3 push ups then a plank" && times !== "3");
  if (!ok) { bad++; console.log(`PHRASE ${text}: ${s.replace(/\n/g, " / ")}`); }
}
// No sport said: a general word is the general move, and a word many sports use differently picks none of them
// ("walk" was a horse walk, "lunge" a fencing lunge, "one leg balance" a hula hoop move, "start" water skiing).
for (const [text, want] of [["walk", "walk"], ["lunge", "lunge"], ["lunges", "lunge"], ["forward lunge", "lunge"]]) {
  n++; const got = P.motionNames(P.resolveLocal(text) || "").join(" ");
  if (got !== want) { bad++; console.log(`GENERAL ${text}: ${got} (want ${want})`); }
}
for (const text of ["start", "finish", "warm up", "one leg balance", "hold", "stroke", "carve", "roll"]) {
  n++; const s = P.resolveLocal(text) || "", ns = P.motionNames(s);
  const owner = ctx.CogniKit.list().find((x) => x.owns && ns.some((m) => x.owns.test(m)));
  if (owner) { bad++; console.log(`UNNAMED ${text}: ${s.replace(/\n/g, " / ")} belongs to ${owner.id}`); }
}
// The hand Unity plans a swing for comes from the script when the words made it left-handed (the page's Hand choice
// stayed "right" and a left-handed golf swing met the ball at frame 1, 49 cm off).
for (const [text, chosen, want] of [["left handed golf swing", "right", "left"], ["lefty baseball swing", "right", "left"], ["southpaw jab cross", "right", "left"],
  ["golf swing", "right", "right"], ["golf swing", "left", "left"], ["dive save left", "right", "right"], ["left hand dribble", "right", "left"],
  ["I am a left-handed player. Start in an athletic stance at the top of the key. Receive the pass, cross over and drive to the basket. Finish with a layup off the glass.", "right", "left"],
  ["Begin in a fighting stance as a southpaw. Throw a jab, a cross and a lead hook, then slip and come back with an uppercut. Reset your guard.", "right", "left"],
  ["Start in an athletic stance at the top of the key. Receive the pass, jab step right, cross over to your left hand and drive to the basket. Finish with a left-handed layup off the glass.", "right", "right"]]) {
  n++; const got = P.sideOf(P.resolveLocal(text) || "", chosen);
  if (got !== want) { bad++; console.log(`HAND ${text} (${chosen}): ${got}, want ${want}`); }
}
// Written drills (several sentences, no sport named): every step's motion must be the drill's sport's (or every sport's),
// and the moves that say what the drill is must be there. [drill line in long_drills_2.txt, motions that must appear,
// sports whose motions may appear]
const LONG = readFileSync(join(root, "worker", "test", "long_drills_2.txt"), "utf8").split(/\r?\n/).filter(Boolean);
const GENERAL_M = /^(run|jump|stance|stand|ready_arms|walk|sprint_start|shuffle|backpedal|squat|lunge|lateral_lunge|turn|split_step|v_step|lie_on_back|swing_finish|point|two_hand_catch_high|guard)$/;
for (const [i, must, fit] of [[0, ["running_lay_up"], /basketball/], [1, ["instep_kick"], /soccer|futsal/], [2, ["level_two_hand_swing"], /baseball|softball|cricket/],
  [3, ["split_step", "punch_volley"], /tennis|padel|pickleball/], [4, ["jab", "cross", "uppercut"], /boxing|kickboxing|muay_thai|mma/], [5, ["flip_turn", "front_crawl"], /swim/],
  [6, ["low_two_hand_swing"], /golf/], [7, ["sprint_start", "hurdle_step"], /hurdles|sprint/], [8, ["badminton_backhand_clear"], /badminton/], [9, ["bench_press"], /lift|crossfit|calisth/],
  [11, ["ski_slalom_turns"], /ski/], [12, ["stickhandling", "wrist_shot"], /hockey/], [13, ["kettlebell_swing"], /lift|crossfit|kettlebell/], [14, ["arms_up_block"], /volleyball/],
  [15, ["table_tennis_loop", "backhand_block"], /table_tennis/],
  [16, ["wrist_shot"], /hockey/], [17, ["instep_kick"], /soccer|futsal/], [18, ["bunt"], /baseball|softball/], [19, ["hand_dribble"], /basketball/],
  [20, ["slice_backhand", "split_step"], /tennis|padel|pickleball/], [21, ["water_polo_shot"], /water_polo|swim/], [22, ["three_point_stance", "push_block"], /american_football/],
  [23, ["cricket_fast_bowl"], /cricket/], [24, ["wrestling_double_leg"], /wrestling|judo|mma/], [25, ["rowing_stroke"], /rowing/],
  [26, ["one_hand_set_shot"], /basketball/], [27, ["push_up", "burpee"], /crossfit|calisth/], [28, ["long_arm_throw"], /javelin/], [29, ["drop_shot"], /badminton/],
  [30, ["pull_up"], /calisth|crossfit|gymnastics/], [32, ["side_dive"], /soccer|futsal|handball/], [33, ["forward_roll", "cartwheel", "salute"], /gymnastics/]]) {
  n++; const s = P.resolveLocal(LONG[i]) || "", ns = P.motionNames(s);
  const missing = must.filter((m) => !ns.includes(m));
  const alien = ns.filter((m) => !GENERAL_M.test(m) && !must.includes(m)).filter((m) => { const us = ctx.CogniKit.list().filter((x) => x.moves.some((mv) => P.motionNames(mv[1]).includes(m))); return us.length && !us.some((x) => fit.test(x.id)); });
  if (missing.length || alien.length) { bad++; console.log(`LONG ${i} ${LONG[i].slice(0, 50)}...: missing ${missing.join(",") || "-"}, other sports' ${alien.join(",") || "-"} (${s.replace(/\n/g, " / ")})`); }
}
// Their gear is their sport's: "backhand" brings no racket to a hockey drill, "pull up for a jump shot" no bar, and the
// spelling fixer leaves drill English alone ("shooter" is not "snooker").
for (const [i, want, not] of [[0, "basketball_hoop", /racket|pullup|punching/], [4, "punching_bag", /ball/], [12, "hockey_stick", /racket/], [16, "hockey_puck", /racket|tennis/],
  [19, "basketball", /pullup/], [23, "cricket_ball", /baseball|bowling/], [32, "soccer_goal", /cue|billiard/], [15, "table_tennis_table", /tennis_net/]]) {
  n++; const sc = P.resolveLocal(LONG[i]) || "", got = P.equipmentFor(LONG[i].toLowerCase(), sc).map((e) => e.prop);
  if (!got.includes(want) || got.some((p) => not.test(p))) { bad++; console.log(`LONG GEAR ${i} ${LONG[i].slice(0, 40)}...: ${got.join(",")}, want ${want}`); }
}
for (const t of LONG) { const ch = P.normalizeText(t).changes.filter(([a, b]) => !/^(service|sprinter)$/i.test(a)); if (ch.length) { n++; bad++; console.log("SPELLING", ch.map((c) => c.join(" to ")).join(", ")); } }
// The page mirrors a planner script that ignored a left-handed athlete: which words make the athlete left-handed.
for (const [t, want] of [["I am a left-handed player. Start in an athletic stance at the top of the key. Receive the pass, cross over and drive to the basket.", true],
  ["left handed golf swing", true], ["southpaw jab cross", true], ["golf swing", false], ["dribble with your left hand", false],
  ["Start in an athletic stance at the top of the key. Receive the pass and drive to the basket. Finish with a left-handed layup off the glass.", false]]) {
  n++; if (P.leftAthlete(t) !== want) { bad++; console.log(`LEFT ATHLETE ${t.slice(0, 50)}: ${!want}, want ${want}`); }
}
// "bodyweight squats" are not a barbell back squat.
for (const [text, want] of [["bodyweight squats", "squat"], ["air squat", "squat"], ["barbell squat", "back_squat"], ["back squat", "back_squat"]]) {
  n++; const got = P.motionNames(P.resolveLocal(text) || "").join(" ");
  if (got !== want) { bad++; console.log(`SQUAT ${text}: ${got}, want ${want}`); }
}
// Short lists and prompts that say their sport without naming it: every step plays, in order, with the sport's gear.
for (const [text, moves, gear] of [
  ["dribble, pass, shoot", "hand_dribble chest_pass one_hand_set_shot", "basketball_hoop"],
  ["dribble, pass, then shoot", "hand_dribble chest_pass one_hand_set_shot", "basketball_hoop"],
  ["pass, set, spike", "forearm_platform overhead_two_hand_set overhead_arm_strike", "volleyball_net"],
  ["squat, lunge and push up", "squat lunge push_up", ""],
  ["jab, cross, hook", "jab cross hook", "punching_bag"],
  ["block at the net then dig the tip", "arms_up_block forearm_platform", "volleyball_net"],
  ["block at the net", "arms_up_block", "volleyball_net"],
  ["serve receive then transition to hit", "forearm_platform overhead_arm_strike", "volleyball_net"],
  ["middle blocker slide and block", "arms_up_block", "volleyball_net"],
  ["pass", "chest_pass", ""], ["ballet passe", "passe", ""],
  // a place said is not a move; a movement verb names no sport; a sport said by its words alone
  ["shoot from 40 meters from the goal on the left side", "instep_kick", "soccer_ball"], ["take a shot from the edge of the box on the right", "instep_kick", "soccer_ball"],
  ["curl it into the top corner from the left wing", "instep_kick", "soccer_goal"], ["cross the ball from the right wing into the box", "instep_kick", ""],
  ["header from a corner kick", "head_strike", ""], ["tennis volley 5 yards from the net", "punch_volley", "tennis_net"],
  ["pass to a teammate 15 yards away then sprint to the cone", "inside_foot_kick run", ""], ["layup from the right side then sprint back on defense", "running_lay_up run", ""],
  ["forehand flick to a cutter 20 yards downfield", "sidearm_flick_throw", "frisbee"], ["dribble to the elbow, pull up and shoot a jumper", "hand_dribble jump one_hand_set_shot", "basketball"], ["pull up jumper", "jump one_hand_set_shot", "basketball"], ["four people doing burpees", "burpee", ""], ["play catch with a friend baseball", "stride_step overhand_throw", "baseball"], ["two people arm wrestling", "arm_wrestle_pin", ""], ["serve wide from the deuce court then volley at the net", "jumping_overhead_serve punch_volley", ""],
  ["weave through 6 cones then shoot", "cutting_step one_hand_set_shot", ""], ["penalty shot in hockey", "wrist_shot", ""], ["karate low block", "karate_low_block", ""],
  ["pogo one foot", "pogo_one_foot", ""], ["sprint to the cone and back", "run pivot_turn", ""], ["sprint to the cone, touch it, and sprint back", "shuttle_touch turn", ""], ["sprint to the cone then jog back", "pivot_turn", ""], ["weave through 5 cones", "cutting_step", "cone"], ["jog to the cone, backpedal back", "backpedal", ""], ["crossover dribble then pull up for a jumper", "crossover_dribble one_hand_set_shot", ""], ["spike the ball cross court from the outside", "overhead_arm_strike", ""], ["run a 40 yard dash", "sprint_start run", ""], ["backhand down the line", "two_hand_backhand", "tennis_racket"], ["dive to save a shot low to your left", "goalkeeper_set side_dive", ""], ["shoot a three from the corner off the catch", "one_hand_set_shot", ""], ["set the ball to the middle hitter then block at the net", "overhead_two_hand_set arms_up_block", ""], ["receive a pass from a teammate and shoot first time", "inside_foot_kick instep_kick", ""], ["hockey wrist shot past the goalie", "wrist_shot", "hockey_goal"], ["sprint to the cone, touch it, and sprint back", "run shuttle_touch run", ""], ["sprint to the cone, touch it, and sprint back then shoot", "shuttle_touch one_hand_set_shot", ""], ["bodyweight squats", "squat", ""], ["dribble with your left foot", "foot_dribble", ""]]) {
  n++; const sc = P.resolveLocal(text) || "", names = P.motionNames(sc), eq = P.equipmentFor(text + " " + sc, sc).map((e) => e.prop);
  let at = -1; const inOrder = moves.split(" ").every((m) => { const i = names.indexOf(m, at + 1); if (i < 0) return false; at = i; return true; });
  if (!inOrder || (gear && !eq.includes(gear))) { bad++; console.log(`LIST ${text}: ${names.join(" ")} [${eq.join(",")}], want ${moves} [${gear}]`); }
}
console.log(`${n - bad}/${n} routes and balls right; ${recipes.length - miss}/${recipes.length} database recipes reached`);
console.log(suffixBad ? `${suffixBad} sports change when the motion's name follows the words` : "the sport stays the same with the motion's name behind the words");
process.exit(bad || suffixBad ? 1 : 0);
