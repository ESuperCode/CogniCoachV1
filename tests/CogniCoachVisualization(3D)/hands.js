/* Wrists and fingers. The motion compiler's skeleton ends at the forearm; this works out what the hands do from the
   finished frames, so every motion has them, and every edit of a script keeps them in time:
     - a throw, shot, pass, serve or strike lays the wrist back and snaps it through at the hand's fastest moment;
     - a palm that carries weight (push-up, handstand, bear crawl, tuck of a burpee) lies flat on the floor;
     - loose hands trail the arm a little, the way a hand on a wrist does;
     - fingers: fist for a punch, flat for a swimming pull, spread for a catch or a block, pointing, relaxed otherwise;
     - hands(...) in a script line says it outright: hands(both=fist), hands(right=point, left=relaxed),
       hands(right=open, wrist=-50), hands(both=fist, times=4), hands(wrist=circle, times=3), hands(right=open, wrist=snap).
   Fingers closing on a ball, a handle or a bar are not here: Unity closes the hand on whatever it really holds, for
   exactly as long as it holds it (AthleteBody.Fingers).
   Output: per frame, left hand then right: wrist x, y, z (Unity Euler degrees in the forearm's frame), then index,
   middle, ring, little and thumb curl (0 straight, 1 fist) and spread (0 together, 1 wide). */
(function (root) {
  "use strict";
  var STRIDE = 18, D = Math.PI / 180, U = 1.75 / 82;
  // ------------------------------------------------------------------------------------------------ small rotation maths
  function mul(a, b) { var o = []; for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) o.push(a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]); return o; }
  function T(m) { return [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]; }
  function mv(m, v) { return [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]]; }
  function rx(d) { var c = Math.cos(d * D), s = Math.sin(d * D); return [1, 0, 0, 0, c, -s, 0, s, c]; }
  function ry(d) { var c = Math.cos(d * D), s = Math.sin(d * D); return [c, 0, s, 0, 1, 0, -s, 0, c]; }
  function rz(d) { var c = Math.cos(d * D), s = Math.sin(d * D); return [c, -s, 0, s, c, 0, 0, 0, 1]; }
  function euler(x, y, z) { return mul(mul(ry(y), rx(x)), rz(z)); }
  function toEuler(m) {
    var x = Math.asin(Math.max(-1, Math.min(1, -m[5]))), y, z;
    if (Math.abs(Math.cos(x)) > 1e-6) { y = Math.atan2(m[2], m[8]); z = Math.atan2(m[3], m[4]); } else { y = Math.atan2(-m[6], m[0]); z = 0; }
    return [x / D, y / D, z / D];
  }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function len(a) { return Math.sqrt(dot(a, a)); }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function toQuat(m) {
    var t = m[0] + m[4] + m[8], s, q;
    if (t > 0) { s = Math.sqrt(t + 1) * 2; q = [(m[7] - m[5]) / s, (m[2] - m[6]) / s, (m[3] - m[1]) / s, s / 4]; }
    else if (m[0] > m[4] && m[0] > m[8]) { s = Math.sqrt(1 + m[0] - m[4] - m[8]) * 2; q = [s / 4, (m[1] + m[3]) / s, (m[2] + m[6]) / s, (m[7] - m[5]) / s]; }
    else if (m[4] > m[8]) { s = Math.sqrt(1 + m[4] - m[0] - m[8]) * 2; q = [(m[1] + m[3]) / s, s / 4, (m[5] + m[7]) / s, (m[2] - m[6]) / s]; }
    else { s = Math.sqrt(1 + m[8] - m[0] - m[4]) * 2; q = [(m[2] + m[6]) / s, (m[5] + m[7]) / s, s / 4, (m[3] - m[1]) / s]; }
    return q;
  }
  function fromQuat(q) {
    var x = q[0], y = q[1], z = q[2], w = q[3];
    return [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)];
  }
  function nlerp(a, b, u) {
    var s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1, q = [0, 1, 2, 3].map(function (i) { return a[i] * (1 - u) + b[i] * s * u; }), n = Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]) || 1;
    return q.map(function (v) { return v / n; });
  }
  function smooth(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }

  // ------------------------------------------------------------------------------------------------ what hands do
  // Finger shapes: index, middle, ring, little, thumb, spread.
  var SHAPES = {
    relaxed: [0.2, 0.26, 0.31, 0.36, 0.25, 0.2], open: [0.06, 0.06, 0.08, 0.1, 0.05, 0.45], flat: [0.02, 0.02, 0.02, 0.03, 0.3, 0],
    spread: [0.08, 0.06, 0.08, 0.1, 0, 1], cup: [0.22, 0.2, 0.22, 0.26, 0.1, 0.6], fist: [1, 1, 1, 1, 1, 0], loose_fist: [0.55, 0.62, 0.68, 0.74, 0.5, 0],
    grip: [0.8, 0.82, 0.85, 0.88, 0.8, 0], hook: [0.62, 0.66, 0.7, 0.74, 0.3, 0], claw: [0.42, 0.4, 0.42, 0.46, 0.35, 0.7], point: [0, 0.95, 1, 1, 0.9, 0],
    thumbs_up: [1, 1, 1, 1, 0, 0], pinch: [0.45, 0.35, 0.3, 0.3, 0.75, 0.1], peace: [0, 0, 1, 1, 1, 0.8], ok: [0.55, 0.15, 0.12, 0.12, 0.8, 0.5], blade: [0.02, 0.02, 0.02, 0.03, 0.5, 0]
  };
  var SAME = { closed: "fist", clenched: "fist", rock: "fist", wide: "spread", star: "spread", straight: "flat", palm: "flat", neutral: "relaxed", loose: "relaxed", natural: "relaxed", index: "point", pointing: "point", thumb: "thumbs_up", thumbs: "thumbs_up", hold: "grip", cupped: "cup", catch: "cup" };
  // A hand at the moment it lets go of, or hits, something. Keys: seconds from that moment, bend towards the palm
  // (minus: laid back), tilt towards the thumb. after: the fingers once it has gone.
  var SNAP = {
    shot: { k: [[-0.6, -8, 0], [-0.28, -62, 0], [-0.08, -52, 0], [0.02, 0, 0], [0.11, 62, 0], [0.55, 58, 0], [0.95, 5, 0]], after: "open", off: [[-0.5, -20, 0], [-0.1, -35, 0], [0.3, -18, 0], [0.8, 0, 0]] },
    finger: { k: [[-0.5, -10, 0], [-0.2, -40, 0], [-0.05, -28, 0], [0.04, 10, 0], [0.14, 40, 0], [0.5, 25, 0], [0.8, 0, 0]], after: "open" },
    throw: { k: [[-0.5, 0, 0], [-0.22, -34, 0], [-0.07, -46, 0], [0, -6, 0], [0.08, 50, 0], [0.3, 28, 0], [0.65, 0, 0]], after: "open" },
    under: { k: [[-0.5, 0, 0], [-0.2, -32, 0], [-0.05, -20, 0], [0.04, 16, 0], [0.14, 38, 0], [0.45, 18, 0], [0.8, 0, 0]], after: "open" },
    push: { k: [[-0.5, -20, 0], [-0.22, -55, 0], [-0.08, -50, 0], [0.02, -4, 0], [0.12, 48, 0], [0.4, 35, 0], [0.8, 0, 0]], after: "open" },
    set: { k: [[-0.5, -30, 0], [-0.2, -52, 0], [-0.05, -42, 0], [0.04, 0, 0], [0.14, 22, 0], [0.45, 10, 0], [0.8, 0, 0]], after: "spread" },
    disc_back: { k: [[-0.6, 10, 0], [-0.25, 52, -8], [-0.08, 46, -10], [0, 4, 0], [0.07, -34, 6], [0.3, -22, 4], [0.7, 0, 0]], after: "point" },
    disc_flick: { k: [[-0.6, -10, 0], [-0.25, -50, 0], [-0.08, -64, 0], [0, -14, 0], [0.07, 40, 0], [0.3, 24, 0], [0.7, 0, 0]], after: "peace" },
    racket: { k: [[-0.45, -8, 0], [-0.18, -26, 0], [-0.07, -30, 0], [0, -10, 0], [0.1, 16, 0], [0.35, 8, 0], [0.7, 0, 0]] },
    racket_back: { k: [[-0.45, 4, 0], [-0.18, 18, 0], [-0.07, 20, 0], [0, 4, 0], [0.1, -14, 0], [0.35, -8, 0], [0.7, 0, 0]] },
    overhead: { k: [[-0.45, -8, 0], [-0.2, -24, 0], [-0.06, -28, 0], [0, -4, 0], [0.09, 30, 0], [0.35, 16, 0], [0.7, 0, 0]] },
    palm_hit: { k: [[-0.45, -10, 0], [-0.2, -38, 0], [-0.06, -36, 0], [0, -8, 0], [0.09, 46, 0], [0.35, 24, 0], [0.7, 0, 0]], after: "open" },
    cast: { k: [[-0.45, 0, 0], [-0.2, 0, 24], [-0.06, 0, 26], [0.06, 0, -18], [0.3, 0, -10], [0.7, 0, 0]] },
    soft: { k: [[-0.5, -18, 0], [-0.12, -34, 0], [0.04, -12, 0], [0.2, 4, 0], [0.6, 0, 0]] }
  };
  // Which motions do what. hands: "one" (the faster hand), "both"; fingers: the shape while the line plays.
  var MOVES = [
    [/one_hand_set_shot|fadeaway|jump_shot|^wheelchair_shot|korfball|netball_shot|water_polo_lob/, { snap: "shot", hands: "one" }],
    [/hook_shot|lay_up|finger_roll|euro_step/, { snap: "finger", hands: "one" }],
    [/^dunk$/, { snap: "under", hands: "one", fingers: "cup" }],
    [/backhand_disc_throw|disc_golf_drive/, { snap: "disc_back", hands: "one" }],
    [/sidearm_flick_throw|frisbee_hammer/, { snap: "disc_flick", hands: "one" }],
    [/shot_put|push_throw/, { snap: "push", hands: "one" }],
    [/chest_pass|bounce_pass|two_hand_overhead_throw|wall_ball|medicine_ball|two_hand_side_pass|netball_lean_pass|keg_toss/, { snap: "push", hands: "both" }],
    [/overhead_two_hand_set|^set_position$|hands_target/, { snap: "set", hands: "both", fingers: "cup" }],
    [/overhand_throw|handball_pass|dodge_ball_throw|goalkeeper_throw|water_polo_shot|handball_jump|handball_dive|baseball_pitch|tchoukball|dart_throw|axe_throw|cricket_fast_bowl|spin_bowl|straight_arm_bowl|roundnet/, { snap: "throw", hands: "one" }],
    [/underhand|under_?arm|windmill_throw|petanque|lawn_bowl|bowling_hook|goalball_throw|yo_yo_throw|handoff|ribbon|flag_pull|shuffleboard/, { snap: "under", hands: "one" }],
    [/overhead_arm_strike|volleyball_jump_serve|high_five|jumping_overhead_serve$/, { snap: "palm_hit", hands: "one" }],
    [/jump_smash|bandeja|vibora|overhead_serve/, { snap: "overhead", hands: "one" }],
    [/one_hand_backhand|backhand_block|slice_backhand|backhand_flick|backhand_clear|polo_backhand/, { snap: "racket_back", hands: "one" }],
    [/forehand|punch_volley|table_tennis|pickleball|padel|drop_shot|lob_shot|squash|badminton/, { snap: "racket", hands: "one" }],
    [/fishing_cast|fly_casting|lasso/, { snap: "cast", hands: "one" }],
    [/^catch$|two_hand_catch|over_shoulder_catch|alley_oop|goalkeeper_set|hands_up_ready|fielder_ready|slip_catch|keeper|side_dive|rhythmic_throw_catch|high_mark/, { fingers: "cup", wrist: -22 }],
    [/arms_up_block|defensive_stance|denial_stance|help_side|post_up|volleyball_pancake|goalball_block|eggbeater/, { fingers: "spread", wrist: -14 }],
    [/forearm_platform|platform_ready/, { fingers: "fist", wrist: 14 }],
    [/jab|^cross$|hook$|uppercut|punch|boxing|^guard$|fighting_stance|speed_bag|fist_pump|knee_strike|karate_lunge|reverse_punch|rising_block|low_block|outside_block|high_block|elbow_strike|fist_pass|_kick$|kick_high|two_fist|front_stance|horse_stance|muay|ground_and_pound|teep/, { fingers: "fist" }],
    [/knife_hand|tai_chi|kung_fu_palm|sumo_tsuppari|karate_chop/, { fingers: "flat" }],
    [/grappling|clinch|takedown|wrestl|judo|bjj|hip_throw|shoulder_throw|closed_guard|mount_position|side_control|raid_touch|form_tackle|jackal|kabaddi|arm_wrestle|sprawl|sumo|dance_hold/, { fingers: "claw" }],
    [/front_crawl|butterfly_stroke|back_crawl|backstroke|breaststroke|sculling|streamline|dive|sidestroke|dog_paddle|freestyle|dolphin|flutter_kick$|tread|duck_dive|diving|artistic_|survival_float/, { fingers: "flat" }],
    [/^run$|sprint|_skip$|high_knees|butt_kicks|bounding|race_walk|steeplechase|long_jump|triple_jump/, { fingers: "loose_fist" }],
    [/pull_up|chin_up|dead_hang|muscle_up|toes_to_bar|hanging|lever|skin_the_cat|high_bar|parallel_bars|support_hold|iron_cross|l_sit|dips|bench_dip|climb|rope_|silks|pole_|human_flag|dyno|planche_rings|paraglide|hang_glide|kitesurf|windsurf|water_ski|wakeboard|sailing|horse|jockey|trot|canter|gallop|rodeo|polo|cycling|bmx|bike|motor|scooter|steer|jet_ski|row|paddl|kayak|canoe|dragon_boat|ski_|snowplough|double_pole|telemark|herringbone|side_step_climb|downhill_tuck|carving|stick|sled|tug_of_war|battle_ropes|jump_rope|pulldown|cable|landmine|press$|curl|row$|raise$|deadlift|squat_hold|snatch|clean|jerk|kettlebell|carry|shrugs|fly$|pushdown|pullover|lat_|foosball|fencing|sabre|epee|kendo|sword|staff|escrima|archery|aim|shotgun|hammer_throw|caber|truck_pull|joust|tent_peg|elliptical|stair_climber|wheelchair|hand_cycling/, { fingers: "grip" }],
    [/^point$|signal/, { fingers: "point" }], [/^wave$/, { fingers: "open", wave: 1 }], [/clap|prayer|lotus|mountain_pose|warrior|tree_pose|triangle|half_moon|stretch|chest_opener|arabesque|port_de|ballet|plie|releve|leap|pirouette|cheer|jumping_jack|star_jump|arms_out|arms_overhead|arm_circles|streamline|t_signal|beam|rhythmic|_skating|spin$|passe|attitude|tendu/, { fingers: "flat" }],
    [/hand_dribble|crossover_dribble|between_legs|behind_back|stiff_arm/, { fingers: "cup", loose: 1.6 }],
    [/juggle_three|juggling/, { fingers: "cup", wrist: -10 }],
    [/chess|checkers|pinch|reload/, { fingers: "pinch" }], [/esports|drone|race_car/, { fingers: "claw" }], [/arms_crossed|hands_on_hips|hands_on_head|hands_on_knees/, { fingers: "relaxed" }],
    [/double_biceps|lat_spread|most_muscular|side_chest/, { fingers: "fist" }]
  ];
  // Fingers on the floor or reaching for it, not a palm taking weight.
  var LIGHT = /touch|reach|sprint_start|blocks_|three_point|four_point|pick_up|scoop|toe_touch|curling|forward_fold|stretch|shuttle|pancake|ground_ball|hopscotch|diver|luge|dead_bug|lie_|glute|crunch|sit_up|floor_press|sweep/;

  function moveOf(name) { for (var i = 0; i < MOVES.length; i++) if (MOVES[i][0].test(name)) return MOVES[i][1]; return null; }
  function namesIn(line) { var p = line.parts || {}, o = []; ["right_arm", "left_arm", "body", "spine", "right_leg", "left_leg"].forEach(function (k) { if (p[k] && o.indexOf(p[k]) < 0) o.push(p[k]); }); return o; }

  // ------------------------------------------------------------------------------------------------ the arms, solved
  var OFF = { neck: [0, 30, 0], lh: [-6, -1, 0], rh: [6, -1, 0], thigh: [0, -16.5, 0], ls: [-14, 22.5, 0], rs: [14, 22.5, 0], upper: [0, -15, 0], hand: [0, -16, 0], wrist: [0, -12.9, 0], foot: [0, -20, 0] };
  function solve(f) {
    function q(j) { return euler(+f[j + "x"] || 0, +f[j + "y"] || 0, +f[j + "z"] || 0); }
    var body = euler(+f.positionx || 0, +f.positiony || 0, +f.positionz || 0), hip = mul(body, q("hip")), spine = mul(body, q("spine")), P = [0, 37.5 + (+f.rooty || 0) / U, 0], o = { body: body, pelvis: P };
    [["l", "left"], ["r", "right"]].forEach(function (s) {
      var sh = mul(spine, q(s[1] + "shoulder")), el = mul(sh, q(s[1] + "elbow")), S = add(P, mv(spine, OFF[s[0] + "s"])), E = add(S, mv(sh, OFF.upper));
      var th = mul(hip, q(s[1] + "hip")), kn = mul(th, q(s[1] + "knee")), K = add(add(P, mv(hip, OFF[s[0] + "h"])), mv(th, OFF.thigh));
      o[s[0]] = { m: el, elbow: E, wrist: add(E, mv(el, OFF.wrist)), hand: add(E, mv(el, OFF.hand)), shoulder: S, sole: add(K, mv(kn, OFF.foot)) };
    });
    return o;
  }
  // Wrist bend towards the palm, tilt towards the thumb, as a rotation in the forearm's frame. side: 1 right, -1 left.
  function bend(flex, dev, side) { return mul(rz(-side * flex), rx(-dev)); }
  function along(keys, t) {
    if (t <= keys[0][0]) { var a = smooth((t - keys[0][0] + 0.25) / 0.25); return [keys[0][1] * a, keys[0][2] * a]; }
    for (var i = 1; i < keys.length; i++) if (t <= keys[i][0]) { var u = smooth((t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0])); return [keys[i - 1][1] + (keys[i][1] - keys[i - 1][1]) * u, keys[i - 1][2] + (keys[i][2] - keys[i - 1][2]) * u]; }
    return [0, 0];
  }

  // frames: the compiler's, with fps; lines: plan.lines ({ seconds, parts, hands }). Returns { data, stride, events, frames }:
  // frames differ from those given only in the forearm's own roll (a planted palm turns the forearm with it).
  function track(frames, fps, lines, opts) {
    opts = opts || {};
    var n = frames.length; if (!n) return null;
    fps = fps || 24; lines = lines || [];
    var pose = frames.map(solve), data = new Array(n * STRIDE), events = [], out = frames;
    // Lines are timed at the compiler's own rate; the clip may be played slower or faster.
    var total = lines.reduce(function (a, l) { return a + (+l.seconds || 0); }, 0), k = opts.scale || 1, t0 = 0;
    var spans = lines.map(function (l) { var d = (+l.seconds || 0) * k, s = { a: t0, b: t0 + d, names: namesIn(l), said: l.hands || null }; t0 += d; return s; });
    if (spans.length) spans[spans.length - 1].b = Math.max(spans[spans.length - 1].b, Math.min(n / fps, t0 + 0.6));
    else spans = [{ a: 0, b: n / fps, names: [], said: null }];
    var SIDES = [["l", -1], ["r", 1]], flex = [[], []], dev = [[], []], shape = [[], []], lock = [[], []], spd = [];
    SIDES.forEach(function (S, h) {
      var v = [];
      for (var i = 0; i < n; i++) { var a = pose[Math.max(0, i - 1)], b = pose[Math.min(n - 1, i + 1)], g = Math.max(1, Math.min(n - 1, i + 1) - Math.max(0, i - 1)); v.push(len(sub(sub(b[S[0]].hand, b.pelvis), sub(a[S[0]].hand, a.pelvis))) * U * fps / g); }
      spd.push(v);
    });
    // The moments: in each line that throws or hits, the hand's fastest moments going out (not the recovery).
    function peaks(h, a, b) {
      var lo = Math.max(1, Math.round(a * fps)), hi = Math.min(n - 2, Math.round(b * fps)), best = 0, at = [];
      for (var i = lo; i <= hi; i++) best = Math.max(best, score(h, i));
      if (best < 0.8) return at;
      for (i = lo; i <= hi; i++) {
        var s = score(h, i); if (s < best * 0.72 || s < score(h, i - 1) || s < score(h, i + 1)) continue;
        if (at.length && i - at[at.length - 1] < 0.45 * fps) { if (s > score(h, at[at.length - 1])) at[at.length - 1] = i; } else at.push(i);
      }
      return at;
    }
    // Speed away from the shoulder or forward: a backswing is fast too, but goes the other way.
    function score(h, i) {
      var S = SIDES[h][0], a = pose[Math.max(0, i - 1)], b = pose[Math.min(n - 1, i + 1)], m = sub(sub(b[S].hand, b.pelvis), sub(a[S].hand, a.pelvis)), f = mv(b.body, [0, 0, 1]), sp = len(m) || 1;
      var fwd = dot(m, f) / sp, r = sub(b[S].hand, b[S].shoulder), reach = dot(m, r) / (sp * (len(r) || 1));
      return spd[h][i] * (0.55 + 0.45 * Math.max(fwd, reach * 0.8));
    }
    var i, h;
    for (i = 0; i < n; i++) for (h = 0; h < 2; h++) { flex[h][i] = 0; dev[h][i] = 0; lock[h][i] = 0; shape[h][i] = SHAPES.relaxed; }
    spans.forEach(function (sp) {
      var mv0 = null, i0 = Math.max(0, Math.round(sp.a * fps)), i1 = Math.min(n, Math.round(sp.b * fps));
      var moves = sp.names.map(moveOf).filter(Boolean);
      mv0 = moves.filter(function (m) { return m.snap; })[0] || null;
      var hold = moves.filter(function (m) { return m.fingers; })[0];
      for (var i = i0; i < i1; i++) for (var h = 0; h < 2; h++) {
        if (hold && !(mv0 && hold !== mv0)) { shape[h][i] = SHAPES[hold.fingers]; if (hold.wrist) flex[h][i] += hold.wrist; }
        if (moves.some(function (m) { return m.wave; })) { var hi = pose[i][SIDES[h][0]].hand[1] > pose[i].pelvis[1] + 20; if (hi) dev[h][i] += 24 * Math.sin((i / fps) * 2 * Math.PI * 1.9); else shape[h][i] = SHAPES.relaxed; }
      }
      if (mv0) {
        var S = SNAP[mv0.snap], pk = [peaks(0, sp.a, sp.b), peaks(1, sp.a, sp.b)], top = [0, 1].map(function (h) { return pk[h].reduce(function (a, i) { return Math.max(a, score(h, i)); }, 0); });
        var use = mv0.hands === "both" ? [0, 1] : [top[1] >= top[0] * 0.95 ? 1 : 0];
        use.forEach(function (h) {
          pk[h].forEach(function (i) { events.push({ t: i / fps, hand: h ? "right" : "left", snap: mv0.snap }); apply(S, h, i / fps, false); });
          if (S.off && mv0.hands !== "both") pk[h].forEach(function (i) { apply({ k: S.off, after: "open" }, 1 - h, i / fps, true); });
        });
      }
      if (sp.said) say(sp.said, sp, i0, i1);
    });
    function apply(S, h, te, soft) {
      var from = S.k[0][0] - 0.25, to = S.k[S.k.length - 1][0];
      for (var i = Math.max(0, Math.floor((te + from) * fps)); i < Math.min(n, Math.ceil((te + to) * fps)); i++) {
        var t = i / fps - te, q = along(S.k, t);
        if (Math.abs(q[0]) + Math.abs(q[1]) > Math.abs(flex[h][i]) + Math.abs(dev[h][i])) { flex[h][i] = q[0]; dev[h][i] = q[1]; }
        lock[h][i] = Math.max(lock[h][i], 0.85);
        if (S.after && t > -0.02 && t < to) shape[h][i] = SHAPES[S.after];
      }
    }
    // hands(...): what the script says outright. It beats everything above.
    function say(list, sp, i0, i1) {
      list.forEach(function (a) {
        var each = [a.left !== undefined ? a.left : a.both, a.right !== undefined ? a.right : a.both], which = [a.left !== undefined || a.both !== undefined, a.right !== undefined || a.both !== undefined];
        if (!which[0] && !which[1]) which = a.side === "left" ? [true, false] : a.side === "right" ? [false, true] : [true, true];
        var times = Math.max(0, +a.times || 0), w = a.wrist, num = typeof w === "number" ? Math.max(-80, Math.min(80, w)) : w === "back" ? -55 : w === "bent" || w === "down" ? 55 : null;
        for (var h = 0; h < 2; h++) {
          if (!which[h]) continue;
          var name = each[h] === undefined ? null : String(each[h]).toLowerCase(), want = name && (SHAPES[name] || SHAPES[SAME[name]]) || null, still = sp.names.every(function (x) { return /^(stand|ready_arms|hands_up_ready|stance|point)$/.test(x); }), was = i0 ? shape[h][i0 - 1] : /fist|point|claw|thumb|grip/.test(name || "") ? SHAPES.open : SHAPES.loose_fist;
          for (var i = i0; i < i1; i++) {
            var u = (i - i0) / Math.max(1, i1 - i0), c = times ? 0.5 - 0.5 * Math.cos(2 * Math.PI * times * u) : 1, ph = 2 * Math.PI * (times || 2) * u;
            // Where the hands are all there is to see, the shape is made in front of the viewer, not already there.
            if (want && !times && still) { var e = smooth((i - i0) / fps / 0.45 - 0.35); shape[h][i] = want.map(function (v, j) { return was[j] + (v - was[j]) * e; }); }
            else if (want) { var base = times ? name === "open" || name === "spread" ? SHAPES.fist : SHAPES.open : want; shape[h][i] = want.map(function (v, j) { return base[j] + (v - base[j]) * c; }); }
            if (num !== null) { flex[h][i] = num * c; dev[h][i] = 0; lock[h][i] = 1; }
            else if (w === "circle") { flex[h][i] = 42 * Math.sin(ph); dev[h][i] = 22 * Math.cos(ph); lock[h][i] = 1; }
            else if (w === "wave") { flex[h][i] = 0; dev[h][i] = 24 * Math.sin(ph * 1.5); lock[h][i] = 1; }
            else if (w === "straight" || w === "firm") { flex[h][i] = dev[h][i] = 0; lock[h][i] = 1; }
          }
          if (w === "snap" || w === "flick") {
            // On the throw or hit of this line if there is one, else in the middle (times: that many, evenly).
            var pk = peaks(h, sp.a, sp.b), at = pk.length ? pk.map(function (i) { return i / fps; }) : [];
            if (!at.length) for (var q = 0; q < Math.max(1, times); q++) at.push(sp.a + (sp.b - sp.a) * (q + 0.5) / Math.max(1, times));
            at.forEach(function (t) { events.push({ t: t, hand: h ? "right" : "left", snap: "said" }); apply(SNAP.throw, h, t, false); });
          }
        }
      });
    }
    // ---- the trailing hand: a light mass on a springy wrist, driven by how the forearm moves
    var loose = [[], []];
    SIDES.forEach(function (S, h) {
      var ang = [0, 0], vel = [0, 0], dt = 1 / fps;
      for (var pass = opts.loop === false ? 1 : 0; pass < 2; pass++) for (var i = 0; i < n; i++) {
        var a = pose[Math.max(0, i - 1)][S[0]].wrist, b = pose[i][S[0]].wrist, c = pose[Math.min(n - 1, i + 1)][S[0]].wrist, edge = i === 0 || i === n - 1;
        var acc = edge ? [0, 0, 0] : [0, 1, 2].map(function (j) { return (a[j] + c[j] - 2 * b[j]) * U * fps * fps; }), m = T(pose[i][S[0]].m), q = mv(m, acc);
        var want = [S[1] * q[0] * 0.55, -q[2] * 0.3];           // thrown towards the palm side, the hand lags to the back
        want = want.map(function (v, j) { return Math.max(-22, Math.min(22, v)) * (j ? 0.7 : 1); });
        for (var s = 0; s < 4; s++) for (var j = 0; j < 2; j++) { vel[j] += ((want[j] - ang[j]) * 260 - vel[j] * 22) * dt / 4; ang[j] += vel[j] * dt / 4; }
        if (pass) loose[h].push([ang[0], ang[1]]);
      }
    });
    // ---- a palm on the floor
    var plant = [[], []], half = [[], []];
    SIDES.forEach(function (S, h) {
      for (var i = 0; i < n; i++) {
        var p = pose[i], a = p[S[0]], y = a.hand[1] * U, w = 1 - smooth((y - 0.09) / 0.08), here = spans.filter(function (s) { return i / fps >= s.a && i / fps < s.b; })[0] || spans[0];
        var up = mv(p.body, [0, 1, 0]), fw = mv(p.body, [0, 0, 1]), down = -mv(a.m, [0, -1, 0])[1];
        if (w > 0 && (here.names.some(function (x) { return LIGHT.test(x); }) || a.shoulder[1] * U < 0.3 || down < 0.35)) w = 0;
        // Holding something on the floor (a push-up on dumbbells is rare; a deadlift's bar is not): only when the body is low or upside down.
        if (w > 0 && up[1] > 0.75) w = 0;
        if (w <= 0) { plant[h].push([0, null]); continue; }
        var inv = smooth((-up[1] - 0.3) / 0.4), d = [up[0] * (1 - inv) - fw[0] * inv, 0, up[2] * (1 - inv) - fw[2] * inv], L = len(d);
        if (L < 0.05) { d = [fw[0], 0, fw[2]]; L = len(d) || 1; }
        d = d.map(function (v) { return v / L; });
        // hand axes in the world: x out of the back of the right hand (into the palm side of the left), y back to the wrist
        var X = [0, S[1], 0], Y = [-d[0], 0, -d[2]], Z = cross(X, Y), H = [X[0], Y[0], Z[0], X[1], Y[1], Z[1], X[2], Y[2], Z[2]];
        plant[h].push([w, mul(T(a.m), H)]);
      }
    });
    // ---- put together, smoothed
    for (i = 0; i < n; i++) for (h = 0; h < 2; h++) {
      var sd = SIDES[h][1], lk = 1 - lock[h][i], mvs = 1, o = i * STRIDE + h * 9;
      var R = bend(Math.max(-75, Math.min(80, flex[h][i] + loose[h][i][0] * lk * mvs)), Math.max(-30, Math.min(30, dev[h][i] + loose[h][i][1] * lk * mvs)), sd), q = toQuat(R);
      if (plant[h][i][0] > 0) q = nlerp(q, toQuat(plant[h][i][1]), plant[h][i][0]);
      half[h].push(q);
    }
    var fing = [[], []];
    for (h = 0; h < 2; h++) {
      var r = Math.max(1, Math.round(0.05 * fps)), pf = Math.max(1, Math.round(0.06 * fps));
      for (i = 0; i < n; i++) {
        var f6 = [0, 0, 0, 0, 0, 0], ws = 0;
        for (var g = -pf; g <= pf; g++) { var ii = Math.max(0, Math.min(n - 1, i + g)), wt = pf + 1 - Math.abs(g), src = plant[h][ii][0] > 0.5 ? [0.03, 0.03, 0.03, 0.04, 0.1, 0.8] : shape[h][ii]; ws += wt; for (var j = 0; j < 6; j++) f6[j] += src[j] * wt; }
        fing[h].push(f6.map(function (v) { return v / ws; }));
      }
      var src0 = half[h], sm = [];
      for (i = 0; i < n; i++) {
        var fast = lock[h][i] > 0 || plant[h][i][0] <= 0, acc2 = src0[i];
        // A planted hand comes on and off over a few frames; a snap is left as sharp as it was keyed.
        if (!fast || src0[Math.max(0, i - r)] && plant[h][Math.max(0, i - r)][0] > 0 || plant[h][Math.min(n - 1, i + r)][0] > 0) for (var gg = 1; gg <= r; gg++) { acc2 = nlerp(acc2, nlerp(src0[Math.max(0, i - gg)], src0[Math.min(n - 1, i + gg)], 0.5), 0.35); }
        sm.push(acc2);
      }
      half[h] = sm;
    }
    for (i = 0; i < n; i++) for (h = 0; h < 2; h++) {
      var qq = half[h][i], oo = i * STRIDE + h * 9;
      // Turning the palm over is done by the whole forearm: half of the roll goes to the forearm itself.
      var tw = 2 * Math.atan2(qq[1], qq[3]) / D; tw = ((tw + 540) % 360) - 180;
      var W = fromQuat(qq);
      if (Math.abs(tw) > 4) {
        if (out === frames) out = frames.slice();
        if (out[i] === frames[i]) out[i] = Object.assign({}, frames[i]);
        var el = h ? "rightelbow" : "leftelbow", e = toEuler(mul(euler(+frames[i][el + "x"] || 0, +frames[i][el + "y"] || 0, +frames[i][el + "z"] || 0), ry(tw * 0.5)));
        out[i][el + "x"] = e[0]; out[i][el + "y"] = e[1]; out[i][el + "z"] = e[2];
        W = mul(ry(-tw * 0.5), W);
      }
      var eu = toEuler(W);
      for (j = 0; j < 3; j++) data[oo + j] = Math.round(eu[j] * 10) / 10;
      for (j = 0; j < 6; j++) data[oo + 3 + j] = Math.round(fing[h][i][j] * 100) / 100;
    }
    return { data: data, stride: STRIDE, events: events, frames: out, total: total };
  }
  // ------------------------------------------------------------------------------------------------ what the words ask for
  // "make a fist", "point at the target", "spread your fingers", "wrist circles", "flick your wrist", "open and close
  // your hands" -> hands(...) items. Words that only sound like it ("point guard", "point your toes", "three-point
  // shot", "wrist shot", "snap kick") are left alone.
  var N = { once: 1, one: 1, twice: 2, two: 2, three: 3, thrice: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, ten: 8 };
  var HAND = "(?:your |the |his |her |their |my |both |each |one )*(?:left |right )?";
  var ASK = [
    [new RegExp("\\b(?:open(?:s|ing)? (?:and|then) clos\\w*|clos\\w* (?:and|then) open\\w*|clench\\w* and (?:release|unclench|open)\\w*|pump) " + HAND + "(?:hands?|fists?|fingers)\\b|\\bfinger (?:curls|extensions|flexions)\\b"), "fist", 4],
    [new RegExp("\\b(?:mak(?:e|es|ing)|clench(?:es|ing)?|ball(?:s|ing)? up|squeez(?:e|es|ing)|form(?:s|ing)?|clos(?:e|es|ing)) " + HAND + "(?:an? )?(?:tight )?(?:fists?|hands? into (?:an? )?fists?)\\b|\\b(?:with|in) (?:an? |both )?(?:clenched |closed |tight )fists?\\b|\\bfists? (?:clenched|closed|tight)\\b|\\bclench(?:es|ing)? " + HAND + "(?:hands?|fists?)\\b"), "fist"],
    [new RegExp("\\b(?:spread(?:s|ing)?|splay(?:s|ing)?|fan(?:s|ning)? out|widen) " + HAND + "fingers\\b|\\bfingers (?:are )?(?:spread|splayed|wide)\\b|\\bopen (?:your |the |both )?hands? wide\\b"), "spread"],
    [/\bpoint(?:s|ing)? (?:with )?(?:your |the |an? |his |her |their )?(?:left |right )?(?:index )?finger\b|\bpoint(?:s|ing)? (?:at|towards?) (?:the |a |an |your |their |his |her )?(?!toes?\b)[a-z]+|\bindex finger (?:out|up|extended)\b/, "point"],
    [/\bthumbs? ?-?up\b/, "thumbs_up"], [/\b(?:peace|victory) sign\b/, "peace"], [/\b(?:ok|okay) sign\b/, "ok"], [/\bclaw (?:hands?|grip)\b|\bhands? (?:like|into) (?:a )?claws?\b/, "claw"],
    [/\b(?:flat|straight|open) (?:hands?|palms?)\b|\bfingers (?:straight|together)\b/, "flat"], [/\bpinch(?:es|ing)? (?:your |the )?fingers\b|\bfinger pinch(?:es)?\b/, "pinch"]
  ];
  var WRIST = [
    [new RegExp("\\bwrist (?:circles?|rolls?|rotations?|circling)\\b|\\b(?:circl|roll|rotat|twirl)\\w* " + HAND + "wrists?\\b"), "circle", 3],
    [new RegExp("\\bwrist (?:snaps?|flicks?)\\b|\\b(?:snap|flick|whip)(?:s|ping|ping|ing)? (?:of )?" + HAND + "wrists?\\b"), "snap", 1],
    [new RegExp("\\bwrist (?:flexions?|extensions?|bends?|waves?)\\b|\\b(?:bend|flex|extend)(?:s|ing)? " + HAND + "wrists?\\b"), "wave", 3],
    [/\bwrists? (?:bent |cocked |laid )back\b|\b(?:cock|lay)(?:s|ing)? (?:your |the )?wrists? back\b/, "back"], [/\b(?:straight|firm|locked|neutral) wrists?\b|\bwrists? (?:straight|firm|locked|neutral)\b/, "straight"]
  ];
  function count(t, d) { var m = /\b(once|twice|thrice|one|two|three|four|five|six|seven|eight|ten|\d+) (?:times|reps|repetitions)\b|\b(once|twice|thrice)\b/.exec(t); if (!m) return d; var w = m[1] || m[2]; return Math.max(1, Math.min(8, N[w] || +w || d)); }
  // -> { item: "hands(...)", only: the clause is about nothing else, how: a cue on another movement } or null
  function asked(clause) {
    var t = " " + String(clause || "").toLowerCase().replace(/[^a-z0-9' -]+/g, " ").replace(/\s+/g, " ").trim() + " ", a = null, w = null, left = t;
    ASK.forEach(function (r) { if (!a && r[0].test(t)) { a = r; left = left.replace(r[0], " "); } });
    WRIST.forEach(function (r) { if (!w && r[0].test(t)) { w = r; left = left.replace(r[0], " "); } });
    if (!a && !w) return null;
    var side = /\bleft (?:hand|fist|wrist|index|finger)/.test(t) ? "left" : /\bright (?:hand|fist|wrist|index|finger)/.test(t) || a && /point|thumbs|peace|ok/.test(a[1]) && !/\b(?:both|hands|fingers)\b/.test(t) ? "right" : "both", p = [];
    if (a) p.push(side + "=" + a[1]);
    if (w) p.push((a || side === "both" ? "" : "side=" + side + ", ") + "wrist=" + w[1]);
    var n = count(t, a && a[2] || w && w[2] || 0); if (n > 1) p.push("times=" + n);
    var rest = left.replace(/\b(?:and|then|with|while|keep\w*|hold\w*|your|the|his|her|their|my|an?|both|each|one|left|right|hands?|fists?|wrists?|fingers?|arms?|up|out|it|them|again|slowly|quickly|fast|open|close|closed|relax\w*|release\w*|stand\w*|still|times|reps?|once|twice|two|three|four|five|six|seven|eight|ten|\d+|seconds?|for|of|to|at|in|do|warm ?up|exercise|stretch|person|athlete|player|tight|tightly|give|do|make|sign|snap|target|goal|side|sides|together|apart|wide|animate|show|me|please)\b/g, " ").replace(/\s+/g, " ").trim();
    return { item: "hands(" + p.join(", ") + ")", only: !rest, how: /^\s*(?:with|while|keep|keeping|using)\b/.test(t), shape: a && a[1], wrist: w && w[1] };
  }
  function ownLine(x) { return (x.shape === "point" && !x.wrist ? "stand + point(hold=1.2)" : x.shape === "thumbs_up" ? "stand + point(hold=1.2)" : "") + (x.shape === "point" && !x.wrist || x.shape === "thumbs_up" ? " + " : "") + x.item; }
  // Puts what the words ask of the hands into a script. resolve: words -> script, for the words that are left.
  function fromWords(words, script, resolve) {
    if (/(^|[+\n])\s*hands?\s*\(/m.test(String(script || ""))) return script;
    var parts = String(words || "").split(/\s*(?:[,;.]+\s+|\bthen\b|\band then\b|\n)\s*|\s+and\s+(?=(?:point|make|clench|spread|snap|flick|circle|roll|rotate)\b)|\s+(?=(?:with|while)\b)/i).filter(function (p) { return p && p.trim(); }), got = parts.map(asked);
    if (!got.some(Boolean)) return script;
    if (got.every(function (g) { return g && g.only; })) return got.map(ownLine).join("\n");
    // What is left once the hands are taken out decides the movement ("jog, then make a fist").
    var other = parts.filter(function (p, i) { return !(got[i] && got[i].only); });
    if (resolve && got.some(function (g) { return g && g.only; })) { var s2 = resolve(other.join(", ")); if (s2) script = s2; }
    if (!script) return script;
    var lines = String(script).split("\n"), loop = lines.length && /^\s*loop\s*$/.test(lines[lines.length - 1]) ? lines.pop() : null, per = lines.length / Math.max(1, other.length), done = 0, extra = [];
    parts.forEach(function (p, i) {
      var g = got[i], at = Math.max(0, Math.min(lines.length, Math.round(done * per)));
      if (!g || !g.only) done++;
      if (!g || g.wrist === "snap" && !(g.only && !g.how)) return;          // the stroke has its own snap already
      if (g.only && !g.how && i > 0 || g.only && !g.how && done === 0) { extra.push([at, ownLine(g)]); return; }
      var k = Math.max(0, Math.min(lines.length - 1, g.only ? at - 1 : Math.round((done - 1) * per))), tail = (/\s+[x*]\s*\d+\s*$/.exec(lines[k]) || [""])[0];
      lines[k] = lines[k].slice(0, lines[k].length - tail.length) + " + " + g.item + tail;
    });
    extra.reverse().forEach(function (e) { lines.splice(e[0], 0, e[1]); });
    if (loop) lines.push(loop);
    return lines.join("\n");
  }
  root.CogniHands = { asked: asked, fromWords: fromWords,  track: track, solve: solve, SHAPES: SHAPES, SNAP: SNAP, moveOf: moveOf, STRIDE: STRIDE, euler: euler };
})(typeof self !== "undefined" ? self : this);
