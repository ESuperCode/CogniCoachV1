// Moves of their own for sports that were filled up with general training moves (most played first). Each motion is a
// real skill of the sport; the drills under it put them in the order they are played.
import { F, H2, T, A, L, B, N, GND, AIR, act, cyc, alt, hold, on } from "./kit.mjs";
import { more } from "./registry.mjs";

// ---- paintball: behind a bunker, low, quick
const kneelR = (drop = 0.44) => ({ lf: [-0.13, 0, 0.34, 10], rf: [0.15, 0.06, -0.36, 10], drop });
const ready = { rh: [0.2, 0.22, 0.22, "out"], lh: [0.06, 0.26, 0.46, "down"] };
const aimAt = (dx = 0) => ({ rh: [0.2 + dx, 0.42, 0.16, "out"], lh: [0.08 + dx, 0.43, 0.48, "down"] });
act("paintball_bunker_peek", "Paintball bunker peek: kneeling tight behind the bunker with the marker ready, lean out to the side, aim and fire, and tuck back in behind cover.",
  [0, GND(), kneelR(), ready, T(12, 0, 0, 0)],
  [0.6, kneelR(), aimAt(0.16), T(8, 0, 20, -4, 0, -14)],
  [1.0, kneelR(), aimAt(0.17), T(8, 0, 21, -4, 0, -14)],
  [1.4, kneelR(), aimAt(0.16), T(8, 0, 20, -4, 0, -14)],
  [2.0, kneelR(), ready, T(12, 0, 0, 0)]);
// The snake (army) crawl: flat on the belly, marker cradled in the elbows, one elbow forward and the other side's knee up.
alt("paintball_snake_crawl", "Paintball snake crawl: flat on the belly with the marker cradled across the forearms, pull forward on one elbow while the other side's knee draws up along the ground and pushes.", 1.3,
  [0, { body: B(86, 0, 0, 0, 0) }, { right_arm: A(150, 30, -20, 70), left_arm: A(118, 36, -20, 80), right_leg: L(12, 0, 6, 10), left_leg: L(52, -80, 0, 95) }, T(-14, 0, 0, -34)],
  [0.32, { body: B(86, 0, 4, 0, 0) }, { right_arm: A(126, 33, -20, 75), left_arm: A(138, 33, -20, 75), right_leg: L(28, -60, 0, 50), left_leg: L(30, -70, 0, 50) }, T(-14, 0, 0, -34)]);
act("paintball_pod_reload", "Paintball reload: marker held up in the front hand, the other hand reaches back to the pod pack on the hip, pulls a pod, flips the lid and pours the paint into the hopper on top of the marker.",
  [0, GND(), F(0.16, 0.06, 0.16, -0.06, 0.08), ready, T(6)],
  [0.45, { rh: [0.24, -0.08, -0.2, "back"], lh: [0.02, 0.3, 0.4, "down"] }, T(10, -20, 0, 0, -20)],
  [0.8, { rh: [0.22, -0.06, -0.18, "back"], lh: [0.02, 0.3, 0.4, "down"] }, T(10, -18, 0, 0, -18)],
  [1.3, { rh: [0.06, 0.62, 0.3, "out"], lh: [0.0, 0.36, 0.38, "down"] }, T(6, 0, 0, 18)],
  [1.9, { rh: [0.04, 0.66, 0.32, "out"], lh: [0.0, 0.36, 0.38, "down"] }, T(6, 0, 0, 20)],
  [2.4, ready, T(6)]);
more("paintball", `bunker peek: paintball_bunker_peek; peek the other side: paintball_bunker_peek(side=left); snake crawl: paintball_snake_crawl(times=3); reload: paintball_pod_reload; reload and peek: paintball_pod_reload | paintball_bunker_peek; slide into the bunker: run(pace=sprint, times=2) | knee_slide | paintball_bunker_peek; crawl and shoot: paintball_snake_crawl(times=2) | prone_aim(hold=1); bump to the next bunker: paintball_bunker_peek | run(pace=sprint, times=2) | paintball_bunker_peek(side=left); snap shot from the knee: kneeling_aim(hold=0.5) | paintball_bunker_peek; break off the start: run(pace=sprint, times=3) | knee_slide | kneeling_aim(hold=1)`);

// ---- scuba, snorkelling, spearfishing: lying in the water (as flutter_kick: body pitched to the horizontal, afloat)
const flat = (turn = 0, roll = 0) => ({ body: B(84, turn, roll, 0, 1) });
const tucked = { right_arm: A(84, 14, 0, 132), left_arm: A(84, 14, 0, 132) };
// The frog kick: the diver's kick, slow and silt-free. Knees out and up behind, feet turned out, then the fins sweep
// round and together, and a glide.
cyc("scuba_frog_kick", "Scuba frog kick: horizontal and still in the water with the hands tucked in, draw the knees out and the fins up behind, turn the feet out, sweep the fins round and together, then glide.", 1.6,
  [0, flat(), tucked, { right_leg: L(10, 0, 0, 8), left_leg: L(10, 0, 0, 8) }, T(-4, 0, 0, -30)],
  [0.45, { right_leg: L(38, 70, -30, 105), left_leg: L(38, 70, -30, 105) }],
  [0.8, { right_leg: L(30, 60, -40, 40), left_leg: L(30, 60, -40, 40) }],
  [1.05, { right_leg: L(10, 10, 0, 8), left_leg: L(10, 10, 0, 8) }]);
// Skills done kneeling on the bottom of the pool in training.
const kneel2 = { rf: [0.12, 0.06, -0.36, 4], lf: [-0.12, 0.06, -0.36, 4], drop: 0.46 };
act("scuba_mask_clear", "Scuba mask clearing: kneeling on the bottom, press the top of the mask to the forehead with one hand, tilt the head back and breathe out through the nose until the water is out, then look forward again.",
  [0, GND(), kneel2, { rh: [0.16, 0.1, 0.24, "out"], lh: [-0.16, 0.1, 0.24, "out"] }, T(4)],
  [0.6, { rh: [0.03, 0.64, 0.16, "out"], lh: [-0.16, 0.1, 0.24, "out"] }, T(2, 0, 0, -6)],
  [1.4, { rh: [0.03, 0.66, 0.1, "out"] }, T(-6, 0, 0, -34)],
  [2.2, { rh: [0.03, 0.66, 0.1, "out"] }, T(-6, 0, 0, -36)],
  [2.8, { rh: [0.16, 0.1, 0.24, "out"], lh: [-0.16, 0.1, 0.24, "out"] }, T(4)]);
act("scuba_regulator_recovery", "Scuba regulator recovery (arm sweep): kneeling, lean to the right, sweep the right arm down past the hip and back, then round forward in a wide arc to catch the hose and bring the regulator to the mouth.",
  [0, GND(), kneel2, { rh: [0.06, 0.56, 0.16, "out"], lh: [-0.16, 0.1, 0.24, "out"] }, T(4)],
  [0.7, { rh: [0.3, -0.06, -0.12, "back"] }, T(6, 0, 16, 0, 20)],
  [1.4, { rh: [0.56, 0.12, -0.2, "out"] }, T(6, -10, 14, 0, 30)],
  [2.1, { rh: [0.4, 0.2, 0.44, "down"] }, T(6, 0, 6, 0, 10)],
  [2.8, { rh: [0.06, 0.56, 0.16, "out"] }, T(4)]);
act("scuba_helicopter_turn", "Scuba helicopter turn: horizontal and still, turn on the spot with small back-and-forth sweeps of the fins from the knees, a quarter turn to the side.",
  [0, flat(0), tucked, { right_leg: L(16, 0, 0, 60), left_leg: L(16, 0, 0, 60) }, T(-4, 0, 0, -30)],
  [0.4, flat(12), { right_leg: L(26, 50, 0, 80), left_leg: L(16, -30, 0, 50) }],
  [0.8, flat(26), { right_leg: L(16, 0, 0, 60), left_leg: L(16, 0, 0, 60) }],
  [1.2, flat(42), { right_leg: L(26, 50, 0, 80), left_leg: L(16, -30, 0, 50) }],
  [1.6, flat(60), { right_leg: L(16, 0, 0, 60), left_leg: L(16, 0, 0, 60) }],
  [2.0, flat(76), { right_leg: L(26, 50, 0, 80), left_leg: L(16, -30, 0, 50) }],
  [2.4, flat(90), { right_leg: L(16, 0, 0, 60), left_leg: L(16, 0, 0, 60) }]);
// Spearfishing: the gun held out ahead in the right hand, the left arm along the body or on the gun's butt.
act("speargun_aim_shot", "Spearfishing shot: lying still in the water, the speargun held out ahead in the right hand at arm's length, line it up on the fish, squeeze the trigger and take the kick of the gun.",
  [0, flat(), { right_arm: A(150, 6, 0, 30), left_arm: A(6, 4, 0, 8), right_leg: L(8, 0, 0, 8), left_leg: L(8, 0, 0, 8) }, T(-8, 0, 0, -34)],
  [0.8, { right_arm: A(172, 2, 0, 4) }],
  [1.6, { right_arm: A(172, 2, 0, 4) }],
  [1.75, { right_arm: A(164, 4, 0, 18) }],
  [2.4, { right_arm: A(170, 2, 0, 6) }]);
act("speargun_load", "Spearfishing loading: at the surface, the speargun's butt against the chest, stretch each rubber band forward with both hands and hook it into the notch on the shaft.",
  [0, { body: B(20, 0, 0, 0, 1) }, H2(0.06, 0.22, 0.44, "down"), { right_leg: L(16, 0, 0, 30), left_leg: L(6, 0, 0, 20) }, T(14, 0, 0, 30)],
  [0.7, H2(0.07, 0.24, 0.2, "out"), T(16, 0, 0, 36)],
  [1.4, H2(0.06, 0.22, 0.52, "down"), { right_leg: L(6, 0, 0, 20), left_leg: L(16, 0, 0, 30) }, T(12, 0, 0, 30)],
  [2.0, H2(0.07, 0.24, 0.2, "out"), T(16, 0, 0, 36)],
  [2.6, H2(0.06, 0.22, 0.5, "down"), T(12, 0, 0, 30)]);
more("scuba_diving", `frog kick: scuba_frog_kick(times=3); mask clear: scuba_mask_clear; regulator recovery: scuba_regulator_recovery; helicopter turn: scuba_helicopter_turn; frog kick and turn: scuba_frog_kick(times=2) | scuba_helicopter_turn; skills on the bottom: scuba_mask_clear | scuba_regulator_recovery; slow frog kick: scuba_frog_kick(times=2, speed=0.7); turn around: scuba_helicopter_turn | scuba_helicopter_turn; frog kick into a hover: scuba_frog_kick(times=2) | deep_water_start(hold=1); descend and clear the mask: breaststroke_pullout | scuba_mask_clear`);
more("snorkeling", `frog kick: scuba_frog_kick(times=3); surface dive and frog kick: breaststroke_pullout | scuba_frog_kick(times=2); turn on the spot: scuba_helicopter_turn; slow frog kick: scuba_frog_kick(times=2, speed=0.7); frog kick and turn: scuba_frog_kick(times=2) | scuba_helicopter_turn; look around: scuba_helicopter_turn | flutter_kick(times=2); dive and turn: breaststroke_pullout | scuba_helicopter_turn; glide and frog kick: streamline(hold=1) | scuba_frog_kick(times=2); long frog kick: scuba_frog_kick(times=5); kick styles: flutter_kick(times=2) | scuba_frog_kick(times=2)`);
more("spearfishing", `aim and shoot: speargun_aim_shot; load the gun: speargun_load; load dive and shoot: speargun_load | breaststroke_pullout | speargun_aim_shot; stalk and shoot: scuba_frog_kick(times=2) | speargun_aim_shot; turn and aim: scuba_helicopter_turn | speargun_aim_shot; two shots: speargun_aim_shot | speargun_load | speargun_aim_shot; slow approach: scuba_frog_kick(times=3, speed=0.6) | speargun_aim_shot; frog kick: scuba_frog_kick(times=3); dive and stalk: breaststroke_pullout | scuba_frog_kick(times=2); dive and look around: breaststroke_pullout | scuba_helicopter_turn; glide and shoot: streamline(hold=1) | speargun_aim_shot; load turn and shoot: speargun_load | scuba_helicopter_turn | speargun_aim_shot`);

// ---- juggling (gear.js draws the three balls passing hand to hand, wherever the hands are)
const jf = () => [GND(), F(0.14, 0, 0.14, 0, 0.02)];
// Reverse cascade: each ball goes up from the outside and drops over the top, so the hands catch high and throw out wide.
cyc("juggle_three_reverse", "Juggling reverse cascade: each hand throws from the outside up and over the top of the pattern, then reaches in and down to catch the ball as it drops inside.", 0.9,
  [0, ...jf(), T(2, 0, 0, -12), { rh: [0.32, 0.12, 0.3, "back"], lh: [-0.12, 0.26, 0.36, "back"] }],
  [0.225, { rh: [0.26, 0.22, 0.32, "back"], lh: [-0.22, 0.2, 0.34, "back"] }],
  [0.45, { rh: [0.12, 0.26, 0.36, "back"], lh: [-0.32, 0.12, 0.3, "back"] }],
  [0.675, { rh: [0.22, 0.2, 0.34, "back"], lh: [-0.26, 0.22, 0.32, "back"] }]);
// Claw: palms down, each hand snatches the ball out of the air at the top and pulls it down before throwing.
cyc("juggle_three_claw", "Juggling claw catches: palms face down, each hand reaches up, snatches the ball from the top of its arc and pulls it down to throw it across.", 0.9,
  [0, ...jf(), T(2, 0, 0, -14), { rh: [0.22, 0.4, 0.34, "down"], lh: [-0.18, 0.12, 0.36, "back"] }],
  [0.225, { rh: [0.2, 0.18, 0.36, "down"], lh: [-0.2, 0.3, 0.36, "down"] }],
  [0.45, { rh: [0.18, 0.12, 0.36, "back"], lh: [-0.22, 0.4, 0.34, "down"] }],
  [0.675, { rh: [0.2, 0.3, 0.36, "down"], lh: [-0.2, 0.18, 0.36, "down"] }]);
// Shower: the right hand throws every ball high over to the left, the left passes it straight back low across.
cyc("juggle_three_shower", "Juggling shower: the balls go round in a circle, the right hand throwing each one high over to the left and the left hand passing it straight back across low.", 0.9,
  [0, ...jf(), T(2, 0, 0, -16), { rh: [0.2, 0.08, 0.34, "back"], lh: [-0.2, 0.16, 0.34, "out"] }],
  [0.3, { rh: [0.16, 0.34, 0.38, "back"], lh: [-0.14, 0.12, 0.34, "out"] }],
  [0.6, { rh: [0.22, 0.14, 0.34, "back"], lh: [-0.06, 0.12, 0.34, "out"] }]);
// Under the leg: one throw goes under the raised right thigh, then back to the cascade.
act("juggle_three_under_leg", "Juggling under the leg: juggling a cascade, lift the right knee high and throw one ball from under the thigh across to the other hand, then put the foot down and carry on.",
  [0, ...jf(), T(2, 0, 0, -8), { rh: [0.24, 0.08, 0.34, "back"], lh: [-0.16, 0.18, 0.36, "back"] }],
  [0.35, { rh: [0.2, 0.14, 0.36, "back"], lh: [-0.22, 0.12, 0.34, "back"] }],
  [0.7, { right_leg: L(78, 0, 0, 92) }, T(10, 0, 0, -16), { rh: [0.16, -0.14, 0.2, "back"], lh: [-0.2, 0.16, 0.36, "back"] }],
  [0.95, { right_leg: L(78, 0, 0, 92) }, T(10, 0, 0, -20), { rh: [0.1, -0.12, 0.3, "back"], lh: [-0.22, 0.2, 0.34, "back"] }],
  [1.3, F(0.14, 0, 0.14, 0, 0.02), T(2, 0, 0, -10), { rh: [0.2, 0.12, 0.36, "back"], lh: [-0.2, 0.14, 0.36, "back"] }],
  [1.65, { rh: [0.24, 0.08, 0.34, "back"], lh: [-0.16, 0.18, 0.36, "back"] }]);
// Behind the back: the right hand reaches round behind the hip and flips one ball up over the left shoulder.
act("juggle_three_behind_back", "Juggling behind the back: juggling a cascade, the right hand swings round behind the back and throws one ball up over the left shoulder, the left hand catches it in front, and the cascade goes on.",
  [0, ...jf(), T(2, 0, 0, -8), { rh: [0.24, 0.08, 0.34, "back"], lh: [-0.16, 0.18, 0.36, "back"] }],
  [0.4, T(4, 10, 0, -8), { rh: [0.22, -0.06, -0.12, "back"], lh: [-0.22, 0.14, 0.34, "back"] }],
  [0.7, T(4, 16, 0, -10), { rh: [0.06, -0.02, -0.18, "back"], lh: [-0.24, 0.3, 0.3, "back"] }],
  [1.05, T(2, 0, 0, -10), { rh: [0.22, 0.1, 0.34, "back"], lh: [-0.18, 0.16, 0.36, "back"] }],
  [1.4, { rh: [0.24, 0.08, 0.34, "back"], lh: [-0.16, 0.18, 0.36, "back"] }]);
// Flash: all three thrown high in a row so both hands are empty for a moment, then caught one by one.
act("juggle_three_flash", "Juggling flash: throw all three balls high one after another so for a moment both hands are empty and open, then catch them one by one and stop.",
  [0, ...jf(), T(2, 0, 0, -8), { rh: [0.22, 0.1, 0.34, "back"], lh: [-0.2, 0.1, 0.34, "back"] }],
  [0.3, { rh: [0.18, 0.3, 0.38, "back"], lh: [-0.22, 0.06, 0.34, "back"] }],
  [0.6, { rh: [0.22, 0.06, 0.34, "back"], lh: [-0.18, 0.3, 0.38, "back"] }],
  [0.9, T(2, 0, 0, -30), { rh: [0.18, 0.32, 0.38, "out"], lh: [-0.26, 0.1, 0.34, "out"] }],
  [1.3, T(2, 0, 0, -34), { rh: [0.3, 0.14, 0.32, "out"], lh: [-0.3, 0.14, 0.32, "out"] }],
  [1.8, T(2, 0, 0, -12), { rh: [0.22, 0.14, 0.34, "back"], lh: [-0.2, 0.12, 0.34, "back"] }],
  [2.3, { rh: [0.22, 0.1, 0.34, "back"], lh: [-0.2, 0.1, 0.34, "back"] }]);
more("juggling", `reverse cascade: juggle_three_reverse(times=4); claw catches: juggle_three_claw(times=4); shower: juggle_three_shower(times=5); under the leg: juggle_three(times=2) | juggle_three_under_leg; behind the back: juggle_three(times=2) | juggle_three_behind_back; flash: juggle_three_flash; cascade into reverse: juggle_three(times=3) | juggle_three_reverse(times=3); cascade then flash: juggle_three(times=3) | juggle_three_flash; tricks routine: juggle_three(times=2) | juggle_three_under_leg | juggle_three(times=2) | juggle_three_behind_back`);

// ---- hula hoop (gear.js keeps the hoop turning round the waist)
const hoopArms = { rh: [0.42, 0.56, 0.14, "out"], lh: [-0.42, 0.56, 0.14, "out"] };
const waist = (a) => T(2 - 5 * Math.cos(a), 0, 5 * Math.sin(a));
const hoopRing = (dur, arms, legs = () => ({}), feet = (a) => ({ rf: [0.16 - 0.05 * Math.sin(a), 0, -0.05 * Math.cos(a), 8], lf: [-0.16 - 0.05 * Math.sin(a), 0, -0.05 * Math.cos(a), 8], drop: 0.04 })) =>
  [0, 1, 2, 3].map((i) => { const a = i * Math.PI / 2; return [i * dur / 4, GND(), feet(a, i), waist(a), arms(a, i), legs(a, i)]; });
// On one leg: the right knee lifted, the standing hip carries the whole pulse.
cyc("hula_hoop_one_leg", "Hula hoop on one leg: keep the hoop going round the waist with the right knee lifted in front, balancing on the left foot, arms out to the sides.", 0.95,
  ...hoopRing(0.95, () => ({ rh: [0.5, 0.42, 0.08, "down"], lh: [-0.5, 0.42, 0.08, "down"] }), () => ({ right_leg: L(62, 0, 0, 80) }),
    (a) => ({ lf: [-0.06 - 0.04 * Math.sin(a), 0, -0.04 * Math.cos(a), 8], drop: 0.02 })));
// Arm waves: the waist keeps the hoop up while the arms wave overhead, one up as the other comes down.
cyc("hula_hoop_arm_waves", "Hula hoop with arm waves: keep the hoop turning round the waist while the arms wave slowly overhead, one rising as the other comes down, like a dancer.", 1.9,
  ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = i * Math.PI / 2, u = Math.sin(i * Math.PI / 4);
    return [i * 0.2375, GND(), { rf: [0.16 - 0.05 * Math.sin(a), 0, -0.05 * Math.cos(a), 8], lf: [-0.16 - 0.05 * Math.sin(a), 0, -0.05 * Math.cos(a), 8], drop: 0.04 }, waist(a),
      { rh: [0.42, 0.56 + 0.12 * u, 0.12, "out"], lh: [-0.42, 0.56 - 0.12 * u, 0.12, "out"] }]; }));
// Hooping low: the knees bend into a half squat and come back up while the hoop keeps going.
cyc("hula_hoop_squat", "Hula hoop half squat: keep the hoop turning while bending the knees slowly down into a half squat and back up, the waist pulse never stopping.", 1.9,
  ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = i * Math.PI / 2, d = 0.04 + 0.16 * (1 - Math.cos(i * Math.PI / 4)) / 2;
    return [i * 0.2375, GND(), { rf: [0.18 - 0.05 * Math.sin(a), 0, -0.05 * Math.cos(a), 8], lf: [-0.18 - 0.05 * Math.sin(a), 0, -0.05 * Math.cos(a), 8], drop: d }, T(6 + 10 * (d - 0.04) / 0.16 - 5 * Math.cos(a), 0, 5 * Math.sin(a)), hoopArms]; }));
more("hula_hoop", `on one leg: hula_hoop_one_leg(times=4); arm waves: hula_hoop_arm_waves(times=2); half squat: hula_hoop_squat(times=2); spin into one leg: hula_hoop_spin(times=3) | hula_hoop_one_leg(times=3); spin into arm waves: hula_hoop_spin(times=3) | hula_hoop_arm_waves(times=2); low and back up: hula_hoop_spin(times=2) | hula_hoop_squat(times=2) | hula_hoop_spin(times=2); routine: hula_hoop_spin(times=2) | hula_hoop_arm_waves | hula_hoop_squat | hula_hoop_one_leg(times=2)`);

// ---- chess and draughts: seated at the board (as chess_move: board at hand height about 0.26, 0.5 to 0.7 in front)
const seat = () => [{ body: B(0, 0, 0, -0.34, 1) }, { right_leg: L(88, 4, 0, 88), left_leg: L(88, 4, 0, 88) }];
const rest = { rh: [0.18, 0.22, 0.36, "down"], lh: [-0.2, 0.2, 0.38, "down"] };
act("chess_capture", "Chess capture: reach out, lift the opponent's piece off its square and set it down beside the board, then move your own piece onto that square and press the clock.",
  [0, ...seat(), T(18, 0, 0, 14), rest],
  [0.6, T(26, 0, 0, 18), { rh: [0.02, 0.28, 0.62, "down"] }],
  [0.9, { rh: [0.02, 0.34, 0.62, "down"] }],
  [1.4, T(24, -10, 0, 16), { rh: [0.36, 0.3, 0.6, "down"] }],
  [1.7, { rh: [0.38, 0.26, 0.6, "down"] }],
  [2.2, T(26, 0, 0, 18), { rh: [0.08, 0.28, 0.58, "down"] }],
  [2.5, { rh: [0.08, 0.34, 0.58, "down"] }],
  [2.8, { rh: [0.02, 0.28, 0.64, "down"] }],
  [3.3, T(22, -8, 0, 12, 10), { rh: [0.34, 0.26, 0.5, "down"] }],
  [3.8, T(18, 0, 0, 14), rest]);
act("chess_castle", "Chess castling: with one hand, slide the king two squares toward the rook, then lift the rook over and set it down on the king's other side, and press the clock.",
  [0, ...seat(), T(18, 0, 0, 14), rest],
  [0.6, T(26, 0, 0, 18), { rh: [0.0, 0.28, 0.5, "down"] }],
  [1.1, T(26, -6, 0, 18), { rh: [0.14, 0.28, 0.5, "down"] }],
  [1.5, T(26, -10, 0, 18), { rh: [0.24, 0.3, 0.5, "down"] }],
  [1.8, { rh: [0.24, 0.36, 0.5, "down"] }],
  [2.2, T(26, -6, 0, 18), { rh: [0.1, 0.36, 0.5, "down"] }],
  [2.5, { rh: [0.1, 0.28, 0.5, "down"] }],
  [3.0, T(22, -8, 0, 12, 10), { rh: [0.34, 0.26, 0.5, "down"] }],
  [3.5, T(18, 0, 0, 14), rest]);
act("chess_think", "Chess thinking: elbows on the table and chin in both hands, leaning over the board, eyes moving across it, then sitting back for a moment and leaning in again.",
  [0, ...seat(), T(30, 0, 0, 14), { rh: [0.1, 0.5, 0.3, "down"], lh: [-0.1, 0.5, 0.3, "down"] }],
  [1.4, T(32, 6, 0, 16, 6), { rh: [0.1, 0.5, 0.32, "down"], lh: [-0.1, 0.5, 0.32, "down"] }],
  [2.8, T(32, -6, 0, 16, -6)],
  [3.8, T(10, 0, 0, 6), { rh: [0.14, 0.16, 0.3, "down"], lh: [-0.16, 0.16, 0.3, "down"] }],
  [5.0, T(30, 0, 0, 14), { rh: [0.1, 0.5, 0.3, "down"], lh: [-0.1, 0.5, 0.3, "down"] }]);
act("chess_write_move", "Chess scoresheet: after the move, pick up the pen and write it down on the scoresheet beside the board, the other hand holding the sheet flat.",
  [0, ...seat(), T(18, 0, 0, 14), rest],
  [0.6, T(30, -8, 0, 24), { rh: [0.26, 0.22, 0.36, "down"], lh: [0.12, 0.2, 0.4, "down"] }],
  [1.0, { rh: [0.22, 0.22, 0.37, "down"] }], [1.3, { rh: [0.25, 0.23, 0.36, "down"] }], [1.6, { rh: [0.21, 0.22, 0.38, "down"] }],
  [1.9, { rh: [0.26, 0.23, 0.37, "down"] }], [2.2, { rh: [0.22, 0.22, 0.36, "down"] }],
  [2.8, T(18, 0, 0, 14), rest]);
act("chess_handshake", "Chess handshake: before the game (or to resign), reach across the board and shake the opponent's hand, a few firm pumps, then sit back.",
  [0, ...seat(), T(14, 0, 0, 8), rest],
  [0.6, T(22, -8, 0, 6), { rh: [0.06, 0.4, 0.68, "in"] }],
  [0.85, { rh: [0.06, 0.36, 0.68, "in"] }], [1.1, { rh: [0.06, 0.42, 0.68, "in"] }], [1.35, { rh: [0.06, 0.36, 0.68, "in"] }],
  [2.0, T(14, 0, 0, 8), rest]);
act("chess_resign", "Chess resigning: look at the board a moment, reach out and tip your own king over with one finger, then sit back.",
  [0, ...seat(), T(24, 0, 0, 16), rest],
  [1.0, T(24, 0, 0, 20), rest],
  [1.6, T(26, 0, 0, 18), { rh: [0.06, 0.34, 0.52, "down"] }],
  [1.9, { rh: [0.06, 0.32, 0.6, "down"] }],
  [2.6, T(6, 0, 0, 6), { rh: [0.18, 0.18, 0.3, "down"], lh: [-0.18, 0.18, 0.3, "down"] }]);
act("chess_promote", "Chess promotion: push the pawn onto the last rank, lift it off the board, take the queen from beside the board and put it on that square, then press the clock.",
  [0, ...seat(), T(18, 0, 0, 14), rest],
  [0.6, T(28, 0, 0, 20), { rh: [-0.02, 0.28, 0.68, "down"] }],
  [1.0, { rh: [-0.02, 0.28, 0.72, "down"] }],
  [1.4, { rh: [-0.02, 0.36, 0.72, "down"] }],
  [1.9, T(24, -12, 0, 14), { rh: [0.4, 0.26, 0.48, "down"] }],
  [2.4, T(28, 0, 0, 20), { rh: [-0.02, 0.34, 0.72, "down"] }],
  [2.7, { rh: [-0.02, 0.28, 0.72, "down"] }],
  [3.2, T(22, -8, 0, 12, 10), { rh: [0.34, 0.26, 0.5, "down"] }],
  [3.7, T(18, 0, 0, 14), rest]);
act("checkers_double_jump", "Draughts double jump: lift a piece and hop it diagonally over one of the opponent's, then over a second, and take both jumped pieces off the board.",
  [0, ...seat(), T(18, 0, 0, 14), rest],
  [0.5, T(26, 0, 0, 18), { rh: [0.12, 0.28, 0.48, "down"] }],
  [0.8, { rh: [0.06, 0.36, 0.56, "down"] }], [1.0, { rh: [0.0, 0.28, 0.62, "down"] }],
  [1.3, { rh: [0.06, 0.36, 0.68, "down"] }], [1.5, { rh: [0.12, 0.28, 0.74, "down"] }],
  [2.0, T(26, -4, 0, 18), { rh: [0.04, 0.28, 0.68, "down"] }], [2.3, T(24, -12, 0, 14), { rh: [0.38, 0.28, 0.56, "down"] }],
  [2.8, T(26, 0, 0, 18), { rh: [0.04, 0.28, 0.58, "down"] }], [3.1, T(24, -12, 0, 14), { rh: [0.38, 0.28, 0.56, "down"] }],
  [3.6, T(18, 0, 0, 14), rest]);
more("chess", `capture: chess_capture; castle: chess_castle; think it over: chess_think; write the move: chess_write_move; shake hands: chess_handshake; resign: chess_resign; promote a pawn: chess_promote; double jump in draughts: checkers_double_jump; start of the game: chess_handshake | chess_move; think and capture: chess_think | chess_capture; move and write it down: chess_move | chess_write_move; castle early: chess_move | chess_castle; endgame: chess_move(speed=0.8) | chess_promote; lose and resign: chess_think | chess_resign | chess_handshake`);

// ---- esports: seated at the desk, mouse in the right hand, keys under the left (as esports_play)
const desk = { rh: [0.26, 0.16, 0.46, "down"], lh: [-0.2, 0.16, 0.44, "down"] };
act("esports_flick_shot", "Esports flick shot: still and focused, then a fast wrist and forearm flick of the mouse across the pad onto the target, a click, and back to centre.",
  [0, ...seat(), T(10, 0, 0, 4), desk],
  [0.5, T(12, 0, 0, 4)],
  [0.6, { rh: [0.4, 0.16, 0.5, "down"] }],
  [0.75, { rh: [0.38, 0.15, 0.5, "down"] }],
  [1.3, T(10, 0, 0, 4), desk]);
cyc("esports_keyboard_combo", "Esports key combo: both hands busy, the left fingers pressing a quick run of keys while the right sweeps the mouse to follow the fight, the shoulders turning a little with it.", 0.8,
  [0, ...seat(), T(10, 0, 0, 4), desk],
  [0.2, T(11, 4, 0, 4), { lh: [-0.24, 0.17, 0.47, "down"], rh: [0.33, 0.16, 0.5, "down"] }],
  [0.4, T(10, 0, 0, 4), { lh: [-0.16, 0.16, 0.42, "down"], rh: [0.25, 0.16, 0.46, "down"] }],
  [0.6, T(11, -4, 0, 4), { lh: [-0.24, 0.17, 0.44, "down"], rh: [0.19, 0.16, 0.48, "down"] }]);
cyc("esports_controller", "Esports on a controller: leaning slightly forward, both hands together on the pad in front, thumbs working, the hands and shoulders steering with the action on screen.", 1.2,
  [0, ...seat(), T(14, 0, 0, 6), { rh: [0.08, 0.16, 0.34, "in"], lh: [-0.08, 0.16, 0.34, "in"] }],
  [0.3, T(16, 6, 4, 6), { rh: [0.12, 0.2, 0.36, "in"], lh: [-0.04, 0.14, 0.36, "in"] }],
  [0.6, T(14, 0, 0, 6), { rh: [0.08, 0.16, 0.38, "in"], lh: [-0.08, 0.16, 0.38, "in"] }],
  [0.9, T(16, -6, -4, 6), { rh: [0.04, 0.14, 0.36, "in"], lh: [-0.12, 0.2, 0.36, "in"] }]);
act("esports_callout", "Esports callout: keep aiming with the mouse while the left hand comes up to press the headset's push-to-talk and call the play to the team.",
  [0, ...seat(), T(8, 0, 0, 4), desk],
  [0.5, { lh: [-0.17, 0.8, -0.02, "in"] }, T(8, 6, 0, 2)],
  [1.5, { lh: [-0.17, 0.8, -0.02, "in"], rh: [0.3, 0.16, 0.48, "down"] }, T(8, 8, 0, 2)],
  [2.1, T(8, 0, 0, 4), desk]);
act("esports_clutch_lean", "Esports clutch moment: lean in close to the screen, shoulders up and still, small precise mouse movements, then sit back with relief.",
  [0, ...seat(), T(8, 0, 0, 4), desk],
  [0.6, T(26, 0, 0, -4), { rh: [0.24, 0.18, 0.48, "down"], lh: [-0.2, 0.18, 0.46, "down"] }],
  [1.4, { rh: [0.26, 0.18, 0.49, "down"] }], [2.0, { rh: [0.25, 0.18, 0.47, "down"] }],
  [2.8, T(-6, 0, 0, 10), { rh: [0.22, 0.08, 0.3, "down"], lh: [-0.2, 0.08, 0.3, "down"] }]);
act("esports_win", "Esports win: push back from the desk, both arms shoot up in the chair, a shout, then hands to the head.",
  [0, ...seat(), T(8, 0, 0, 4), desk],
  [0.5, T(-8, 0, 0, -10), { rh: [0.3, 0.96, 0.1, "in"], lh: [-0.3, 0.96, 0.1, "in"] }],
  [1.2, { rh: [0.32, 0.9, 0.12, "in"], lh: [-0.32, 0.9, 0.12, "in"] }],
  [1.9, T(-4, 0, 0, -6), { rh: [0.14, 0.8, -0.02, "in"], lh: [-0.14, 0.8, -0.02, "in"] }]);
more("esports", `flick shot: esports_flick_shot; key combo: esports_keyboard_combo(times=4); controller play: esports_controller(times=4); callout: esports_callout; clutch: esports_clutch_lean; win: esports_win; play and flick: esports_play(times=2) | esports_flick_shot; clutch and win: esports_clutch_lean | esports_flick_shot | esports_win; combo and callout: esports_keyboard_combo(times=2) | esports_callout`);

// ---- skydiving: belly to earth (as skydive_arch in extra.mjs), in the air the whole time
const prone2 = (roll = 0, pitch = 82, turn = 0) => ({ body: B(pitch, turn, roll, 0, 1) });
const arch2 = (bend = 66) => on({ right_leg: L(16, 180, 0, bend), left_leg: L(16, 180, 0, bend) }, T(-20, 0, 0, -40));
const boxArms = { right_arm: A(96, 84, 0, 50), left_arm: A(96, 84, 0, 50) };
act("skydive_exit", "Skydive exit: leave the door upright and facing the wind, hips pushed forward, arms coming out wide, and roll onto the belly into a stable arch.",
  [0, { body: B(10, 0, 0, 0, 1) }, { right_leg: L(20, 0, 0, 30), left_leg: L(20, 0, 0, 30) }, T(-10, 0, 0, -10), { right_arm: A(70, 60, 0, 40), left_arm: A(70, 60, 0, 40) }],
  [0.6, { body: B(40, 0, 0, 0, 1) }, { right_leg: L(10, 180, 0, 50), left_leg: L(10, 180, 0, 50) }, T(-18, 0, 0, -30), { right_arm: A(90, 80, 0, 45), left_arm: A(90, 80, 0, 45) }],
  [1.3, prone2(), arch2(), boxArms],
  [2.2, prone2(), arch2(66), boxArms]);
act("skydive_backloop", "Freefall backloop: from the box, pull the knees in and sweep the arms forward to flip over backwards, and open back out into the arch facing the same way.",
  [0, prone2(), arch2(), boxArms],
  [0.4, prone2(0, 50), { right_leg: L(70, 0, 0, 110), left_leg: L(70, 0, 0, 110) }, T(10, 0, 0, -10), { right_arm: A(120, 40, 0, 40), left_arm: A(120, 40, 0, 40) }],
  [0.8, { body: B(-40, 0, 0, 0.5, 1) }], [1.2, { body: B(-140, 0, 0, 0.7, 1) }], [1.6, { body: B(-230, 0, 0, 0.4, 1) }],
  [2.1, prone2(0, -278), arch2(), boxArms]);
act("skydive_wave_off", "Skydive wave off: at break-off altitude, sweep both arms across over the head twice to warn the others, then stay in the arch ready to pull.",
  [0, prone2(), arch2(), boxArms],
  [0.4, { right_arm: A(160, 60, 0, 10), left_arm: A(160, 60, 0, 10) }],
  [0.8, { right_arm: A(150, 120, 0, 10), left_arm: A(150, 120, 0, 10) }],
  [1.2, { right_arm: A(160, 60, 0, 10), left_arm: A(160, 60, 0, 10) }],
  [1.6, { right_arm: A(150, 120, 0, 10), left_arm: A(150, 120, 0, 10) }],
  [2.1, boxArms]);
act("skydive_altimeter_check", "Skydive altitude check: hold the arch, bring the left wrist in to read the altimeter, glance at it, and put the arm back out.",
  [0, prone2(), arch2(), boxArms],
  [0.5, { left_arm: A(70, 40, 0, 110) }, T(-20, 0, 0, -20, 0, -10)],
  [1.2, { left_arm: A(70, 40, 0, 110) }, T(-20, 0, 0, -20, 0, -10)],
  [1.7, boxArms, T(-20, 0, 0, -40)]);
cyc("skydive_sit_fly", "Freefly sit: falling seated upright, thighs level and shins down into the wind, arms out in front and to the sides holding the position, small adjustments.", 2.4,
  [0, { body: B(0, 0, 0, 0, 1) }, { right_leg: L(80, 10, 0, 90), left_leg: L(80, 10, 0, 90) }, T(0, 0, 0, 0), { right_arm: A(60, 40, 0, 30), left_arm: A(60, 40, 0, 30) }],
  [0.6, { body: B(4, 0, 3, 0, 1) }, { right_arm: A(64, 40, 0, 28), left_arm: A(56, 40, 0, 32) }],
  [1.2, { body: B(0, 0, 0, 0, 1) }, { right_arm: A(60, 40, 0, 30), left_arm: A(60, 40, 0, 30) }],
  [1.8, { body: B(4, 0, -3, 0, 1) }, { right_arm: A(56, 40, 0, 32), left_arm: A(64, 40, 0, 28) }]);
cyc("skydive_head_down", "Freefly head down: falling straight upside down, legs together pointing at the sky or split a little, arms out to the sides balancing on the wind.", 2.4,
  [0, { body: B(180, 0, 0, 0, 1) }, { right_leg: L(3, 90, 0, 6), left_leg: L(3, 90, 0, 6) }, T(0, 0, 0, 20), { right_arm: A(80, 90, 0, 20), left_arm: A(80, 90, 0, 20) }],
  [0.6, { body: B(176, 0, 3, 0, 1) }, { right_arm: A(84, 90, 0, 18), left_arm: A(76, 90, 0, 22) }],
  [1.2, { body: B(180, 0, 0, 0, 1) }, { right_arm: A(80, 90, 0, 20), left_arm: A(80, 90, 0, 20) }],
  [1.8, { body: B(176, 0, -3, 0, 1) }, { right_arm: A(76, 90, 0, 22), left_arm: A(84, 90, 0, 18) }]);
more("skydiving", `exit: skydive_exit; backloop: skydive_backloop; wave off: skydive_wave_off; altitude check: skydive_altimeter_check; sit fly: skydive_sit_fly(times=2); head down: skydive_head_down(times=2); exit and arch: skydive_exit | skydive_arch; full skydive: skydive_exit | skydive_arch | skydive_altimeter_check | skydive_wave_off | skydive_pull; loop and turn: skydive_backloop | skydive_turn`);

// ---- footgolf
act("footgolf_read_green", "Footgolf reading the green: crouch down low behind the ball, look along the line to the hole, point out the break with one hand, then stand up ready to putt.",
  [0, GND(), F(0.14, 0, 0.14, 0, 0.03), T(4), H2(0.22, 0.0, 0.08)],
  [0.8, F(0.18, 0.02, 0.18, -0.02, 0.5, 12), T(30, 0, 0, -30), { rh: [0.22, 0.12, 0.42, "down"], lh: [-0.22, 0.12, 0.42, "down"] }],
  [1.8, T(28, 0, 0, -34), { rh: [0.18, 0.26, 0.62, "down"] }],
  [2.6, T(28, -8, 0, -34, -10), { rh: [0.3, 0.24, 0.6, "down"] }],
  [3.4, T(30, 0, 0, -30), { rh: [0.22, 0.12, 0.42, "down"] }],
  [4.2, F(0.14, 0, 0.14, 0, 0.03), T(4), H2(0.22, 0.0, 0.08)]);
more("footgolf", `read the green: footgolf_read_green; read and putt: footgolf_read_green | inside_foot_kick(speed=0.7); lay up: inside_foot_kick(speed=0.85); approach shot: walk(times=2) | chip_kick; chip out of the bunker: chip_kick(speed=0.8); drive and walk: instep_kick | walk(times=3); tee shot and celebrate: run(pace=jog, times=1) | instep_kick | fist_pump; long putt: footgolf_read_green | inside_foot_kick; curl around a tree: run(pace=jog, times=1) | outside_foot_flick; two putts: inside_foot_kick(speed=0.8) | walk(times=2) | inside_foot_kick(speed=0.6); approach and putt: chip_kick | walk(times=3) | footgolf_read_green | inside_foot_kick(speed=0.7); sink it: inside_foot_kick(speed=0.6) | fist_pump`);

// ---- paragliding: sitting back in the harness under the wing (as paraglide_fly); names with paraglide_fly / _spiral
// fly under the drawn wing (gear.js flightOf)
const hns = (roll = 0, pitch = -18) => on({ body: B(pitch, 0, roll, 0, 1) }, { right_leg: L(50, 4, 0, 78), left_leg: L(50, 4, 0, 78) }, T(6, 0, -roll * 0.3, 10));
const brakes = H2(0.3, 0.74, 0.14, "out");
act("paraglide_fly_big_ears", "Paragliding big ears: reach up to the outer A-lines on both sides, pull them down to the shoulders to fold the wing tips in and come down faster, hold, then let them go.",
  [0, hns(), brakes],
  [0.6, H2(0.36, 1.0, 0.1, "out")],
  [1.2, H2(0.34, 0.6, 0.12, "out")],
  [2.6, H2(0.34, 0.6, 0.12, "out")],
  [3.2, H2(0.36, 0.92, 0.1, "out")],
  [3.8, brakes]);
act("paraglide_fly_speed_bar", "Paragliding speed bar: hands stay up on the brakes while the feet find the bar and push it out, legs straightening forward to speed the wing up, then ease back.",
  [0, hns(), brakes],
  [0.8, { right_leg: L(30, 4, 0, 50), left_leg: L(30, 4, 0, 50) }],
  [1.6, { right_leg: L(14, 4, 0, 6), left_leg: L(14, 4, 0, 6) }, T(0, 0, 0, 10)],
  [3.0, { right_leg: L(14, 4, 0, 6), left_leg: L(14, 4, 0, 6) }],
  [3.8, { right_leg: L(50, 4, 0, 78), left_leg: L(50, 4, 0, 78) }, T(6, 0, 0, 10)]);
act("paraglide_fly_wing_check", "Paragliding wing check: brakes in hand, look straight up at the wing, then out to the left and right tips to see it is open and flying.",
  [0, hns(), brakes],
  [0.7, T(2, 0, 0, -40)],
  [1.5, T(2, 0, 0, -36, 50)],
  [2.3, T(2, 0, 0, -36, -50)],
  [3.0, T(6, 0, 0, 10, 0)]);
act("paraglide_fly_weight_shift", "Paragliding weight shift: steer without the brakes by leaning the hips hard into one side of the harness, crossing the leg over, then centre again.",
  [0, hns(), brakes],
  [0.8, hns(14), { right_leg: L(46, -20, 0, 78), left_leg: L(54, 20, 0, 78) }],
  [2.0, hns(14), { right_leg: L(46, -20, 0, 78), left_leg: L(54, 20, 0, 78) }],
  [2.8, hns()]);
act("paraglide_spiral", "Paragliding spiral dive: pull one brake deep and lean into it so the wing banks steeply round and round, then ease the brake up slowly to come out.",
  [0, hns(), brakes],
  [0.8, hns(24, -10), { rh: [0.3, 0.3, 0.2, "out"], lh: [-0.3, 0.74, 0.14, "out"] }],
  [2.4, hns(34, -6), { rh: [0.3, 0.26, 0.2, "out"], lh: [-0.3, 0.76, 0.14, "out"] }],
  [3.4, hns(16, -12), { rh: [0.3, 0.5, 0.18, "out"] }],
  [4.2, hns(), brakes]);
cyc("paraglide_kiting", "Paraglider ground handling: standing facing the wing overhead, a brake in each hand, stepping and dabbing the brakes to keep it balanced above the head.", 2.4,
  [0, GND(), F(0.16, 0.08, 0.16, -0.08, 0.06), T(-6, 0, 0, -30), H2(0.36, 0.5, 0.24, "out")],
  [0.6, F(0.16, 0.14, 0.16, -0.02, 0.06), { rh: [0.36, 0.34, 0.22, "out"], lh: [-0.36, 0.56, 0.24, "out"] }, T(-6, -6, 0, -30)],
  [1.2, F(0.16, 0.08, 0.16, -0.08, 0.06), H2(0.36, 0.5, 0.24, "out"), T(-6, 0, 0, -30)],
  [1.8, F(0.16, 0.02, 0.16, -0.14, 0.06), { rh: [0.36, 0.56, 0.24, "out"], lh: [-0.36, 0.34, 0.22, "out"] }, T(-6, 6, 0, -30)]);
more("paragliding", `big ears: paraglide_fly_big_ears; speed bar: paraglide_fly_speed_bar; wing check: paraglide_fly_wing_check; weight shift: paraglide_fly_weight_shift; spiral dive: paraglide_spiral; ground handling: paraglide_kiting(times=2); launch and check: paraglide_launch | paraglide_fly_wing_check; descend: paraglide_fly_big_ears | paraglide_flare; glide fast: paraglide_fly | paraglide_fly_speed_bar`);

// ---- kite flying: line in the hands to the kite above (gear.js flown_kite)
act("kite_fly_launch", "Kite launch: a helper holds the kite downwind; stand with the line tight, then pull it in hand over hand fast as it lifts and climbs, stepping back.",
  [0, GND(), F(0.16, -0.1, 0.16, 0.14, 0.06), T(-2, 0, 0, -10), { rh: [0.06, 0.3, 0.4, "down"], lh: [-0.04, 0.34, 0.46, "down"] }],
  [0.5, T(-6, 0, 0, -20), { rh: [0.12, 0.2, 0.22, "back"], lh: [-0.04, 0.5, 0.5, "down"] }],
  [1.0, F(0.16, -0.18, 0.16, 0.06, 0.06), { rh: [0.06, 0.5, 0.5, "down"], lh: [-0.1, 0.2, 0.22, "back"] }],
  [1.5, T(-8, 0, 0, -30), { rh: [0.12, 0.2, 0.22, "back"], lh: [-0.04, 0.5, 0.5, "down"] }],
  [2.1, F(0.16, -0.1, 0.16, 0.14, 0.06), T(-8, 0, 0, -26, 10), { rh: [0.06, 0.4, 0.4, "down"], lh: [-0.04, 0.5, 0.46, "down"] }]);
cyc("kite_fly_figure_eight", "Sport kite figure eight: a handle in each hand at the waist, pull the right back then the left, steering the kite round a figure of eight across the sky.", 3.2,
  [0, GND(), F(0.18, 0.04, 0.18, -0.04, 0.06), T(-6, 0, 0, -26), H2(0.22, 0.12, 0.34, "in")],
  [0.8, { rh: [0.24, 0.12, 0.16, "in"], lh: [-0.2, 0.12, 0.42, "in"] }, T(-6, -8, 0, -26, -16)],
  [1.6, H2(0.22, 0.12, 0.34, "in"), T(-6, 0, 0, -26)],
  [2.4, { rh: [0.2, 0.12, 0.42, "in"], lh: [-0.24, 0.12, 0.16, "in"] }, T(-6, 8, 0, -26, 16)]);
act("kite_fly_dive_pull", "Kite dive and pull-up: give slack to let the kite dive, both hands forward, then pull the line in sharply with a step back so it climbs again.",
  [0, GND(), F(0.16, -0.1, 0.16, 0.14, 0.06), T(-8, 0, 0, -26, 10), { rh: [0.06, 0.4, 0.4, "down"], lh: [-0.04, 0.5, 0.46, "down"] }],
  [0.6, T(6, 0, 0, -14), { rh: [0.06, 0.3, 0.6, "down"], lh: [-0.04, 0.36, 0.62, "down"] }],
  [1.1, T(6, 0, 0, -10), { rh: [0.06, 0.26, 0.62, "down"], lh: [-0.04, 0.3, 0.64, "down"] }],
  [1.5, F(0.16, -0.24, 0.16, 0.06, 0.06), T(-14, 0, 0, -30), { rh: [0.1, 0.24, 0.14, "back"], lh: [-0.06, 0.3, 0.2, "back"] }],
  [2.2, F(0.16, -0.1, 0.16, 0.14, 0.06), T(-8, 0, 0, -26, 10), { rh: [0.06, 0.4, 0.4, "down"], lh: [-0.04, 0.5, 0.46, "down"] }]);
act("kite_fly_reel_in", "Reeling in the kite: holding the spool in one hand, wind the line on with the other in steady circles, looking up at the kite coming down.",
  [0, GND(), F(0.16, -0.1, 0.16, 0.14, 0.06), T(0, 0, 0, -20), { rh: [0.1, 0.22, 0.34, "in"], lh: [-0.04, 0.24, 0.36, "in"] }],
  ...[1, 2, 3, 4, 5, 6].map((i) => [i * 0.4, { rh: [0.1 + 0.06 * Math.cos(i * Math.PI / 2), 0.22 + 0.06 * Math.sin(i * Math.PI / 2), 0.34, "in"] }]),
  [2.8, { rh: [0.1, 0.22, 0.34, "in"] }]);
more("kite_flying", `launch: kite_fly_launch; figure eight: kite_fly_figure_eight(times=2); dive and pull up: kite_fly_dive_pull; reel it in: kite_fly_reel_in; launch and climb: kite_fly_launch | kite_fly(times=2); loops: kite_fly_figure_eight(times=3); dive twice: kite_fly_dive_pull | kite_fly_dive_pull; bring it down: kite_fly(times=1) | kite_fly_reel_in; full flight: kite_fly_launch | kite_fly | kite_fly_dive_pull | kite_fly_reel_in; steer and dive: kite_fly_figure_eight | kite_fly_dive_pull; walk back and fly: walk(times=2) | kite_fly_launch`);

// ---- unicycling: on the saddle (as unicycle_ride in extra.mjs: the pedals go round a crank under the hips)
const crank2 = (a) => { const f = (p) => [0.1, 0.18 + 0.14 * Math.cos(p), 0.06 + 0.14 * Math.sin(p), 2], r = f(a), l = f(a + Math.PI); return { rf: r, lf: [-l[0], l[1], l[2], 2], drop: 0 }; };
const uniArms = (s = 0) => ({ right_arm: A(74 + 10 * s, 86, 0, 24), left_arm: A(74 - 10 * s, 86, 0, 24) });
cyc("unicycle_idle", "Unicycle idling: staying in one place by rocking the wheel half a turn forward and back under the body, one foot pushing down each way, arms out for balance.", 1.4,
  ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const ph = Math.sin(i * Math.PI / 4), a = Math.PI / 2 + 0.9 * ph; return [i * 0.175, { body: B(2 * ph, 0, 0, 0.1, 1) }, crank2(a), T(4 + 2 * ph, 0, 0), uniArms(ph)]; }));
cyc("unicycle_backward", "Unicycle riding backwards: sitting tall, pedalling the wheel round the other way, the body leaning very slightly back, arms out to balance.", 1.2,
  ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = -i * Math.PI / 4, s = Math.sin(a); return [i * 0.15, { body: B(-3, 0, 2 * s, 0.1, 1) }, crank2(a), T(0, 0, -3 * s), uniArms(s)]; }));
act("unicycle_hop", "Unicycle hop: pedals level, one hand holding the front of the saddle, crouch and spring so the wheel jumps off the ground with the rider, and land with bent knees.",
  [0, { body: B(0, 0, 0, 0.1, 1) }, crank2(0), T(6), { rh: [0.0, -0.04, 0.16, "down"], left_arm: A(74, 86, 0, 24) }],
  [0.4, { body: B(6, 0, 0, 0.04, 1) }, T(16), { rh: [0.0, -0.02, 0.14, "down"] }],
  [0.65, { body: B(0, 0, 0, 0.34, 1) }, T(4)],
  [0.9, { body: B(4, 0, 0, 0.04, 1) }, T(12)],
  [1.3, { body: B(0, 0, 0, 0.1, 1) }, T(6)]);
act("unicycle_turn", "Unicycle turn: riding, lean into the turn and twist the shoulders and hips round the way to go, arms sweeping to swing the wheel, then ride on.",
  ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => { const a = i * Math.PI / 4, s = Math.sin(a), k = Math.sin(i * Math.PI / 8); return [i * 0.15, { body: B(0, 70 * (1 - Math.cos(i * Math.PI / 8)) / 2, 2 * s + 8 * k, 0.1, 1) }, crank2(a), T(4, -16 * k, -3 * s), { right_arm: A(74 - 20 * k, 86 - 30 * k, 0, 24), left_arm: A(74 + 10 * k, 86, 0, 24) }]; }));
more("unicycling", `idle in place: unicycle_idle(times=3); ride backwards: unicycle_backward(times=4); hop: unicycle_hop; turn: unicycle_turn; ride and turn: unicycle_ride(times=2) | unicycle_turn; idle and hop: unicycle_idle(times=2) | unicycle_hop; forward and back: unicycle_ride(times=3) | unicycle_idle | unicycle_backward(times=3); hop twice: unicycle_hop | unicycle_hop; slalom: unicycle_turn | unicycle_turn(side=left) | unicycle_turn`);

// ---- pogo
const pogoFeet = (d) => ({ rf: [0.11, 0, 0.16, 2], lf: [-0.11, 0, 0.16, 2], drop: d });
act("pogo_high_bounce", "Pogo high bounce: a few small bounces to build up, then a deep knee drive into the spring for one big jump, legs tucked up under the handle, and land with bent knees.",
  [0, GND(), pogoFeet(0.22), T(8), H2(0.15, 0.16, 0.24, "out")],
  [0.2, AIR(0.2), pogoFeet(0.08), T(4), H2(0.15, 0.04, 0.24, "out")], [0.4, AIR(0.32)], [0.6, AIR(0.2)],
  [0.8, GND(), pogoFeet(0.3), T(12)],
  [1.1, AIR(0.3), pogoFeet(0.06), T(2)], [1.45, AIR(0.7), pogoFeet(0.16), T(8)], [1.8, AIR(0.3), pogoFeet(0.06), T(4)],
  [2.1, GND(), pogoFeet(0.28), T(12)],
  [2.4, pogoFeet(0.22), T(8)]);
act("pogo_turn", "Pogo turning bounce: keep bouncing while twisting the stick and hips a quarter turn each bounce, coming round to face the other way.",
  ...[0, 1, 2, 3].flatMap((i) => [[i * 0.8, GND(), { body: B(0, i * 45, 0) }, pogoFeet(0.22), T(8), H2(0.15, 0.16, 0.24, "out")], [i * 0.8 + 0.4, AIR(0.3), { body: B(0, i * 45 + 22, 0) }, pogoFeet(0.08), T(4)]]),
  [3.2, GND(), { body: B(0, 180, 0) }, pogoFeet(0.22), T(8)]);
cyc("pogo_one_foot", "Pogo one foot: bouncing with only the right foot on its step, the left leg swung out to the side and back for show and balance.", 0.8,
  [0, GND(), { rf: [0.11, 0, 0.16, 2], drop: 0.22 }, { left_leg: L(36, 90, 0, 20) }, T(8, 0, -4), H2(0.15, 0.16, 0.24, "out")],
  [0.2, AIR(0.2), { rf: [0.11, 0, 0.16, 2], drop: 0.08 }, { left_leg: L(42, 90, 0, 14) }, T(4, 0, -4), H2(0.15, 0.04, 0.24, "out")], [0.4, AIR(0.3)], [0.6, AIR(0.2)]);
more("pogo", `high bounce: pogo_high_bounce; turn around: pogo_turn; one foot: pogo_one_foot(times=4); bounce and turn: pogo_bounce(times=3) | pogo_turn; build up and jump: pogo_bounce(times=3) | pogo_high_bounce; one foot then two: pogo_one_foot(times=3) | pogo_bounce(times=3); trick set: pogo_turn | pogo_one_foot(times=2) | pogo_high_bounce`);

// ---- yo-yo (gear.js runs the string down and up from the throwing hand)
const yyFeet = () => [GND(), F(0.14, 0, 0.14, 0.06, 0.02)];
act("yo_yo_sleeper", "Yo-yo sleeper: throw hard down from the shoulder and hold the hand still, palm down, while the yo-yo spins at the bottom of the string, then a sharp tug brings it back up.",
  [0, ...yyFeet(), T(3, 0, 0, 10), { rh: [0.26, 0.46, 0.24, "down"], left_arm: A(12, 60, 0, 20) }],
  [0.3, { rh: [0.26, 0.12, 0.42, "back"] }],
  [0.5, { rh: [0.26, 0.18, 0.4, "down"] }],
  [2.0, { rh: [0.26, 0.18, 0.4, "down"] }, T(6, 0, 0, 24)],
  [2.2, { rh: [0.26, 0.26, 0.38, "down"] }],
  [2.5, { rh: [0.26, 0.4, 0.3, "back"] }, T(3, 0, 0, 10)]);
act("yo_yo_walk_the_dog", "Yo-yo walk the dog: throw a sleeper, lower the hand so the spinning yo-yo touches the floor and rolls forward, follow it a few steps bent over, then tug it home.",
  [0, ...yyFeet(), T(3, 0, 0, 10), { rh: [0.26, 0.46, 0.24, "down"], left_arm: A(12, 60, 0, 20) }],
  [0.3, { rh: [0.26, 0.12, 0.42, "back"] }],
  [0.8, F(0.14, -0.1, 0.14, 0.2, 0.08), T(28, 0, 0, 20), { rh: [0.24, -0.1, 0.5, "down"] }],
  [1.6, T(30, 0, 0, 24), { rh: [0.24, -0.14, 0.6, "down"] }],
  [2.2, F(0.14, 0, 0.14, 0.06, 0.02), T(6, 0, 0, 14), { rh: [0.26, 0.2, 0.4, "down"] }],
  [2.6, { rh: [0.26, 0.4, 0.3, "back"] }, T(3, 0, 0, 10)]);
act("yo_yo_around_the_world", "Yo-yo around the world: throw forward instead of down, then swing the arm in a big circle up over the shoulder and round, the yo-yo flying round at the end of the string, and catch it.",
  [0, ...yyFeet(), T(3, 0, 0, 10), { rh: [0.26, 0.46, 0.24, "down"], left_arm: A(12, 60, 0, 20) }],
  [0.35, { right_arm: A(90, 4, 0, 10) }],
  [0.75, { right_arm: A(160, 20, 0, 10) }, T(0, 0, 0, -10)],
  [1.15, { right_arm: A(120, 170, 0, 10) }],
  [1.55, { right_arm: A(40, 120, 0, 10) }, T(3, 0, 0, 6)],
  [1.9, { right_arm: A(70, 10, 0, 20) }],
  [2.3, { rh: [0.26, 0.4, 0.3, "back"] }, T(3, 0, 0, 10)]);
act("yo_yo_rock_the_baby", "Yo-yo rock the baby: throw a sleeper, the left hand reaches over and pinches the string high to make a triangle cradle, the yo-yo swings back and forth inside it, then let go and tug it back.",
  [0, ...yyFeet(), T(3, 0, 0, 10), { rh: [0.26, 0.46, 0.24, "down"], left_arm: A(12, 60, 0, 20) }],
  [0.3, { rh: [0.26, 0.12, 0.42, "back"] }],
  [0.9, { rh: [0.2, 0.62, 0.34, "down"], lh: [-0.02, 0.36, 0.38, "in"] }, T(3, 0, 0, 14)],
  [1.3, { rh: [0.24, 0.62, 0.34, "down"], lh: [0.02, 0.36, 0.38, "in"] }],
  [1.7, { rh: [0.16, 0.62, 0.34, "down"], lh: [-0.06, 0.36, 0.38, "in"] }],
  [2.1, { rh: [0.24, 0.62, 0.34, "down"], lh: [0.02, 0.36, 0.38, "in"] }],
  [2.6, { rh: [0.26, 0.2, 0.4, "down"], left_arm: A(12, 60, 0, 20) }],
  [3.0, { rh: [0.26, 0.4, 0.3, "back"] }, T(3, 0, 0, 10)]);
cyc("yo_yo_loop", "Yo-yo loop the loop: throw the yo-yo out forward and, as it comes back, flick the wrist so it loops over the hand and out again, over and over without catching.", 0.8,
  [0, ...yyFeet(), T(3, 0, 0, 6), { rh: [0.24, 0.24, 0.36, "in"], left_arm: A(12, 60, 0, 20) }],
  [0.25, { rh: [0.24, 0.22, 0.48, "in"] }],
  [0.5, { rh: [0.24, 0.3, 0.38, "in"] }]);
more("yo_yo", `sleeper: yo_yo_sleeper; walk the dog: yo_yo_walk_the_dog; around the world: yo_yo_around_the_world; rock the baby: yo_yo_rock_the_baby; loop the loop: yo_yo_loop(times=5); sleeper then walk the dog: yo_yo_sleeper | yo_yo_walk_the_dog; trick run: yo_yo_throw | yo_yo_around_the_world | yo_yo_loop(times=3); cradle and around: yo_yo_rock_the_baby | yo_yo_around_the_world`);

// ---- hopscotch: picking up the stone balanced on one foot (the left leg held up behind)
act("hopscotch_pick_up", "Hopscotch pick up: balanced on the right foot in the square before the stone, the left foot held up behind, bend down and pick the stone up without putting the other foot down, then stand tall again.",
  [0, GND(), { rf: [0.04, 0, 0, 4], left_leg: L(10, 180, 0, 80), drop: 0.04 }, T(4), H2(0.34, 0.16, 0.2, "back")],
  [0.8, { rf: [0.04, 0, 0, 4], left_leg: L(40, 180, 0, 60), drop: 0.2 }, T(58, 0, 0, 20), { rh: [0.12, -0.36, 0.46, "down"], lh: [-0.4, 0.2, 0.1, "out"] }],
  [1.2, { rh: [0.12, -0.34, 0.44, "down"] }],
  [2.0, { rf: [0.04, 0, 0, 4], left_leg: L(10, 180, 0, 80), drop: 0.04 }, T(4), H2(0.34, 0.16, 0.2, "back")]);
more("hopscotch", `pick up on one foot: hopscotch_pick_up; throw and pick up: underhand_toss | hopscotch_pick_up; hop up and turn: hopscotch_hop | turn | hopscotch_pick_up; one foot balance: hopscotch_pick_up | single_leg_hop(times=2); full turn: underhand_toss | hopscotch_hop | turn | hopscotch_pick_up | hopscotch_hop; hop fast and turn: hopscotch_hop(speed=1.3) | turn; careful pick up: hopscotch_pick_up(speed=0.7); hop out and back: hopscotch_hop | turn | hopscotch_hop | jump; two rounds: hopscotch_hop | turn | hopscotch_hop | hopscotch_hop | turn | hopscotch_hop; jump off the end: hopscotch_hop | jump; toss again: hopscotch_pick_up | underhand_toss`);

// ---- tag games
act("tag_freeze", "Freeze tag: tagged while running, stop dead and hold still with the legs apart and arms out wide, waiting for a teammate to crawl through or tag you free.",
  [0, GND(), F(0.14, 0.2, 0.14, -0.2, 0.1, 6), T(14, 0, 0, 0), { right_arm: A(40, 0, 0, 90), left_arm: A(30, 180, 0, 90) }],
  [0.3, F(0.26, 0.1, 0.26, -0.1, 0.06), T(4), { right_arm: A(90, 90, 0, 6), left_arm: A(90, 90, 0, 6) }],
  [2.4, T(4, 0, 0, -4), { right_arm: A(88, 90, 0, 6), left_arm: A(88, 90, 0, 6) }],
  [2.8, F(0.14, 0, 0.14, 0, 0.04), T(4), { right_arm: A(20, 90, 0, 20), left_arm: A(20, 90, 0, 20) }]);
act("tag_flag_grab", "Flag grab: closing on the runner, reach low and fast for the flag hanging at their hip, snatch it, and hold it up.",
  [0, GND(), F(0.16, 0.12, 0.16, -0.12, 0.2), T(24, 0, 0, -10), H2(0.3, 0.12, 0.3, "down")],
  [0.35, F(0.18, 0.34, 0.16, -0.2, 0.34), T(40, -14, 0, -10), { rh: [0.14, -0.02, 0.86, "down"], lh: [-0.36, 0.2, 0.06, "out"] }],
  [0.6, { rh: [0.2, 0.0, 0.6, "down"] }, T(30, -8, 0, -6)],
  [1.1, F(0.14, 0.06, 0.14, -0.06, 0.06), T(4), { rh: [0.2, 0.92, 0.16, "out"], lh: [-0.3, 0.1, 0.1, "out"] }],
  [1.6, { rh: [0.2, 0.9, 0.16, "out"] }]);
more("tag_games", `freeze: run(pace=sprint, times=2) | tag_freeze; freeze tag: run(pace=sprint, times=2) | tag_freeze; grab the flag: run(pace=sprint, times=2) | tag_flag_grab; dodge and freeze: dodge | tag_freeze; chase and grab: run(pace=sprint, times=3) | dodge | tag_flag_grab; run home with the flag: tag_flag_grab | run(pace=sprint, times=4); tag back: raid_touch | backpedal(times=2) | run(pace=sprint, times=2); sharks and minnows run: run(pace=sprint, times=2) | dodge | run(pace=sprint, times=2) | spin_move; free a teammate: run(pace=sprint, times=2) | raid_touch`);

// ---- four square: open-handed hits of the ball after one bounce
more("four_square", `serve after a bounce: underhand_serve; return to the next square: push_throw; low return: underhand_serve(speed=0.8); spike it down: overhead_arm_strike; ready in the square: ready_arms(hold=1) | shuffle(times=1); shuffle and return: shuffle(times=1) | push_throw; back up and hit: backpedal(times=1) | push_throw; two hits: push_throw | push_throw; serve and ready: underhand_serve | ready_arms(hold=1); spike and ready: overhead_arm_strike | ready_arms(hold=1); dodge out of the way: dodge; jump over the ball: jump`);
// the stone is picked up balanced on one foot, not with a two-footed scoop
more("hopscotch", `pick up the stone: hopscotch_pick_up`, { replace: true });

// ---- pole dancing (gear.js stands the pole at the hands; moves named pole_spin* are carried round it)
const PH = (y, hz = 0.22) => ({ rh: [0.02, y, hz, "out"], lh: [-0.02, y - 0.42, hz + 0.02, "down"] });
act("pole_spin_chair", "Chair spin: hands on the pole one above the other, step round and swing off the floor with the knees together and bent up in front as if sitting in a chair, and land softly.",
  [0, GND(), F(0.12, -0.1, 0.12, 0.1, 0.02), T(0), PH(0.98)],
  [0.5, GND(-30), { rf: [0.12, 0, 0.1, 0], left_leg: L(20, 160, 0, 30), drop: 0.04 }],
  [0.9, { body: B(0, -120, 0, 0.14, 1) }, { right_leg: L(90, 0, 0, 90), left_leg: L(90, 0, 0, 90) }, T(-6)],
  [1.6, { body: B(0, -330, 0, 0.08, 1) }],
  [2.2, { body: B(0, -480, 0, -0.04, 1) }],
  [2.6, GND(-540), F(0.12, 0, 0.12, 0.1, 0.1), T(4)],
  [3.0, GND(-540), F(0.1, 0, 0.1, 0, 0), T(-4)]);
act("pole_spin_back_hook", "Back hook spin: hands on the pole, swing round with the inside leg hooked round the pole behind the knee and the outside leg stretched long behind, chest lifted, and land.",
  [0, GND(), F(0.12, -0.1, 0.12, 0.1, 0.02), T(0), PH(0.98)],
  [0.5, GND(-30), { rf: [0.12, 0, 0.1, 0], left_leg: L(20, 160, 0, 30), drop: 0.04 }],
  [0.9, { body: B(0, -120, 0, 0.14, 1) }, { right_leg: L(70, 20, 0, 110), left_leg: L(30, 180, 0, 10) }, T(-12, 0, 0, -10)],
  [1.6, { body: B(0, -330, 0, 0.08, 1) }],
  [2.2, { body: B(0, -480, 0, -0.04, 1) }],
  [2.6, GND(-540), F(0.12, 0, 0.12, 0.1, 0.1), T(4)],
  [3.0, GND(-540), F(0.1, 0, 0.1, 0, 0), T(-4)]);
act("pole_climb", "Pole climb: hands high on the pole, pull the knees up and grip the pole between the shins and feet, stand up the legs to reach higher, and climb down again.",
  [0, GND(), F(0.1, 0.0, 0.1, 0.06, 0.02), T(0), PH(0.98)],
  [0.7, AIR(0.3), { right_leg: L(70, 4, 0, 100), left_leg: L(60, 4, 0, 100) }, T(-4), PH(0.9)],
  [1.4, AIR(0.6), { right_leg: L(20, 4, 0, 20), left_leg: L(26, 4, 0, 30) }, T(0), PH(0.98)],
  [2.1, AIR(0.6), { right_leg: L(70, 4, 0, 100), left_leg: L(60, 4, 0, 100) }, PH(0.62)],
  [2.8, AIR(0.9), { right_leg: L(20, 4, 0, 20), left_leg: L(26, 4, 0, 30) }, PH(0.98)],
  [4.0, AIR(0.3), { right_leg: L(40, 4, 0, 50), left_leg: L(40, 4, 0, 50) }, PH(0.98)],
  [4.6, GND(), F(0.1, 0.0, 0.1, 0.06, 0.02), T(0), PH(0.98)]);
act("pole_body_wave", "Pole body wave: standing close with one hand high on the pole, roll the body against it from the chest down through the hips and knees, twice, slow and smooth.",
  [0, GND(), F(0.12, 0.0, 0.12, 0.08, 0.02), T(0), { rh: [0.02, 0.98, 0.22, "out"], left_arm: A(40, 60, 0, 30) }],
  [0.6, T(-14, 0, 0, -10), F(0.12, 0.0, 0.12, 0.08, 0.04)],
  [1.2, T(10, 0, 0, 6), F(0.12, 0.0, 0.12, 0.08, 0.14)],
  [1.8, T(0), F(0.12, 0.0, 0.12, 0.08, 0.02)],
  [2.4, T(-14, 0, 0, -10), F(0.12, 0.0, 0.12, 0.08, 0.04)],
  [3.0, T(10, 0, 0, 6), F(0.12, 0.0, 0.12, 0.08, 0.14)],
  [3.6, T(0), F(0.12, 0.0, 0.12, 0.08, 0.02)]);
more("pole_dancing", `chair spin: pole_spin_chair; back hook spin: pole_spin_back_hook; pole climb: pole_climb; body wave: pole_body_wave; spin combo: pole_spin | pole_spin_chair; climb and sit: pole_climb | pole_sit; climb and invert: pole_climb | pole_invert; wave and spin: pole_body_wave | pole_spin_back_hook; three spins: pole_spin | pole_spin_chair | pole_spin_back_hook`, { owns: /^pole_(spin|sit|invert|climb|body)/ });

// ---- aerial silks (gear.js hangs the fabric from the rig through the hands to the floor)
const longL = { right_leg: L(4, 0, 0, 4), left_leg: L(4, 0, 0, 4) };
const highHands = (y = 1.0) => ({ rh: [0.03, y, 0.1, "out"], lh: [-0.03, y - 0.06, 0.1, "out"] });
act("silks_foot_lock", "Aerial silks foot lock: hanging from the fabric, draw the right knee up and wrap the silk round the foot, step down on the lock to stand up tall in the air, then unwrap and hang again.",
  [0, AIR(0.6), longL, T(-4), highHands()],
  [0.8, { right_leg: L(90, 10, 0, 100), left_leg: L(20, 0, 0, 20) }, T(-2)],
  [1.4, { right_leg: L(80, 40, 30, 110) }, T(10, 0, 0, 10)],
  [2.0, { right_leg: L(70, 10, 0, 100), left_leg: L(60, 0, 0, 90) }, T(6)],
  [2.8, AIR(0.9), longL, T(0), highHands(0.78)],
  [4.0, AIR(0.9), longL, T(-2, 0, 0, -10), { rh: [0.03, 0.78, 0.1, "out"], left_arm: A(90, 90, 0, 10) }],
  [4.8, AIR(0.6), longL, T(-4), highHands()]);
act("silks_split", "Aerial silks split: standing in a foot lock high on the fabric, hold on with both hands and open the legs into a front split in the air, hold it, and close back to the lock.",
  [0, AIR(0.9), longL, T(0), highHands(0.78)],
  [1.0, { right_leg: L(80, 0, 0, 0), left_leg: L(60, 180, 0, 0) }, T(-6, 0, 0, -10), highHands(0.7)],
  [2.6, { right_leg: L(84, 0, 0, 0), left_leg: L(64, 180, 0, 0) }, T(-8, 0, 0, -12)],
  [3.6, longL, T(0), highHands(0.78)]);
act("silks_russian_climb", "Aerial silks Russian climb: hands high on the silk, knees up, pinch the fabric between the feet, stand up on it to reach higher, and repeat.",
  [0, AIR(0.5), longL, T(-4), highHands()],
  [0.7, { right_leg: L(80, 4, 0, 110), left_leg: L(80, 4, 0, 110) }, T(-8), highHands(0.9)],
  [1.4, AIR(0.9), longL, T(-2), highHands(1.0)],
  [2.1, { right_leg: L(80, 4, 0, 110), left_leg: L(80, 4, 0, 110) }, T(-8), highHands(0.9)],
  [2.8, AIR(1.3), longL, T(-2), highHands(1.0)],
  [3.6, AIR(1.3), longL, T(-4), highHands()]);
more("aerial_silks", `foot lock: silks_foot_lock; split: silks_split; russian climb: silks_russian_climb; climb and lock: silks_russian_climb | silks_foot_lock; lock and split: silks_foot_lock | silks_split; climb and invert: silks_russian_climb | silks_straddle_invert; full routine: silks_russian_climb | silks_foot_lock | silks_split | silks_straddle_invert`);

// ---- ball games built from real skills already in the library
more("tetherball", `wind up and hit: hands_up_ready(hold=0.5) | overhead_arm_strike; fist hit high: overhand_punch | overhead_arm_strike; block and hit back: arms_up_block | overhead_arm_strike; jump and hit: jump | overhead_arm_strike; backhand and forehand: one_hand_backhand | overhead_arm_strike; shuffle round: shuffle(times=2) | overhead_arm_strike; serve and follow: overhand_punch | shuffle(times=1) | overhead_arm_strike; finish it: overhead_arm_strike | overhead_arm_strike | fist_pump; duck the ball: low_crouch | hands_up_ready(hold=0.5); two fist and block: two_fist_punch | arms_up_block; ready and serve: hands_up_ready(hold=1) | overhand_punch; three hits: overhead_arm_strike | one_hand_backhand | overhead_arm_strike`);
more("slamball", `bounce and dunk: trampoline_bounce(times=2) | dunk; dribble and lay up: hand_dribble(times=2) | running_lay_up; pass and dunk: chest_pass | trampoline_bounce(times=1) | dunk; block the dunk: trampoline_bounce(times=1) | arms_up_block; check and dribble: body_check | hand_dribble(times=2); fadeaway off the bounce: trampoline_bounce(times=1) | fadeaway_jump; bounce pass and cut: bounce_pass | run(pace=sprint, times=2); fast break: hand_dribble(times=2) | running_lay_up; jump shot off the dribble: hand_dribble(times=2) | one_hand_set_shot; rebound and dunk: arms_up_block | trampoline_bounce(times=1) | dunk`);
more("throwball", `catch and throw back: two_hand_catch_high | two_hand_overhead_throw; jump throw: jump | two_hand_overhead_throw; push throw from the back: shuffle(times=1) | push_throw; serve throw: two_hand_overhead_throw(speed=0.8); quick return: two_hand_catch_high | push_throw; low catch and throw: low_scoop | two_hand_overhead_throw; dive and catch: side_dive; ready and throw: ready_arms(hold=1) | two_hand_overhead_throw`);

// ---- scootering (gear.js puts the deck under the standing left foot and the bar in the hands)
const deck = (d = 0.08) => ({ lf: [-0.03, 0, 0.12, 2], rf: [0.03, 0, -0.16, 20], drop: d });
const sbar = (lean = 14) => on(T(lean, 0, 0, -6), H2(0.2, 0.1, 0.42, "out"));
act("scooter_brake", "Scooter braking: gliding along, the back foot moves to the rear fender and presses it down onto the wheel while the knees bend and the weight goes back, slowing to a stop.",
  [0, deck(), sbar(12)],
  [0.5, { lf: [-0.03, 0, 0.12, 2], rf: [0.04, 0.06, -0.34, 10], drop: 0.08 }, sbar(10)],
  [0.8, { lf: [-0.03, 0, 0.12, 2], rf: [0.04, 0.02, -0.36, 10], drop: 0.16 }, T(4, 0, 0, -6)],
  [1.8, { lf: [-0.03, 0, 0.12, 2], rf: [0.04, 0.02, -0.36, 10], drop: 0.16 }, T(2, 0, 0, -6)],
  [2.3, deck(), sbar(12)]);
cyc("scooter_carve", "Scooter carving: both feet on the deck, knees bent low, lean the whole body and the bar into a turn one way and then the other in smooth S-curves.", 2.4,
  [0, deck(0.14), sbar(16)],
  [0.6, { body: B(0, -8, 12, 0, 0) }, deck(0.18), T(16, -8, 4, -6)],
  [1.2, { body: B(0, 0, 0, 0, 0) }, deck(0.14), T(16, 0, 0, -6)],
  [1.8, { body: B(0, 8, -12, 0, 0) }, deck(0.18), T(16, 8, -4, -6)]);
hold("scooter_tuck", "Scooter downhill tuck: both feet on the deck, crouch low with the chest down near the bar and the elbows in to cut the wind.",
  deck(0.3), T(40, 0, 0, -30), H2(0.18, 0.06, 0.4, "out"));
more("scootering", `brake: scooter_push(times=2) | scooter_brake; carve: scooter_carve(times=2); downhill tuck: scooter_push(times=2) | scooter_tuck(hold=2); push and carve: scooter_push(times=3) | scooter_carve; ride and brake: scooter_ride | scooter_brake; hop and carve: scooter_bunny_hop | scooter_carve; push hop and brake: scooter_push(times=2) | scooter_bunny_hop | scooter_brake; tuck and carve: scooter_tuck(hold=1) | scooter_carve; commute: scooter_push(times=3) | scooter_ride | scooter_brake; skatepark line: scooter_push(times=2) | scooter_bunny_hop | scooter_carve | scooter_bunny_hop; slow down: scooter_carve | scooter_brake`);

// ---- foosball: leaning over the table, a rod in each hand (gear.js fits the table to the hands)
const rods = { rh: [0.24, 0.04, 0.42, "back"], lh: [-0.2, 0.04, 0.42, "back"] };
act("foosball_pull_shot", "Foosball pull shot: with the ball set beside a forward player, slide that rod across fast with the right hand and snap the wrist to shoot as the man lines up with the gap.",
  [0, GND(), F(0.18, -0.04, 0.18, 0.1, 0.08), T(16, 0, 0, 14), rods],
  [0.6, T(18, 4, 0, 16), { rh: [0.12, 0.04, 0.42, "back"] }],
  [0.9, T(18, 0, 0, 16), { rh: [0.34, 0.04, 0.42, "back"] }],
  [1.0, { rh: [0.34, 0.1, 0.44, "down"] }],
  [1.3, { rh: [0.32, 0.04, 0.42, "back"] }],
  [1.8, T(16, 0, 0, 14), rods]);
act("foosball_goalie_block", "Foosball goalie: both hands on the goalie and defence rods, sliding them together side to side to track the ball and block the shot.",
  [0, GND(), F(0.18, -0.04, 0.18, 0.1, 0.08), T(14, 0, 0, 14), rods],
  [0.4, { rh: [0.32, 0.04, 0.42, "back"], lh: [-0.12, 0.04, 0.42, "back"] }, T(14, -4, 0, 14)],
  [0.8, { rh: [0.16, 0.04, 0.42, "back"], lh: [-0.28, 0.04, 0.42, "back"] }, T(14, 4, 0, 14)],
  [1.2, { rh: [0.3, 0.04, 0.42, "back"], lh: [-0.14, 0.04, 0.42, "back"] }, T(14, -2, 0, 14)],
  [1.6, rods, T(14, 0, 0, 14)]);
act("foosball_pass", "Foosball pass: from the five-man rod, tap the ball sideways to set it, then pass it forward to the three-bar with a quick wrist roll of the left hand.",
  [0, GND(), F(0.18, -0.04, 0.18, 0.1, 0.08), T(16, 0, 0, 14), rods],
  [0.4, { lh: [-0.26, 0.04, 0.42, "back"] }],
  [0.7, { lh: [-0.14, 0.04, 0.42, "back"] }],
  [0.9, { lh: [-0.14, 0.1, 0.44, "down"] }],
  [1.4, rods]);
more("foosball", `pull shot: foosball_pull_shot; goalie block: foosball_goalie_block; pass: foosball_pass; pass and shoot: foosball_pass | foosball_pull_shot; block and pass: foosball_goalie_block | foosball_pass; rally and shoot: foosball_play(times=2) | foosball_pull_shot; score: foosball_pull_shot | fist_pump; full point: foosball_goalie_block | foosball_pass | foosball_pull_shot | fist_pump; two shots: foosball_pull_shot | foosball_pull_shot; defend: foosball_goalie_block | foosball_goalie_block; set and pass: foosball_play(times=1) | foosball_pass; quick shot: foosball_pull_shot(speed=1.3)`);
