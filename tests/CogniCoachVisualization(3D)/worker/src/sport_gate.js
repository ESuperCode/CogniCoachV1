// Keeps every motion in its own activity. The script model picks motions by shared words: "turn at the
// cone" became a swimming wall turn in a soccer drill, "scissors" a lying ab exercise, "sprint to the
// marker" track starting blocks in tennis, "wrap the arms" a dumbbell row in a rugby tackle. Two gates:
//   1. sport-owned motions (a basketball dribble, a hockey push pass, a tennis unit turn ...) leave when
//      the request names a sport outside their family; some become that sport's own version.
//   2. motions that need a setting (water, lying on the floor, sprint blocks, gym equipment) stay only
//      when the request mentions that setting.
// Motions that are not listed here are generic and always stay. Every stored recipe passes both gates
// unchanged (checked in test/run_tests.mjs).
import { ALIASES, MOTIONS, ONE_SPORT, sportsNamed } from "./db.js";

// sport word in the request -> family
const SPORT_FAMILY = {
  tennis: "racket", badminton: "racket", pickleball: "racket", squash: "racket", padel: "racket", racquetball: "racket",
  basketball: "basketball", netball: "basketball",
  soccer: "soccer", futsal: "soccer",
  football: "football", gridiron: "football",
  rugby: "rugby",
  baseball: "bat", softball: "bat", tball: "bat",
  cricket: "cricket",
  volleyball: "volleyball",
  swimming: "swimming", swim: "swimming", swimmer: "swimming", triathlon: "swimming",
  golf: "golf", golfer: "golf",
  hockey: "hockey", floorball: "hockey",
  lacrosse: "lacrosse",
  athletics: "track", hurdles: "track", discus: "track", javelin: "track", decathlon: "track",
  boxing: "combat", kickboxing: "combat", karate: "combat", taekwondo: "combat", mma: "combat", martial: "combat",
  judo: "combat", wrestling: "combat", muay: "combat",
  gymnastics: "tumbling", tumbling: "tumbling", cheer: "tumbling", cheerleading: "tumbling", parkour: "parkour",
  ski: "board", skiing: "board", snowboard: "board", snowboarding: "board", surf: "board", surfing: "board",
  skateboard: "board", skateboarding: "board",
  bowling: "bowling",
};

// family -> motions it owns (a motion owned by several families lists them all)
const OWNED = {
  basketball: "hand_dribble crossover_dribble between_legs_dribble behind_back_dribble one_hand_set_shot running_lay_up hook_shot " +
    "post_up set_screen tip_off_ready box_out take_a_charge",
  soccer: "two_fist_punch foot_dribble inside_foot_kick outside_foot_flick chip_kick foot_trap thigh_trap step_over head_strike jockey_stance " +
    "instep_kick goalkeeper_set box_out side_volley_kick chip_kick",
  football: "three_point_stance four_point_stance charge_from_crouch pass_block_set ball_carry stiff_arm instep_kick center_snap",
  rugby: "jackal_position play_the_ball ball_carry stiff_arm instep_kick",
  bat: "hitting_stance set_position fielder_ready windmill_throw bunt",
  cricket: "forward_defense backlift side_on_batting_stance sweep_shot straight_arm_bowl slip_catch_stance",
  golf: "chip_swing putt low_two_hand_swing",
  hockey: "stickhandling wrist_shot stick_ready skating_stride crossover_skating backward_skating hockey_stop butterfly_block " +
    "saucer_pass backhand_stick_pass push_pass two_hand_ground_strike reverse_stick goalie_stance faceoff kick_save low_two_hand_swing",
  lacrosse: "stick_cradle scoop_ground_ball goalie_stance faceoff stick_ready",
  volleyball: "forearm_platform platform_ready overhead_two_hand_set trophy_position",
  racket: "forehand_swing one_hand_backhand two_hand_backhand slice_backhand punch_volley backhand_block drop_shot lob_shot " +
    "unit_turn_right unit_turn_left overhead_ready trophy_position",
  track: "discus_spin push_throw hurdle_step long_arm_throw",
  combat: "fighting_stance jab cross hook uppercut front_stance horse_stance front_kick roundhouse_kick side_kick high_block " +
    "clinch_hold hip_throw overhand_punch karate_punch_kata elbow_strike knee_strike bob_and_weave slip parry",
  board: "board_stance carving_turns snowplough ollie downhill_tuck double_pole",
  bowling: "bowling_stance_approach",
  tumbling: "forward_roll cartwheel round_off front_handspring back_handspring back_walkover front_tuck_flip",
  parkour: "precision_jump_landing vault_over wall_run_climb",
};
const HOME = new Map();
OWNED.swimming = "breaststroke streamline flutter_kick dolphin_kick back_dolphin_kick tread_water flip_turn start_dive " +
  "backstroke_start on_the_blocks sculling kickboard_kick scuba_frog_kick scuba_mask_clear scuba_regulator_recovery scuba_helicopter_turn speargun_aim_shot speargun_load open_turn sidestroke elementary_backstroke dog_paddle survival_float " +
  "freestyle_sighting breaststroke_pullout front_crawl butterfly_stroke back_crawl duck_dive";
for (const [fam, list] of Object.entries(OWNED)) {
  for (const name of list.split(/\s+/)) {
    if (!HOME.has(name)) HOME.set(name, new Set());
    HOME.get(name).add(fam);
  }
}

// What an owned motion becomes in another family ("*" = any other family); none = it leaves.
const SWAP = {
  hand_dribble: { hockey: "stickhandling", soccer: "foot_dribble", lacrosse: "stick_cradle" },
  crossover_dribble: { hockey: "stickhandling", soccer: "foot_dribble", lacrosse: "stick_cradle" },
  between_legs_dribble: { hockey: "stickhandling", soccer: "foot_dribble" },
  behind_back_dribble: { hockey: "stickhandling", soccer: "foot_dribble" },
  push_pass: { basketball: "chest_pass" },
  one_hand_set_shot: { lacrosse: "overhand_throw" },
  low_two_hand_swing: { bat: "level_two_hand_swing", cricket: "vertical_two_hand_swing" },
  scoop_ground_ball: { "*": "low_scoop" },
  board_stance: { hockey: "stick_ready" },
  carving_turns: { hockey: "crossover_skating" },
  hockey_stop: { "*": "stop_and_stick" },
  discus_spin: { bat: "windmill_throw" },
  precision_jump_landing: { "*": "broad_jump" },
  // a hockey or lacrosse goalie has a goalie stance; a soccer keeper's set is not it
  goalkeeper_set: { hockey: "goalie_stance", lacrosse: "goalie_stance" },
  // "from the set position" in soccer is the keeper's set
  set_position: { soccer: "goalkeeper_set", hockey: "goalie_stance", lacrosse: "goalie_stance" },
  // punching the hands into a blocker (football) is a drive block; a rugby fend is a stiff arm
  overhand_punch: { football: "push_block", rugby: "stiff_arm" },
  two_fist_punch: { football: "push_block", rugby: "stiff_arm" },
  hitting_stance: { cricket: "side_on_batting_stance" },
  // a soccer or basketball turn is a plain turn, not a swimming wall turn
  open_turn: { "*": "turn" },
  flip_turn: { "*": "turn" },
};

// On the ice nobody runs or plants a running cut: skating versions (a dryland hockey drill names no ice).
const ICE = /\b(ice|skat\w*|rink|puck|blue line|red line|crease)\b/;
const ON_ICE = { run: "skating_stride", cutting_step: "crossover_skating", backpedal: "backward_skating", walk: "skating_stride", stride_step: "skating_stride", stop_and_stick: "hockey_stop",
  pivot_turn: "turn" };

// Generic motions that are wrong in one sport: a bat swing is not a golf swing, a throw is not a racket
// stroke. Applied only when every sport the request names is one of these.
const WRONG_IN = {
  level_two_hand_swing: { golf: "low_two_hand_swing", racket: "forehand_swing" },
  overhand_throw: { racket: "overhead_arm_strike" },
  overhead_arm_strike: { lacrosse: "overhand_throw" },
  wide_defensive_stance: { soccer: "jockey_stance" },
  two_hand_overhead_throw: { volleyball: "overhead_two_hand_set" },
  vertical_two_hand_swing: { golf: "low_two_hand_swing", racket: "overhead_arm_strike", volleyball: "overhead_arm_strike", bat: "level_two_hand_swing" },
  two_hand_side_pass: { lacrosse: "overhand_throw", hockey: "push_pass", volleyball: null },
};

// Motions that need a setting the request has to mention. "use" replaces the motion (or drops it).
const WATER = "breaststroke streamline flutter_kick dolphin_kick back_dolphin_kick tread_water flip_turn start_dive backstroke_start " +
  "on_the_blocks sculling kickboard_kick scuba_frog_kick scuba_mask_clear scuba_regulator_recovery scuba_helicopter_turn speargun_aim_shot speargun_load open_turn swim_move water_polo_shot eggbeater_arms_up sidestroke elementary_backstroke dog_paddle " +
  "survival_float freestyle_sighting breaststroke_pullout deep_water_start front_crawl butterfly_stroke back_crawl duck_dive push_off";
const LYING = "knee_to_chest scissor_kicks flutter_kicks_back bicycle_crunch leg_raises v_up dead_bug lie_on_back lie_face_down " +
  "supine_twist happy_baby figure_four_stretch reclined_butterfly legs_up_the_wall sit_up crunch toe_touch_crunch reverse_crunch " +
  "oblique_crunch heel_taps glute_bridge single_leg_glute_bridge frog_pumps superman hollow_hold pilates_hundred roll_up " +
  "side_lying_leg_raise clamshells sphinx_pose cobra fish_pose bow_pose";
const SETTINGS = [
  { names: WATER, ok: /\b(swim\w*|pool|water|stroke|strokes|freestyle|backstroke|breaststroke|butterfly|laps?|lanes?|kickboard|buoy|flip turns?|open turns?|streamline|dive|diving|triathlon|surf\w*|lifeguard|float\w*|tread\w*)\b/,
    use: (name) => (/turn/.test(name) ? "turn" : null) },
  { names: LYING, ok: /\b(floor|mat|lie|lying|lay|supine|prone|plank|push.?ups?|sit.?ups?|crunch\w*|core|abs|stretch\w*|cool.?down|mobility|recovery|yoga|pilates|bridges?|dead bugs?|bird dogs?|superman|hollow|leg raises?|flexibility|foam roll\w*|on (your|the) back|face (down|up))\b/ },
  { names: "blocks_on_your_marks blocks_set", ok: /\b(blocks?|track|on your marks|sprinters?|athletics|100 ?m|60 ?m|200 ?m)\b/ },
  { names: "one_arm_row dumbbell_pullover chest_fly skull_crusher", ok: /\b(dumbbells?|kettlebells?|barbells?|gym|weights?|bench|rows?|rowing)\b/ },
];
const NEEDS = new Map();
for (const s of SETTINGS) for (const n of s.names.split(/\s+/)) NEEDS.set(n, s);

// A request may name a gated motion directly ("flutter kicks", "v-up"): its own phrases (the motion name and
// every instant phrase of four or more letters that uses it) always let it through.
const PHRASES = new Map();
for (const n of NEEDS.keys()) PHRASES.set(n, [` ${n.replace(/_/g, " ")} `]);
for (const [phrase, script] of ALIASES) {
  if (phrase.length < 4) continue;
  for (const n of new Set(script.match(/[a-z_][a-z0-9_]*/g) || [])) if (PHRASES.has(n)) PHRASES.get(n).push(` ${phrase} `);
}
const named = (flat, name) => (PHRASES.get(name) || []).some((p) => flat.includes(p));

const GENERIC_ARG = /^(side|speed|times|hold|delay|start|end)\s*=/;

/** Request text -> the sport families it names (empty: no sport named, nothing is gated by sport). */
export function sportFamilies(text) {
  const fams = new Set();
  // "track" is a sport only in these phrases ("track how many go in" is not)
  const t = String(text).toLowerCase().replace(/t-ball/g, "tball")
    .replace(/\b(track and field|track (?:sprint\w*|athlet\w*|events?|meets?|workouts?|practice|season)|on the track|track:)/g, " athletics ");
  for (const w of t.match(/[a-z]+/g) || []) {
    if (SPORT_FAMILY[w]) fams.add(SPORT_FAMILY[w]);
  }
  if (fams.has("cricket")) fams.delete("bowling");   // a cricket bowler bowls the ball
  return fams;
}

function swapItem(item, name, to) {
  const args = (item.match(/\(([^)]*)\)/) || [, ""])[1].split(",").map((a) => a.trim()).filter((a) => GENERIC_ARG.test(a));
  return to + (args.length ? `(${args.join(", ")})` : "");
}

/**
 * Drops (or swaps) motions that belong to another sport or need a setting the request does not have.
 * requestText is what the athlete's request says; guessText (the model's own summary, e.g. its sport
 * guess "track sprinting") only names the sport when the request names none - a setting such as sprint
 * blocks, water or a mat must be in the request itself.
 */
export function sportGate(script, requestText, guessText = "") {
  const text = String(requestText).toLowerCase();
  const flat = ` ${text.replace(/[^a-z]+/g, " ").trim()} `;
  let fams = sportFamilies(text);
  if (!fams.size && guessText) fams = sportFamilies(guessText);
  let here = sportsNamed(text);
  if (!here.length && guessText) here = sportsNamed(guessText);
  const onIce = fams.has("hockey") && ICE.test(text);
  const out = [];
  for (const line of script.split("\n")) {
    const tail = (line.match(/\s+[x*]\s*\d+\s*$/) || [""])[0];
    const body = tail ? line.slice(0, -tail.length) : line;
    const items = body.split("+").map((x) => x.trim()).filter(Boolean);
    const kept = [];
    for (const it of items) {
      const name = (it.match(/^([a-z_][a-z0-9_]*)/) || [, ""])[1];
      let to = name;
      // The registry decides first: a motion in the named sport's library belongs there, and one that only another sport owns does not.
      if (here.length) {
        if (!/^blocks_/.test(name) && here.some((s) => s.use.has(name))) { if (!kept.some((k) => k.split("(")[0] === name)) kept.push(it); continue; }
        if (ONE_SPORT.has(name)) continue;
      }
      const home = HOME.get(name);
      if (home && fams.size && ![...home].some((f) => fams.has(f))) {
        const swap = SWAP[name] || {};
        to = [...fams].map((f) => swap[f]).find(Boolean) || swap["*"] || null;
      }
      if (onIce && to && Object.prototype.hasOwnProperty.call(ON_ICE, to)) to = ON_ICE[to];
      const wrong = to && WRONG_IN[to];
      if (wrong && fams.size && [...fams].every((f) => f in wrong)) to = [...fams].map((f) => wrong[f]).find(Boolean) || null;
      const need = to && NEEDS.get(to);
      if (need && !need.ok.test(text) && !named(flat, to)) to = need.use ? need.use(to) : null;
      if (!to) continue;
      if (to !== name && !MOTIONS[to]) continue;
      const item = to === name ? it : swapItem(it, name, to);
      if (!kept.some((k) => k.split("(")[0] === to)) kept.push(item);
    }
    if (kept.length) out.push(kept.join(" + ") + tail);
    else if (!items.length) out.push(line);
  }
  return out.join("\n");
}
