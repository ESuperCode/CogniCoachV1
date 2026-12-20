// CogniCoach motion engine (page side).
// Unity is only the executor: it renders, runs physics, plays clips and applies timed steps. Every decision lives
// here: what a key press does, which clip, where to stand, when a ball leaves the hand and with what velocity.
//   CogniEngine.attach(unityInstance)   wire to the Unity build (chains window.cogniUnityEvent)
//   CogniEngine.use(alt) / grab()        free-play actions
//   CogniEngine.shoot(target)            aimed shot at "hoop" | "goal" with whatever is held / at the feet
//   CogniEngine.on(type, fn)             Unity events: score, exec, holding, input, ...
(function (root) {
  "use strict";

  // ---------------------------------------------------------------------------------------------- handling data
  // How each prop is used. Physical data (mass, drag, area) comes from Unity's "defs" query so flight matches.
  var HANDLING = {
    soccer_ball: {kind:"Ball", hold:"Palm", action:"instep_kick", alt:"inside_foot_kick", speed:20, angle:18, gain:1.3},
    basketball: {kind:"Ball", hold:"TwoHandBall", action:"one_hand_set_shot", alt:"chest_pass", speed:8, angle:52, gain:1.3},
    volleyball: {kind:"Ball", hold:"TwoHandBall", action:"underhand_serve", alt:"overhead_two_hand_set", speed:12, angle:30, gain:1.3},
    tennis_ball: {kind:"Ball", hold:"Palm", action:"overhand_throw", alt:"underhand_toss", speed:18, angle:15, gain:1.3},
    baseball: {kind:"Ball", hold:"Palm", action:"overhand_throw", alt:"underhand_toss", speed:30, angle:8, gain:1.3},
    softball: {kind:"Ball", hold:"Palm", action:"windmill_throw", alt:"overhand_throw", speed:22, angle:8, gain:1.3},
    cricket_ball: {kind:"Ball", hold:"Palm", action:"straight_arm_bowl", alt:"overhand_throw", speed:28, angle:6, gain:1.3},
    golf_ball: {kind:"Ball", hold:"Palm", action:"underhand_toss", alt:"underhand_toss", speed:20, angle:12, gain:1.3},
    dodgeball: {kind:"Ball", hold:"Palm", action:"dodge_ball_throw", alt:"underhand_toss", speed:18, angle:10, gain:1.3},
    medicine_ball: {kind:"Ball", hold:"TwoHandBall", action:"medicine_ball_rotational_throw", alt:"wall_ball", speed:7, angle:35, gain:1.3},
    shot_put: {kind:"Ball", hold:"Palm", action:"push_throw", alt:"push_throw", speed:13, angle:38, gain:1.3},
    american_football: {kind:"Ball", hold:"Palm", action:"overhand_throw", alt:"punt_kick", speed:19, angle:22, gain:1.3},
    rugby_ball: {kind:"Ball", hold:"TwoHandBall", action:"two_hand_side_pass", alt:"punt_kick", speed:16, angle:18, gain:1.3},
    hockey_puck: {kind:"Ball", hold:"Palm", action:"underhand_toss", alt:"", speed:25, angle:3, gain:1.3},
    shuttlecock: {kind:"Ball", hold:"Palm", action:"underhand_toss", alt:"", speed:14, angle:30, gain:1.3},
    tennis_racket: {kind:"Implement", hold:"OneHand", action:"forehand_swing", alt:"two_hand_backhand", speed:8, angle:20, gain:1.5, feed:"tennis_ball", ground:false, elev:8, min:14, max:38},
    badminton_racket: {kind:"Implement", hold:"OneHand", action:"forehand_swing", alt:"overhead_arm_strike", speed:8, angle:20, gain:1.6, feed:"shuttlecock", ground:false, elev:8, min:14, max:38},
    baseball_bat: {kind:"Implement", hold:"OneHand", action:"level_two_hand_swing", alt:"bunt", speed:8, angle:20, gain:1.55, feed:"baseball", ground:false, elev:18, min:14, max:45},
    cricket_bat: {kind:"Implement", hold:"OneHand", action:"level_two_hand_swing", alt:"forward_defense", speed:8, angle:20, gain:1.45, feed:"cricket_ball", ground:false, elev:18, min:14, max:45},
    golf_club: {kind:"Implement", hold:"OneHand", action:"low_two_hand_swing", alt:"putt", speed:8, angle:20, gain:1.75, feed:"golf_ball", ground:true, elev:24, min:14, max:60},
    hockey_stick: {kind:"Implement", hold:"OneHand", action:"wrist_shot", alt:"two_hand_ground_strike", speed:8, angle:20, gain:1.5, feed:"hockey_puck", ground:true, elev:4, min:14, max:38},
    javelin: {kind:"Throwable", hold:"Palm", action:"long_arm_throw", alt:"long_arm_throw", speed:26, angle:34, gain:1.3},
    frisbee: {kind:"Throwable", hold:"Palm", action:"backhand_disc_throw", alt:"sidearm_flick_throw", speed:15, angle:6, gain:1.3},
    discus: {kind:"Throwable", hold:"Palm", action:"discus_spin", alt:"discus_spin", speed:24, angle:36, gain:1.3},
    kickboard: {kind:"Held", hold:"TwoHandAxis", action:"flutter_kick", alt:"flutter_kick", speed:8, angle:20, gain:1.3},
    pull_buoy: {kind:"Throwable", hold:"Palm", action:"underhand_toss", alt:"", speed:8, angle:25, gain:1.3},
    barbell: {kind:"Weight", hold:"TwoHandAxis", action:"back_squat", alt:"overhead_press", speed:1, angle:0, gain:1.3},
    dumbbell: {kind:"Weight", hold:"Palm", action:"biceps_curl", alt:"overhead_press", speed:1, angle:20, gain:1.3},
    kettlebell: {kind:"Weight", hold:"Palm", action:"kettlebell_swing", alt:"goblet_squat", speed:1, angle:20, gain:1.3},
    handball: {kind:"Ball", hold:"Palm", action:"handball_pass", alt:"overhand_throw", speed:18, angle:12, gain:1.3},
    water_polo_ball: {kind:"Ball", hold:"Palm", action:"water_polo_shot", alt:"two_hand_overhead_throw", speed:16, angle:14, gain:1.3},
    netball: {kind:"Ball", hold:"TwoHandBall", action:"netball_shot", alt:"chest_pass", speed:9, angle:55, gain:1.3},
    futsal_ball: {kind:"Ball", hold:"Palm", action:"instep_kick", alt:"inside_foot_kick", speed:18, angle:12, gain:1.3},
    kickball: {kind:"Ball", hold:"Palm", action:"instep_kick", alt:"underhand_roll", speed:16, angle:25, gain:1.3},
    beach_ball: {kind:"Ball", hold:"TwoHandBall", action:"overhead_two_hand_set", alt:"underhand_toss", speed:7, angle:40, gain:1.3},
    lacrosse_ball: {kind:"Ball", hold:"Palm", action:"overhand_throw", alt:"underhand_roll", speed:26, angle:10, gain:1.3},
    field_hockey_ball: {kind:"Ball", hold:"Palm", action:"underhand_roll", alt:"underhand_toss", speed:18, angle:3, gain:1.3},
    squash_ball: {kind:"Ball", hold:"Palm", action:"underhand_toss", alt:"underhand_toss", speed:15, angle:15, gain:1.3},
    racquetball: {kind:"Ball", hold:"Palm", action:"underhand_toss", alt:"overhand_throw", speed:15, angle:15, gain:1.3},
    pickleball: {kind:"Ball", hold:"Palm", action:"underhand_serve", alt:"underhand_toss", speed:12, angle:25, gain:1.3},
    table_tennis_ball: {kind:"Ball", hold:"Palm", action:"underhand_toss", alt:"underhand_toss", speed:8, angle:20, gain:1.3},
    sepak_takraw_ball: {kind:"Ball", hold:"Palm", action:"side_volley_kick", alt:"bicycle_kick", speed:14, angle:30, gain:1.3},
    sliotar: {kind:"Ball", hold:"Palm", action:"overhand_throw", alt:"underhand_toss", speed:22, angle:15, gain:1.3},
    bocce_ball: {kind:"Ball", hold:"Palm", action:"underhand_roll", alt:"underhand_toss", speed:7, angle:12, gain:1.3},
    croquet_ball: {kind:"Ball", hold:"Palm", action:"underhand_roll", alt:"underhand_roll", speed:6, angle:5, gain:1.3},
    billiard_ball: {kind:"Ball", hold:"Palm", action:"underhand_roll", alt:"underhand_roll", speed:5, angle:0, gain:1.3},
    bowling_ball: {kind:"Ball", hold:"Palm", action:"underhand_roll", alt:"bowling_stance_approach", speed:9, angle:0, gain:1.3},
    wiffle_ball: {kind:"Ball", hold:"Palm", action:"overhand_throw", alt:"underhand_toss", speed:14, angle:10, gain:1.3},
    stability_ball: {kind:"Ball", hold:"TwoHandBall", action:"underhand_toss", alt:"underhand_toss", speed:5, angle:30, gain:1.3},
    slam_ball: {kind:"Ball", hold:"TwoHandBall", action:"overhead_slam", alt:"wall_ball", speed:9, angle:-65, gain:1.3},
    squash_racket: {kind:"Implement", hold:"OneHand", action:"forehand_swing", alt:"one_hand_backhand", speed:8, angle:20, gain:1.6, feed:"squash_ball", ground:false, elev:6, min:10, max:40},
    racquetball_racket: {kind:"Implement", hold:"OneHand", action:"forehand_swing", alt:"one_hand_backhand", speed:8, angle:20, gain:1.5, feed:"racquetball", ground:false, elev:6, min:10, max:40},
    pickleball_paddle: {kind:"Implement", hold:"OneHand", action:"forehand_swing", alt:"punch_volley", speed:8, angle:20, gain:1.2, feed:"pickleball", ground:false, elev:8, min:8, max:22},
    table_tennis_paddle: {kind:"Implement", hold:"OneHand", action:"forehand_swing", alt:"backhand_block", speed:8, angle:20, gain:1.1, feed:"table_tennis_ball", ground:false, elev:6, min:5, max:18},
    softball_bat: {kind:"Implement", hold:"OneHand", action:"level_two_hand_swing", alt:"bunt", speed:8, angle:20, gain:1.5, feed:"softball", ground:false, elev:18, min:14, max:42},
    lacrosse_stick: {kind:"Implement", hold:"OneHand", action:"overhead_two_hand_strike", alt:"stick_cradle", speed:8, angle:20, gain:1.3, feed:"lacrosse_ball", ground:false, elev:10, min:14, max:40},
    field_hockey_stick: {kind:"Implement", hold:"OneHand", action:"push_pass", alt:"two_hand_ground_strike", speed:8, angle:20, gain:1.4, feed:"field_hockey_ball", ground:true, elev:3, min:12, max:35},
    hurley: {kind:"Implement", hold:"OneHand", action:"hurley_strike", alt:"level_two_hand_swing", speed:8, angle:20, gain:1.5, feed:"sliotar", ground:false, elev:16, min:14, max:42},
    croquet_mallet: {kind:"Implement", hold:"OneHand", action:"croquet_swing", alt:"croquet_swing", speed:8, angle:20, gain:1.1, feed:"croquet_ball", ground:true, elev:0, min:3, max:12},
    cue_stick: {kind:"Implement", hold:"OneHand", action:"cue_stroke", alt:"cue_stroke", speed:8, angle:20, gain:1, feed:"billiard_ball", ground:true, elev:0, min:2, max:9},
    golf_putter: {kind:"Implement", hold:"OneHand", action:"putt", alt:"putt", speed:8, angle:20, gain:1.1, feed:"golf_ball", ground:true, elev:0, min:1.5, max:6},
    golf_driver: {kind:"Implement", hold:"OneHand", action:"low_two_hand_swing", alt:"chip_swing", speed:8, angle:20, gain:1.85, feed:"golf_ball", ground:true, elev:13, min:20, max:72},
    fencing_foil: {kind:"Implement", hold:"OneHand", action:"fencing_lunge", alt:"en_garde", speed:8, angle:20, gain:1},
    curling_broom: {kind:"Implement", hold:"OneHand", action:"sweeping", alt:"sweeping", speed:8, angle:20, gain:0.8},
    canoe_paddle: {kind:"Implement", hold:"OneHand", action:"single_blade_paddle", alt:"single_blade_paddle", speed:8, angle:20, gain:0.8},
    ski_pole: {kind:"Implement", hold:"OneHand", action:"double_pole", alt:"ski_diagonal_stride", speed:8, angle:20, gain:0.8},
    relay_baton: {kind:"Implement", hold:"OneHand", action:"relay_hand_back", alt:"sprint_start", speed:8, angle:20, gain:0.5},
    recurve_bow: {kind:"Implement", hold:"OneHand", action:"archery_shot", alt:"archery_draw", speed:8, angle:20, gain:0.5, projectile:"arrow", projectileSpeed:55},
    kayak_paddle: {kind:"Weight", hold:"TwoHandAxis", action:"paddling", alt:"paddling", speed:3, angle:20, gain:1.3},
    pole_vault_pole: {kind:"Weight", hold:"TwoHandAxis", action:"pole_vault", alt:"pole_carry", speed:3, angle:20, gain:1.3},
    jump_rope: {kind:"Weight", hold:"TwoHandAxis", action:"jump_rope", alt:"jump_rope", speed:3, angle:20, gain:1.3},
    ez_bar: {kind:"Weight", hold:"TwoHandAxis", action:"biceps_curl", alt:"skull_crusher", speed:3, angle:20, gain:1.3},
    trap_bar: {kind:"Weight", hold:"TwoHandAxis", action:"trap_bar_deadlift", alt:"shrugs", speed:3, angle:20, gain:1.3},
    ab_wheel: {kind:"Weight", hold:"TwoHandAxis", action:"ab_wheel_rollout", alt:"ab_wheel_rollout", speed:3, angle:20, gain:1.3},
    resistance_band: {kind:"Weight", hold:"TwoHandAxis", action:"band_pull_apart", alt:"face_pull", speed:3, angle:20, gain:1.3},
    sandbag: {kind:"Weight", hold:"TwoHandAxis", action:"sandbag_over_shoulder", alt:"bear_hug_hold", speed:3, angle:20, gain:1.3},
    battle_rope_end: {kind:"Weight", hold:"TwoHandAxis", action:"battle_ropes", alt:"battle_ropes", speed:3, angle:20, gain:1.3},
    weight_plate: {kind:"Weight", hold:"TwoHandAxis", action:"front_raise", alt:"overhead_carry", speed:1, angle:20, gain:1.3},
    atlas_stone: {kind:"Weight", hold:"TwoHandBall", action:"stone_lift", alt:"bear_hug_hold", speed:1, angle:20, gain:1.3},
    foam_roller: {kind:"Weight", hold:"TwoHandAxis", action:"foam_roll", alt:"foam_roll", speed:4, angle:20, gain:1.3},
    keg: {kind:"Throwable", hold:"TwoHandBall", action:"keg_toss", alt:"keg_toss", speed:8, angle:80, gain:1.3},
    hammer: {kind:"Throwable", hold:"Palm", action:"hammer_throw", alt:"hammer_throw", speed:25, angle:40, gain:1.3},
    arrow: {kind:"Throwable", hold:"Palm", action:"dart_throw", alt:"", speed:12, angle:10, gain:1.3},
    dart: {kind:"Throwable", hold:"Palm", action:"dart_throw", alt:"dart_throw", speed:11, angle:6, gain:1.3},
    horseshoe: {kind:"Throwable", hold:"Palm", action:"underhand_toss", alt:"underhand_toss", speed:9.5, angle:28, gain:1.3},
    cornhole_bag: {kind:"Throwable", hold:"Palm", action:"underhand_toss", alt:"underhand_toss", speed:8, angle:32, gain:1.3},
    boomerang: {kind:"Throwable", hold:"Palm", action:"sidearm_flick_throw", alt:"overhand_throw", speed:20, angle:8, gain:1.3},
    curling_stone: {kind:"Throwable", hold:"Palm", action:"curling_delivery", alt:"curling_delivery", speed:3.2, angle:0, gain:1.3},
  };

  // How the registry's implements play their ball: on the ground or in the air, how it leaves, how hard.
  var USE = {
    polo_mallet: { feed: "polo_ball", ground: true, elev: 6, min: 12, max: 40 }, gateball_mallet: { feed: "croquet_ball", ground: true, elev: 0, min: 3, max: 10 }, lawn_mallet: { feed: "croquet_ball", ground: true, elev: 0, min: 3, max: 10 },
    padel_racket: { feed: "padel_ball", elev: 8, min: 10, max: 30 }, beach_tennis_paddle: { feed: "beach_tennis_ball", elev: 10, min: 8, max: 25 }, platform_paddle: { feed: "tennis_ball", elev: 8, min: 10, max: 28 }, paddleball_paddle: { feed: "beach_tennis_ball", elev: 6, min: 10, max: 30 },
    floorball_stick: { feed: "floorball", ground: true, elev: 5, min: 10, max: 35 }, bandy_stick: { feed: "bandy_ball", ground: true, elev: 3, min: 12, max: 38 }, ringette_stick: { feed: "ringette_ring", ground: true, elev: 3, min: 10, max: 28 },
    shinty_caman: { feed: "shinty_ball", ground: true, elev: 12, min: 12, max: 38 }, roller_hockey_stick: { feed: "roller_hockey_ball", ground: true, elev: 3, min: 12, max: 35 }, underwater_stick: { feed: "hockey_puck", ground: true, elev: 0, min: 2, max: 5 },
    pelota_bat: { feed: "pelota", elev: 8, min: 14, max: 38 }, softball_bat: { feed: "softball", elev: 18, min: 14, max: 42 }, rounders_bat: { feed: "stool_ball", elev: 16, min: 10, max: 30 }, lapta_bat: { feed: "stool_ball", elev: 20, min: 12, max: 35 },
    compound_bow: { projectile: "arrow", projectileSpeed: 80 }
  };
  // Exercise at each station (primary, alternative).
  var STATION_MOVES = {
    pullup_bar: ["pull_up", "hanging_knee_raise"], plyo_box: ["step_up", "depth_jump"], dip_bars: ["dips", "l_sit"],
    gym_rings: ["muscle_up", "skin_the_cat"], parallel_bars: ["support_hold", "l_sit"], balance_beam: ["arabesque", "tree_pose"],
    pommel_horse: ["pommel_circles", "support_hold"], vault_table: ["vault_over", "front_handspring"], trampoline: ["tuck_jump", "straddle_jump"],
    climbing_wall: ["climbing", "dyno"], rowing_machine: ["rowing_stroke", "rowing_stroke"], stationary_bike: ["cycling", "cycling"],
    treadmill: ["jog", "walk"], speed_bag: ["speed_bag", "jab"], starting_blocks: ["blocks_set", "sprint_start"],
    long_jump_pit: ["long_jump", "triple_jump"], high_jump: ["back_arch_flight", "straddle_jump"], yoga_mat: ["downward_dog", "warrior_one"],
    grappling_mat: ["sprawl", "single_leg_takedown"], battle_ropes: ["battle_ropes", "battle_ropes"], tire_station: ["tire_flip", "tire_flip"],
    sled_track: ["sled_push", "sled_drag"], blocking_sled: ["push_block", "pass_block_set"], tackling_dummy_spot: ["form_tackle", "block_tackle"]
  };

  // ---------------------------------------------------------------------------------------------- vector helpers
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function mul(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function len(a) { return Math.sqrt(dot(a, a)); }
  function norm(a) { var l = len(a) || 1; return mul(a, 1 / l); }
  function flat(a) { return [a[0], 0, a[2]]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function yawOf(d) { return Math.atan2(d[0], d[2]) * 180 / Math.PI; }
  function dirOfYaw(y) { var r = y * Math.PI / 180; return [Math.sin(r), 0, Math.cos(r)]; }
  function angleBetween(a, b) { return Math.acos(Math.max(-1, Math.min(1, dot(norm(flat(a)), norm(flat(b)))))) * 180 / Math.PI; }
  var DEG = Math.PI / 180;

  // ---------------------------------------------------------------------------------------------- transport
  var unity = null, pending = {}, nextId = 1, listeners = {}, physics = null, physDefs = {};
  function send(method, arg) { if (unity) unity.SendMessage("CogniBridge", method, arg == null ? "" : String(arg)); }
  function emit(type, payload) { (listeners[type] || []).forEach(function (fn) { try { fn(payload); } catch (e) { console.error(e); } }); }
  function on(type, fn) { (listeners[type] = listeners[type] || []).push(fn); }

  function onUnity(type, payload) {
    if (type === "result" && payload && pending[payload.id]) { var r = pending[payload.id]; delete pending[payload.id]; r(payload); return; }
    if (type === "input" && payload) {
      if (payload.key === "use") use(false); else if (payload.key === "alt") use(true); else if (payload.key === "grab") grab();
    }
    emit(type, payload);
  }

  function query(kind, args) {
    var id = "q" + (nextId++);
    var q = Object.assign({ id: id, kind: kind }, args || {});
    return new Promise(function (resolve, reject) {
      pending[id] = resolve;
      setTimeout(function () { if (pending[id]) { delete pending[id]; reject(new Error("Unity did not answer " + kind)); } }, 4000);
      send("Query", JSON.stringify(q));
    });
  }

  function exec(plan) { send("Exec", JSON.stringify(plan)); return plan; }

  function attach(instance) {
    unity = instance;
    var prev = root.cogniUnityEvent;
    root.cogniUnityEvent = function (type, payload) { onUnity(type, payload); if (typeof prev === "function") prev(type, payload); };
    // Props and stations described as data (gear.js), built by Unity the first time they are used.
    if (root.CogniGear) {
      send("Define", JSON.stringify({ props: root.CogniGear.PROPS.filter(function (p) { return !HANDLING[p.id]; }), stations: root.CogniGear.STATIONS }));
      root.CogniGear.PROPS.forEach(function (p) {
        if (!HANDLING[p.id]) HANDLING[p.id] = Object.assign({ kind: p.kind, hold: p.hold, action: p.action, alt: p.alt, speed: p.speed, angle: p.angle, gain: p.gain || 1.3 }, USE[p.id]);
      });
    }
    return query("defs").then(function (d) {
      physics = { g: d.gravity, rho: d.rho, damping: d.damping };
      d.defs.forEach(function (x) { physDefs[x.id] = x; });
      return d;
    });
  }

  // ---------------------------------------------------------------------------------------------- flight model
  // Same forces as Unity's Aero (drag, Magnus) and rigidbody damping, stepped at a fine rate.
  function simulate(from, v, id, w, stopAt) {
    var d = physDefs[id] || { mass: 0.5, cd: 0.47, area: 0.03, radius: 0.1 };
    var p = from.slice(), vel = v.slice(), dt = 1 / 240, k = 0.5 * physics.rho * d.cd * d.area / d.mass;
    var path = [];
    for (var i = 0; i < 2400; i++) {
      var s = len(vel);
      var acc = [0, -physics.g, 0];
      acc = sub(acc, mul(vel, k * s));
      if (w && len(w) > 1 && s > 0.1) {
        var cl = Math.min(0.35, Math.max(0, 0.4 * d.radius * len(w) / s));
        var lift = cross(w, vel);
        if (len(lift) > 1e-6) acc = add(acc, mul(norm(lift), 0.5 * physics.rho * cl * d.area * s * s / d.mass));
      }
      var next = add(p, mul(vel, dt));
      vel = add(vel, mul(acc, dt));
      vel = mul(vel, 1 - dt * physics.damping);
      if (stopAt && stopAt(p, next, vel)) return { p: next, v: vel, t: i * dt, path: path };
      p = next;
      if (i % 12 === 0) path.push(p);
      if (p[1] < -0.5) break;
    }
    return { p: p, v: vel, t: 2400 * dt, path: path, missed: true };
  }

  // Launch velocity at a fixed elevation that passes through `to` (drag and spin included): secant on speed.
  function solveAtAngle(from, to, angleDeg, id, w) {
    var horiz = flat(sub(to, from)), range = len(horiz), dir = norm(horiz), a = angleDeg * DEG;
    var dy = to[1] - from[1], g = physics.g;
    var denom = 2 * Math.cos(a) * Math.cos(a) * (range * Math.tan(a) - dy);
    if (range < 0.1 || denom <= 0) return null;
    var s0 = Math.sqrt(g * range * range / denom);
    function vel(s) { return add(mul(dir, s * Math.cos(a)), [0, s * Math.sin(a), 0]); }
    function err(s) {
      var r = simulate(from, vel(s), id, w, function (p, n) { return len(flat(sub(n, from))) >= range; });
      return r.missed ? -10 : r.p[1] - to[1];
    }
    var a0 = s0, e0 = err(a0), a1 = s0 * 1.05, e1 = err(a1);
    for (var i = 0; i < 12 && Math.abs(e1) > 0.005; i++) {
      if (Math.abs(e1 - e0) < 1e-6) break;
      var a2 = Math.max(s0 * 0.7, Math.min(s0 * 2.2, a1 - e1 * (a1 - a0) / (e1 - e0)));
      a0 = a1; e0 = e1; a1 = a2; e1 = err(a1);
    }
    if (Math.abs(e1) < 0.05) return vel(a1);
    // Fallback for light, draggy balls (volleyball, shuttlecock) where the secant step overshoots: scan the speed
    // for a sign change, then bisect.
    var lo = null, elo = 0, prev = s0 * 0.5, ep = err(prev);
    for (var sp = s0 * 0.6; sp <= s0 * 6; sp *= 1.12) {
      var es = err(sp);
      if (ep < 0 && es >= 0 && ep > -10) { lo = prev; elo = ep; break; }
      if (ep <= -10 && es >= 0) { lo = prev; elo = ep; break; }
      prev = sp; ep = es;
    }
    if (lo == null) return null;
    var hi = prev === lo ? lo * 1.12 : prev * 1.12;
    hi = lo * 1.12;
    for (var b = 0; b < 30; b++) {
      var mid = (lo + hi) / 2, em = err(mid);
      if (Math.abs(em) < 0.01) return vel(mid);
      if (em < 0) lo = mid; else hi = mid;
    }
    return Math.abs(err((lo + hi) / 2)) < 0.05 ? vel((lo + hi) / 2) : null;
  }

  // The planned flight as a path Unity follows exactly ("fly" step): samples every 1/60 s from launch until
  // done(p) says the ball has arrived (through the hoop, over the line), then physics carries on with \`v\`.
  var FLY_DT = 1 / 60;
  // surfaces: [{y, x0, x1, z0, z1, e}] horizontal tops the ball bounces on (a table) instead of passing through.
  function flight(from, v, id, w, done, maxT, surfaces) {
    var d = physDefs[id] || { mass: 0.5, cd: 0.47, area: 0.03, radius: 0.1 };
    var p = from.slice(), vel = v.slice(), sub_ = 8, h = FLY_DT / sub_, k = 0.5 * physics.rho * d.cd * d.area / d.mass;
    var path = [p[0], p[1], p[2]], r = d.radius || 0.03, bounces = [];
    for (var i = 0; i < (maxT || 4) / FLY_DT; i++) {
      for (var j = 0; j < sub_; j++) {
        var s2 = len(vel), acc = sub([0, -physics.g, 0], mul(vel, k * s2));
        if (w && len(w) > 1 && s2 > 0.1) {
          var cl = Math.min(0.35, Math.max(0, 0.4 * d.radius * len(w) / s2)), lift = cross(w, vel);
          if (len(lift) > 1e-6) acc = add(acc, mul(norm(lift), 0.5 * physics.rho * cl * d.area * s2 * s2 / d.mass));
        }
        var np = add(p, mul(vel, h));
        (surfaces || []).forEach(function (sf) {
          var top = sf.y + r;
          if (vel[1] < 0 && p[1] >= top && np[1] < top && np[0] > sf.x0 && np[0] < sf.x1 && np[2] > sf.z0 && np[2] < sf.z1) {
            np[1] = top + (top - np[1]);
            vel = [vel[0] * 0.92, -vel[1] * (sf.e || 0.85), vel[2] * 0.92];
            bounces.push(np.slice());
          }
        });
        p = np;
        vel = mul(add(vel, mul(acc, h)), 1 - h * physics.damping);
      }
      var landed = p[1] < (d.rest || 0.05);
      if (landed) p = [p[0], d.rest || 0.05, p[2]];   // the last sample sits on the floor, never under it
      path.push(p[0], p[1], p[2]);
      if (done(p, vel) || landed) break;
    }
    return { path: path, v: vel, dt: FLY_DT, bounces: bounces };
  }
  // A path through fixed points (a feed that bounces on the near side): ballistic between them, evenly sampled.
  function piecewisePath(points, times) {
    var g = physics.g, T = times.reduce(function (a, b) { return a + b; }, 0), segs = [], t0 = 0;
    for (var i = 0; i < times.length; i++) {
      var a = points[i], b = points[i + 1], Ti = times[i];
      segs.push({ t0: t0, T: Ti, a: a, v: add(mul(sub(b, a), 1 / Ti), [0, 0.5 * g * Ti, 0]) });
      t0 += Ti;
    }
    var n = Math.max(2, Math.round(T / FLY_DT)), dt = T / n, path = [];
    for (var k = 0; k <= n; k++) {
      var t = Math.min(T, k * dt), sg = segs[segs.length - 1];
      for (var q = 0; q < segs.length; q++) if (t <= segs[q].t0 + segs[q].T + 1e-9) { sg = segs[q]; break; }
      var u = t - sg.t0;
      path.push(sg.a[0] + sg.v[0] * u, sg.a[1] + sg.v[1] * u - 0.5 * g * u * u, sg.a[2] + sg.v[2] * u);
    }
    var last = segs[segs.length - 1];
    return { path: path, dt: dt, v: sub(last.v, [0, g * last.T, 0]) };
  }
  function feedPath(from, to, T) {
    var g = physics.g, v = add(mul(sub(to, from), 1 / T), [0, 0.5 * g * T, 0]), path = [];
    var n = Math.max(2, Math.round(T / FLY_DT));
    for (var i = 0; i <= n; i++) { var t = T * i / n; path.push(from[0] + v[0] * t, from[1] + v[1] * t - 0.5 * g * t * t, from[2] + v[2] * t); }
    return { path: path, dt: T / n, v: sub(v, [0, g * T, 0]) };
  }
  // A ball fed to an implement: it is animated onto the sweet spot at the moment of contact, then animated away.
  function strikeSteps(tag, ballId, implRef, contact, tHit, fwd, hb, handSpeed, ground) {
    var steps = [];
    if (ground) {
      steps.push({ t: 0, op: "spawn", id: ballId, tag: tag, p: contact });
      steps.push({ t: 0, op: "pin", prop: tag, p: contact });
    } else {
      var lead = Math.max(0.35, Math.min(tHit, 0.9)), feedAt = Math.max(0, tHit - lead);
      var src = add(add(contact, mul(fwd, 7)), [0, 0.4, 0]), f = feedPath(src, contact, lead);
      steps.push({ t: feedAt, op: "spawn", id: ballId, tag: tag, p: src });
      steps.push({ t: feedAt, op: "fly", prop: tag, path: f.path, dt: f.dt, v: f.v, w: [0, 0, 0], meet: implRef, keep: true });
    }
    var sp = Math.max(hb.min || 14, Math.min(hb.max || 38, handSpeed * (hb.gain || 1.3) * 2)), el = (hb.elev || 8) * DEG;
    var vOut = add(mul(fwd, sp * Math.cos(el)), [0, sp * Math.sin(el), 0]);
    steps.push(flyStep(tHit, tag, contact, vOut, ballId, mul(cross([0, 1, 0], fwd), -10), null));
    return steps;
  }

  function throughHoop(rim) { return function (p, v) { return v[1] < 0 && p[1] < rim[1] - 0.35; }; }
  function overLine(goal) { var fn = function (p) { return dot(sub(p, goal.center), goal.forward) < -0.4; }; fn.net = true; return fn; }
  // The net takes the ball: it slows to a stop about 0.7 m further in, then drops to the floor. Nothing bounces out.
  function netCatch(f, id) {
    var n = f.path.length, p = f.path.slice(n - 3), v = f.v.slice(), sp = len(v), dt = f.dt;
    var k = Math.max(0.5, 1 - sp * dt / 0.7), rest = (physDefs[id] || { rest: 0.11 }).rest || 0.11, vy = 0;
    for (var i = 0; i < 40 && len(v) > 0.05; i++) { v = mul(v, k); p = add(p, mul(v, dt)); f.path.push(p[0], p[1], p[2]); }
    for (var j = 0; j < 90 && p[1] > rest; j++) { vy -= physics.g * dt; p = [p[0], Math.max(rest, p[1] + vy * dt), p[2]]; f.path.push(p[0], p[1], p[2]); }
    f.v = [0, 0, 0];
  }

  // Angle the flight comes down at when it reaches \`to\` (degrees below horizontal).
  function entryAngle(from, v, to, id, w) {
    var range = len(flat(sub(to, from)));
    var r = simulate(from, v, id, w, function (p, n) { return len(flat(sub(n, from))) >= range; });
    return Math.atan2(-r.v[1], len(flat(r.v))) * 180 / Math.PI;
  }

  // A shot that drops in: the lowest launch angle whose entry is at least minEntry degrees.
  // Every launched prop is animated along its planned flight; physics only takes over once it has landed.
  function flyStep(t, prop, from, v, id, w, done) {
    var f = flight(from, v, id, w, done || function () { return false; }, 6);   // a 60 m huck floats for 4 s and more
    if (done && done.net) netCatch(f, id);
    return { t: t, op: "fly", prop: prop, path: f.path, dt: f.dt, v: f.v, w: w };
  }

  function solveForEntry(from, to, id, w, minEntry) {
    var fallback = null;
    for (var a = 45; a <= 78; a += 1.5) {
      var v = solveAtAngle(from, to, a, id, w);
      if (!v) continue;
      fallback = v;
      if (entryAngle(from, v, to, id, w) >= minEntry) return v;
    }
    return fallback;
  }

  // ---------------------------------------------------------------------------------------------- body timing
  // Samples the clip on Unity's real body, placed where the athlete will stand, facing where it will face.
  // opts.travel: include the clip's own travel (demos move along it); opts.prop: also measure that implement's
  // sweet spot ("Sweet") in the hand (opts.left: in the left hand).
  function probe(clip, yaw, pos, n, opts) {
    n = n || 48; opts = opts || {};
    var base = { clip: clip, yaw: yaw, pos: pos ? [pos[0], pos[2]] : null, travel: !!opts.travel, prop: opts.prop || "", held: opts.held || "", carried: !!opts.carried, heldTwo: !!opts.heldTwo, twoHand: !!opts.twoHand, left: !!opts.left };
    return query("probe", Object.assign({}, base, { times: [] })).then(function (head) {
      if (head.error) throw new Error(head.error + ": " + clip);
      var times = [], end = head.last != null ? head.last : head.duration;
      // A long drill needs as fine a look as a short one: a foot covers half a metre in a twentieth of a second.
      n = Math.max(n, Math.min(420, Math.round(end * 60)));
      for (var i = 0; i <= n; i++) times.push(end * i / n);
      // The exact moments a planned swing meets the ball are sampled too.
      if (head.contacts) { times = times.concat(head.contacts); times.sort(function (a, b) { return a - b; }); }
      return query("probe", Object.assign({}, base, { times: times })).then(function (r) { r.last = end; return r; });
    });
  }
  // The moment a point moves fastest along dir (a strike or a kick meets the ball moving forward), within the
  // body of the clip (not the first wind-up frames, not the final settle).
  function forwardPeak(pr, key, dir, from, to, when) {
    var s = pr.samples, best = null, bestScore = -1e9;
    for (var i = Math.floor(s.length * (from == null ? 0.15 : from)); i < Math.ceil(s.length * (to == null ? 0.97 : to)); i++) {
      if (!s[i] || !s[i][key + "V"] || when && !when(s[i])) continue;
      var sc = dot(s[i][key + "V"], dir);
      if (sc > bestScore) { bestScore = sc; best = s[i]; }
    }
    return best;
  }
  function sampleNear(pr, t) { return pr.samples.reduce(function (a, b) { return Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a; }); }
  // Rolling on a billiards cloth: slows evenly and comes off the cushions.
  function clothRoll(from, dir, v0, r, cloth, T) {
    var p = from.slice(), v = mul(norm(flat(dir)), v0), path = [], h = FLY_DT;
    for (var t = 0; t <= T; t += h) {
      path.push(p[0], p[1], p[2]);
      var s = len(v); if (s > 0) v = mul(v, Math.max(0, s - 0.35 * h) / s);
      p = add(p, mul(v, h));
      if (p[0] < cloth.x0 + r && v[0] < 0 || p[0] > cloth.x1 - r && v[0] > 0) v = [-v[0] * 0.75, 0, v[2] * 0.95];
      if (p[2] < cloth.z0 + r && v[2] < 0 || p[2] > cloth.z1 - r && v[2] > 0) v = [v[0] * 0.95, 0, -v[2] * 0.75];
    }
    return { path: path, dt: h, v: v };
  }
  // Dribbling: each firm push down by a hand sends the ball to the floor and back up into a hand (the one that is
  // highest and rising when it returns). Steps: fly at the push, grab at the catch.
  // Dribbling stops with the last dribbling line: an arm swinging in the run-up that follows is not a push on the ball.
  function dribbleEnd(clip, t) {
    var ls = root.CogniPack && root.CogniPack.lineTimes && root.CogniPack.lineTimes[clip] || [], t0 = 0, end = 0;
    ls.forEach(function (l) { t0 += +l.seconds || 0; if (Object.keys(l.parts || {}).some(function (k) { return /dribbl/.test(l.parts[k]); })) end = t0; });
    return end ? Math.min(t, end + 0.25) : t;
  }
  function dribbleSteps(pr, tag, id, tEnd, gather) {
    var s = pr.samples, out = [], rest = (physDefs[id] || { rest: 0.12 }).rest || 0.12, pushes = [];
    function vy(i, h) { return s[i][h + "V"] ? s[i][h + "V"][1] : 0; }
    function ballAt(i, h) {
      if (h === "both") return s[i].HeldBoth || mul(add(s[i].RightHand, s[i].LeftHand), 0.5);
      return s[i][h === "LeftHand" ? "HeldL" : "HeldR"] || add(s[i][h], [0, -0.13, 0]);
    }
    // Firm pushes down (local minima of a hand's vertical speed), at least 0.3 s apart.
    for (var i = 1; i < s.length - 1; i++) {
      if (s[i].t > tEnd - 0.3) break;
      if (s[i].t < 0.3) continue;   // the body is still blending in from its previous pose (0.25 s fade)
      var h = vy(i, "RightHand") < vy(i, "LeftHand") ? "RightHand" : "LeftHand", d = vy(i, h);
      if (d > -0.9 || d > vy(i - 1, h) || d > vy(i + 1, h)) continue;
      if (pushes.length && s[i].t - s[pushes[pushes.length - 1].i].t < 0.3) continue;
      pushes.push({ i: i, h: h });
    }
    var held = gather || "both";
    gather = gather || "both";   // how the ball is taken up after the last bounce
    pushes.forEach(function (p, k) {
      // Caught by the hand that makes the next push (the crossover changes hands), at its highest point before
      // that push; the last bounce is gathered in both hands.
      var next = pushes[k + 1], ch = next ? next.h : gather, lo = s[p.i].t + 0.28, hi = next ? s[next.i].t - 0.04 : Math.min(tEnd, s[p.i].t + 0.75);
      var best = null;
      for (var j = p.i + 1; j < s.length && s[j].t <= hi; j++) {
        if (s[j].t < lo) continue;
        var y = ch === "both" ? (s[j].RightHand[1] + s[j].LeftHand[1]) / 2 : s[j][ch][1];
        if (!best || y > best.y) best = { j: j, y: y };
      }
      if (!best) return;
      var from = ballAt(p.i, held === "both" ? "both" : p.h), to = ballAt(best.j, ch), T = s[best.j].t - s[p.i].t;
      var floor = [(from[0] + to[0]) / 2, rest, (from[2] + to[2]) / 2];
      var pp = piecewisePath([from, floor, to], [T * 0.42, T * 0.58]);
      out.push({ t: s[p.i].t, op: "fly", prop: tag, path: pp.path, dt: pp.dt, v: pp.v, w: [0, 0, 0], keep: true });
      out.push({ t: s[best.j].t, op: "grab", prop: tag, hand: ch === "both" ? "both" : ch === "RightHand" ? "right" : "left" });
      held = ch;
    });
    return out;
  }
  // Two-handed motion: the hands stay within a grip of each other most of the clip.
  function twoHanded(pr) {
    var n = 0;
    pr.samples.forEach(function (s) { if (len(sub(s.RightHand, s.LeftHand)) < 0.28) n++; });
    return n / pr.samples.length > 0.45;
  }

  // Release: the moment the hand moves most along the launch direction (after the wind-up).
  // The moment a throw lets go: the hand fastest along the launch, and never before the wind-up ends (the hand at its
  // farthest back from the body along the throw), so a disc or ball does not leave while the arm is still going back.
  // Time a release or contact needs after it for a follow-through: 5% of a short clip, never more than a quarter second
  // (a long drill is not held to 5% of its whole length).
  function followThrough(last) { return Math.min(0.12, last * 0.05); }   // the end of one move, however long the drill before it
  function releaseSample(pr, effector, launchDir, from, to) {
    var best = null, bestScore = -1e9, s = pr.samples, i0 = Math.floor(s.length * (from || 0.2)), i1 = Math.ceil(s.length * Math.min(0.97, to || 0.97));
    var dirF = norm(flat(launchDir)), back = i0, backD = 1e9;
    if (len(flat(launchDir)) > 0.2) for (var j = i0; j < i1; j++) { var dj = dot(flat(sub(s[j][effector], s[j].Pelvis)), dirF); if (dj < backD) { backD = dj; back = j; } }
    // only a real wind-up (the hand well behind where it starts) moves the window
    if (back > i0 && dot(flat(sub(s[i0][effector], s[i0].Pelvis)), dirF) - backD > 0.15 && back < i1 - 2) i0 = back;
    for (var i = i0; i < i1; i++) {
      var sc = dot(s[i][effector + "V"], launchDir);
      if (sc > bestScore) { bestScore = sc; best = s[i]; }
    }
    return best;
  }

  function peakSpeedSample(pr, effector, from) {
    var best = null, bestSpeed = -1, s = pr.samples;
    for (var i = Math.floor(s.length * (from || 0.2)); i < Math.ceil(s.length * 0.97); i++) {
      var sp = len(s[i][effector + "V"]);
      if (sp > bestSpeed) { bestSpeed = sp; best = s[i]; }
    }
    return best;
  }

  // ---------------------------------------------------------------------------------------------- world helpers
  function state() { return query("state", { radius: 60 }); }
  function propById(st, uid) { for (var i = 0; i < st.props.length; i++) if (st.props[i].uid === uid) return st.props[i]; return null; }
  function heldProp(st) { return st.athlete.held.length ? propById(st, st.athlete.held[0]) : null; }
  function nearest(st, range, ok) {
    var a = st.athlete, fwd = dirOfYaw(a.yaw), best = null, bestScore = 1e9;
    st.props.forEach(function (p) {
      if (p.held || !ok(p)) return;
      var d = flat(sub(p.p, a.p)), dist = len(d);
      if (dist > range || p.p[1] > 2.2) return;
      var score = dist - 0.4 * dot(norm(d), fwd);
      if (score < bestScore) { bestScore = score; best = p; }
    });
    return best;
  }
  function handling(id) { return HANDLING[id] || { kind: "Throwable", hold: "Palm", action: "overhand_throw", alt: "underhand_toss", speed: 10, angle: 35 }; }

  function goalInFront(st, from, yaw, maxAngle, maxDist) {
    var best = null;
    st.targets.goals.forEach(function (g) {
      var d = sub(g.center, from); if (len(flat(d)) > (maxDist || 40)) return;
      if (dot(sub(from, g.center), g.forward) <= 0) return;               // must be on the field side
      var ang = angleBetween(d, dirOfYaw(yaw));
      if (ang < (maxAngle || 45) && (!best || ang < best.ang)) best = { goal: g, ang: ang };
    });
    return best && best.goal;
  }
  function hoopInFront(st, from, yaw, maxAngle) {
    var best = null;
    st.targets.rims.forEach(function (r) {
      var d = sub(r, from), ang = angleBetween(d, dirOfYaw(yaw));
      if (len(flat(d)) < 12 && ang < (maxAngle || 70) && (!best || ang < best.ang)) best = { rim: r, ang: ang };
    });
    return best && best.rim;
  }

  // ---------------------------------------------------------------------------------------------- actions
  var busy = false;
  function guard(fn) {
    return function () {
      if (busy) return Promise.resolve(null);
      busy = true;
      var args = arguments;
      return Promise.resolve().then(function () { return fn.apply(null, args); })
        .catch(function (e) { console.error("[CogniEngine]", e); emit("error", { message: String(e.message || e) }); })
        .then(function (r) { busy = false; return r; });
    };
  }

  function grabPlan(p) {
    var h = handling(p.id);
    var hand = h.hold === "TwoHandAxis" || h.hold === "TwoHandBall" ? "both" : h.projectile ? "left" : "right";
    var steps = [{ t: 0, op: "grab", prop: "#" + p.uid, hand: hand }];
    if (hand === "both") steps.push({ t: 0, op: "hold", clip: p.id === "barbell" ? "carry_bar" : "carry_ball" });
    return { clip: "", steps: steps };
  }

  var grab = guard(function () {
    return state().then(function (st) {
      if (st.athlete.inAction) return null;
      if (st.athlete.held.length) return exec({ clip: "", steps: [{ t: 0, op: "drop" }] });
      var p = nearest(st, 1.7, function (q) { return HANDLING[q.id] && HANDLING[q.id].kind !== "Station"; });
      return p ? exec(grabPlan(p)) : null;
    });
  });

  // Aimed throw. target: optional world point; angle: launch elevation for the solve.
  function throwPlan(st, p, clip, opts) {
    opts = opts || {};
    var a = st.athlete, h = handling(p.id);
    var yaw = opts.yaw != null ? opts.yaw : a.yaw;
    var target = opts.target || null;
    if (!target && p.id === "basketball") {
      var rim = hoopInFront(st, a.p, yaw, 70);
      if (rim) target = rim.slice();
    }
    if (target) yaw = yawOf(flat(sub(target, a.p)));
    var angle = opts.angle || (p.id === "basketball" ? 58 : h.angle);
    var launchDir = add(mul(dirOfYaw(yaw), Math.cos(angle * DEG)), [0, Math.sin(angle * DEG), 0]);
    var w = mul(cross([0, 1, 0], dirOfYaw(yaw)), -8);   // backspin
    return probe(clip, yaw, a.p).then(function (pr) {
      var hand = h.hold === "TwoHandBall" || h.hold === "TwoHandAxis" ? null : "RightHand";
      var rel = releaseSample(pr, hand || "RightHand", launchDir, 0.2);
      var from = hand ? rel.RightHand : mul(add(rel.RightHand, rel.LeftHand), 0.5);
      var v = null;
      if (target && p.id === "basketball") v = solveForEntry(from, target, p.id, w, 42);
      else if (target) for (var k = 0; k < 6 && !v; k++) v = solveAtAngle(from, target, angle + k * 3, p.id, w);
      if (!v) v = mul(launchDir, h.speed);
      return {
        // The ball leaves the hand on the planned path: Unity follows it exactly until it has arrived.
        plan: { clip: clip, steps: [{ t: 0, op: "face", yaw: yaw }, flyStep(rel.t, "#" + p.uid, from, v, p.id, w, target ? throughHoop(target) : null)] },
        release: rel.t, from: from, v: v, target: target, keep: target && p.id === "basketball" ? ["basketball_hoop"] : []
      };
    });
  }

  // Kick a ball on the floor; aimed at a goal in front when there is one.
  function kickPlan(st, ball, pass, opts) {
    opts = opts || {};
    var a = st.athlete, clip = pass ? "inside_foot_kick" : "instep_kick";
    var toBall = flat(sub(ball.p, a.p));
    var yaw = len(toBall) > 0.1 ? yawOf(toBall) : a.yaw;
    var goal = opts.goal || (!pass ? goalInFront(st, ball.p, opts.aimYaw != null ? opts.aimYaw : a.yaw, 50, 40) : null);
    var target = opts.target || null;
    if (!target && goal) {
      var side = cross([0, 1, 0], goal.forward);
      var corner = (opts.corner != null ? opts.corner : (Math.random() < 0.5 ? -1 : 1)) * (goal.width / 2 - 1.1);
      target = add(add(goal.center, mul(side, corner)), [0, Math.min(goal.height - 0.5, 0.8), 0]);
      target = sub(target, mul(goal.forward, 0.3));                       // just behind the line
    }
    if (target) yaw = yawOf(flat(sub(target, ball.p)));                     // plant facing the shot
    return probe(clip, yaw, [0, 0, 0]).then(function (pr) {
      var hit = peakSpeedSample(pr, "RightFoot", 0.2);
      // Stand so the kicking foot meets the ball at contact (foot probed with the athlete at the origin).
      var foot = hit.RightFoot;
      var stand = [ball.p[0] - foot[0], 0, ball.p[2] - foot[2]];
      var w = [0, 0, 0];
      var v = null;
      // Lowest elevation whose speed is a real shot (<= 28 m/s): flat and hard, but humanly possible.
      if (target) for (var k = 0; k < 12; k++) { var c = solveAtAngle(ball.p, target, 6 + k * 3, ball.id, w); if (c) { v = c; if (len(c) <= 28) break; } }
      if (!v) { var h = handling(ball.id); var ang = (pass ? 2 : h.angle) * DEG; v = add(mul(dirOfYaw(yaw), (pass ? 9 : h.speed) * Math.cos(ang)), [0, (pass ? 9 : h.speed) * Math.sin(ang), 0]); }
      return {
        plan: { clip: clip, steps: [
          { t: 0, op: "face", yaw: yaw }, { t: 0, op: "pin", prop: "#" + ball.uid }, { t: 0, op: "move", to: [stand[0], stand[2]], until: Math.max(0.05, hit.t * 0.9) },
          flyStep(hit.t, "#" + ball.uid, ball.p, v, ball.id, w, goal ? overLine(goal) : null)] },
        contact: hit.t, target: target, v: v, keep: goal && goal.kind ? [goal.kind] : []
      };
    });
  }

  function swingPlan(st, club, clip) {
    var a = st.athlete, h = handling(club.id), yaw = a.yaw;
    return probe(clip, yaw, a.p).then(function (pr) {
      var hit = peakSpeedSample(pr, "RightHand", 1 / 3);
      var fwd = dirOfYaw(yaw), steps = [{ t: 0, op: "face", yaw: yaw }];
      if (h.projectile) {
        var v = add(mul(fwd, h.projectileSpeed), [0, 1.2, 0]);
        steps.push({ t: hit.t, op: "spawn", id: h.projectile, tag: "shot", p: add(hit.RightHand, mul(fwd, 0.5)), v: v });
        return { plan: { clip: clip, steps: steps } };
      }
      if (h.feed) {
        var sweet = physDefs[club.id] ? len(physDefs[club.id].sweet) : 0.6;
        var contact = add(hit.RightHand, mul(fwd, sweet * 0.75));
        if (h.ground) contact[1] = (physDefs[h.feed] || { rest: 0.03 }).rest;
        steps.push({ t: 0, op: "remove", prop: "ball" });
        steps = steps.concat(strikeSteps("ball", h.feed, "#" + club.uid, contact, hit.t, fwd, h, len(hit.RightHandV), h.ground));
      }
      return { plan: { clip: clip, steps: steps } };
    });
  }

  function stationPlan(st, spot, alt) {
    var moves = STATION_MOVES[spot.station] || ["idle", "idle"];
    var clip = alt ? moves[1] : moves[0];
    var pin = spot.contact === "hands" ? "hands" : spot.contact === "seat" ? "pelvis" : spot.height > 0.01 ? "feet" : "";
    var pinY = spot.contact === "seat" ? spot.height + 0.12 : spot.height;
    return { keep: [spot.station], plan: { clip: clip, pin: pin, pinY: pinY, steps: [{ t: 0, op: "teleport", to: [spot.p[0], spot.p[2]], yaw: spot.yaw }] } };
  }

  var use = guard(function (alt) {
    return state().then(function (st) {
      var a = st.athlete;
      if (a.inAction) return null;
      var held = heldProp(st);
      if (!held) {
        var spot = null, bestD = 1.3;
        st.targets.spots.forEach(function (s) { var d = len(flat(sub(s.p, a.p))); if (d < bestD) { bestD = d; spot = s; } });
        if (spot) return run(stationPlan(st, spot, alt));
        var ball = nearest(st, 1.6, function (q) { var h = HANDLING[q.id]; return h && h.kind === "Ball" && (physDefs[q.id] || {}).mass < 1.5 && q.p[1] < 0.5; });
        if (ball) return kickPlan(st, ball, alt).then(run);
        var bag = nearest(st, 1.6, function (q) { return q.id === "punching_bag"; });
        if (bag) return run({ plan: { clip: alt ? "uppercut" : "jab", steps: [] } });
        return grab();
      }
      var h = handling(held.id), clip = alt ? h.alt : h.action;
      if (h.kind === "Implement") return swingPlan(st, held, clip).then(run);
      if (h.kind === "Held") return run({ plan: { clip: clip, steps: [] } });
      if (h.kind === "Weight" && held.id !== "medicine_ball" && held.id !== "slam_ball") return run({ plan: { clip: clip, steps: [] } });
      return throwPlan(st, held, clip).then(run);
    });
  });

  function run(r) {
    r.plan.isolate = true;
    r.plan.keep = r.keep || [];
    exec(r.plan); emit("planned", r); return r;
  }

  // Scripted aimed shots, for prompts and tests. target: "hoop" | "goal".
  var shoot = guard(function (target, opts) {
    opts = opts || {};
    return state().then(function (st) {
      var a = st.athlete;
      if (target === "hoop") {
        var ball = heldProp(st);
        if (!ball || ball.id !== "basketball") throw new Error("Hold a basketball first");
        var rim = st.targets.rims[0];
        var t = rim.slice();
        return throwPlan(st, ball, opts.clip || "one_hand_set_shot", { target: t }).then(run);
      }
      var b = opts.uid ? propById(st, opts.uid) : nearest(st, 3, function (q) { return HANDLING[q.id] && HANDLING[q.id].kind === "Ball" && q.p[1] < 0.5; });
      if (!b) throw new Error("No ball at your feet");
      return kickPlan(st, b, false, { goal: opts.goal || st.targets.goals[0], corner: opts.corner }).then(run);
    });
  });

  // Puts the athlete and a prop in place (tests and drill set-up).
  // Resolves with the spawned prop's uid (when one is spawned).
  function setup(opts) {
    var tag = opts.tag || "setup";
    var steps = [{ t: 0, op: "drop" }, { t: 0, op: "remove", prop: tag }, { t: 0, op: "teleport", to: [opts.at[0], opts.at[2]], yaw: opts.yaw || 0 }];
    if (opts.spawn) steps.push({ t: 0, op: "spawn", id: opts.spawn, tag: tag, p: opts.spawnAt || add(opts.at, [0, 1, 0]) });
    return new Promise(function (resolve) {
      if (!opts.spawn) { exec({ clip: "", steps: steps }); resolve(null); return; }
      var done = false;
      on("spawned", function (p) { if (!done && p.tag === tag) { done = true; resolve(p.uid); } });
      exec({ clip: "", steps: steps });
      setTimeout(function () { if (!done) { done = true; resolve(null); } }, 3000);
    });
  }

  // Courts and tables a struck ball plays over: the feed comes from the far side (bouncing on the near side where
  // the sport does), the return clears the net and lands on the far half. Athlete at the origin facing +Z.
  var COURTS = {
    table_tennis_table: { surface: { y: 0.76, x0: -0.7625, x1: 0.7625, z0: 0.73, z1: 3.47, e: 0.88 }, net: { z: 2.1, h: 0.9125 },
      land: 3.0, src: [0, 1.02, 3.95], bounceZ: 1.3, feedT: [0.46, 0.3], maxSpeed: 13, angles: [0, 35], spin: 35, after: 0.9 },
    tennis_net: { net: { z: 11.9, h: 0.914 }, land: 18.6, src: [0, 1.15, 23.2], bounceZ: 3.4, groundY: 0, feedT: [1.1, 0.5], maxSpeed: 40, angles: [2, 22], spin: 40, after: 1.6 },
    pickleball_net: { net: { z: 6.7, h: 0.86 }, land: 10.6, src: [0, 1.0, 12.9], bounceZ: 2.6, groundY: 0, feedT: [1.0, 0.45], maxSpeed: 20, angles: [3, 30], spin: 10, after: 1.4 },
    badminton_net: { net: { z: 6.7, h: 1.55 }, land: 11.2, src: [0, 2.4, 12.4], feedT: [1.3], maxSpeed: 32, angles: [4, 50], spin: 0, after: 1.6 },
    padel_court: { net: { z: 6.7, h: 0.9 }, land: 12, src: [0, 1.0, 14], bounceZ: 3, groundY: 0, feedT: [1.0, 0.45], maxSpeed: 26, angles: [3, 40], spin: 15, after: 1.4 },
    sitting_net: { net: { z: 2.6, h: 1.15 }, land: 5.5, src: [0, 1.3, 5.5], feedT: [0.9], maxSpeed: 15, angles: [0, 55], spin: 0, after: 1.3 },
    beach_tennis_net: { net: { z: 6, h: 1.7 }, land: 10.5, src: [0, 1.9, 11.5], feedT: [1.1], maxSpeed: 24, angles: [4, 50], spin: 5, after: 1.4 },
    beach_volleyball_net: { net: { z: 5, h: 2.43 }, land: 10, src: [0, 2.6, 11], feedT: [1.3], maxSpeed: 22, angles: [4, 60], spin: 0, after: 1.5 },
    fistball_line: { net: { z: 5, h: 2 }, land: 15, src: [0, 2.2, 14], feedT: [1.3], maxSpeed: 26, angles: [4, 50], spin: 0, after: 1.5 },
    sepak_net: { net: { z: 3.4, h: 1.52 }, land: 7.5, src: [0, 2.2, 6.8], feedT: [0.9], maxSpeed: 20, angles: [0, 65], spin: 0, after: 1.2 },
    teq_table: { surface: { y: 0.72, x0: -0.8, x1: 0.8, z0: 1.75, z1: 4.65, e: 0.8 }, net: { z: 3.2, h: 0.9 }, land: 4, src: [0, 1.4, 5.6], feedT: [0.8], maxSpeed: 11, angles: [10, 70], spin: 0, after: 1 },
    volleyball_net: { net: { z: 6, h: 2.43 }, land: 11.5, src: [0, 2.6, 12.5], feedT: [1.4], maxSpeed: 24, angles: [4, 50], spin: 0, after: 1.6 }
  };

  // How the words describe the shot: spin, height, which way it bends. mirror: -1 for a left-footed / handed athlete.
  // Implements always played with one hand (the other arm stays free even when it comes close).
  var ONE_HAND_ONLY = { polo_mallet: 1, target_rifle: 1, biathlon_rifle: 1, shotgun: 1, padel_racket: 1, beach_tennis_paddle: 1, platform_paddle: 1, paddleball_paddle: 1, pelota_bat: 1, rounders_bat: 1, xistera: 1, epee: 1, sabre: 1, riding_crop: 1, target_pistol: 1, underwater_stick: 1, axe_hatchet: 1, compound_bow: 1, table_tennis_paddle: 1, badminton_racket: 1, squash_racket: 1, racquetball_racket: 1, pickleball_paddle: 1,
    fencing_foil: 1, relay_baton: 1, recurve_bow: 1, ski_pole: 1, curling_broom: 0 };

  function shotStyle(text, side) {
    var t = String(text || "").toLowerCase(), m = side === "left" ? -1 : 1;
    var outside = /outside (of the )?(foot|boot)|trivela|outswing/.test(t);
    return {
      curve: /curl|curv|bend|swerv|finesse|banana|inswing|whip|knuckle ?curve|around the wall/.test(t) || outside ? (outside ? -m : m) : 0,
      chip: /\bchip|lob|scoop|dink/.test(t), low: /\blow\b|driven|drive shot|power|laces|blast|rocket|smash/.test(t),
      top: /top ?spin|\bloop|\bdip/.test(t), back: /slice|back ?spin|under ?spin|chop|\bcut\b|push shot/.test(t), mirror: m
    };
  }

  // The flight the drill asks for: the AI planner's "trajectory" (when it sent one) with the prompt's own words on top
  // of it where they are explicit. side -1..1 (athlete's left..right of the target), height 0..1 (ground..top),
  // curve -1..1 (bend left..right), speed soft|medium|hard|max, arc flat|normal|high|lob, spin, distance (m).
  function trajectorySpec(text, ai, side) {
    var t = " " + String(text || "").toLowerCase().replace(/[^a-z0-9 ]/g, " ") + " ", st = shotStyle(text, side);
    var spec = { side: null, height: null, curve: 0, speed: "medium", arc: "normal", spin: "default", distance: 0, fromAI: !!ai };
    if (ai) {
      if (isFinite(ai.target_side)) spec.side = Math.max(-1, Math.min(1, ai.target_side));
      if (isFinite(ai.target_height)) spec.height = Math.max(0, Math.min(1, ai.target_height));
      if (isFinite(ai.curve)) spec.curve = Math.max(-1, Math.min(1, ai.curve));
      if (ai.speed) spec.speed = ai.speed; if (ai.arc) spec.arc = ai.arc;
      if (ai.spin && ai.spin !== "none") spec.spin = ai.spin; else if (ai.spin === "none") spec.spin = "none";
      if (ai.distance_m > 0) spec.distance = ai.distance_m;
    }
    var has = function (re) { return re.test(t); };
    // Where it goes.
    if (has(/ top (bins?|corner|shelf)|upper (90|ninety|corner)| top (left|right)| (top )?(glove|blocker|stick) side high| roof (of the net|it)| under the bar /)) spec.height = 0.95;
    if (has(/ bottom (corner|left|right)| low (corner|left|right)| along the (ground|ice|turf)| ground (shot|ball)| grounder| five hole| daisy cutter| skip/)) spec.height = 0.05;
    if (has(/ mid(dle)? height| waist high/)) spec.height = 0.5;
    var leftW = has(/ (top |bottom |low |far )?left( corner| side| post)?( |$)/), rightW = has(/ (top |bottom |low |far )?right( corner| side| post)?( |$)/);
    if (has(/ far post| back post/)) spec.side = -0.85 * st.mirror;
    if (has(/ near post| front post/)) spec.side = 0.85 * st.mirror;
    if (has(/ down the line/)) spec.side = 0.8 * st.mirror;
    if (has(/ cross ?court| crosscourt| diagonal/)) spec.side = -0.8 * st.mirror;
    if (has(/ (straight|down the middle|centre|center|middle of the goal|at the keeper)( |$)/)) spec.side = 0;
    if (leftW && !rightW && !has(/ left (foot|footed|hand|handed|arm|leg)/)) spec.side = -0.88;
    if (rightW && !leftW && !has(/ right (foot|footed|hand|handed|arm|leg)/)) spec.side = 0.88;
    if (has(/ top (bins?|corner)| upper (90|ninety)/) && spec.side == null) spec.side = st.curve ? -0.88 * st.curve : 0.88 * st.mirror;
    // How it gets there.
    if (st.curve) spec.curve = st.curve > 0 ? -0.85 : 0.75;
    if (has(/ knuckle/)) { spec.spin = "knuckle"; spec.curve = 0; }
    if (st.chip) spec.arc = "lob"; else if (has(/ high (ball|arc|shot)| loft| floated| float /)) spec.arc = "high";
    if (has(/ line ?drive| liner /)) spec.arc = "flat";
    if (st.low) { spec.arc = "flat"; if (spec.height == null) spec.height = 0.2; }
    if (has(/ power| blast| rocket| hard| smash| laser| full power| driven| home ?run/)) spec.speed = "hard";
    if (has(/ max(imum)? power| as hard as/)) spec.speed = "max";
    if (has(/ soft| gentle| touch| placed| finesse| dink| tap /)) spec.speed = "soft";
    if (st.top) spec.spin = "topspin"; if (st.back) spec.spin = "backspin";
    var m = t.match(/ (\d+(?:\.\d+)?) ?(m|meters?|metres?|yards?|yds?) /);
    if (m) spec.distance = Number(m[1]) * (/^y/.test(m[2]) ? 0.9144 : 1);
    // Words that are a distance: a huck or a bomb goes deep, a dump or a give-and-go stays short.
    if (!spec.distance) {
      if (has(/ huck| bomb| deep (pass|ball|throw)| long (pass|ball|throw|bomb)| hail mary| full[- ]field| over the top| switch (the )?play/)) spec.distance = has(/ hail mary/) ? 50 : 40;
      else if (has(/ dump| short pass| give[- ]and[- ]go| one[- ]two| wall pass| quick pass| drop pass/)) spec.distance = 6;
      else if (has(/ (play|plays|playing) catch| catch with (a|your|my) /)) spec.distance = 12;
    }
    if (has(/ huck| bomb| hail mary/) && spec.arc === "normal") spec.arc = "high";
    return spec;
  }
  var SPEED_CAP = { soft: 0.6, medium: 0.85, hard: 1, max: 1.12 };
  var ARC_ANGLES = { flat: [2, 4, 6, 8, 10, 12, 14], normal: [6, 9, 12, 15, 18, 21, 24, 28], high: [22, 26, 30, 34, 38], lob: [32, 36, 40, 44, 48, 52] };

  // Launch velocity that reaches `to` at this elevation, corrected sideways and up/down for spin (a curled shot
  // starts wide and bends in).
  function solveAimed(from, to, angle, id, w) {
    var dir = norm(flat(sub(to, from))), side = cross([0, 1, 0], dir), off = [0, 0, 0], v = null, range = dot(sub(to, from), dir);
    for (var it = 0; it < 10; it++) {
      v = solveAtAngle(from, add(to, off), angle, id, w);
      if (!v) return null;
      var r = simulate(from, v, id, w, function (p, n) { return dot(sub(n, from), dir) >= range; });
      if (r.missed) return null;
      var e = sub(r.p, to), lat = dot(e, side), vert = e[1];
      if (Math.abs(lat) < 0.03 && Math.abs(vert) < 0.04) return v;
      off = sub(off, add(mul(side, lat), [0, vert, 0]));
    }
    return v;
  }

  function never() { return false; }
  function pathPoint(path, i) { return [path[i * 3], path[i * 3 + 1], path[i * 3 + 2]]; }
  // Height where a path crosses z (the net plane), or null.
  function heightAtZ(path, z) {
    for (var i = 1; i < path.length / 3; i++) {
      var a = pathPoint(path, i - 1), b = pathPoint(path, i);
      if ((a[2] - z) * (b[2] - z) <= 0 && a[2] !== b[2]) return a[1] + (b[1] - a[1]) * (z - a[2]) / (b[2] - a[2]);
    }
    return null;
  }

  // The return over a net or table: lowest elevation that clears the net and first lands on the far side.
  function courtReturn(from, court, id, w, aimX) {
    var r = (physDefs[id] || { radius: 0.03 }).radius, top = court.surface ? court.surface.y : (court.groundY || 0);
    // Aimed a little above the landing spot: the solver counts touching the floor before the target as a miss,
    // which would rule out every arcing return. The flight carries on to the real bounce just beyond it.
    var land = [aimX, top + r + 0.15, court.land], surfaces = court.surface ? [court.surface] : [];
    // A contact above the net (serve, smash, spike) can also hit down at the court.
    var a0 = court.block ? court.angles[0] : from[1] > court.net.h + 0.4 ? -25 : court.angles[0];
    for (var a = a0; a <= court.angles[1]; a += 1) {
      var v = solveAimed(from, land, a, id, w);
      if (!v || len(v) > court.maxSpeed) continue;
      var f = flight(from, v, id, w, never, 3, surfaces);
      var hNet = heightAtZ(f.path, court.net.z);
      if (hNet == null || hNet < court.net.h + (court.block ? -0.1 : r + 0.04)) continue;
      if (court.surface && (!f.bounces.length || f.bounces[0][2] < court.net.z)) continue;
      // Animate past the landing for a moment, then physics carries on.
      var keep = Math.min(f.path.length / 3, Math.round((r ? 0 : 0) + timeToZ(f, court.land) / FLY_DT + court.after / FLY_DT));
      f.path = f.path.slice(0, keep * 3);
      return { v: v, f: f };
    }
    return null;
  }
  function timeToZ(f, z) {
    for (var i = 0; i < f.path.length / 3; i++) if (f.path[i * 3 + 2] >= z) return i * FLY_DT;
    return f.path.length / 3 * FLY_DT;
  }

  // ---------------------------------------------------------------------------------------------- plan checks
  // Every plan is checked before it plays: props never go through the floor or a table, returns clear the net and
  // land in, contacts and releases happen inside the motion, a shot at a hoop or goal arrives. Unity reports back
  // the real contact error ("audit") while it plays.
  function validate(plan, ctx) {
    var issues = [], last = ctx.last || 1e9;
    plan.steps.forEach(function (s) {
      if (s.op !== "fly" || !s.path) return;
      var n = s.path.length / 3, r = (physDefs[ctx.ids[s.prop]] || { radius: 0.03 }).radius;
      for (var i = 0; i < n; i++) {
        var p = pathPoint(s.path, i);
        if (p[1] < -0.06) { issues.push(s.prop + " goes below the floor at " + (s.t + i * s.dt).toFixed(2) + " s"); break; }
        var sf = ctx.surface;
        if (sf && p[0] > sf.x0 && p[0] < sf.x1 && p[2] > sf.z0 && p[2] < sf.z1 && p[1] < sf.y + r - 0.012 && p[1] > 0.02) {
          issues.push(s.prop + " passes through the table at " + (s.t + i * s.dt).toFixed(2) + " s"); break;
        }
      }
      if (s.t > last * 0.985 && !s.meet) issues.push(s.prop + " leaves at the very end of the motion (" + s.t.toFixed(2) + " s of " + last.toFixed(2) + ")");
    });
    (ctx.checks || []).forEach(function (c) { if (!c.ok) issues.push(c.what); });
    return { ok: !issues.length, issues: issues };
  }

  // ---------------------------------------------------------------------------------------------- drill demos
  // Stages the equipment for a demo clip (athlete at the origin facing +Z) and times it to the motion:
  // held props from the first frame, thrown ones released at the right moment (aimed at a hoop or goal that is
  // part of the drill), kicked and struck balls placed or fed so contact lands, stations set out in front.
  // The best view of a kit: degrees round from behind, metres away, how far the aim is raised.
  var SHOTS = [[/pistol_shooting/, [112, 3.4, 0.35]], [/\brange\b/, [24, 3.6, 0.25]], [/\bparaglider\b/, [62, 13, 2.6]], [/wingsuit/, [62, 5.5, 0.2]], [/parachute/, [62, 10, 1.4]], [/hang_glider/, [60, 8, 0.6]], [/flown_kite/, [40, 9, 1.5]], [/drone_set/, [28, 6, 0.3]], [/wing_foil/, [68, 6.5, 0.7]], [/powerboat/, [66, 7, 0.1]], [/dog_sled/, [62, 8.5, 0]], [/stair_flight/, [78, 5.5, 0.3]], [/\blance\b/, [60, 6.5, 0.2]], [/tetherball_pole/, [55, 6, 0.5]], [/\bvault_box\b/, [58, 6, 0.2]], [/\byacht\b/, [75, 11, 2.2]], [/\bdinghy\b/, [75, 8, 1.4]], [/windsurf_board/, [70, 6.5, 0.9]], [/\bcaber\b/, [75, 9, 1.8]], [/vault_pit|high_jump/, [75, 7, 0.4]], [/tug_rope/, [75, 5.5, 0]], [/shuffle_set/, [35, 4.6, 0]]];
  var STATION_PLACE = {
    basketball_hoop: { p: [0, 0, 4.85], yaw: 180 }, soccer_goal: { p: [0, 0, 14], yaw: 180 }, hockey_goal: { p: [0, 0, 9], yaw: 180 },
    lacrosse_goal: { p: [0, 0, 9], yaw: 180 }, tennis_net: { p: [0, 0, 11.9], yaw: 0 }, volleyball_net: { p: [0, 0, 6], yaw: 0 },
    badminton_net: { p: [0, 0, 6.7], yaw: 0 }, pickleball_net: { p: [0, 0, 6.7], yaw: 0 }, bench: { p: [0, 0, 0], yaw: 0 },
    pool: { p: [0, 0, 0], yaw: 0 }, golf_mat: { p: [0, 0, 0.3], yaw: 0 }, agility_ladder: { p: [0, 0, 1], yaw: 0 },
    table_tennis_table: { p: [0, 0, 2.1], yaw: 0 }, billiards_table: { p: [0, 0, 1.2], yaw: 0 }, punching_bag: { p: [0, 0, 0.75], yaw: 180 },
    netball_post: { p: [0, 0, 3.5], yaw: 180 }, handball_goal: { p: [0, 0, 8], yaw: 180 }, water_polo_goal: { p: [0, 1.4, 5], yaw: 180 }, cricket_stumps: { p: [0, 0, 20.4], yaw: 180 },
    field_goal_posts: { p: [0, 0, 25], yaw: 180 }, bowling_lane: { p: [0, 0, 0.6], yaw: 0 },
    rugby_posts: { p: [0, 0, 22], yaw: 180 }, afl_posts: { p: [0, 0, 25], yaw: 180 }, gaelic_goal: { p: [0, 0, 14], yaw: 180 }, wide_goal: { p: [0, 0, 9], yaw: 180 }, low_goal: { p: [0, 0, 7], yaw: 180 },
    korfball_post: { p: [0, 0, 3.5], yaw: 180 }, tchoukball_frame: { p: [0, 0, 6], yaw: 180 }, quidditch_hoops: { p: [0, 0, 7], yaw: 180 }, cage_goal: { p: [0, 0, 5], yaw: 180 }, disc_golf_basket: { p: [0, 0, 12], yaw: 180 },
    padel_court: { p: [0, 0, 6.7], yaw: 0 }, beach_tennis_net: { p: [0, 0, 6], yaw: 0 }, sitting_net: { p: [0, 0, 2.6], yaw: 0 }, sepak_net: { p: [0, 0, 3.4], yaw: 0 }, beach_volleyball_net: { p: [0, 0, 5], yaw: 0 }, fistball_line: { p: [0, 0, 5], yaw: 0 }, teq_table: { p: [0, 0, 3.2], yaw: 0 }, roundnet_net: { p: [0, 0, 1.5], yaw: 0 },
    boules_jack: { p: [0, 0, 7], yaw: 0 }, bowls_jack: { p: [0, 0, 14], yaw: 0 }, stake: { p: [0, 0, 9], yaw: 0 }, cornhole_board: { p: [0, 0, 8.2], yaw: 0 }, skittles: { p: [0, 0, 3.6], yaw: 0 }, pinsetter: { p: [0, 0, 9], yaw: 0 },
    axe_target: { p: [0, 0, 4.2], yaw: 180 }, chop_block: { p: [0, 0, 0.62], yaw: 0 }, fronton: { p: [0, 0, 10], yaw: 180 }, gate_hoops: { p: [0, 0, 4], yaw: 0 }, wrestling_dummy: { p: [0, 0, 0.75], yaw: 180 }, wicket_stool: { p: [0, 0, 10], yaw: 180 },
    yoga_mat: { p: [0, 0, 0], yaw: 0 }, long_jump_pit: { p: [0, 0, 6], yaw: 0 }, starting_blocks: { p: [0, 0, 0], yaw: 0 }, croquet_hoop: { p: [0, 0, 4], yaw: 0 }, gym_rings: { p: [0, 0, 0], yaw: 0 },
    target_wall: { p: [0, 0, 18], yaw: 180 }, archery_target: { p: [0, 0, 18], yaw: 180 }, dartboard: { p: [0, 0, 2.4], yaw: 180 }
  };

  // What a drill is aimed at and how big it is (half width, height): the camera keeps it in the picture.
  var TARGET_SIZE = { basketball_hoop: [0.9, 3.95], soccer_goal: [2.6, 2.1], hockey_goal: [0.95, 1.25], lacrosse_goal: [0.95, 1.85], netball_post: [0.3, 3.1], handball_goal: [1.6, 2.1], water_polo_goal: [1.6, 2.4], cricket_stumps: [0.4, 0.9], field_goal_posts: [2.9, 7], target_wall: [2, 3], archery_target: [0.7, 1.7], dartboard: [0.3, 2],
    rugby_posts: [2.8, 8], afl_posts: [3.4, 6], gaelic_goal: [3.2, 3], wide_goal: [1.75, 2.1], low_goal: [0.8, 1.15], korfball_post: [0.3, 3.5], tchoukball_frame: [0.5, 1], quidditch_hoops: [1.6, 2.7], disc_golf_basket: [0.35, 1.4],
    boules_jack: [0.5, 0.2], bowls_jack: [0.6, 0.2], stake: [0.5, 0.4], cornhole_board: [0.4, 0.4], skittles: [0.3, 0.2], axe_target: [0.6, 2.1], fronton: [3, 5], roundnet_net: [0.5, 0.3], sepak_net: [3, 1.6], teq_table: [0.9, 1] };
  // Where a throw at each of these lands: the point in the station's own frame (it faces the thrower), and the angles tried.
  var THROW_AT = {
    korfball_post: { p: [0, 3.5, 0.22], a: [58, 55, 62, 50, 66], hoop: true }, tchoukball_frame: { p: [0, 0.55, 0.05], a: [-4, 0, 4, 8, 12] }, quidditch_hoops: { p: [0, 2.22, 0], a: [8, 12, 16, 20, 26] },
    disc_golf_basket: { p: [0, 1, 0.1], a: [2, 4, 6, 9, 12, 16] }, axe_target: { p: [0, 1.17, 0.1], a: [2, 6, 10, 14, 18] }, cornhole_board: { p: [0, 0.31, -0.3], a: [35, 40, 30, 45] }, stake: { p: [0, 0.12, -0.12], a: [32, 38, 28, 44] },
    boules_jack: { p: [0.05, 0.06, -0.25], a: [35, 40, 30, 45] }, bowls_jack: { p: [0.1, 0.07, -0.35], roll: true }, skittles: { p: [0, 0.08, 0.05], a: [18, 24, 12, 30] }, fronton: { p: [0.6, 2.2, 0.2], a: [4, 8, 12, 0, 16] }, dartboard: null
  };

  // Which motions of a script touch the ball, and how often ("forehand_swing x2", "jab(times=3)").
  var SWINGS = /^(forehand_swing|two_hand_backhand|one_hand_backhand|slice_backhand|punch_volley|backhand_block|drop_shot|lob_shot|level_two_hand_swing|bunt|forward_defense|sweep_shot|vertical_two_hand_swing|low_two_hand_swing|chip_swing|putt|wrist_shot|two_hand_ground_strike|backhand_stick_pass|saucer_pass|push_pass|overhead_two_hand_strike|hurley_strike|croquet_swing|cue_stroke|overhead_arm_strike|jumping_overhead_serve|underhand_serve|forearm_platform|overhead_two_hand_set|arms_up_block|head_strike|polo_forehand|polo_backhand|polo_nearside|wheelchair_forehand|pickleball_dink|pickleball_third_shot_drop|pickleball_speed_up|pickleball_erne|padel_bandeja|padel_vibora|padel_back_wall|table_tennis_loop|table_tennis_backhand_flick|table_tennis_chop|table_tennis_serve|badminton_jump_smash|badminton_net_shot|badminton_backhand_clear|squash_boast|cricket_cover_drive|cricket_pull_shot|cricket_sweep|cricket_square_cut|cricket_scoop|softball_slap_hit|field_hockey_drag_flick|hockey_slap_shot|hockey_one_timer|lacrosse_overhand_shot|golf_bunker_shot|volleyball_jump_serve|roundnet_spike|volleyball_pancake|soccer_diving_header)$/;
  var CATCHES = /^(catch|scoop_ground_ball|two_hand_catch_high|over_shoulder_catch|low_scoop|side_dive|alley_oop_catch|high_mark|cricket_keeper_stumping|ultimate_layout|rugby_lineout_jump|goalball_block)$/;
  function countMotions(script, re) {
    var n = 0;
    String(script || "").split("\n").forEach(function (line) {
      var rep = /\sx(\d)\s*$/.exec(line), k = 0;
      line.replace(/([a-z_][a-z0-9_]*)\s*(\([^)]*\))?/gi, function (m, name, args) {
        if (re.test(name.toLowerCase())) { var t = /times\s*=\s*(\d+)/.exec(args || ""); k += t ? +t[1] : 1; }
        return m;
      });
      n += k * (rep ? +rep[1] : 1);
    });
    return n;
  }
  // Both hands as one point (sets, digs, blocks).
  function addHands(pr) {
    pr.samples.forEach(function (q) { q.Hands = mul(add(q.RightHand, q.LeftHand), 0.5); q.HandsV = mul(add(q.RightHandV, q.LeftHandV), 0.5); });
  }
  // The \`count\` fastest separate moments of a point along dir, in time order.
  function strikePeaks(pr, key, dir, count, from) {
    var first = forwardPeak(pr, key, dir, from == null ? 0.2 : from, 0.95);
    if (count < 2) return [first];
    var sm = pr.samples, c = [];
    for (var i = 1; i < sm.length - 1; i++) {
      var v = dot(sm[i][key + "V"], dir);
      if (sm[i].t > 0.3 && v > 0.8 && v >= dot(sm[i - 1][key + "V"], dir) && v >= dot(sm[i + 1][key + "V"], dir)) c.push({ q: sm[i], v: v });
    }
    c.sort(function (a, b) { return b.v - a.v; });
    var out = [];
    c.forEach(function (x) { if (out.length < count && x.v > c[0].v * 0.35 && out.every(function (o) { return Math.abs(o.t - x.q.t) > 0.6; })) out.push(x.q); });
    return out.length ? out.sort(function (a, b) { return a.t - b.t; }) : [first];
  }
  // A groundstroke meets the ball in front of the body: within the fast part of the swing, the moment the racket is out
  // ahead (up to 60 cm) rather than beside the hip, where it happens to be moving fastest.
  function inFront(pr, key, dir, at) {
    var top = dot(at[key + "V"], dir), best = at, bs = -1e9;
    pr.samples.forEach(function (q) {
      var v = dot(q[key + "V"], dir);
      if (Math.abs(q.t - at.t) > 0.2 || v < top * 0.5) return;
      var sc = v / top + 1.7 * Math.max(-0.5, Math.min(0.6, dot(sub(q[key], q.Pelvis), dir)));
      if (sc > bs) { bs = sc; best = q; }
    });
    return best;
  }
  // A drill of several strokes: each one is looked for inside its own part of the script, so a fast follow-through is
  // never taken for the next ball and a gentle volley is not passed over. Null when there is one stroke, or no timing.
  function strokesByLine(pr, key, dir, script, times, racket) {
    var lines = String(script || "").split("\n").filter(function (l) { return /[a-z]/.test(l) && !/^\s*loop\s*$/.test(l); });
    var all = countMotions(lines.join("\n"), SWINGS);
    if (!times || all < 2 || all > 6) return null;
    // One line can play in phases (the step, then the jump and the hit): the stroke is in the phase that moves the arms so.
    var strokes = times.map(function (x) { return Object.keys(x.parts || {}).map(function (k) { return x.parts[k]; }).filter(function (n, j, l) { return SWINGS.test(n) && l.indexOf(n) === j; }); });
    var per = times.map(function (x, j) {
      return strokes[j].reduce(function (sum, n) { return sum + countMotions(lines[x.line - 1] || "", new RegExp("^" + n + "$")); }, 0);
    });
    if (per.reduce(function (a, b) { return a + b; }, 0) !== all) return null;
    var t0 = 0, out = [];
    for (var i = 0; i < times.length; i++) {
      var each = times[i].seconds / Math.max(1, per[i]);
      for (var k = 0; k < per[i]; k++) {
        var a = t0 + k * each + (t0 + k > 0 ? 0.22 : 0.1), b = t0 + (k + 1) * each - 0.05, high = /overhead_arm_strike|jumping_overhead_serve|arms_up_block/.test(strokes[i].join(" "));
        var win = pr.samples.filter(function (q) { return q.t >= a && q.t <= b; });
        if (win.length < 3) return null;
        if (high) { var top = Math.max.apply(null, win.map(function (q) { return q[key][1]; })); win = win.filter(function (q) { return q[key][1] >= top - 0.4; }); }
        var best = win.reduce(function (x, y) { return dot(y[key + "V"], dir) > dot(x[key + "V"], dir) ? y : x; });
        out.push(racket && !high ? inFront({ samples: win }, key, dir, best) : best);
        (out.strokes = out.strokes || []).push(strokes[i].join(" "));
      }
      t0 += times[i].seconds;
    }
    return out;
  }
  // When and where a catch happens: the hands at full stretch towards the ball (up, down to the ground, or out).
  function catchMoment(pr, script, t0, t1) {
    var names = root.CogniPack.motionNames(script), low = /low_scoop|scoop_ground_ball/.test(names.join(" ")), dive = names.indexOf("side_dive") >= 0, high = /catch_high|over_shoulder|alley|high_mark/.test(names.join(" "));
    var best = null, bs = -1e9;
    pr.samples.forEach(function (q) {
      if (q.t < t0 || q.t > t1) return;
      var sc = low ? -q.Hands[1] : dive ? Math.abs(q.Hands[0] - pr.samples[0].Hands[0]) : high ? q.Hands[1] : dot(sub(q.Hands, q.Pelvis), [0, 0.3, 1]);
      if (sc > bs + 0.01) { bs = sc; best = q; }
    });
    // A diver takes the ball as the arms get there, not after lying stretched out for a while.
    if (best && dive) best = pr.samples.filter(function (q) { return q.t >= t0 && q.t <= best.t && Math.abs(q.Hands[0] - pr.samples[0].Hands[0]) >= bs * 0.85; })[0] || best;
    return best ? { q: best, low: low, dive: dive, high: high } : null;
  }
  function heldAt(q, hand) { return (hand === "both" ? q.HeldBoth || q.Hands : hand === "left" ? q.HeldL || q.LeftHand : q.HeldR || q.RightHand).slice(); }
  // A ball comes to the hands and stays in them: rolled along the ground to a scoop, through the air otherwise.
  function catchSteps(cm, tag, id, hand) {
    var to = heldAt(cm.q, hand), T = Math.max(0.35, Math.min(cm.q.t, 0.9)), rest = (physDefs[id] || { rest: 0.11 }).rest || 0.11, out = [], f;
    var src = cm.low ? [to[0], rest, to[2] + 7] : cm.dive ? [to[0] * 0.2, 0.6, 9] : add(to, [0, cm.high ? 1.2 : 0.1, 8]);
    if (cm.low) {
      f = { path: [], dt: FLY_DT, v: [0, 0, 0] };
      var n = Math.max(2, Math.round(T / FLY_DT)); f.dt = T / n;
      for (var i = 0; i <= n; i++) { var u = i / n, p = add(src, mul(sub(to, src), u)); f.path.push(p[0], rest + (to[1] - rest) * u * u * u, p[2]); }
    } else f = feedPath(src, to, T);
    out.push({ t: cm.q.t - T, op: "spawn", id: id, tag: tag, p: src });
    out.push({ t: cm.q.t - T, op: "fly", prop: tag, path: f.path, dt: f.dt, v: f.v, w: [-12, 0, 0], keep: true });
    out.push({ t: cm.q.t, op: "grab", prop: tag, hand: hand });
    return out;
  }
  // Dribbling with the feet: the ball rolls from touch to touch (each forward push of a foot). end: {t, p} where the
  // ball must be when the dribble is over (a shot's contact).
  function footTouches(pr, tag, r, rest, fwd, tEnd, end, tFrom) {
    var sm = pr.samples, t = [], out = [];
    for (var i = 1; i < sm.length - 1; i++) {
      if (sm[i].t < Math.max(0.25, tFrom || 0) || sm[i].t > tEnd) continue;
      ["RightFoot", "LeftFoot"].forEach(function (k) {
        var v = len(flat(sm[i][k + "V"]));
        if (sm[i][k][1] > 0.25 || v < 0.5 || v < len(flat(sm[i - 1][k + "V"])) || v < len(flat(sm[i + 1][k + "V"]))) return;
        if (dot(sm[i][k + "V"], fwd) < 0.2 || (t.length && sm[i].t - t[t.length - 1].t < 0.28)) return;
        var ball = add([sm[i][k][0], rest, sm[i][k][2]], mul(norm(flat(sm[i][k + "V"])), r * 0.7));
        t.push({ t: sm[i].t, p: ball, by: k, gap: sub(sm[i][k], ball) });
      });
    }
    if (end) t.push(end);
    if (!t.length) return null;
    for (i = 0; i + 1 < t.length; i++) {
      var T = t[i + 1].t - t[i].t, n = Math.max(2, Math.round(T / FLY_DT)), path = [], run_ = sub(t[i + 1].p, t[i].p), over = Math.max(0, 0.22 - len(run_));
      for (var j = 0; j <= n; j++) { var u = j / n, e = 1 - (1 - u) * (1 - u), q = add(t[i].p, mul(run_, e)); path.push(q[0], rest, q[2] + over * 4 * u * (1 - u)); }
      out.push({ t: t[i].t, op: "fly", prop: tag, path: path, dt: T / n, v: [0, 0, 0], w: [16, 0, 0], keep: true, by: t[i].by, gap: t[i].gap });
    }
    return { start: t[0].p, steps: out };
  }
  // Keep-ups: each time the lifted leg reaches its top it meets the ball, low on the instep or high on the thigh, and the
  // ball rises and falls freely in between. end: { t, p } where the ball must come down afterwards.
  function juggleSpan(clip, last) {
    var ls = root.CogniPack && root.CogniPack.lineTimes && root.CogniPack.lineTimes[clip] || [], t0 = 0, from = -1, to = 0;
    ls.forEach(function (l) { var d = +l.seconds || 0; if (Object.keys(l.parts || {}).some(function (k) { return l.parts[k] === "juggle_ball"; })) { if (from < 0) from = t0; to = t0 + d; } t0 += d; });
    return from < 0 ? { from: 0, to: last } : { from: from, to: Math.min(to, last) };
  }
  function juggleSteps(pr, tag, r, rest, span, end) {
    var s = pr.samples, hits = [], steps = [];
    for (var i = 1; i < s.length - 1; i++) {
      var q = s[i];
      if (q.t < span.from + 0.25 || q.t > span.to + 0.02) continue;
      ["RightFoot", "LeftFoot"].forEach(function (k) {
        var o = k === "RightFoot" ? "LeftFoot" : "RightFoot", up = q[k][1] - q[o][1];
        if (up < 0.04 || q[k][1] < s[i - 1][k][1] || q[k][1] <= s[i + 1][k][1] || hits.length && q.t - hits[hits.length - 1].t < 0.25) return;
        var thigh = up > 0.25, knee = add(q[k], [0, 0.41, 0.11]), hip = add(q.Pelvis, [q[k][0] - q.Pelvis[0], 0, 0]);
        var p = thigh ? add(add(mul(knee, 0.65), mul(hip, 0.35)), [0, 0.075 + r, 0]) : add(q[k], [0, 0.05 + r, 0.12]);
        hits.push({ t: q.t, by: k, p: p, gap: sub(q[k], p) });
      });
    }
    if (!hits.length) return null;
    // Dropped onto the first touch from just above it.
    var T0 = Math.min(0.3, hits[0].t), start = add(hits[0].p, [0, 0.5 * physics.g * T0 * T0, 0.04]);
    hits.unshift({ t: hits[0].t - T0, p: start });
    var lastHit = hits[hits.length - 1];
    hits.push(end || { t: lastHit.t + 0.45, p: [lastHit.p[0], rest, lastHit.p[2] + 0.25] });
    for (i = 0; i + 1 < hits.length; i++) {
      var f = feedPath(hits[i].p, hits[i + 1].p, Math.max(0.1, hits[i + 1].t - hits[i].t));
      steps.push({ t: hits[i].t, op: "fly", prop: tag, path: f.path, dt: f.dt, v: f.v, w: [4, 0, 0], keep: true, by: hits[i].by, gap: hits[i].gap });
    }
    return { start: start, steps: steps };
  }
  // Contact the plan expects, per prop and striker: where the striker should be relative to the ball at contact.
  var expected = {};
  function expect(prop, t, by, d, ground) { (expected[prop] = expected[prop] || []).push({ t: t, by: by, d: d, ground: !!ground }); }
  on("audit", function (a) {
    var e = a.error, off = null;
    if (a.kind === "meet") (expected[a.prop] || []).forEach(function (x) { if (x.by === a.by && (!off || Math.abs(x.t - a.t) < Math.abs(off.t - a.t))) off = x; });
    if (a.kind === "meet" && off && a.d) {
      var dx = sub(a.d, off.d);
      // A ball on the ground or a tee: how high the club head passes is its own number.
      a.height = dx[1];
      e = off.ground ? len(flat(dx)) : len(dx);
    }
    a.miss = e;
    // The player measured it somewhere other than planned: said out loud, not hidden by the blend.
    if (e > 0.05) console.warn("[CogniEngine] " + a.kind + " of the " + a.prop + " is " + (e * 100).toFixed(0) + " cm off the plan");
    emit("contact", a);
  });

  // ---------------------------------------------------------------------------------------------- scene rules
  // Rules every scene must keep, whatever was typed. Each one is put right while planning, then checked (sceneIssues).
  //   Water:   a swimmer is in the water: level strokes just under the surface, upright ones with the chin out.
  //   Target:  a ball never leaves for nowhere: a shot has its goal or hoop, a pass has someone to receive it.
  //   Camera:  the athlete and the target are both in the picture.
  //   Body:    a ball never passes through the athlete.
  //   Outcome: a dunk is pushed down through the rim from above by the hand, a layup is let go beside the basket.
  var WATER = 1.4, BLOCK = 1.9, LIFT_DT = 0.04;
  var DIVES = /^start_dive$/, BLOCKS = /^on_the_blocks$/, UNDERWATER = /^(breaststroke_pullout|dolphin_kick|duck_dive|streamline)$/;
  // The script line that throws (the last line with a throw, pass, shot or serve in it): { from, to } seconds, or null.
  // A run-up, a dribble or a catch before it must never be taken for the release, however fast the arms swing there.
  var THROW_NAMES = /throw|toss|pass|shot|shoot|flick|scoober|hammer|pitch|bowl|hook|lay_?up|dunk|put|hurl|lob|inbound|serve|release|fling|launch|sling|chuck|heave|floater|jumper/;
  function throwSpan(clip) {
    var ls = root.CogniPack && root.CogniPack.lineTimes && root.CogniPack.lineTimes[clip] || [], t0 = 0, span = null;
    ls.forEach(function (l) { var d = +l.seconds || 0, names = Object.keys(l.parts || {}).map(function (k) { return l.parts[k]; });
      if (names.some(function (n) { return THROW_NAMES.test(n) && !/dribbl|catch|receive/.test(n); })) span = { from: t0, to: t0 + d }; t0 += d; });
    return ls.length > 1 ? span : null;
  }
  // Which motions the clip is doing at time t ([] when the timing is unknown).
  function partsAt(clip, t) {
    var ls = root.CogniPack && root.CogniPack.lineTimes && root.CogniPack.lineTimes[clip], t0 = 0;
    for (var i = 0; ls && i < ls.length; i++) {
      t0 += +ls[i].seconds || 0;
      if (t < t0 || i === ls.length - 1) return { names: Object.keys(ls[i].parts || {}).map(function (k) { return ls[i].parts[k]; }), from: t0 - (+ls[i].seconds || 0), to: t0 };
    }
    return { names: [], from: 0, to: 1e9 };
  }
  // When the swimmer leaves the starting block ({ go: the start of the dive, wet: in the water from then on }), or null.
  function diveAt(clip) {
    var ls = root.CogniPack && root.CogniPack.lineTimes && root.CogniPack.lineTimes[clip] || [], t0 = 0, blocks = null;
    for (var i = 0; i < ls.length; i++) {
      var names = Object.keys(ls[i].parts || {}).map(function (k) { return ls[i].parts[k]; }), len_ = +ls[i].seconds || 0;
      if (names.some(function (n) { return DIVES.test(n); })) return { go: t0, wet: t0 + 1.1 };
      if (names.some(function (n) { return BLOCKS.test(n); })) blocks = t0 + len_;
      t0 += len_;
    }
    return blocks ? { go: 1e6, wet: blocks + 0.6 } : null;
  }
  // How high to carry the body so the water is where it belongs. Follows the pose slowly (about a stroke), so the rise
  // and fall within a stroke stays.
  function waterLift(pr, clip) {
    function want(q) {
      var up = Math.max(0, Math.min(1, (q.Head[1] - q.Pelvis[1]) / 0.5)), trunk = (q.Chest[1] + q.Pelvis[1]) / 2;
      var deep = partsAt(clip, q.t).names.some(function (n) { return UNDERWATER.test(n); }) ? 0.3 : 0;
      return up * (WATER + 0.12 - q.Head[1]) + (1 - up) * (WATER - 0.07 - deep - trunk);
    }
    var w = pr.samples.map(want), out = [], dive = diveAt(clip), off = 0, inn = 0;
    if (dive) { off = dive.go > 1e5 ? dive.wet - 0.6 : dive.go + 0.42; inn = off + 0.58; }
    for (var t = 0; t <= pr.last + LIFT_DT; t += LIFT_DT) {
      var sum = 0, n = 0;
      for (var i = 0; i < w.length; i++) if (Math.abs(pr.samples[i].t - t) <= 0.6) { sum += w[i]; n++; }
      var y = n ? sum / n : w[w.length - 1];
      if (dive && t < inn) {
        // Off the starting block: on it until the feet leave, then falling to the water.
        var u = Math.max(0, Math.min(1, (t - off) / (inn - off)));
        y = BLOCK + (y - BLOCK) * u * u;
      }
      out.push(+y.toFixed(3));
    }
    return out;
  }
  // A racing dive carries the swimmer out over the end wall: how far forward the body has gone, every LIFT_DT seconds.
  // Far enough that nothing is below the coping until it is past the wall, then a short glide.
  var POOL_END = 0.36, POOL_W = 5, POOL_L = 14;
  function diveSlide(pr, go) {
    var off = go + 0.42, inn = go + 1.0, share = function (t) { return Math.max(0, Math.min(1, (t - off) / (inn - off))); }, d = 0, out = [];
    pr.samples.forEach(function (q) {
      var u = share(q.t);
      if (u > 0.3) ["LeftFoot", "RightFoot", "Pelvis"].forEach(function (k) { if (q[k][1] < WATER + 0.25) d = Math.max(d, (POOL_END + 0.35 - q[k][2]) / u); });
    });
    d = Math.min(d, 4);
    for (var t = 0; t <= pr.last + LIFT_DT; t += LIFT_DT) { var g = Math.max(0, Math.min(1, (t - inn) / 0.8)); out.push(+(d * share(t) + 0.6 * g * (2 - g)).toFixed(3)); }
    return out;
  }
  // A dive from the board: feet on it until they leave, then the whole body falls the way a body does and goes in head
  // first, clear of the board. -> { lift, slide, go, wet, height, dir } or null
  function clampN(x, a, b) { return Math.max(a, Math.min(b, x)); }
  // Where the last flight of the clip comes down (z of the feet), or null when nothing leaves the ground.
  function lastLanding(pr) {
    var s = pr.samples, y = function (q) { return Math.min(q.LeftFoot[1], q.RightFoot[1]); }, floor = Math.min.apply(null, s.map(y)), top = -1;
    for (var i = 0; i < s.length; i++) if (y(s[i]) > floor + 0.16) top = i;
    if (top < 0 || top >= s.length - 1) return null;
    for (i = top; i < s.length && y(s[i]) > floor + 0.06; i++);
    return s[Math.min(i, s.length - 1)];
  }
  function planDive(pr, clip, script) {
    var ls = root.CogniPack.lineTimes && root.CogniPack.lineTimes[clip] || [], t0 = 0, s = pr.samples, found = false;
    for (var i = 0; i < ls.length && !found; i++) { if (Object.keys(ls[i].parts || {}).some(function (k) { return root.CogniPack.dives(ls[i].parts[k]); })) found = true; else t0 += +ls[i].seconds || 0; }
    var up = function (q) { return q.Head[1] - q.Pelvis[1]; }, feet = function (q) { return Math.min(q.LeftFoot[1], q.RightFoot[1]); }, q0 = sampleNear(pr, t0), floor = Math.min(feet(q0), q0.Head[1], q0.LeftHand[1]), arm = up(q0) < 0;
    var goQ = s.filter(function (q) { return q.t > t0 + 0.1 && (arm ? up(q) > -0.62 : feet(q) > floor + 0.1 || up(q) < 0.5); })[0];
    if (!goQ) return null;
    var inQ = null;
    for (i = s.length - 1; i >= 0 && s[i].t > goQ.t + 0.3 && up(s[i]) < -0.68; i--) inQ = s[i];
    if (!inQ) inQ = s[s.length - 1];
    // The board is as high as the time in the air says (a 1 m to a 5 m one).
    var Ta = Math.max(0.4, inQ.t - goQ.t), H = clampN(WATER + 1.15 - (goQ.Pelvis[1] - floor) + 0.5 * physics.g * Ta * Ta - 4.4 * Ta, WATER + 0.9, WATER + 4.2), go = goQ.t, wet = inQ.t, T = Math.max(0.4, wet - go), dir = /back_dive|inward/.test(script) ? -1 : 1, lift = [], slide = [];
    var y0 = goQ.Pelvis[1] - floor + H, yIn = WATER + 1.15, v0 = (yIn - y0 + 0.5 * physics.g * T * T) / T, vIn = v0 - physics.g * T, z0 = goQ.Pelvis[2], far = 1.5;
    for (var t = 0; t <= pr.last + LIFT_DT; t += LIFT_DT) {
      var q = sampleNear(pr, t), w = t - go, deep = t - wet;
      if (w <= 0) { lift.push(+(H - floor).toFixed(3)); slide.push(0); continue; }
      // Under water it slows down within a couple of metres.
      var y = deep <= 0 ? y0 + v0 * w - 0.5 * physics.g * w * w : yIn + vIn / 3.2 * (1 - Math.exp(-3.2 * deep));
      var z = z0 + dir * far * Math.min(1, w / T) + (deep > 0 ? dir * 0.5 * (1 - Math.exp(-2 * deep)) : 0), ease = Math.min(1, w / 0.12);
      lift.push(+((y - q.Pelvis[1]) * ease + (H - floor) * (1 - ease)).toFixed(3)); slide.push(+((z - q.Pelvis[2]) * ease).toFixed(3));
    }
    return { lift: lift, slide: slide, go: go, wet: wet + 0.45, height: H, dir: dir, z: (q0.LeftFoot[2] + q0.RightFoot[2]) / 2 };
  }
  // A swimmer goes through the water at the stroke's own pace (m/s), head first; the place resets each loop.
  var SWIM_PACE = [[/front_crawl_sprint/, 1.9], [/front_crawl|freestyle|butterfly/, 1.5], [/back_crawl|backstroke/, 1.35], [/breaststroke/, 1.1], [/sidestroke|elementary_backstroke|survival/, 0.8],
    [/dolphin_kick|streamline|underwater_pull/, 1.1], [/flutter_kick|kickboard_kick|scuba_fin|fin_kick/, 0.7], [/tread_water|eggbeater|scull|artistic|water_polo|float|treading/, 0]];
  function swimPace(names) { for (var i = 0; i < names.length; i++) for (var j = 0; j < SWIM_PACE.length; j++) if (SWIM_PACE[j][0].test(names[i])) return SWIM_PACE[j][1]; return 0; }
  function swimSlide(pr, clip) {
    var out = [], d = 0, any = false;
    for (var t = 0; t <= pr.last + LIFT_DT; t += LIFT_DT) { var v = swimPace(partsAt(clip, t).names); if (v) any = true; out.push(+d.toFixed(3)); d += v * LIFT_DT; }
    return any ? out : null;
  }
  function slideBy(pr, slide) { pr.samples.forEach(function (q) { var z = liftAt(slide, q.t); POINTS.forEach(function (k) { if (q[k]) q[k][2] += z; }); }); }
  function liftAt(lift, t) { var u = Math.max(0, Math.min(lift.length - 1.001, t / LIFT_DT)), k = Math.floor(u); return lift[k] + (lift[k + 1] - lift[k]) * (u - k); }
  var POINTS = ["LeftHand", "RightHand", "LeftFoot", "RightFoot", "Head", "Pelvis", "Chest", "HeldR", "HeldL", "HeldBoth", "Sweet"];
  function raise(pr, lift) { pr.samples.forEach(function (q) { var y = liftAt(lift, q.t); POINTS.forEach(function (k) { if (q[k]) q[k][1] += y; }); }); }

  // A dunk: the ball is over the rim at the top of the jump and is let go as the hand brings it down through it. The
  // hoop stands where that happens, and the jump is made as high as a 3.05 m rim needs.
  var RIM = 3.05;
  function planDunk(pr, key, r) {
    var s = pr.samples, top = null, floor = Math.min(s[0].LeftFoot[1], s[0].RightFoot[1]);
    s.forEach(function (q) { if (q[key] && (!top || q[key][1] > top[key][1])) top = q; });
    var air = function (q) { return Math.min(q.LeftFoot[1], q.RightFoot[1]) > floor + 0.03; };
    if (!top || !air(top)) return null;
    var i = s.indexOf(top), a = i, b = i;
    while (a > 0 && air(s[a - 1])) a--;
    while (b < s.length - 1 && air(s[b + 1])) b++;
    // Let go when the hand has come down a ball's width past the top: there the ball's centre is level with the rim.
    var let_ = s.filter(function (q) { return q.t > top.t && q.t <= s[b].t && q[key][1] <= top[key][1] - (2 * r + 0.06); })[0];
    if (!let_) return null;
    var T = s[b].t - s[a].t, bump = function (t) { var u = (t - s[a].t) / T; return u <= 0 || u >= 1 ? 0 : 4 * u * (1 - u); };
    var need = RIM + 0.02 - let_[key][1], rise = need / Math.max(0.2, bump(let_.t)), lift = [];
    for (var t = 0; t <= pr.last + LIFT_DT; t += LIFT_DT) lift.push(+(rise * bump(t)).toFixed(4));
    return { t: let_.t, lift: lift, rise: rise, top: top.t };
  }

  // Someone for the ball to go to, where its flight comes down to the hands (or its roll ends).
  var RECEIVED = /^(shuttlecock|tennis_ball|goalball|soccer_ball|basketball|american_football|australian_football|gaelic_football|beach_soccer_ball|beach_volleyball|korfball|tchoukball|floorball|bandy_ball|ringette_ring|shinty_ball|roller_hockey_ball|wiffle_ball|stool_ball|fistball|rugby_ball|baseball|softball|cricket_ball|volleyball|hockey_puck|field_hockey_ball|lacrosse_ball|frisbee|handball|netball|dodgeball|futsal_ball|medicine_ball|kickball|sepak_takraw_ball|water_polo_ball)$/;
  // Sent down an open field or lane on purpose: golf, the throwing events, a batted ball (ctx.open).
  var OPEN_FIELD = /^(golf_ball|javelin|discus|shot_put|hammer|sliotar|croquet_ball|bocce_ball|bowling_ball|billiard_ball|curling_stone|horseshoe|cornhole_bag|boomerang|dart|arrow|keg|atlas_stone|sandbag|slam_ball|pull_buoy|polo_ball|boule|jack_ball|lawn_bowl|five_pin_ball|hammer_weight|quoit|molkky_pin|golf_disc|axe_hatchet|throwing_knife|pelota|roundnet_ball)$/;
  function receive(steps, ctx, equip) {
    if (ctx.self) return;
    var placed = [];
    equip.forEach(function (e) {
      if (!RECEIVED.test(e.prop) || /_bat$|hurley/.test(e.by || "")) return;
      steps.filter(function (f) { return f.op === "fly" && !f.keep && ctx.ids[f.prop] === e.prop && !f.landed; }).forEach(function (f) {
        var n = f.path.length / 3, a = pathPoint(f.path, 0), best = -1, rolls = true, r = (physDefs[e.prop] || { radius: 0.11 }).radius || 0.11;
        for (var i = 0; i < n && rolls; i++) if (f.path[i * 3 + 1] > a[1] + 0.3 || f.path[i * 3 + 1] > 0.5) rolls = false;
        for (i = 1; i < n; i++) {
          var p = pathPoint(f.path, i), d = len(flat(sub(p, a)));
          if (d < 2.5) continue;
          if (rolls ? d >= (ctx.passDist > 2 ? ctx.passDist : 11) - 0.3 || i === n - 1 : p[1] < pathPoint(f.path, i - 1)[1] && p[1] <= 1.4) { best = i; break; }
        }
        if (best < 0) return;
        var at = pathPoint(f.path, best), dir = norm(flat(sub(at, pathPoint(f.path, Math.max(0, best - 3)))));
        if (len(flat(sub(at, a))) > 85) return;   // past the longest real throws (a 70 m huck, a 60 m hail mary)
        // The ball is taken there and drops at the receiver's feet.
        f.path = f.path.slice(0, (best + 1) * 3); f.v = mul(dir, -0.4); f.w = [0, 0, 0]; f.landed = "partner";
        var stand = add(at, mul(dir, 0.34 + r)); stand[1] = 0;
        var near = placed.filter(function (q) { return len(sub(q, stand)) < 1.2; })[0];
        if (near) return;
        placed.push(stand);
        steps.push({ t: 0, op: "station", id: "partner", tag: "partner" + (placed.length > 1 ? placed.length : ""), p: stand, yaw: Math.atan2(-dir[0], -dir[2]) / DEG });
        (ctx.crew = ctx.crew || []).push({ p: stand, yaw: Math.atan2(-dir[0], -dir[2]) / DEG, arrive: f.t + best * f.dt, high: at[1] > 1.5, tag: "partner" + (placed.length > 1 ? placed.length : "") });
        ctx.targets.push({ p: stand, half: 1.4, h: 2.1, person: true });   // a person, arms and all, kept clear of the picture's edge
      });
    });
  }

  // Where the pelvis path changes direction (a cut, a weave, a shuttle's turn): a cone for each, at most eight.
  function turnPoints(pr) {
    var s = pr.samples, out = [], step = Math.max(1, Math.round(0.2 / Math.max(1e-3, (s[1] ? s[1].t - s[0].t : 0.05))));
    for (var i = step; i + step < s.length; i += step) {
      var a = s[i - step].Pelvis, b = s[i].Pelvis, c = s[i + step].Pelvis, d1 = flat(sub(b, a)), d2 = flat(sub(c, b));
      var v1 = len(d1) / (s[i].t - s[i - step].t), v2 = len(d2) / (s[i + step].t - s[i].t);
      if (v1 < 0.8 && v2 < 0.8) continue;
      if (len(d1) < 1e-3 || len(d2) < 1e-3) continue;
      var cosA = dot(norm(d1), norm(d2)), ang = Math.acos(Math.max(-1, Math.min(1, cosA))) / DEG;
      if (ang < 45) continue;
      var inside = ang > 140 ? norm(d1) : norm(sub(norm(d2), norm(d1))), p = add([b[0], 0, b[2]], mul(inside, 0.6)); p[1] = 0;
      if (!out.some(function (q) { return len(sub(q, p)) < 1.0; })) out.push(p);
      if (out.length >= 8) break;
    }
    return out;
  }
  // Where the cones stand: one at every cut the script makes (on the inside of the cut, as the athlete plants), so a
  // weave through 5 cones has 5 cones however much each cut turns; then one at every other sharp turn (a shuttle's
  // turn-back) that is not already marked.
  var TURN_BACKS = /^(shuttle_touch|pivot_turn|turn|drag_back_turn)$/;
  var CUTS = /cutting_step|_cut$|^cut_|crossover_step|plant_and_cut|speed_cut|sidestep_cut/;
  function conePoints(pr, clip) {
    var ls = root.CogniPack && root.CogniPack.lineTimes && root.CogniPack.lineTimes[clip] || [], t0 = 0, out = [], cutLines = [], backs = [];
    ls.forEach(function (l) { var d = +l.seconds || 0, names = Object.keys(l.parts || {}).map(function (k) { return l.parts[k]; });
      if (names.some(function (n) { return CUTS.test(n); })) cutLines.push([t0, t0 + d]);
      if (names.some(function (n) { return TURN_BACKS.test(n); })) backs.push([t0, t0 + d]); t0 += d; });
    // A turn-back (a touch, a pivot): the cone is where they turn, just past the body the way they were running.
    backs.forEach(function (w) {
      var m = sampleNear(pr, (w[0] + w[1]) / 2).Pelvis, a = sampleNear(pr, Math.max(0, w[0] - 0.3)).Pelvis, d = flat(sub(m, a));
      var p = len(d) > 0.05 ? add([m[0], 0, m[2]], mul(norm(d), 0.5)) : [m[0], 0, m[2]]; p[1] = 0;
      if (!out.some(function (q) { return len(sub(q, p)) < 1.0; })) out.push(p);
    });
    var turnsBack = out.slice(); out = [];
    cutLines.forEach(function (w) {
      var tp = w[0] + 0.45 * (w[1] - w[0]), a = sampleNear(pr, tp - 0.3).Pelvis, b = sampleNear(pr, tp).Pelvis, c = sampleNear(pr, Math.min(w[1] + 0.15, tp + 0.4)).Pelvis;
      var d1 = flat(sub(b, a)), d2 = flat(sub(c, b));
      if (len(d1) < 1e-3 || len(d2) < 1e-3) return;
      var inside = norm(sub(norm(d2), norm(d1)));
      if (len(sub(norm(d2), norm(d1))) < 0.05) inside = norm(cross([0, 1, 0], norm(d1)));
      var p = add([b[0], 0, b[2]], mul(inside, 0.5)); p[1] = 0;
      if (!out.some(function (q) { return len(sub(q, p)) < 0.6; })) out.push(p);
    });
    if (out.length < 2) out = [];
    out = turnsBack.concat(out);
    turnPoints(pr).forEach(function (p) { if (out.length < 10 && !out.some(function (q) { return len(sub(q, p)) < 2.5; })) out.push(p); });
    return out;
  }
  var crewSeq = 0;
  // A keeper set in the goal mouth who dives as the shot arrives (to the side it goes, a little late: the shot beats
  // them); a defender a couple of metres in front, in a defensive stance, shuffling with the athlete. Opponents wear
  // white over black so they read apart from the athlete (blue) and teammates (red).
  var KEEPER_WORDS = /\b(keeper|goalie|goalkeeper|goaltender|netminder)\b/, DEFENDER_WORDS = /\b(defender|defenders|defense|defence|opponent|marker|1 ?v ?1|one[- ]on[- ]one|guarded|man[- ]to[- ]man|closely marked|beat (?:a|the|your) (?:man|player|defender))\b/;
  function opponents(ctx, low, goal, pr, steps, kit) {
    var sport = kit && kit.sport || "";
    if (goal && KEEPER_WORDS.test(low) && !/\b(i am|as) (the |a )?(keeper|goalie|goalkeeper)/.test(low) && !/^(goalkeeper|keeper)/.test(low)) {
      var shot = steps.filter(function (x) { return x.op === "fly" && x.path && x.path.length >= 6; }).pop();
      var gf = goal.forward, at = add(goal.center, mul(gf, 0.6)); at[1] = 0;
      var arrive = shot ? shot.t + (shot.path.length / 3) * (shot.dt || 1 / 60) : 1.2, side = "left";
      if (shot) { var end = shot.path.slice(-3), acr = cross(gf, [0, 1, 0]); side = dot(sub(end, goal.center), acr) > 0 ? "left" : "right"; }   // cross(forward, up) is the keeper's left
      var ice = /hockey|lacrosse|bandy/.test(sport), set = ice ? "goalie_stance" : "goalkeeper_set";
      var hold = Math.max(0.1, arrive - 0.45);
      (ctx.crew = ctx.crew || []).push({ p: at, yaw: Math.atan2(-gf[0], -gf[2]) / DEG + 180, arrive: arrive, tag: "keeper", top: "#E8E23A", bottom: "#1C1F24",
        script: set + "(hold=" + hold.toFixed(2) + ")\n" + (ice ? "butterfly_block(hold=0.8)" : "side_dive(side=" + side + ")") });
    }
    if (DEFENDER_WORDS.test(low) && !steps.some(function (x) { return x.op === "station" && /tackling_dummy|partner/.test(x.id); })) {
      var sm = pr.samples, mid = sm[Math.floor(sm.length * 0.35)] || sm[0], a = sm[0].Pelvis, b = mid.Pelvis, dir = flat(sub(b, a));
      dir = len(dir) > 0.5 ? norm(dir) : [0, 0, 1];
      var stand = add([b[0], 0, b[2]], mul(dir, 2.2));
      var bb = /basketball|netball|handball/.test(sport), scr = bb ? "wide_defensive_stance(hold=0.6)\nshuffle(times=2)" : "stance(width=wide, depth=0.5) + ready_arms(hold=0.6)\nshuffle(times=2)";
      (ctx.crew = ctx.crew || []).push({ p: stand, yaw: Math.atan2(-dir[0], -dir[2]) / DEG, arrive: 1, tag: "defender", top: "#F2F2F2", bottom: "#111317", script: scr });
    }
  }
  function crewFigures(crew) {
    var C = root.CogniCoachMotion, P = root.CogniPack;
    if (!C || !C.compilePlan || !P || !P.pack || !unity) return [];
    var out = [];
    crew.forEach(function (c) {
      try {
        var catchAt = 0.35, hold = Math.max(0.05, c.arrive - catchAt);
        var sc = c.script || "stance(depth=0.3) + ready_arms(hold=" + hold.toFixed(2) + ")\n" + (c.high ? "two_hand_catch_high" : "catch");
        var p = C.compilePlan({ script: sc, title: "partner" }, "right"), name = "crew_" + (++crewSeq);
        var clip = P.pack(Object.assign({}, p, { playback_fps: p.playback_fps || 30 }), name); clip.loop = false;
        send("LoadLibrary", JSON.stringify({ clips: [clip] }));
        out.push({ clip: name, p: [c.p[0], c.p[2]], yaw: c.yaw, top: c.top || "#C0262D", bottom: c.bottom || "#2B2F36" });
      } catch (e) { }
    });
    return out;
  }
  // ---- Two people. The other one's motion answers the athlete's line by line (partner.js), they stand exactly as far
  // apart as the two motions reach, and they carry and wear what the sport gives them too.
  function at3(samples, t, key) {
    var lo = 0, hi = samples.length - 1; while (hi - lo > 1) { var m = (lo + hi) >> 1; if (samples[m].t <= t) lo = m; else hi = m; }
    var a = samples[lo], b = samples[hi], u = Math.max(0, Math.min(1, (t - a.t) / Math.max(1e-4, b.t - a.t))); if (!a[key] || !b[key]) return null;
    return add(a[key], mul(sub(b[key], a[key]), u));
  }
  function secondPerson(o) {
    var M = root.CogniPartner, C = root.CogniCoachMotion, P = root.CogniPack; if (!M || !C || !C.compilePlan || !P || !P.pack || !unity) return Promise.resolve(null);
    var many = M.wanted(o.asked) || (o.partnerScript ? 2 : 0); if (!many) return Promise.resolve(null);
    var plan = o.plan, ctx = o.ctx, pr = o.pr, names = P.motionNames(o.script || ""), sport = o.sport || "", lines = P.lineTimes && P.lineTimes[o.clip] || [];
    if (plan.figures && plan.figures.length) return Promise.resolve(null);            // the receivers, the keeper or the defender are there already
    if (o.wears.indexOf("grapple_partner") >= 0) return Promise.resolve(null);         // the one who is thrown
    // Each has their own boat, bike or horse, with room for it.
    var ride = o.wears.some(function (w) { return root.CogniGear.rides.indexOf(w) >= 0 && !/board$|skis$|skates$/.test(w); });
    var duel = M.duelFor(sport, names), stroke = !duel && M.strokeFor(sport), last = pr.last, side = o.left ? "left" : "right";
    var feeds = stroke ? plan.steps.filter(function (x) { return x.op === "fly" && (x.meet || x.keep) && x.path && x.path[2] > 1.5; }) : [];
    // "Set with a partner": no feed, so the ball goes to the other one, who plays it back.
    if (stroke && !feeds.length) {
      var away = plan.steps.filter(function (x) { return x.op === "fly" && !x.meet && x.path && x.path.length > 30; })[0], got = -1;
      if (away) for (var q = 3; q < away.path.length; q += 3) if (away.path[q + 1] < away.path[q - 2] && away.path[q + 1] < 2.15 && away.path[q + 2] - away.path[2] > 2.2) { got = q; break; }
      if (got > 0 && /volleyball|fistball|throwball/.test(sport)) {
        var from0 = [away.path[0], away.path[1], away.path[2]], there = away.path.slice(got, got + 3), tb = piecewisePath([there, from0], [1.15]);
        away.path = away.path.slice(0, got + 3); away.landed = "partner";
        feeds = [{ t: away.t + got / 3 * away.dt, path: there, prop: away.prop, back: true }];
        plan.steps.push({ t: feeds[0].t, op: "fly", prop: away.prop, path: tb.path, dt: tb.dt, v: tb.v, w: [0, 0, 0], keep: true });
        plan.steps = plan.steps.map(function (s, i) { return [s, i]; }).sort(function (a, b) { return a[0].t - b[0].t || a[1] - b[1]; }).map(function (x) { return x[0]; });
      } else stroke = null;
    }
    var two = !!o.swing, mode = ride ? "beside" : duel ? "duel" : stroke ? "rally" : M.FACING.test(o.asked) ? "facing" : "beside";
    var script = duel || stroke || mode === "facing" || o.partnerScript ? null : "same", sayd = String(o.partnerScript || "").trim();
    if (stroke) { script = feeds.map(function () { return stroke; }).join("\n") + "\nstance(depth=0.25) + ready_arms(hold=1)"; }
    else if (sayd && duel && mode === "duel") script = M.agreed(sayd, o.script, duel.rules, lines);
    else if (sayd && mode !== "beside") script = sayd;
    else if (duel) script = M.answer(duel.rules, lines, o.script).join("\n");
    else if (sayd) script = sayd;
    else if (mode === "facing") script = "mirror";
    function place(name, smp) {
      var T = Math.max(last, 0.1), figs = [], n = 60;
      var fig = { clip: name, p: [0, 0], yaw: 0, top: o.dress && o.dress.top || "#C0262D", bottom: o.dress && o.dress.bottom || "#2B2F36", feet: o.dress && o.dress.feet || "", toes: o.dress && o.dress.toes || 0 };
      if (o.impl && (mode !== "rally" || true)) { fig.prop = o.impl; fig.hand = two ? (o.left ? "both_left" : "both") : o.left ? "left" : "right"; }
      if (/judo|bjj|jiu/.test(sport)) fig.top = fig.bottom = "#2B55A8"; else if (/boxing|mma|muay|savate/.test(sport)) fig.bottom = "#1F4FA0"; else if (/fencing|kendo|epee|sabre|foil/.test(sport)) { fig.top = fig.bottom = "#F2F4F6"; plan.top = plan.top || "#F2F4F6"; plan.bottom = plan.bottom || "#F2F4F6"; }
      // Worn things only: the ring, the mat and the piste are already there.
      if (o.wears.length) {
        var w = root.CogniGear.fit(o.wears.filter(function (id) { return !root.CogniGear.SCENE[id]; }), smp, { lines: P.lineTimes[name] || null, words: o.words, script: script === "same" || script === "mirror" ? String(o.script) : script, left: o.left, floor: 0, board: null });
        fig.gear = w.gear.filter(function (g) { return ride && root.CogniGear.rides.indexOf(g.id) >= 0 || !g.parts.some(function (d) { return d.on === "world"; }); });
        if (w.lift) { fig.lift = w.lift; fig.liftDt = LIFT_DT; if (w.slide) fig.slide = w.slide; if (w.sway) fig.sway = w.sway; }
      }
      if (mode === "beside") {
        // Side by side, clear of each other's arms.
        var wide = 0, wl = 0; pr.samples.forEach(function (q) { ["RightHand", "LeftHand", "RightFoot", "LeftFoot", "Sweet"].forEach(function (k) { if (q[k]) { wide = Math.max(wide, q[k][0] - q.Pelvis[0]); wl = Math.max(wl, q.Pelvis[0] - q[k][0]); } }); });
        var dx = Math.max(1.2, Math.min(3.2, wide + wl + 0.35)) + (ride ? /scull|boat|kayak|canoe|shell|raft|oar/.test(o.wears.join()) ? 4.6 : 1.4 : 0);
        for (var i = 1; i < Math.min(many, 4); i++) figs.push(Object.assign({}, fig, { p: [(i % 2 ? 1 : -1) * dx * Math.ceil(i / 2), 0], top: ["#C0262D", "#E0A020", "#2E8B57"][i - 1] }));
        plan.partner = { mode: mode, apart: dx };
        ctx.checks.push({ ok: dx >= wide + wl, what: "the two athletes' arms cross" });
        plan.shot = [0, Math.max(4.4, 3.4 + dx * (figs.length > 1 ? 1.6 : 0.9)), 0, figs.length === 2 ? 0 : dx / 2, 0];
        if (!plan.askedView) plan.shot[0] = 150;
        return figs;
      }
      if (mode === "rally") {
        // Where the racket meets the ball is where the feed starts.
        var sw = [], f0 = feeds[0];
        feeds.forEach(function (f) { var q = at3(smp, f.t, o.impl ? "Sweet" : "RightHand"); if (q) sw.push([f, q]); });
        if (!sw.length) return [];
        fig.p = [f0.path[0] + sw[0][1][0], f0.path[2] + sw[0][1][2]]; fig.yaw = 180; figs.push(fig);
        sw.forEach(function (x) {
          // The ball leaves the other racket: the first part of its way is eased from there onto the planned path.
          if (x[0].back) return;
          var f = x[0], from = [fig.p[0] - x[1][0], x[1][1], fig.p[1] - x[1][2]], m = f.path.length / 3, d = sub(from, [f.path[0], f.path[1], f.path[2]]);
          for (var i = 0; i < m; i++) { var u = Math.min(1, i / (m * 0.55)), e = 1 - u * u * (3 - 2 * u); f.path[i * 3] += d[0] * e; f.path[i * 3 + 1] = Math.max(f.path[i * 3 + 1] + d[1] * e, 0.02); f.path[i * 3 + 2] += d[2] * e; }
          plan.steps.forEach(function (s) { if (s.op === "spawn" && s.tag === f.prop && s.p) s.p = from; });
          // The ball before this one is the same ball: the athlete's last stroke carries it to the other's racket.
          var k = feeds.indexOf(f); if (!k) return;
          var out = plan.steps.filter(function (s) { return s.op === "fly" && s.prop === feeds[k - 1].prop && s.t > feeds[k - 1].t && s.t < f.t; }).pop();
          if (!out) return;
          var T = f.t - out.t, a = [out.path[0], out.path[1], out.path[2]]; if (T < 0.35) return;
          var base = ctx.surface ? ctx.surface.y : 0, two1 = /^(tennis|table_tennis|pickleball|padel|platform|paddle|real_tennis)/.test(sport), bz = from[2] * 0.72 + a[2] * 0.28, bp = [a[0] * 0.3 + from[0] * 0.7, base + 0.035, /table/.test(sport) ? Math.min(from[2] - 0.35, bz) : bz];
          var fp = two1 && T > 0.5 ? piecewisePath([a, bp, from], [T * 0.62, T * 0.38]) : piecewisePath([a, from], [T]);
          out.path = fp.path; out.dt = fp.dt; out.v = fp.v; out.keep = true; out.landed = "rally";
          plan.steps.push({ t: f.t, op: "remove", prop: out.prop });
        });
        plan.steps = plan.steps.map(function (s, i) { return [s, i]; }).sort(function (a, b) { return a[0].t - b[0].t || (a[0].op === "remove" ? -1 : 0) - (b[0].op === "remove" ? -1 : 0) || a[1] - b[1]; }).map(function (x) { return x[0]; });
        plan.partner = { mode: mode, apart: fig.p[1] };
        // A table or a small court fits both players; on a big one the view stays behind the athlete.
        if (!plan.askedView && fig.p[1] < 9) { plan.look = null; plan.shot = [118, Math.max(4.6, fig.p[1] * 0.95 + 1.4), 0, 0, fig.p[1] / 2]; plan.lookLeft = o.left; }
        // On a big court, over the athlete's shoulder, with the other player across the net.
        else if (!plan.askedView) { plan.look = null; plan.shot = [14, 5.6, 0.1, 0, 0.8]; plan.lookLeft = o.left; }
        else ctx.targets.push({ p: [fig.p[0], 0, fig.p[1]], half: 0.6, h: 1.9 });
        return figs;
      }
      // Face to face: as close as the two motions reach, measured at every moment.
      var D = 0.6, gap = duel ? duel.gap : 0.06, close = 1e9, when = 0;
      function front(q) { return Math.max(q.Pelvis[2] + 0.12, q.Chest[2] + 0.13, q.Head[2] + 0.11); }
      function tip(q) { var r = Math.max(q.RightHand[2], q.LeftHand[2]) + 0.06; ["RightFoot", "LeftFoot"].forEach(function (k) { r = Math.max(r, q[k][2] + 0.14); }); return q.Sweet ? Math.max(r, q.Sweet[2] + (o.pointed ? 0.02 : 0.1)) : r; }
      function both(i) { var t = T * i / n, a = {}, b = {}; ["Pelvis", "Chest", "Head", "RightHand", "LeftHand", "RightFoot", "LeftFoot", "Sweet"].forEach(function (k) { var x = at3(pr.samples, t, k), y = at3(smp, t, k); if (x) a[k] = x; if (y) b[k] = y; }); return [a, b, t]; }
      var rows = []; for (var j = 0; j <= n; j++) rows.push(both(j));
      rows.forEach(function (r) { var need = Math.max(tip(r[0]) + front(r[1]), front(r[0]) + tip(r[1])) + gap, body = front(r[0]) + front(r[1]) + (duel && duel.name === "grapple" ? 0.05 : 0.2); if (Math.max(need, body) > D) { D = Math.max(need, body); when = r[2]; } });
      rows.forEach(function (r) { close = Math.min(close, D - front(r[0]) - front(r[1])); });
      fig.p = [0, D]; fig.yaw = 180; figs.push(fig);
      plan.partner = { mode: mode, apart: D, at: when };
      ctx.checks.push({ ok: close > 0, what: "the two athletes pass through each other" });
      ctx.checks.push({ ok: D < 7, what: "the two athletes stand " + D.toFixed(1) + " m apart" });
      // Seen from the side, both in the picture from first to last.
      var zs = rows.map(function (r) { return r[0].Pelvis[2]; }).concat(rows.map(function (r) { return D - r[1].Pelvis[2]; })), z0 = Math.min.apply(null, zs), z1 = Math.max.apply(null, zs);
      if (!plan.askedView) { plan.look = null; plan.shot = [100, Math.max(3.8, (z1 - z0 + 2.2) / 1.15), 0, 0, D / 2]; plan.lookLeft = o.left; }
      return figs;
    }
    if (script === "same") return Promise.resolve(place(o.clip, pr.samples));
    var p, own = side;
    try { p = C.compilePlan({ script: script === "mirror" ? String(o.script) : script, title: "partner" }, script === "mirror" ? (o.left ? "right" : "left") : own); }
    catch (e) { ctx.checks.push({ ok: false, what: "the partner's motion did not compile" }); return Promise.resolve(null); }
    var fps = p.playback_fps || 30, name = "crew_" + (++crewSeq), theirs = p.plan && p.plan.lines || [], tEnd = last;
    function load(frames) {
      var clip = P.pack(Object.assign({}, p, { frames: frames, playback_fps: fps }), name); clip.loop = false; clip.swing = o.swing && script !== "mirror" ? P.swingOf(script, o.equip || []) : ""; clip.mirror = o.left;
      send("LoadLibrary", JSON.stringify({ clips: [clip] }));
      return probe(name, 0, [0, 0, 0], 72, { travel: true, prop: o.impl || "", left: o.left, twoHand: !!clip.swing });
    }
    if (mode !== "rally") {
      var clock = theirs.length === lines.length && lines.length ? M.lineClock(lines, theirs, duel ? 0.12 : 0) : [[0, 0], [tEnd, (p.frames.length - 1) / fps]];
      return load(M.warp(p.frames, fps, clock, tEnd)).then(function (q) { return place(name, q.samples); });
    }
    // A rally: their strokes are timed so that the racket meets each ball as its flight begins.
    return load(p.frames).then(function (q) {
      var a = 0, pairs = [];
      feeds.forEach(function (f, i) {
        var d = +(theirs[i] || {}).seconds || 1, best = null, bs = -1e9, key = q.samples[0].Sweet ? "Sweet" : "RightHand";
        q.samples.forEach(function (s) { if (s.t < a + 0.1 || s.t > a + d || !s[key + "V"]) return; var v = s[key + "V"][2] - Math.abs(s[key + "V"][0]) * 0.2; if (v > bs) { bs = v; best = s.t; } });
        if (best != null) pairs.push([f.t, best]); a += d;
      });
      if (!pairs.length) return [];
      name = "crew_" + (++crewSeq);
      return load(M.warp(p.frames, fps, pairs, tEnd)).then(function (q2) { return place(name, q2.samples); });
    });
  }

  // A flight cut where it comes closest to a mark (a board, a stake, a frame), if it comes within d of it.
  function pathUntil(path, at, d) {
    var best = 1e9, k = 0, n = path.length / 3;
    for (var i = 0; i < n; i++) { var g = len(sub(pathPoint(path, i), at)); if (g < best) { best = g; k = i; } }
    return best < Math.max(d, 0.4) ? path.slice(0, (k + 1) * 3) : path;
  }

  // The distance from a point to the athlete's trunk at that moment, less the trunk's own thickness there.
  function trunkGap(q, p) {
    var a = q.Pelvis, b = add(q.Chest, mul(sub(q.Chest, q.Pelvis), 0.3)), ab = sub(b, a);
    var d = sub(p, add(a, mul(ab, Math.max(0, Math.min(1, dot(sub(p, a), ab) / Math.max(1e-6, dot(ab, ab)))))));
    return len(d) - 0.1;
  }
  // The athlete serves (their own toss) when the shot's move is a serve; the words decide only when the move is not
  // known, and "serve receive", "return of serve", "pass the serve" are the other side's serve.
  // A point of a goal's mouth: x across it (+ the athlete's right when facing it), y up, `inside` behind the line.
  // Measured on the goal's own axes, so a goal turned for a shot from an angle is aimed at as it stands.
  function goalPoint(goal, x, y, inside) { return add(goal.center, add(add(mul(cross(goal.forward, [0, 1, 0]), x), [0, y, 0]), mul(goal.forward, -(inside || 0)))); }
  // Targets a said place moves: goals, hoops, posts, walls.
  var PLACE_AT = /_goal$|^basketball_hoop$|^(netball|korfball)_post$|_posts$|^target_wall$/;
  // A court with its net (and everything measured from the net) moved toward or away from the athlete.
  function shiftCourt(c, dz) {
    var o = JSON.parse(JSON.stringify(c)); o.net.z += dz; o.land += dz; o.src[2] += dz;
    if (o.surface) { o.surface.z0 += dz; o.surface.z1 += dz; }
    if (o.bounceZ != null) o.bounceZ = o.net.z < 4 ? null : Math.min(o.bounceZ, o.net.z - 1);
    if (o.bounceZ == null) delete o.bounceZ;
    return o;
  }
  function ownServe(shots, i, text) {
    var stroke = shots && shots.strokes ? shots.strokes[i] || "" : "";
    if (stroke) return /serve/.test(stroke);
    var w = String(text).toLowerCase().replace(/\b(serve receive|receiv\w* (the |a )?serves?|returns? (of |the )?serves?|pass(es|ing)? (the |a )?serves?|dig (the |a )?serves?)\b/g, " ");
    return /\bserv(e|es|ing)\b/.test(w);
  }
  function sceneIssues(plan, ctx, pr, equip, clip) {
    var out = [], steps = plan.steps;
    // A pass goes to someone, not at the goal or hoop.
    var went = steps.filter(function (f) { return f.op === "fly" && !f.keep && f.landed; }).map(function (f) { return f.landed; });
    if (ctx.passing && went.length && went.every(function (w) { return w === "goal" || w === "hoop"; })) out.push("the words say pass but the ball goes at the " + went[0]);
    // A move that plays a ball has a ball.
    if (!ctx.ballless && ctx.names.some(function (n) { return ctx.ballMoves.indexOf(n) >= 0; }) && !equip.some(function (e) { return e.role !== "station"; }) && !(plan.gear || []).some(function (g) { return g.id === "tetherball_pole"; })) out.push("the move plays a ball but there is none");
    if (ctx.water) {
      var off = 0;
      pr.samples.forEach(function (q) { if (!ctx.dive || q.t > ctx.dive.wet) off = Math.max(off, (q.Chest[1] + q.Pelvis[1]) / 2 - WATER); });
      // Nothing below the surface outside the walls.
      if (ctx.pool) pr.samples.some(function (q) {
        return ["LeftHand", "RightHand", "LeftFoot", "RightFoot", "Head", "Pelvis"].some(function (k) {
          var through = q[k][1] < WATER && (Math.abs(q[k][2] - ctx.pool[2]) > POOL_L / 2 - 0.05 || Math.abs(q[k][0] - ctx.pool[0]) > POOL_W / 2);
          if (through) out.push("the swimmer goes through the pool wall at " + q.t.toFixed(2) + " s (" + k + ")");
          return through;
        });
      });
      if (off > 0.12) out.push("the swimmer is " + (off * 100).toFixed(0) + " cm out of the water");
    }
    steps.forEach(function (f) {
      if (f.op !== "fly" || !f.path) return;
      var id = ctx.ids[f.prop], r = (physDefs[id] || { radius: 0.05 }).radius || 0.05, n = f.path.length / 3;
      if (!f.keep && !OPEN_FIELD.test(id) && !f.landed && !ctx.open) out.push(id + " is sent to nowhere (no goal, hoop, net or receiver)");
      if (r < 0.06) return;
      for (var i = 0; i < n; i++) {
        var at = i * f.dt, left = f.keep ? (n - 1) * f.dt - at : 1;
        if (at < 0.12 || left < 0.12 || f.t + at > pr.last) continue;
        var g = trunkGap(sampleNear(pr, f.t + at), pathPoint(f.path, i)) - r;
        if (g < -0.05) { out.push(id + " passes through the body at " + (f.t + at).toFixed(2) + " s"); break; }
      }
    });
    // Held balls: from each grab until it flies.
    steps.forEach(function (g) {
      if (g.op !== "grab" || handling(ctx.ids[g.prop]).kind !== "Ball") return;
      var id = ctx.ids[g.prop], r = (physDefs[id] || { radius: 0.11 }).radius || 0.11, key = /both/.test(g.hand) ? "HeldBoth" : g.hand === "left" ? "HeldL" : "HeldR";
      var end = steps.reduce(function (m, f) { return f.op === "fly" && f.prop === g.prop && f.t > g.t && f.t < m ? f.t : m; }, pr.last);
      for (var i = 0; i < pr.samples.length; i++) {
        var q = pr.samples[i];
        if (q.t < g.t || q.t > end || !q[key]) continue;
        if (trunkGap(q, q[key]) - r < -0.07) { out.push(id + " is carried through the body at " + q.t.toFixed(2) + " s"); break; }
      }
    });
    if (ctx.targets.length && !plan.look && !plan.downfield) out.push("the target is not framed");
    return out;
  }
  // The words say one skill, the script plays another: the skill words that have a motion of their own.
  var SKILLS = [[/\b(?:sprint|run|jog|dash|race|hustle|come|head)s? back\b(?! ?pedal)|\b(?:sprint|run|jog|dash|race)s? (?:out )?to (?:the |a )?(?:cone|line|marker|wall|baseline|end ?line)\b[^.;]*?,? and back\b|\b(?:there|out) and back\b|return to (?:the )?(?:start|starting (?:line|point|cone)|line|cone|baseline)\b/, /^(turn|pivot_turn|drag_back_turn)$/],
    [/\b(weave|weaving|zig ?-?zag|slalom) (through|between|around|in and out of) (the |\d+ |five |four |six )?cones?/, /cutting_step|crossover_step|_cut$|weave|slalom|zig_?zag/], [/\b(carioca|grapevine)\b/, /carioca|grapevine/], [/\bbackpedal/, /backpedal/], [/\b(lateral |side ?)?shuffle\b/, /shuffle/], [/\bhigh knees\b/, /high_knee/], [/\bbutt kicks?\b/, /butt_kick/], [/\bbear crawl/, /bear_crawl/], [/\bbox jumps?\b/, /box_jump|jump/], [/\bburpees?\b/, /burpee/],
    [/\bflutter kick (drill|swim)|kick ?board/, /flutter_kick$|dolphin_kick|kickboard_kick/], [/\b(slam ?)?dunk/, /^(dunk|alley_oop_catch)$/], [/\blay ?-?up/, /lay_up/], [/\bheader\b|head the ball/, /head_strike/], [/bicycle kick|overhead kick/, /bicycle_kick/],
    [/front crawl|freestyle (swim|stroke)|swim\w* freestyle/, /front_crawl|freestyle/], [/backstroke/, /back_crawl|backstroke/], [/breaststroke/, /breaststroke/], [/butterfly (stroke|swim)/, /butterfly_stroke/],
    [/\bforehand/, /forehand|volley|overhead|drop_shot|lob_shot|dink|flick/], [/\bbackhand/, /backhand|volley|drop_shot|lob_shot|slice/], [/\bbunt/, /bunt/], [/\bputt(ing)?\b/, /putt/], [/\bpunt/, /punt/],
    [/hook shot/, /hook_shot/], [/chest pass/, /chest_pass/], [/bounce pass/, /bounce_pass/], [/javelin/, /long_arm_throw|javelin/], [/discus/, /discus/], [/slap ?shot/, /two_hand_ground_strike|slap_shot|one_timer/]];
  function missingSkills(text, script) {
    var names = root.CogniPack.motionNames(script || ""), low = String(text || "").toLowerCase();
    var wet = root.CogniPack.inWater && root.CogniPack.inWater(low) && !root.CogniPack.swims(script || "") ? ["swimming"] : [];
    return wet.concat(SKILLS.filter(function (s) { return s[0].test(low) && !names.some(function (n) { return s[1].test(n); }); }).map(function (s) { return s[0].exec(low)[0]; }));
  }

  // Which script to play for the words typed: the planner's, unless it could not plan, only stands, leaves out the skill
  // that was named, or had nothing but the name of a sport to go on. Then the library's own motion. -> { plan, note }
  function choosePlan(words, plan) {
    var c = planFor(words, plan), H = root.CogniHands;
    if (!H || !H.fromWords || !c.plan.script) return c;
    var s = H.fromWords(words, c.plan.script, null), own = s !== c.plan.script && root.CogniPack.resolveLocal(words);
    // Words about nothing but the hands ("make a fist, then spread your fingers") are exactly that.
    if (s !== c.plan.script) c.plan = Object.assign({}, c.plan, { script: own && /^(stand[^\n]*\+ )?hands\(/.test(own) && own.split("\n").every(function (l) { return /hands\(/.test(l); }) ? own : s, compile: "client", frames: null });
    return c;
  }
  function planFor(words, plan) {
    var P = root.CogniPack, calls = plan.llm_calls || [], fell = calls[0] && /fallback/.test(calls[0].stage || ""), idle = !plan.script || P.isIdleScript(plan.script);
    var own = P.resolveLocal(words), lost = plan.script ? missingSkills(words, plan.script) : [], note = "";
    if (fell) note = " The AI planner did not answer in time" + (calls[0].reason ? " (" + calls[0].reason + ")" : "");
    else if (idle) note = " The AI planner returned only a stance";
    else if (lost.length && own && !missingSkills(words, own).length) note = " The planned motion had no \u201c" + lost[0] + "\u201d";
    else if (P.bareSport(words) && own && own !== plan.script) return { plan: Object.assign({}, plan, { script: own, title: words, compile: "client", frames: null }), note: " Only a sport was named: played its signature move." };
    // The words made the athlete left-handed and the planner's script never says a side: mirror it (the planner
    // answered "I am a left-handed player... layup" with a right-handed drill).
    if (!note && plan.script && !idle && P.leftAthlete && P.leftAthlete(words) && !/side\s*=\s*left/.test(plan.script))
      return { plan: Object.assign({}, plan, { script: P.mirrored(plan.script), compile: "client", frames: null }), note: " The words said left-handed: the plan was mirrored." };
    if (!note) return { plan: plan, note: "" };
    return own ? { plan: Object.assign({}, plan, { script: own, title: plan.title || words, compile: "client", frames: null }), note: note + "; used the library motion." } : { plan: plan, note: note + "." };
  }

  // text: everything known about the scene (the words, the planner's title). asked: only what the person typed; that
  // alone decides whether a ball is shot, passed or juggled.
  // The words of a request without any motion script in them (a page may pass the script as the title): script syntax
  // ("hand_dribble(times=4)", "+") read as words picks a sport from its move names ("relay" from "hand").
  function wordsOnly(text, script) {
    var t = String(text || "");
    if (script && t.indexOf(script) >= 0) t = t.split(script).join(" ");
    return t.replace(/\b[a-z]+(?:_[a-z0-9]+)+\b(?:\([^)]*\))?|\([^)]*=[^)]*\)|\s\+\s/gi, " ").replace(/\s+/g, " ").trim();
  }
  function demo(clip, text, script, side, aiTrajectory, asked, more) {
    more = more || {};
    text = wordsOnly(text, script) || text; asked = wordsOnly(asked, script);
    asked = String(asked || "").trim() ? asked : text;
    expected = {};
    var equip = root.CogniPack ? root.CogniPack.equipmentFor(text || "", script || "") : [];
    var impl = null;
    equip.forEach(function (e) { if (!impl && (e.role === "held" || e.role === "thrown") && handling(e.prop).kind === "Implement") impl = e.prop; });
    var left = side === "left", style = shotStyle(text, side), spec = trajectorySpec(text, aiTrajectory, side);
    // The thrown ball (not an implement): the probe also reports exactly where it sits in the hand(s).
    var heldBall = null;
    equip.forEach(function (e) { if (!heldBall && (e.role === "thrown" || e.role === "caught")) heldBall = e.prop; });
    var carried = equip.some(function (e) { return e.role === "thrown" && e.prop === heldBall; }) && !/dribbl/.test(String(script)), heldTwo = carried && /^TwoHand/.test(handling(heldBall).hold || "") && !/\bdunk\b/.test(String(script));
    var swing = root.CogniPack && root.CogniPack.swingOf ? root.CogniPack.swingOf(script, equip) : "";
    return probe(clip, 0, [0, 0, 0], 72, { travel: true, prop: impl, held: heldBall, carried: carried, heldTwo: heldTwo, left: left, twoHand: !!swing })
      // Unity grips a two-handed implement with both hands and corrects the arms for it: measure on those arms.
      .then(function (pr0) { return impl && !swing && !ONE_HAND_ONLY[impl] && twoHanded(pr0) ? probe(clip, 0, [0, 0, 0], 72, { travel: true, prop: impl, held: heldBall, left: left, twoHand: true }) : pr0; }).then(function (pr) {
      var steps = [{ t: 0, op: "clear" }], rim = null, goal = null, court = null, fwd = [0, 0, 1], last = pr.last;
      var dunking = /\b(dunk|alley_oop_catch)\b/.test(String(script)), dunk = null, lift = null, slide = null, start = null, inPool = equip.some(function (e) { return e.prop === "pool"; });
      var board = inPool && root.CogniPack.dives(script) ? planDive(pr, clip, String(script)) : null;
      if (board) { start = { go: board.go, wet: board.wet, board: true }; lift = board.lift; slide = board.slide; raise(pr, lift); slideBy(pr, slide); }
      else if (inPool) { lift = waterLift(pr, clip); raise(pr, lift); start = diveAt(clip); if (start && start.go < 1e5) { slide = diveSlide(pr, start.go); slideBy(pr, slide); } else { slide = swimSlide(pr, clip); if (slide) slideBy(pr, slide); } }
      else if (dunking && pr.samples[0].HeldR) {
        dunk = planDunk(pr, left ? "HeldL" : "HeldR", (physDefs.basketball || { radius: 0.12 }).radius || 0.12);
        if (dunk) { lift = dunk.lift; raise(pr, lift); }
      }
      // What the sport wears, rides and stands on: fitted to where the body is in this clip. A ride carries the body
      // (seat, deck, water line), so everything after this works with where it ends up.
      var kit = root.CogniKit && root.CogniGear ? root.CogniKit.kitFor(((root.CogniPack.saysSport ? root.CogniPack.saysSport(String(asked || text || "").toLowerCase()) || "" : "") + " " + root.CogniPack.normalizeText(text || "").text.toLowerCase()).trim(), script) : null, worn = null;
      // What the exercise itself hangs on, sits on or pushes: there for every sport, and instead of a station standing elsewhere.
      // A sport with no ball of its own (naginata, kendo): a strike in it hits a person or the air, not a ball.
      var ballless = !!(kit && kit.sport && !(kit.equip || []).length);
      var app = root.CogniGear ? root.CogniGear.apparatus(script, text) : { wear: [], drop: [] }, wears = kit && !app.alone ? kit.wear.slice() : [];
      if (wears.some(function (w) { return root.CogniGear.rides.indexOf(w) >= 0 || /^(high_bar|parallel_bars|pommel|beam|climb_rope)$/.test(w); })) app = { wear: [], drop: [] };
      // A heavy bag hangs in a gym, a bout is in a ring: never both.
      if (equip.some(function (e) { return e.prop === "punching_bag"; })) {
        if (/shadow|\bspar|\bring\b|\bbout\b|opponent/.test(String(text || "").toLowerCase()) || root.CogniPartner && root.CogniPartner.wanted(asked) && !/\bbag\b/.test(String(asked).toLowerCase())) equip = equip.filter(function (e) { return e.prop !== "punching_bag"; });
        else wears = wears.filter(function (w) { return !/_ring$|cage|octagon/.test(w); });
      }
      app.wear.forEach(function (w) { if (wears.indexOf(w) < 0) wears.push(w); });
      // Dressed for the sport: bare feet and a swimsuit in the water, studs on a pitch, a gi on the mat.
      var dress = root.CogniGear.outfit ? root.CogniGear.outfit(kit && kit.sport || "", { pool: equip.some(function (e) { return /pool/.test(e.prop); }) || wears.some(function (w) { return /^(water|lake|wave)$/.test(w); }) && root.CogniPack.swims(script), swims: root.CogniPack.swims(script), boat: wears.some(function (w) { return root.CogniGear.rides.indexOf(w) >= 0; }), wears: wears }) : null;
      if (dress) dress.wear.forEach(function (w) { if (wears.indexOf(w) < 0) wears.push(w); });
      if (app.drop.length) equip = equip.filter(function (e) { return !app.drop.some(function (r) { return r.test(e.prop); }); });
      if (wears.length || board) {
        worn = root.CogniGear.fit(board ? wears.concat("springboard") : wears, pr.samples, { lines: root.CogniPack.lineTimes && root.CogniPack.lineTimes[clip] || null, words: String(text || "").toLowerCase(), script: String(script), left: left, floor: 0, board: board });
        if (worn.lift) {
          raise(pr, worn.lift);
          lift = lift ? lift.map(function (y, i) { return y + (worn.lift[Math.min(i, worn.lift.length - 1)] || 0); }) : worn.lift;
        }
        if (worn.slide) { if (!lift) lift = worn.slide.map(function () { return 0; }); slideBy(pr, worn.slide); slide = slide ? slide.map(function (z, i) { return z + (worn.slide[Math.min(i, worn.slide.length - 1)] || 0); }) : worn.slide; }
        if (worn.sway) { if (!lift) lift = worn.sway.map(function () { return 0; }); pr.samples.forEach(function (q) { var x = liftAt(worn.sway, q.t); POINTS.forEach(function (k) { if (q[k]) q[k][0] += x; }); }); }
      }
      addHands(pr);
      var blocking = /arms_up_block/.test(String(script));
      var ctx = { last: last, ids: {}, checks: [], surface: null, targets: [], water: inPool, dive: start, ballless: ballless, passDist: spec.distance };   // passDist: where a ground pass's receiver stands
      // A kicked soccer ball that is not a pass is a shot: it has a goal, whatever the words matched.
      // Where the person said the athlete is ("40 m from the goal on the left side", "5 yards from the net").
      var PLACE = root.CogniPack.placement ? root.CogniPack.placement(asked) : null, placedAt = null, courtShift = 0;
      var lowT = String(asked || "").toLowerCase(), kickPass = /\bpass|\bto a (partner|teammate)|\bcross\b(?! ?court)|switch( the)? play|\bjuggl|\btrap\b/.test(lowT) && !/\bshot|shoot|goal|score|finish/.test(lowT);
      equip = equip.slice();
      if (equip.some(function (e) { return e.role === "kicked" && e.prop === "soccer_ball"; })) {
        if (kickPass) equip = equip.filter(function (e) { return e.prop !== "soccer_goal"; });
        else if (!equip.some(function (e) { return e.role === "station" && /goal|wall/.test(e.prop); })) equip.unshift({ prop: "soccer_goal", role: "station" });
      }
      if (dunk) equip = equip.map(function (e) { return e.prop === "basketball" ? Object.assign({}, e, { role: "thrown" }) : e; });   // caught or carried, it ends up thrown down
      // How far the approach carries the athlete: the goal and the hoop keep their distance from the shot, not the start.
      var names0 = root.CogniPack.motionNames(script || ""), overhead = names0.indexOf("bicycle_kick") >= 0, frontWall = 0, posts = null, bowl = null, throwAt = null;
      var keeping = names0.some(function (n) { return /^(side_dive|goalkeeper_set)$/.test(n); }) && !equip.some(function (e) { return e.role === "kicked"; });
      // A pass, a throw-in: thrown to someone, not at the goal or hoop.
      var passOnly = /\bpass|\bfeed\b|outlet|throw ?in\b/.test(lowT) && !/\bshot|shoot|score|lay ?-?up|dunk|free throw/.test(lowT);
      if (passOnly && equip.some(function (e) { return e.role === "thrown"; })) equip = equip.filter(function (e) { return !(e.role === "station" && /hoop|_goal|netball_post/.test(e.prop)); });
      var juggling = names0.indexOf("juggle_ball") >= 0 ? juggleSpan(clip, last) : null;
      if (juggling && !equip.some(function (e) { return e.role === "kicked" || e.by === "head"; })) equip = equip.filter(function (e) { return e.prop !== "soccer_goal"; });
      ctx.passing = passOnly || kickPass && /\bpass/.test(lowT);
      ctx.names = names0; ctx.ballMoves = root.CogniPack.ballMotions();
      var shotZ = 0, shotQ = null;
      if (equip.some(function (e) { return e.role === "kicked" || e.role === "thrown"; })) {
        shotQ = equip.some(function (e) { return e.role === "kicked"; }) ? ["RightFoot", "LeftFoot"].map(function (k) { return { k: k, q: forwardPeak(pr, k, fwd, 0.15, 0.95) }; }).sort(function (a, b) { return dot(b.q[b.k + "V"], fwd) - dot(a.q[a.k + "V"], fwd); })[0].q
          : releaseSample(pr, left ? "LeftHand" : "RightHand", norm([0, 1.6, 1]), 0.2);
        shotZ = Math.max(0, shotQ.Pelvis[2]);
      }
      // Side-on sports (hockey, golf) play the ball to the athlete's side: their goal stands where the stick sends it.
      var strikeDir = swing && pr.strike && pr.contacts && pr.contacts.length && len(flat(pr.strike)) > 0.1 ? norm(flat(pr.strike)) : fwd;
      equip.forEach(function (e) {
        if (e.role !== "station") return;
        // Cones stand where the athlete turns (inside a cut, just past a turn-back), so the drill runs round them.
        if (e.prop === "cone") { var turns = conePoints(pr, clip); if (turns.length) { turns.forEach(function (c, k) { steps.push({ t: 0, op: "station", id: "cone", tag: "cone" + (k || ""), p: c, yaw: 0 }); }); ctx.cones = turns; return; } }
        var at = STATION_PLACE[e.prop] || { p: [0, 0, 2.5], yaw: 180 };
        if (/^(hockey|lacrosse)_goal$/.test(e.prop) && strikeDir !== fwd) at = { p: mul(strikeDir, 9), yaw: Math.atan2(-strikeDir[0], -strikeDir[2]) / DEG };
        if (e.prop === "pool") {
          // Centred on the swim; a racing start stands on the block at the end wall.
          var zs = pr.samples.map(function (q) { return q.Pelvis[2]; }), z0 = Math.min.apply(null, zs), z1 = Math.max.apply(null, zs);
          at = { p: [0, 0, ctx.dive ? POOL_END + POOL_L / 2 : (z0 + z1) / 2], yaw: 0 };
          if (board) at.p = [0, 0, board.dir * (POOL_L / 2 - 1.1)];
          ctx.pool = at.p;
        }
        // Shot at from 11 m out; behind a goalkeeper; behind the back of a bicycle kick (it goes over the head).
        if (e.prop === "soccer_goal") at = keeping ? { p: [0, 0, -0.9], yaw: 0 } : overhead ? { p: [0, 0, shotZ - 11], yaw: 0 } : { p: [0, 0, shotZ + 11], yaw: 180 };
        if (e.prop === "handball_goal") at = { p: [0, 0, shotZ + 8], yaw: 180 };
        if (e.prop === "netball_post") at = { p: [0, 0, shotZ + 3.5], yaw: 180 };
        if (e.prop === "water_polo_goal") at = { p: [0, WATER, shotZ + 5], yaw: 180 };
        if (e.prop === "target_wall" && equip.some(function (q) { return /^(squash_ball|racquetball)$/.test(q.prop); })) { at = { p: [0, 0, 5.5], yaw: 180 }; frontWall = 5.4; }
        if (e.prop === "target_wall" && kit && /^(paddleball|american_handball)$/.test(kit.sport)) { at = { p: [0, 0, 5.5], yaw: 180 }; frontWall = 5.4; }
        // The sand is where the jump ends.
        if (e.prop === "long_jump_pit") { var ld = lastLanding(pr); at = { p: [0, 0, ld ? Math.max(ld.LeftFoot[2], ld.RightFoot[2]) - 1.3 : pr.samples[pr.samples.length - 1].Pelvis[2] + 3], yaw: 0 }; }
        if (e.prop === "basketball_hoop") {
          var hk = left ? "HeldL" : "HeldR", qD = dunk && sampleNear(pr, dunk.t);
          if (qD) at = { p: [qD[hk][0], 0, qD[hk][2] + 0.25], yaw: 180 };
          else if (/running_lay_up|euro_step/.test(String(script)) && shotQ) at = { p: [shotQ.Pelvis[0], 0, shotZ + 1.35], yaw: 180 };
          else at = { p: [0, 0, shotZ + 4.85], yaw: 180 };
        }
        if (/^(rugby|afl)_posts$/.test(e.prop)) { at = { p: [0, 0, shotZ + at.p[2]], yaw: 180 }; if (equip.some(function (q) { return q.role === "kicked"; })) posts = at.p; }
        if (e.prop === "gaelic_goal" || THROW_AT[e.prop] && e.prop !== "bowls_jack") at = { p: [0, 0, shotZ + at.p[2]], yaw: at.yaw };
        if (THROW_AT[e.prop]) { var ta0 = e.prop === "boules_jack" && /lawn_bowl_delivery|underhand_roll/.test(String(script)) ? { p: [0.1, 0.07, -0.3], roll: true } : THROW_AT[e.prop], ry = at.yaw * DEG; throwAt = Object.assign({}, ta0, { at: add(at.p, [ta0.p[0] * Math.cos(ry) + ta0.p[2] * Math.sin(ry), ta0.p[1], ta0.p[2] * Math.cos(ry) - ta0.p[0] * Math.sin(ry)]), id: e.prop }); }
        if (e.prop === "field_goal_posts") { at = { p: [0, 0, shotZ + 25], yaw: 180 }; posts = at.p; }
        if (e.prop === "bowling_lane") {
          // The foul line just past the hand at its lowest: the ball is set down there, not thrown.
          var hb0 = left ? "HeldL" : "HeldR", low0 = pr.samples[0][hb0] && forwardPeak(pr, left ? "LeftHand" : "RightHand", fwd, 0.3, 0.95, function (q) { return q[hb0][1] < 0.6; });
          if (low0) { bowl = low0; at = { p: [low0[hb0][0], 0, low0[hb0][2] + 0.1], yaw: 0 }; }
          ctx.targets.push({ p: [at.p[0], 0, at.p[2] + 17.8], half: 0.7, h: 0.5 });
        }
        // A blocker stands at the net; the attack comes over from close behind it and goes straight back down.
        if (e.prop === "volleyball_net" && blocking) at = { p: [0, 0, 0.75], yaw: 0 };
        if (e.prop === "billiards_table" && pr.contacts && pr.contacts.length) {
          // The table's near edge just past the bridge hand, the cue ball on the cloth where the tip meets it.
          var cueAt = sampleNear(pr, pr.contacts[0]).Sweet;
          at = { p: [cueAt[0], 0, cueAt[2] + 0.75], yaw: 0 };
          ctx.cloth = { y: 0.79, x0: at.p[0] - 0.635, x1: at.p[0] + 0.635, z0: at.p[2] - 1.265, z1: at.p[2] + 1.265 };
        }
        // The target as far from the shot as was said, turned so the athlete stands off its centre line by the angle said.
        if (PLACE && !keeping && PLACE_AT.test(e.prop) && !dunk && !/running_lay_up|euro_step/.test(String(script))) {
          var rimIn = /^(basketball_hoop|netball_post|korfball_post)$/.test(e.prop) ? 0.25 : 0;
          if (PLACE.dist) at = strikeDir !== fwd && /^(hockey|lacrosse)_goal$/.test(e.prop) ? { p: mul(strikeDir, PLACE.dist), yaw: at.yaw } : { p: [0, at.p[1], shotZ + PLACE.dist + rimIn], yaw: at.yaw };
          if (PLACE.angle && PLACE.side) at = { p: at.p, yaw: (at.yaw == null ? 180 : at.yaw) + PLACE.side * PLACE.angle };
          if (/posts$/.test(e.prop) && posts) posts = at.p;
          placedAt = { prop: e.prop, want: PLACE.dist, rimIn: rimIn };
        }
        // A sport played over a borrowed net (platform tennis over a tennis net) has its own court: the net where that court has it.
        var ownFar = COURTS[e.prop] && kit && root.CogniGear.netFar ? root.CogniGear.netFar(kit.sport) : 0;
        if (ownFar && !(PLACE && PLACE.dist) && !(e.prop === "volleyball_net" && blocking) && Math.abs(ownFar - COURTS[e.prop].net.z) > 0.3) { courtShift = ownFar - COURTS[e.prop].net.z; at = { p: [at.p[0], at.p[1], at.p[2] + courtShift], yaw: at.yaw }; }
        if (PLACE && PLACE.dist && COURTS[e.prop] && !(e.prop === "volleyball_net" && blocking) && (!PLACE.target || PLACE.target === "net")) { courtShift = PLACE.dist - COURTS[e.prop].net.z; at = { p: [at.p[0], at.p[1], at.p[2] + courtShift], yaw: at.yaw }; placedAt = { prop: e.prop, want: PLACE.dist, court: true }; }
        steps.push({ t: 0, op: "station", id: e.prop === "pool" ? "deep_pool" : e.prop, tag: e.prop, p: at.p, yaw: at.yaw });
        var sz = TARGET_SIZE[e.prop];
        if (sz) ctx.targets.push({ p: at.p, half: sz[0], h: sz[1] });
        var r = at.yaw * DEG;
        if (e.prop === "basketball_hoop") rim = add(at.p, [Math.sin(r) * 0.25, 3.05, Math.cos(r) * 0.25]);
        if (e.prop === "netball_post") rim = add(at.p, [Math.sin(r) * 0.19, 3.05, Math.cos(r) * 0.19]);
        if (/goal$/.test(e.prop)) goal = { center: at.p, forward: [Math.sin(r), 0, Math.cos(r)], width: e.prop === "soccer_goal" ? 5 : e.prop === "gaelic_goal" ? 6 : e.prop === "wide_goal" ? 3.3 : e.prop === "low_goal" ? 1.5 : /hand|water/.test(e.prop) ? 3 : 1.83, height: /soccer|handball|wide|gaelic/.test(e.prop) ? 2 : e.prop === "low_goal" ? 1.05 : /water/.test(e.prop) ? 0.9 : e.prop === "hockey_goal" ? 1.22 : 1.83 };
        if (COURTS[e.prop]) { court = courtShift ? shiftCourt(COURTS[e.prop], courtShift) : COURTS[e.prop]; ctx.surface = court.surface || null; }
        if (e.prop === "volleyball_net" && blocking) court = { net: { z: 0.75, h: 2.43 }, land: 4.5, src: [0.3, 3.0, 5], groundY: 0, feedT: [0.4], maxSpeed: 14, angles: [-50, 25], block: true, spin: 0, after: 1 };
      });
      // The said distance is the target's, not the ball's carry; and the scene must keep what was said.
      if (placedAt) {
        spec.distance = 0;
        var tgt = placedAt.court ? court && [0, 0, court.net.z] : goal ? goal.center : rim ? rim : posts;
        if (tgt && placedAt.want) { var got = placedAt.court ? tgt[2] : len(flat(sub(tgt, [0, 0, shotZ]))); ctx.checks.push({ ok: Math.abs(got - placedAt.want) < Math.max(0.5, placedAt.want * 0.05), what: "the " + placedAt.prop.replace(/_/g, " ") + " is " + got.toFixed(1) + " m away, not the " + placedAt.want.toFixed(1) + " m said" }); }
      }
      var two = !!swing || twoHanded(pr);
      equip.forEach(function (e, i) {
        var h = handling(e.prop), tag = "demo" + i;
        ctx.ids[tag] = e.prop;
        if (e.role === "held" || e.role === "thrown") {
          var twoBall = h.hold === "TwoHandAxis" || h.hold === "TwoHandBall";
          // A two-handed swing takes both hands on the handle; a pair of dumbbells for a two-arm exercise.
          var hand = twoBall || e.prop === "hammer" || (h.kind === "Implement" && two && !ONE_HAND_ONLY[e.prop]) ? "both" : h.projectile ? (left ? "right" : "left") : (left ? "left" : "right");
          if (dunk && e.prop === "basketball") { hand = left ? "left" : "right"; twoBall = false; }   // slammed with one hand
          var s0 = pr.samples[0], names_ = root.CogniPack.motionNames(script || ""), got = null;
          // Fielded, then thrown: the ball comes to the hands first.
          var iC = names_.findIndex(function (q) { return CATCHES.test(q); }), iT = names_.findIndex(function (q) { return /throw|pass|shot|toss|lay_up|dunk|handoff/.test(q) && !CATCHES.test(q); });
          // An alley-oop: the lob meets the hand at the top of the jump and goes straight down.
          if (dunk && names_.indexOf("alley_oop_catch") >= 0) got = { q: sampleNear(pr, dunk.top - 0.06), high: true };
          else if (e.role === "thrown" && iC >= 0 && iT > iC) got = catchMoment(pr, script, 0.35, last * 0.55);
          if (got) catchSteps(got, tag, e.prop, hand).forEach(function (d) { steps.push(d); });
          else {
            steps.push({ t: 0, op: "spawn", id: e.prop, tag: tag, p: hand === "left" ? s0.LeftHand : s0.RightHand });
            steps.push({ t: 0, op: "grab", prop: tag, hand: hand === "both" && left && !twoBall ? "both_left" : hand });
          }
          if (e.hand === "both" && !twoBall && h.kind === "Weight" && !two) {
            steps.push({ t: 0, op: "spawn", id: e.prop, tag: tag + "b", p: s0.LeftHand });
            steps.push({ t: 0, op: "grab", prop: tag + "b", hand: "left" });
            ctx.ids[tag + "b"] = e.prop;
          }
          if (dunk && e.prop === "basketball") {
            // Straight down out of the hand, through the rim and the net, to the floor.
            var qk = sampleNear(pr, dunk.t), kD = hand === "left" ? "HeldL" : "HeldR", fromD = qk[kD].slice(), fd = { t: dunk.t, op: "fly", prop: tag, path: [], dt: FLY_DT, v: [0, 0, 0], w: [0, 0, 0] }, pd = fromD.slice(), vd = [0, -3.6, 0];
            // The net takes most of its speed and it drops clear of the athlete, towards the post.
            for (var nd = 0; nd < 200 && pd[1] > 0.2; nd++) {
              fd.path.push(pd[0], pd[1], pd[2]);
              if (pd[1] < RIM && pd[1] > RIM - 0.45) { vd[1] += (-1.6 - vd[1]) * 0.12; vd[0] += ((left ? -0.5 : 0.5) - vd[0]) * (pd[1] < RIM - 0.3 ? 0.12 : 0); vd[2] += (1.5 - vd[2]) * (pd[1] < RIM - 0.3 ? 0.12 : 0); } else vd[1] -= physics.g * FLY_DT;
              pd = add(pd, mul(vd, FLY_DT));
            }
            fd.v = vd;
            fd.landed = "hoop"; steps.push(fd);
            if (/dribbl/.test(String(script))) dribbleSteps(pr, tag, e.prop, dribbleEnd(clip, dunk.t - 0.5), left ? "LeftHand" : "RightHand").forEach(function (d) { steps.push(d); });
            var over = 1e9;
            pr.samples.forEach(function (q) { var f = len(flat(sub(q[kD], rim))); if (q.t < dunk.t && q.t > dunk.top - 0.3 && f > 0.11 && f < 0.36) over = Math.min(over, q[kD][1] - RIM); });
            ctx.checks.push({ ok: over > 0.1, what: "the ball meets the side of the rim on the way in (" + (over * 100).toFixed(0) + " cm above it)" });
            ctx.checks.push({ ok: Math.abs(fromD[1] - RIM) < 0.15 && len(flat(sub(fromD, rim))) < 0.05, what: "the dunk is not let go at the rim" });
            spec.applied = { kind: "dunk", side: 0, height: +fromD[1].toFixed(2), jump: +(dunk.rise).toFixed(2) };
          } else if (bowl && e.prop === "bowling_ball") {
            // Set down on the lane and rolled into the pins; the pins are real and fall.
            var kB = left ? "HeldL" : "HeldR", fB = bowl[kB].slice(), rB0 = 0.04 + (physDefs.bowling_ball || { radius: 0.109 }).radius, vB = 7.5, tD = Math.sqrt(2 * Math.max(0.01, fB[1] - rB0) / physics.g), pB = [], zEnd = fB[2] + 0.1 + 17.2;
            for (var bt = 0; fB[2] + vB * bt < zEnd; bt += FLY_DT) pB.push(fB[0], Math.max(rB0, fB[1] - 0.5 * physics.g * bt * bt), fB[2] + vB * bt);
            steps.push({ t: bowl.t, op: "fly", prop: tag, path: pB, dt: FLY_DT, v: [0, 0, vB], w: [vB / rB0, 0, 0], landed: "pins" });
            ctx.checks.push({ ok: fB[1] < 0.6 && tD < 0.4, what: "the bowling ball is dropped from too high" });
          } else if (e.role === "thrown") {
            if (dunking) ctx.checks.push({ ok: false, what: "the dunk never gets above the rim" });
            // A pass goes to a partner's chest; a shot goes at the hoop.
            var isPass = /\bpass|\bfeed|\bto a (partner|teammate)|outlet/.test(lowT) && !/\bshot|shoot/.test(lowT);
            var target = /^(basketball|netball)$/.test(e.prop) && rim && !isPass ? rim.slice() : null, atGoal = goal && !keeping && !isPass && !target;
            var passTo = isPass ? [(spec.side || 0) * 2, 1.25, spec.distance || 6] : null;
            var angle = e.prop === "basketball" ? 58 : h.angle;
            var dir = target ? norm(flat(sub(target, [0, 0, 0]))) : fwd;
            var launchDir = add(mul(dir, Math.cos(angle * DEG)), [0, Math.sin(angle * DEG), 0]);
            var eff = hand === "left" ? "LeftHand" : "RightHand";
            var tSpan = got ? null : throwSpan(clip);
            var rel = releaseSample(pr, eff, launchDir, got ? (got.q.t + 0.25) / last : tSpan && tSpan.from > 0 ? tSpan.from / last : 0.2, tSpan ? tSpan.to / last + 0.02 : null);
            // Let go as the arm comes through: the hand moving along the throw at least half as fast as it ever does.
            if (hand !== "both" && rel) { var fwdV = function (q) { return dot(q[eff + "V"], norm(launchDir)); }, peakV = pr.samples.reduce(function (m, q) { return Math.max(m, fwdV(q)); }, 0);
              ctx.checks.push({ ok: peakV < 1 || fwdV(rel) >= 0.5 * peakV, what: "the " + e.prop.replace(/_/g, " ") + " leaves the hand before the throwing arm comes through" }); }
            var from = hand === "both" ? (rel.HeldBoth || mul(add(rel.RightHand, rel.LeftHand), 0.5)) : (rel[eff === "LeftHand" ? "HeldL" : "HeldR"] || rel[eff]);
            var w = mul(cross([0, 1, 0], dir), -8), v = null;
            if (target) v = solveForEntry(from, target, e.prop, w, 42);
            var hitAt = throwAt && !isPass && !target && !atGoal ? throwAt : null;
            if (hitAt && hitAt.roll) {
              // Set down close to the ground and rolled to rest beside the mark.
              var rBl = (physDefs[e.prop] || { rest: 0.06 }).rest || 0.06, toB = [hitAt.at[0], rBl, hitAt.at[2]], gB = [from[0], rBl, from[2] + 0.35], dB = len(flat(sub(toB, gB))), TB = Math.sqrt(2 * dB / 0.5), pB2 = [], dirB = norm(flat(sub(toB, gB)));
              for (var bt2 = 0; bt2 <= 0.12; bt2 += FLY_DT) pB2.push(from[0], Math.max(rBl, from[1] + (rBl - from[1]) * bt2 / 0.12), from[2] + 0.35 * bt2 / 0.12);
              for (bt2 = FLY_DT; bt2 <= TB; bt2 += FLY_DT) { var dd2 = 0.5 * TB * bt2 - 0.25 * bt2 * bt2, side2 = 0.5 * Math.sin(Math.PI * Math.min(1, dd2 / dB)); pB2.push(gB[0] + dirB[0] * dd2 + side2, rBl, gB[2] + dirB[2] * dd2); }
              steps.push({ t: rel.t, op: "fly", prop: tag, path: pB2, dt: FLY_DT, v: [0, 0, 0], w: [4, 0, 0], landed: "mark" });
              ctx.checks.push({ ok: from[1] < 0.6, what: e.prop + " is dropped from " + (from[1] * 100).toFixed(0) + " cm" });
              return;
            }
            if (hitAt) {
              for (var hi = 0; hi < hitAt.a.length && !v; hi++) { var hv2 = solveAimed(from, hitAt.at, hitAt.a[hi], e.prop, [0, 0, 0]); if (hv2 && len(hv2) < 45) v = hv2; }
              ctx.checks.push({ ok: !!v, what: "no throw reaches the " + hitAt.id.replace(/_/g, " ") });
              w = hitAt.hoop ? w : [0, 0, 0];
              spec.applied = { kind: "mark", at: hitAt.id, ms: v ? +len(v).toFixed(1) : null };
            }
            if (atGoal) {
              // Thrown at goal: into a corner, flat and hard.
              var tx = (spec.side != null ? spec.side : 0.75 * style.mirror) * (goal.width / 2 - 0.3), ty = 0.18 + (spec.height != null ? spec.height : 0.7) * (goal.height - 0.4);
              for (var tg_ = -12; tg_ <= 25 && !v; tg_++) { var tv = solveAimed(from, goalPoint(goal, tx, ty, 0.3), tg_, e.prop, [0, 0, 0]); if (tv && len(tv) <= 27) v = tv; }
              w = [0, 0, 0];
              ctx.checks.push({ ok: !!v, what: "no throw reaches the goal" });
              spec.applied = { kind: "goal", side: +(tx / (goal.width / 2)).toFixed(2), height: +(ty / goal.height).toFixed(2), speed: spec.speed, ms: v ? +len(v).toFixed(1) : null };
            }
            if (passTo) { var pa = spec.arc === "lob" || /bounce/.test(String(text)) ? [30, 35, 40] : [4, 7, 10, 13, 16]; for (var pi = 0; pi < pa.length && !v; pi++) v = solveAimed(from, passTo, pa[pi], e.prop, [0, 0, 0]); w = v ? [0, 0, 0] : w; }
            if (!v) {
              // A pitch or bowl goes to the catcher / stumps; anything else travels forward at the prop's natural
              // speed and angle (or to the asked distance), never off sideways with the hand's sweep.
              var lt = String(text).toLowerCase(), catchAt = null;
              if (/pitch/.test(lt) && /baseball|softball/.test(e.prop)) catchAt = [0, 0.75, e.prop === "softball" ? 13.1 : 18.4];
              if (e.prop === "cricket_ball") catchAt = [0, 0.45, 20.1];
              if (catchAt) { for (var ca = -2; ca <= 14 && !v; ca += 2) { var cv = solveAimed(from, catchAt, ca, e.prop, [0, 0, 0]); if (cv && len(cv) < 45) v = cv; } if (v) w = [0, 0, 0]; }
              if (!v && spec.distance) { var dv = null, dTo = add(from, [(spec.side || 0) * spec.distance * 0.15, 1.2 - from[1], spec.distance]);   // a receiver's hands
                // The flattest throw a player can really make (never a 40 m/s line drive, never a needless moon ball);
                // if none is that fast, the easiest one that gets there.
                var vMax = Math.min(30, h.speed * 1.7), easiest = null;
                for (var da = spec.arc === "flat" ? 4 : 8; da <= 44 && !dv; da += 4) { var dc = solveAimed(from, dTo, da, e.prop, w); if (!dc) continue; if (len(dc) <= vMax) dv = dc; else if (!easiest || len(dc) < len(easiest)) easiest = dc; }
                dv = dv || easiest; if (dv) v = dv; }
              if (!v) { var ta = (spec.arc === "lob" ? h.angle + 12 : spec.arc === "flat" ? Math.max(3, h.angle - 15) : h.angle) * DEG; v = mul(add(mul(fwd, Math.cos(ta)), [0, Math.sin(ta), 0]), h.speed * SPEED_CAP[spec.speed || "medium"] / 0.85); }
            }
            if (/dribbl/.test(String(script)) && e.prop === "basketball") dribbleSteps(pr, tag, e.prop, dribbleEnd(clip, target || passTo ? rel.t - 0.12 : last * 0.95)).forEach(function (d) { steps.push(d); });
            var fs = flyStep(rel.t, tag, from, v, e.prop, w, target ? throughHoop(rim) : atGoal && spec.applied && spec.applied.kind === "goal" && spec.applied.ms ? overLine(goal) : null);
            if (target) fs.landed = "hoop"; else if (atGoal) fs.landed = "goal"; else if (hitAt) { fs.landed = "mark"; fs.path = pathUntil(fs.path, hitAt.at, 0.16); if (/^(axe_hatchet|throwing_knife)$/.test(e.prop)) { fs.stick = true; fs.turns = 1; } } else if (e.prop === "cricket_ball" && equip.some(function (q) { return q.prop === "cricket_stumps"; })) fs.landed = "wicket";
            steps.push(fs);
            if (target) {
              var dRim = 1e9;
              for (var q = 0; q < fs.path.length / 3; q++) { var pp = pathPoint(fs.path, q); if (pp[1] <= rim[1] + 0.05 && pp[1] >= rim[1] - 0.2) dRim = Math.min(dRim, len(flat(sub(pp, rim)))); }
              ctx.checks.push({ ok: dRim < 0.12, what: e.prop + " misses the rim centre by " + (dRim * 100).toFixed(0) + " cm" });
            }
            ctx.checks.push({ ok: last - rel.t > followThrough(last), what: e.prop + " is released after the throw has finished" });
          }
        } else if (e.role === "kicked") {
          // The kicking foot is whichever foot the motion swings through fastest (scripts can kick with either).
          // The foot meets the ball while it is down at the ball, not higher up in the follow-through.
          var ballTop = (physDefs[e.prop] || { rest: 0.11 }).rest * 1.1;
          var kickAt = function (k) { return forwardPeak(pr, k, fwd, 0.15, 0.95, function (q) { return q[k][1] <= ballTop; }) || forwardPeak(pr, k, fwd, 0.15, 0.95); };
          var hr = kickAt("RightFoot"), hl = kickAt("LeftFoot");
          var foot = dot(hl.LeftFootV, fwd) > dot(hr.RightFootV, fwd) ? "LeftFoot" : "RightFoot";
          var top = foot === "LeftFoot" ? hl : hr, hits = [top], tag0 = tag;
          var kicks = root.CogniPack.motionNames(script || "").filter(function (q) { return /_kick$/.test(q); });
          // Several kicks in a row: every one meets a ball of its own (each swing nearly as fast as the fastest).
          if ((kicks.length > 1 || /_kick\([^)]*times=[2-9]/.test(String(script)))) {
            var vt = dot(top[foot + "V"], fwd), speedK = function (q) { return dot(q[foot + "V"], fwd); };
            // A gentle pass before a shot swings slower: look lower until every kick of the script has its moment.
            [0.6, 0.4, 0.25, 0.12].forEach(function (share) {
              if (hits.length >= Math.max(2, kicks.length)) return;
              pr.samples.filter(function (q) { return q[foot + "V"] && q.t > 0.2 && q.t < last * 0.95 && q[foot][1] <= ballTop && speedK(q) > vt * share && speedK(q) >= speedK(sampleNear(pr, q.t - 0.04)) * 0.98 && speedK(q) >= speedK(sampleNear(pr, q.t + 0.04)) * 0.98; })
                .sort(function (x, y) { return speedK(y) - speedK(x); })
                .forEach(function (q) { if (hits.length < Math.max(kicks.length, share > 0.5 && !/foot_dribble/.test(String(script)) ? 9 : 0) && hits.every(function (x) { return Math.abs(x.t - q.t) > 0.7; })) hits.push(q); });
            });
            hits.sort(function (x, y) { return x.t - y.t; });
          }
          // A volley or a bicycle kick meets the ball in the air, where the kicking foot is fastest towards the goal.
          var airKick = kicks.length === 1 && /^(side_volley_kick|bicycle_kick|roof_kick)$/.test(kicks[0]), kickDir = overhead ? mul(fwd, -1) : fwd;
          if (airKick) {
            var bestA = null;
            ["RightFoot", "LeftFoot"].forEach(function (k) { var q = forwardPeak(pr, k, kickDir, 0.15, 0.95, function (z) { return z[k][1] > (overhead ? 1.1 : 0.4); }); if (q && (!bestA || dot(q[k + "V"], kickDir) > dot(bestA.q[bestA.k + "V"], kickDir))) bestA = { k: k, q: q }; });
            if (bestA) { foot = bestA.k; hits = [bestA.q]; } else airKick = false;
          }
          hits.forEach(function (hit, kickNo) {
          var tag = tag0 + (kickNo ? "_" + kickNo : ""), tBall = kickNo ? Math.max(hits[kickNo - 1].t + 0.35, hit.t - 0.65) : 0, kickName = kicks.length === hits.length ? kicks[kickNo] : "";
          ctx.ids[tag] = e.prop;
          var rest = (physDefs[e.prop] || { rest: 0.11 }).rest;
          var footDir = len(flat(hit[foot + "V"])) > 0.3 ? norm(flat(hit[foot + "V"])) : fwd;
          var at = add([hit[foot][0], rest, hit[foot][2]], mul(footDir, 0.07));
          var rB = (physDefs[e.prop] || { radius: 0.11 }).radius || 0.11;
          var drib = !kickNo && /foot_dribble/.test(String(script)) ? footTouches(pr, tag, rB, rest, fwd, hit.t - 0.45, { t: hit.t, p: at }, juggling ? juggling.to + 0.35 : 0) : null;
          if (juggling && !kickNo && !airKick && juggling.to < hit.t - 0.2) {
            // Keep-ups first: the ball comes down where the next touch is.
            var jg = juggleSteps(pr, tag, rB, rest, juggling, drib ? { t: drib.steps[0].t, p: drib.start } : { t: Math.min(hit.t - 0.05, juggling.to + 0.45), p: at });
            if (jg) drib = { start: jg.start, steps: jg.steps.concat(drib ? drib.steps : []) };
          }
          var p0 = drib ? drib.start : at;
          steps.push({ t: tBall, op: "spawn", id: e.prop, tag: tag, p: p0 });
          var tIn = kickNo ? hits[kickNo - 1].t + 0.5 : 0, rollIn = hit.t - 0.3 - tIn;
          if (kickNo && rollIn > 0.5 && /foot_trap/.test(String(script))) {
            // Given back by the teammate: the ball rolls in, is stopped, then kicked.
            var pIn = [], nIn = Math.round(rollIn / FLY_DT);
            for (var ri = 0; ri <= nIn; ri++) { var ru = ri / nIn, rp = add(at, mul(fwd, 6 * (1 - ru) * (1 - ru))); pIn.push(rp[0], rest, rp[2]); }
            steps[steps.length - 1].t = tIn; steps[steps.length - 1].p = [pIn[0], pIn[1], pIn[2]];
            steps.push({ t: tIn, op: "fly", prop: tag, path: pIn, dt: rollIn / nIn, v: [0, 0, 0], w: [-14, 0, 0], keep: true });
            tBall = tIn + rollIn + 0.02;
          }
          if (airKick) {
            // Crossed in from the side.
            at = add(hit[foot], add(mul(kickDir, 0.1), [0, 0.06, 0]));
            var Tk = Math.max(0.3, Math.min(0.8, hit.t - 0.02)), srcK = add(at, [left ? 4 : -4, 0.9, overhead ? 2 : 3.5]), fk = feedPath(srcK, at, Tk);
            steps[steps.length - 1].t = hit.t - Tk; steps[steps.length - 1].p = srcK;
            steps.push({ t: hit.t - Tk, op: "fly", prop: tag, path: fk.path, dt: fk.dt, v: fk.v, w: [0, 0, 0], keep: true });
          } else steps.push({ t: tBall, op: "pin", prop: tag, p: p0 });
          if (drib) drib.steps.forEach(function (d) { steps.push(d); if (d.by) expect(e.prop, d.t, d.by, d.gap); });
          expect(e.prop, hit.t, foot, sub(hit[foot], at));
          var vk = null, wk = [0, 0, 0], netK = false;
          var lowerK = lowT, passK = /\bpass|\bto a (partner|teammate)|\bcross\b(?! ?court)|switch( the)? play/.test(lowerK) && !/\bshot|shoot|goal|score/.test(lowerK);
          // "Pass, then shoot": the inside-foot kick of the two is the pass.
          if (kicks.length > 1 && /\bpass/.test(lowerK) && kickName) passK = kickName === "inside_foot_kick" && !(kickNo === hits.length - 1 && /\bshot|shoot|goal|score/.test(lowerK));
          if (passK) {
            // A pass goes to a teammate: driven along the ground (or lofted if asked) over the asked distance.
            var pd = spec.distance || (/\bcross\b|switch/.test(lowerK) ? 25 : 12), rk = (physDefs[e.prop] || { rest: 0.11 }).rest;
            var lofted = spec.arc === "lob" || spec.arc === "high" || /\bcross\b|switch|lofted|in the air/.test(lowerK);
            var pT = add(at, [(spec.side || 0) * pd * 0.25, lofted ? 1.4 - rk : 0.05, pd]);
            var rollK = null;
            if (lofted) { var pAngs = [20, 25, 30, 35, 40]; for (var pj = 0; pj < pAngs.length && !vk; pj++) vk = solveAimed(at, pT, pAngs[pj], e.prop, [0, 0, 0]); }
            else {
              // Rolled on the grass: slows evenly and reaches the teammate at about 3 m/s.
              var gdec = 1.1, vEnd = spec.speed === "hard" ? 6 : spec.speed === "soft" ? 1.5 : 3, gv0 = Math.sqrt(vEnd * vEnd + 2 * gdec * pd);
              var gdir = norm(sub([pT[0], 0, pT[2]], [at[0], 0, at[2]])), Tg = (gv0 - vEnd) / gdec; rollK = [];
              for (var gt = 0; gt <= Tg + 1e-6; gt += FLY_DT) { var gp = add(at, mul(gdir, gv0 * gt - 0.5 * gdec * gt * gt)); rollK.push(gp[0], rk, gp[2]); }
              vk = mul(gdir, vEnd);
            }
            spec.applied = { kind: "pass", side: spec.side || 0, distance: pd, arc: lofted ? "high" : "ground", speed: spec.speed, ms: vk ? +len(vk).toFixed(1) : null };
          }
          if (goal && !passK) {
            // Curled: the far corner, starting wide and bending in. Chipped: high under the bar. Driven: low.
            // The goal mouth in the athlete's frame (it faces the athlete): side -1..1, height 0..1 of the opening.
            var sideN = spec.side != null ? spec.side : (spec.curve ? (spec.curve < 0 ? -0.85 : 0.85) : 0.75 * style.mirror);
            var hN = spec.height != null ? spec.height : (spec.arc === "lob" ? 0.85 : 0.4);
            var r0 = (physDefs[e.prop] || { radius: 0.11 }).radius || 0.11;
            var x = sideN * (goal.width / 2 - 0.2 - r0), y = r0 + 0.04 + hN * (goal.height - 0.12 - 2 * r0 - 0.04);
            if (spec.curve) wk = [0, 75 * spec.curve, 0];
            if (spec.spin === "topspin") wk = add(wk, [-30, 0, 0]); else if (spec.spin === "backspin") wk = add(wk, [25, 0, 0]);
            var tgt = goalPoint(goal, x, y, 0.3), cap = 30 * SPEED_CAP[spec.speed || "medium"];
            var angs = ARC_ANGLES[spec.arc] || ARC_ANGLES.normal, cands = [];
            for (var j = 0; j < angs.length; j++) { var c = solveAimed(at, tgt, angs[j], e.prop, wk); if (c) cands.push(c); }
            // Hard shots take the flattest solution under the speed cap, soft ones the slowest.
            cands = cands.filter(function (c) { return len(c) <= Math.max(cap, 12); });
            // From far out nothing that flat reaches: higher, and as hard as a kick goes (a long-range strike).
            if (!cands.length) { [30, 34, 38, 42].forEach(function (an) { var c = solveAimed(at, tgt, an, e.prop, wk); if (c && len(c) <= 33) cands.push(c); }); }
            if (cands.length) vk = spec.speed === "soft" ? cands.reduce(function (a, b) { return len(a) < len(b) ? a : b; }) : cands[0];
            spec.applied = { kind: "goal", side: +sideN.toFixed(2), height: +hN.toFixed(2), curve: spec.curve, speed: spec.speed, arc: spec.arc, ms: vk ? +len(vk).toFixed(1) : null };
            ctx.checks.push({ ok: !!vk, what: "no kick reaches the goal from where the foot meets the ball" });
          }
          if (posts) {
            // Over the bar and between the uprights.
            for (var fa = 30; fa <= 50 && !vk; fa += 2) vk = solveAimed(at, [posts[0] + (spec.side || 0) * 1.5, 5, posts[2]], fa, e.prop, [0, 0, 0]);
            ctx.checks.push({ ok: !!vk, what: "the kick does not clear the bar" });
            spec.applied = { kind: "posts", side: spec.side || 0, ms: vk ? +len(vk).toFixed(1) : null };
          }
          if (!vk && court && !passK) {
            // Over the net and in (foot-tennis sports).
            var overK = courtReturn(at, court, e.prop, [0, 0, 0], (spec.side || 0) * 2);
            if (overK) { vk = overK.v; netK = true; }
            ctx.checks.push({ ok: !!overK, what: "no kick clears the net and lands in" });
            spec.applied = { kind: "court", side: spec.side || 0, ms: vk ? +len(vk).toFixed(1) : null };
          }
          if (!vk) {
            // No goal: the kind of kick the words ask for, over the asked distance.
            var dist = spec.distance || (spec.arc === "lob" ? 25 : 18), ang2 = spec.arc === "lob" ? 38 : spec.arc === "high" ? 28 : spec.arc === "flat" ? 6 : h.angle;
            if (spec.curve) wk = [0, 75 * spec.curve, 0];
            vk = solveAimed(at, [at[0] + (spec.side || 0) * dist * 0.15, (physDefs[e.prop] || { rest: 0.11 }).rest, at[2] + dist], ang2, e.prop, wk);
            if (!vk) { var ka = h.angle * DEG; vk = [0, h.speed * Math.sin(ka), h.speed * Math.cos(ka)]; }
          }
          if (passK && rollK) steps.push({ t: hit.t, op: "fly", prop: tag, path: rollK, dt: FLY_DT, v: vk, w: [0, 0, 0], by: foot });
          else steps.push(Object.assign(flyStep(hit.t, tag, at, vk, e.prop, wk, goal && !passK ? overLine(goal) : null), { by: foot, landed: netK ? "court" : goal && !passK ? "goal" : posts && vk ? "posts" : "" }));
          ctx.checks.push({ ok: hit.t > last * 0.08 && last - hit.t > followThrough(last), what: "the kick's contact is outside the motion" });
          });
        } else if (e.role === "at_feet") {
          var restF = (physDefs[e.prop] || { rest: 0.11 }).rest || 0.11, rF = (physDefs[e.prop] || { radius: 0.11 }).radius || 0.11;
          var dr = /foot_dribble/.test(String(script)) ? footTouches(pr, tag, rF, restF, fwd, last * 0.95, null) : juggling ? juggleSteps(pr, tag, rF, restF, juggling, null) : null, sF = pr.samples[0];
          var atF = dr ? dr.start : [(sF.LeftFoot[0] + sF.RightFoot[0]) / 2, restF, Math.max(sF.LeftFoot[2], sF.RightFoot[2]) + 0.34];
          steps.push({ t: 0, op: "spawn", id: e.prop, tag: tag, p: atF });
          steps.push({ t: 0, op: "pin", prop: tag, p: atF });
          if (dr) dr.steps.forEach(function (d) { steps.push(d); if (d.by) expect(e.prop, d.t, d.by, d.gap); });
        } else if (e.role === "caught") {
          var hC = h.hold === "TwoHandBall" || h.hold === "TwoHandAxis" ? "both" : left ? "left" : "right";
          var cm = catchMoment(pr, script, 0.35, last * 0.9);
          if (cm) catchSteps(cm, tag, e.prop, hC).forEach(function (d) { steps.push(d); });
          ctx.checks.push({ ok: !!cm, what: "the catch has no moment inside the motion" });
        } else if (e.role === "struck" && e.by) {
          var hb = handling(e.by), implTag = null;
          equip.forEach(function (o, k) { if (o.prop === e.by && implTag == null && (o.role === "held" || o.role === "thrown")) implTag = "demo" + k; });
          var useSweet = !!(implTag && pr.samples[0].Sweet), rS = (physDefs[e.prop] || { radius: 0.1 }).radius || 0.1, sc = String(script);
          var key = useSweet ? "Sweet" : e.by === "head" ? "Head" : e.by === "hands" ? "Hands" : (left ? "LeftHand" : "RightHand");
          // Where the ball's centre is relative to the striker at contact, and which way the striker is moving then.
          var off = useSweet ? [0, 0, 0] : key === "Head" ? [0, 0.03, 0.1 + rS] : blocking ? [0, 0.02, rS + 0.04]
            : /forearm_platform/.test(sc) ? [0, rS + 0.06, -0.06] : key === "Hands" ? [0, rS * 0.75, rS * 0.75] : [0, 0, rS + 0.02];
          var sdir = /forearm_platform|overhead_two_hand_set/.test(sc) ? norm([0, 1, 0.5]) : blocking ? [0, 1, 0] : fwd;
          var perLine = strokesByLine(pr, key, sdir, script, root.CogniPack.lineTimes && root.CogniPack.lineTimes[clip], useSweet);
          var shots = perLine || strikePeaks(pr, key, sdir, Math.min(6, countMotions(script, SWINGS)), 0.2);
          // Which stroke each contact is, in the script's order, when the line times could not say.
          if (!shots.strokes && root.CogniPack) { var named = root.CogniPack.motionNames(sc).filter(function (n) { return SWINGS.test(n); }); if (named.length === shots.length) shots.strokes = named; }
          // Overhead strikes (serve, smash, spike) meet the ball high: the fastest forward moment near the top of
          // the swing, not the low follow-through.
          if (perLine) { /* each stroke already has its moment */ }
          else if (shots.length === 1 && /overhead_arm_strike|jumping_overhead_serve|smash|spike/.test(sc + " " + clip) && !/underhand|two_hand/.test(sc + " " + clip) || blocking) {
            var topY = -1, smp = pr.samples, i0 = Math.floor(smp.length * 0.2), i1 = Math.ceil(smp.length * 0.95);
            for (var qi = i0; qi < i1; qi++) topY = Math.max(topY, smp[qi][key][1]);
            var bestO = null, bestV = -1e9;
            for (qi = i0; qi < i1; qi++) { var sv = blocking ? smp[qi][key][1] : dot(smp[qi][key + "V"], fwd); if (smp[qi][key][1] >= topY - 0.4 && sv > bestV) { bestV = sv; bestO = smp[qi]; } }
            if (bestO) shots = [bestO];
          } else if (useSweet) shots = shots.map(function (q) { return inFront(pr, key, sdir, q); });
          // A planned two-handed swing knows its own contacts, and which way the ball leaves (side-on sports: to the side).
          var hitDir = fwd;
          if (useSweet && pr.contacts && pr.contacts.length) {
            shots = pr.contacts.map(function (tc) { return sampleNear(pr, tc); });
            if (!court) hitDir = norm(pr.strike);
          }
          var tag0 = tag;
          shots.forEach(function (sh, shotNo) {
          var tag = tag0 + (shotNo ? "_" + shotNo : ""), tFree = shotNo ? shots[shotNo - 1].t + 0.15 : 0, fwd = hitDir;
          ctx.ids[tag] = e.prop;
          var contact = add(sh[key], off);
          expect(e.prop, sh.t, useSweet ? implTag : key, mul(off, -1), hb.ground);
          var striker = useSweet ? implTag : key;
          var spd = len(sh[key + "V"]);
          if (hb.ground) {
            contact[1] = (physDefs[e.prop] || { rest: 0.03 }).rest + (ctx.cloth ? ctx.cloth.y : 0);
            steps.push({ t: tFree, op: "spawn", id: e.prop, tag: tag, p: contact });
            steps.push({ t: tFree, op: "pin", prop: tag, p: contact });
          } else if (court && shotNo === 0 && ownServe(shots, shotNo, text)) {
            // A serve is the athlete's own toss: up from the free hand, meeting the ball on its way down.
            var free = left ? 1 : -1, sideV = cross([0, 1, 0], fwd), high = contact[1] > 1.5;
            var tossFrom = add(contact, add(mul(sideV, -free * 0.18), [0, high ? -0.85 : 0.08, 0]));
            var tossT = Math.min(high ? 0.85 : 0.45, Math.max(0.3, sh.t));
            var toss = piecewisePath([tossFrom, contact], [tossT]);
            steps.push({ t: Math.max(0, sh.t - tossT), op: "spawn", id: e.prop, tag: tag, p: tossFrom });
            steps.push({ t: Math.max(0, sh.t - tossT), op: "fly", prop: tag, path: toss.path, dt: toss.dt, v: toss.v, w: [0, 0, 0], meet: implTag, keep: true });
          } else if (court) {
            // Fed from the far side; bounces on the near side (table, court) where the sport does.
            var rr = (physDefs[e.prop] || { radius: 0.03 }).radius, base = court.surface ? court.surface.y : (court.groundY || 0);
            var pts = [[contact[0] * 0.4, court.src[1], court.src[2]]], times = court.feedT.slice();
            if (court.bounceZ != null) pts.push([contact[0] * 0.85, base + rr, court.bounceZ]);
            pts.push(contact);
            var feed = piecewisePath(pts, times), T = times.reduce(function (a, b) { return a + b; }, 0);
            var feedAt = Math.max(0, sh.t - T);
            if (sh.t - tFree < T) {   // not enough time before contact: shorten the feed in proportion
              var k2 = Math.max(0.35, sh.t - tFree) / T; times = times.map(function (x) { return x * k2; }); feed = piecewisePath(pts, times); feedAt = Math.max(0, sh.t - times.reduce(function (a, b) { return a + b; }, 0));
            }
            steps.push({ t: feedAt, op: "spawn", id: e.prop, tag: tag, p: pts[0] });
            steps.push({ t: feedAt, op: "fly", prop: tag, path: feed.path, dt: feed.dt, v: feed.v, w: [0, 0, 0], meet: implTag, keep: true });
          } else {
            var lead = Math.max(0.35, Math.min(sh.t - tFree, 0.9)), fa = Math.max(0, sh.t - lead);
            var src = add(add(contact, mul(fwd, 7)), key === "Head" ? [4, 0.4, -2] : [0, 0.4, 0]), fp = feedPath(src, contact, lead);
            steps.push({ t: fa, op: "spawn", id: e.prop, tag: tag, p: src });
            steps.push({ t: fa, op: "fly", prop: tag, path: fp.path, dt: fp.dt, v: fp.v, w: [0, 0, 0], meet: implTag, keep: true });
          }
          // The return.
          var topAxis = cross([0, 1, 0], fwd);   // spin about this axis: + is topspin
          var spinAmt = court ? court.spin : 10;
          var ws = mul(topAxis, style.back ? -spinAmt : style.top || (court && !style.back) ? spinAmt : -spinAmt * 0.5);
          var out = null;
          var stroke = shots.strokes ? shots.strokes[shotNo] || "" : "";
          if (court && court.block && /forearm_platform|overhead_two_hand_set/.test(stroke)) {
            // Up to the setter on this side: along the net (the blocker stands at it, so "toward the net" would be behind
            // them), never closer to the net than the contact, and well above head height: a pass, not a return.
            var along = contact[0] > 0.05 ? -1 : 1;
            var to = [contact[0] + along * 2.5, Math.max(2.4, contact[1] + 0.6), Math.max(contact[2] - 0.2, Math.min(contact[2] + 1.2, court.net.z - 0.8))], up = Math.max(2.5, to[1] - contact[1] + 1.2), G = 9.81;
            var tUp = Math.sqrt(2 * up / G), T = tUp + Math.sqrt(2 * Math.max(0.05, contact[1] + up - to[1]) / G);
            var pass = [(to[0] - contact[0]) / T, G * tUp, (to[2] - contact[2]) / T];
            if (pass) { out = { v: pass, f: flight(contact, pass, e.prop, [0, 0, 0], never, 2.5, []) }; ws = [0, 0, 0]; }
            spec.applied = { kind: "pass", ms: out ? +len(out.v).toFixed(1) : null };
            ctx.checks.push({ ok: !!out, what: "the dig or set has no way up to the setter from this contact point" });
          } else if (court) {
            var half = court.surface ? (court.surface.x1 - 0.08) : court === COURTS.tennis_net ? 3.8 : court === COURTS.volleyball_net ? 4 : 2.6;
            var aimX = spec.side != null ? spec.side * half : -contact[0] * 0.3;
            if (spec.spin === "backspin") ws = mul(topAxis, -spinAmt); else if (spec.spin === "topspin") ws = mul(topAxis, spinAmt); else if (spec.spin === "knuckle" || spec.spin === "none") ws = [0, 0, 0];
            var c2 = Object.assign({}, court);
            if (spec.arc === "lob" || spec.arc === "high") c2 = Object.assign(c2, { angles: [Math.max(court.angles[0], 18), Math.min(70, court.angles[1] + 30)] });
            if (spec.speed === "soft") c2.maxSpeed = court.maxSpeed * 0.6;
            if (spec.distance) c2.land = court.net.z + Math.max(0.5, spec.distance);
            else if (spec.speed === "soft") c2.land = court.net.z + (court.land - court.net.z) * 0.5;
            out = courtReturn(contact, c2, e.prop, ws, aimX);
            // A table tennis serve bounces once on the server's side, then on the far side (the rule).
            if (court.surface && ownServe(shots, shotNo, text)) {
              var sy = court.surface.y + ((physDefs[e.prop] || { radius: 0.02 }).radius || 0.02);
              var own = [aimX * 0.3 + contact[0] * 0.5, sy, (court.surface.z0 + court.net.z) / 2], far = [aimX, sy, (court.net.z + court.surface.z1) / 2 + 0.2];
              var svc = piecewisePath([contact, own, far], [0.3, 0.5]);
              var hN2 = heightAtZ(svc.path, court.net.z);
              if (hN2 != null && hN2 > court.net.h + 0.03) { out = { v: svc.v, f: svc }; ws = [0, 0, 0]; }
            }
            spec.applied = { kind: "court", side: aimX, land: c2.land, spin: spec.spin, arc: spec.arc, ms: out ? +len(out.v).toFixed(1) : null };
            ctx.checks.push({ ok: !!out, what: "no return clears the net and lands in from this contact point" });
          }
          // A putt (or any ground stroke given a distance) rolls and stops where asked: constant rolling
          // deceleration, so the ball comes to rest exactly at the distance (default 4 m for a putt).
          if (ctx.cloth) {
            var cv = { soft: 1.2, medium: 2.6, hard: 4.5, max: 6 }[spec.speed || "medium"], cd = add(fwd, mul(cross([0, 1, 0], fwd), (spec.side || 0) * 0.45));
            out = { f: clothRoll(contact, cd, cv, 0.0286, ctx.cloth, 3) }; ws = [0, 0, 0];
            spec.applied = { kind: "roll", side: spec.side || 0, ms: cv, arc: "ground", speed: spec.speed };
          }
          // Along the ground to a place: a putt, a pass, a croquet stroke. A full golf shot or a shot at goal flies.
          var passG = /\bpass/.test(String(text).toLowerCase()) && !/saucer|lift/.test(String(text).toLowerCase());
          if (!out && hb.ground && (/putt/.test(String(script) + " " + clip) || passG && !goal || spec.distance && (passG || /croquet/.test(e.by)))) {
            var dRoll = spec.distance || (passG ? 10 : 4), decel = 0.65, vArr = passG ? 5 : 0, v0 = Math.sqrt(vArr * vArr + 2 * decel * dRoll), Tr = (v0 - vArr) / decel, rollPath = [];
            var rdir = norm(add(fwd, mul(cross([0, 1, 0], fwd), -(spec.side || 0) * 0.08)));
            for (var ti = 0; ti <= Tr + 1e-6; ti += FLY_DT) { var dd = v0 * ti - 0.5 * decel * ti * ti; var rp = add(contact, mul(rdir, dd)); rollPath.push(rp[0], contact[1], rp[2]); }
            out = { v: [0, 0, 0], f: { path: rollPath, dt: FLY_DT, v: [0, 0, 0] } };
            spec.applied = { kind: "roll", side: spec.side || 0, distance: dRoll, ms: +v0.toFixed(1), arc: "ground", speed: spec.speed };
          }
          // A header at goal: nodded down into a corner.
          if (!out && goal && key === "Head") {
            var hx = (spec.side != null ? spec.side : -0.6) * (goal.width / 2 - 0.4), hy = 0.25 + (spec.height != null ? spec.height : 0.3) * (goal.height - 0.6), hv = null;
            for (var ha = -4; ha <= 30 && !hv; ha += 2) { var hc = solveAimed(contact, goalPoint(goal, hx, hy, 0.3), ha, e.prop, [0, 0, 0]); if (hc && len(hc) < 20) hv = hc; }
            ctx.checks.push({ ok: !!hv, what: "no header reaches the goal from this contact" });
            if (hv) { var hf = flyStep(sh.t, tag, contact, hv, e.prop, [0, 0, 0], overLine(goal)); out = { f: hf }; ws = [0, 0, 0]; }
            spec.applied = { kind: "goal", side: +(hx / (goal.width / 2)).toFixed(2), height: +(hy / goal.height).toFixed(2), curve: 0, speed: spec.speed, arc: "header", ms: hv ? +len(hv).toFixed(1) : null };
          }
          if (!out) {
            // A stick, club or bat: the words (or the planner) place the shot the way they place a kick.
            var right = cross([0, 1, 0], fwd), ground = hb.ground, curl = spec.curve, low = String(text).toLowerCase();
            // Golf's own words for a bending shot: draw and hook turn over toward the golfer's side, fade and slice away.
            if (/^golf/.test(e.by)) { if (/\b(draw|hook)/.test(low)) curl = left ? 0.8 : -0.8; else if (/\b(fade|slice)/.test(low)) curl = left ? -0.8 : 0.8; }
            var maxV = (hb.max || 38) * SPEED_CAP[spec.speed || "medium"] / 0.85, aimed = null, spinS = curl ? add(ws, [0, 75 * curl, 0]) : ws;
            if (goal && useSweet) {
              var gs = spec.side != null ? spec.side : 0.7 * style.mirror, gh = spec.height != null ? spec.height : spec.arc === "flat" ? 0.1 : 0.55, rg = (physDefs[e.prop] || { radius: 0.04 }).radius || 0.04;
              var gx = gs * (goal.width / 2 - 0.12 - rg), gy = rg + 0.03 + gh * (goal.height - 0.16 - 2 * rg), gT = goalPoint(goal, gx, gy, 0.3);
              for (var ga = contact[1] > 1 ? -14 : 0.5; ga <= 40 && !aimed; ga += 0.5) { var gv = solveAimed(contact, gT, ga, e.prop, [0, 0, 0]); if (gv && len(gv) <= maxV * (spec.speed === "soft" ? 0.8 : 1)) aimed = gv; }
              ctx.checks.push({ ok: !!aimed, what: "no shot reaches the goal from where the stick meets the ball" });
              if (aimed) { out = { f: flyStep(sh.t, tag, contact, aimed, e.prop, [0, 0, 0], overLine(goal)) }; ws = [0, 0, 0]; spec.applied = { kind: "goal", side: +gs.toFixed(2), height: +gh.toFixed(2), curve: 0, speed: spec.speed, arc: spec.arc, ms: +len(aimed).toFixed(1) }; }
            } else if (spec.distance) {
              var dT = add(add([contact[0], (physDefs[e.prop] || { rest: 0.04 }).rest || 0.04, contact[2]], mul(fwd, spec.distance)), mul(right, (spec.side || 0) * spec.distance * 0.15));
              var dA = spec.arc === "flat" ? [6, 9, 12, 15, 18] : spec.arc === "high" ? [30, 35, 40] : spec.arc === "lob" ? [42, 47, 52] : [hb.elev || 12, 15, 20, 25, 30, 35, 40];
              for (var di = 0; di < dA.length && !aimed; di++) { var dV = solveAimed(contact, dT, dA[di], e.prop, spinS); if (dV && len(dV) <= Math.max(maxV, 20) * 1.35) aimed = dV; }
              ctx.checks.push({ ok: !!aimed, what: "no shot carries " + spec.distance.toFixed(0) + " m from this contact" });
              if (aimed) { out = { f: flight(contact, aimed, e.prop, spinS, never, 7, []) }; ws = spinS; spec.applied = { kind: "carry", side: spec.side || 0, distance: spec.distance, curve: curl, speed: spec.speed, arc: spec.arc, ms: +len(aimed).toFixed(1) }; }
            }
          }
          if (out) steps.push({ t: sh.t, op: "fly", prop: tag, path: out.f.path, dt: out.f.dt, v: out.f.v, w: ws, by: striker, landed: court ? "court" : goal ? "goal" : "" });
          else {
            var sp = Math.max(hb.min || 14, Math.min(hb.max || 38, spd * (hb.gain || 1.3) * 1.6)), elD = hb.elev || 8;
            sp *= SPEED_CAP[spec.speed || "medium"] / 0.85;
            if (/home ?run/.test(low)) { elD = 30; sp = maxV; }
            else if (ground && passG) { elD = 0; sp *= 0.6; }
            else if (spec.height != null && spec.height <= 0.1) elD = ground ? 0 : -6;
            else if (spec.arc === "flat") elD = Math.min(elD, 6); else if (spec.arc === "high" || /fly ball|pop ?up|\bsix\b/.test(low)) elD += 14; else if (spec.arc === "lob") elD += 26;
            // Pulled or pushed to a side; a bending ball starts on the other side of its line and comes back.
            var yawA = ((spec.side || 0) * 16 - (curl || 0) * 7) * DEG, el = elD * DEG, dirS = norm(add(mul(fwd, Math.cos(yawA)), mul(right, Math.sin(yawA))));
            if (curl) ws = spinS;
            spec.applied = { kind: "free", side: spec.side || 0, curve: curl, speed: spec.speed, arc: spec.arc, ms: +sp.toFixed(1), angle: elD };
            var vOut = add(mul(dirS, sp * Math.cos(el)), [0, sp * Math.sin(el), 0]);
            if (frontWall) { vOut[1] = Math.max(vOut[1], 1.5); ws = [0, 0, 0]; }
            var fo = flight(contact, vOut, e.prop, ws, frontWall ? function (p) { return p[2] > frontWall - 0.1; } : never, 3, ctx.surface ? [ctx.surface] : []);
            steps.push({ t: sh.t, op: "fly", prop: tag, path: fo.path, dt: fo.dt, v: fo.v, w: ws, by: striker, landed: frontWall ? "wall" : "" });
          }
          ctx.checks.push({ ok: sh.t > last * 0.04 && last - sh.t > followThrough(last), what: "the strike's contact is outside the swing" });
          });
        }
      });
      ctx.self = (/\b(juggl|keepie|toss to (your|him|her|them)sel)/.test(lowT) || names0.indexOf("juggle_ball") >= 0) && !names0.some(function (n) { return /_kick$/.test(n); });
      ctx.open = inPool || ctx.self || equip.some(function (e) { return /_bat$|hurley/.test(e.by || ""); });
      if (!inPool) receive(steps, ctx, equip);
      // Steps run in time order (stable: same-time steps keep their written order).
      steps = steps.map(function (st, i) { return [st, i]; }).sort(function (a, b) { return a[0].t - b[0].t || a[1] - b[1]; }).map(function (x) { return x[0]; });
      var plan = { clip: clip, demo: true, isolate: true, home: equip.length > 0, steps: steps };
      if (dress) { plan.feet = dress.feet; plan.top = dress.top; plan.bottom = dress.bottom; plan.toes = dress.toes; }
      // Opponents the words name: a keeper in the goal a shot is aimed at; a defender in front of the athlete.
      opponents(ctx, String(asked || text || "").toLowerCase(), goal, pr, steps, kit);
      // The receivers are people: each waits ready and catches as the ball arrives (in place of the standing dummy).
      if (ctx.crew && ctx.crew.length) { var figs = crewFigures(ctx.crew); if (figs.length) { plan.figures = figs; var gone = ctx.crew.map(function (c) { return c.tag; }); plan.steps = steps = steps.filter(function (s) { return !(s.op === "station" && gone.indexOf(s.tag) >= 0); }); } }
      if (worn) { plan.gear = worn.gear; plan.home = true; }
      // The court, pitch or floor the sport is played on, laid out from where its net, goal or plate stands.
      if (root.CogniGear && !inPool) {
        var stood = {}, c0 = pr.contacts && pr.contacts.length && pr.contacts[0], q0 = c0 && sampleNear(pr, c0), hitP = q0 && q0.Sweet || kit && kit.sport === "kickball" && shotQ && shotQ.RightFoot;
        steps.forEach(function (s) { if (s.op === "station") stood[s.tag] = { p: s.p, yaw: s.yaw }; });
        var laid = root.CogniGear.playedOn(kit && kit.sport || "", wears, stood, { samples: pr.samples, script: String(script), words: String(text || "").toLowerCase(), ring: worn && worn.ring, reach: ctx.targets.reduce(function (m, t) { return Math.max(m, t.p[2]); }, 0), hit: hitP ? { p: [hitP[0], hitP[2]], dir: q0 && swing ? [strikeDir[0], strikeDir[2]] : [0, 1] } : null });
        if (laid) { plan.gear = (plan.gear || []).filter(function (g) { return !/^(lawn|street|parquet|sand|hall|court|wheel_court)$/.test(g.id); }).concat({ id: laid.id, parts: laid.parts }); plan.home = true; ctx.ground = laid.kind;
          // The athlete (start, shot, end) and the target stand on the court or pitch laid for them, never off its edge.
          var pads = laid.parts.filter(function (d) { return d.sh === "box" && d.on === "world" && Math.min(d.s[0], d.s[2]) > 0.8 && Math.max(d.s[0], d.s[2]) > 2 && d.s[1] <= 0.05; });
          var onPad = function (x, z) { return pads.some(function (d) { var y = (d.r ? d.r[1] : 0) * DEG, dx = x - d.p[0], dz = z - d.p[2], u = dx * Math.cos(y) - dz * Math.sin(y), v = dx * Math.sin(y) + dz * Math.cos(y); return Math.abs(u) <= d.s[0] / 2 + 0.3 && Math.abs(v) <= d.s[2] / 2 + 0.3; }); };
          if (pads.length) {
            var standAt = [pr.samples[0].Pelvis, pr.samples[pr.samples.length - 1].Pelvis].concat(shotQ ? [shotQ.Pelvis] : []);
            var offAt = standAt.filter(function (q) { return !onPad(q[0], q[2]); })[0];
            ctx.checks.push({ ok: !offAt, what: "the athlete stands off the " + laid.kind.replace(/_/g, " ") + (offAt ? " at (" + offAt[0].toFixed(1) + ", " + offAt[2].toFixed(1) + ")" : "") });
            // A station that is its own playing surface (a bowling lane, a curling sheet) carries its target: not a laid pad.
            var ownSurface = steps.some(function (x) { return x.op === "station" && /_lane$|_sheet$|_alley$|skittle|_table$/.test(x.id); });
            var offT = ownSurface ? null : ctx.targets.filter(function (t) { return !onPad(t.p[0], t.p[2]); })[0];
            ctx.checks.push({ ok: !offT, what: "the target stands off the " + laid.kind.replace(/_/g, " ") });
          }
        }
      }
      if (lift) { plan.lift = lift; plan.liftDt = LIFT_DT; if (slide) plan.slide = slide; if (worn && worn.sway) plan.sway = worn.sway; }
      // The view: the words' own ("side view"), else one that shows the athlete and what the drill is aimed at.
      if (ctx.targets.length) {
        var tg = ctx.targets[0], bz = shotQ ? (dunk ? sampleNear(pr, dunk.t) : shotQ).Pelvis : [0, 0, 0], viewAsked = /\b(front|side|back|rear|behind) (view|angle|on)\b|from (the )?(front|side|back|behind)/.test(lowT);
        var b0 = pr.samples[0].Pelvis, b1 = pr.samples[pr.samples.length - 1].Pelvis;
        // Posts 22 m away look the same size as posts half as far and half as big: framing those keeps the kicker large.
        var tx = tg.p[0] - b1[0], tz = tg.p[2] - b1[2], near = Math.min(1, 11 / Math.max(1, Math.hypot(tx, tz)));
        plan.look = [b1[0] + tx * near, b1[2] + tz * near, tg.person ? Math.max(1.1, tg.half * near) : tg.half * near, tg.h * near, bz[0], bz[2], b0[0], b0[2], b1[0], b1[2]]; plan.lookLeft = left;
        plan.askedView = viewAsked;
        // A receiver far down the field is only in the picture seen from behind the athlete: from the side, the far end of
        // the throw lies outside the view however the near end is framed.
        var farP = ctx.targets.filter(function (t) { return t.person; }).reduce(function (m, t) { return Math.max(m, Math.hypot(t.p[0] - b1[0], t.p[2] - b1[2])); }, 0);
        if (farP > 16 && !viewAsked) { plan.look = null; plan.shot = [10, 5.2, 0.2, 0, 1.2]; plan.downfield = true; }
      }
      // On a wall the climber is only seen from behind.
      else if (kit && kit.wear.indexOf("climbing_wall") >= 0 && !/\b(front|side|back|rear|behind) (view|angle|on)\b|from (the )?(front|side|back|behind)/.test(lowT)) {
        var cq = pr.samples[0].Pelvis; plan.look = [cq[0], cq[2] + 1, 0.7, 2.4, cq[0], cq[2], cq[0], cq[2], cq[0], cq[2]]; plan.lookLeft = left; plan.askedView = false;
      }
      else if (!/\b(front|side|back|rear|behind) (view|angle|on)\b|from (the )?(front|side|back|behind)/.test(lowT)) {
        // Played over a net: seen from behind the player, net and all. Otherwise the kit's own best view.
        var netAt = equip.filter(function (e) { return e.role === "station" && COURTS[e.prop]; })[0], sh = kit && SHOTS.filter(function (v) { return v[0].test(kit.wear.join(" ") + " " + kit.sport); })[0];
        if (netAt) { var np = (STATION_PLACE[netAt.prop] || { p: [0, 0, 6] }).p, nq = pr.samples[0].Pelvis; plan.look = [np[0], np[2], Math.min(1.6, COURTS[netAt.prop].net.h), COURTS[netAt.prop].net.h, nq[0], nq[2], nq[0], nq[2], nq[0], nq[2]]; plan.lookLeft = left; }
        else if (sh) { plan.shot = sh[1]; plan.lookLeft = left; }
      }
      // Nothing moves but the hands: seen from close by.
      if (!plan.askedView && !plan.look && String(script).split("\n").every(function (l) { return !l.trim() || /^\s*(stand\b[^+]*\+\s*)?((ready_arms|hands_up_ready|point)\b[^+]*\+\s*)?hands?\(/.test(l); })) plan.shot = [178, 1.6, 0.3];
      return secondPerson({ asked: String(asked || text || "").toLowerCase(), partnerScript: more.partner, plan: plan, ctx: ctx, pr: pr, script: script, clip: clip, sport: kit && kit.sport || "", wears: wears, words: String(text || "").toLowerCase(), left: left, impl: impl, swing: swing, equip: equip, dress: dress, pointed: /foil|epee|sabre|sword/.test(impl || "") })
        .catch(function (e) { console.warn("[CogniEngine] second person:", e); return null; }).then(function (figs) {
      if (figs && figs.length) { plan.figures = figs; steps = plan.steps; }
      if (root.CogniTestShot) { plan.look = null; plan.shot = root.CogniTestShot; }   // close-ups for the photo tests
      var report = validate(plan, ctx);
      report.ground = ctx.ground || null;
      if (worn) worn.missing.forEach(function (m) { report.issues.push("no gear for " + m); });
      if (kit) kit.dropped.forEach(function (m) { report.issues.push("the " + m.replace(/_/g, " ") + " is left out: these moves are not done on it"); });
      report.issues = report.issues.concat(sceneIssues(plan, ctx, pr, equip, clip));
      missingSkills(text, script).forEach(function (w) { report.issues.push("the words say \u201c" + w + "\u201d but the motion has none"); });
      report.ok = !report.issues.length;
      if (!report.ok) console.warn("[CogniEngine] plan check:", report.issues);
      // The loop lasts until the last ball has landed (and been caught): a 60 m huck flies longer than the throw takes.
      var landAt = 0;
      plan.steps.forEach(function (x) { if (x.op === "fly" && x.path && !x.keep) landAt = Math.max(landAt, x.t + (x.path.length / 3) * (x.dt || 1 / 60)); });
      (ctx.crew || []).forEach(function (c) { landAt = Math.max(landAt, (c.arrive || 0) + 0.5); });
      var tail = Math.min(5, landAt + 0.6 - last);
      if (tail > 0.15 && root.CogniPack.extendClip && unity) { var longer = root.CogniPack.extendClip(clip, tail); if (longer) { send("LoadLibrary", JSON.stringify({ clips: [longer] })); plan.tail = +tail.toFixed(2); } }
      emit("planned", { plan: plan, validation: report, twoHanded: two, trajectory: spec });
      emit("validation", report);
      return exec(plan);
      });
    });
  }

  root.CogniEngine = {
    attach: attach, on: on, query: query, exec: exec, state: state, probe: probe,
    use: use, grab: grab, shoot: shoot, setup: setup, demo: demo,
    simulate: simulate, solveAtAngle: solveAtAngle, solveForEntry: solveForEntry, entryAngle: entryAngle, solveAimed: solveAimed,
    courtReturn: courtReturn, shotStyle: shotStyle, validate: validate, missingSkills: missingSkills, choosePlan: choosePlan, COURTS: COURTS, trajectorySpec: trajectorySpec,
    HANDLING: HANDLING, STATION_MOVES: STATION_MOVES
  };
})(typeof self !== "undefined" ? self : this);
