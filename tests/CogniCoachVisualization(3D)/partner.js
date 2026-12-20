/* The second person in a drill. "Two people fencing", "spar with a partner", "a tennis rally", "dance with a partner":
   says when somebody else belongs in the scene, what they do in answer to the athlete (line by line of the athlete's own
   script, so every edit keeps them together), and fits their motion to the athlete's clock. Where they stand is worked
   out by the engine from how far both really reach. */
(function (root) {
  "use strict";
  var WHO = "people|persons?|players?|athletes?|fencers?|boxers?|fighters?|wrestlers?|judokas?|men|women|man|woman|kids?|children|guys?|girls?|boys?|friends?|teammates?|partners?|dancers?|opponents?|swordsmen|duell?ists?|sumo|students?|competitors?|rivals?|runners?|swimmers?|skaters?|teams?|gymnasts?|cheerleaders?|buddies|guys|girls|martial artists?|humans|figures|characters";
  var NUM = { two: 2, "2": 2, both: 2, pair: 2, couple: 2, three: 3, "3": 3, trio: 3, four: 4, "4": 4 };
  var COUNT = new RegExp("\\b(two|2|both|three|3|four|4|(?:a )?(?:pair|couple|trio) of)\\s+(?:[a-z-]+\\s+){0,2}?(?:" + WHO + ")\\b");
  var WITH = /\b(partner|partners|partnered|sparring|spar|spars|versus|vs|each other|one another|duel|duell?ing|bout|training buddy|in pairs|pairs|face off against|head to head|one[- ]on[- ]one|1 ?v ?1|1 ?on ?1|doubles partner|tandem|side by side with)\b|\b(with|against|and) (?:a|an|another|my|his|her|their|your|the) (?:[a-z]+ )?(?:opponent|fencer|boxer|fighter|wrestler|person|player|friend|teammate|attacker|challenger|rival|coach|dancer|swordsman)\b|\b(fencers|boxers|wrestlers|judokas|fighters|dancers|duell?ists)\b|\b(rally|rallying|playing catch|play catch|back and forth (?:with|between|to))\b/;
  var ALONE = /\b(solo|alone|by (?:my|your|him|her|them)sel(?:f|ves)|without (?:a |an |any )?(?:partner|opponent)|no (?:partner|opponent)|imaginary|imagine (?:a|an|your)|shadow ?(?:box|fenc|spar)|one person|single person|wall rally|against (?:a|the) wall)\b/;
  // -> how many people, or 0 when the words are about one
  function wanted(words) {
    var t = String(words || "").toLowerCase();
    if (ALONE.test(t)) return 0;
    var m = COUNT.exec(t);
    if (m) { var k = m[1].replace(/^a /, "").replace(/ of$/, ""); return /hands|feet|sets|reps|steps/.test(m[0]) ? 0 : NUM[k] || 2; }
    return WITH.test(t) ? 2 : 0;
  }

  // ------------------------------------------------------------------------------------------------ what they do back
  // Each rule: the athlete's move -> the other's. $t: the same number of times. First match wins.
  var FENCE = [[/salute/, "fencing_salute"], [/^en_garde|wheelchair_fencing_ready/, "en_garde(hold=$h)"], [/advance/, "fencing_retreat(times=$t)"], [/retreat/, "fencing_advance(times=$t)"], [/balestra/, "fencing_retreat(times=1)"],
    [/head_cut/, "sabre_parry_five"], [/flank_cut|fleche|wheelchair_fencing_lunge/, "fencing_parry_six"], [/lunge|counter_attack|beat_attack|wrist_hit|disengage/, "fencing_parry_four"], [/parry|duck/, "fencing_lunge"], [/./, "en_garde(hold=$h)"]];
  var STRIKE = [[/^jab$|karate_lunge_punch|punch_kata|front_kick|teep|side_kick|straight_leg/, "fighting_stance + parry"], [/cross$|overhand|reverse_punch|two_fist|palm_combo/, "fighting_stance + guard + slip"], [/^hook$|turning_kick|spinning|crescent|tornado|hook_kick|head|axe_kick|capoeira_(meia|martelo)|roundhouse/, "roll_under + guard"],
    [/uppercut|body_hook|low_kick|knee|elbow/, "fighting_stance + guard(hold=$h)"], [/slip|parry|block|roll_under|bob_and_weave|dodge/, "fighting_stance + guard + cross"], [/./, "fighting_stance + guard(hold=$h)"]];
  var KARATE = [[/low_block/, "karate_reverse_punch"], [/block|knife_hand/, "karate_lunge_punch"], [/low_kick/, "karate_low_block"], [/punch/, "karate_outside_block"], [/kick/, "karate_rising_block"], [/./, "fighting_stance + guard(hold=$h)"]];
  var KENDO = [[/kamae/, "kendo_kamae"], [/suburi/, "kendo_kamae"], [/strike|tsuki|cut/, "kendo_kamae"], [/./, "kendo_kamae"]];
  var GRAPPLE = [[/double_leg|single_leg|level_change|penetration|form_tackle|stance_shot/, "sprawl"], [/sprawl/, "level_change_shot"], [/clinch|knee/, "clinch_hold"], [/osoto|uchi_mata|hip_throw|shoulder_throw|foot_sweep|suplex|tomoe/, "back_breakfall"],
    [/ground_and_pound|mount|side_control|guard_pass/, "closed_guard"], [/arm_drag|snap_down/, "grappling_stance(hold=$h)"], [/./, "grappling_stance(hold=$h)"]];
  var SUMO = [[/tachiai|charge/, "sumo_tachiai"], [/tsuppari/, "sumo_tsuppari(times=$t)"], [/suriashi/, "sumo_suriashi(times=$t)"], [/stomp/, "shiko_stomp"], [/clinch/, "clinch_hold"], [/./, "low_crouch(hold=$h)"]];
  var BLADE = [[/block|parry/, "sword_diagonal_cut"], [/./, "fighting_stance + guard(hold=$h)"]];
  var ARMW = [[/./, "arm_wrestle_hold"]];
  // sport -> rules, how close they come (gap: metres of air left at the closest moment; less than nothing: they touch)
  var DUELS = [
    [/fencing|sabre|epee|foil/, { rules: FENCE, gap: 0.02, name: "fence" }], [/kendo|naginata/, { rules: KENDO, gap: 0.05, name: "kendo" }], [/karate/, { rules: KARATE, gap: 0.05, name: "strike" }],
    [/boxing|muay|mma|taekwondo|savate|kung_fu|capoeira|lethwei|sanda|krav|self_defen|jeet|wushu/, { rules: STRIKE, gap: 0.05, name: "strike" }],
    [/judo|wrestling|bjj|jiu|sambo|grappl|aikido|pankration/, { rules: GRAPPLE, gap: -0.08, name: "grapple" }], [/sumo/, { rules: SUMO, gap: -0.06, name: "sumo" }], [/escrima|arnis|sword|kenjutsu|iaido/, { rules: BLADE, gap: 0.1, name: "blade" }]
  ];
  var DUEL_MOVES = [[/^(en_garde|fencing_|sabre_|epee_)/, "fencing"], [/^kendo_/, "kendo"], [/^karate_/, "karate"], [/^(jab|cross|hook|uppercut|boxing_|body_hook|overhand_punch|slip|roll_under|bob_and_weave|roundhouse_kick|low_kick|teep_kick|turning_kick)/, "boxing"], [/^(judo_|wrestling_|bjj_|grappling_|clinch_hold|sprawl|double_leg)/, "wrestling"], [/^sumo_/, "sumo"]];
  function duelFor(sport, names) {
    var i; for (i = 0; i < DUELS.length; i++) if (DUELS[i][0].test(sport || "")) return DUELS[i][1];
    for (i = 0; i < DUEL_MOVES.length; i++) if (names.some(function (n) { return DUEL_MOVES[i][0].test(n); })) return duelFor(DUEL_MOVES[i][1], []);
    return null;
  }
  var NEUTRAL = /^(stand|stance|ready_arms|arms_hang|fighting_stance)$/;
  // What the other does in each line of the athlete's. lines: plan.lines; script: the athlete's, for the number of times.
  function answer(rules, lines, script) {
    var raw = String(script || "").replace(/;/g, "\n").split(/\n/), out = [];
    lines.forEach(function (l) {
      var names = Object.keys(l.parts || {}).map(function (k) { return l.parts[k]; }), lead = null, rule = null;
      for (var r = 0; r < rules.length - 1 && !rule; r++) for (var n = 0; n < names.length; n++) if (rules[r][0].test(names[n])) { rule = rules[r]; lead = names[n]; break; }
      rule = rule || rules[rules.length - 1];
      var tm = /times\s*=\s*(\d+)/.exec(raw[(l.line || 1) - 1] || ""), t = tm ? +tm[1] : /\bx\s*(\d+)\s*$/.test(raw[(l.line || 1) - 1] || "") ? +/x\s*(\d+)\s*$/.exec(raw[l.line - 1])[1] : 1;
      // "jab x2" is answered twice; a held pose is held for as long as it takes
      var rep = /\bx\s*(\d+)\s*$/.exec(raw[(l.line || 1) - 1] || ""), s = rule[1];
      out.push(s.replace("$t", t).replace("$h", Math.max(0.3, Math.min(3, +l.seconds || 1)).toFixed(2)) + (rep && !/\$[th]/.test(s) ? " x" + Math.min(6, +rep[1]) : ""));
    });
    return out;
  }

  // The planner's own idea of the partner is played, but nobody answers an attack with the same attack at the same moment
  // (a copy of the athlete's script is the usual slip): those lines get the real answer. Another number of lines: all do.
  var SAME_OK = /salute|en_garde|kamae|guard|stance|stand|clinch|grip|bounce|footwork|tachiai|tsuppari|shiko|arm_wrestle|ready_arms|step/;
  function agreed(partner, script, rules, lines) {
    var own = answer(rules, lines, script), a = String(script || "").split("\n").filter(function (l) { return l.trim() && l.trim() !== "loop"; }), b = String(partner || "").split("\n").filter(function (l) { return l.trim() && l.trim() !== "loop"; });
    if (b.length !== own.length || a.length !== own.length) return own.join("\n");
    function moves(l) { return (l.replace(/\([^)]*\)/g, "").match(/[a-z_][a-z0-9_]{2,}/g) || []).filter(function (m) { return !SAME_OK.test(m) && !/^hands?$/.test(m); }); }
    return b.map(function (l, i) { var m = moves(a[i]); return moves(l).some(function (x) { return m.indexOf(x) >= 0; }) ? own[i] : l; }).join("\n");
  }

  // ------------------------------------------------------------------------------------------------ the same clock
  var JOINTS = ["hip", "spine", "neck", "lefthip", "righthip", "leftknee", "rightknee", "leftshoulder", "rightshoulder", "leftelbow", "rightelbow"];
  function between(a, b, u) {
    if (u < 1e-4 || a === b) return a;
    var f = {};
    function mix(k) { var x = +a[k] || 0, y = +b[k] || 0; f[k] = x + (((y - x + 540) % 360) - 180) * u; }
    JOINTS.forEach(function (j) { mix(j + "x"); mix(j + "y"); mix(j + "z"); });
    mix("positionx"); mix("positiony"); mix("positionz"); f.rooty = (+a.rooty || 0) * (1 - u) + (+b.rooty || 0) * u;
    return f;
  }
  // at: pairs of [time on the athlete's clock, time in the other's own clip], in order. Between them time runs evenly.
  function warp(frames, fps, at, seconds) {
    var n = Math.max(2, Math.round(seconds * fps) + 1), out = [], last = frames.length - 1;
    for (var i = 0; i < n; i++) {
      var t = i / fps, k = 0, s;
      while (k < at.length - 1 && at[k + 1][0] <= t) k++;
      if (t <= at[0][0]) s = at[0][1] - (at[0][0] - t);
      else if (k >= at.length - 1) s = at[k][1] + (t - at[k][0]);
      else s = at[k][1] + (t - at[k][0]) * (at[k + 1][1] - at[k][1]) / Math.max(1e-3, at[k + 1][0] - at[k][0]);
      s = Math.max(0, Math.min(last, s * fps)); var a = Math.floor(s);
      out.push(between(frames[a], frames[Math.min(last, a + 1)], s - a));
    }
    return out;
  }
  // Line k of the answer runs while line k of the athlete's does. A short answer is done at its own pace (a parry is quick)
  // and held; a long one is hurried, never by more than it can stand.
  function lineClock(mine, theirs, react) {
    var at = [[0, 0]], a = 0, b = 0;
    for (var i = 0; i < Math.min(mine.length, theirs.length); i++) {
      var da = +mine[i].seconds || 0, db = +theirs[i].seconds || 0, wait = i > 0 || da > db * 1.2 ? Math.min(react || 0, Math.max(0, da - db * 0.7)) : 0;
      if (wait > 0.02) at.push([a + wait, b]);
      var run = Math.min(da - wait, db * 1.35);
      at.push([a + wait + run, b + db]); a += da; b += db;
      if (a - at[at.length - 1][0] > 0.02) at.push([a, b]);
    }
    return at;
  }
  // Net games: the stroke the other player feeds the ball with.
  var STROKE = [[/^table_tennis/, "table_tennis_loop"], [/^pickleball/, "pickleball_dink"], [/^(tennis|padel|platform|paddle|beach_tennis|real_tennis|wheelchair_tennis|badminton|crossminton)/, "forehand_swing"], [/volleyball|fistball|throwball/, "overhead_two_hand_set"]];
  function strokeFor(sport) { for (var i = 0; i < STROKE.length; i++) if (STROKE[i][0].test(sport || "")) return STROKE[i][1]; return null; }
  var FACING = /\b(facing|face to face|opposite|mirror|mirroring|waltz|salsa|tango|danc|hold(?:ing)? hands|high[- ]?five|clap|patty|partner (?:squat|sit|stretch))/;
  root.CogniPartner = { wanted: wanted, duelFor: duelFor, answer: answer, agreed: agreed, warp: warp, lineClock: lineClock, strokeFor: strokeFor, FACING: FACING, NEUTRAL: NEUTRAL, rules: { fence: FENCE, strike: STRIKE, karate: KARATE, kendo: KENDO, grapple: GRAPPLE, sumo: SUMO, blade: BLADE } };
})(typeof self !== "undefined" ? self : this);
