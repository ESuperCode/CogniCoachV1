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
