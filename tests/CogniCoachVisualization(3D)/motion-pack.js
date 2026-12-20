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
  var lineTimes = {};
  var lastPacked = {};
  // The same clip with `seconds` more at its end, easing from the last pose back to the first (the athlete recovers to
  // ready while the ball is still in the air): so a drill's loop lasts until its last ball lands, and the loop seam is
  // smooth. Where the athlete stands and faces stays as it ended.
  function extendClip(name, seconds) {
    var lp = lastPacked[name], fr = lp && lp.payload.frames || [];
    if (!lp || fr.length < 2 || !(seconds > 0.05)) return null;
    var fps = lp.payload.playback_fps || 24, n = Math.max(1, Math.round(seconds * fps)), a = fr[fr.length - 1], b = fr[0], more = [];
    for (var k = 1; k <= n; k++) {
      var u = k / n, s = u * u * (3 - 2 * u), f = Object.assign({}, a);
      JOINTS.forEach(function (j) { ["x", "y", "z"].forEach(function (c) { var va = +a[j + c] || 0, vb = +b[j + c] || 0, d = ((vb - va + 540) % 360) - 180; f[j + c] = va + d * s; }); });
      f.positiony = (+a.positiony || 0) + ((+b.positiony || 0) - (+a.positiony || 0)) * s;
      more.push(f);
    }
    var out = pack(Object.assign({}, lp.payload, { frames: fr.concat(more) }), name, lp.extra);
    lastPacked[name] = lp;   // extending again starts from the original
    return out;
  }
  function pack(payload, name, extra) {
    extra = extra || {};
    lastPacked[name || payload.title || "clip"] = { payload: payload, extra: extra };
    var frames = payload.frames || [];
    // How long each line of the script lasts in this clip: the engine looks for every stroke inside its own line.
    lineTimes[name || payload.title || "clip"] = payload.plan && payload.plan.lines || null;
    // Wrists and fingers, worked out from the finished frames (hands.js).
    var hands = null;
    if (root.CogniHands && frames.length > 1) {
      try {
        hands = root.CogniHands.track(frames, payload.playback_fps || 24, payload.plan && payload.plan.lines || [], { loop: !!payload.loop });
        frames = hands.frames;
      } catch (e) { console.warn("[CogniHands]", e); }
    }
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
      hands: hands ? hands.data : null, camera: payload.camera_view || "three_quarter", speed: 1, equipment: extra.equipment || []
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
    [/water ?polo/, [{ prop: "water_polo_ball", role: "thrown" }, { prop: "pool", role: "station" }, { prop: "water_polo_goal", role: "station" }]],
    [/netball/, [{ prop: "netball", role: "thrown", hand: "both" }, { prop: "netball_post", role: "station" }]],
    [/handball/, [{ prop: "handball", role: "thrown" }, { prop: "handball_goal", role: "station" }]],
    [/kick ?board/, [{ prop: "kickboard", role: "held", hand: "both" }, { prop: "pool", role: "station" }]],
    [/pull ?buoy/, [{ prop: "pull_buoy", role: "held" }, { prop: "pool", role: "station" }]],
    [/swim|freestyle|backstroke|breaststroke|butterfly stroke|front crawl|tread(ing)? water|flip turn|swimming laps/, [{ prop: "pool", role: "station" }]],
    [/bench press|incline press|decline press|floor press/, [{ prop: "barbell", role: "held", hand: "both" }, { prop: "bench", role: "station" }]],
    [/preacher curl|seated .*press|step[- ]?up|bench dip|box squat/, [{ prop: "bench", role: "station" }]],
    [/barbell|back squat|front squat|deadlift|clean and jerk|(?<!\b(?:it|ball|catch|field|hit|strike|keep|kept) )\b(?:power |hang |squat |muscle |barbell )?cleans?\b(?! (?:fielding|catch|catches|contact|hit|hits|break|breaks|technique|mechanics|strike|release|entry|landing|sheet|pass|passes|take|takes|up|finish|swing|stroke))|\b(?:split |push |power )?jerk\b|\bsnatch(?:es)?\b(?! (?:the|a|it) ball)|thruster|good morning|overhead squat/, [{ prop: "barbell", role: "held", hand: "both" }]],
    [/dumbbell|\b(biceps?|hammer|preacher|concentration|db|arm|zottman|spider) curls?\b|^curls?\b|lateral raise|front raise|triceps extension|one arm row|renegade row|arnold press/, [{ prop: "dumbbell", role: "held", hand: "both" }]],
    [/kettlebell/, [{ prop: "kettlebell", role: "held", hand: "both" }]],
    [/medicine ball|med ball|wall ball|slam ball/, [{ prop: "medicine_ball", role: "thrown", hand: "both" }]],
    [/box jump|plyo|depth jump|step up/, [{ prop: "plyo_box", role: "station" }]],
    [/hurdle/, [{ prop: "hurdle", role: "station" }]],
    [/cone|slalom|weave|zig ?zag|t[- ]drill|5-10-5|pro agility|shuttle ?runs?/, [{ prop: "cone", role: "station" }]],
    [/agility ladder|ladder/, [{ prop: "agility_ladder", role: "station" }]],
    [/pull[- ]?up(?! (for|into|and) (a |the )?(quick |short )?(jump(er| shot)?|shot|jumper))|chin[- ]?up|dead hang|hanging|muscle[- ]?up|toes to bar/, [{ prop: "pullup_bar", role: "station" }]],
    [/heavy bag|punching bag|bag work/, [{ prop: "punching_bag", role: "station" }]],
    [/table tennis|ping[- ]?pong/, [{ prop: "table_tennis_paddle", role: "held" }, { prop: "table_tennis_ball", role: "struck", by: "table_tennis_paddle" }, { prop: "table_tennis_table", role: "station" }]],
    [/pickleball/, [{ prop: "pickleball_paddle", role: "held" }, { prop: "pickleball", role: "struck", by: "pickleball_paddle" }, { prop: "pickleball_net", role: "station" }]],
    [/squash/, [{ prop: "squash_racket", role: "held" }, { prop: "squash_ball", role: "struck", by: "squash_racket" }, { prop: "target_wall", role: "station" }]],
    [/racquetball/, [{ prop: "racquetball_racket", role: "held" }, { prop: "racquetball", role: "struck", by: "racquetball_racket" }, { prop: "target_wall", role: "station" }]],
    [/lacrosse/, [{ prop: "lacrosse_stick", role: "held" }, { prop: "lacrosse_ball", role: "struck", by: "lacrosse_stick" }, { prop: "lacrosse_goal", role: "station" }]],
    [/field hockey/, [{ prop: "field_hockey_stick", role: "held" }, { prop: "field_hockey_ball", role: "struck", by: "field_hockey_stick" }]],
    [/hurling|hurley|sliotar/, [{ prop: "hurley", role: "held" }, { prop: "sliotar", role: "struck", by: "hurley" }]],
    [/croquet/, [{ prop: "croquet_mallet", role: "held" }, { prop: "croquet_ball", role: "struck", by: "croquet_mallet" }]],
    [/billiards|snooker|cue stick/, [{ prop: "cue_stick", role: "held" }, { prop: "billiard_ball", role: "struck", by: "cue_stick" }, { prop: "billiards_table", role: "station" }]],
    [/archery|\bbow\b|arrow/, [{ prop: "recurve_bow", role: "held" }, { prop: "archery_target", role: "station" }]],
    [/\bdarts?\b/, [{ prop: "dart", role: "thrown" }, { prop: "dartboard", role: "station" }]],
    [/kickboard|flutter kick/, [{ prop: "kickboard", role: "held", hand: "both" }, { prop: "pool", role: "station" }]],
    [/badminton|shuttle(?!\s*(?:runs?|drills?|sprints?|touch|relay|test|-?run))/, [{ prop: "badminton_racket", role: "held" }, { prop: "shuttlecock", role: "struck", by: "badminton_racket" }, { prop: "badminton_net", role: "station" }]],
    [/tennis|forehand|backhand|serve and volley/, [{ prop: "tennis_racket", role: "held" }, { prop: "tennis_ball", role: "struck", by: "tennis_racket" }, { prop: "tennis_net", role: "station" }]],
    [/golf|putt|chip shot|tee shot|\bwedge\b|\birons?\b/, [{ prop: "golf_club", role: "held" }, { prop: "golf_ball", role: "struck", by: "golf_club" }, { prop: "golf_mat", role: "station" }]],
    [/hockey|slap ?shot|wrist shot|stickhandl|puck/, [{ prop: "hockey_stick", role: "held" }, { prop: "hockey_puck", role: "struck", by: "hockey_stick" }, { prop: "hockey_goal", role: "station" }]],
    [/cricket/, [{ prop: "cricket_bat", role: "held" }, { prop: "cricket_ball", role: "struck", by: "cricket_bat" }]],
    [/softball.*\b(swing|hit|bat)|\b(swing|hit|bat)\w*\b.*softball/, [{ prop: "baseball_bat", role: "held" }, { prop: "softball", role: "struck", by: "baseball_bat" }]],
    [/softball/, [{ prop: "softball", role: "thrown" }]],
    [/baseball|batting|bat speed|swing the bat|tee work/, [{ prop: "baseball_bat", role: "held" }, { prop: "baseball", role: "struck", by: "baseball_bat" }]],
    [/rugby/, [{ prop: "rugby_ball", role: "thrown", hand: "both" }]],
    [/^(?!.*(cricket|lawn|spin|seam|fast bowl)).*\bbowling\b|ten ?pin|\bbowl a strike/, [{ prop: "bowling_ball", role: "thrown" }, { prop: "bowling_lane", role: "station" }]],
    [/field goal|extra point|\bpat kick/, [{ prop: "american_football", role: "kicked", by: "right_foot" }, { prop: "field_goal_posts", role: "station" }]],
    [/sepak|takraw/, [{ prop: "sepak_takraw_ball", role: "kicked", by: "right_foot" }]],
    [/kickball/, [{ prop: "kickball", role: "kicked", by: "right_foot" }]],
    [/football|quarterback|spiral|punt|field goal/, [{ prop: "american_football", role: "thrown" }]],
    [/basketball|free throw|jump shot|layup|lay-up|dribbl.*hoop|hoop/, [{ prop: "basketball", role: "thrown", hand: "both" }, { prop: "basketball_hoop", role: "station" }]],
    [/volleyball|spike|bump|set the ball|dig/, [{ prop: "volleyball", role: "struck", by: "right_hand" }, { prop: "volleyball_net", role: "station" }]],
    [/soccer|football \(soccer\)|futbol|futsal|goal ?keep|goalie|shooting drill|penalty|free kick|corner kick|crossing/, [{ prop: "soccer_ball", role: "kicked", by: "right_foot" }, { prop: "soccer_goal", role: "station" }]],
    [/dodgeball/, [{ prop: "dodgeball", role: "thrown" }]],
    [/boxing|shadowbox|\bjab\b(?! ?-?step)|uppercut|cross punch|hook punch/, [{ prop: "punching_bag", role: "station" }]]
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
    [/^(push_throw|shot_put_glide|shot_put_spin)$/, [{ prop: "shot_put", role: "thrown" }]],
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
    [/^(flutter_kick|dolphin_kick|kickboard_kick)$/, [{ prop: "kickboard", role: "held", hand: "both" }, { prop: "pool", role: "station" }]],
    [/^(start_dive|on_the_blocks|backstroke_start|back_dolphin_kick|kickboard_kick|scuba_frog_kick|scuba_mask_clear|scuba_regulator_recovery|scuba_helicopter_turn|speargun_aim_shot|speargun_load|front_crawl|back_crawl|breaststroke|butterfly_stroke|sidestroke|elementary_backstroke|tread_water|sculling|dog_paddle|survival_float|eggbeater_arms_up|flip_turn|open_turn|streamline|breaststroke_pullout|freestyle_sighting|water_polo_shot|duck_dive)$/, [{ prop: "pool", role: "station" }]],
    [/^(jab|cross|hook|uppercut|body_hook|overhand_punch|two_fist_punch|elbow_strike|knee_strike)$/, [{ prop: "punching_bag", role: "station" }]]
  ];

  // A move that plays a ball always has one: what it uses when neither the words nor another move brought any gear.
  var DEFAULT_GEAR = [
    [/^(goalkeeper_throw|goalkeeper_set)$/, [{ prop: "soccer_ball", role: "thrown" }, { prop: "soccer_goal", role: "station" }]],
    [/^(over_shoulder_catch|high_mark|handoff|center_snap|stiff_arm|carry_ball)$/, [{ prop: "american_football", role: "thrown" }]],
    [/^(scoop_ground_ball|low_scoop|two_hand_catch_high)$/, [{ prop: "baseball", role: "thrown" }]],
    [/^catch$/, [{ prop: "basketball", role: "thrown", hand: "both" }]],
    [/^side_dive$/, [{ prop: "soccer_ball", role: "thrown" }]],
    [/^underhand_toss$/, [{ prop: "softball", role: "thrown" }]], [/^underhand_roll$/, [{ prop: "bocce_ball", role: "thrown" }]],
    [/^water_polo_shot$/, [{ prop: "water_polo_ball", role: "thrown" }, { prop: "water_polo_goal", role: "station" }]],
    [/^handball_pass$/, [{ prop: "handball", role: "thrown" }]], [/^netball_shot$/, [{ prop: "netball", role: "thrown", hand: "both" }, { prop: "netball_post", role: "station" }]],
    [/^roof_kick$/, [{ prop: "sepak_takraw_ball", role: "kicked", by: "right_foot" }]],
    [/^hurley_strike$/, [{ prop: "hurley", role: "held" }, { prop: "sliotar", role: "struck", by: "hurley" }]],
    [/^croquet_swing$/, [{ prop: "croquet_mallet", role: "held" }, { prop: "croquet_ball", role: "struck", by: "croquet_mallet" }]],
    [/^cue_stroke$/, [{ prop: "cue_stick", role: "held" }, { prop: "billiard_ball", role: "struck", by: "cue_stick" }]],
    [/^stick_cradle$/, [{ prop: "lacrosse_stick", role: "held" }, { prop: "lacrosse_ball", role: "struck", by: "lacrosse_stick" }]]
  ];
  // Motions done in the water, and the words that put someone there ("pool" alone may be billiards).
  var SWIMS = /^(artistic_\w+|water_polo_lob|front_crawl_sprint|kickboard_kick|scuba_\w+|speargun_\w+|front_crawl|back_crawl|breaststroke|butterfly_stroke|sidestroke|elementary_backstroke|tread_water|sculling|dog_paddle|survival_float|eggbeater_arms_up|flip_turn|open_turn|streamline|breaststroke_pullout|freestyle_sighting|water_polo_shot|duck_dive|flutter_kick|dolphin_kick|back_dolphin_kick|start_dive|on_the_blocks|backstroke_start|deep_water_start|push_off)$/;
  var IN_WATER = /\bswim(?!\w* move)\w*\b|\bkick ?board|\bin (the|a) pool\b|\bpool (flutter|kick|laps?|workout|sprint)/, ON_LAND = /stretch|warm|dry ?land|\b(run|runs|running|jog\w*|bike|biking|cycl\w*|squats?|push ?-?ups?|sit ?-?ups?|walk\w*)\b/;
  function swims(script) { return motionNames(script).some(function (n) { return SWIMS.test(n); }); }
  // Dives from a board: a pool below, but nobody is swimming yet.
  function dives(script) { return motionNames(script).some(function (n) { return /^(diving_\w+|pike_dive|back_dive)$/.test(n); }); }
  function inWater(t) { return IN_WATER.test(t) && !ON_LAND.test(t); }
  // A swimming request answered with a land exercise (or nothing) gets the swimming move its words mean.
  function swimInstead(t, script) {
    if (!inWater(t) || swims(script)) return script;
    return /dolphin/.test(t) ? "dolphin_kick(times=4)" : /kick|flutter/.test(t) ? "flutter_kick(times=4)" : /back/.test(t) ? "back_crawl(times=2)\nloop" : /breast/.test(t) ? "breaststroke(times=2)\nloop" : "front_crawl(times=2)\nloop";
  }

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
    ["squash", /squash/], ["racquetball", /racquetball/], ["frisbee", /frisbee|ultimate|flying disc/], ["netball", /netball/], ["handball", /handball/], ["water_polo", /water ?polo/], ["soccer", /soccer|futbol|futsal/], ["basketball", /basketball/], ["golf", /golf/], ["baseball", /baseball|softball/],
    ["cricket", /cricket/], ["hockey", /hockey/], ["lacrosse", /lacrosse/], ["volleyball", /volleyball/], ["football", /american football|quarterback|gridiron/],
    ["rugby", /rugby/], ["boxing", /boxing|kickboxing/], ["swimming", /swim/]];
  // The sport a word rule belongs to (from the equipment it adds); null for sport-neutral gear (cones, benches).
  function ruleSport(r) {
    var p = r[1].map(function (e) { return e.prop; }).join(" ");
    if (/table_tennis/.test(p)) return "table_tennis";
    if (/tennis/.test(p)) return "tennis";
    var map = { water_polo: "water_polo", netball: "netball", handball: "handball", racquetball: "racquetball", frisbee: "frisbee", badminton: "badminton", shuttle: "badminton", pickleball: "pickleball", squash: "squash", soccer: "soccer", basketball: "basketball",
      golf: "golf", baseball: "baseball", softball: "baseball", cricket: "cricket", hockey: "hockey", puck: "hockey", lacrosse: "lacrosse",
      volleyball: "volleyball", american_football: "football", rugby: "rugby", punching_bag: "boxing", pool: "swimming", kickboard: "swimming" };
    for (var k in map) if (p.indexOf(k) >= 0) return map[k];
    return null;
  }

  function equipmentFor(text, script) {
    text = courtWords(text);
    var out = [];
    var words = normalizeText(text).text.toLowerCase();
    // A drill written out in sentences that never names its sport: the sport its words say ("puck, top of the circle")
    // is named for the gear, so "backhand" brings no tennis racket and "the shooter strikes" no billiard cue.
    if (words.length > 90 && /[a-z]\.\s+[a-z]/.test(words) && !namedSports(words).length) { var cue = cueSport(words); if (cue && cue[0]) words = cue[0] + " " + words; }
    var says = saysSport(words); if (says) words = says + " " + words;
    // The sports registry (sport-kit.js) knows the gear of every sport beyond the ones the rules below were tuned for.
    var kit = root.CogniKit ? root.CogniKit.kitFor(words, script) : null;
    if (kit && !kit.core) {
      out = kit.equip.filter(function (e) { return e.prop !== "pool"; });
      WORD_RULES.forEach(function (r) { if (r[0].test(words) && !ruleSport(r) && r[1].every(function (e) { return e.role === "station" && /^(cone|hurdle|agility_ladder|mini_hurdle|plyo_box|tire|tackling_dummy|push_sled)$/.test(e.prop); })) addAll(out, r[1]); });
      if (swims(script) || dives(script) && kit.sport === "diving") out.push({ prop: "pool", role: "station", hand: "right", by: "" });
      if (motionNames(script).some(function (n) { return /^(bench_press|box_jump|step_up|pull_up)$/.test(n); })) motionNames(script).forEach(function (n) { MOTION_RULES.forEach(function (r) { if (/pull_up|bench|box/.test(r[0].source) && r[0].test(n)) addAll(out, r[1]); }); });
      return ballByMotion(out, motionNames(script));
    }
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
    // Batting in softball, whatever the words: the bat hits the ball.
    if (motionNames(script).some(function (n) { return /^(level_two_hand_swing|bunt|softball_slap_hit)$/.test(n); })) out.forEach(function (e) { if (/^(softball|baseball)$/.test(e.prop) && e.role === "thrown") { e.role = "struck"; e.by = "baseball_bat"; } });
    if (kit && kit.plays && !out.some(function (e) { return e.role !== "station"; })) addAll(out, kit.equip.filter(function (e) { return e.prop !== "pool"; }));
    // A shot at goal has the goal of its sport to go at.
    if (kit && kit.plays && !out.some(function (e) { return e.role === "station"; }) && motionNames(script).some(function (n) { return /^(instep_kick|drop_punt|\w*_shot|\w*lay_up|dunk)$/.test(n); })) addAll(out, kit.equip.filter(function (e) { return /_goal$|_posts$|_hoop$|_post$/.test(e.prop); }));
    if (!out.some(function (e) { return e.role !== "station"; })) motionNames(script).forEach(function (n) { DEFAULT_GEAR.forEach(function (r) { if (r[0].test(n)) addAll(out, r[1]); }); });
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
    // A bowler has a wicket to bowl at.
    if (motionNames(script).some(function (n) { return /^(straight_arm_bowl|spin_bowl|cricket_fast_bowl)$/.test(n); }) && !out.some(function (e) { return /goal|hoop|lane/.test(e.prop); })) out.push({ prop: "cricket_stumps", role: "station", hand: "right", by: "" });
    // The right club for the shot: a putter on the green, a driver off the tee.
    var club = motionNames(script).indexOf("putt") >= 0 || /\bputt/.test(words) ? "golf_putter" : /\bdriver\b|\bdrive\b|tee shot|off the tee/.test(words) ? "golf_driver" : "";
    if (club) out.forEach(function (e) { if (e.prop === "golf_club") e.prop = club; if (e.by === "golf_club") e.by = club; });
    out = ballByMotion(out, motionNames(script));
    // A goal only for a shot at it: a pass, a faceoff or stick work has none in the way.
    var shooting = /\bsho(o)?t|\bscor|\bgoal|snipe|top (shelf|corner|bins?)/.test(words) && !/\bpass/.test(words) || motionNames(script).some(function (n) { return /^(wrist_shot|two_hand_ground_strike|overhead_two_hand_strike|hockey_slap_shot|hockey_one_timer|lacrosse_overhand_shot|field_hockey_drag_flick)$/.test(n); }) && !/\bpass|clear|cradl|face ?off/.test(words);
    if (kit && kit.sport === "field_hockey") out.forEach(function (e) { if (e.prop === "hockey_goal") e.prop = "wide_goal"; });
    if (!shooting) out = out.filter(function (e) { return !/^(hockey|lacrosse|wide)_goal$/.test(e.prop); });
    // No pool around an exercise done on land ("flutter kicks" on a mat, a streamline stretch).
    if (motionNames(script).length && !swims(script) && !out.some(function (e) { return e.prop === "water_polo_ball"; })) out = out.filter(function (e) { return !/^(pool|kickboard|pull_buoy)$/.test(e.prop); });
    if (delivering) out = out.filter(function (e) { return !/_bat$/.test(e.prop); }).map(function (e) {
      return /^(baseball|softball|cricket_ball)$/.test(e.prop) ? { prop: e.prop, role: "thrown" } : e;
    });
    return out;
  }
  // What the body does decides what happens to the ball: a header is struck by the head, a rebound is caught, a
  // ball carrier holds it, and a drill that never touches it (a split step, a slide, a stance) has no ball at all.
  var SPORT_BALL = /^(basketball|soccer_ball|american_football|rugby_ball|volleyball|baseball|softball|cricket_ball|tennis_ball|shuttlecock|pickleball|squash_ball|racquetball|table_tennis_ball|hockey_puck|field_hockey_ball|lacrosse_ball|sliotar|golf_ball)$/;
  var ACTS = {
    head: /^(head_strike|soccer_diving_header)$/,
    kick: /^(instep_kick|inside_foot_kick|outside_foot_flick|chip_kick|side_volley_kick|bicycle_kick|punt_kick|drop_punt|roof_kick|afl_torpedo_punt|afl_snap_goal|rugby_grubber|gaelic_point_kick|soccer_rabona|sepak_takraw_inside_kick)$/,
    feet: /^(foot_dribble|step_over|foot_trap|drag_back_turn|juggle_ball|solo_toe_tap|block_tackle|slide_tackle)$/,
    block: /^arms_up_block$/,
    hands: /^(forearm_platform|overhead_two_hand_set|volleyball_pancake)$/,
    "catch": /^(catch|scoop_ground_ball|two_hand_catch_high|over_shoulder_catch|low_scoop|side_dive|alley_oop_catch|high_mark|goalkeeper_throw|ultimate_layout|rugby_lineout_jump)$/,
    carry: /^(ball_carry|ball_hold_hip|carry_ball|stiff_arm|play_the_ball|raid_touch|rugby_dive_try)$/,
    play: /^(overhand_throw|chest_pass|bounce_pass|hook_shot|fadeaway_jump|running_lay_up|dunk|one_hand_set_shot|hand_dribble|crossover_dribble|between_legs_dribble|behind_back_dribble|pump_fake|two_hand_side_pass|two_hand_overhead_throw|underhand_serve|underhand_toss|overhead_arm_strike|jumping_overhead_serve|windmill_throw|straight_arm_bowl|spin_bowl|handoff|center_snap|push_throw|dodge_ball_throw|medicine_ball_rotational_throw|water_polo_shot|handball_pass|netball_shot|long_arm_throw|sidearm_flick_throw|underhand_roll|wall_ball|overhead_slam|wheelchair_shot|afl_handball|gaelic_fist_pass|handball_jump_shot|handball_dive_shot|water_polo_lob|volleyball_jump_serve|roundnet_spike|pelota_basket_throw|korfball_penalty|goalball_throw|tchoukball_throw|netball_lean_pass|bowling_hook_release|frisbee_hammer_throw|backhand_disc_throw|disc_golf_drive|petanque_throw|lawn_bowl_delivery|axe_throw|baseball_pitch_slider|cricket_fast_bowl|weight_over_bar|shot_put_spin|shot_put_glide|discus_spin|dart_throw|bowling_stance_approach)$/,
    swing: /^(forehand_swing|two_hand_backhand|one_hand_backhand|slice_backhand|punch_volley|backhand_block|drop_shot|lob_shot|level_two_hand_swing|bunt|forward_defense|sweep_shot|vertical_two_hand_swing|low_two_hand_swing|chip_swing|putt|wrist_shot|two_hand_ground_strike|stickhandling|backhand_stick_pass|reverse_stick|saucer_pass|push_pass|overhead_two_hand_strike|hurley_strike|stick_cradle|croquet_swing|cue_stroke|polo_forehand|polo_backhand|polo_nearside|wheelchair_forehand|pickleball_dink|pickleball_third_shot_drop|pickleball_speed_up|pickleball_erne|padel_bandeja|padel_vibora|padel_back_wall|table_tennis_loop|table_tennis_backhand_flick|table_tennis_chop|table_tennis_serve|badminton_jump_smash|badminton_net_shot|badminton_backhand_clear|squash_boast|cricket_cover_drive|cricket_pull_shot|cricket_sweep|cricket_square_cut|cricket_scoop|softball_slap_hit|field_hockey_drag_flick|hockey_slap_shot|hockey_one_timer|lacrosse_overhand_shot|golf_bunker_shot)$/
  };
  // Balls and other things to throw that come with the registry's sports.
  function sportBall(id) { return SPORT_BALL.test(id) || !!(root.CogniGear && root.CogniGear.PROPS.some(function (p) { return p.id === id && p.kind !== "Implement"; })) || /^(futsal_ball|kickball|sepak_takraw_ball|wiffle_ball|bocce_ball|cornhole_bag|horseshoe|croquet_ball|billiard_ball)$/.test(id); }
  function ballByMotion(out, names) {
    function does(k) { return names.some(function (n) { return ACTS[k].test(n); }); }
    if (!names.length) return out;
    // Fielding and throwing are done without the bat.
    if ((does("catch") || does("play")) && !does("swing")) out = out.filter(function (e) { return !/_bat$/.test(e.prop); }).map(function (e) {
      return /_bat$/.test(e.by) ? { prop: e.prop, role: does("catch") && !does("play") ? "caught" : "thrown", hand: "right", by: "" } : e;
    });
    return out.map(function (e) {
      if (!sportBall(e.prop) || e.role === "held" || e.role === "station") return e;
      var implement = PropStrikers[e.by];
      if (implement) return does("swing") || does("play") || does("hands") ? e : does("catch") ? { prop: e.prop, role: "caught", hand: "right", by: "" } : null;
      if (does("kick") && !(does("play") && e.role === "thrown")) return { prop: e.prop, role: "kicked", hand: "right", by: "right_foot" };
      if (does("head")) return { prop: e.prop, role: "struck", hand: "right", by: "head" };
      if (does("play")) return /^(volleyball|beach_volleyball|fistball|roundnet_ball)$/.test(e.prop) ? { prop: e.prop, role: "struck", hand: "right", by: "right_hand" } : e.role === "kicked" ? { prop: e.prop, role: "thrown", hand: "both", by: "" } : e;
      if (does("hands") || does("block")) return { prop: e.prop, role: "struck", hand: "both", by: "hands" };
      if (does("feet")) return { prop: e.prop, role: "at_feet", hand: "right", by: "right_foot" };
      if (does("catch")) return { prop: e.prop, role: "caught", hand: "both", by: "" };
      if (does("carry")) return { prop: e.prop, role: "held", hand: "right", by: "" };
      return null;
    }).filter(Boolean);
  }
  var PropStrikers = { polo_mallet: 1, gateball_mallet: 1, lawn_mallet: 1, padel_racket: 1, beach_tennis_paddle: 1, platform_paddle: 1, paddleball_paddle: 1, floorball_stick: 1, bandy_stick: 1, ringette_stick: 1, shinty_caman: 1, roller_hockey_stick: 1, underwater_stick: 1, pelota_bat: 1, rounders_bat: 1, lapta_bat: 1, tennis_racket: 1, badminton_racket: 1, baseball_bat: 1, cricket_bat: 1, golf_club: 1, hockey_stick: 1, table_tennis_paddle: 1, pickleball_paddle: 1, squash_racket: 1, racquetball_racket: 1, lacrosse_stick: 1, field_hockey_stick: 1, hurley: 1, croquet_mallet: 1, cue_stick: 1, softball_bat: 1, golf_driver: 1, golf_putter: 1 };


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
    // Everyday English of a written drill: "come" is not "cone", "link" not "dink", "unrack" not "track".
    "come comes coming came go goes going went get gets getting got make makes making made take takes taking took give gives " +
    "keep keeps keeping kept let lets put puts set sets setting stay stays stand stands standing sit sits sitting lie lies lying " +
    "link links linked linking unrack rack racks racked unracked lower lowers lowering lowered raise raises raised lift lifts lifted " +
    "press presses pressed pull pulls pulled push pushes pushed hold holds holding held grip grips grab grabs reach reaches reached " +
    "begin begins start starts started finish finishes finished end ends ended repeat repeats repeated rest rests reset resets " +
    "bring brings brought turn turns turned twist twists rotate rotates rotation open opens close closes closed load loads loaded " +
    "drive drives driving drove explode explodes rise rises rising gradually slowly quickly fully gently softly firmly smoothly " +
    "read reads reading react reacts watch watches look looks looking face faces facing toward towards away behind beside between " +
    "above below over under through around along across against after before during while until each every both either other " +
    "same next last first second third half full whole quarter straight bent tight loose flat level square parallel steady " +
    "right left forward backward backwards sideways inward outward upward downward upright downhill uphill upfield downfield " +
    "shoulder shoulders elbow elbows wrist wrists hand hands finger fingers arm arms hip hips knee knees ankle ankles leg legs " +
    "body chest back spine neck head chin eyes core waist thigh thighs shin shins heel heels toes sole palm palms " +
    "partner coach feeder opponent teammate player players target targets marker markers spot spots mark wall floor ground " +
    "gradual explosive explosively powerful powerfully strong strongly light lightly quick fast slow short long small big " +
    "minute minutes second seconds round rounds rep reps set sets interval intervals pattern patterns sequence station " +
    "receive receives catch catches tuck tucks hike hikes swing swings stride strides step steps hop hops bound bounds " +
    "land lands landing lands soft balance control focus breathe breath breathing exhale inhale relax brace engage squeeze " +
    "shadow shadows mirror mirrors read slip slips weave weaves angle angles pivot pivots plant plants shift shifts " +
    "zone line lines lane lanes court field pitch ring mat bench bar plate cone cones tee pole poles skis blocks " +
    "until without within once twice again also just only still even very much more less most least " +
    "lead leads trail trails rear front side sides top bottom middle center centre corner edge base " +
    "high highest low lowest far near close closer deep shallow wide narrow tall " +
    "funnel funnels gather gathers absorb absorbs cushion cushions follow follows snap snaps whip whips flick flicks " +
    "check checks scan scans call calls signal signals point points sprint sprints jog jogs walk walks skip skips " +
    "glide glides kick kicks break breaks breakout dolphin flip glide off onto upon about " +
    "slope slopes hill hills downhill gate gates turn turns stop stops " +
    "intercept intercepts return returns away upfield tuck tucks " +
    "dig digs setter hitter hitters spike block blocks blocker " +
    "reset resets recover recovers recovery jab jabs cross crosses hook hooks uppercut uppercuts guard guards " +
    "goblet kettlebell kettlebells dumbbell dumbbells barbell barbells " +
    "glass rebound rebounds miss misses kick-out drive drives " +
    "shooter shooters striker strikers passer passers receiver receivers defender defenders attacker attackers " +
    "server servers returner hitter batter batters fielder fielders catcher bowler bowlers runner runners jumper jumpers " +
    "thrower throwers blocker blockers tackler goalie keeper keepers winger wingers center centre forward forwards guard " +
    // Real sports words the corrector must never "fix" (shoot is not shot, post is not pose).
    "shoot shoots shooting post posts far near line lines corner corners cone cones recover recovery approach drop drops " +
    "yard yards meter meters metre metres foot feet inch inches mile miles low high top bottom bins upper lower middle centre center " +
    "cross court down across inside outside wide narrow deep shallow chip lob drive driven curl curve bend spin top topspin " +
    "backspin slice fade fades draw draws hook hooks curl curls curve curves bend bends bins bin shelf snipe dink drop lob loft lofted skip skims grounder grounders liner homer crow hop iron wood wedge driver corner post upper lower inside outside knuckle power soft gentle placed finesse target goal net wall keeper defender defenders partner teammate " +
    "quarterback receiver catcher pitcher batter striker winger guard forward center point baseman basemen shortstop outfielder infielder hitter " +
    "my me i we you he she they them up down out over under off back side front left right hand hands foot feet leg legs " +
    "arm arms body head ball fast slow quick good great perfect proper basic simple easy hard short long one two three " +
    "first second step steps rep reps set sets time times player athlete coach drill practice training form technique " +
    "position while after before around through again then and or not no yes show make doing using use " +
    "hold keep hit hits ready return contact power turn walk run follow toward towards across low high wall open close " +
    "stance weight shift rotate rotation hips hip shoulder shoulders knee knees elbow elbows wrist extend reach land " +
    "landing balance plant approach finish end start against partner net court field line base aim target toss release " +
    "explosive push pull speed spin knuckle strong weak dominant opposite each both other ground air floor wide narrow " +
    "behind across full half small big more less from into onto upper lower").split(/\s+/);
  // Everyday English ("past", "though", "list", "year"): real words, never "corrected" into a move word ("shot past the
  // goalie" became "pass the goalie", a passing drill with no goal). routing.mjs checks every one stays as typed.
  var ENGLISH = (
    "cutter cutters handler handlers rusher rushers tosser sweeper slot slots tandem punter punters remise flunge past fast last cast mast vast east west north south post most host lost cost hold fold told bold cold gold " +
    "mold fall wall tall hall call small bush rush side wide ride hide tide line fine mine nine pine wine burn " +
    "earn learn spun span slip slap snap stomp stamp tip tap tag bag big dig fig jig rig wig pit sit hit kit fit " +
    "lit wit bit pat cat fat hat mat rat sat vat bet get jet let met net pet set wet yet bed fed led red wed lead " +
    "read head dead bead feed need seed weed deed reed heel feel peel reel steel wheel knee free tree three flee " +
    "glee near rear dear fear gear hear year clear spear pack rack sack tack lack black track stack crack attack " +
    "land band sand stand grand brand plant slant chant aim farm harm warm swarm form norm storm born corn horn " +
    "torn worn sworn more core bore pore sore wore tore score shore store snore door poor pour four tour hour sour " +
    "flour our out shout about spout scout bout pout round sound bound found hound mound pound wound ground down " +
    "town gown crown brown frown drown own blown flown grown shown thrown low bow row tow mow sow slow flow glow " +
    "grow know snow show throw below elbow pillow follow hollow shallow narrow arrow barrow marrow sway stay play " +
    "clay day hay lay may pay ray say way tray pray gray grey fray spray stray rest best test nest pest jest vest " +
    "zest crest quest guest fist list mist twist hips lips tips dips rips sips ships chips grips trips whips flips " +
    "clips slips strips once twice again when than they them these those there where here over under above after " +
    "before beside between through along around against toward towards within without while until since though " +
    "although because every either neither another same different first second third next hard high long short " +
    "quick light heavy loose tight open close early late lean bend lift raise reach drag swing toss a across act " +
    "actually add afternoon age ago agree ahead air all allow almost alone already also always am among amount and " +
    "angle angry animal answer any anyone anything anyway apart appear apply area argue arm army arrive art as ask " +
    "asleep at attempt avoid awake aware away awful baby bad balance bank base basic bath battle be beat beautiful " +
    "became become been begin behaviour behavior being believe belong beneath benefit better beyond bird birth " +
    "bite bitter blame blank blind block blood blow blue board boat body bone book boot border bored boring borrow " +
    "boss both bother bottle bottom bought bowl box boy brain branch brave bread breath breathe brick bridge brief " +
    "bright bring broad broke broken brother brought brush build built burst bus busy but buy by cake calm came " +
    "camp can cannot cap capital car card care careful carry case catch caught cause cell centre center certain " +
    "chair chance change chapter charge cheap check cheek cheese child choice choose chose chosen church circle " +
    "city claim class clean clever climb clock clothes cloud club coach coast coat code coffee coin collect " +
    "college colour color come comfort common company compare complete computer concern condition consider contain " +
    "content continue control cook cool copy corner correct could count country couple course court cover crazy " +
    "create crew crowd cry cup curl current curve cut cycle damage dance danger dark date daughter deal death " +
    "decide decision deep defeat degree delay deliver demand depend describe desert design desk detail develop did " +
    "die diet difference difficult dinner direct direction dirt dirty discover discuss dish distance divide do " +
    "doctor does dog doing done double doubt dozen draw dream dress drink driver dry due during dust duty each ear " +
    "easy eat edge effect effort egg eight eighth eleven else empty end enemy energy engine enjoy enough enter " +
    "entire equal error escape even evening event ever everyone everything exact example except exercise exist " +
    "expect expensive experience explain express extra eye face fact fail fair faith false familiar family famous " +
    "far father fault favourite favorite feather few field fifth fight figure fill film final find finger finish " +
    "fire firm fish five fix flag flat flight float fly focus food foot for force forest forget forward fresh " +
    "friend from front fruit full fun funny future gain game garden gate gave general gentle girl give given glad " +
    "glass go goes going gone good got great green grew group guess guide had hair half happen happy hate have he " +
    "health heart heat height held help her him his hobby hole home honest hope horse hot house how however huge " +
    "human hundred hungry hurt husband ice idea if ill image imagine important improve in include increase indeed " +
    "inside instead interest into iron is island issue it item its itself job join joint joke journey judge juice " +
    "jump just keen keep kept key kid kill kind king kiss kitchen knew knife knock label lady lake language large " +
    "laugh law layer lazy leader leaf least leave left leg less lesson letter level lie life like likely limit lip " +
    "listen little live load local lock lonely look lose loss lot loud love luck lunch machine made main major " +
    "make male man many map mark market match matter meal mean measure meat meet member memory mention message " +
    "metal method middle might mile milk mind minute mirror miss mistake mix model moment money month moon morning " +
    "mother motion mountain mouth move much music must my name nation nature neck neighbour never new news nice " +
    "night no nobody noise none nor normal nose not note nothing notice now number object ocean odd of off offer " +
    "office often oil old on one only onto opinion order ordinary organise original other ought outside oven page " +
    "pain paint pair palm paper parent park part partner party pass path pattern pause peace pen pencil people per " +
    "perfect perhaps period person phone pick picture piece pink place plan plate please plenty pocket point " +
    "police pool position possible pot power practice practise prepare present press pretty prevent price print " +
    "prize problem produce promise proper protect proud prove provide public pull pure purple purpose put quarter " +
    "question quiet quite race rain rarely rate rather raw ready real reason receive recent record recover reduce " +
    "region relax release remain remember remove repeat reply report require respect result return rich right ring " +
    "rise risk river road rock role roll roof room rope rough rule run safe salt save scale school sea season seat " +
    "secret see seem seen sell send sense serious serve several shake shape share sharp she shift shine shirt shoe " +
    "shop shoulder shut sick sign silent silly silver simple sing single sister size skill skin sky sleep slight " +
    "smile smooth so soft some someone something sometimes son song soon sort soul source space speak special " +
    "speed spend spirit split spot spread spring square stage stair star start state station steady stick still " +
    "stone straight strange street stress stretch strike string strong student study stuff style subject succeed " +
    "success such sudden sugar suit summer sun supply support sure surface surprise sweet swim system table tail " +
    "take talk task taste tea teach team tear tell ten tend term thank the theory thick thin thing think thirsty " +
    "this thought thousand threw thumb tie till time tiny tired to today toe together tomorrow tone tongue tonight " +
    "too took tool tooth total touch towel tower trade train travel treat trick trouble true trust truth try tube " +
    "twelve twenty two type ugly uncle understand unit up upon upset us use useful usual valley value very view " +
    "village visit voice vote wait wake walk want war wash waste watch water wave we weak wear weather week weight " +
    "welcome well went were what whatever which white who whole why wife will win wind window wing winter wire " +
    "wise wish with woman wonder wood word work world worry worse worst would write wrong yard yellow yes " +
    "yesterday you young").split(/\s+/);
  COMMON = COMMON.concat(ENGLISH);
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

  var knownWords = null;
  var sportWords = null;
  function known(lw) {
    if (!sportWords && root.CogniKit && root.CogniSports) sportWords = root.CogniKit.vocabulary();
    if (sportWords && sportWords[lw]) return true;
    if (!knownWords) {
      if (!root.CogniPhrases) return false;
      knownWords = { script: 1 };
      root.CogniPhrases.recipes.forEach(function (r) { (r[0] + " " + r[1]).toLowerCase().split(/[^a-z]+/).forEach(function (w) { knownWords[w] = 1; }); });
      root.CogniPhrases.aliases.forEach(function (a) { a[0].toLowerCase().split(/[^a-z]+/).forEach(function (w) { knownWords[w] = 1; }); });
    }
    return !!knownWords[lw];
  }
  function correctWord(w) {
    var lw = w.toLowerCase();
    if (known(lw)) return w;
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
    out = out.replace(/\bsynch?ro(ni[sz]ed)?[ -]*(swim(ming|mer|mers)?)\b/gi, "artistic $2");
    out = out.replace(/^\s*run(ning)? (a )?(fast )?sprints?\s*$/gi, "sprint");
    return { text: out, changes: changes };
  }

  // ------------------------------------------------------------------------------------------------
  // Local skill resolver: when the AI planner is unavailable (no answer, time-out, a plain stance back) the
  // request's sport and skill words still pick the right motion from the library. First match wins.
  var INTENTS = [
    // specific drills first, so a broad sport word below cannot take them
    [/box jump/, [[/./, "box_jump"]]],
    [/\bdive (to )?(your |the )?(left|right)\b|\bdiving save\b/, [[/./, "goalkeeper_set(hold=0.4)\nside_dive"]]],
    [/\bsalute\b/, [[/fenc|en garde/, "fencing_salute"], [/./, "salute"]]], [/\bhalf turn\b|\bpivot turn\b/, [[/./, "pivot_turn"]]],
    [/fenc|en garde/, [[/en garde|guard|stance/, "en_garde"]]],
    [/hockey/, [[/slap/, "stance(width=wide, depth=0.5) + two_hand_ground_strike"]]],
    [/softball/, [[/pitch|windmill/, "windmill_throw"]]], [/windmill pitch/, [[/./, "windmill_throw"]]],
    [/dodge ?ball/, [[/./, "dodge_ball_throw"]]], [/sidearm|side arm/, [[/./, "sidearm_flick_throw"]]],
    [/underhand toss|underhand throw/, [[/./, "underhand_toss"]]], [/bocce|roll the ball/, [[/./, "underhand_roll"]]], [/ten ?pin|^(?!.*cricket).*\bbowl(ing)?\b/, [[/./, "bowling_stance_approach"]]],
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
    [/table tennis/, [[/backhand|block/, "stance(depth=0.3) + backhand_block"], [/serve/, "stance(depth=0.3) + underhand_serve"], [/./, "stance(width=wide, depth=0.4) + forehand_swing"]]],
    [/badminton/, [[/smash|overhead|clear/, "stance(width=wide, depth=0.3) + overhead_arm_strike"], [/./, "stance(width=wide, depth=0.4) + forehand_swing"]]],
    [/pickleball|squash|racquetball/, [[/backhand/, "stance(width=wide, depth=0.4) + one_hand_backhand"], [/volley|dink/, "stance(depth=0.3) + punch_volley"], [/./, "stance(width=wide, depth=0.4) + forehand_swing"]]],
    [/tennis/, [[/one ?hand(ed)? backhand/, "stance(width=wide, depth=0.4) + one_hand_backhand"], [/backhand/, "stance(width=wide, depth=0.4) + two_hand_backhand"], [/volley/, "stance(depth=0.3) + punch_volley"], [/serve|overhead|smash/, "stance(width=wide, depth=0.3) + overhead_arm_strike"], [/./, "stance(width=wide, depth=0.4) + forehand_swing"]]],
    [/basketball|hoop|free throw|jump shot|layup/, [[/chest pass|pass/, "stance(depth=0.3) + chest_pass"], [/lay ?-?up/, "running_lay_up"], [/dunk/, "dunk"], [/hook/, "hook_shot"], [/fade/, "fadeaway_jump"], [/./, "stance(depth=0.3) + one_hand_set_shot"]]],
    [/soccer|futbol|football \(soccer\)|penalty|free kick|corner kick|goal/, [[/pass|inside/, "inside_foot_kick"], [/./, "instep_kick"]]],
    [/golf/, [[/\bput/, "stance(width=normal, depth=0.2) + putt"], [/chip/, "chip_swing"], [/./, "stance(width=wide, depth=0.2) + low_two_hand_swing"]]],
    [/baseball|softball/, [[/bunt/, "bunt"], [/pitch|throw/, "stride_step + overhand_throw(delay=0.2)"], [/./, "stance(width=wide, depth=0.3) + level_two_hand_swing"]]],
    [/cricket/, [[/spin/, "spin_bowl"], [/bowl/, "run(pace=run, times=2)\nstraight_arm_bowl"], [/defen/, "forward_defense"], [/pull|hook/, "cricket_pull_shot"], [/./, "cricket_cover_drive"]]],
    [/hockey/, [[/./, "stance(width=wide, depth=0.5) + wrist_shot"]]],
    [/lacrosse/, [[/cradle/, "stick_cradle"], [/./, "overhead_two_hand_strike"]]],
    [/volleyball/, [[/dig|bump|pass|forearm/, "forearm_platform"], [/serve/, "stance(depth=0.2) + underhand_serve"], [/spike|attack|hit|kill/, "stride_step + jump(height=high) + overhead_arm_strike"], [/./, "stance(depth=0.3) + overhead_two_hand_set"]]],
    [/box|jab|punch|uppercut/, [[/uppercut/, "fighting_stance + guard + uppercut"], [/./, "fighting_stance + guard + jab x2"]]],
    [/football|quarterback|spiral|punt/, [[/punt/, "punt_kick"], [/./, "stride_step + overhand_throw(delay=0.2)"]]],
    [/long jump|broad jump/, [[/standing|broad/, "broad_jump"], [/./, "run(pace=sprint, times=3)\nlong_jump"]]], [/triple jump/, [[/./, "run(pace=sprint, times=3)\ntriple_jump"]]], [/high jump/, [[/./, "run(pace=run, times=2)\njump(height=high)"]]],
    [/javelin/, [[/standing/, "long_arm_throw"], [/./, "run(pace=run, times=2)\nlong_arm_throw"]]], [/discus/, [[/./, "discus_spin"]]], [/hammer throw/, [[/./, "hammer_throw"]]],
    [/rugby/, [[/./, "stance(depth=0.3) + two_hand_side_pass"]]],
    [/medicine ball|med ball|slam ball|wall ball/, [[/wall/, "wall_ball"], [/rotat|twist|side/, "medicine_ball_rotational_throw"], [/./, "overhead_slam"]]],
    [/deadlift/, [[/trap/, "trap_bar_deadlift"], [/./, "deadlift"]]], [/bench press/, [[/./, "bench_press"]]], [/pull ?-?up/, [[/./, "pull_up"]]],
    [/jump rope|skipping rope/, [[/./, "jump_rope"]]], [/box jump/, [[/./, "box_jump"]]], [/tire flip/, [[/./, "tire_flip"]]], [/fencing|lunge with (a )?foil/, [[/./, "fencing_lunge"]]], [/shot put/, [[/./, "stance(depth=0.3) + push_throw"]]],
    [/frisbee|disc/, [[/./, "backhand_disc_throw"]]], [/archery|bow/, [[/./, "archery_shot"]]], [/dart/, [[/./, "dart_throw"]]],
    [/kick ?-?board/, [[/./, "kickboard_kick(times=4)"]]],
    [/flutter/, [[/./, "flutter_kick(times=2)"]]],
    [/\bintercept(s|ing|ion)?\b/, [[/./, "jump + two_hand_catch_high(delay=0.3)"]]],
    [/\b(unrack|lower (the bar|it)[^.;]* to (your|the) chest|press (the bar|it) (back )?up)\b/, [[/./, "bench_press"]]],
    [/squat/, [[/\b(back|barbell|bar|weighted|loaded|heavy|high bar|low bar)\b/, "back_squat"], [/./, "squat"]]], [/curl/, [[/./, "stand + biceps_curl(times=2)"]]], [/kettlebell/, [[/./, "kettlebell_swing(times=2)"]]],
    [/sprint/, [[/./, "run(pace=sprint, times=2)\nloop"]]], [/jog|run/, [[/./, "run(pace=jog, times=2)\nloop"]]]
  ];
  function fromIntents(t, list) {
    for (var i = 0; i < list.length; i++) {
      if (!list[i][0].test(t)) continue;
      var opts = list[i][1];
      for (var j = 0; j < opts.length; j++) if (opts[j][0].test(t)) return typeof opts[j][1] === "function" ? opts[j][1](t) : opts[j][1];
    }
    return null;
  }
  // A run to a place (the cone, the line, the far end): running at the pace said, never out of sprint blocks; as many
  // strides as the distance said (a stride cycle covers about 1.9 m at speed), 3 when none is said.
  var TO_PLACE = /^(?:then |and )?(sprint|run|jog|dash|race|hustle)s?(?: hard| fast| flat out)?(?: (?:out|up|down|forward))?(?: (\d+(?:\.\d+)?) ?(yards?|yds?|meters?|metres?|m)\b)?(?: (?:to|towards?|up to) (?:the |a |your )?(?:cone|line|marker|wall|baseline|end ?line|sideline|half ?way line|halfway line|far end|other end|net|hoop|post|goal|ball|partner|coach|flag|corner)s?\b(?: (?:\d+ (?:yards?|meters?|m) )?(?:away|out))?)$/;
  function toPlaceScript(t) {
    var m = TO_PLACE.exec(t); if (!m || !m[2] && !/ to | towards? /.test(" " + t + " ")) return null;
    var pace = /jog/.test(m[1]) ? "jog" : /run/.test(m[1]) ? "run" : "sprint", d = m[2] ? +m[2] * (/^y/.test(m[3]) ? 0.9144 : 1) : null;
    var dm = /(\d+(?:\.\d+)?) ?(yards?|meters?|m)\b (?:away|out)/.exec(t); if (!d && dm) d = +dm[1] * (/^y/.test(dm[2]) ? 0.9144 : 1);
    return "run(pace=" + pace + ", times=" + (d ? Math.max(2, Math.min(12, Math.round(d / 1.9))) : 3) + ")";
  }
  // A cone weave: one cut at each cone, as many cones as the words say (4 when they do not say), left and right in turn.
  var COUNT_WORDS = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
  function weaveScript(t) {
    var m = /\b(\d+|two|three|four|five|six|seven|eight|nine|ten) cones?\b/.exec(t), n = m ? (COUNT_WORDS[m[1]] || +m[1]) : 4;
    n = Math.max(2, Math.min(10, n || 4));
    var out = ["run(pace=run, times=1)"];
    for (var i = 0; i < n; i++) { if (i) out.push("run(pace=run, times=1)"); out.push(i % 2 ? "cutting_step" : "cutting_step(side=left)"); }   // a stride between cones
    return out.join("\n");
  }
  // Skills whose script was tuned with the ball, the run-up or the net: these win over the database's phrases.
  var TUNED = [
    [/long jump|broad jump|triple jump|high jump|javelin|discus|lacrosse (shot|shoot|pass)|box jump/, null],
    [/badminton/, [[/backhand/, "stance(width=wide, depth=0.4) + one_hand_backhand"]]],
    [/rugby/, [[/conversion|place kick|penalty|goal/, "instep_kick"]]],
    [/rugby|gaelic|aussie/, [[/kick|punt/, "run(times=1)\npunt_kick"]]],
    [/soccer|futsal|goal(keeper|ie)/, [[/goal(keeper|ie)?.*\b(save|dive|stop)|\b(save|dive).*goal(keeper|ie)/, "goalkeeper_set(hold=0.4)\nside_dive"]]],
    [/juggl|keep(y|ie|ing)?[ -]?(it )?up/, [[/./, "juggle_ball(times=4)"]]],
    [/kickball/, [[/./, "run(times=1)\ninstep_kick"]]],
    [/^(swimming|swim|swimmer|swim laps)$/, [[/./, "front_crawl(times=2)\nloop"]]],
    [/finish/, [[/striker|forward|soccer|football/, "run(times=1)\ninstep_kick"]]],
    // A table tennis serve is a short stroke behind the table, never an overhead tennis serve.
    [/table tennis/, [[/forehand serv|serv\w* (with )?(a |the )?forehand/, "stance(width=wide, depth=0.5) + forehand_swing"], [/serv(e|es|ing)\b/, "stance(width=wide, depth=0.5) + backhand_block"]]],
    [/volleyball/, [[/spike|attack|kill/, "stride_step + jump(height=high) + overhead_arm_strike"]]],
    [/basketball|hoop/, [[/dunk/, "dunk"], [/\bcatch(ing)?( the ball| a pass)?$/, "stance(depth=0.3) + catch"]]],
    [/softball|windmill/, [[/pitch|windmill/, "stance(depth=0.3) + windmill_throw"]]],
    [/baseball|softball|\bhitter\b|\bbatter\b|curve ?ball|fast ?ball|change ?-?up|knuckle ?ball|slider|grounder|field (a|the) ground/, [[/\b(hit|hits|hitting|swing|swinging|bat|batting)\b|home ?run|line ?drive/, "stance(width=wide, depth=0.3) + level_two_hand_swing"],
      [/ground ?ball|grounder/, "low_scoop"], [/fly ?ball|pop ?(fly|up)/, "two_hand_catch_high"]]],
    [/chest (trap|control)|trap\w* (it |the ball )?(on|with) (the |your )?chest/, [[/./, "chest_trap"]]],
    [/thigh (trap|control)/, [[/./, "thigh_trap"]]],
    [/hurdle/, [[/trail/, "hurdle_trail_leg"], [/./, "run(times=2)\nhurdle_step\nrun(times=1)"]]],
    [/archery|\bbow and arrow/, [[/release|loose|shoot|shot|fire/, "archery_shot"], [/draw|aim/, "archery_draw(hold=2)"], [/./, "archery_shot"]]],
    [/^push ?-?ups?$/, [[/./, "push_up(times=2)"]]],
    [/face ?-?off/, [[/./, "faceoff(hold=1)"]]],
    [/\b(three|3) ?-?point(er|ers)?\b(?! stance)/, [[/./, "jump + one_hand_set_shot(delay=0.35)"]]],
    // (these few come before a sport's own moves: see FIRST)
    [/\b(in (the )?goal|goalkeeper|goalie|keeper)\b[^.;]*\b(set|ready) position\b|\b(set|ready) position\b[^.;]*\b(in (the )?goal|goalkeeper|goalie|keeper)\b/, [[/./, "goalkeeper_set(hold=1)"]]],
    // Weaving through a line of cones: running, cutting one way then the other (the cones are put at the cuts).
    [/\b(weave|zig ?zag|slalom)\b.*\bcones?\b|\bcone (weave|slalom|zig ?zag)\b|\bweave (through|between|around)\b/, [[/^(?!.*\b(ski|canoe|kayak|water)\b)/, weaveScript]]],
    // A pull-up jumper is a jump shot off the dribble, not a pull-up on a bar.
    [/\bpull[- ]?ups? (?:for (?:a |the )?)?(?:jumper|jump shot|j|three|3)\b|\bpull[- ]?up (?:jumper|jump shot|three)\b/, [[/./, "jump + one_hand_set_shot(delay=0.35)"]]],
    // A dash is a sprint over that distance.
    [TO_PLACE, [[/./, toPlaceScript]]],
    [/\b(?:\d+|forty|fifty|sixty|hundred)[- ]?(?:yard|yd|y|m|meter|metre)s?[- ]dash\b|^(?:run |do )?(?:a |the )?dash$/, [[/./, "sprint_start\nrun(pace=sprint, times=3)"]]],
    // A keeper's save: set, then dive to the side said.
    [/\b(?:dive|diving|dives) to (?:save|stop)\b|\bsave (?:a|the) (?:shot|ball|penalty)\b|\bmake (?:a|the) save\b/, [[/\bleft\b/, "goalkeeper_set(hold=0.4)\nside_dive(side=left)"], [/./, "goalkeeper_set(hold=0.4)\nside_dive"]]],
    // Touching the cone or line at a turn ("sprint to the cone, touch it, and sprint back"): a bend and touch, not a ball touch.
    [/^(?:[a-z]+ )?(?:and )?(?:touch|tag|tap) (?:it|the (?:cone|line|marker|ground|floor|wall))(?: with (?:your|the) hand)?$/, [[/./, "shuttle_touch"]]],
    // A bare "pass" is a ball pass (the ballet passe is said with its accent or with ballet), two hands at the chest.
    [/^(?:make a |throw a |a )?pass(?:es)?(?: (?:it|the ball))?$/, [[/./, "stance(depth=0.3) + chest_pass"]]],
    [/floater|tear ?drop shot/, [[/^(?!.*(surf|wave|skate|board)).*/, "run(pace=run, times=1)\njump + one_hand_set_shot(delay=0.2)"]]],
    [/bicycle (kick|kik|kic)|overhead kick/, [[/./, "bicycle_kick"]]],
    [/(goalie|goalkeeper|keeper) punch|punch (the ball )?clear/, [[/./, "goalkeeper_set(hold=0.5)\njump(height=high) + overhead_arm_strike"]]],
    [/\b(qb|quarterback)\b/, [[/drop ?-?back/, "backpedal(times=3)"]]],
    [/pick ?-?off/, [[/./, "stride_step + overhand_throw(delay=0.15)"]]],
    [/yorker|bouncer|\bfast bowl|pace bowl/, [[/./, "run(pace=run, times=2)\ncricket_fast_bowl"]]],
    [/(breaststroke|butterfly|\bfly) turn|open turn|touch turn/, [[/./, "breaststroke(times=1)\nopen_turn"]]],
    [/^(?!.*\b(hit|hits|hitting|swing|bat|batting|catch)\b).*(curve ?ball|knuckle ?ball|change ?-?up|fast ?ball|sinker|splitter|(?<!\b(?:to|for|hits?|find|lead|leads) (?:a |the )?(?:streaking )?)cutter|two seam|four seam)/, [[/rise ?ball|drop ?ball|softball/, "stance(depth=0.3) + windmill_throw"], [/slider/, "baseball_pitch_slider"], [/./, "stride_step + overhand_throw(delay=0.25)"]]],
    [/softball/, [[/rise ?ball|drop ?ball/, "stance(depth=0.3) + windmill_throw"]]],
    [/^(?!.*kickball).*\bbunt/, [[/./, "stance(width=wide, depth=0.4) + bunt"]]],
    [/first base\w* stretch|stretch for the (throw|ball)/, [[/./, "long_stretch_reach(hold=1)"]]],
    [/double play (turn|pivot)|turn (a|the) double play|relay throw|cut ?-?off (throw|man)/, [[/./, "catch\nstride_step + overhand_throw(delay=0.15)"]]],
    [/\btip ?-?in\b|put ?-?back (shot|lay ?up|dunk)/, [[/./, "jump(height=high) + one_hand_set_shot(delay=0.1)"]]],
    [/sky ?hook/, [[/./, "stance(width=wide, depth=0.3) + hook_shot"]]],
    [/step ?-?back (3|three|jumper|jump shot|shot)/, [[/./, "backpedal(times=1)\njump + one_hand_set_shot(delay=0.35)"]]],
    [/chip (and|n|'n) run|bump and run/, [[/./, "chip_swing"]]],
    [/tee shot|\bwith (a |the |my )?driver\b|off the tee/, [[/^(?!.*(kick|football|rugby|foot ?golf)).*/, "stance(width=wide, depth=0.2) + low_two_hand_swing(speed=1.1)"]]],
    [/nutmeg/, [[/./, "foot_dribble(times=2)\ninside_foot_kick"]]],
    [/\bthrow ?-?in\b(?! the towel)/, [[/./, "two_hand_overhead_throw"]]],
    [/(dive|diving) save|penalty save|save (a |the )?penalty|keeper dive/, [[/\bleft\b/, "goalkeeper_set(hold=0.4)\nside_dive(side=left)"], [/./, "goalkeeper_set(hold=0.4)\nside_dive"]]],
    [/^$/, []],
    [/cricket/, [[/spin bowl/, "spin_bowl"], [/\bbowl/, "run(pace=run, times=2)\nstraight_arm_bowl"]]]
  ];

  // The motion database's own phrases (motion-phrases.js): [sport, words, script]. A phrase matches when its words
  // stand together in the request; the longest one wins, so "goalkeeper dive" beats "goal".
  var STOP = { the: 1, a: 1, an: 1, of: 1, to: 1, with: 1, "for": 1, from: 1, in: 1, on: 1, at: 1, and: 1, my: 1, your: 1, s: 1 };
  var GROUP_SPORT = [["basketball", /basketball/], ["soccer", /soccer|futbol|futsal/], ["table tennis", /table tennis/], ["tennis", /(^|[^e] )tennis/],
    ["football", /football(?! \(soccer)|quarterback|\bqb\b/], ["baseball", /baseball|softball|(?<!(?:middle|outside|opposite|right side|left side|back row) )\bhitter\b|\bbatter\b|^(?!.*lacrosse).*(ground ?ball|grounder|infield)/], ["volleyball", /volleyball/], ["swimming", /swim/], ["cricket", /cricket/],
    ["rugby", /rugby/], ["golf", /golf/], ["badminton", /badminton/], ["pickleball", /pickleball/], ["hockey", /(^|[^d] )hockey/], ["lacrosse", /lacrosse/],
    ["cycling", /cycl|bike/], ["wrestling", /wrestl/], ["weightlifting", /weightlift/], ["yoga", /yoga|stretch|\bpose\b/], ["martial", /martial|karate|taekwondo|kickbox/]];
  function stem(w) {
    if (w.length > 3) w = w.replace(/([^s])s$/, "$1");
    if (w.length > 5) w = w.replace(/(ing|ed)$/, "").replace(/([b-df-hj-np-rt-vxz])\1$/, "$1");
    return w.length > 3 ? w.replace(/e$/, "") : w;
  }
  function tokens(t) {
    return String(t).toLowerCase().replace(/['’]s\b/g, "").split(/[^a-z0-9]+/).filter(function (w) { return w && !STOP[w]; }).map(stem);
  }
  var phraseIndex = null;
  function phrases() {
    if (phraseIndex) return phraseIndex;
    var src = root.CogniPhrases, list = [];
    if (!src) return [];
    src.recipes.forEach(function (r) {
      var g = r[0].toLowerCase(), sport = null;
      GROUP_SPORT.forEach(function (x) { if (!sport && g.indexOf(x[0]) === 0) sport = x[0]; });
      var tk = tokens(r[1]);
      // "golf warm-up rotation" names its own sport.
      if (tk.length) list.push({ sport: sport, k: tk, script: r[2] });
    });
    src.aliases.forEach(function (a) { var tk = tokens(a[0]); if (tk.length) list.push({ sport: null, k: tk, script: a[1], alias: true }); });
    phraseIndex = list;
    return list;
  }
  function has(tk, k) {
    outer: for (var i = 0; i + k.length <= tk.length; i++) {
      for (var j = 0; j < k.length; j++) if (tk[i + j] !== k[j]) continue outer;
      return true;
    }
    return false;
  }
  function namedSports(t) { return GROUP_SPORT.filter(function (g) { return g[1].test(t); }).map(function (g) { return g[0]; }); }
  // strict: only phrases of the sport that was named, or of at least two words.
  // The words of the older library's best phrase for t, without the sport's own name.
  function phraseSize(t) { var b = fromPhrases(t, true, 1, true), sp = []; if (!b) return fromIntents(t, TUNED.slice(1)) ? 1 : 0; namedSports(t).forEach(function (s) { sp = sp.concat(tokens(s)); }); return b.k.filter(function (w) { return sp.indexOf(w) < 0; }).length; }
  function fromPhrases(t, strict, min, whole) {
    var tk = tokens(t), named = namedSports(t), best = null, bestScore = 0, said = {};
    tk.forEach(function (w) { said[w] = 1; });
    phrases().forEach(function (p) {
      if (!said[p.k[0]]) return;
      var own = p.sport && named.indexOf(p.sport) >= 0;
      if (p.sport && !own && named.length) return;
      if (strict && !own && p.k.length < 2 && tk.length > 1) return;
      if (strict && p.sport && !own) return;
      if (min && p.k.length < min || !has(tk, p.k)) return;
      // The whole request said exactly; else more words, then longer words; the named sport's own phrase on a tie.
      var sc = (p.k.length === tk.length ? 100 : 0) + p.k.length * 10 + p.k.join("").length * 0.1 + (own ? 8 : 0);
      if (sc > bestScore) { bestScore = sc; best = p; }
    });
    return best ? whole ? best : best.script : null;
  }
  // "x3", "twice", "5 times": that many in a row (up to six).
  var COUNT = /\s*(?:\b(?:for )?(\d+|two|three|four|five|six) (?:times|reps|repetitions)\b|\bx ?(\d+)\b|\b(\d+) ?x\b|\b(twice)\b)(?: in a row)?/;
  function counted(t) {
    var m = t.match(COUNT);
    if (!m) return { text: t, n: 0 };
    var w = m[4] ? 2 : m[1] || m[2] || m[3], n = { two: 2, three: 3, four: 4, five: 5, six: 6 }[w] || +w;
    return { text: t.replace(COUNT, "").trim(), n: Math.max(1, Math.min(6, n)) };
  }
  function repeated(script, n) {
    if (!script || n < 2 && !/times=/.test(script)) return script;
    var lines = script.split("\n");
    if (lines.every(function (l) { return l === lines[0]; })) lines = [lines[0]];         // already a set of repeats
    script = lines.join("\n");
    var only = lines.every(function (l) { return /^(run|walk)\(/.test(l) || l === "loop"; }), own = lines.filter(function (l) { return /times=\d+/.test(l) && (only || !/^(run|walk)\(/.test(l)); });
    if (own.length) return lines.map(function (l) { return own.indexOf(l) < 0 ? l : l.replace(/times=\d+/, "times=" + n); }).join("\n");
    if (/(^|\n)loop\s*$/.test(script)) return script;
    // Getting ready (a stance alone) happens once.
    while (lines.length > 1 && isIdleScript(lines[0])) lines.shift();
    var lead = script.split("\n").slice(0, script.split("\n").length - lines.length), out = lead;
    for (var i = 0; i < n; i++) out = out.concat(lines);
    return out.join("\n");
  }
  // "recover", "reset", "back to ready": the athlete's ready position, not the sport's main move again.
  var RECOVER = /^(?:(?:quickly|slowly|to|and) )*(?:recover(?:y|s)?|reset|return|get back|go back|back|get ready|ready position|hold (?:the )?(?:finish|position))(?: (?:to|in|into|the|a|your|middle|center|centre|ready|start|starting|position|stance|baseline|quickly|base|court|of))*$/;
  // A run-up said as its own step: "approach, then spike".
  var APPROACH = /^(?!bowling|tenpin|golf)(?:\w+ ){0,2}(?:approach(?: steps?| run)?|run ?-?up)$/;
  function resolveOne(t) {
    if (RECOVER.test(t)) return "stance(width=wide, depth=0.4) + ready_arms";
    // A run to a place, also with a sport's name in front ("soccer sprint to the cone"): running, never sprint blocks.
    var vAt = t.search(/\b(?:sprint|run|jog|dash|race|hustle)s?\b/), pre = vAt > 0 ? t.slice(0, vAt).trim() : "";
    if (vAt >= 0 && (!pre || namedSports(pre).length && namedSports(pre).join(" ").split(" ").length >= pre.split(" ").length - 1)) { var tp = toPlaceScript(t.slice(vAt)); if (tp) return tp; }
    var mine = root.CogniKit && root.CogniKit.moveFor(t, tokens);
    if (APPROACH.test(t) && !(mine && mine.exact)) return "run(pace=jog, times=1)";
    var c = counted(t);
    return mine && mine.exact && (!c.n || /\b(twice|two|three|four|five|six|times|double|triple)\b/.test(mine.phrase || "")) ? resolveBase(t) : swimInstead(t, c.n ? repeated(resolveBase(c.text), c.n) : resolveBase(t));
  }
  // Named techniques a sport's own list would answer wrongly ("sumo push" is a thrust, not a clinch).
  var FIRST = null;
  function resolveBase(t) {
    if (!FIRST) { var a = -1, b = -1; TUNED.forEach(function (x, i) { if (a < 0 && String(x[0]) === String(/floater|tear ?drop shot/)) a = i; if (String(x[0]) === String(/^$/)) b = i; }); FIRST = a >= 0 && b >= a ? TUNED.slice(a, b + 1) : []; }
    var early = fromIntents(t, FIRST); if (early) return early;
    var K = root.CogniKit, own = K && K.moveFor(t, tokens), sig = K && K.signature(t);
    // A sport the rules below do not know: its own move, or the one it is best known for.
    if (sig && !sig.core) {
      if (own) return own.script;
      // Nothing of the sport's own: the rest of the words said exactly ("gymnastics splits"), or words that only looked
      // like the sport ("bicycle crunches", "stair climber").
      var h = K.named(t), rest = tokens(t.slice(0, h.at) + " " + t.slice(h.at + h.text.length)).filter(function (w) { return /horse stance/.test(t) || !/^(horse?|bike?|board|ski|team|men|women|olympic|sport|event|competition|game)$/.test(w); }), p = h.title ? rest.length ? fromPhrases(rest.join(" "), false, 1, true) : null : fromPhrases(t, false, 1, true), n = h.title ? rest.length : tokens(t).length;
      // "bocce throw", "croquet hit": the sport's name with a plain word for playing it asks for how that sport throws or hits.
      if (h.title && rest.length && rest.every(function (w) { return /^(throw|toss|roll|shot|shoot|swing|stroke|hit|strike|play|action|technique|form)$/.test(w); })) return sig.script;
      return p && p.k.length === n && !sig.bare ? p.script : sig.script;
    }
    if (sig && sig.first && sig.bare) return sig.script;
    if (own && own.loose) own = null;
    if (own && own.exact && !/^(juggl|throw|shot|serve|forehand|backhand)$/.test(own.name || "")) return own.script;
    if (own && own.size >= 2 && own.owned && own.size >= phraseSize(t)) return own.script;
    // A longer name than the older library has ("golf bunker shot"), or a skill only one sport has ("kickflip").
    if (TUNED[0][0].test(t)) { var first = fromIntents(t, INTENTS); if (first) return first; }
    // No sport said: a move of one sport whose words are also a general move ("walk", a horse walk) is the general move.
    if (own && own.size >= phraseSize(t) + (own.owned && !own.unnamed ? 0 : 1)) return own.script;
    return fromIntents(t, TUNED.slice(1)) || fromPhrases(t, true) || fromIntents(t, INTENTS) || fromPhrases(t, false) || (sig ? sig.script : null);
  }
  // Only a sport was typed ("soccer", "basketball player"): its signature move says more than a guess would.
  function bareSport(text) {
    var t = normalizeText(text).text.toLowerCase().replace(/\b(an?|the|player|athlete|animation|motion|move|movement|playing|play|someone|show|me|drill|please)\b|[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
    var sig = root.CogniKit && root.CogniKit.signature(t);
    if (sig && sig.bare) return true;
    return SPORT_NAMES.some(function (s) { return t === s[0].replace("_", " "); }) || /^(softball|field hockey|ping pong|archery|bowling|water polo|american football|futsal)$/.test(t);
  }
  // A drill said in steps ("dribble, then shoot"): each step resolves with the request's sport, played in order.
  // A left-handed (left-footed, southpaw) athlete does every move mirrored: the phrase is taken out of the request
  // and every motion of the script gets side=left (a side said for one step stays as said).
  var LEFTY = /,?\s*\b(?:as an? |for an? |by an? )?(?:left[- ]?(?:handed|hander|footed|footer)|lefty|leftie|southpaw)\b(?: (?:player|athlete|batter|pitcher|golfer|boxer|kicker|swimmer))?\s*/g;
  function mirrored(script) {
    return script.split("\n").map(function (line) {
      if (/^loop\s*$/.test(line)) return line;
      return line.replace(/(^|\+\s*)([a-z_][a-z0-9_]*)(?:\(([^)]*)\))?/g, function (m, pre, name, args) {
        if (args && /\bside\s*=/.test(args)) return m;
        return pre + name + "(" + (args ? args + ", " : "") + "side=left)";
      });
    }).join("\n");
  }
  // What the words ask of fingers and wrists is added to whatever movement they ask for (hands.js).
  function resolveLocal(text) {
    var H = root.CogniHands, s = null;
    // How many people do it is the scene's business (partner.js), not a count of repetitions: "four people doing burpees".
    var whole = String(text || ""), bare = whole.replace(/\b(?:two|three|four|2|3|4|both|a (?:pair|couple|trio) of) (?:people|persons|friends|athletes|guys|girls|boys|kids|men|women|teammates|partners|players|buddies)(?: (?:are|is|who|that))?(?: (?:doing|do|perform(?:ing)?|playing|practi[cs]ing))?\b/gi, " ")
      .replace(/\bplay(?:ing|s)? catch\b|\bcatch with (?=(?:a|your|my) (?:friend|partner|buddy|teammate))/gi, "throw ").replace(/\s+/g, " ").trim();
    if (bare !== whole && /[a-z]{3}/i.test(bare.replace(/\b(?:with|against|and|a|an|the|each|other|one|another|together|at|in|on|to)\b/gi, ""))) { s = resolveLocal(bare); if (s) return s; s = null; }
    if (H && H.fromWords && /finger|fist|wrist|\bhands?\b|\bpalms?\b|thumb|\bpoint|\b(peace|victory|ok|okay) sign/i.test(String(text))) { s = H.fromWords(normalizeText(text).text, "", resolveMoves); if (s) return s; }
    s = resolveMoves(text);
    return s && H && H.fromWords ? H.fromWords(normalizeText(text).text, s, resolveMoves) : s;
  }
  // Places on a basketball court are where a dribble goes, not a move ("dribble to the elbow"); pulling up off one is a jump shot.
  var PULL_UP = /\bpull(?:s|ing)?[- ]?up (?:(?:and|then|to) (?:shoot|fire|take)s?\b(?: (?:a|an|the))?(?: (?:jumper|jump ?shot|shot|three|3|ball))?|jumper|jump ?shot|three|3)/gi;
  var DRIBBLE_TO = /\b((?:dribbl|driv)(?:e|es|ing))(?: hard)? (?:to|into|toward|towards) (?:the |your )?(?:left |right )?(?:elbow|wing|corner|paint|block|lane|key|top of the key|free throw line|foul line|baseline|three point line)\b/gi;
  function courtWords(t) { return String(t).replace(DRIBBLE_TO, "dribble").replace(PULL_UP, function (m, i, all) { return (/\bdribble,?\s*$/i.test(all.slice(0, i)) ? "then " : "") + "jump shot"; }); }
  // "cut left", "shuffle right, shuffle left": each goes the way its own step says.
  var WAYS = [[/\b(?:cut|cuts|cutting)(?: hard| sharply)?(?: to)?(?: the| your)? (left|right)\b/g, /\bcutting_step\b(?!_)(\(([^)]*)\))?/], [/\b(?:shuffl(?:e|es|ing)|slid(?:e|es|ing)|side shuffle)(?: hard)?(?: to)?(?: the| your)? (left|right)\b/g, /\bshuffle\b(?!_)(\(([^)]*)\))?/]];
  function resolveMoves(text) {
    var script = movesOf(courtWords(text)), low = String(text || "").toLowerCase();
    if (!script || /side\s*=/.test(script)) return script;
    WAYS.forEach(function (w) {
      var said = [], m; w[0].lastIndex = 0; while ((m = w[0].exec(low))) said.push(m[1]);
      var lines = script.split("\n"), at = lines.map(function (l, i) { return w[1].test(l) ? i : -1; }).filter(function (i) { return i >= 0; });
      if (!said.length || said.length !== at.length) return;
      at.forEach(function (i, k) { if (said[k] === "left") lines[i] = lines[i].replace(w[1], function (x, a, b) { return x.replace(/\(.*$/, "") + "(" + (b ? b + ", " : "") + "side=left)"; }); });
      script = lines.join("\n");
    });
    return script;
  }
  function movesOf(text) {
    var raw = normalizeText(text).text.toLowerCase().trim();
    // "to the cone and back", "to the line, and back", "to the cone, backpedal back": the way back is its own step.
    raw = raw.replace(/(\b(?:sprint|run|jog|dash|race|walk|go|skate|hustle)s?\b[^,.;]*?)(?:,\s*|\s+)and back\b/g, "$1 then back").replace(/,\s*(backpedal|back ?pedal|jog back|run back|sprint back|walk back)\b/g, " then $1");
    var isWritten = raw.length > 90 && /[a-z]\.\s+[a-z]/.test(raw);
    LEFTY.lastIndex = 0;
    // In a written drill "left-handed layup" is one step's; "I am a left-handed player", "as a southpaw" is the athlete's.
    var athleteLeft = isWritten && LEFT_ATHLETE.test(raw);
    if ((!isWritten || athleteLeft) && LEFTY.test(raw)) { LEFTY.lastIndex = 0; var rest = raw.replace(LEFTY, " ").replace(/\s+/g, " ").replace(/\b(i am|i'm|you are|you're) an? ?(player|athlete)?\s*\.\s*/g, "").replace(/\s+\./g, ".").trim();
      // a southpaw with no sport said is a boxer
      if (/southpaw/.test(raw) && !namedSports(rest).length && !/box|kick|mma|martial|karate|muay|fight|spar/.test(rest)) rest = "boxing " + rest;
      var r = rest && resolveSteps(rest); return r ? mirrored(r) : r; }
    // "left hand dribble", "kick with your left foot": one side said for the whole request, the other never.
    if (/\b(?<!the )left (hand|foot|leg|arm|side)\b/.test(raw) && !/\bright\b|\bthen\b|,/.test(raw)) {
      var says1 = saysSport(raw);
      var one = resolveSteps((says1 ? says1 + " " : "") + raw.replace(/\b(with |using |on )?(your |his |her |their )?(?<!the )left (hand|foot|leg|arm|side)(ed)?\b/g, " ").replace(/\s+/g, " ").trim() || raw);
      return one ? mirrored(one) : one;
    }
    return resolveSteps(raw);
  }
  // Punches named one after another ("jab cross", "jab cross hook"): a combination, each punch its own step.
  var COMBO = /^(?:(?:boxing|kickboxing|muay thai) )?(?:(?:jab|cross|lead hook|rear hook|hook|uppercut|lead uppercut|rear uppercut)(?:\s*,\s*|\s+and\s+|\s*-\s*|\s+)){1,5}(?:jab|cross|lead hook|rear hook|hook|uppercut|lead uppercut|rear uppercut)(?: combo| combination)?$/;
  // "do 3 push ups", "5 burpees": a count said before the move.
  var LEADING = /^(?:do |perform |try )?(\d|two|three|four|five|six) (?!(?:m|km|meters?|metres?|yards?|yd|feet|ft|minutes?|mins?|seconds?|secs?|laps?|steps?|sets?|point|pointer|on|vs|v|hands?|handed|arms?|legs?|feet|foot|footed|balls?|man|person|count|ways?|wheel)\b)(?=[a-z])/;
  function countLast(t) {
    var m = t.match(LEADING), h = m && root.CogniKit && root.CogniKit.named(t);
    // a name that starts with a number ("four square", "three point shot") is not a count
    if (h && h.text && t.indexOf(m[1] + " ") >= 0 && h.text.indexOf(m[1]) === 0) return t;
    return m ? t.replace(LEADING, "") + " " + m[1] + " times" : t; }
  // "spike the ball with a high elbow and wrist snap": a with-clause of body cues says how, not what (it was an archery
  // shot, "high elbow", and a center snap, "wrist snap"). The words before it decide when they name a move.
  var CUE = /\b(elbows?|wrists?|snap|knees?|hips?|shoulders?|follow[- ]?through|arms?|hands?|fingers?|toes?|heels?|eyes|head|chin|core|chest|legs?|balance|control|power|speed|timing|form|technique|extension|rotation|weight)\b/;
  var GEAR_WORD = /\b(ball|board|bat|racket|racquet|stick|club|bar|band|rope|ring|box|bench|kettlebell|dumbbell|barbell|weight plate|kickboard|paddle|ladder|cone|hurdle|partner|wall|net|glove|sled|ski|skates?)s?\b/;
  function cueless(p) {
    var m = /^(.+?)\s+(?:with|using|keeping|leading with)\s+(?:a |an |the |your |his |her |their |both |one )?(.+)$/.exec(p);
    if (!m || !CUE.test(m[2]) || GEAR_WORD.test(m[2].replace(/\bball of the foot\b/, ""))) return p;
    return resolveOne(countLast(m[1])) ? m[1] : p;
  }
  // "Reset and repeat 10 times", "rest 30 seconds": the clip loops, so these are not steps.
  var REPEAT = /^(?:and )?(?:(?:reset|recover|rest|jog back|walk back)(?: [a-z0-9 ]{0,24})? and )?(?:repeat|rest|do (?:it|this) again|go again|switch sides and repeat)\b(?!.*\b(?:with|then)\b)/;
  // A step that does the sport's main thing (kick, shoot, serve, swing...) may play its signature move.
  var ACTION = /\b(kick|kicks|strike|strikes|shoot|shoots|shot|serve|serves|swing|swings|throw|throws|pass|passes|hit|hits|spike|smash|putt|drive|bowl|pitch|punch|dunk|lay ?-?up|header|volley|finish|score|fire|release|stroke|take the catch|draw the handle|drive with your legs|feather)\b/;
  var PURPOSE = /^(?:this|it|these|that|which|great for|good for|develops?|builds?|improves?|trains?|helps?|works?|focus(?:es)? on|teaches|sharpens|reinforces|the (?:goal|aim|point|purpose))\b/;
  // Each step's motions vote for the sports that use them; a motion many sports use counts for little. The sport must
  // win clearly (and be voted for by two steps) or none is guessed.
  var DRILL_FILL = /^(the|and|with|then|drill|drills|training|practice|basic|simple|full|double|single|two|three|four|five|six|one|left|right|side|fast|slow|long|short|easy|hard|quick|start|finish|hold|step|steps|run|jump|walk|turn|ready|stance|position|combo|time|times|back|front|forward|high|low|from|into|over|under|off|out|and)$/;
  drillSport.set = function (s) { if (!s) return {}; if (!s._set) { s._set = {}; s.moves.forEach(function (m) { root.CogniKit.names(m[1]).forEach(function (n) { if (!/^(run|jump|stance|stand|ready_arms|walk|loop|sprint_start|shuffle|backpedal)$/.test(n)) s._set[n] = 1; }); }); } return s._set; };
  // Words that say which sport a written drill is, when it never names it. [sport as the resolver knows it (or "" to
  // only filter), the sports whose motions belong in it, the words]
  var CUES = [["boxing", /^(boxing|kickboxing|muay_thai|mma)$/, /\b(fighting stance|guard|jab|uppercut|slip|bob and weave|southpaw|orthodox|heavy bag|mitts|rounds? of)\b/g],
    ["golf", /^(golf)$/, /\b(club|tee|fairway|green|putt\w*|backswing|downswing|irons?|driver|wedge|hold your finish)\b/g],
    ["alpine skiing", /ski/, /\b(skis?|ski poles?|slope|downhill|pole plant|plant your pole|parallel turns?|hockey stop|snowplough|piste)\b/g],
    ["ice hockey", /hockey/, /\b(puck|stickhandl\w*|blue line|skate back|wrist shot|slap shot|one[- ]timer|on the ice|top of the circle|blocker side|glove side|crease)\b/g],
    ["tennis", /tennis|padel|pickleball/, /\b(service line|approach shot|slice|baseline|deuce court|ad court|put away the volley|volley|groundstroke|feeds? a)\b/g],
    ["water polo", /water_polo/, /\b(eggbeater|in the water|vertical position|on defence with your head up|treading)\b/g],
    ["cricket", /cricket/, /\b(bowl|bowling|delivery|good length|batter|crease|run up|stumps|wicket|your mark|straight arm)\b/g],
    ["rowing", /rowing/, /\b(the catch|blade|slide|feather|boat|handle|stroke side|bow side|oars?|recover(y)? slowly)\b/g],
    ["wrestling", /wrestling|judo|bjj|mma/, /\b(takedown|double leg|single leg|on your knees on the mat|finish on top|sprawl|shoot a)\b/g],
    ["badminton", /^(badminton)$/, /\b(shuttle\w*|clear high|back of the court|smash|drop shot|net kill|(?:to|at) base|base position)\b/g],
    ["table tennis", /^(table_tennis)$/, /\b(table|loop|topspin loop|over the table|backhand block|chop)\b/g],
    ["hurdles", /^(hurdles|sprinting)$/, /\b(blocks|hurdles?|lead leg|trail leg|set position|finish line|metres|meters)\b/g],
    ["", /^(weightlifting|powerlifting|crossfit|calisthenics|bodybuilding)$/, /\b(kettlebell|bench|barbell|dumbbell|unrack|rack the bar|reps?|sets? of|goblet|deadlift|press it)\b/g],
    ["american football", /^(american_football)$/, /\b(intercept|interception|snap|line of scrimmage|route|receiver|quarterback|three[- ]point stance|upfield|tuck it|blocking (pad|sled|dummy)|fire out|drive your feet|yards)\b/g],
    ["volleyball", /volleyball/, /\b(hitter|setter|dig|block|10[- ]foot line|spike|attack line)\b/g],
    ["swimming", /^(swimming)$/, /\b(wall|streamline|underwater|flip turn|strokes?|freestyle|lane|lengths?)\b/g],
    ["basketball", /basketball/, /\b(top of the key|lane line|free throw|layup|lay[- ]up|glass|rebound|elbow|paint|crossover|drive to the basket|the basket|the rim|set point|jump shot|free throw line)\b/g],
    ["gymnastics", /gymnastics|tumbling|trampoline|cheer/, /\b(beam|balance beam|cartwheel|forward roll|backward roll|round ?-?off|handstand|the judges|salute|vault|floor routine|bars)\b/g],
    ["soccer", /^(soccer|futsal)$/, /\b(penalty spot|instep|laces|top corner|standing foot|kicking foot|goal|cones?|in the goal|in goal|goalkeeper|keeper|shooter|throw the ball out|18[- ]yard box|six[- ]yard box|penalty box|keeper|one touch|first touch|touch out of your feet)\b/g],
    ["baseball", /^(baseball|softball)$/, /\b(batting stance|pitcher|first base|zone|infield|ground ball|crow hop|glove)\b/g]];
  function K_TITLE(name) { return !!(root.CogniKit && root.CogniKit.list().some(function (x) { return x.title === name; })); }
  function cueSport(t) {
    var best = null, n = 0, second = 0;
    CUES.forEach(function (c) { var k = (t.match(c[2]) || []).length; if (k > n) { second = n; n = k; best = c; } else if (k > second) second = k; });
    return best && n >= 2 && n > second ? best : null;
  }
  // A step's motion that only other sports use ("instep_kick" in a basketball drill): -> true.
  // Moves of every sport's training (they are never another sport's).
  var GENERAL = /^(run|jump|stance|stand|ready_arms|arms_hang|walk|loop|sprint_start|shuffle|backpedal|squat|lunge|lateral_lunge|turn|split_step|cutting_step|high_knees|butt_kicks|push_up|burpee|plank|skip|carioca|jog|stride_step|catch|two_hand_catch_high|lie_on_back|lie_on_front|kneel|crouch|low_crouch|hold|point|wave|clap|stretch\w*|jumping_jack|mountain_climbers|v_step|backpedal|side_step|hop|single_leg_hop|broad_jump|tuck_jump|bear_crawl|crawl|roll|forward_roll|swing_finish|recover)$/;
  function foreign(script, sportRe) {
    if (!drillSport.uses) drillSport(["", ""]);
    return motionNames(script).some(function (n) { var us = drillSport.uses[n] || []; return us.length > 0 && !GENERAL.test(n) && !us.some(function (x) { return sportRe.test(x.id); }); });
  }
  function drillSport(parts) {
    var K = root.CogniKit; if (!K) return null;
    if (!drillSport.uses) { drillSport.uses = {}; K.list().forEach(function (s) { var seen = {}; s.moves.forEach(function (m) { K.names(m[1]).forEach(function (n) { if (!seen[n]) { seen[n] = 1; (drillSport.uses[n] = drillSport.uses[n] || []).push(s); } }); }); }); }
    // The words of the moves' names too ("spike", "net", "block", "laces", "goal"): a word few sports use says a lot.
    if (!drillSport.words) { drillSport.words = {}; K.list().forEach(function (s) { var seen = {}; s.moves.concat([[s.title]]).forEach(function (m) { if (/^training /.test(m[0])) return; tokens(m[0]).forEach(function (w) { if (w.length > 2 && !seen[w] && !DRILL_FILL.test(w)) { seen[w] = 1; (drillSport.words[w] = drillSport.words[w] || []).push(s); } }); }); }); }
    var score = {}, steps = {}, add = function (got) { Object.keys(got).forEach(function (id) { score[id] = (score[id] || 0) + got[id]; steps[id] = (steps[id] || 0) + 1; }); };
    parts.forEach(function (p) {
      var one = resolveOne(countLast(p)) || "", got = {}, said = {};
      motionNames(one).forEach(function (n) { var us = drillSport.uses[n] || []; if (us.length && us.length <= 12) us.forEach(function (s) { got[s.id] = Math.max(got[s.id] || 0, 1 / us.length); }); });
      tokens(p).forEach(function (w) { var us = drillSport.words[w] || []; if (us.length && us.length <= 8) us.forEach(function (s) { said[s.id] = Math.max(said[s.id] || 0, 0.7 / us.length); }); });
      Object.keys(said).forEach(function (id) { got[id] = (got[id] || 0) + said[id]; });
      add(got);
    });
    if (drillSport.debug) drillSport.debug(score, steps);
    var ids = Object.keys(score).sort(function (a, b) { return score[b] - score[a]; }), by = function (id) { return K.list().filter(function (x) { return x.id === id; })[0]; };
    if (!ids.length || steps[ids[0]] < 2) return null;
    // Sister sports (beach volleyball, futsal) share the winner's moves: only a sport of another kind must be left behind.
    var top = by(ids[0]), mine = drillSport.set(top), rival = ids.slice(1).filter(function (id) { var o = drillSport.set(by(id)), both = 0, n = 0; Object.keys(o).forEach(function (k) { n++; if (mine[k]) both++; }); return !n || both / n < 0.5; })[0];
    if (rival && score[rival] > score[ids[0]] * 0.75) return null;
    // Of sisters within reach, the main sport (its rules know the most).
    var core = ids.slice(0, 4).map(by).filter(function (s) { return s && s.core && score[s.id] >= score[ids[0]] * 0.6 && (s === top || (function () { var o = drillSport.set(s), both = 0, n = 0; Object.keys(o).forEach(function (k) { n++; if (mine[k]) both++; }); return n && both / n >= 0.5; })()); })[0];
    return (core || top).title;
  }
  // Phrases only one sport uses: a short request that says one and names no sport is that sport ("block at the net
  // then dig the tip" is volleyball, not a lineman's block). [sport, phrase]
  var SAYS_SPORT = [
    ["volleyball", /\b(spike (?:the ball|it)|spike (?:cross ?court|down the line|line)|cross ?court spike|tool the block|roll shot)\b/],
    ["ultimate", /\b(huck|forehand flick|flick (it|the disc)|to (a|the) cutter|cutter|handler|break (the )?mark|the disc|frisbee|ultimate)\b/],
    ["american football", /\b(spiral|quarterback|\bqb\b|line of scrimmage|slant route|post route|out route|go route|wide receiver|tight end|hand ?off|snap the ball|field goal)\b/],
    ["tennis", /^(?:hit (?:a |the )?|a )?(?:one[- ]hand(?:ed)? |two[- ]hand(?:ed)? )?(?:backhand|forehand)s?(?: (?:swing|stroke|drive|groundstroke|slice|topspin))?$/],
    ["tennis", /\b((?:forehand|backhand)s? (?:down the line|cross ?court|inside out)|down the line|deuce court|ad court|serve (wide|out wide|down the t|and volley)|down the t\b|approach shot|groundstroke|baseline rally|split step at the net)\b/],
    ["soccer", /\b(first[- ]time (?:shot|finish|volley)|(?:shoot|finish|strike|hit it) first[- ]time|one[- ]touch (?:pass|finish|shot)|cross the ball|into the box|in the box|free kick|corner kick|throw[- ]in|goal kick|first touch|one[- ]two|wall pass|top (corner|bins?)|bottom (left |right )?corner|upper (90|ninety)|far post|near post|curl (it|the ball|one)|bend it|finish(es|ing)? (low|high|into|in the)|(left|right) foot(ed)? (shot|finish|volley|strike)|at the goal|on goal|into the (net|goal)|past the keeper|the keeper|dribbl\w* with (your |the |his |her |their )?(left |right |both )?(feet|foot)|(inside|outside|laces) of (your |the )?(left |right )?foot)\b/],
    ["volleyball", /\b(block(?:ing)? at the net|dig the (?:tip|ball|attack|spike|hit)|tip over the block|middle blocker|outside hitter|opposite hitter|libero|serve receive|pass,? set,? (?:and |then )?(?:spike|hit|attack)|bump,? set|set,? (?:and |then )?spike|spike approach|approach and (?:spike|attack))\b/]];
  function saysSport(t) {
    if (namedSports(t).length) return null;
    var reg = root.CogniKit && root.CogniKit.named(t);
    for (var i = 0; i < SAYS_SPORT.length; i++) {
      var m = SAYS_SPORT[i][1].exec(t);
      // the registry's match is a word inside the phrase that says the sport ("hitter" in "middle hitter"): the phrase wins
      if (m && (!reg || m[0].indexOf(reg.text) >= 0)) return SAYS_SPORT[i][0];
    }
    return null;
  }
  // Where the athlete is said to be, from the target the drill plays at: "40 meters from the goal on the left side",
  // "from 25 yards out", "5 yards from the net", "from the edge of the box", "corner three". -> { dist (m), side
  // (-1 left, 1 right, 0 centre), angle (degrees off the target's centre line), target, said: [the words] } or null.
  var NUMW = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, "twenty five": 25, thirty: 30, "thirty five": 35, forty: 40, "forty five": 45, fifty: 50, sixty: 60, seventy: 70, eighty: 80, hundred: 100 };
  var UNITS = { m: 1, meter: 1, meters: 1, metre: 1, metres: 1, yard: 0.9144, yards: 0.9144, yd: 0.9144, yds: 0.9144, foot: 0.3048, feet: 0.3048, ft: 0.3048 };
  var PLACE_TARGET = "goal|net|hoop|basket|rim|cage|pin|hole|wall|target|posts|uprights|keeper|goalkeeper|goal line|end ?zone|backboard|board|stumps|wicket|plate|green|flag";
  var PLACE_NUM = "(\\d+(?:\\.\\d+)?|" + Object.keys(NUMW).sort(function (a, b) { return b.length - a.length; }).join("|") + ")[ -]?(m|meters?|metres?|yards?|yds?|feet|foot|ft)\\b";
  var PLACE_RE = new RegExp("\\b(?:from |at |about |around |roughly |some )*" + PLACE_NUM + "(?:\\s+(?:out|away|back|deep|off))?(?:\\s+(?:from|off|of|in front of|away from|out from|to)\\s+(?:the\\s+)?(" + PLACE_TARGET + "))?(?:\\s+out)?");
  var SIDE_RE = /\b(?:(?:from|on|at|down|in|off) the )?(left|right)(?:[- ](side|wing|flank|corner|channel|half ?space|elbow|block|baseline|edge|post))?(?: of the (?:goal|net|hoop|basket|box|key|area|pitch|field|court|rink|cage))?\b(?! (?:foot|footed|hand|handed|arm|leg|knee|shoulder|hip|elbow(?! of)|side of (?:the )?body))/;
  // [words, metres from the target, degrees off its centre line, sport, the words are only a place (taken out of the move)]
  var SPOTS = [[/\bpenalty spot\b|\bfrom the spot\b/, 11, 0, "soccer", 1], [/\bpenalty kick\b|\bspot kick\b/, 11, 0, "", 0], [/\b(from |on |at )?(the )?(edge|top) of the (box|area|18|penalty area)\b/, 18, 0, "soccer", 1], [/\b(from |in |inside )?(the )?six[- ]yard (box|line)\b/, 5.5, 0, "soccer", 1], [/\b(from )?(the )?half ?way line\b|\bfrom (the )?half ?way\b|\bfrom (his|her|their|your) own half\b/, 52, 0, "soccer", 1],
    [/\bcorner three\b|\bcorner 3\b/, 6.7, 80, "basketball", 0], [/\b(from |at )?(the )?top of the key\b/, 7.3, 0, "basketball", 1], [/\bthree[- ]point line\b|\b3[- ]point line\b|\bbeyond the arc\b|\bfrom three\b|\bfrom deep\b/, 7.3, 0, "basketball", 0], [/\bfree[- ]throw line\b|\bfoul line\b|\bcharity stripe\b/, 4.6, 0, "basketball", 0],
    [/\b(from |at )?(the )?elbow\b(?! (to|of) )/, 4.9, 35, "", 0], [/\b(from|on|at) the low (block|post)\b/, 2, 55, "basketball", 1], [/\bmid[- ]range\b/, 5, 0, "", 0], [/\b(from )?half ?court\b/, 13, 0, "basketball", 1], [/\bat the net\b|\bnear the net\b|\bclose to the net\b/, 1, 0, "", 1]];
  function placement(text) {
    var t = " " + String(text || "").toLowerCase().replace(/[^a-z0-9.' -]/g, " ").replace(/\s+/g, " ") + " ", out = { dist: 0, side: null, angle: 0, target: null, said: [] };
    var m = PLACE_RE.exec(t);
    // a count of runs, a sprint's length, a pool length is no place ("sprint 40 yards", "swim 50 m", "a 5 m pass")
    if (m) {
      var before = t.slice(Math.max(0, m.index - 24), m.index);
      var move = /\b(sprint|run|jog|swim|dash|shuttle|carry|drag|push|pull|row|walk|lunge|crawl|skate|bike|cycle|ride|backpedal|shuffle|throw|toss|pass|kick it|hit it|drive it|chip it|loft it)s?\s+(?:for |of |about )?(?:a |an |the )?$/.test(before) && !m[3];
      var whatAfter = t.slice(m.index + m[0].length, m.index + m[0].length + 14);
      if (/^\s*(sprint|run|dash|shuttle|pass|ball|kick|throw|swim|race|carry|drag|freestyle|lap|square)/.test(whatAfter) && !m[3]) move = true;
      if (NUMW[m[1]] && /^(feet|foot|ft)$/.test(m[2])) move = true;
      if (/\bfor (?:about |around |roughly )?$|\b(?:lengths?|laps?|sets?|reps?) of $/.test(before) && !m[3]) move = true;
      if (!move) { var n = NUMW[m[1]] || Number(m[1]); out.dist = n * (UNITS[m[2]] || UNITS[m[2].replace(/s$/, "")] || 1); out.target = m[3] || null; out.said.push(m[0].trim()); }
    }
    SPOTS.forEach(function (sp) { var k = sp[0].exec(t); if (!k) return; if (sp[3] && !out.sport) out.sport = sp[3]; if (sp[4]) out.said.push(k[0].trim()); if (!out.dist) { out.dist = sp[1]; out.angle = sp[2]; out.spot = k[0].trim(); } else if (sp[2] && !out.angle) out.angle = sp[2]; });
    var sd = SIDE_RE.exec(t);
    if (sd && !/\b(left|right)[- ]?(handed|footed|hander|footer)\b/.test(sd[0]) && !/\b(turn|cut|step|shuffle|spin|pivot|lean|move|slide|dribble|go|drive|jab|roll|look|lunge|break|curve|bend|swerve|hook|fade|aim|place it|put it|shoot|hit it|kick it|bottom|top|low|high|far|near|upper|lower)\s+(?:to )?(?:the )?$/.test(t.slice(Math.max(0, sd.index - 18), sd.index + (sd[0].indexOf(sd[1]))))) {
      // only where the athlete stands: "on the left side", "from the right wing" (not "shoot to the left", "top left")
      if (/^(?:from|on|at|down|in|off) the /.test(sd[0]) || sd[2] || / of the /.test(sd[0])) {
        out.side = sd[1] === "left" ? -1 : 1; out.said.push(sd[0].trim());
        var kind = sd[2] || "";
        if (!out.angle) out.angle = /corner|baseline|post|block/.test(kind) ? 60 : /half ?space|elbow/.test(kind) ? 22 : 35;
      }
    }
    if (/\b(tight|narrow|acute) angle\b|\bfrom the by ?line\b|\bnear the corner flag\b/.test(t)) { out.angle = 62; if (out.side == null) out.side = -1; }
    if (/\b(straight on|dead cent(er|re)|from the middle|centrally|head on)\b/.test(t)) { out.side = 0; out.angle = 0; }
    if (out.side == null && out.angle) out.side = 1;
    if (out.side === 0) out.angle = 0;
    return out.dist || out.side != null ? out : null;
  }
  // The words of where the athlete stands, taken out so they do not read as a move ("block at the net").
  var BALL_FROM = /\b(?:from|off|on|of) (?:an? |the )?(corner kick|corner|cross|crossed ball|free kick|throw[- ]in|feed|pass|rebound|lob|set|toss|bounce pass|outlet|screen|down screen|pick|catch|handoff|dribble handoff)\b(?=\s*(?:$|,|then\b|and\b))/;
  function withoutPlace(t) {
    var bf = BALL_FROM.exec(t), pre = bf ? t.slice(0, bf.index).trim() : "";
    if (bf && pre && resolveOne(pre)) t = (pre + " " + t.slice(bf.index + bf[0].length)).replace(/\s+/g, " ").trim();
    // Where the shot goes ("down the line", "cross court", "inside out") is the ball's direction, not another move.
    var aimW = /\s+(?:down the line|up the line|cross ?-?court|inside[- ]out|down the middle)\b/;
    if (aimW.test(t)) { var noAim = t.replace(aimW, " ").replace(/\s+/g, " ").trim(); if (resolveOne(noAim)) t = noAim; }
    var p = placement(t); if (!p) return t;
    // the target stays a word of the move ("shoot at the goal" is a soccer shot, not a jump shot); a spot's sport is said
    var r = t; p.said.forEach(function (w) { r = r.replace(w, p.target && w.indexOf(p.target) >= 0 ? " at the " + p.target + " " : " "); });
    if (p.sport && !namedSports(r).length) r = p.sport + " " + r;
    return r.replace(/\b(from|on|at|of|in) (?=,|$|\bthen\b)/g, " ").replace(/\s+,/g, ",").replace(/\s+/g, " ").trim();
  }
  var GO_BACK = /^(?:and |then |, )?(?:(?:sprint|run|jog|race|dash|go|come|head|hustle)s? back\b|back$|return to (?:the )?(?:start|starting (?:line|point|cone)|line|cone|baseline|end ?line|marker)\b|turn (?:and|around and) (?:sprint|run|jog)\b)/;
  function resolveSteps(t, plain) {
    if (!plain) { var says0 = saysSport(t); if (says0) t = says0 + " " + t; }
    t = t.replace(/\bserve receive\b/g, "pass the serve");
    // Said where the athlete stands: the move is the rest of the words (when they still name one).
    if (!plain) { var np = withoutPlace(t); if (np !== t && np) { var rp = resolveSteps(np, true); if (rp) return rp; } }
    var says = saysSport(t); if (says) t = says + " " + t.replace(/\bserve receive\b/g, "pass the serve");
    // A short list of moves ("dribble, pass, shoot", "squat, lunge and push up"): each item is a step, "then" or not.
    if (t.length <= 90 && t.indexOf(",") >= 0 && !COMBO.test(t) && !/\b(then|followed by|after that)\b/.test(t)) {
      var items = t.split(/\s*,\s*(?:and\s+)?|\s+and\s+(?=[^,]+$)/).map(function (x) { return x.trim(); }).filter(Boolean);
      if (items.length >= 3 && items.every(function (x) { return x.split(/\s+/).length <= 4; })) t = items.join(" then ");
    }
    if (COMBO.test(t)) t = (/box|thai/.test(t) ? "" : "boxing ") + t.replace(/ (combo|combination)$/, "").replace(/(jab|cross|hook|uppercut)(\s*,\s*|\s+and\s+|\s*-\s*|\s+)(?=\w)/g, "$1 then ");
    t = t.replace(/\bthree( ?-?point)(?! stance)/g, "3$1");
    // "rowing sculling", "sculling a single": sculling is the rowing kind (the swimmer's sculling says swim or pool).
    if (/\brow(ing|er)?\b|\bboat\b|\boars?\b|\bregatta\b/.test(t) && !/swim|pool/.test(t)) t = /\brow/.test(t) ? t.replace(/\s*\bsculling\b/g, "").trim() : t.replace(/\bsculling\b/g, "rowing");
    // A list of steps ("dribble, pass, then shoot"): the commas part steps too.
    var written = t.length > 90 && /[a-z]\.\s+[a-z]/.test(t);
    if (/\b(then|followed by|after that)\b/.test(t) || written) t = t.replace(new RegExp(",\\s*(?!(?:then|and then|followed by|after that)\\b)(?=[\\w-]+(?: [\\w-]+){0," + (t.length > 90 ? 6 : 3) + "}\\s*(?:,|\\bthen\\b|\\band then\\b|\\bfinish))", "g"), " then ");
    // "field it and throw", "catch and shoot": a second action is a second step (but not inside a move's own name).
    var whole = tokens(t).join(" ");
    var mine = root.CogniKit && root.CogniKit.moveFor(t, tokens);
    if (mine && mine.exact && !written) return resolveOne(t);
    if (!phrases().some(function (p) { return p.k.join(" ") === whole; }))
      t = t.replace(/,?\s+and\s+(?=(throw|shoot|pass|kick|finish|spike|score|lay ?-?up|dunk|catch|sprint|jump|dribble)\w*\b)/g, " then ");
    // A drill written out in sentences: each sentence is a step too, and the sentences that only say what the drill is
    // for ("This improves lateral quickness") are not steps.
    var long = t.length > 90 && /[a-z]\.\s+[a-z]/.test(t);
    if (long) t = t.replace(/\.\s+(?=[a-z])/g, " ; ");
    // Words of the field, not moves: "the 18-yard box", "the batter's box", "bow side", "on the snap, fire out".
    if (long) t = t.replace(/\b(18|six|6|penalty|batter's|batters|coach's|the) ?-?(yard )?box\b/g, "the area").replace(/\b(bow|stroke) side\b/g, "side").replace(/\bon the (snap|whistle|signal|go|call|cue)\s*,?\s*/g, "");
    var parts = t.split(/\s*(?:,?\s*\b(?:and then|then|followed by|after that|finish(?:ing)? with)\b|;|->|→|\n)\s*/).filter(Boolean);
    if (long) parts = parts.map(function (p) { return p.replace(/\.$/, "").trim(); }).filter(function (p) { return p && !PURPOSE.test(p); });
    if (parts.length > 1) { var kept = parts.filter(function (p) { return !REPEAT.test(p); }); if (kept.length) parts = kept; }
    parts = parts.map(cueless);
    if (parts.length > 1) {
      var sports = namedSports(t), lines = [], reg = root.CogniKit && root.CogniKit.named(t);
      // A movement verb in one step ("then sprint back", "jog to the line") names no sport for the whole drill.
      if (reg && /^(sprint\w*|run\w*|jog\w*|walk\w*|swim\w*|jump\w*|skat\w*|climb\w*|danc\w*|row\w*|cycl\w*|hurdl\w*|skip\w*|throw\w*)$/.test(reg.text)) reg = null;
      if (reg && (!reg.sport.core || !sports.length)) sports = [reg.text];
      // No sport named ("spike the ball", "jump shot from the elbow"): the sport whose own moves the steps use.
      // The ball, racket or net its words bring decides first; then the sport whose moves the steps are.
      if (!sports.length && parts.length > 2) {
        var cue = cueSport(t), gear = !cue && ruleSport([null, equipmentFor(t, "")]), guess = cue ? cue[0] : gear ? ({ football: "american football", hockey: "ice hockey" })[gear] || gear.replace(/_/g, " ") : drillSport(parts);
        if (guess) sports = [guess];
      }
      // A written drill whose words clearly say one sport ("fighting stance", "jab", "uppercut") is that sport, unless
      // it names another outright ("hockey stop" is skiing, "jab" is not a sport's name).
      var said = null;
      if (long) { said = cueSport(t); if (said && said[0] && sports[0] !== said[0] && !(sports.length && new RegExp("\\b" + sports[0] + "\\b").test(t) && K_TITLE(sports[0]))) sports = [said[0]]; }
      // Which sports' motions belong in this drill (a written drill only): the named or guessed sport and its sisters.
      var fit = null;
      if (long) { var cs = cueSport(t) || CUES.filter(function (c) { return c[0] && sports[0] && c[0] === sports[0]; })[0]; if (cs) fit = cs[1]; else if (sports.length) { var sid = sports[0].replace(/ /g, "_"); fit = new RegExp("^" + sid + "$|" + sid); } }
      parts.forEach(function (p) {
        p = countLast(p);
        var lefty = new RegExp(LEFTY.source).test(p);
        if (lefty) p = p.replace(LEFTY, " ").replace(/\s+/g, " ").trim(), LEFTY.lastIndex = 0;
        var plain = p;
        // A turn-around touch ("touch the cone", "touch it") is the same in every sport: no sport in front of it.
        if (sports.length && !/^(?:and )?(?:touch|tag|tap) (?:it|the (?:cone|line|marker|ground|floor|wall))\b/.test(p) && p.indexOf(sports[0]) < 0 && !namedSports(p).length && !RECOVER.test(p) && !(sports[0] === "swimming" && ON_LAND.test(p))) p = sports[0] + " " + p;
        var one = resolveOne(p);
        // A step the sport's rules know nothing about ("slide to the lane line") came back as the sport's signature
        // move: the step's own words say more.
        if (long && one && p !== plain) {
          var bare = resolveOne(sports[0]) || "", mine = resolveOne(plain), key = function (x) { return motionNames(x).filter(function (m, i, a) { return a.indexOf(m) === i; }).sort().join(" "); }, same = function (x) { return x && key(x) === key(bare); };
          if (bare && same(one) && !ACTION.test(plain)) one = mine && !same(mine) ? mine : null;
        }
        // A guessed sport (not named) that turned an action step into its own signature move ("then shoot" in a sprint
        // drill became a sprint start): the step plays its own words.
        if (!long && one && p !== plain && ACTION.test(plain) && !namedSports(t).length) {
          var sig = resolveOne(sports[0]) || "", own1 = resolveOne(plain);
          // only when that sport has no ball skill of its own (a sprint start for "shoot"); a basketball step stays basketball
          var balls1 = root.CogniPack.ballMotions(), ballSig = motionNames(sig).some(function (n) { return balls1.some(function (b) { return b && new RegExp("^" + b + "$").test(n); }); });
          if (sig && !ballSig && motionNames(one).join() === motionNames(sig).join() && own1 && motionNames(own1).join() !== motionNames(sig).join()) one = own1;
        }
        // A motion of another sport is not this drill's: the step's plain words, or nothing.
        if (fit && one && foreign(one, fit)) { var alone = p !== plain ? resolveOne(plain) : null; one = alone && !foreign(alone, fit) ? alone : null; }
        if (one && lefty) one = mirrored(one);
        // Going back the way they came ("sprint back", "and back", "return"): the athlete turns round first, on the
        // touch when there is one, so the run back really goes back (the compiler carries the new facing).
        if (lines.length && GO_BACK.test(plain) && !/backpedal|back ?pedal|backward/.test(plain)) {
          var prevL = lines[lines.length - 1].split("\n"), endL = prevL[prevL.length - 1];
          if (/^shuttle_touch\b/.test(endL) && !/\bturn\(/.test(endL)) { prevL[prevL.length - 1] = endL + " + turn(deg=180)"; lines[lines.length - 1] = prevL.join("\n"); }
          else if (!/\b(turn|pivot_turn)\b/.test(endL)) lines.push("pivot_turn");
          if (!one || /^(?:and |then )?back$/.test(plain) || !/\b(run|walk|backpedal|shuffle|carioca|skip|bound|hop|crawl|skate|swim)\w*\(/.test(one)) { var outRun = lines.filter(function (l) { return /^(sprint_start\n)?run\(/.test(l); }).pop(); one = outRun ? outRun.replace(/^sprint_start\n/, "") : "run(pace=run, times=3)"; }
        }
        if (one) lines.push(one.replace(/(^|\n)loop\s*$/, ""));
      });
      // The same move written as three sentences ("take the catch", "drive with your legs", "draw the handle") is one.
      if (long) lines = lines.filter(function (l, i) { return i === 0 || l !== lines[i - 1]; });
      if (lines.length) return lines.join("\n");
    }
    var single = resolveOne(countLast(cueless(t)));
    // A named sport's request that came back as another sport's move ("penalty shot in hockey" as a soccer kick): the
    // sport's own move for the action said.
    var reg0 = root.CogniKit && root.CogniKit.named(t);
    if (single && reg0 && reg0.sport && reg0.text && new RegExp("\\b" + reg0.text + "\\b").test(t) && !/^(bicycle|bike|cycling|row|rowing|run|running|swim|swimming)$/.test(reg0.text)) {
      var re0 = new RegExp("^" + reg0.sport.id + "$");
      // only another sport's skill is foreign here; a gym training move (a kettlebell swing) belongs to every sport
      if (!drillSport.uses) drillSport(["", ""]);
      var few = !motionNames(single).some(function (n) { return (drillSport.uses[n] || []).some(function (u) { return /^(crossfit|calisthenics|bodybuilding|powerlifting|weightlifting|fitness|aerobics|strongman)$/.test(u.id); }); });
      if (few && foreign(single, re0)) { var act0 = ACTION.exec(t), own0 = act0 && resolveOne(reg0.text + " " + act0[0]); if (own0 && !foreign(own0, re0)) return own0; }
    }
    return single;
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
    if (/triple_jump/.test(s)) return 6;
    if (/hurdle_step/.test(s)) return 5;
    if (/steeplechase_water_jump/.test(s)) return 3;
    if (/broad_jump/.test(s)) return 2.8;
    if (/long_jump/.test(s)) return /run\(/.test(s) ? 6.5 : 3.2;
    return 0;
  }
  // How a two-handed implement swings (Unity's SwingPlan turns the shaft along that path). The last swing of the
  // script decides; a drill without one holds the implement ready.
  var SWING_KIND = { hockey_slap_shot: "slap", hockey_one_timer: "slap", field_hockey_drag_flick: "sweep", lacrosse_overhand_shot: "lacrosse", golf_bunker_shot: "chip", softball_slap_hit: "bat",
    cricket_cover_drive: "drive", cricket_pull_shot: "bat", cricket_sweep: "bat", cricket_square_cut: "bat", cricket_scoop: "drive", low_two_hand_swing: "golf", chip_swing: "chip", putt: "putt", two_hand_ground_strike: "slap", wrist_shot: "sweep", push_pass: "sweep",
    saucer_pass: "sweep", level_two_hand_swing: "bat", sweep_shot: "bat", vertical_two_hand_swing: "drive", forward_defense: "defend", bunt: "bunt",
    hurley_strike: "hurl", croquet_swing: "croquet", cue_stroke: "cue", overhead_two_hand_strike: "lacrosse", two_hand_backhand: "backhand", stick_cradle: "cradle" };
  function swingOf(script, equipment) {
    var held = (equipment || []).filter(function (e) { return e.role === "held" && PropStrikers[e.prop]; })[0];
    if (!held) return "";
    var names = motionNames(script), kind = "";
    names.forEach(function (n) { if (SWING_KIND[n]) kind = SWING_KIND[n]; });
    if (/racket|paddle/.test(held.prop)) return kind === "backhand" && held.prop === "tennis_racket" && !names.some(function (n) { return /forehand|overhead|volley|serve|block|one_hand/.test(n); }) ? kind : "";
    if (kind) return kind;
    if (names.some(function (n) { return /throw|arm_strike/.test(n); })) return "";
    if (held.prop === "cue_stick") return "";
    return /stick$|golf|croquet/.test(held.prop) ? (held.prop === "lacrosse_stick" ? "cradle" : "stick") : "shoulder";
  }
  // Which hand the athlete plays with: a script whose strokes are all said left-handed ("left handed golf swing"
  // mirrors every line) is a left-hander whatever the page's Hand choice; else the choice. Unity plans the swing,
  // the ball's contact and the stance from this, so the page must never send the choice alone.
  function sideOf(script, chosen) {
    var lines = String(script || "").split("\n").filter(function (l) { return motionNames(l).some(function (n) { return SWING_KIND[n] || !/^(stand|stance|ready_arms|guard|fighting_stance|loop)$/.test(n); }); });
    if (lines.length && lines.every(function (l) { return /\bside=left\b/.test(l); })) return "left";
    return chosen === "left" ? "left" : "right";
  }
  // The athlete is left-handed (not one step's move): "I am a left-handed player", "as a southpaw", "left-handed golf swing".
  var LEFT_ATHLETE = /\b(i am|i'm|you are|you're|as an?|for an?|be an?)\s+(an?\s+)?(left[- ]?(handed|footed)|lefty|leftie|southpaw)\b|\bleft[- ]?(handed|footed|hander|footer) (player|athlete|batter|pitcher|golfer|boxer|kicker|hitter|shooter|swimmer|bowler|server)s?\b|\bsouthpaw\b|\blefty\b|\bleftie\b/;
  function leftAthlete(text) { var t = normalizeText(text).text.toLowerCase(), written = t.length > 90 && /[a-z]\.\s+[a-z]/.test(t); LEFTY.lastIndex = 0; var any = LEFTY.test(t); LEFTY.lastIndex = 0; return written ? LEFT_ATHLETE.test(t) : any; }
  root.CogniPack = { extendClip: extendClip, ENGLISH: ENGLISH, saysSport: saysSport, placement: placement, withoutPlace: withoutPlace, pack: pack, sideOf: sideOf, leftAthlete: leftAthlete, mirrored: mirrored, drillSport: drillSport, lineTimes: lineTimes, airSpeed: airSpeed, swingOf: swingOf, LIBRARY: LIBRARY, equipmentFor: equipmentFor, motionNames: motionNames, ballMotions: function () { var l = []; ["head", "kick", "feet", "hands", "catch", "play", "swing"].forEach(function (k) { l = l.concat(ACTS[k].source.replace(/[\^$()]/g, "").split("|")); }); return l; },
    bareSport: bareSport, swims: swims, dives: dives, inWater: inWater, STRIDE: STRIDE,
    normalizeText: normalizeText, resolveLocal: resolveLocal, isIdleScript: isIdleScript, editDistance: editDistance };
})(typeof self !== "undefined" ? self : this);
