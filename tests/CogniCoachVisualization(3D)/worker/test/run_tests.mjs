// Compares the JS port with the Python engine on test/reference.json (make it with
// `python test/make_reference.py` from this folder's parent), and times the compiler.
//   node test/run_tests.mjs
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, ".bundle.mjs");
// Bundled with esbuild where it is installed (CI); without it, the sources straight (run with --import ./motions/json_hook.mjs).
let E;
try { const { build } = await import("esbuild"); await build({ entryPoints: [path.join(here, "entry.mjs")], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "error" }); E = await import(pathToFileURL(out).href + "?" + Date.now()); }
catch (e) { if (e.code !== "ERR_MODULE_NOT_FOUND") throw e; console.log("(esbuild not installed: testing the sources unbundled)"); E = await import(pathToFileURL(path.join(here, "entry.mjs")).href); }

const refPath = path.join(here, "reference.json");
let failures = 0;
if (existsSync(refPath)) {
  const ref = JSON.parse(readFileSync(refPath, "utf8"));
  let worst = 0, worstWhere = "", compared = 0;
  for (const c of ref.compiles) {
    let r, err = null;
    try { r = E.compileScript(c.script, { dominantSide: c.side }); } catch (e) { err = e; }
    if (c.error || err) {
      if (!(c.error && err && err.message === c.error)) {
        failures++;
        console.log("ERROR MISMATCH", JSON.stringify(c.script), c.side, "py:", c.error, "js:", err && err.message);
      }
      continue;
    }
    const jf = E.sparse(r.frames);
    if (jf.length !== c.frames.length) { failures++; console.log("FRAME COUNT", JSON.stringify(c.script), c.side, jf.length, c.frames.length); continue; }
    for (let i = 0; i < jf.length; i++) {
      const keys = new Set([...Object.keys(jf[i]), ...Object.keys(c.frames[i])]);
      for (const k of keys) {
        const a = jf[i][k] || 0, b = c.frames[i][k] || 0;
        let d = Math.abs(a - b);
        if (!k.startsWith("position") && k !== "rooty") d = Math.min(d, Math.abs(((a - b) % 360 + 540) % 360 - 180));
        if (d > worst) { worst = d; worstWhere = `${JSON.stringify(c.script)} ${c.side} frame ${i} ${k}: js ${a} py ${b}`; }
      }
    }
    compared++;
    const same = JSON.stringify(r.report.warnings) === JSON.stringify(c.report.warnings) && r.ground === c.ground &&
      r.loop === c.loop && JSON.stringify(r.lines) === JSON.stringify(c.lines) && JSON.stringify(r.report.issues) === JSON.stringify(c.report.issues);
    if (!same) {
      failures++;
      console.log("META MISMATCH", JSON.stringify(c.script), c.side);
      console.log("  js:", JSON.stringify({ w: r.report.warnings, g: r.ground, l: r.lines, i: r.report.issues }).slice(0, 600));
      console.log("  py:", JSON.stringify({ w: c.report.warnings, g: c.ground, l: c.lines, i: c.report.issues }).slice(0, 600));
    }
  }
  console.log(`compiled ${compared} scripts; largest frame difference ${worst.toFixed(3)} (${worstWhere})`);
  if (worst > 0.5) failures++;
  for (const q of ref.local) {
    const loc = E.localScript(q.req);
    const checks = [["local", JSON.stringify(loc) === JSON.stringify(q.local)], ["catalog", E.relevantCatalog(q.req + " ") === q.catalog],
      ["recipes", JSON.stringify(E.relevantRecipes(q.req + " ")) === JSON.stringify(q.recipes)],
      ["instructions", E.scriptInstructions(q.req + " ") === q.instructions]];
    for (const [what, ok] of checks) if (!ok) { failures++; console.log(`REQUEST MISMATCH ${what}: ${q.req}`); if (what === "local") console.log(" js", JSON.stringify(loc), "\n py", JSON.stringify(q.local)); }
  }
  console.log(`checked ${ref.local.length} requests (instant phrases, catalog retrieval, recipes, prompt)`);
} else {
  console.log("no test/reference.json - run: python worker/test/make_reference.py (from the 3D folder)");
}

// Script clean-up after the model and the no-model paths (drill names, fallback): cases that went wrong.
const expect = (what, got, want) => {
  if (got !== want) { failures++; console.log(`CLEAN-UP MISMATCH ${what}\n  got:  ${JSON.stringify(got)}\n  want: ${JSON.stringify(want)}`); }
};
const one = E.oneSkillPerLine;
expect("high knees + run", one("high_knees(times=2) + run(pace=run, times=2)"), "high_knees(times=2)");
expect("forehand + golf swing", one("forehand_swing + low_two_hand_swing(delay=0.35)"), "forehand_swing");
expect("jump + full serve", one("jump(height=high) + jumping_overhead_serve"), "jumping_overhead_serve");
expect("guard under a jab stays", one("fighting_stance + guard + jab x2"), "fighting_stance + guard + jab x2");
expect("jump shot stays", one("jump + one_hand_set_shot(delay=0.35)"), "jump + one_hand_set_shot(delay=0.35)");
expect("trunk-only share stays", one("skating_stride + wrist_shot"), "skating_stride + wrist_shot");
expect("tennis finish is part of the forehand",
  E.contextFilter("unit_turn_right(hold=0.3)\nforehand_swing\nswing_finish(hold=1)", "tennis forehand: finish over the opposite shoulder"),
  "unit_turn_right(hold=0.3)\nforehand_swing");
expect("golf keeps its finish", E.contextFilter("stance + low_two_hand_swing\nswing_finish(hold=1)", "golf full swing, hold the finish"),
  "stance + low_two_hand_swing\nswing_finish(hold=1)");
expect("lacrosse wall ball", E.contextFilter("stance + wall_ball", "lacrosse wall ball: throw and catch with the stick"), "stance + overhand_throw");
expect("drill name", E.drillName("Drill: High knees. Run in place ..."), "High knees");
expect("name shortcut", (E.nameScript("High knees") || {}).script, "high_knees(times=4)");
expect("name with a number", E.nameScript("Wall ball 100"), null);
expect("name with an extra word", E.nameScript("Easy wall ball"), null);
expect("sport word kept", E.nameScript("Swimming sprints"), null);
const fb = (t) => (E.recipeFallback(t) || {}).script || "";
if (/jab|cross|guard|fighting/.test(fb("Drill: Tempo and balance swings. golf: take a controlled backswing, swing through"))) {
  failures++; console.log("FALLBACK: golf drill fell back to boxing");
}
if (!/punch_volley|backhand_block|forehand_swing/.test(fb("Drill: Fast drive rally. badminton: step into forehand drive"))) {
  failures++; console.log("FALLBACK: badminton drive did not use a racket motion:", fb("Drill: Fast drive rally. badminton: step into forehand drive"));
}

expect("invented name is dropped, not read as a roll", E.resolveNames("run(pace=sprint, times=2) + forward_lean(delay=0)\nwalk"), "run(pace=sprint, times=2)\nwalk");
expect("a typo is fixed", E.resolveNames("stance + overhand_arm_strike(delay=0.2)"), "stance + overhead_arm_strike(delay=0.2)");
expect("one hand is not two hands", E.resolveNames("stance + one_hand_overhead_throw"), "stance");
expect("notes and loose params are cleaned", E.resolveNames("stance(depth=0.2) hold=0.5\nknee_drive times=1  # one rep\nstand"), "stance(depth=0.2, hold=0.5)\nknee_drive(times=1)\nstand");
expect("sport-led drill name", E.drillName("Lacrosse drill: Shoot the four corners. Hang targets ..."), "Shoot the four corners");
expect("loop line stays", E.resolveNames("run(times=2)\nloop"), "run(times=2)\nloop");

expect("putting drill falls back to a putt", fb("Drill: Lag putting ladder. golf: address ball over putt, stroke putt toward hole, walk to next tee"),
  "stance(width=normal, depth=0.2) + putt");

// The sport gate never touches a stored recipe or instant phrase, and moves wrong-sport picks home.
for (const [sport, phrase, script] of E.RECIPES) expect(`recipe passes the gate: ${sport} ${phrase}`, E.sportGate(script, `${sport} ${phrase}`), script);
for (const [phrase, script] of E.ALIASES) expect(`phrase passes the gate: ${phrase}`, E.sportGate(script, phrase), script);
const gate = E.sportGate;
expect("soccer turn is not a swim turn", gate("foot_dribble(times=3)\nopen_turn\nfoot_dribble", "soccer: dribble to the cone, turn"), "foot_dribble(times=3)\nturn\nfoot_dribble");
expect("soccer scissors are not lying scissor kicks", gate("foot_dribble\nscissor_kicks(times=2)", "soccer: step-over and scissors"), "foot_dribble");
expect("tennis spider drill has no blocks", gate("blocks_on_your_marks(hold=0.8)\nrun(pace=sprint)", "tennis: sprint to each marker"), "run(pace=sprint)");
expect("hockey stickhandling, not a basketball dribble", gate("stance + hand_dribble(times=3)", "hockey: quick hands"), "stance + stickhandling(times=3)");
expect("golf swing, not a bat swing", gate("stance + level_two_hand_swing", "golf: feet together swings"), "stance + low_two_hand_swing");
expect("rugby tackle has no dumbbell row or forward roll", gate("one_knee_hands_ready + one_arm_row\nforward_roll", "rugby: kneeling tackle, roll to the side"), "one_knee_hands_ready");
expect("the verb track is not the sport", [...E.sportFamilies("softball: Track how many hit the zone")].join(), "bat");
expect("no sport named: nothing gated by sport", gate("fighting_stance + guard\nhand_dribble", "warm-up circuit"), "fighting_stance + guard\nhand_dribble");

// Hard prompts (test/hard_prompts.json, test/check_prompts.mjs): the clean-up rules they needed.
const clean = E.cleanScript;
expect("a quarterback takes the snap, he does not snap", clean("center_snap + ball_carry\nbackpedal(times=3)\nstride_step + overhand_throw(delay=0.2)",
  "Football drill: Five-Step Drop. Start under center, take five quick drop steps back and throw."), "ball_carry\nbackpedal(times=3)\nstride_step + overhand_throw(delay=0.2)");
expect("renames become the real motion", clean("sprint(pace=sprint, times=1)\nkick", "sprint, then shoot"), "run(pace=sprint, times=1)\ninstep_kick");
expect("an athletic stance is not a boxing stance", clean("fighting_stance(bounce=on, hold=0.6)\nrun", "Start in an athletic stance, sprint"), "stance(bounce=on, hold=0.6)\nrun");
expect("a boxing stance stays in boxing", clean("fighting_stance + guard\nfighting_stance + guard + uppercut", "uppercut"), "fighting_stance + guard\nfighting_stance + guard + uppercut");
expect("no box step-up after a catch", clean("cutting_step\ncatch + step_up\nrun + ball_carry", "Football drill: Slant and catch. Cut inside, catch the ball, tuck it and run."), "cutting_step\ncatch\nrun + ball_carry");
expect("knee drive, not an aerobics step", clean("reverse_lunge\nknee_up_step(side=left)", "Drill: Reverse lunge knee drive. Step back, then drive the left knee up."), "reverse_lunge\nknee_drive(side=left)");
expect("jump forward is a broad jump", clean("long_jump(times=3)\nrun(pace=sprint)", "jump forward three times, then sprint"), "broad_jump(times=3)\nrun(pace=sprint)");
expect("contest with a high hand", clean("run\nstop_and_stick + hands_target", "Basketball drill: Closeout. Sprint out and contest with a high hand."), "run\nstop_and_stick + one_arm_up");
expect("three times stays three", clean("broad_jump x3", "jump forward three times"), "broad_jump x3");
expect("a hockey goalie is not a soccer keeper", clean("goalkeeper_set\nshuffle(side=left)\nbutterfly_block", "Hockey drill: Butterfly save series."), "goalie_stance\nshuffle(side=left)\nbutterfly_block");
expect("on the ice: skating, not running", clean("run + stickhandling\ncutting_step + stickhandling", "Hockey drill: Skate up the ice stickhandling the puck, cut to the middle."), "skating_stride + stickhandling\ncrossover_skating + stickhandling");
expect("football: a hand punch is a block", clean("three_point_stance\nshuffle + overhand_punch", "Football drill: Pass pro. Punch your hands out at the rusher."), "three_point_stance\npush_block");
expect("a sprint drill without blocks has no blocks, whatever the model guessed the sport was",
  clean("blocks_on_your_marks(hold=0.8)\nrun(pace=sprint)", "Drill: Warrior ladder sprints. Sprint to the line and back.", "track sprinting: sprint, then turn"), "run(pace=sprint)");
expect("no yoga warrior in a sprint drill", clean("warrior_pose\nrun(pace=sprint)", "Drill: Warrior ladder sprints. Sprint to the line."), "run(pace=sprint)");
expect("volleyball attack hits in the air", clean("forearm_platform\nbackpedal(times=2)\nstride_step\njump_load(hold=0.25) + overhead_arm_strike",
  "Volleyball drill: Serve receive to attack. Pass the serve, backpedal, approach and hit."),
  "forearm_platform\nbackpedal(times=2)\nstride_step\njump(height=high) + overhead_arm_strike(delay=0.1)");
expect("an overhand serve stays on the ground", clean("stance(depth=0.2) + overhead_arm_strike", "Volleyball drill: Overhand serve. Toss and hit the serve."),
  "stance(depth=0.2) + overhead_arm_strike");
expect("defensive slides go both ways", E.ALIASES.get("defensive slide"), "wide_defensive_stance\nshuffle(times=2)\nshuffle(side=left, times=2)");
const nm = (t) => E.namedMotions(t).join(", ");
expect("named: triple jump", nm("Athletics drill: Triple Jump Phases. Run in, hop, step and jump into the pit."), "triple_jump");
expect("named: push-ups and sit-ups", nm("Drill: Push, Squat, Sit. Do ten push-ups, then ten sit-ups."), "push_up, sit_up");
expect("named: cricket bowling is the straight-arm bowl, not ten-pin", nm("Cricket drill: Target bowling. Bowl at a cone."), "straight_arm_bowl");
expect("named: a spin bowler is not a seam bowler", nm("Cricket drill: Spin bowling. Spin bowl at the stumps."), "spin_bowl");
expect("named: no swim stroke in a hockey butterfly", nm("Hockey drill: Butterfly Save Series. Drop into the butterfly."), "");
expect("named: a tennis volley is not a soccer volley", nm("Tennis drill: Volley ladder. Volley at the net."), "");
expect("named: words across a comma are not a motion", nm("Football drill: Form tackling fit. Cheek to the side, chest up."), "");
expect("named: a forward defensive shot", nm("Cricket drill: Defend and Run. Step forward and play a forward defensive shot, then sprint a single."), "forward_defense, run");
expect("named: a sprint forward is a run", nm("Drill: T-Drill. Sprint forward ten yards, shuffle five yards to the left."), "shuffle, run");
expect("named: no run on the ice", nm("Hockey drill: Sprint forward ten feet on the ice."), "");

// Sides, start positions, counts and order are set from the request, not left to the model.
expect("sides follow the request: left, right, back", clean("run(pace=sprint, times=2)\nshuffle(times=1)\nshuffle(side=left, times=1)\nshuffle(times=1)\nbackpedal(times=2)",
  "Drill: T-Drill. Sprint forward ten yards to the middle cone, shuffle five yards to the left, shuffle ten yards to the right, shuffle back to the middle, then backpedal to the start."),
  "run(pace=sprint, times=2)\nshuffle(times=1, side=left)\nshuffle(times=1)\nshuffle(times=1, side=left)\nbackpedal(times=2)");
expect("hop left, then right", clean("single_leg_hop(times=3)\nstance\nsingle_leg_hop(side=left, times=3)", "hop on your left leg three times, then on your right leg"),
  "single_leg_hop(times=3, side=left)\nstance\nsingle_leg_hop(times=3)");
expect("a left roundhouse", clean("jab\ncross\nroundhouse_kick + guard", "Kickboxing drill: From your stance throw a jab, a right cross, and finish with a left roundhouse kick."),
  "fighting_stance(hold=0.5)\njab\ncross\nroundhouse_kick(side=left) + guard");
expect("one slide named twice is split", E.fixSides("shuffle(times=2)", "slide to your left, then to your right"), "shuffle(times=2, side=left)\nshuffle(times=2)");
expect("the named start position comes first", clean("low_scoop + hands_target\nstride_step + overhand_throw(delay=0.2)",
  "Baseball drill: Grounder to First. Start in your fielding ready position. Charge the ground ball, field it, crow hop toward first and throw."),
  "fielder_ready(hold=0.5)\nrun(pace=run)\nlow_scoop + hands_target\nstride_step + overhand_throw(delay=0.2)");
expect("two jabs", clean("fighting_stance + guard\njab + guard\ncross", "Boxing drill: From your fighting stance throw two jabs and a right cross."),
  "fighting_stance + guard\njab(times=2) + guard\ncross");
expect("line repeats count", clean("drop_step x3\nstride_step + overhand_throw", "Football drill: take five quick drop steps back and throw."), "drop_step x3\nstride_step + overhand_throw");
expect("hurdles: two hurdles with the run between", clean("run(pace=sprint, times=2)\nhurdle_step\nrun(pace=sprint, times=3)", "Track drill: sprint out and clear the hurdles."),
  "run(pace=sprint, times=2)\nhurdle_step\nrun(pace=sprint, times=3)\nhurdle_step");
expect("volleyball: the approach stays, the hit is in the air", clean("overhead_two_hand_set\nstride_step + overhead_arm_strike(delay=0.1)", "Volleyball drill: set it high, then take a three-step approach, jump and spike."),
  "overhead_two_hand_set\nstride_step\njump(height=high) + overhead_arm_strike(delay=0.1)");
expect("volleyball: an attack is not a jump serve", clean("backpedal(times=2)\nstride_step\njump_load(hold=0.2) + jumping_overhead_serve(delay=0.1)", "Volleyball drill: pass the serve, backpedal, approach and hit."),
  "backpedal(times=2)\nstride_step\njump(height=high) + overhead_arm_strike(delay=0.1)");
expect("football: carry after the catch", clean("two_point_stance\nrun(times=3)\ncutting_step + ball_carry\ncatch\nrun(pace=sprint)", "Football drill: cut inside, catch the ball, tuck it and run upfield."),
  "two_point_stance\nrun(times=3)\ncutting_step\ncatch\nrun(pace=sprint) + ball_carry");
expect("three strides off the line are a run", clean("two_point_stance\nstride_step + stance x3\ncutting_step", "Football drill: burst off the line for three steps, then cut inside."),
  "two_point_stance\nrun(pace=sprint, times=3)\ncutting_step");
expect("drop the bat and run", clean("hitting_stance\nlevel_two_hand_swing + drop_step\nrun(pace=sprint)", "Baseball drill: swing level, drop the bat and sprint to first."),
  "hitting_stance\nlevel_two_hand_swing\nrun(pace=sprint)");
expect("gym variants become the plain exercise", clean("plank_to_push_up\ngoblet_squat\ngrappling_stance", "Do ten push-ups, ten bodyweight squats, then get in an athletic stance."),
  "push_up(times=3)\nsquat(times=3)\nstance");
expect("a jab step is a jab in boxing", clean("stance + ready_arms\njab_step\ncross", "Kickboxing drill: throw a jab and a cross."), "stance + ready_arms\njab\ncross");
expect("forward defence: no second stride, the grip is held", clean("side_on_batting_stance\nstride_step\nforward_defense\nrun", "Cricket drill: play a forward defensive shot, then run."),
  "side_on_batting_stance\nforward_defense\nrun");
expect("on the ice a stride is a skating stride", clean("crossover_skating + stickhandling\nstride_step + stickhandling", "Hockey drill: skate up the ice stickhandling the puck."),
  "crossover_skating + stickhandling\nskating_stride + stickhandling");
expect("jump forward three times: a repeated line repeats more", clean("broad_jump + arms_out x2\nrun(pace=sprint, times=3)", "jump forward three times, then sprint"),
  "broad_jump x3\nrun(pace=sprint, times=3)");
expect("return to the set position", clean("goalkeeper_set(hold=0.5)\nshuffle(times=2)\nside_dive\nget_up_from_floor",
  "Soccer drill: Dive and Recover. Stand on your line in the goalkeeper set position. Shuffle two steps to your right, dive to your right, get back up quickly, and return to the set position for the next shot."),
  "goalkeeper_set(hold=0.5)\nshuffle(times=2)\nside_dive\nget_up_from_floor\ngoalkeeper_set(hold=0.5)");
expect("finish in fielding position", clean("stance(depth=0.3) + ball_hold_hip\nstride_step\nwindmill_throw",
  "Softball drill: Windmill. Take your stride toward home and whip the ball around. Follow through and get into fielding position."),
  "stance(depth=0.3) + ball_hold_hip\nstride_step\nwindmill_throw\nfielder_ready(hold=0.5)");
expect("contest the shot with a high hand", clean("run(pace=sprint, times=2)\nwide_defensive_stance(hold=0.6)\nshuffle(times=2, side=left)",
  "Basketball drill: Closeout. Sprint toward the shooter and contest with a high hand. Slide twice to your left."),
  "run(pace=sprint, times=2)\nwide_defensive_stance(hold=0.6) + one_arm_up\nshuffle(times=2, side=left)");
expect("tuck it: a carry after the catch", clean("run(pace=sprint, times=3)\ncutting_step\ncatch\nrun(pace=sprint)", "Football drill: cut inside, catch the ball, tuck it and run upfield."),
  "run(pace=sprint, times=3)\ncutting_step\ncatch\nrun(pace=sprint) + ball_carry");
expect("named: a sidestep and a kick slide", nm("Rugby drill: sidestep off your right foot. Football drill: kick-slide back twice."), "cutting_step, pass_block_set");
expect("a slide named once: every slide goes that way", E.fixSides("run\nshuffle(times=1) + arms_up_block\nshuffle(side=left, times=2)\nbox_out", "Sprint out, contest, then slide twice to your left and box out."),
  "run\nshuffle(times=1, side=left) + arms_up_block\nshuffle(times=2, side=left)\nbox_out");
expect("a movement split over lines keeps one side", E.fixSides("grapevine + clap\ngrapevine\ngrapevine\nclap\ngrapevine(side=left)", "Grapevine four steps to the right, clap, then grapevine four steps back to the left and clap."),
  "grapevine + clap\ngrapevine\ngrapevine\nclap\ngrapevine(side=left)");
expect("the tuck jump the model wrote as a jump", clean("burpee + arms_hang\njump(height=high)", "Drill: Burpee Tuck Combo. Drop into a burpee, then explode into a tuck jump."), "burpee + arms_hang\ntuck_jump");
expect("named order: kick slide, then the punch", clean("three_point_stance\npush_block\npass_block_set(hold=1)", "Football drill: Pass Pro Kick Slide. From a three-point stance, kick-slide back twice into pass protection, punch your hands out, and anchor."),
  "three_point_stance\npass_block_set(hold=1)\npush_block");
expect("football: a two-fist punch is a block", gate("three_point_stance\npass_block_set + two_fist_punch", "Football drill: punch your hands out."), "three_point_stance\npass_block_set + push_block");
expect("windmill pitch: no second overhand throw", clean("stance\nstride_step + windmill_throw\noverhand_throw(delay=0.0) + stride_step\nstop_and_stick", "Softball drill: take your stride and whip the ball around in a windmill circle, releasing at your hip."),
  "stance\nstride_step + windmill_throw\nstop_and_stick");
expect("named: a reverse punch and a run to the corner", nm("Karate drill: front kick, then a reverse punch. Then sprint to the corner."), "front_kick, cross, run");
expect("named: a pull-up jump shot is not a bar pull-up", nm("Basketball drill: Spin Move to Pull-Up. Spin back to your right, then rise into a pull-up jump shot."), "spin_move, one_hand_set_shot");
expect("turn over from bear to crab: no roll, no push-up", clean("bear_crawl\nforward_roll\npush_up\ncrab_walk", "Drill: Bear to Crab. Bear crawl forward four steps, turn over, and crab walk back to the start."),
  "bear_crawl\ncrab_walk");
expect("drop and do one push-up: no burpee", clean("stance\nrun(pace=sprint)\nburpee\npush_up\nstand", "Start in an athletic stance, sprint forward, drop and do one push-up, get up."),
  "stance\nrun(pace=sprint)\npush_up\nstand");
expect("an athletic stance is not a defensive stance", clean("wide_defensive_stance(hold=1)\nrun(pace=sprint)", "Start in an athletic stance, sprint forward five yards."), "stance(hold=1)\nrun(pace=sprint)");
expect("a contest is one high hand", clean("run(pace=sprint)\ntwo_hand_catch_high + stance(width=wide)", "Basketball drill: sprint at the shooter and contest with a high hand."), "run(pace=sprint)\none_arm_up + stance(width=wide)");
expect("catch it: the catch is shown before the pass", clean("run(pace=run)\ncutting_step(side=left)\ntwo_hand_side_pass", "Rugby drill: Run onto the ball, catch it at chest height, sidestep off your right foot, and spin pass to your left."),
  "run(pace=run)\nstance(depth=0.3) + catch\ncutting_step(side=left)\ntwo_hand_side_pass");
expect("the start position comes before the first action", clean("run(pace=run)\nlow_scoop + fielder_ready\nstride_step + overhand_throw", "Baseball drill: Start in your fielding ready position. Charge the ground ball, field it and throw."),
  "fielder_ready(hold=0.5)\nrun(pace=run)\nlow_scoop + fielder_ready\nstride_step + overhand_throw");
expect("named: burst off the line, sprint a single", nm("Football drill: Burst off the line for three steps. Cricket: sprint a quick single."), "run");
expect("shuffle right, then return: the second shuffle comes back", E.fixSides("goalkeeper_set\nshuffle(times=2)\nside_dive\nget_up_from_floor\nshuffle(times=2) + goalkeeper_set(hold=1)",
  "Soccer drill: Dive and Recover. Shuffle two steps to your right, dive to your right, get back up quickly, and return to the set position."),
  "goalkeeper_set\nshuffle(times=2)\nside_dive\nget_up_from_floor\nshuffle(times=2, side=left) + goalkeeper_set(hold=1)");
expect("one touch is not a warm-up leg swing", clean("foot_trap + ready_arms\nleg_swing(times=1) + ready_arms\ninstep_kick", "Soccer drill: Cobra Strike. Receive a pass, take one touch to set the ball, and strike it low."),
  "foot_trap + ready_arms\nready_arms\ninstep_kick");
expect("one swing named once is shown once", clean("hitting_stance(hold=0.6) + ready_arms\nlevel_two_hand_swing(delay=0.2)\nstride_step + level_two_hand_swing\nswing_finish + hands_on_hips(hold=0.5)\nrun(pace=sprint)",
  "Baseball drill: Load, Swing, Run. Set up in your batting stance, load your hands back, take a short stride and swing level through the zone. Drop the bat and sprint toward first base."),
  "hitting_stance(hold=0.6) + ready_arms\nstride_step + level_two_hand_swing\nswing_finish\nrun(pace=sprint)");
expect("triple jump: no second jump", clean("run(times=2)\ntriple_jump\nlong_jump\nstop_and_stick(hold=1)", "Athletics drill: Triple Jump Phases. Run in, hop, step and jump into the pit."), "run(times=2)\ntriple_jump\nstop_and_stick(hold=1)");
expect("the end position replaces the model's guess", clean("stance(depth=0.3)\nstride_step + windmill_throw\nstop_and_stick(hold=0.5)\nlow_scoop(hold=0.8)",
  "Softball drill: Windmill. Take your stride and whip the ball around in a windmill circle. Follow through and get into fielding position."),
  "stance(depth=0.3)\nstride_step + windmill_throw\nstop_and_stick(hold=0.5)\nfielder_ready(hold=0.5)");
expect("a repeat marker mid-line repeats the line", E.tidyModelScript("grapevine(times=1) x1 + clap\njab x2 + slip"), "grapevine(times=1) + clap\njab + slip x2");
{
  const sun = "Yoga drill: Sun Salutation A. From mountain pose sweep your arms overhead, fold forward, step back to plank, lower down, lift into cobra, and press back to downward dog.";
  expect("yoga: a fold is not a squat, lowering down is the low plank", clean("mountain_pose\nsquat(depth=1.0, hold=0.4)\nplank(hold=0.4)\npush_up(hold=0.2)\ncobra", sun),
    "mountain_pose\nstanding_forward_fold(hold=0.4)\nplank(hold=0.4)\nlow_plank(hold=0.2)\ncobra\ndownward_dog(hold=0.5)");
  expect("push-ups stay in a burpee", clean("burpee\npush_up", "do a burpee with a push-up"), "burpee\npush_up");
  const gv = "Dance drill: Grapevine and Clap. Grapevine four steps to the right, clap, then grapevine four steps back to the left and clap.";
  expect("a clap after each move", clean("grapevine(times=1) + clap\ngrapevine(times=1, side=left) + clap\nloop\nclap", gv), "grapevine(times=1)\nclap\ngrapevine(times=1, side=left)\nclap\nloop");
  expect("a clap after each move (one left out)", clean("grapevine(times=1) + arms_hang\ngrapevine(times=1, side=left) + arms_hang\nclap", gv), "grapevine(times=1) + arms_hang\nclap\ngrapevine(times=1, side=left) + arms_hang\nclap");
  expect("hop left, then right: a surplus line goes", clean("single_leg_hop(times=3) + arms_out\nsingle_leg_hop(side=left, times=3) + arms_out\nsingle_leg_hop(times=3) + arms_out",
    "hop on your left leg four times, then switch and hop on your right leg four times"), "single_leg_hop(times=3, side=left)\nsingle_leg_hop(times=3)");
  const qb = "Football drill: Five-Step Drop. Start under center, take five quick drop steps back, set your feet, step toward your target and throw a spiral.";
  expect("a quarterback sets in a stance, not a pass block set", clean("crouch_hands_low\ndrop_step(times=3)\npass_block_set(hold=0.25)\nstride_step + overhand_throw", qb), "crouch_hands_low\ndrop_step(times=3)\nstance(hold=0.25)\nstride_step + overhand_throw");
  expect("a named motion the script still lacks goes in where the request puts it", E.insertMissing("crouch_hands_low\npass_block_set + stride_step\noverhand_throw", qb, E.namedMotions(qb)),
    "crouch_hands_low\ndrop_step\npass_block_set + stride_step\noverhand_throw");
  expect("dumbbells at the shoulders: a plain squat, shown once", clean("stand + front_rack\nsquat(depth=0.9) + front_rack(hold=0.5)\nback_squat + front_rack\npush_press",
    "Drill: Squat to Press. Hold dumbbells at your shoulders, squat down until your thighs are parallel, drive up and press the weights overhead in one motion."),
    "stand + front_rack\nsquat(depth=0.9) + front_rack\npush_press");
}
{
  const ws = "Wrestling drill: Shot and Sprawl. Start in your stance, change levels and shoot a double-leg, return to your stance, then sprawl as your partner shoots. Get back to your feet.";
  expect("a missing motion goes after the line the request names before it", E.insertMissing("level_change_shot", ws, ["sprawl"]), "level_change_shot\nsprawl");
  const cs = "Basketball drill: Catch and Shoot Relocation. Catch a pass at the wing in triple threat, rise into a jump shot, then sprint to the corner, catch another pass and shoot again.";
  expect("one phrase anchors one line", E.insertMissing("stance(depth=0.3) + catch\njump + one_hand_set_shot\nstop_and_stick\njump + one_hand_set_shot", cs, ["run"]),
    "stance(depth=0.3) + catch\njump + one_hand_set_shot\nrun(pace=sprint)\nstop_and_stick\njump + one_hand_set_shot");
  expect("burst off the line: a run before the cut", clean("two_point_stance(hold=1)\ncutting_step\nstance(depth=0.3) + two_hand_catch_high\nrun(pace=sprint) + ball_carry",
    "Football drill: Slant and Catch. Start in a two-point stance at the line. Burst off the line for three steps, plant your outside foot and cut inside at 45 degrees, catch the ball with your hands away from your body, tuck it and run upfield."),
    "two_point_stance(hold=1)\nrun(pace=sprint)\ncutting_step\nstance(depth=0.3) + catch\nrun(pace=sprint) + ball_carry");
  expect("an athletic stance is not the wide defensive one", clean("wide_defensive_stance(hold=1)\nrun(pace=sprint)\nshuffle", "Start in an athletic stance, sprint forward five yards, then shuffle to the right."),
    "stance(hold=1)\nrun(pace=sprint)\nshuffle");
  expect("named: break out into freestyle", nm("Swimming drill: Dive Start. Dive in, hold a streamline, do three dolphin kicks and break out into freestyle."), "streamline, dolphin_kick, start_dive, front_crawl");
}
expect("a run pumps its arms: no held arm pose", clean("stance + ready_arms\nrun(pace=sprint) + arms_hang\nbroad_jump + arms_out", "sprint, then jump forward"), "stance + ready_arms\nrun(pace=sprint)\nbroad_jump");
expect("arms out when asked", clean("single_leg_hop + arms_out", "hop on one leg with your arms out for balance"), "single_leg_hop + arms_out");
{
  const P = Object.fromEntries(JSON.parse(readFileSync(path.join(here, "hard_prompts3.json"), "utf8")).map((p) => [p.label, p.request]));
  expect("named: roll it out underarm, take two steps forward", nm(P["soccer keeper distribute"]), "underhand_roll, walk");
  expect("named: spin into a back kick", nm(P["taekwondo combo"]), "fighting_stance, roundhouse_kick, spinning_back_kick");
  expect("named: pass to a teammate (lacrosse)", nm(P["lacrosse ground ball"]), "stick_cradle, run, overhand_throw");
  expect("named: touch the floor", nm(P["free: shuffle touch sprint"]), "shuffle, touch_low, run");
  expect("named: finish with the arms overhead", nm(P["dance box and spin"]), "pirouette, waltz_box_step, arms_overhead");
  expect("a turn, then a kick, is the spinning kick", clean("fighting_stance\nroundhouse_kick + fighting_stance\npivot_turn(deg=360) + fighting_stance\nside_kick", P["taekwondo combo"]),
    "fighting_stance\nroundhouse_kick + fighting_stance\nfighting_stance + spinning_back_kick");
  expect("getting up from a sprawl is not a push-up", clean("sprawl\npush_up\nget_up_from_floor\njab\ncross", P["mma sprawl counter"]), "sprawl\nget_up_from_floor\njab\ncross");
  expect("a catcher catches the pitch in front, and does not surf", clean("catcher_crouch + two_hand_catch_high\npop_up\nstride_step + overhand_throw", P["baseball catcher throw"]),
    "catcher_crouch + catch\nstride_step + overhand_throw");
  expect("a fielder throws overarm", clean("run\nlow_scoop\nstand + two_hand_overhead_throw", P["cricket long barrier"]), "run\nlow_scoop\nstand + overhand_throw");
  expect("running straight at a defender is not a cut", clean("run + ball_carry\nstance(depth=0.3) + catch\ncutting_step + ball_carry\ntwo_hand_side_pass", P["rugby draw and pass"]),
    "run\nstance(depth=0.3) + catch\nrun + ball_carry\ntwo_hand_side_pass");
  expect("a spin pass does not turn the body", clean("run + ball_carry\ncatch + run\npivot_turn(deg=-90)\ntwo_hand_side_pass", P["rugby draw and pass"]), "run\ncatch + run\ntwo_hand_side_pass");
  expect("one box step is shown once", clean("waltz_box_step\nwaltz_box_step\nwaltz_box_step\npirouette\narms_overhead(hold=1)", P["dance box and spin"]), "waltz_box_step\npirouette\narms_overhead(hold=1)");
  expect("moving forward to the line is not a shuffle", clean("stance + drop_shot\nshuffle(times=2) + ready_arms\nstance + ready_arms(hold=1)", P["pickleball third shot"]), "stance + drop_shot\nrun(times=2)\nstance + ready_arms(hold=1)");
  expect("named: explode off the ball, swim over the blocker, sprint", nm(P["football swim rush"]), "three_point_stance, swim_move, charge_from_crouch, run");
  expect("the charge comes before the swim move; no spin move nobody asked for", clean("three_point_stance(hold=1.2)\nswim_move\nspin_move\nrun(pace=sprint, times=2)", P["football swim rush"]),
    "three_point_stance(hold=1.2)\nswim_move\nrun(pace=sprint, times=2)");
  expect("a run with the ball between the catch and the pass", clean("run(pace=run, times=2) + ball_carry\nstance(depth=0.3) + catch\ntwo_hand_side_pass", P["rugby draw and pass"]),
    "run(pace=run, times=2)\nstance(depth=0.3) + catch\nrun + ball_carry\ntwo_hand_side_pass");
  expect("a lineman explodes off the ball in a charge", clean("three_point_stance\nsprint_start\nswim_move\nrun(pace=sprint)", P["football swim rush"]), "three_point_stance\ncharge_from_crouch\nswim_move\nrun(pace=sprint)");
  expect("on the ice a pivot is a skating turn", clean("backward_skating\npivot_turn(deg=180)\ncrossover_skating", P["hockey backward pivot"]), "backward_skating\nturn\ncrossover_skating");
  expect("no second spin before a spinning kick", clean("fighting_stance + guard\nroundhouse_kick\npivot_turn(deg=270)\nspinning_back_kick", P["taekwondo combo"]), "fighting_stance + guard\nroundhouse_kick\nspinning_back_kick");
  expect("the side comes from the steps, not the drill name", clean("help_side_stance\nrun\nshuffle(times=2)\nstop_and_stick\nshuffle(times=3)", P["bb closeout slide"]).split("\n").filter((l) => l.startsWith("shuffle")).join(" / "),
    "shuffle(times=2, side=left) / shuffle(times=3, side=left)");
  expect("a pass the script leaves out goes where the request says pass", E.insertMissing("run + stick_ready\nscoop_ground_ball\nstick_cradle + run(pace=sprint)", P["lacrosse ground ball"], ["run", "overhand_throw"]),
    "run + stick_ready\nscoop_ground_ball\nstick_cradle + run(pace=sprint)\noverhand_throw");
}
expect("the smash is hit once, in the jump", clean("shuffle(times=2) + ready_arms\nhands_target(hold=0.2)\noverhead_arm_strike(delay=0.15)\njump(height=high) + overhead_arm_strike(hold=0.5)",
  "Tennis drill: Overhead Smash. Shuffle back under the lob, then jump and smash it down into the court."), "shuffle(times=2) + ready_arms\nhands_target(hold=0.2)\njump(height=high) + overhead_arm_strike(hold=0.5)");
expect("a quarterback drops back, not forward", clean("pivot_turn(deg=90) + handoff\nrun(pace=run, times=1) + ball_carry\nstance(hold=0.5)\nstride_step + overhand_throw",
  "Football drill: Play Action Pass. From under center, reverse pivot and fake the handoff, then drop back three steps, set your feet and throw a deep pass."),
  "pivot_turn(deg=90) + handoff\nbackpedal(times=1) + ball_carry\nstance(hold=0.5)\nstride_step + overhand_throw");
expect("a catch at chest height is not overhead", clean("goalkeeper_set\nstance(depth=0.2) + two_hand_catch_high", "Soccer drill: Keeper Catch. From the set position, catch a shot at chest height."), "goalkeeper_set\nstance(depth=0.2) + catch");
expect("a slipped jab is not thrown, and a hook needs no pivot", clean("fighting_stance + guard\nslip(direction=left) + guard\njab + cross\npivot_turn(deg=-90) + body_hook\nuppercut",
  "Boxing drill: Slip and Counter. From your guard, slip to the left of a jab, come back with a right cross, a left hook to the body and finish with a right uppercut."),
  "fighting_stance + guard\nslip(direction=left) + guard\ncross\nbody_hook\nuppercut");
expect("named: cut to the right, agility ladder, turn and sprint back, overhead clear", [nm("Soccer drill: Sprint to the cone and cut sharply to the right."), nm("Drill: Run through the agility ladder, then sprint."),
  nm("Drill: Sprint to the line, touch it with your hand, turn and sprint back."), nm("Badminton drill: Move back, jump and hit an overhead clear.")].join(" | "), "cutting_step, run | ladder_quick_feet, run | turn, touch_low, run | overhead_arm_strike");
expect("an overhead clear: the strike, not just the ready pose", clean("jump(height=high) + overhead_ready(hold=0.3)\nsplit_step", "Badminton drill: Move back, jump and hit an overhead clear, then split step."), "jump(height=high) + overhead_arm_strike\nsplit_step");
{
  const Q = Object.fromEntries(JSON.parse(readFileSync(path.join(here, "hard_prompts4.json"), "utf8")).map((p) => [p.label, p.request]));
  const P3 = Object.fromEntries(JSON.parse(readFileSync(path.join(here, "hard_prompts3.json"), "utf8")).map((p) => [p.label, p.request]));
  expect("named: layup, the hundred, faceoff, side volley, windmill, net kill, cradle, jab and cross",
    [nm(P3["bb drop step finish"]), nm(Q["pilates core series"]), nm(Q["hockey faceoff"]), nm(Q["soccer side volley"]), nm(Q["softball windmill"]), nm(Q["badminton net kill"]), nm(P3["lacrosse ground ball"]), nm(P3["mma sprawl counter"])].join(" | "),
    "post_up, drop_step, running_lay_up, hand_dribble | roll_up, single_leg_stretch, pilates_hundred | faceoff, skating_stride | side_volley_kick | windmill_throw | punch_volley | stick_cradle, run, overhand_throw | sprawl, jab, cross");
  expect("a soccer cross is not a punch", nm("Soccer drill: A cross comes in from the right, take a touch and shoot."), "");
  expect("named: accelerate away", nm(Q["soccer cruyff"]).includes("run"), true);
  expect("a described drill is not cut short to its name", [Q["bb v-cut"], Q["football punt"]].map((t) => E.drillName(t)).join(" | "), "V-Cut | Punt");
  expect("a stray repeat of a skill named once goes", clean("post_up(hold=0.8)\npost_up + drop_step\ndrop_step + hand_dribble(times=1)\ndrop_step\nrunning_lay_up", P3["bb drop step finish"]),
    "post_up(hold=0.8)\npost_up + drop_step\nhand_dribble(times=1)\nrunning_lay_up");
  expect("a catcher catches the pitch, and has no pitcher's leg lift", clean("catcher_crouch + ready_arms\nbalance_point(delay=0.15)\nstride_step + overhand_throw(delay=0.2)", P3["baseball catcher throw"]),
    "catcher_crouch + ready_arms\nstance(depth=0.3) + catch\nstride_step + overhand_throw(delay=0.2)");
  expect("soccer: the set position is the keeper's", clean("stance(depth=0.3) + catch\nwalk(times=2)\nunderhand_roll", P3["soccer keeper distribute"]).split("\n")[0], "goalkeeper_set(hold=0.5)");
}
{
  const L = (f) => Object.fromEntries(JSON.parse(readFileSync(path.join(here, f), "utf8")).map((p) => [p.label, p.request]));
  const P1 = L("hard_prompts.json"), P2 = L("hard_prompts2.json"), P4 = L("hard_prompts4.json");
  const fill = (script, req) => { const must = E.namedMotions(req); const s = E.cleanScript(script, req, "", must);
    return E.missingNamed(s, must).length ? E.cleanScript(E.insertMissing(s, req, must), req, "", must) : s; };
  expect("the hook ducked under is the opponent's: the thrown hook comes after the uppercut",
    fill("bob_and_weave + guard\nhook + guard\nuppercut + bob_and_weave(delay=0.15)", P1["boxing duck under"]), "fighting_stance(hold=0.5)\nbob_and_weave + guard\nuppercut + bob_and_weave(delay=0.15)\nhook + guard");
  expect("volleyball: approach and hit ends the drill; no side pass", fill("stance(width=wide, depth=0.6) + forearm_platform\ntwo_hand_side_pass\nbackpedal(times=2)\nstride_step\njump_load(hold=0.2)", P1["volleyball receive attack"]),
    "stance(width=wide, depth=0.6) + forearm_platform\nbackpedal(times=2)\nstride_step\njump_load(hold=0.2)\njump(height=high) + overhead_arm_strike(delay=0.1)");
  expect("a burpee has its own plank and gets up by itself", fill("burpee + plank(delay=0.0)\npush_up\nsquat(depth=0.6)\ntuck_jump\nstop_and_stick", P1["burpee tuck"]), "burpee\nsquat(depth=0.6)\ntuck_jump\nstop_and_stick");
  expect("turn and accelerate away: the run at the end, not before the dribble", fill("run(pace=sprint)\nfoot_dribble(times=3)\npump_fake + stance(depth=0.3)\ndrag_back_turn", P4["soccer cruyff"]),
    "foot_dribble(times=3)\npump_fake + stance(depth=0.3)\ndrag_back_turn\nrun(pace=sprint)");
  expect("then skate to the net: a skate at the end", fill("skating_stride(pace=run, times=2) + stick_ready\nstance(width=wide, depth=0.5, stagger=left) + stick_ready(hold=0.3)\nwrist_shot", P2["hockey one-timer"]).split("\n").pop(), "skating_stride");
  expect("the faceoff dot is a place", E.namedMotions(P2["hockey one-timer"]).includes("faceoff"), false);
  expect("the windmill pitch: the model's overhand throw is the pitch, no arm circles", fill("delivery_stride + ready_arms\nstride_step + delivery_stride(delay=0.1)\narm_circles(times=1) + stride_step\noverhand_throw(delay=0.35)\nstand", P4["softball windmill"]),
    "delivery_stride + ready_arms\nstride_step + delivery_stride(delay=0.1)\nstride_step\nwindmill_throw(delay=0.35)\nstand");
  expect("of two split steps, the one out of the request's order goes", fill("split_step\nshuffle(side=left, times=1) + overhead_ready(hold=0.2)\njump + overhead_arm_strike(delay=0.15)\nrun(pace=run, times=1)\nsplit_step", P2["badminton rear clear"]),
    "shuffle(side=left, times=1) + overhead_ready(hold=0.2)\njump + overhead_arm_strike(delay=0.15)\nrun(pace=run, times=1)\nsplit_step");
  expect("named: walk your defender, take two steps and", [E.namedMotions(P4["bb v-cut"]), E.namedMotions(P4["football punt"])].join(" | "), "walk,cutting_step | catch,punt_kick,walk");
  expect("explode into a tuck jump does not end on a run", E.endTravel("burpee\ntuck_jump", "Drill: Burpee Tuck Combo. Drop into a burpee, jump back to your feet, then explode into a tuck jump."), "burpee\ntuck_jump");
}
{
  const P5 = Object.fromEntries(JSON.parse(readFileSync(path.join(here, "hard_prompts5.json"), "utf8")).map((p) => [p.label, p.request]));
  const fill = (script, req) => { const must = E.namedMotions(req); const s = E.cleanScript(script, req, "", must);
    return E.missingNamed(s, must).length ? E.cleanScript(E.insertMissing(s, req, must), req, "", must) : s; };
  expect("the bounce pass caught is someone else's pass", fill("set_screen(hold=1)\nrun(times=2) + stance(depth=0.3) + bounce_pass\nrunning_lay_up", P5["bb pick and roll"]),
    "set_screen(hold=1)\nrun(times=2) + stance(depth=0.3) + catch\nrunning_lay_up");
  expect("a euro step is one move; lay it in is the layup", fill("run(pace=run) + hand_dribble(times=2)\nstance(depth=0.2) + ball_hold_hip\neuro_step\neuro_step", P5["bb euro step"]),
    "run(pace=run) + hand_dribble(times=2)\nstance(depth=0.2) + ball_hold_hip\neuro_step\nrunning_lay_up");
  expect("a fadeaway jumper is named; a post catch is not overhead", fill("two_hand_catch_high + post_up\npivot_turn(deg=120)\nstop_and_stick", P5["bb post fadeaway"]),
    "catch + post_up\npivot_turn(deg=120)\nstop_and_stick\nfadeaway_jump");
  expect("a title-case name starting with a verb is the name", E.drillSteps(P5["volleyball jump serve"]).trim().slice(0, 4), "Toss");
  expect("the jump serve: the toss is not an underhand serve, the approach comes first", fill("jump_load(hold=0.3) + underhand_serve(delay=0)\njumping_overhead_serve", P5["volleyball jump serve"]),
    "jump_load(hold=0.3)\nstride_step\njumping_overhead_serve");
  expect("shotgun: the snap is caught first, nothing carried before it, no box step-up", fill("ball_carry\nbackpedal(times=3) + ball_carry\nstance(depth=0.3) + catch\nstep_up\nstride_step + overhand_throw(delay=0.15)", P5["football shotgun pass"]),
    "stance(depth=0.3) + catch\nbackpedal(times=3) + ball_carry\nstride_step + overhand_throw(delay=0.15)");
  expect("baseball: no vertical swing", fill("hitting_stance(hold=0.5)\nstride_step + level_two_hand_swing(hold=0.4)\nvertical_two_hand_swing + swing_finish(hold=0.8)", P5["baseball load and swing"]),
    "hitting_stance(hold=0.5)\nstride_step + hitting_stance\nlevel_two_hand_swing(hold=0.4) + swing_finish(hold=0.8)");
  expect("finish with your arms out is not overhead", fill("salsa_basic(times=2)\nsalsa_basic + turn(deg=360)\nstance(depth=0.2) + arms_overhead", P5["dance salsa turn"]),
    "salsa_basic(times=2)\nsalsa_basic + turn(deg=360)\nstance(depth=0.2) + arms_out");
  expect("jump and hit the serve: the jump serve, after the approach, with no second jump", clean("jumping_overhead_serve\nstride_step\njump(height=high)", P5["volleyball jump serve"]), "stride_step\njumping_overhead_serve");
  expect("a ball caught at its highest point is not over the shoulder", clean("backpedal(times=3)\nrun(pace=run, times=2) + over_shoulder_catch", P5["football backpedal break"]), "backpedal(times=3)\nrun(pace=run, times=2) + two_hand_catch_high");
  expect("the step-up exercise stays where asked", [E.cleanScript("step_up", "step up"), E.cleanScript("step_up x3", "Do three step-ups onto a bench")].join(" | "), "step_up | step_up x3");
}
{
  const L = (f) => Object.fromEntries(JSON.parse(readFileSync(path.join(here, f), "utf8")).map((p) => [p.label, p.request]));
  const P4 = L("hard_prompts4.json"), P5 = L("hard_prompts5.json");
  const fill = (script, req) => { const must = E.namedMotions(req); const s = E.cleanScript(script, req, "", must);
    return E.missingNamed(s, must).length ? E.cleanScript(E.insertMissing(s, req, must), req, "", must) : s; };
  expect("one punt, after the catch; the snap is not the punter's", fill("center_snap\nwalk(times=2)\nstance(depth=0.3) + catch\npunt_kick\nstop_and_stick(hold=1)", P4["football punt"]),
    "stance(depth=0.3) + catch\nwalk(times=2)\npunt_kick\nstop_and_stick(hold=1)");
  expect("a punt said once is kicked once", fill("stance(depth=0.3) + catch\nwalk(times=2)\npunt_kick\npunt_kick", P4["football punt"]), "stance(depth=0.3) + catch\nwalk(times=2)\npunt_kick");
  expect("a library name keeps its reps", E.cleanScript("squat\nsquat", "squats"), "squat\nsquat");
  expect("no ball before the pass is caught", fill("walk + ball_hold_hip\ncutting_step\nstance(depth=0.3) + hands_target(hold=0.6)\nstance(depth=0.3) + catch", P4["bb v-cut"]),
    "walk\ncutting_step\nstance(depth=0.3) + hands_target(hold=0.6)\nstance(depth=0.3) + catch");
  expect("a first catch drawn as triple threat keeps the ball", E.cleanScript("stance(depth=0.5) + ball_hold_hip(hold=1)\njump + one_hand_set_shot(delay=0.35)\nrun(pace=sprint, times=2)\nstance(depth=0.5) + catch\njump + one_hand_set_shot(delay=0.35)",
    "Basketball drill: Catch and Shoot Relocation. Catch a pass at the wing in triple threat, rise into a jump shot, then sprint to the corner, catch another pass and shoot again. Repeat until the timer ends.").split("\n")[0], "stance(depth=0.5) + ball_hold_hip(hold=1)");
  expect("prepare as if for a clear: the clear is a feint, not a shot", fill("stance(width=wide, depth=0.3) + overhead_ready(hold=0.3)\nlunge\noverhead_arm_strike\ndrop_shot\nlob_shot(delay=0.15)\nsplit_step + stance(width=wide, depth=0.3) + ready_arms", P5["badminton deceptive drop"]),
    "stance(width=wide, depth=0.3) + overhead_ready(hold=0.3)\nlunge\ndrop_shot\nsplit_step + stance(width=wide, depth=0.3) + ready_arms");
  expect("the jump into the delivery stride is one jump", fill("run(pace=run, times=3)\nrun(pace=run)\ndelivery_stride + jump(height=low, times=3) (hold=0.2)\nstraight_arm_bowl(hold=1)", P5["cricket fast bowling"]),
    "run(pace=run, times=3)\nrun(pace=run)\ndelivery_stride + jump(height=low, hold=0.2)\nstraight_arm_bowl(hold=1)");
  expect("no dribble before the pass is caught", fill("stance(depth=0.4) + hand_dribble(times=3)\nwalk + hand_dribble(times=2)\ncutting_step\nstance(depth=0.3) + hands_target(hold=0.8) + catch", P4["bb v-cut"]),
    "stance(depth=0.4)\nwalk\ncutting_step\nstance(depth=0.3) + hands_target(hold=0.8) + catch");
  expect("drag the ball behind your standing leg: the drag-back turn, not a flick", fill("foot_dribble(times=2)\noutside_foot_flick(delay=0.0)\nrun(pace=sprint)", P4["soccer cruyff"]), "foot_dribble(times=2)\ndrag_back_turn(delay=0.0)\nrun(pace=sprint)");
  expect("a push kick is the front kick", fill("fighting_stance(hold=0.4)\nlunge\ncross(delay=0.15)\nhook", P4["kickboxing teep cross"]).split("\n")[1], "front_kick");
  expect("the shooter does not sprawl", fill("level_change_shot + grappling_stance\nsingle_leg_takedown\nsprawl(delay=0.05)\nstop_and_stick", P4["wrestling single leg"]), "level_change_shot + grappling_stance\nsingle_leg_takedown\nstop_and_stick");
  expect("a golf chip is a chip, with its finish held low", fill("stance(width=narrow, depth=0.2) + low_two_hand_swing(end=0.01, hold=0.5)\nlow_two_hand_swing(times=1) + stance(width=narrow, depth=0.2)\nswing_finish(hold=1)", P4["golf chip"]),
    "stance(width=narrow, depth=0.2) + chip_swing(end=0.01, hold=0.5)\nchip_swing(times=1, hold=1) + stance(width=narrow, depth=0.2)");
  expect("the hundred, then roll up, then single-leg stretches", fill("lie_on_back + arms_hang\nroll_up\nlie_on_back(hold=0.5)\nsingle_leg_stretch(times=2)\npilates_hundred(hold=1)", P4["pilates core series"]),
    "lie_on_back + arms_hang\npilates_hundred(hold=1)\nroll_up\nlie_on_back(hold=0.5)\nsingle_leg_stretch(times=2)");
  expect("roll hard to the basket is a run", fill("set_screen(hold=1)\nshuffle(times=1)\nstance(depth=0.3) + catch\nrunning_lay_up", P5["bb pick and roll"]), "set_screen(hold=1)\nrun(times=1)\nstance(depth=0.3) + catch\nrunning_lay_up");
  expect("head it away: a header, not a throw-in, and no high-jump flop", fill("run(pace=run, times=1)\njump(height=normal) + two_hand_overhead_throw(delay=0.15)\nback_arch_flight(hold=0.2)\nstop_and_stick\njockey_stance(hold=1)", P5["soccer defensive header"]),
    "run(pace=run, times=1)\njump(height=normal) + head_strike(delay=0.15)\nstop_and_stick\njockey_stance(hold=1)");
  expect("catch the high ball above your head: a catch, then two steps, then the punt", fill("stance(depth=0.3) + jump(height=high) + arms_up_block(delay=0.05)\nstop_and_stick + two_hand_catch_high\npunt_kick\nwalk x1", P5["rugby catch and kick"]),
    "stance(depth=0.3) + jump(height=high) + two_hand_catch_high(delay=0.05)\nstop_and_stick\nwalk x1\npunt_kick");
  expect("a lineout jump keeps its arms up", E.cleanScript("jump(height=high) + arms_up_block(delay=0.2)", "Rugby: lineout jump"), "jump(height=high) + arms_up_block(delay=0.2)");
  expect("spin behind on the knees, then up to the feet", fill("sprawl + hands_on_knees\nkneel + spin_move\nhands_on_knees + squat(hold=0.6)", P5["wrestling sprawl spin"]), "sprawl + hands_on_knees\nkneel(hold=0.3) + turn(deg=90)\nstand");
  expect("a breaststroke pullout is one name", fill("streamline(hold=1.2)\nbreaststroke_pullout\nbreaststroke(times=1)", P5["swim breaststroke pullout"]), "streamline(hold=1.2)\nbreaststroke_pullout\nbreaststroke(times=1)");
  const P6 = L("hard_prompts6.json");
  expect("a faked pass is not drawn; the drag-back turn is", fill("foot_dribble(times=2)\ninside_foot_kick\ndrag_back_turn\nrun(pace=sprint, times=2)", P4["soccer cruyff"]), "foot_dribble(times=2)\ndrag_back_turn\nrun(pace=sprint, times=2)");
  expect("a faked throw is a pump fake; the real one stays", fill("run(pace=run) + stick_cradle\noverhand_throw(delay=0.6)\nrun(pace=sprint) + overhand_throw", P5["lacrosse face dodge"]), "run(pace=run) + stick_cradle\npump_fake\nrun(pace=sprint) + overhand_throw");
  expect("the post catch comes before the turn", fill("post_up(hold=0.6)\npivot_turn(deg=120)\nstance(depth=0.3) + catch\nfadeaway_jump", P5["bb post fadeaway"]), "post_up(hold=0.6)\nstance(depth=0.3) + catch\npivot_turn(deg=120)\nfadeaway_jump");
  expect("one long jump", fill("run(pace=sprint, times=3)\nlong_jump\nlong_jump\nstop_and_stick", P4["long jump"]), "run(pace=sprint, times=3)\nlong_jump\nstop_and_stick");
  expect("box jumps are jumps, not step-ups", fill("thruster(times=3)\npull_up(times=3)\nstep_up(times=3)", P4["crossfit triplet"]), "thruster(times=3)\npull_up(times=3)\nbox_jump(times=3)");
  expect("no hockey stop nobody asked for", fill("faceoff + stick_ready(hold=0.5)\nskating_stride(pace=run, times=2)\nhockey_stop", P4["hockey faceoff"]), "faceoff + stick_ready(hold=0.5)\nskating_stride(pace=run, times=2)");
  expect("jump to meet the ball and head it: one jump with the header", fill("backpedal + ready_arms\nbroad_jump\nhead_strike(delay=0.0)\njockey_stance(hold=1)", P5["soccer defensive header"]), "backpedal + ready_arms\njump + head_strike(delay=0.15)\njockey_stance(hold=1)");
  expect("one stand after getting up", fill("sprawl\none_knee_hands_ready\nstand", P5["wrestling sprawl spin"]), "sprawl\nkneel(hold=0.3) + turn(deg=90)\nstand");
  expect("a chip with a putting-style stroke is a chip", fill("stance(width=narrow, depth=0.1)\nputt(hold=1)", P4["golf chip"]), "stance(width=narrow, depth=0.1)\nchip_swing(hold=1)");
  expect("take the ball on your chest: a chest trap, and no run in a drill that does not move", fill("ready_arms\nrun\nside_volley_kick", P6["soccer chest trap volley"]), "ready_arms\nchest_trap\nside_volley_kick");
  expect("take the snap: a catch", fill("crouch_hands_low(hold=0.8)\nrun(pace=run)\nstride_step + overhand_throw(delay=0.15)", P6["football qb rollout"]).split("\n").some((l) => /\bcatch\b/.test(l)), true);
  expect("cricket pull: batting stance, a step back, one stroke", fill("stance(width=wide, depth=0.3)\nrun + level_two_hand_swing\nstride_step\nstop_and_stick + level_two_hand_swing(hold=0.8)", P6["cricket pull shot"]),
    "side_on_batting_stance(hold=0.5)\nbackpedal(times=1)\nstop_and_stick + level_two_hand_swing(hold=0.8)");
  expect("two jabs, a right cross: one cross (the title's double is the jab's)", fill("guard\njab(times=2)\ncross(times=2)\nslip(direction=left)\nhook", P6["boxing double jab cross hook"]), "guard\njab(times=2)\ncross\nslip(direction=left)\nhook");
  expect("crunches are crunches; stand up is not a roll-up", fill("push_up(times=3)\nbicycle_crunch(times=3)\nstand + roll_up\njumping_jack(times=3)", P6["gym superset"]), "push_up(times=3)\ncrunch(times=3)\nstand\njumping_jack(times=3)");
  expect("a pilates criss cross stays", E.cleanScript("bicycle_crunch", "pilates criss cross"), "bicycle_crunch");
  expect("twist your body is a torso twist; standing up is not a reverse lunge", fill("lunge + ready_arms\nturn(deg=45) + lunge\nreverse_lunge\narms_overhead(hold=1)", P6["free: lunge twist reach"]),
    "lunge + ready_arms\ntorso_twist + lunge\nstand\narms_overhead(hold=1)");
  expect("go up strong with two hands at the basket is a shot, not an outlet throw", fill("post_up(hold=0.8)\ndrop_step\nrun(pace=run, times=1) + hand_dribble(times=1)\njump + two_hand_overhead_throw(delay=0.05)", P6["bb drop step power"]).split("\n").pop(), "jump + one_hand_set_shot(delay=0.05)");
  expect("poke the ball away is a lunge", fill("jockey_stance(hold=0.8)\nbackpedal(times=2) + ready_arms", P6["soccer jockey tackle"]).split("\n").pop(), "lunge");
  expect("one form tackle (a two-point stance is not a count)", fill("two_point_stance(hold=1)\nshuffle(times=1) + stance(bounce=on)\nform_tackle\nform_tackle(hold=0.8)", P6["football lb shed"]), "two_point_stance(hold=1)\nshuffle(times=1) + stance(bounce=on)\nform_tackle");
  expect("bunt, then run", fill("hitting_stance(hold=0.5)\npivot_turn(deg=45)\nstance(width=wide, depth=0.4)\nbunt + run(pace=sprint)", P6["baseball bunt"]).split("\n").slice(-2).join("\n"), "bunt\nrun(pace=sprint)");
  expect("no T-pose with a hockey stick", fill("stance(width=wide, depth=0.5) + skating_stride(times=2) + stickhandling(times=2)\nstance(width=wide, depth=0.5) + wrist_shot\nhockey_stop + arms_out(delay=0.0)", P6["hockey wrist shot"]).split("\n").pop(), "hockey_stop");
  expect("an umpire's wide signal keeps its arms out", E.cleanScript("stand + arms_out(hold=1)", "cricket umpire wide signal"), "stand + arms_out(hold=1)");
  expect("go to ground and get up: no throw, no jackal", fill("run(pace=run) + ball_carry(delay=0.4)\nside_dive\ntwo_hand_overhead_throw(delay=0.35, times=0)\njackal_position(hold=1)\nget_up_from_floor", P6["rugby ruck present"]),
    "run(pace=run) + ball_carry(delay=0.4)\nside_dive\nget_up_from_floor");
  expect("the clean: pulled from the floor and caught in the rack, no ball catch", fill("stance(depth=0.3) + catch\ndeadlift + front_rack(hold=0.6)\nsplit_jerk", P6["gym clean and jerk"]), "stance(depth=0.3)\npower_clean + front_rack(hold=0.6)\nsplit_jerk");
  expect("hop on the left foot, then turn right: no hop on the right", fill("single_leg_hop(times=3, side=left)\nsingle_leg_hop(times=3)\nturn(deg=90)\nrun(pace=sprint)", P6["free: hop turn sprint"]), "single_leg_hop(times=3, side=left)\nturn(deg=90)\nrun(pace=sprint)");
  expect("get back up and set again: no kneel under the set position", fill("goalkeeper_set(hold=1)\nside_dive(side=left) + hands_up_ready\none_knee_hands_ready\nkneel + goalkeeper_set", P5["soccer keeper dive"]),
    "goalkeeper_set(hold=1)\nside_dive(side=left) + hands_up_ready\none_knee_hands_ready\ngoalkeeper_set");
  expect("a salsa right turn is a full turn", fill("salsa_basic(times=1)\nsalsa_basic(side=left, times=1)\nturn(deg=90)\narms_out(hold=1)", P5["dance salsa turn"]).split("\n")[2], "turn(deg=360)");
  expect("a carving turn left, then right, is one carving cycle", fill("carving_turns(times=1)\ncarving_turns(times=1)\ncarving_turns(times=1)", P4["ski carve"]), "carving_turns(times=1)");
  {
    const P7 = L("hard_prompts7.json");
    expect("named: header after an adjective, soccer cross and dribble, overarm, pitch and field, slap hit, slapshot, skip, crawl, backstroke, warrior two, slip and parry, -es plurals, ballet",
      ["soccer give and go header", "soccer keeper catch throw", "baseball pitcher fielding", "softball slap hit", "hockey slapshot", "free: skip jump spin", "free: crawl push stand",
        "swim backstroke turn", "yoga warrior flow", "boxing defense counter", "gym upper body", "dance ballet sequence"].map((k) => E.namedMotions(P7[k]).join(",")).join(" | "),
      "head_strike,instep_kick,foot_dribble,run | walk,goalkeeper_throw | set_position,overhand_throw,low_scoop | crossover_step,level_two_hand_swing,run | two_hand_ground_strike | a_skip | push_up,arms_overhead,bear_crawl"
      + " | streamline,flip_turn,back_crawl | mountain_pose,warrior_one,triangle_pose,warrior_pose | uppercut,parry,roll_under,slip,body_hook | overhead_press,bench_press,biceps_curl | pirouette,plie,releve");
    expect("the attacker's dribble is not named; bicycle crunches and side planks name only themselves", [E.namedMotions(P6["soccer jockey tackle"]), E.namedMotions("do ten bicycle crunches, then a side plank")].join(" | "),
      "backpedal,jockey_stance,lunge | side_plank,bicycle_crunch");
    expect("sit up (the verb) is not a sit-up; a Cobra Strike drill is not the yoga cobra", [E.namedMotions(P7["gym upper body"]).includes("sit_up"), E.cleanScript("cobra\nrun", "Soccer drill: Cobra Strike. Jog in and strike the ball.")].join(" | "), "false | run");
    expect("the keeper's overarm throw is one-handed", fill("goalkeeper_set(hold=0.5)\nstance(depth=0.2) + catch\nwalk(times=2) + ball_hold_hip\ntwo_hand_overhead_throw", P7["soccer keeper catch throw"]).split("\n").pop(), "goalkeeper_throw");
    expect("a skip is not a skater hop; the count is the skip's, not the jump's", fill("skater_hop x3\njump(height=high, times=3)\nturn(deg=360) + wave", P7["free: skip jump spin"]), "a_skip x3\njump(height=high)\nturn(deg=360) + wave");
    expect("shuffle, touch, shuffle back, touch again", fill("stance(depth=0.5, bounce=on) + ready_arms\nshuffle(times=3, side=left)\nshuffle(times=3) + touch_low", P7["free: side shuffle touch"]),
      "stance(depth=0.5, bounce=on) + ready_arms\nshuffle(times=3, side=left)\ntouch_low\nshuffle(times=3)\ntouch_low");
    expect("one slapshot: the wind-up and follow-through are not more strikes; a vertical swing on ice is the ground strike",
      fill("skating_stride + stick_ready\nstance(width=wide, depth=0.3)\nskating_stride + two_hand_ground_strike\nvertical_two_hand_swing", P7["hockey slapshot"]),
      "skating_stride + stick_ready\nstance(width=wide, depth=0.3)\nskating_stride + two_hand_ground_strike");
    expect("one spin pass (the return pass is caught); the loop around is a run", fill("run(pace=run, times=2) + ball_carry\nstance(depth=0.3) + two_hand_side_pass\nstance(depth=0.3) + two_hand_side_pass(side=left)\nshuffle\ncatch", P7["rugby pass and loop"]),
      "run(pace=run, times=2) + ball_carry\nstance(depth=0.3) + two_hand_side_pass\nrun\ncatch");
    expect("pitch, field the comebacker, turn and throw to first", fill("set_position(hold=1)\nlow_scoop + turn(deg=45)\npivot_turn(deg=90)\noverhand_throw(delay=0.25)", P7["baseball pitcher fielding"]),
      "set_position(hold=1)\nstride_step + overhand_throw(delay=0.25)\nlow_scoop + turn(deg=45)\npivot_turn(deg=90)\noverhand_throw(delay=0.25)");
    expect("a fighter's switch is not a crossover step", fill("fighting_stance + guard\njab\ncrossover_step + guard\nroundhouse_kick(side=left) + guard\nfighting_stance + guard(hold=0.8)", P7["kickboxing switch kick"]),
      "fighting_stance + guard\njab\nguard\nroundhouse_kick(side=left) + guard\nfighting_stance + guard(hold=0.8)");
    expect("a slap hit is the swing, after the crossover step", fill("crossover_step + ready_arms\narms_hang\nrun(pace=sprint, times=3)", P7["softball slap hit"]), "crossover_step + ready_arms\nlevel_two_hand_swing\narms_hang\nrun(pace=sprint, times=3)");
    expect("jump and smash: the strike in the air, before the run to the net", fill("overhead_ready(hold=0.2) + jump(delay=0.1)\nrun(pace=sprint, times=2)\nsplit_step\nlunge + drop_shot(delay=0.3)", P7["badminton smash net"]).split("\n")[0], "jump(height=high) + overhead_arm_strike(delay=0.1)");
    expect("take the snap first; throw on the run", fill("crouch_hands_low(hold=0.6)\nstance(bounce=off, depth=0.3)\nrun\nstride_step + overhand_throw(delay=0.2)\nrun(times=2) + catch", P6["football qb rollout"]),
      "crouch_hands_low(hold=0.6) + catch\nstance(bounce=off, depth=0.3)\nrun\nrun(times=2)\nstride_step + overhand_throw(delay=0.2)");
    expect("catch the entry pass first: the finish in the air is the shot, and the dribble stays", fill("post_up + hands_target(hold=0.6)\ndrop_step\nrun(pace=run, times=1)\njump + catch", P6["bb drop step power"]),
      "post_up(hold=0.5)\npost_up + catch\ndrop_step\nhand_dribble\nrun(pace=run, times=1)\njump + one_hand_set_shot(delay=0.05)");
  }
  {
    const P8 = L("hard_prompts8.json"), P7 = L("hard_prompts7.json");
    expect("named: take the charge, intercept, catcher's stance, both knees, knee strike, kettlebell press and squat, lateral bound, forearm pass",
      ["bb defensive slide charge", "football db backpedal pick", "baseball catcher block", "muay thai teep knee", "gym kb complex", "free: lateral bound stick", "volleyball serve receive"].map((k) => E.namedMotions(P8[k]).join(",")).join(" | "),
      "get_up_from_floor,shuffle,take_a_charge | backpedal,two_hand_catch_high | catcher_crouch,kneel | fighting_stance,front_kick,knee_strike | kettlebell_clean,overhead_press,goblet_squat | lateral_bound | shuffle,turn,forearm_platform,run");
    expect("the charge goes after the slide; the interception after the jump", [fill("wide_defensive_stance(bounce=on, hold=0.6)\nshuffle(times=2)\nstop_and_stick\nget_up_from_floor(delay=0.2)", P8["bb defensive slide charge"]),
      fill("two_point_stance(hold=1)\nbackpedal(times=3)\npivot_turn(deg=180)\nrun(pace=sprint, times=2)\njump(height=high)", P8["football db backpedal pick"]).split("\n").pop()].join(" | "),
      "wide_defensive_stance(bounce=on, hold=0.6)\nshuffle(times=2)\nstop_and_stick\ntake_a_charge\nget_up_from_floor(delay=0.2) | jump(height=high) + two_hand_catch_high(delay=0.15)");
    expect("a catcher's block is on the knees, not arms up; one throw", fill("kneel + arms_up_block\noverhand_throw(delay=0.15)\nstand\nstride_step + overhand_throw", P8["baseball catcher block"]),
      "catcher_crouch\nkneel\nstand\nstride_step + overhand_throw");
    expect("no ball thrown in Muay Thai; the knee strike after the clinch", fill("fighting_stance(bounce=on) + guard\nfront_kick\nclinch_hold\noverhand_throw(delay=0.0)\nstop_and_stick(hold=0.8)", P8["muay thai teep knee"]),
      "fighting_stance(bounce=on) + guard\nfront_kick\nclinch_hold\nknee_strike\nstop_and_stick(hold=0.8)");
    expect("a javelin is not held in a front rack", fill("run(pace=run, times=2) + front_rack\ncrossover_step + front_rack x2\nstop_and_stick\nlong_arm_throw(hold=0.6)", P8["track javelin"]),
      "run(pace=run, times=2)\ncrossover_step x2\nstop_and_stick\nlong_arm_throw(hold=0.6)");
    expect("a kettlebell press is not a basketball shot; setting the bell down is not a swing; no clean past the two said",
      [fill("kettlebell_clean(times=2)\none_hand_set_shot(times=2)\ngoblet_squat(times=2)\nstand + arms_hang(hold=0.5)", P8["gym kb complex"]),
        fill("kettlebell_clean(times=2) + front_rack\nkettlebell_clean\ngoblet_squat(times=2) + front_rack\nkettlebell_clean + stand", P8["gym kb complex"]),
        fill("goblet_squat + front_rack x2\nkettlebell_swing(times=1, speed=0.8) + arms_hang", P8["gym kb complex"]).split("\n").pop()].join(" | "),
      "kettlebell_clean(times=2)\noverhead_press(times=2)\ngoblet_squat(times=2)\nstand + arms_hang(hold=0.5) | kettlebell_clean(times=2) + front_rack\noverhead_press\ngoblet_squat(times=2) + front_rack\nstand | hinge(times=1, speed=0.8) + arms_hang");
    expect("bound sideways and stick it: lateral bounds, right then left", fill("single_leg_hop(times=1)\nsingle_leg_hop(side=left, times=1)\nsingle_leg_hop(times=1)", P8["free: lateral bound stick"]),
      "lateral_bound(times=1)\nlateral_bound(times=1, side=left)");
    expect("the relay giver reaches forward; the shot put glide has its own put; jab step, reset, jab step",
      [fill("run + relay_hand_back\nrun(pace=sprint, times=1) + relay_hand_back(hold=0.5)\nrun + two_hand_overhead_throw(delay=0.0)\nstop_and_stick(hold=1)", P7["track relay exchange"]),
        fill("shot_put_glide\npivot_turn(deg=180)\noverhand_throw", P7["track shot put"]),
        fill("stance(depth=0.5) + ball_hold_hip(hold=0.8)\njab_step + ball_hold_hip\nrun + ball_hold_hip\njab_step + ball_hold_hip\nrun + hand_dribble(times=2, side=left)\nrunning_lay_up", P7["bb jab series"])].join(" | "),
      "run + point\nrun(pace=sprint, times=1) + point(hold=0.5)\nrun + point(delay=0.0)\nstop_and_stick(hold=1) | shot_put_glide | stance(depth=0.5) + ball_hold_hip(hold=0.8)\njab_step + ball_hold_hip\nstance(depth=0.5) + ball_hold_hip\njab_step + ball_hold_hip\nrun + hand_dribble(times=2, side=left)\nrunning_lay_up");
    expect("three bench presses; no reverse warrior unless asked; stand up from push-ups; back off the net is a backpedal",
      [fill("lie_on_bench + bench_press(times=2)\nsit_on_bench + biceps_curl(times=3)\nstand + overhead_press(times=2)", P7["gym upper body"]),
        fill("mountain_pose(hold=1.5)\nwarrior_one(hold=1.5)\nwarrior_pose(hold=0.8) + reverse_warrior(hold=1.2)\ntriangle_pose(hold=1.5)", P7["yoga warrior flow"]).split("\n")[2],
        fill("table_top(hold=0.6)\ntable_top(delay=0)\nbear_crawl\npush_up(times=2)\nget_up_from_floor\narms_overhead(hold=1)", P7["free: crawl push stand"]),
        fill("run(pace=run) + hands_target\noverhead_two_hand_set\nshuffle(side=left)", P7["volleyball setter dump"]).split("\n").pop()].join(" | "),
      "lie_on_bench + bench_press(times=3)\nsit_on_bench + biceps_curl(times=3)\nstand + overhead_press(times=3) | warrior_pose(hold=0.8) | table_top(hold=0.6)\nbear_crawl\npush_up(times=2)\nstand\narms_overhead(hold=1) | backpedal(side=left)");
  }
  {
    const P9 = L("hard_prompts9.json"), P8 = L("hard_prompts8.json");
    expect("two yoga poses on a line are a transition; a basketball spin is the spin move; a sole roll is the drag-back; a one-timer is the slap",
      [fill("mountain_pose(hold=1.5)\nmountain_pose + tree_pose(hold=1.5)\ntree_pose + warrior_three(hold=1.5)\nwarrior_three + mountain_pose(hold=1.5)", P8["yoga balance flow"]),
        fill("stance(depth=0.4) + hand_dribble(times=3)\nrun(pace=run, times=1) + hand_dribble\npivot_turn(deg=180) + hand_dribble(delay=0.0)\nrun(pace=run, times=1)\nrunning_lay_up", P9["bb spin move finish"]),
        fill("foot_trap + box_out(hold=0.8)\nstand + box_out(hold=0.2)\nroll_under\nrun(pace=run)", P9["soccer shield turn"]),
        fill("skating_stride(times=3)\nstance(width=wide, depth=0.5) + stick_ready(hold=0.5)\ntorso_twist(times=1)\nstickhandling(times=1)\nskating_stride + wrist_shot", P9["hockey one timer"])].join(" | "),
      "mountain_pose(hold=1.5)\ntree_pose(hold=1.5)\nwarrior_three(hold=1.5)\nmountain_pose(hold=1.5) | stance(depth=0.4) + hand_dribble(times=3)\nrun(pace=run, times=1) + hand_dribble\nspin_move\nrun(pace=run, times=1)\nrunning_lay_up | foot_trap + box_out(hold=0.8)\nstand + box_out(hold=0.2)\ndrag_back_turn\nrun(pace=run) | skating_stride(times=3)\nstance(width=wide, depth=0.5) + stick_ready(hold=0.5)\ntorso_twist(times=1)\nskating_stride + two_hand_ground_strike");
    expect("a leg spinner is the spin delivery; sitting on the floor; hanging from a bar; a scramble is a run; a cutoff relay turns left",
      [fill("run(times=3)\ndelivery_stride(hold=0.5)\nstraight_arm_bowl(hold=0.6)\nspin_bowl(hold=0.8)", P9["cricket spin bowling"]),
        fill("lie_on_back + sit_up\nsit_on_bench + wave\nget_up_from_floor\nwalk(times=3)", P9["free: sit stand wave"]),
        fill("run(pace=sprint)\njump(height=normal)\nhinge(delay=0)\nreleve(delay=0)\nstop_and_stick", P9["gymnastics bars"]),
        fill("backpedal(times=3) + ball_carry\nstance\nshuffle(side=left, speed=1.5) + ball_carry\nstride_step + overhand_throw(delay=0.15)", P9["football qb scramble"]),
        fill("catch + fielder_ready\ncutting_step\nstride_step\nstride_step + overhand_throw(delay=0.15)", P9["baseball relay throw"])].join(" | "),
      "walk(times=3)\ndelivery_stride(hold=0.5)\nspin_bowl(hold=0.8) | seated\nseated + wave\nget_up_from_floor\nwalk(times=3) | jump(height=normal)\ndead_hang\nhanging_knee_raise(times=3)\nstop_and_stick | backpedal(times=3) + ball_carry\nstance\nrun(side=left, speed=1.5) + ball_carry\nstride_step + overhand_throw(delay=0.15) | catch + fielder_ready\nturn(deg=-90)\nstride_step\nstride_step + overhand_throw(delay=0.15)");
    expect("one jump for a serve, no forehand; a badminton backhand clear; fire out on the snap; field hockey dribble; get back up; touch your toes",
      [fill("trophy_position\nsquat(depth=0.6)\njump(height=normal) + forehand_swing\njump(height=low) + overhead_arm_strike\nrun(pace=run)", P9["tennis kick serve"]),
        fill("unit_turn_left(hold=0.3)\nsplit_step\nstance(width=wide, depth=0.3) + overhead_arm_strike\nstance(width=normal, depth=0.2) + ready_arms(hold=0.5)", P9["badminton backhand clear"]),
        fill("three_point_stance(hold=1.2)\npush_block(delay=0.15, hold=0.3)\nrun(pace=run, times=3)", P9["football lineman"]),
        fill("stance(width=wide, depth=0.5) + stick_ready\nstance(width=wide, depth=0.5) + push_pass", P9["field hockey push pass"]),
        fill("wide_defensive_stance(bounce=on, hold=0.6)\nshuffle(times=2) + wide_defensive_stance(bounce=on)\nstop_and_stick\ntake_a_charge", P8["bb defensive slide charge"]),
        fill("squat(depth=1.0, hold=1)\nstand(hold=0.5)\nstance(depth=0.1) + arm_circles(times=3)\nhinge(hold=1)", P8["gym mobility"])].join(" | "),
      "trophy_position\nsquat(depth=0.6)\njump(height=low) + overhead_arm_strike\nrun(pace=run) | unit_turn_left(hold=0.3)\nsplit_step\nstance(width=wide, depth=0.3) + one_hand_backhand\nstance(width=normal, depth=0.2) + ready_arms(hold=0.5) | three_point_stance(hold=1.2)\ncharge_from_crouch\npush_block(delay=0.15, hold=0.3)\nrun(pace=run, times=3) | stance(width=wide, depth=0.5) + stick_ready\nstickhandling\nstance(width=wide, depth=0.5) + push_pass | wide_defensive_stance(bounce=on, hold=0.6)\nshuffle(times=2) + wide_defensive_stance(bounce=on)\nstop_and_stick\ntake_a_charge\nget_up_from_floor | squat(depth=1.0, hold=1)\nstand(hold=0.5)\nstance(depth=0.1) + arm_circles(times=3)\nstanding_forward_fold(hold=1)");
  }
  {
    const P10 = L("hard_prompts10.json"), P9 = L("hard_prompts9.json");
    expect("a contested shot is the defender's arms on the jump; field the bunt and throw underhand; a forehand pass is not a saucer; a lineout catch",
      [fill("run(times=2)\nstop_and_stick + arms_up_block\njump + one_hand_set_shot(delay=0.0)", P10["bb closeout contest"]),
        fill("run(times=2)\nstop_and_stick + arms_up_block(hold=1)\njump", P10["bb closeout contest"]),
        fill("stride_step + overhand_throw(delay=0.25)\nshuffle(side=left, times=1) + stance(width=wide, depth=0.4)\nlow_scoop\nstride_step + overhand_throw(delay=0.2)", P10["baseball pitch field"]),
        fill("backward_skating(times=2)\nturn(deg=180)\nskating_stride(times=3)\nstick_ready\nsaucer_pass", P10["hockey breakout"]),
        fill("jump(height=high) + arms_up_block(delay=0.2)\nstance(depth=0.3) + catch\ntwo_hand_side_pass", P10["rugby lineout lift"])].join(" | "),
      "run(times=2)\nstop_and_stick\njump + arms_up_block(delay=0.0) | run(times=2)\nstop_and_stick\njump + arms_up_block | stride_step + overhand_throw(delay=0.25)\nshuffle(side=left, times=1) + stance(width=wide, depth=0.4)\nlow_scoop\nunderhand_toss | backward_skating(times=2)\nturn(deg=180)\nskating_stride(times=3)\nstick_ready\npush_pass | jump(height=high) + two_hand_catch_high(delay=0.2)\nstance(depth=0.3)\ntwo_hand_side_pass");
    expect("a keeper catches at the chest and walks two steps; come off the screen and backpedal; push back to the center; take a bow",
      [fill("chest_trap + stance(depth=0.3)\nwalk(times=2)\nstance(depth=0.3) + catch\nunderhand_roll(side=left)", P10["soccer keeper distribution"]),
        fill("stance(depth=0.2) + catch\nrun(pace=run, times=2)\nunderhand_roll", P10["soccer keeper distribution"]),
        fill("stance(depth=0.4) + hand_dribble(times=3)\nset_screen(hold=1) + run(times=1) + hand_dribble(times=2)\nstance(depth=0.3) + bounce_pass\nrun(pace=sprint, times=2)", P10["bb pick and roll"]),
        fill("split_step + ready_arms\nlunge + punch_volley(delay=0.15)\nstop_and_stick", P10["badminton net kill"]),
        fill("a_skip(times=3)\nstop_and_stick(hold=0.5)\nclap(times=2) + arms_overhead(hold=0.6)", P10["free: skip and clap"])].join(" | "),
      "catch + stance(depth=0.3)\nwalk(times=2)\nstance(depth=0.3)\nunderhand_roll(side=left) | stance(depth=0.2) + catch\nwalk(times=2)\nunderhand_roll | stance(depth=0.4) + hand_dribble(times=3)\nrun(times=1) + hand_dribble(times=2)\nstance(depth=0.3) + bounce_pass\nbackpedal(times=2) | split_step + ready_arms\nlunge + punch_volley(delay=0.15)\nstop_and_stick\nbackpedal | a_skip(times=3)\nstop_and_stick(hold=0.5)\nclap(times=2) + arms_overhead(hold=0.6)\nhinge");
    expect("a split count joins the first line and the shrug is counted; a dance spin is a full turn; set in the blocks; a badminton backhand is one-handed; a left uppercut",
      [fill("deadlift(times=2)\nbent_over_row(times=3)\ndeadlift", P9["gym deadlift row"]),
        fill("moonwalk(times=3) + arms_hang\nspin_move\none_arm_up + toe_touch_jump(height=low)", P9["dance moonwalk spin"]),
        fill("blocks_on_your_marks(hold=0.5)\nsprint_start\nrun(pace=sprint)", P9["track block start"]),
        fill("unit_turn_left(hold=0.2)\nsplit_step\nrun(side=left) + overhead_ready(hold=0.2)\nstance(width=wide, depth=0.3) + two_hand_backhand(delay=0.05)\nshuffle(side=left)", P9["badminton backhand clear"]),
        fill("fighting_stance(bounce=on) + guard\njab(delay=0.0) + fighting_stance(bounce=on) x1\nshuffle(side=left, times=1) + guard\ncross + fighting_stance(bounce=on)\nuppercut + fighting_stance(bounce=on)", P9["boxing feint"])].join(" | "),
      "deadlift(times=3)\nbent_over_row(times=3)\nshrugs(times=2) | moonwalk(times=3) + arms_hang\nturn(deg=360)\none_arm_up | blocks_on_your_marks(hold=0.5)\nblocks_set\nsprint_start\nrun(pace=sprint) | unit_turn_left(hold=0.2)\nsplit_step\nrun(side=left) + overhead_ready(hold=0.2)\nstance(width=wide, depth=0.3) + one_hand_backhand(delay=0.05)\nshuffle(side=left) | fighting_stance(bounce=on) + guard\njab(delay=0.0) + fighting_stance(bounce=on) x1\nshuffle(side=left, times=1) + guard\ncross + fighting_stance(bounce=on)\nuppercut(side=left) + fighting_stance(bounce=on)");
    expect("one windmill pitch; jump, then turn; no behind-the-back dribble unless asked; no trap before a half volley; no own pass on a one-timer",
      [fill("stance(depth=0.15, width=normal) + ready_arms\nstride_step + windmill_throw\nwindmill_throw", P9["softball pitch"]),
        fill("single_leg_hop(times=2) x1\nstop_and_stick(hold=0.5)\nsingle_leg_hop(times=2, side=left)\nturn(deg=180)", P9["free: hop scotch"]),
        fill("run(pace=run, times=2) + hand_dribble\nrun(pace=run, times=2) + hand_dribble\ncutting_step + behind_back_dribble(delay=0.0)\nspin_move\nrunning_lay_up", P9["bb spin move finish"]),
        fill("stand + ready_arms\nfoot_trap\nready_arms\ninstep_kick(power=full)", P9["soccer volley"]),
        fill("skating_stride(times=3) + stick_ready\nstance(width=wide, depth=0.5) + stick_ready(hold=0.5)\nstance(width=wide, depth=0.5) + saucer_pass(delay=0.5)\nstance(width=wide, depth=0.5) + two_hand_ground_strike", P9["hockey one timer"])].join(" | "),
      "stance(depth=0.15, width=normal) + ready_arms\nstride_step + windmill_throw | single_leg_hop(times=2) x1\nstop_and_stick(hold=0.5)\nsingle_leg_hop(times=2, side=left)\njump\nturn(deg=180) | run(pace=run, times=2) + hand_dribble\nrun(pace=run, times=2) + hand_dribble\ncutting_step + hand_dribble(delay=0.0)\nspin_move\nrunning_lay_up | stand + ready_arms\nready_arms\ninstep_kick(power=full) | skating_stride(times=3) + stick_ready\nstance(width=wide, depth=0.5) + stick_ready(hold=0.5)\nstance(width=wide, depth=0.5)\nstance(width=wide, depth=0.5) + two_hand_ground_strike");
  }
  {
    const P11 = L("hard_prompts11.json"), P10 = L("hard_prompts10.json");
    expect("set again after the dive; a QB rollout is a run; release into the flat after the block; a golf waggle is no trunk twist",
      [fill("goalkeeper_set(hold=0.5)\nshuffle(side=left)\nside_dive(side=left)\nget_up_from_floor\nstance(width=wide, depth=0.6) + arms_hang(hold=1)", P11["soccer keeper dive save"]),
        fill("crouch_hands_low(hold=0.6)\ncatch\nstance\nshuffle(times=2)\nstop_and_stick + stance(hold=0.3)\noverhand_throw(delay=0.15)", P11["football qb rollout"]),
        fill("three_point_stance(hold=1.0)\npush_block + three_point_stance(delay=0.0, hold=0.3)\ntwo_point_stance(hold=0.5) + turn(deg=45)\nstance(depth=0.3) + catch(hold=0.7)", P11["football te block release"]),
        fill("stance(width=wide, depth=0.2) + low_two_hand_swing\nstance(width=wide, depth=0.2) + low_two_hand_swing(end=0.01, hold=0.5)\nstance(width=wide, depth=0.2) + torso_twist(times=1)\nstance(width=wide, depth=0.2) + low_two_hand_swing\nswing_finish(hold=1)", P11["golf full routine"])].join(" | "),
      "goalkeeper_set(hold=0.5)\nshuffle(side=left)\nside_dive(side=left)\nget_up_from_floor\ngoalkeeper_set(hold=0.5) | crouch_hands_low(hold=0.6)\ncatch\nstance\nrun(times=2)\nstop_and_stick + stance(hold=0.3)\noverhand_throw(delay=0.15) | three_point_stance(hold=1.0)\npush_block + three_point_stance(delay=0.0, hold=0.3)\nrun(pace=sprint)\ntwo_point_stance(hold=0.5) + turn(deg=45)\nstance(depth=0.3) + catch(hold=0.7) | stance(width=wide, depth=0.2) + low_two_hand_swing\nstance(width=wide, depth=0.2) + low_two_hand_swing(end=0.01, hold=0.5)\nstance(width=wide, depth=0.2)\nstance(width=wide, depth=0.2) + low_two_hand_swing\nswing_finish(hold=1)");
    expect("from your wrestling stance, sprawl and circle behind on the knees; one roll to the front on a backstroke turn; squat jumps jump; fold forward",
      [fill("sprawl\nhip_throw\nclosed_guard", P11["wrestling sprawl"]),
        fill("sprawl + hands_on_knees\npush_up(delay=0.15)\npivot_turn", P11["wrestling sprawl"]),
        fill("back_crawl(times=2)\nfront_crawl\nflip_turn\nstreamline + back_dolphin_kick(times=1, speed=1)", P11["swim backstroke turn"]),
        fill("push_up(times=2)\njump_load\nstand + squat(depth=0.6) x2\njumping_jack(times=2)", P11["gym full body"]),
        fill("mountain_pose(hold=0.8)\nstand + arms_overhead(hold=0.8)\nhamstring_stretch(hold=0.8)\nplank(hold=0.6)\nlie_face_down(hold=0.2)\ncobra(hold=0.7)\ndownward_dog(hold=1)", P11["yoga sun salutation"])].join(" | "),
      "grappling_stance(hold=0.5)\nsprawl\nkneel(hold=0.3) + turn(deg=90) | grappling_stance(hold=0.5)\nsprawl + hands_on_knees\nkneel(hold=0.3) + turn(deg=90) | back_crawl(times=2)\nfront_crawl(times=1)\nflip_turn\nstreamline + back_dolphin_kick(times=1, speed=1) | push_up(times=2)\njump_load\nsquat(end=0.5)\njump(height=high, times=2)\njumping_jack(times=2) | mountain_pose(hold=0.8)\nstand + arms_overhead(hold=0.8)\nstanding_forward_fold(hold=0.8)\nplank(hold=0.6)\nlie_face_down(hold=0.2)\ncobra(hold=0.7)\ndownward_dog(hold=1)");
    expect("two names run together are split; the long jump lands by itself; the bow comes after the clap",
      [fill("backward_skating(times=2)\nturn(deg=180) + skating_stride(times=2)\nstick_ready\nstanceR_saucer_pass + stance(width=wide, depth=0.5)", P10["hockey breakout"]),
        fill("run(pace=sprint, times=2)\nlong_jump\nbroad_jump\nstop_and_stick(hold=0.8)", P10["track long jump"]),
        fill("a_skip(times=3)\nhinge\nclap(times=2) + arms_overhead", P10["free: skip and clap"])].join(" | "),
      "backward_skating(times=2)\nturn(deg=180) + skating_stride(times=2)\nstick_ready\nstance + push_pass | run(pace=sprint, times=2)\nlong_jump\nstop_and_stick(hold=0.8) | a_skip(times=3)\nclap(times=2) + arms_overhead\nhinge");
  }
  {
    const P12 = L("hard_prompts12.json"), P11 = L("hard_prompts11.json");
    expect("a hook shot after the entry pass; a press-coverage jam; get back to your feet; no freestyle in an open turn; box jumps jump",
      [fill("post_up(hold=0.8)\npost_up + one_hand_set_shot(delay=0.0, hold=0.2)\ndrop_step + ball_hold_hip\nstance(depth=0.3) + hook_shot", P12["bb post hook"]),
        fill("two_point_stance(hold=1) + hands_target\npush_press + stance(delay=0.05, hold=0.2)\nturn(deg=90) + run(pace=run, times=2)\njump(height=high) + two_hand_overhead_throw(delay=0.05)", P12["football press coverage"]),
        fill("run(pace=sprint, times=1) + hands_target\nform_tackle\nturn(deg=60) + run(pace=run, times=1)\nlow_lunge + jackal_position(hold=1)\ntwo_hand_overhead_throw(delay=0.0, hold=0.3)", P12["rugby tackle jackal"]),
        fill("breaststroke(times=2)\nopen_turn\nfront_crawl\nstreamline(hold=1)\nbreaststroke_pullout", P12["swim open turn"]),
        fill("pull_up(times=2)\nstand + squat(end=0.4) x3\nbox_squat(times=3)\nplank(hold=1.5)", P12["gym pull up box jump"])].join(" | "),
      "post_up(hold=0.8)\ncatch\ndrop_step + ball_hold_hip\nstance(depth=0.3) + hook_shot | two_point_stance(hold=1) + hands_target\npush_block + stance(delay=0.05, hold=0.2)\nturn(deg=90) + run(pace=run, times=2)\njump(height=high) | run(pace=sprint, times=1) + hands_target\nform_tackle\nget_up_from_floor\nturn(deg=60) + run(pace=run, times=1)\nlow_lunge + jackal_position(hold=1) | breaststroke(times=2)\nopen_turn\nstreamline(hold=1)\nbreaststroke_pullout | pull_up(times=2)\nbox_jump(times=3)\nplank(hold=1.5)");
    expect("walk two steps before the kneel and jog backward; a Pilates roll back is no spin; the teaser; a push out is a dribble touch; the start set and the end set",
      [fill("half_kneel(hold=1) + wave(delay=0.2, side=left)\nstand\nrun(pace=jog, times=2)\nloop", P12["free: kneel wave"]),
        fill("lie_on_back + arms_hang\nroll_up\nroll_up(delay=0.5) + hollow_hold(hold=0.8)\nroll_up(delay=0.6)\nspin_move(times=1)\npilates_saw(times=2, hold=0.8)", P12["pilates teaser"]),
        fill("foot_dribble(times=2) + stance(depth=0.4)\nstep_over\nfoot_trap\nrun(pace=sprint)", P11["soccer step over"]),
        fill("shuffle(times=1, side=left)\nside_dive(delay=0.05, side=left) + jockey_stance\nget_up_from_floor + stance(width=wide, depth=0.6)\ngoalkeeper_set(hold=0.5)", P11["soccer keeper dive save"]),
        fill("goalkeeper_set(hold=0.5)\nshuffle(times=1, side=left) + goalkeeper_set\nside_dive(direction=left, hold=0.8, side=left)\nget_up_from_floor\ngoalkeeper_set(hold=1)", P11["soccer keeper dive save"])].join(" | "),
      "walk\nhalf_kneel(hold=1) + wave(delay=0.2, side=left)\nstand\nbackpedal(times=2)\nloop | lie_on_back + arms_hang\nroll_up\npilates_teaser(hold=0.8)\nroll_up(delay=0.6)\npilates_saw(times=2, hold=0.8) | foot_dribble(times=2) + stance(depth=0.4)\nstep_over\nfoot_dribble\nrun(pace=sprint) | goalkeeper_set(hold=0.5)\nshuffle(times=1, side=left)\nside_dive(delay=0.05, side=left) + jockey_stance\nget_up_from_floor + stance(width=wide, depth=0.6)\ngoalkeeper_set(hold=0.5) | goalkeeper_set(hold=0.5)\nshuffle(times=1, side=left) + goalkeeper_set\nside_dive(hold=0.8, side=left)\nget_up_from_floor\ngoalkeeper_set(hold=1)");
    expect("a rollout runs after the snap; a chip is a hand punch; a wrap-up tackle; turn around and walk back; up dog",
      [fill("crouch_hands_low\ncatch(delay=0.0)\ncutting_step\nstance + stride_step + overhand_throw(delay=0.2)", P11["football qb rollout"]),
        fill("three_point_stance(hold=1.2)\npass_block_set(hold=0.4)\nrun(pace=run, times=2)\nstance(depth=0.3) + catch(hold=0.8)", P11["football te block release"]),
        fill("two_point_stance(hold=1) + ready_arms\nrun(pace=sprint, times=2)\nswim_move", P11["football lb blitz"]),
        fill("walk(times=3)\nwave(side=left) + stand\nturn(deg=180)\nbackpedal(times=3) + arms_hang\nsit_on_bench", P11["free: wave walk sit"]),
        fill("mountain_pose(hold=1)\narms_overhead(hold=0.8)\nstanding_forward_fold(hold=0.8)\nplank(hold=0.6)\nlie_face_down(hold=0.2)\ndownward_dog(hold=0.5)", P11["yoga sun salutation"])].join(" | "),
      "crouch_hands_low\ncatch(delay=0.0)\nrun(pace=sprint)\ncutting_step\nstance + stride_step + overhand_throw(delay=0.2) | three_point_stance(hold=1.2)\npush_block(hold=0.4)\nrun(pace=run, times=2)\nstance(depth=0.3) + catch(hold=0.8) | two_point_stance(hold=1) + ready_arms\nrun(pace=sprint, times=2)\nswim_move\nform_tackle | walk(times=3)\nwave(side=left) + stand\nturn(deg=180)\nwalk(times=3)\nsit_on_bench | mountain_pose(hold=1)\narms_overhead(hold=0.8)\nstanding_forward_fold(hold=0.8)\nplank(hold=0.6)\nlie_face_down(hold=0.2)\ncobra\ndownward_dog(hold=0.5)");
  }
  {
    const P13 = L("hard_prompts13.json"), P12 = L("hard_prompts12.json");
    expect("the get-up follows the dive; the stiff arm goes on the run; tackle, up, then jackal; drop back after the snap",
      [fill("shuffle(times=2) + hands_up_ready\ncrouch_hands_low + side_dive(delay=0.0)\nstand\nstance(width=normal, depth=0.5)\nstand", P12["volleyball pancake"]),
        fill("stance(depth=0.3) + two_hand_catch_high\nball_carry + stiff_arm(delay=0.6)\nrun(pace=sprint, times=1) + ball_carry\ncutting_step + ball_carry", P12["football kick return"]),
        fill("form_tackle + low_crouch\njackal_position(hold=1)\nget_up_from_floor", P12["rugby tackle jackal"]),
        fill("ball_carry\nbackpedal(times=3) + ball_carry\nstop_and_stick + stance\ncatch\npump_fake\noverhand_throw", P12["football five step drop"])].join(" | "),
      "shuffle(times=2) + hands_up_ready\ncrouch_hands_low + side_dive(delay=0.0)\nget_up_from_floor\nstand\nstance(width=normal, depth=0.5)\nstand | stance(depth=0.3) + two_hand_catch_high\nball_carry\nrun(pace=sprint, times=1) + ball_carry + stiff_arm\ncutting_step + ball_carry | form_tackle + low_crouch\nget_up_from_floor\njackal_position(hold=1) | ball_carry\ncatch\nbackpedal(times=3) + ball_carry\nstop_and_stick + stance\npump_fake\noverhand_throw");
    expect("a chip and follow it in; the erne jump; a left-footed punt; a high jump is no long jump; the same leg; a waltz turn is a full turn",
      [fill("foot_dribble(times=3) + ready_arms\nfoot_trap\nchip_kick\ninstep_kick(power=pass)", P13["soccer chip shot"]),
        fill("shuffle(times=2) + ready_arms\nsplit_step(delay=0.05)\nstance(width=wide, depth=0.4) + punch_volley", P13["pickleball erne"]),
        fill("stance(depth=0.3) + catch\nwalk(times=2) + ball_carry\npunt_kick", P13["rugby kick for touch"]),
        fill("run(pace=sprint, times=2)\nstride_step\nstride_step\nstride_step\njump_load\nlong_jump + back_arch_flight(hold=1)", P13["track high jump"]),
        fill("arms_out + arabesque(hold=1)\nsingle_leg_hop(times=1) x2", P13["free: one leg hops"]),
        fill("waltz_box_step(times=2) + dance_hold\npivot_turn(deg=90)\ndance_hold", P13["dance waltz"])].join(" | "),
      "foot_dribble(times=3) + ready_arms\nfoot_dribble\nchip_kick\nrun(pace=sprint) | shuffle(times=2) + ready_arms\njump\nsplit_step(delay=0.05)\nstance(width=wide, depth=0.4) + punch_volley | stance(depth=0.3) + catch\nwalk(times=2) + ball_carry\npunt_kick(side=left) | run(pace=sprint, times=2)\nstride_step\nstride_step\nstride_step\njump_load\njump + back_arch_flight(hold=1) | arms_out + arabesque(hold=1)\nsingle_leg_hop(times=1, side=left) x2 | waltz_box_step(times=2) + dance_hold\nturn(deg=360)\ndance_hold");
  }
  {
    const P14 = L("hard_prompts14.json"), P13 = L("hard_prompts13.json");
    expect("no kick in a juggle-to-header; a drive block, not a tackle of the nose tackle; a bowler throws nothing; the waltz ends in its hold",
      [fill("juggle_ball(times=3)\ninstep_kick(power=pass)\nhead_strike", P13["soccer juggle header"]),
        fill("four_point_stance(hold=0.5)\nfour_point_stance(hold=0.8) + center_snap\nstand\ncrossover_step\nform_tackle", P13["football snap block"]),
        fill("run(pace=run, times=2)\njump(height=low) + delivery_stride(hold=0.8)\ndelivery_stride + straight_arm_bowl(hold=0.2)\noverhand_throw + delivery_stride\nrun(pace=run, times=1)", P13["cricket fast bowling"]),
        fill("waltz_box_step(times=3) + dance_hold\nwaltz_box_step(times=2) + dance_hold\nwaltz_box_step + dance_hold\nloop", P13["dance waltz"])].join(" | "),
      "juggle_ball(times=3)\nhead_strike | four_point_stance(hold=0.5)\nfour_point_stance(hold=0.8) + center_snap\nstand\ncrossover_step\npush_block | run(pace=run, times=2)\njump(height=low) + delivery_stride(hold=0.8)\ndelivery_stride + straight_arm_bowl(hold=0.2)\ndelivery_stride\nrun(pace=run, times=1) | waltz_box_step(times=3) + dance_hold\nwaltz_box_step(times=2) + dance_hold\nturn(deg=360)\nloop\ndance_hold(hold=0.5)");
    expect("long prompts: a closeout; two touches and a left-footed finish; in your fielding position; take the tackle; counted lunges",
      [fill("wide_defensive_stance(bounce=on, hold=1.5)\nshuffle(times=2)\nwide_defensive_stance(bounce=on) + two_hand_catch_high(hold=0.8)\nbackpedal(times=2)\nshuffle(times=2, side=left)\nloop", P14["bb defense long"]),
        fill("ready_arms\nfoot_trap\ndrag_back_turn\nrun(pace=run, times=2)\ninstep_kick(power=pass)", P14["soccer long combo"]),
        fill("shuffle(times=1) x2\nlow_scoop\nstride_step(delay=0.15)\nstride_step + overhand_throw(delay=0.2)\nrun(pace=run)\nloop", P14["baseball infield full"]),
        fill("stance(depth=0.3) + catch\nrun(pace=run, times=2) + ball_carry\ncutting_step\nform_tackle\nplay_the_ball(hold=1)", P14["rugby full"]),
        fill("push_up(times=3)\nsquat(depth=0.8, times=3)\nstand(times=3)\nsit_up(times=3)\nplank(hold=1.5)", P14["gym circuit long"])].join(" | "),
      "wide_defensive_stance(bounce=on, hold=1.5)\nshuffle(times=2)\nrun(pace=sprint)\nwide_defensive_stance(bounce=on) + two_hand_catch_high(hold=0.8)\nbackpedal(times=2)\nshuffle(times=2, side=left)\nloop | ready_arms\nfoot_trap\ndrag_back_turn\nfoot_dribble\nrun(pace=run, times=2)\ninstep_kick(power=pass, side=left) | fielder_ready(hold=0.5)\nshuffle(times=1) x2\nlow_scoop\nstride_step(delay=0.15)\nstride_step + overhand_throw(delay=0.2)\nrun(pace=run)\nloop | stance(depth=0.3) + catch\nrun(pace=run, times=2) + ball_carry\ncutting_step\nplay_the_ball(hold=1) | push_up(times=3)\nsquat(depth=0.8, times=3)\nlunge(times=3)\nstand(times=3)\nsit_up(times=3)\nplank(hold=1.5)");
    expect("long prompts: hands on hips at the end; from child's pose; walk to the kitchen; a Pilates swan",
      [fill("burpee(times=2)\njump(height=high, times=2)\nmountain_climbers(times=3)\ntuck_jump(times=2)\njumping_jack(times=2)", P14["gym hiit long"]),
        fill("downward_dog(hold=0.5)\ntable_top\ncat_cow(times=2)\ndownward_dog(hold=1)\nlow_lunge\nwarrior_one(hold=1.5)", P14["yoga long"]),
        fill("stance(depth=0.2, width=normal) + ready_arms\nunderhand_serve\nstance(width=wide, depth=0.4) + forehand_swing\nstance(width=wide, depth=0.4) + drop_shot\nshuffle(times=2) + ready_arms\nsplit_step", P14["pickleball long"]),
        fill("lie_on_back\npilates_hundred(times=1, hold=1)\nroll_up\nsingle_leg_stretch(side=right, times=1)\nsingle_leg_stretch(side=left, times=1)\nback_extension(times=1, hold=1)", P14["pilates long"])].join(" | "),
      "burpee(times=2)\njump(height=high, times=2)\nmountain_climbers(times=3)\ntuck_jump(times=2)\njumping_jack(times=2)\nhands_on_hips | childs_pose(hold=0.5)\ndownward_dog(hold=0.5)\ntable_top\ncat_cow(times=2)\ndownward_dog(hold=1)\nlow_lunge\nwarrior_one(hold=1.5) | stance(depth=0.2, width=normal) + ready_arms\nunderhand_serve\nstance(width=wide, depth=0.4) + forehand_swing\nstance(width=wide, depth=0.4) + drop_shot\nwalk(times=2)\nsplit_step | lie_on_back\npilates_hundred(times=1, hold=1)\nroll_up\nsingle_leg_stretch(side=right, times=1)\nsingle_leg_stretch(side=left, times=1)\ncobra(times=1, hold=1)");
  }
  {
    const P15 = L("hard_prompts15.json"), P14 = L("hard_prompts14.json");
    expect("a bank shot after the jump stop; a closeout before the backpedal; slide two steps left in the pocket; turn at the crease",
      [fill("stance(depth=0.5) + ball_hold_hip(hold=0.8)\njab_step + ball_hold_hip\nhand_dribble(times=1, delay=0.0, side=left) + stance(depth=0.5)\nhand_dribble(times=1, side=left) + shuffle(side=left, times=1)\nspin_move + hand_dribble(times=1, side=left)\nstop_and_stick + ball_hold_hip(hold=1)", P14["bb long weave"]),
        fill("wide_defensive_stance(bounce=on, hold=1.0)\nshuffle(times=2)\nwide_defensive_stance(bounce=on) + arms_overhead(hold=0.8)\nbackpedal(times=2)\nrun(pace=run, times=2)\nshuffle(times=2, side=left)\nloop", P14["bb defense long"]),
        fill("crouch_hands_low(hold=0.6)\ncatch\nbackpedal(times=3) + ball_carry(times=3)\nstance(hold=0.4)\nstride_step + overhand_throw(delay=0.15)", P14["football qb full"]),
        fill("side_on_batting_stance(hold=0.8)\nvertical_two_hand_swing\nbacklift\nrun(pace=sprint, times=2)", P14["cricket long"])].join(" | "),
      "stance(depth=0.5) + ball_hold_hip(hold=0.8)\njab_step + ball_hold_hip\nhand_dribble(times=1, delay=0.0, side=left) + stance(depth=0.5)\nhand_dribble(times=1, side=left) + shuffle(side=left, times=1)\nspin_move + hand_dribble(times=1, side=left)\nstop_and_stick + ball_hold_hip(hold=1)\none_hand_set_shot | wide_defensive_stance(bounce=on, hold=1.0)\nshuffle(times=2)\nwide_defensive_stance(bounce=on) + arms_overhead(hold=0.8)\nrun(pace=run, times=2)\nbackpedal(times=2)\nshuffle(times=2, side=left)\nloop | crouch_hands_low(hold=0.6)\ncatch\nbackpedal(times=3) + ball_carry(times=3)\nshuffle(side=left)\nstance(hold=0.4)\nstride_step + overhand_throw(delay=0.15) | side_on_batting_stance(hold=0.8)\nvertical_two_hand_swing\nbacklift\nrun(pace=sprint, times=2)\nturn(deg=180)");
    expect("a left jab step; run around the backhand; hit down the line; one-time the pass; bar dips",
      [fill("stance(depth=0.3) + catch\njab_step + ball_hold_hip\nhand_dribble(times=2) + stance(depth=0.4)\nrun(pace=run, times=1) + hand_dribble(times=2)\nrunning_lay_up", P15["bb jab rip layup"]),
        fill("split_step\nshuffle(times=2) + ready_arms\nrun(pace=run, times=1) + two_hand_backhand\nstride_step + forehand_swing\nshuffle(times=3) + ready_arms\nloop", P15["tennis inside out"]),
        fill("stance(depth=0.2, width=normal) + ready_arms\nstride_step + jump_load(hold=0.3)\njump(height=high)\nstop_and_stick(hold=0.8)", P15["volleyball back row"]),
        fill("skating_stride(times=2)\nstance(width=wide, depth=0.5) + push_pass\nskating_stride(times=2)\nstance(width=wide, depth=0.5) + push_pass", P15["hockey give go"]),
        fill("pull_up(times=2)\nget_up_from_floor\nbench_dip(times=3)\ndead_hang\nstop_and_stick", P15["gym bar circuit"]),
        fill("dead_hang + arms_hang\npull_up(times=2)\ndead_hang\npush_press\njumping_overhead_serve(delay=0.15)\ndead_hang\nstop_and_stick", P15["gym bar circuit"])].join(" | "),
      "stance(depth=0.3) + catch\njab_step(side=left) + ball_hold_hip\nhand_dribble(times=2) + stance(depth=0.4)\nrun(pace=run, times=1) + hand_dribble(times=2)\nrunning_lay_up | split_step\nshuffle(times=2) + ready_arms\nrun(pace=run, times=1)\nstride_step + forehand_swing\nshuffle(times=3) + ready_arms\nloop | stance(depth=0.2, width=normal) + ready_arms\nstride_step + jump_load(hold=0.3)\njump(height=high) + overhead_arm_strike(delay=0.1)\nstop_and_stick(hold=0.8) | skating_stride(times=2)\nstance(width=wide, depth=0.5) + push_pass\nskating_stride(times=2)\nstance(width=wide, depth=0.5) + push_pass\ntwo_hand_ground_strike | pull_up(times=2)\nget_up_from_floor\ndips(times=3)\ndead_hang\nstop_and_stick | dead_hang + arms_hang\npull_up(times=2)\ndips(times=3)\ndead_hang\njump(delay=0.15)\ndead_hang\nstop_and_stick");
    expect("a dance turn is no unit turn; two more basic steps stay; wave with both hands",
      [fill("salsa_basic x2\nunit_turn_right\nsalsa_basic x2", P15["dance salsa turn"]),
        fill("salsa_basic(times=3)\nturn(deg=360)\nsalsa_basic(times=2)\nhip_hop_bounce(hold=0.6)", P15["dance salsa turn"]),
        fill("walk(times=2)\nhalf_kneel\nstand + arms_overhead(delay=0.0, hold=0.6)\nbackpedal(times=3)\narms_overhead + backpedal(delay=0, hold=0.2) x1", P15["free: kneel jog back"]),
        fill("walk(times=2)\nhalf_kneel\nstand + arms_overhead(hold=1)\nbackpedal(times=3)\narms_overhead(hold=1)", P15["free: kneel jog back"])].join(" | "),
      "salsa_basic x2\nturn(deg=360)\nsalsa_basic x2 | salsa_basic(times=3)\nturn(deg=360)\nsalsa_basic(times=2)\nhip_hop_bounce(hold=0.6) | walk(times=2)\nhalf_kneel\nstand\nbackpedal(times=3)\nwave | walk(times=2)\nhalf_kneel\nstand\nbackpedal(times=3)\nwave");
  }
  {
    const P16 = L("hard_prompts16.json"), P15 = L("hard_prompts15.json");
    expect("catch the entry pass; a bunt throws nothing; the one-timer comes after the skate to the net",
      [fill("post_up + stance(depth=0.3)\ndrop_step\njump + hook_shot(delay=0.15, hold=0.6)", P15["bb post hook"]),
        fill("stance(width=wide, depth=0.4) + bunt\nstance(depth=0.3) + catch\nstride_step + overhand_throw(delay=0.15)\nrun\nstand\nrun(pace=sprint, times=3)", P15["baseball bunt run"]),
        fill("skating_stride(times=2) + stick_ready\npush_pass\ntwo_hand_ground_strike\nskating_stride(times=2) + stick_ready", P15["hockey give go"])].join(" | "),
      "post_up + stance(depth=0.3)\ncatch\ndrop_step\njump + hook_shot(delay=0.15, hold=0.6) | stance(width=wide, depth=0.4) + bunt\nstance(depth=0.3)\nstride_step\nrun\nstand\nrun(pace=sprint, times=3) | skating_stride(times=2) + stick_ready\npush_pass\nskating_stride(times=2) + stick_ready\ntwo_hand_ground_strike");
    expect("set a screen; get up after a slide tackle; turn and backpedal; pitch underhand; catch the screen pass",
      [fill("run(pace=sprint, times=1)\nstance(hold=1)\nrun(pace=run)\nstance(depth=0.3) + catch\nrunning_lay_up", P16["bb screen roll"]),
        fill("run(pace=jog, times=2)\nslide_tackle\noutside_foot_flick(delay=0.15)\nlunge", P16["soccer slide tackle"]),
        fill("stride_step + ready_arms\njump(height=high) + arms_up_block\njump\nbackpedal(times=3)\nstance(width=wide, depth=0.6) + forearm_platform", P16["volleyball block cover"]),
        fill("catch\nrun(pace=run, times=3) + ball_carry\noverhand_throw(delay=0.15)", P16["football option pitch"]),
        fill("pass_block_set(hold=1.0) + hands_target(hold=1.0)\npass_block_set(hold=1.0) + hands_target(hold=1.0)\nrun(pace=run, times=2)\nrun(pace=run) + overhand_throw(delay=0.2)\nstance(depth=0.3) + catch", P16["football screen block"])].join(" | "),
      "run(pace=sprint, times=1)\nset_screen\nstance(hold=1)\nrun(pace=run)\nstance(depth=0.3) + catch\nrunning_lay_up | run(pace=jog, times=2)\nslide_tackle\nget_up_from_floor | stride_step + ready_arms\njump(height=high) + arms_up_block\nturn\njump\nbackpedal(times=3)\nstance(width=wide, depth=0.6) + forearm_platform | catch\nrun(pace=run, times=3) + ball_carry\nunderhand_toss | pass_block_set(hold=1.0) + hands_target(hold=1.0)\npass_block_set(hold=1.0) + hands_target(hold=1.0)\nrun(pace=run, times=2)\nrun(pace=run)\nstance(depth=0.3) + catch");
    expect("a tag play; a reverse sweep; pull the puck to the backhand; push up into camel pose; chasses with an accent",
      [fill("stance(width=wide, depth=0.3) + fielder_ready\nstance(depth=0.3) + catch\nstride_step + overhand_throw(delay=0.15)", P16["baseball tag play"]),
        fill("side_on_batting_stance(hold=0.6)\nbacklift\nside_chest + level_two_hand_swing\nstop_and_stick\nrun(pace=sprint)", P16["cricket reverse sweep"]),
        fill("skating_stride + stick_ready\nskating_stride(delay=0.1)\nstick_ready(delay=0.0)\nbackhand_stick_pass", P16["hockey deke backhand"]),
        fill("lie_face_down + arms_hang(hold=0.5)\nbow_pose(hold=1.5)\nlie_face_down(hold=0.5)\nkneel + push_up(hold=0.4)\ncamel_pose(hold=1.5)\nchilds_pose(hold=1.5)", P16["yoga backbends"]),
        fill("crossover_step + arms_out\ncrossover_step(side=left) + arms_out\ncrossover_step + arms_out\ngrand_jete\nstop_and_stick(hold=0.6)\npirouette(turn=90)", P16["ballet jete"])].join(" | "),
      "stance(width=wide, depth=0.3) + fielder_ready\nstance(depth=0.3) + catch\nstride_step\ncrouch_hands_low | side_on_batting_stance(hold=0.6)\nbacklift\nside_chest + sweep_shot\nstop_and_stick\nrun(pace=sprint) | skating_stride + stick_ready\nskating_stride(delay=0.1)\nstickhandling\nstick_ready(delay=0.0)\nbackhand_stick_pass | lie_face_down + arms_hang(hold=0.5)\nbow_pose(hold=1.5)\nlie_face_down(hold=0.5)\nkneel\ncamel_pose(hold=1.5)\nchilds_pose(hold=1.5) | chasse + arms_out\nchasse(side=left) + arms_out\nchasse + arms_out\ngrand_jete\nstop_and_stick(hold=0.6)\npirouette(turn=90)");
  }
  {
    const P16 = L("hard_prompts16.json");
    expect("catch the lob; a basketball pass is caught; roll to the basket after the screen; run four steps right is a run",
      [fill("run(times=1)\ncutting_step\ndunk", P16["bb lob dunk"]),
        fill("run(pace=sprint)\nset_screen(hold=1)\nrun\ntwo_hand_side_pass\nrunning_lay_up", P16["bb screen roll"]),
        fill("run(pace=run)\nset_screen(hold=1) + stance(hold=1)\nstance(depth=0.3) + catch\nrunning_lay_up", P16["bb screen roll"]),
        fill("run(pace=sprint)\ncatch\nshuffle(times=3) + ready_arms\nstride_step\nunderhand_toss", P16["football option pitch"])].join(" | "),
      "run(times=1)\ncutting_step\nalley_oop_catch\ndunk | run(pace=sprint)\nset_screen(hold=1)\nrun\ncatch\nrunning_lay_up | run(pace=run)\nset_screen(hold=1) + stance(hold=1)\nrun(pace=run)\nstance(depth=0.3) + catch\nrunning_lay_up | run(pace=sprint)\ncatch\nrun(times=3)\nstride_step\nunderhand_toss");
    expect("catch then tag; head-first is no feet-first slide; a lineout throw is two-handed; box jumps before burpees; wall ball",
      [fill("crouch_hands_low + stance(width=wide, depth=0.6)\nstride_step\nstance(depth=0.2) + catch", P16["baseball tag play"]),
        fill("hitting_stance(hold=0.8)\nlevel_two_hand_swing\nrun(pace=sprint, times=2)\nprone_reach(hold=0.6) x1\nfeet_first_slide", P16["baseball hit run"]),
        fill("stance(depth=0.2) + two_hand_overhead_throw\nstride_step + overhand_throw(delay=0.15)", P16["rugby lineout throw"]),
        fill("wall_ball(times=3)\nburpee(times=3)\nkettlebell_snatch(times=3)\njump(height=high, times=2)\nstep_over\njump(height=high, hold=0.5)", P16["gym crossfit"]),
        fill("stance(depth=0.3) + overhand_throw\noverhand_throw\nstance(depth=0.3) + catch\nstance(depth=0.3) + overhand_throw(side=left, times=1, delay=0)\nstance(depth=0.3) + overhand_throw(side=left)\noverhand_throw(side=left)", P16["lacrosse wall ball"])].join(" | "),
      "stance(depth=0.2) + catch\ncrouch_hands_low + stance(width=wide, depth=0.6)\nstride_step | hitting_stance(hold=0.8)\nlevel_two_hand_swing\nrun(pace=sprint, times=2)\nprone_reach(hold=0.6) x1 | stance(depth=0.2) + two_hand_overhead_throw\nstride_step | wall_ball(times=3)\nbox_jump(times=2)\nbox_jump(hold=0.5)\nburpee(times=3)\nkettlebell_snatch(times=3) | stance(depth=0.3) + overhand_throw\nstance(depth=0.3) + catch\nstance(depth=0.3) + overhand_throw(side=left, times=1, delay=0)\ncatch");
  }
  {
    const P17 = L("hard_prompts17.json");
    expect("a behind-the-back dribble and a pull-up jump shot; a float serve before the run; burst upfield and catch; catch the punt",
      [fill("stance(depth=0.5) + ball_hold_hip(hold=1)\nstance(depth=0.5) + crossover_dribble(times=2)\nstance(depth=0.5) + hand_dribble\nknee_drive + hand_dribble(delay=0.15, side=left)", P17["bb two crossovers"]),
        fill("stance(depth=0.2) + platform_ready\nplatform_ready(hold=0.2)\nrun(pace=run)\nlateral_lunge + forearm_platform", P17["volleyball float serve run"]),
        fill("two_point_stance(hold=0.8)\nrun(pace=sprint, times=1)\nstop_and_stick\nover_shoulder_catch\nrun(pace=run) + ball_carry", P17["football wr double move"]),
        fill("stance(depth=0.3) + catch\nbackpedal(times=3)\npunt_kick\nstance(depth=0.3)\nball_carry + cutting_step(side=left)\nrun(pace=sprint)", P17["football punt return"])].join(" | "),
      "stance(depth=0.5) + ball_hold_hip(hold=1)\nstance(depth=0.5) + crossover_dribble(times=2)\nbehind_back_dribble\nstance(depth=0.5) + hand_dribble\nknee_drive + hand_dribble(delay=0.15, side=left)\none_hand_set_shot | stance(depth=0.2) + platform_ready\nplatform_ready(hold=0.2)\noverhead_arm_strike\nrun(pace=run)\nlateral_lunge + forearm_platform | two_point_stance(hold=0.8)\nrun(pace=sprint, times=1)\nstop_and_stick\nrun(pace=run)\nover_shoulder_catch\nrun(pace=run) + ball_carry | backpedal(times=3)\nstance(depth=0.3) + catch\nstance(depth=0.3)\nball_carry + cutting_step(side=left)\nrun(pace=sprint)");
    expect("a keeper crouches and throws nothing; a discus is no overhand throw; roll onto your back and sit up",
      [fill("stand + ball_hold_hip\nstance(depth=0.2) + catch\noverhand_throw", P17["cricket wicketkeeper"]),
        fill("stance(width=wide, depth=0.6) + ready_arms\ndiscus_spin\nstride_step + overhand_throw", P17["track discus"]),
        fill("bear_crawl(times=2)\nstand\narms_overhead(hold=1)", P17["free: crawl and roll"]),
        fill("bear_crawl(times=3)\nlie_on_back(hold=0.5)\nstand\narms_overhead(hold=1)", P17["free: crawl and roll"])].join(" | "),
      "stand + ball_hold_hip\ncrouch_hands_low\nstance(depth=0.2) + catch | stance(width=wide, depth=0.6) + ready_arms\ndiscus_spin\nstride_step | bear_crawl(times=2)\nlie_on_back\nseated\nstand\narms_overhead(hold=1) | bear_crawl(times=3)\nlie_on_back(hold=0.5)\nseated\nstand\narms_overhead(hold=1)");
  }
  {
    const P17 = L("hard_prompts17.json");
    expect("dropping the hips for a shoulder throw is no hip throw; V-ups are not sit-ups",
      [fill("stance(width=normal, depth=0.4) + ready_arms\nturn(deg=90)\nhip_throw(delay=0.0)\nshoulder_throw", P17["judo shoulder throw"]),
        fill("lie_on_back + sit_up(times=1)\nv_up(times=3)\nsit_on_bench + russian_twist(times=3)\nhollow_hold(hold=1)\nlie_on_back + leg_raises(times=3)", P17["gym ab finisher"]),
        fill("two_point_stance(hold=1)\nrun(pace=sprint, times=2)\nstop_and_stick\nover_shoulder_catch\nrun(pace=run) + ball_carry", P17["football wr double move"])].join(" | "),
      "stance(width=normal, depth=0.4) + ready_arms\nturn(deg=90)\nshoulder_throw | lie_on_back\nv_up(times=3)\nsit_on_bench + russian_twist(times=3)\nhollow_hold(hold=1)\nlie_on_back + leg_raises(times=3) | two_point_stance(hold=1)\nrun(pace=sprint, times=2)\nstop_and_stick\nrun(pace=run)\nover_shoulder_catch\nrun(pace=run) + ball_carry");
  }
  {
    const P18 = L("hard_prompts18.json");
    expect("two jumping jacks written as one line of three take the count said",
      [fill("bear_crawl(times=3)\nplank(hold=1.5)\njump(height=normal)\njumping_jack(times=3)", P18["free: bear plank jump"])].join(" | "),
      "bear_crawl(times=3)\nplank(hold=1.5)\njump(height=normal)\njumping_jack(times=2)");
  }
  {
    const P18 = L("hard_prompts18.json");
    expect("land forward after a karate kick: back to the fighting stance, arms up",
      [fill("fighting_stance(bounce=on) + guard\nfront_kick\nstop_and_stick + arms_hang(delay=0.1)\nfront_stance(hold=1)\ncross", P18["karate kick punch"])].join(" | "),
      "fighting_stance(bounce=on) + guard\nfront_kick\nfighting_stance\nfront_stance(hold=1)\ncross");
  }
  {
    const P18 = L("hard_prompts18.json");
    expect("set the ball overhead is a volleyball set; a poke check is no slapshot",
      [fill("run(pace=run)\nstride_step\njumping_overhead_serve(delay=0.0)", P18["volleyball setter run"]),
        fill("backward_skating(times=3)\nturn\nskating_stride(times=3)\ntwo_hand_ground_strike", P18["hockey backcheck"])].join(" | "),
      "run(pace=run)\nstride_step\noverhead_two_hand_set | backward_skating(times=3)\nturn\nskating_stride(times=3)");
  }
  // an upright move after a floor or tilted one stands the body back up
  const pitch = (s) => Math.round(Math.abs(E.compileScript(s).frames.at(-1).positionx));
  expect("standing up after floor moves", [pitch("crab_walk(times=2)\nstand\nclap"), pitch("warrior_three(hold=1)\neagle_pose(hold=1.5)"), pitch("plank(hold=1)\nshuffle"), pitch("prone_reach\nsquat")].join(","), "0,0,0,0");
}
expect("frog jumps only when asked", clean("frog_jump x3\nrun(pace=sprint)", "jump forward three times, then sprint"), "broad_jump x3\nrun(pace=sprint)");

// timing (CPU budget on the Workers free plan is tight: keep compiles fast)
const timing = ["stance(width=wide, depth=0.5) + forehand\nfighting_stance + guard + jab", "run(pace=sprint, times=3)",
  "stance + ready_arms\nshuffle(times=3)\nrun(pace=sprint)\nbackpedal(times=2)\njump + shoot(delay=0.35)"];
for (const s of timing) {
  E.compileScript(s);
  const t0 = performance.now();
  const n = 10;
  let r;
  for (let i = 0; i < n; i++) r = E.compileScript(s);
  console.log(`compile ${((performance.now() - t0) / n).toFixed(1)} ms for ${r.frames.length} frames: ${JSON.stringify(s).slice(0, 60)}`);
}
console.log(failures ? `FAILED (${failures})` : "ALL PASSED");
process.exit(failures ? 1 : 0);
