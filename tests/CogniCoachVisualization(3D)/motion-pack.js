/* CogniCoach motion packing + equipment mapping for the Unity sandbox (shared by RagdollTest_AI.html and the
   library baker). Compiled frames (sparse objects) become one flat Float32 clip that Unity plays on its own clock;
   drills get the equipment and stations they use from their words and the motions in their script. */
(function (root) {
  "use strict";
  var JOINTS = ["hip", "spine", "neck", "lefthip", "righthip", "leftknee", "rightknee",
    "leftshoulder", "rightshoulder", "leftelbow", "rightelbow"];
  var STRIDE = 37;

  function r3(v) { return Math.round(v * 1000) / 1000; }

  // Compiler payload -> ClipDto (see Assets/CogniCoach/Scripts/Core/MotionClip.cs).
  function pack(payload, name, extra) {
    extra = extra || {};
    var frames = payload.frames || [];
    var data = new Array(frames.length * STRIDE);
    for (var f = 0; f < frames.length; f++) {
      var fr = frames[f] || {}, o = f * STRIDE;
      for (var j = 0; j < JOINTS.length; j++) {
        data[o + j * 3] = r3(+fr[JOINTS[j] + "x"] || 0);
        data[o + j * 3 + 1] = r3(+fr[JOINTS[j] + "y"] || 0);
        data[o + j * 3 + 2] = r3(+fr[JOINTS[j] + "z"] || 0);
      }
      data[o + 33] = r3(+fr.positionx || 0);
      data[o + 34] = r3(+fr.positiony || 0);
      data[o + 35] = r3(+fr.positionz || 0);
      data[o + 36] = r3(+fr.rooty || 0);
    }
    return {
      name: name || payload.title || "clip", title: payload.title || name || "",
      fps: payload.playback_fps || 24, loop: !!payload.loop, count: frames.length, data: data,
      camera: payload.camera_view || "three_quarter", speed: 1, equipment: extra.equipment || []
    };
  }

  // ------------------------------------------------------------------------------------------------
  // Built-in library for free play (baked into Unity's Resources/CogniLibrary.json).
  // Upper-body skills get a base stance so the legs look athletic.
  var LIBRARY = {
    idle: "stance(depth=0.08, hold=2)\nloop",
    walk: "walk(times=2)\nloop",
    jog: "run(pace=jog, times=2)\nloop",
    sprint: "run(pace=sprint, times=2)\nloop",
    jump: "jump",
    carry_ball: "stance(depth=0.1) + chest_pass(end=0.01, hold=1)",
    carry_bar: "front_rack(hold=1)",
    touch_low: "touch_low",
    // kicks
    instep_kick: "instep_kick", inside_foot_kick: "inside_foot_kick", punt_kick: "punt_kick",
    // throws
    overhand_throw: "stride_step + overhand_throw(delay=0.2)", underhand_toss: "stance(depth=0.2) + underhand_toss",
    one_hand_set_shot: "stance(depth=0.3) + one_hand_set_shot", chest_pass: "stance(depth=0.3) + chest_pass",
    underhand_serve: "stance(depth=0.2) + underhand_serve", overhead_two_hand_set: "stance(depth=0.3) + overhead_two_hand_set",
    windmill_throw: "stance(depth=0.3) + windmill_throw", straight_arm_bowl: "straight_arm_bowl",
    dodge_ball_throw: "dodge_ball_throw", medicine_ball_rotational_throw: "medicine_ball_rotational_throw",
    wall_ball: "wall_ball", push_throw: "stance(depth=0.3) + push_throw", two_hand_side_pass: "stance(depth=0.3) + two_hand_side_pass",
    long_arm_throw: "long_arm_throw", backhand_disc_throw: "backhand_disc_throw", sidearm_flick_throw: "sidearm_flick_throw",
    discus_spin: "discus_spin", flutter_kick: "flutter_kick(times=2)",
    // swings
    forehand_swing: "stance(width=wide, depth=0.4) + forehand_swing", two_hand_backhand: "stance(width=wide, depth=0.4) + two_hand_backhand",
    overhead_arm_strike: "stance(width=wide, depth=0.3) + overhead_arm_strike",
    level_two_hand_swing: "stance(width=wide, depth=0.3) + level_two_hand_swing", bunt: "bunt",
    forward_defense: "forward_defense", low_two_hand_swing: "stance(width=wide, depth=0.2) + low_two_hand_swing",
    putt: "stance(width=normal, depth=0.2) + putt", wrist_shot: "stance(width=wide, depth=0.5) + wrist_shot",
    two_hand_ground_strike: "stance(width=wide, depth=0.3) + two_hand_ground_strike",
    // lifts and strikes
    back_squat: "back_squat", overhead_press: "stand + overhead_press", biceps_curl: "stand + biceps_curl(times=2)",
    kettlebell_swing: "kettlebell_swing(times=2)", goblet_squat: "goblet_squat", bench_press: "bench_press(times=2)",
    jab: "fighting_stance + guard + jab x2", uppercut: "fighting_stance + guard + uppercut",
    // every-sport equipment
    ab_wheel_rollout: "ab_wheel_rollout", arabesque: "arabesque", archery_draw: "archery_draw", archery_shot: "archery_shot", back_arch_flight: "back_arch_flight",
    backhand_block: "backhand_block", band_pull_apart: "band_pull_apart", battle_ropes: "battle_ropes", bear_hug_hold: "bear_hug_hold", bicycle_kick: "bicycle_kick",
    block_tackle: "block_tackle", blocks_set: "blocks_set", bowling_stance_approach: "bowling_stance_approach", chip_swing: "chip_swing", climbing: "climbing",
    croquet_swing: "croquet_swing", cue_stroke: "cue_stroke", curling_delivery: "curling_delivery", cycling: "cycling", dart_throw: "dart_throw",
    depth_jump: "depth_jump", dips: "dips", double_pole: "double_pole", downward_dog: "downward_dog", dyno: "dyno",
    en_garde: "en_garde", face_pull: "face_pull", fencing_lunge: "fencing_lunge", foam_roll: "foam_roll", form_tackle: "form_tackle",
    front_handspring: "front_handspring", front_raise: "front_raise", hammer_throw: "hammer_throw", handball_pass: "handball_pass", hanging_knee_raise: "hanging_knee_raise",
    hurley_strike: "hurley_strike", jump_rope: "jump_rope", keg_toss: "keg_toss", l_sit: "l_sit", long_jump: "long_jump",
    muscle_up: "muscle_up", netball_shot: "netball_shot", one_hand_backhand: "one_hand_backhand", overhead_carry: "overhead_carry", overhead_slam: "overhead_slam",
    overhead_two_hand_strike: "overhead_two_hand_strike", paddling: "paddling", pass_block_set: "pass_block_set", pole_carry: "pole_carry", pole_vault: "pole_vault",
    pommel_circles: "pommel_circles", pull_up: "pull_up", punch_volley: "punch_volley", push_block: "push_block", push_pass: "push_pass",
    relay_hand_back: "relay_hand_back", rowing_stroke: "rowing_stroke", sandbag_over_shoulder: "sandbag_over_shoulder", shrugs: "shrugs", side_volley_kick: "side_volley_kick",
    single_blade_paddle: "single_blade_paddle", single_leg_takedown: "single_leg_takedown", ski_diagonal_stride: "ski_diagonal_stride", skin_the_cat: "skin_the_cat", skull_crusher: "skull_crusher",
    sled_drag: "sled_drag", sled_push: "sled_push", speed_bag: "speed_bag", sprawl: "sprawl", sprint_start: "sprint_start",
    step_up: "step_up", stick_cradle: "stick_cradle", stone_lift: "stone_lift", straddle_jump: "straddle_jump", support_hold: "support_hold",
    sweeping: "sweeping", tire_flip: "tire_flip", trap_bar_deadlift: "trap_bar_deadlift", tree_pose: "tree_pose", triple_jump: "triple_jump",
    tuck_jump: "tuck_jump", two_hand_overhead_throw: "two_hand_overhead_throw", underhand_roll: "underhand_roll", vault_over: "vault_over", warrior_one: "warrior_one",
    water_polo_shot: "water_polo_shot"
  };

  // ------------------------------------------------------------------------------------------------
  // Equipment for a drill: words in the drill text win (a javelin drill is a javelin drill), then the motions in
  // its script. Each entry: {prop, role, hand, by}. Roles: held, thrown, struck, kicked, station.
  var WORD_RULES = [
    [/javelin/, [{ prop: "javelin", role: "thrown" }]],
    [/frisbee|ultimate|flying disc/, [{ prop: "frisbee", role: "thrown" }]],
    [/discus/, [{ prop: "discus", role: "thrown" }]],
    [/shot ?put/, [{ prop: "shot_put", role: "thrown" }]],
    [/kick ?board/, [{ prop: "kickboard", role: "held", hand: "both" }, { prop: "pool", role: "station" }]],
    [/pull ?buoy/, [{ prop: "pull_buoy", role: "held" }, { prop: "pool", role: "station" }]],
    [/swim|freestyle|backstroke|breaststroke|butterfly stroke|front crawl|tread(ing)? water|flip turn|swimming laps/, [{ prop: "pool", role: "station" }]],
    [/bench press|incline press|decline press|floor press/, [{ prop: "barbell", role: "held", hand: "both" }, { prop: "bench", role: "station" }]],
    [/preacher curl|seated .*press|step[- ]?up|bench dip|box squat/, [{ prop: "bench", role: "station" }]],
    [/barbell|back squat|front squat|deadlift|clean|snatch|jerk|thruster|good morning|overhead squat/, [{ prop: "barbell", role: "held", hand: "both" }]],
    [/dumbbell|\b(biceps?|hammer|preacher|concentration|db|arm|zottman|spider) curls?\b|^curls?\b|lateral raise|front raise|triceps extension|one arm row|renegade row|arnold press/, [{ prop: "dumbbell", role: "held", hand: "both" }]],
    [/kettlebell/, [{ prop: "kettlebell", role: "held", hand: "both" }]],
    [/medicine ball|med ball|wall ball|slam ball/, [{ prop: "medicine_ball", role: "thrown", hand: "both" }]],
    [/box jump|plyo|depth jump|step up/, [{ prop: "plyo_box", role: "station" }]],
    [/hurdle/, [{ prop: "hurdle", role: "station" }]],
    [/cone|slalom|weave|zig ?zag|t[- ]drill|5-10-5|pro agility/, [{ prop: "cone", role: "station" }]],
    [/agility ladder|ladder/, [{ prop: "agility_ladder", role: "station" }]],
    [/pull[- ]?up|chin[- ]?up|dead hang|hanging|muscle[- ]?up|toes to bar/, [{ prop: "pullup_bar", role: "station" }]],
    [/heavy bag|punching bag|bag work/, [{ prop: "punching_bag", role: "station" }]],
    [/table tennis|ping[- ]?pong/, [{ prop: "table_tennis_paddle", role: "held" }, { prop: "table_tennis_ball", role: "struck", by: "table_tennis_paddle" }, { prop: "table_tennis_table", role: "station" }]],
    [/pickleball/, [{ prop: "pickleball_paddle", role: "held" }, { prop: "pickleball", role: "struck", by: "pickleball_paddle" }, { prop: "pickleball_net", role: "station" }]],
    [/squash/, [{ prop: "squash_racket", role: "held" }, { prop: "squash_ball", role: "struck", by: "squash_racket" }]],
    [/racquetball/, [{ prop: "racquetball_racket", role: "held" }, { prop: "racquetball", role: "struck", by: "racquetball_racket" }]],
    [/lacrosse/, [{ prop: "lacrosse_stick", role: "held" }, { prop: "lacrosse_ball", role: "struck", by: "lacrosse_stick" }, { prop: "lacrosse_goal", role: "station" }]],
    [/field hockey/, [{ prop: "field_hockey_stick", role: "held" }, { prop: "field_hockey_ball", role: "struck", by: "field_hockey_stick" }]],
    [/hurling|hurley|sliotar/, [{ prop: "hurley", role: "held" }, { prop: "sliotar", role: "struck", by: "hurley" }]],
    [/croquet/, [{ prop: "croquet_mallet", role: "held" }, { prop: "croquet_ball", role: "struck", by: "croquet_mallet" }]],
    [/billiards|snooker|cue stick/, [{ prop: "cue_stick", role: "held" }, { prop: "billiard_ball", role: "struck", by: "cue_stick" }, { prop: "billiards_table", role: "station" }]],
    [/archery|\bbow\b|arrow/, [{ prop: "recurve_bow", role: "held" }, { prop: "archery_target", role: "station" }]],
    [/\bdarts?\b/, [{ prop: "dart", role: "thrown" }, { prop: "dartboard", role: "station" }]],
    [/kickboard|flutter kick/, [{ prop: "kickboard", role: "held", hand: "both" }, { prop: "pool", role: "station" }]],
    [/badminton|shuttle/, [{ prop: "badminton_racket", role: "held" }, { prop: "shuttlecock", role: "struck", by: "badminton_racket" }, { prop: "badminton_net", role: "station" }]],
    [/tennis|forehand|backhand|serve and volley/, [{ prop: "tennis_racket", role: "held" }, { prop: "tennis_ball", role: "struck", by: "tennis_racket" }, { prop: "tennis_net", role: "station" }]],
    [/golf|putt|chip shot|tee shot|\bwedge\b|\birons?\b/, [{ prop: "golf_club", role: "held" }, { prop: "golf_ball", role: "struck", by: "golf_club" }, { prop: "golf_mat", role: "station" }]],
    [/hockey|slap ?shot|wrist shot|stickhandl|puck/, [{ prop: "hockey_stick", role: "held" }, { prop: "hockey_puck", role: "struck", by: "hockey_stick" }]],
    [/cricket/, [{ prop: "cricket_bat", role: "held" }, { prop: "cricket_ball", role: "struck", by: "cricket_bat" }]],
    [/softball/, [{ prop: "softball", role: "thrown" }]],
    [/baseball|batting|bat speed|swing the bat|tee work/, [{ prop: "baseball_bat", role: "held" }, { prop: "baseball", role: "struck", by: "baseball_bat" }]],
    [/rugby/, [{ prop: "rugby_ball", role: "thrown", hand: "both" }]],
    [/bowling (ball|lane|alley|strike|spare|approach|release)|ten ?pin|tenpin|\bbowl a strike/, [{ prop: "bowling_ball", role: "thrown" }]],
    [/football|quarterback|spiral|punt|field goal/, [{ prop: "american_football", role: "thrown" }]],
    [/basketball|free throw|jump shot|layup|lay-up|dribbl.*hoop|hoop/, [{ prop: "basketball", role: "thrown", hand: "both" }, { prop: "basketball_hoop", role: "station" }]],
    [/volleyball|spike|bump|set the ball|dig/, [{ prop: "volleyball", role: "struck", by: "right_hand" }, { prop: "volleyball_net", role: "station" }]],
    [/soccer|football \(soccer\)|futbol|shooting drill|penalty|free kick|corner kick|crossing/, [{ prop: "soccer_ball", role: "kicked", by: "right_foot" }, { prop: "soccer_goal", role: "station" }]],
    [/dodgeball/, [{ prop: "dodgeball", role: "thrown" }]],
    [/boxing|shadowbox|\bjab\b|uppercut|cross punch|hook punch/, [{ prop: "punching_bag", role: "station" }]]
  ];

  // Motion name -> equipment when the words don't say.
  var MOTION_RULES = [
    [/^(instep_kick|inside_foot_kick|outside_foot_flick|chip_kick|side_volley_kick|foot_dribble|step_over|foot_trap|drag_back_turn|bicycle_kick|juggle_ball)$/, [{ prop: "soccer_ball", role: "kicked", by: "right_foot" }]],
    [/^head_strike$/, [{ prop: "soccer_ball", role: "struck", by: "head" }]],
    [/^punt_kick|drop_punt$/, [{ prop: "american_football", role: "kicked", by: "right_foot" }]],
    [/^(forehand_swing|two_hand_backhand|one_hand_backhand|slice_backhand|punch_volley|backhand_block|jumping_overhead_serve|drop_shot|lob_shot)$/, [{ prop: "tennis_racket", role: "held" }, { prop: "tennis_ball", role: "struck", by: "tennis_racket" }]],
    [/^(level_two_hand_swing|bunt)$/, [{ prop: "baseball_bat", role: "held" }, { prop: "baseball", role: "struck", by: "baseball_bat" }]],
    [/^(forward_defense|backlift|sweep_shot)$/, [{ prop: "cricket_bat", role: "held" }, { prop: "cricket_ball", role: "struck", by: "cricket_bat" }]],
    [/^(low_two_hand_swing|chip_swing|putt|swing_top|swing_finish|vertical_two_hand_swing)$/, [{ prop: "golf_club", role: "held" }, { prop: "golf_ball", role: "struck", by: "golf_club" }]],
    [/^(wrist_shot|two_hand_ground_strike|stickhandling|backhand_stick_pass|faceoff|reverse_stick|saucer_pass|push_pass)$/, [{ prop: "hockey_stick", role: "held" }, { prop: "hockey_puck", role: "struck", by: "hockey_stick" }]],
    [/^(one_hand_set_shot|hook_shot|fadeaway_jump|running_lay_up|dunk|alley_oop_catch)$/, [{ prop: "basketball", role: "thrown" }, { prop: "basketball_hoop", role: "station" }]],
    [/^(chest_pass|bounce_pass|hand_dribble|crossover_dribble|between_legs_dribble|behind_back_dribble|ball_hold_hip|pump_fake)$/, [{ prop: "basketball", role: "thrown", hand: "both" }]],
    [/^(forearm_platform|underhand_serve|overhead_two_hand_set)$/, [{ prop: "volleyball", role: "struck", by: "right_hand" }]],
    [/^overhead_arm_strike$/, [{ prop: "volleyball", role: "struck", by: "right_hand" }, { prop: "volleyball_net", role: "station" }]],
    [/^(overhand_throw|stride_step)$/, [{ prop: "baseball", role: "thrown" }]],
    [/^windmill_throw$/, [{ prop: "softball", role: "thrown" }]],
    [/^(straight_arm_bowl|spin_bowl|delivery_stride)$/, [{ prop: "cricket_ball", role: "thrown" }]],
    [/^(two_hand_side_pass|ball_carry|play_the_ball)$/, [{ prop: "rugby_ball", role: "thrown", hand: "both" }]],
    [/^long_arm_throw$/, [{ prop: "javelin", role: "thrown" }]],
    [/^(backhand_disc_throw|sidearm_flick_throw)$/, [{ prop: "frisbee", role: "thrown" }]],
    [/^discus_spin$/, [{ prop: "discus", role: "thrown" }]],
    [/^(push_throw|shot_put_glide)$/, [{ prop: "shot_put", role: "thrown" }]],
    [/^(medicine_ball_rotational_throw|wall_ball|overhead_slam)$/, [{ prop: "medicine_ball", role: "thrown", hand: "both" }]],
    [/^dodge_ball_throw$/, [{ prop: "dodgeball", role: "thrown" }]],
    [/^two_hand_overhead_throw$/, [{ prop: "soccer_ball", role: "thrown", hand: "both" }]],
    [/^(bench_press|incline_press|decline_press|lie_on_bench)$/, [{ prop: "barbell", role: "held", hand: "both" }, { prop: "bench", role: "station" }]],
    [/^(sit_on_bench|preacher_curl|bench_dip|step_up|box_squat)$/, [{ prop: "bench", role: "station" }]],
    [/^(back_squat|front_rack|deadlift|sumo_deadlift|power_clean|snatch|split_jerk|thruster|push_press|good_morning|overhead_squat_hold|zercher_squat|hack_squat|floor_press|upright_row)$/, [{ prop: "barbell", role: "held", hand: "both" }]],
    [/^(biceps_curl|hammer_curl|concentration_curl|lateral_raise|front_raise|overhead_triceps_extension|triceps_kickback|one_arm_row|renegade_row|arnold_press|reverse_fly|shrugs|suitcase_carry|devil_press|dumbbell_pullover|chest_fly|overhead_press)$/, [{ prop: "dumbbell", role: "held", hand: "both" }]],
    [/^(kettlebell_swing|kettlebell_snatch|kettlebell_clean|kettlebell_halo|kb_windmill|goblet_squat|turkish_get_up)$/, [{ prop: "kettlebell", role: "held", hand: "both" }]],
    [/^(pull_up|kipping_pull_up|muscle_up|dead_hang|toes_to_bar|hanging_knee_raise|front_lever|back_lever|skin_the_cat)$/, [{ prop: "pullup_bar", role: "station" }]],
    [/^(box_jump|depth_jump|step_up)$/, [{ prop: "plyo_box", role: "station" }]],
    [/^(hurdle_step|hurdle_trail_leg)$/, [{ prop: "hurdle", role: "station" }]],
    [/^(ladder_quick_feet)$/, [{ prop: "agility_ladder", role: "station" }]],
    [/^(flutter_kick|dolphin_kick)$/, [{ prop: "kickboard", role: "held", hand: "both" }, { prop: "pool", role: "station" }]],
    [/^(front_crawl|back_crawl|breaststroke|butterfly_stroke|sidestroke|elementary_backstroke|tread_water|sculling|dog_paddle|survival_float|eggbeater_arms_up|flip_turn|open_turn|streamline|breaststroke_pullout|freestyle_sighting|water_polo_shot|duck_dive)$/, [{ prop: "pool", role: "station" }]],
    [/^(jab|cross|hook|uppercut|body_hook|overhand_punch|two_fist_punch|elbow_strike|knee_strike)$/, [{ prop: "punching_bag", role: "station" }]]
  ];

  function motionNames(script) {
    var names = [];
    String(script || "").replace(/([a-z_][a-z0-9_]*)\s*(?=\(|\+|\/|$|\n|\s+x\d|\s)/gim, function (m, n) {
      if (["loop", "x"].indexOf(n) < 0) { names.push(n.toLowerCase()); }
      return m;
    });
    return names;
  }

  function addAll(out, list) {
    list.forEach(function (e) {
      var exists = out.some(function (o) { return o.prop === e.prop; });
      if (exists) { return; }
      // One implement in hand: a motion rule's default racket doesn't join the one the words chose.
      if (e.role === "held" && PropStrikers[e.prop] && out.some(function (o) { return o.role === "held" && PropStrikers[o.prop]; })) { return; }
      if (e.role === "struck" && out.some(function (o) { return o.role === "struck"; })) { return; }
      // One ball per drill: a later ball rule doesn't add a second ball.
      var ball = /ball|puck|shuttle|frisbee|javelin|discus|shot_put/.test(e.prop) && e.role !== "station";
      if (ball && out.some(function (o) { return o.role !== "station" && o.role !== "held" && /ball|puck|shuttle|frisbee|javelin|discus|shot_put/.test(o.prop); })) { return; }
      out.push({ prop: e.prop, role: e.role, hand: e.hand || "right", by: e.by || "" });
    });
  }

  var SPORT_NAMES = [["table_tennis", /table tennis|ping ?pong/], ["tennis", /(^|[^e] )tennis/], ["badminton", /badminton/], ["pickleball", /pickleball/],
    ["squash", /squash/], ["soccer", /soccer|futbol|futsal/], ["basketball", /basketball/], ["golf", /golf/], ["baseball", /baseball|softball/],
    ["cricket", /cricket/], ["hockey", /hockey/], ["lacrosse", /lacrosse/], ["volleyball", /volleyball/], ["football", /american football|quarterback|gridiron/],
    ["rugby", /rugby/], ["boxing", /boxing|kickboxing/], ["swimming", /swim/]];
  // The sport a word rule belongs to (from the equipment it adds); null for sport-neutral gear (cones, benches).
  function ruleSport(r) {
    var p = r[1].map(function (e) { return e.prop; }).join(" ");
    if (/table_tennis/.test(p)) return "table_tennis";
    if (/tennis/.test(p)) return "tennis";
    var map = { badminton: "badminton", shuttle: "badminton", pickleball: "pickleball", squash: "squash", soccer: "soccer", basketball: "basketball",
      golf: "golf", baseball: "baseball", softball: "baseball", cricket: "cricket", hockey: "hockey", puck: "hockey", lacrosse: "lacrosse",
      volleyball: "volleyball", american_football: "football", rugby: "rugby", punching_bag: "boxing", pool: "swimming", kickboard: "swimming" };
    for (var k in map) if (p.indexOf(k) >= 0) return map[k];
    return null;
  }

  function equipmentFor(text, script) {
    var out = [];
    var words = normalizeText(text).text.toLowerCase();
    // A named sport wins: rules for other sports that only matched a generic skill word ("chip shot" in a soccer
    // drill, "serve" in volleyball) are skipped.
    var named = [];
    SPORT_NAMES.forEach(function (sp) { if (sp[1].test(words)) named.push(sp[0]); });
    var matched = WORD_RULES.filter(function (r) {
      if (!r[0].test(words)) return false;
      var sport = ruleSport(r);
      return !(named.length && sport && named.indexOf(sport) < 0);
    });
    // A ball-sport drill does not pick up gym weights from a stray word, only when the weight itself is named.
    var ballSport = matched.some(function (r) { var sp = ruleSport(r); return sp && sp !== "swimming" && sp !== "boxing"; });
    // Pitching or bowling: the athlete throws the ball; no bat in their hands.
    var delivering = /\bpitch(ing|er)?\b|\bbowl(ing|er|s)?\b/.test(words) && !/\bbat(ting|ter)?\b|swing|\bhit/.test(words) && !/bowling (ball|pin|lane)/.test(words);
    matched.forEach(function (r) {
      var gym = r[1].some(function (e) { return /^(dumbbell|barbell|kettlebell)$/.test(e.prop); });
      if (gym && ballSport && !/dumbbell|barbell|kettlebell|\bbar\b/.test(words)) return;
      addAll(out, r[1]);
    });
    motionNames(script).forEach(function (n) {
      MOTION_RULES.forEach(function (r) {
        if (!r[0].test(n)) return;
        // A motion shared by several sports (an overhead strike) brings its default sport's gear only when the
        // words name no other sport, or the words found no gear at all.
        var sport = ruleSport(r);
        if (sport && named.length && named.indexOf(sport) < 0) return;
        if (sport && out.length && out.some(function (o) { var rs = ruleSport([null, [o]]); return rs && rs !== sport; })) return;
        addAll(out, r[1]);
      });
    });
    // A struck ball needs its striker in hand; a held implement without a ball gets one.
    out.forEach(function (e) {
      if (e.role === "struck" && PropStrikers[e.by] && !out.some(function (o) { return o.prop === e.by; })) {
        out.unshift({ prop: e.by, role: "held", hand: "right", by: "" });
      }
    });
    // Kicks and headers: a ball struck by the foot is "kicked".
    out.forEach(function (e) { if (e.role === "struck" && /foot/.test(e.by)) { e.role = "kicked"; } });
    // Words that only matched a thrown ball for a motion that kicks it (e.g. "football punt").
    if (motionNames(script).some(function (n) { return /kick|punt/.test(n); })) {
      out.forEach(function (e) { if (e.role === "thrown" && /ball/.test(e.prop)) { e.role = "kicked"; e.by = "right_foot"; } });
    }
    if (delivering) out = out.filter(function (e) { return !/_bat$/.test(e.prop); }).map(function (e) {
      return /^(baseball|softball|cricket_ball)$/.test(e.prop) ? { prop: e.prop, role: "thrown" } : e;
    });
    return out;
  }
  var PropStrikers = { tennis_racket: 1, badminton_racket: 1, baseball_bat: 1, cricket_bat: 1, golf_club: 1, hockey_stick: 1, table_tennis_paddle: 1, pickleball_paddle: 1, squash_racket: 1, racquetball_racket: 1, lacrosse_stick: 1, field_hockey_stick: 1, hurley: 1, croquet_mallet: 1, cue_stick: 1, softball_bat: 1, golf_driver: 1, golf_putter: 1 };


  // ------------------------------------------------------------------------------------------------
  // Prompt clean-up: misspelled sport words are corrected before anything reads them ("tabel tenis backhnd" ->
  // "table tennis backhand"), so the equipment, the AI request and the local fallback all see the real words.
  var VOCAB = ("table tennis ping pong paddle racket racquet forehand backhand serve volley smash lob slice topspin backspin " +
    "drop shot overhead block push chop loop badminton shuttle shuttlecock pickleball squash racquetball dink " +
    "basketball free throw jump layup lay dunk dribble crossover hoop rebound pass chest bounce hook shot " +
    "soccer football futbol kick instep inside outside curl curve bend swerve finesse banana penalty corner " +
    "header volley bicycle goal goalkeeper keeper chip shooting crossing trap " +
    "baseball softball pitch pitching batting swing bunt throw catch fielding grounder " +
    "golf putt putting chip drive driver iron wedge swing tee " +
    "hockey slapshot slap wrist stick puck lacrosse cradle field hurling hurley croquet billiards snooker cue " +
    "cricket bowl bowling batsman wicket rugby tackle punt spiral quarterback " +
    "volleyball spike set bump dig serve tenpin bocce curling croquet netball handball hurley camogie kayak canoe dodgeball sled keg sandbag skull crusher shrugs pommel handspring arabesque billiard snooker en garde " +
    "tennis serve ground stroke two handed one handed " +
    "swimming swim freestyle backstroke breaststroke butterfly crawl kickboard flutter dive turn " +
    "track sprint sprinting start blocks hurdle hurdles jump long high triple javelin discus shot put hammer relay " +
    "boxing jab cross uppercut punch punching bag shadowbox kickboxing karate taekwondo wrestling takedown " +
    "squat deadlift bench press curl dumbbell barbell kettlebell lunge plank pushup pullup burpee " +
    "agility ladder cone cones shuffle backpedal skip skipping carioca drill warm stretch yoga " +
    "archery arrow darts frisbee disc ultimate").split(/\s+/);
  var VOCAB_SET = {};
  VOCAB.forEach(function (w) { VOCAB_SET[w] = 1; });
  Object.keys(LIBRARY).forEach(function (n) { n.split("_").forEach(function (w) { if (w.length > 2) VOCAB_SET[w] = 1; }); });
  var COMMON = ("the and with for from into then their your this that a an of to on in at by is are was it its do does how " +
    // Real sports words the corrector must never "fix" (shoot is not shot, post is not pose).
    "shoot shoots shooting post posts far near line lines corner corners cone cones recover recovery approach drop drops " +
    "yard yards meter meters metre metres foot feet inch inches mile miles low high top bottom bins upper lower middle centre center " +
    "cross court down across inside outside wide narrow deep shallow chip lob drive driven curl curve bend spin top topspin " +
    "backspin slice knuckle power soft gentle placed finesse target goal net wall keeper defender defenders partner teammate " +
    "quarterback receiver catcher pitcher batter striker winger guard forward center point " +
    "my me i we you he she they them up down out over under off back side front left right hand hands foot feet leg legs " +
    "arm arms body head ball fast slow quick good great perfect proper basic simple easy hard short long one two three " +
    "first second step steps rep reps set sets time times player athlete coach drill practice training form technique " +
    "position while after before around through again then and or not no yes show make doing using use " +
    "hold keep hit hits ready return contact power turn walk run follow toward towards across low high wall open close " +
    "stance weight shift rotate rotation hips hip shoulder shoulders knee knees elbow elbows wrist extend reach land " +
    "landing balance plant approach finish end start against partner net court field line base aim target toss release " +
    "explosive push pull speed spin knuckle strong weak dominant opposite each both other ground air floor wide narrow " +
    "behind across full half small big more less from into onto upper lower").split(/\s+/);
  COMMON.forEach(function (w) { VOCAB_SET[w] = VOCAB_SET[w] || 2; });
  var VOCAB_LIST = Object.keys(VOCAB_SET).filter(function (w) { return VOCAB_SET[w] === 1; });

  // Optimal string alignment distance (insert, delete, substitute, swap neighbours), stopping above max.
  function editDistance(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    var prev2 = null, prev = [], cur;
    for (var j = 0; j <= b.length; j++) prev[j] = j;
    for (var i = 1; i <= a.length; i++) {
      cur = [i]; var rowMin = i;
      for (var k = 1; k <= b.length; k++) {
        var c = a[i - 1] === b[k - 1] ? 0 : 1;
        var v = Math.min(prev[k] + 1, cur[k - 1] + 1, prev[k - 1] + c);
        if (prev2 && i > 1 && k > 1 && a[i - 1] === b[k - 2] && a[i - 2] === b[k - 1]) v = Math.min(v, prev2[k - 2] + 1);
        cur[k] = v; if (v < rowMin) rowMin = v;
      }
      if (rowMin > max) return max + 1;
      prev2 = prev; prev = cur;
    }
    return prev[b.length];
  }

  function correctWord(w) {
    var lw = w.toLowerCase();
    if (lw.length < 4 || VOCAB_SET[lw] || /\d/.test(lw)) return w;
    if (lw.length > 4 && VOCAB_SET[lw.replace(/(es|s|ing|ed)$/, "")] && lw.replace(/(es|s|ing|ed)$/, "").length > 3) return w;
    var max = lw.length <= 5 ? 1 : 2, best = null, bestD = max + 1, tie = false;
    for (var i = 0; i < VOCAB_LIST.length; i++) {
      var v = VOCAB_LIST[i];
      if (Math.abs(v.length - lw.length) > max) continue;
      var d = editDistance(lw, v, max);
      if (d < bestD) { bestD = d; best = v; tie = false; } else if (d === bestD && v !== best) tie = true;
    }
    if (!best || bestD > max || tie) return w;
    return w[0] === w[0].toUpperCase() && w[0] !== w[0].toLowerCase() ? best[0].toUpperCase() + best.slice(1) : best;
  }

  // Returns {text, changes: [[from, to], ...]}.
  function normalizeText(text) {
    var changes = [];
    var out = String(text || "").replace(/[A-Za-z]+/g, function (w) {
      var c = correctWord(w);
      if (c.toLowerCase() !== w.toLowerCase()) changes.push([w, c]);
      return c;
    });
    out = out.replace(/\bping ?pong\b/gi, "table tennis").replace(/\btable ?tenis\b/gi, "table tennis");
    return { text: out, changes: changes };
  }

  // ------------------------------------------------------------------------------------------------
  // Local skill resolver: when the AI planner is unavailable (no answer, time-out, a plain stance back) the
  // request's sport and skill words still pick the right motion from the library. First match wins.
  var INTENTS = [
    // specific drills first, so a broad sport word below cannot take them
    [/box jump/, [[/./, "box_jump"]]], [/ten ?pin|tenpin/, [[/./, "bowling_stance_approach"]]],
    [/fenc|en garde/, [[/en garde|guard|stance/, "en_garde"]]],
    [/hockey/, [[/slap/, "stance(width=wide, depth=0.5) + two_hand_ground_strike"]]],
    [/softball/, [[/pitch|windmill/, "windmill_throw"]]], [/windmill pitch/, [[/./, "windmill_throw"]]],
    [/dodge ?ball/, [[/./, "dodge_ball_throw"]]], [/sidearm|side arm/, [[/./, "sidearm_flick_throw"]]],
    [/underhand toss|underhand throw/, [[/./, "underhand_toss"]]], [/bowling|bocce|roll the ball/, [[/./, "underhand_roll"]]],
    [/soccer throw ?-?in|throw ?-?in|two hand overhead throw/, [[/./, "two_hand_overhead_throw"]]],
    [/overhead press|shoulder press|military press/, [[/./, "stand + overhead_press"]]], [/goblet/, [[/./, "goblet_squat"]]],
    [/front raise/, [[/./, "front_raise"]]], [/shrug/, [[/./, "shrugs"]]], [/face pull/, [[/./, "face_pull"]]],
    [/skull ?crusher/, [[/./, "skull_crusher"]]], [/band pull/, [[/./, "band_pull_apart"]]], [/ab wheel|rollout/, [[/./, "ab_wheel_rollout"]]],
    [/battle rope/, [[/./, "battle_ropes"]]], [/sled/, [[/drag|pull/, "sled_drag"], [/./, "sled_push"]]], [/step ?-?up/, [[/./, "step_up"]]],
    [/\bdips?\b/, [[/./, "dips"]]], [/muscle ?-?up/, [[/./, "muscle_up"]]], [/knee raise|hanging leg/, [[/./, "hanging_knee_raise"]]],
    [/l ?-?sit/, [[/./, "l_sit"]]], [/skin the cat/, [[/./, "skin_the_cat"]]], [/support hold/, [[/./, "support_hold"]]],
    [/farmer|overhead carry/, [[/overhead/, "overhead_carry"], [/./, "carry_bar"]]], [/sandbag/, [[/./, "sandbag_over_shoulder"]]],
    [/atlas stone|stone lift/, [[/./, "stone_lift"]]], [/keg/, [[/./, "keg_toss"]]], [/bear hug/, [[/./, "bear_hug_hold"]]],
    [/depth jump|drop jump/, [[/./, "depth_jump"]]], [/tuck jump/, [[/./, "tuck_jump"]]], [/straddle jump|star jump/, [[/./, "straddle_jump"]]],
    [/pole vault/, [[/./, "pole_vault"]]], [/vault over|hurdle a|parkour/, [[/./, "vault_over"]]], [/handspring/, [[/./, "front_handspring"]]],
    [/pommel/, [[/./, "pommel_circles"]]], [/sprint start|starting block|blocks/, [[/./, "sprint_start"]]], [/relay|baton/, [[/./, "relay_hand_back"]]],
    [/yoga|\bposes?\b|stretch/, [[/tree/, "tree_pose"], [/warrior/, "warrior_one"], [/dog/, "downward_dog"], [/./, "downward_dog"]]],
    [/ballet|arabesque/, [[/./, "arabesque"]]], [/foam roll/, [[/./, "foam_roll"]]],
    [/archery/, [[/draw/, "archery_draw"]]],
    [/curling/, [[/sweep/, "sweeping"], [/./, "curling_delivery"]]], [/croquet/, [[/./, "croquet_swing"]]], [/billiard|snooker|pool cue|\bcue\b|pool shot/, [[/./, "cue_stroke"]]],
    [/hurl|hurley|camogie/, [[/./, "hurley_strike"]]], [/netball/, [[/./, "netball_shot"]]], [/handball/, [[/./, "handball_pass"]]],
    [/water polo/, [[/./, "water_polo_shot"]]], [/bicycle kick|overhead kick/, [[/./, "bicycle_kick"]]], [/volley kick|side volley/, [[/./, "side_volley_kick"]]],
    [/push pass|field hockey pass/, [[/./, "push_pass"]]], [/tackl/, [[/block/, "block_tackle"], [/./, "form_tackle"]]],
    [/pass block|pass protection/, [[/./, "pass_block_set"]]], [/run block|push block/, [[/./, "push_block"]]], [/three point stance|lineman/, [[/./, "blocks_set"]]],
    [/takedown|wrestl/, [[/sprawl/, "sprawl"], [/./, "single_leg_takedown"]]], [/sprawl/, [[/./, "sprawl"]]], [/speed bag/, [[/./, "speed_bag"]]],
    [/climb|bouldering/, [[/dyno|jump/, "dyno"], [/./, "climbing"]]], [/cycl|bike|bicycle/, [[/./, "cycling"]]],
    [/rowing|row the boat|\berg\b/, [[/./, "rowing_stroke"]]], [/kayak/, [[/./, "paddling"]]], [/canoe|\bsup\b|paddle ?board/, [[/./, "single_blade_paddle"]]],
    [/cross ?country ski|nordic/, [[/pole|double/, "double_pole"], [/./, "ski_diagonal_stride"]]], [/double pole/, [[/./, "double_pole"]]],
    [/high dive|back dive|back arch/, [[/./, "back_arch_flight"]]], [/pole carry/, [[/./, "pole_carry"]]], [/carry the ball|ball carrier/, [[/./, "carry_ball"]]],
    [/^walk|walking$|^walk(ing)? (forward|slowly)/, [[/./, "walk\nloop"]]], [/touch the (floor|ground)|touch low/, [[/./, "touch_low"]]],
    [/table tennis/, [[/backhand/, "stance(depth=0.3) + backhand_block"], [/serve/, "stance(depth=0.3) + underhand_serve"], [/./, "stance(width=wide, depth=0.4) + forehand_swing"]]],
    [/badminton/, [[/smash|overhead|clear/, "stance(width=wide, depth=0.3) + overhead_arm_strike"], [/./, "stance(width=wide, depth=0.4) + forehand_swing"]]],
    [/pickleball|squash|racquetball/, [[/backhand/, "stance(width=wide, depth=0.4) + one_hand_backhand"], [/volley|dink/, "stance(depth=0.3) + punch_volley"], [/./, "stance(width=wide, depth=0.4) + forehand_swing"]]],
    [/tennis/, [[/one ?hand(ed)? backhand/, "stance(width=wide, depth=0.4) + one_hand_backhand"], [/backhand/, "stance(width=wide, depth=0.4) + two_hand_backhand"], [/volley/, "stance(depth=0.3) + punch_volley"], [/serve|overhead|smash/, "stance(width=wide, depth=0.3) + overhead_arm_strike"], [/./, "stance(width=wide, depth=0.4) + forehand_swing"]]],
    [/basketball|hoop|free throw|jump shot|layup/, [[/chest pass|pass/, "stance(depth=0.3) + chest_pass"], [/lay ?-?up/, "running_lay_up"], [/dunk/, "dunk"], [/hook/, "hook_shot"], [/fade/, "fadeaway_jump"], [/./, "stance(depth=0.3) + one_hand_set_shot"]]],
    [/soccer|futbol|football \(soccer\)|penalty|free kick|corner kick|goal/, [[/pass|inside/, "inside_foot_kick"], [/./, "instep_kick"]]],
    [/golf/, [[/\bput/, "stance(width=normal, depth=0.2) + putt"], [/chip/, "chip_swing"], [/./, "stance(width=wide, depth=0.2) + low_two_hand_swing"]]],
    [/baseball|softball/, [[/bunt/, "bunt"], [/pitch|throw/, "stride_step + overhand_throw(delay=0.2)"], [/./, "stance(width=wide, depth=0.3) + level_two_hand_swing"]]],
    [/bowling (ball|lane|alley|strike|spare|approach|release)|ten ?pin|tenpin/, [[/./, "bowling_stance_approach"]]],
    [/cricket/, [[/spin/, "spin_bowl"], [/bowl/, "run(pace=jog, times=1) + straight_arm_bowl"], [/defen/, "forward_defense"], [/./, "stance(width=wide, depth=0.3) + level_two_hand_swing"]]],
    [/hockey/, [[/./, "stance(width=wide, depth=0.5) + wrist_shot"]]],
    [/lacrosse/, [[/cradle/, "stick_cradle"], [/./, "overhead_two_hand_strike"]]],
    [/volleyball/, [[/dig|bump|pass|forearm/, "forearm_platform"], [/serve/, "stance(depth=0.2) + underhand_serve"], [/spike|attack|hit|kill/, "stride_step + jump(height=high) + overhead_arm_strike"], [/./, "stance(depth=0.3) + overhead_two_hand_set"]]],
    [/box|jab|punch|uppercut/, [[/uppercut/, "fighting_stance + guard + uppercut"], [/./, "fighting_stance + guard + jab x2"]]],
    [/football|quarterback|spiral|punt/, [[/punt/, "punt_kick"], [/./, "stride_step + overhand_throw(delay=0.2)"]]],
    [/long jump|broad jump/, [[/standing|broad/, "long_jump"], [/./, "run(pace=sprint, times=1) + long_jump"]]], [/triple jump/, [[/./, "run(pace=sprint, times=1) + triple_jump"]]], [/high jump/, [[/./, "run(pace=jog, times=1) + jump(height=high)"]]],
    [/javelin/, [[/standing/, "long_arm_throw"], [/./, "run(pace=jog, times=1) + long_arm_throw"]]], [/discus/, [[/./, "discus_spin"]]], [/hammer throw/, [[/./, "hammer_throw"]]],
    [/rugby/, [[/./, "stance(depth=0.3) + two_hand_side_pass"]]],
    [/medicine ball|med ball|slam ball|wall ball/, [[/wall/, "wall_ball"], [/rotat|twist|side/, "medicine_ball_rotational_throw"], [/./, "overhead_slam"]]],
    [/deadlift/, [[/trap/, "trap_bar_deadlift"], [/./, "deadlift"]]], [/bench press/, [[/./, "bench_press"]]], [/pull ?-?up/, [[/./, "pull_up"]]],
    [/jump rope|skipping rope/, [[/./, "jump_rope"]]], [/box jump/, [[/./, "box_jump"]]], [/tire flip/, [[/./, "tire_flip"]]], [/fencing|lunge with (a )?foil/, [[/./, "fencing_lunge"]]], [/shot put/, [[/./, "stance(depth=0.3) + push_throw"]]],
    [/frisbee|disc/, [[/./, "backhand_disc_throw"]]], [/archery|bow/, [[/./, "archery_shot"]]], [/dart/, [[/./, "dart_throw"]]],
    [/kickboard|flutter/, [[/./, "flutter_kick(times=2)"]]],
    [/squat/, [[/./, "back_squat"]]], [/curl/, [[/./, "stand + biceps_curl(times=2)"]]], [/kettlebell/, [[/./, "kettlebell_swing(times=2)"]]],
    [/sprint/, [[/./, "run(pace=sprint, times=2)\nloop"]]], [/jog|run/, [[/./, "run(pace=jog, times=2)\nloop"]]]
  ];
  function resolveLocal(text) {
    var t = normalizeText(text).text.toLowerCase();
    for (var i = 0; i < INTENTS.length; i++) {
      if (!INTENTS[i][0].test(t)) continue;
      var opts = INTENTS[i][1];
      for (var j = 0; j < opts.length; j++) if (opts[j][0].test(t)) return opts[j][1];
    }
    return null;
  }
  // A script that only stands (what a planner sends back when it could not plan): nothing in it moves.
  function isIdleScript(script) {
    var names = motionNames(script).filter(function (n) { return !/^(stand|stance|ready_arms|arms_hang|hold|speed|depth|width|times|delay|side|pace|wide|normal|narrow)$/.test(n); });
    return names.length === 0;
  }

  // Horizontal speed (m/s) a clip keeps while airborne. Jump clips are authored in place: the feet leave the floor
  // at rest, so foot locking alone would land them where they took off. A horizontal jump carries the body.
  function airSpeed(script) {
    var s = String(script || "").toLowerCase();
    if (/triple_jump/.test(s)) return 4.5;
    if (/long_jump/.test(s)) return /run\(/.test(s) ? 6.5 : 3.2;
    return 0;
  }
  root.CogniPack = { pack: pack, airSpeed: airSpeed, LIBRARY: LIBRARY, equipmentFor: equipmentFor, motionNames: motionNames, STRIDE: STRIDE,
    normalizeText: normalizeText, resolveLocal: resolveLocal, isIdleScript: isIdleScript, editDistance: editDistance };
})(typeof self !== "undefined" ? self : this);
