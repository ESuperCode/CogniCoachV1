// Gym exercises done on something: the body is where the bench, the box or the bar holds it (gear.js fits the apparatus).
import { F, H2, T, B, L, A, GND, act, cyc, hold } from "./kit.mjs";
// On your back on a bench: hips 0.57 m up, thighs sloping down, feet flat on the floor beside the bench.
const FLAT = { body: B(-90, 0, 0, -0.27, 1) }, FEET = { right_leg: L(24, 130, 0, 78), left_leg: L(24, 130, 0, 78) }, UP = (r, e = 3) => ({ right_arm: A(r, 10, 0, e), left_arm: A(r, 10, 0, e) }), LOW = (r) => ({ right_arm: A(r, 70, 70, 100), left_arm: A(r, 70, 70, 100) });
cyc("bench_press", "Bench press: lying on a flat bench with the feet on the floor, lower the bar to the chest with the elbows out, press it up to straight arms.", 2, [0, FLAT, FEET, T(0), UP(88)], [0.9, LOW(30)], [1.1, {}]);
cyc("skull_crusher", "Skull crusher: lying on a bench, upper arms still and straight up, bend the elbows so the weight comes down toward the forehead, straighten.", 1.8, [0, FLAT, FEET, T(0), UP(95)], [0.8, { right_arm: A(110, 5, 0, 120), left_arm: A(110, 5, 0, 120) }], [1, {}]);
hold("lie_on_bench", "Lying on the back on a flat bench, feet on the floor (combine with arm motions such as chest_fly).", FLAT, FEET, T(0));
const LEAN = { body: B(-48, 0, 0, -0.3, 1) }, SIT = { right_leg: L(44, 14, 0, 82), left_leg: L(44, 14, 0, 82) };
cyc("incline_press", "Incline press: leaning back on an inclined bench, press the weight up from the upper chest to straight arms.", 2, [0, LEAN, SIT, T(0), UP(132)], [0.9, LOW(72)], [1.1, {}]);
// Jumps and steps on a box. The body rises with the box; the page moves it forward over it.
const on = (h) => ({ body: B(0, 0, 0, h, 1) });
act("box_jump", "Box jump: swing the arms, dip, jump with both feet onto the box, land soft in a half squat and stand up tall.", [0, GND(), F(0.13, 0, 0.13, 0, 0.02), T(4), H2(0.26, 0.0, 0.06)], [0.4, F(0.13, 0, 0.13, 0, 0.3), T(38, 0, 0, -24), H2(0.3, 0.1, -0.4, "back")], [0.62, on(0.1), { rf: [0.12, -0.04, -0.04, 6], lf: [-0.12, -0.04, -0.04, 6], drop: 0 }, T(8), H2(0.24, 0.72, 0.36)], [0.84, on(0.46), F(0.13, 0.14, 0.13, 0.14, 0.4), T(26, 0, 0, -12), H2(0.28, 0.4, 0.5)], [1.04, on(0.2), F(0.15, 0.02, 0.15, 0.02, 0.3), T(34, 0, 0, -20), H2(0.28, 0.2, 0.5)], [1.5, on(0.5), F(0.13, 0, 0.13, 0, 0), T(3), H2(0.26, 0.0, 0.06)], [2, {}]);
act("step_up", "Step up: one foot flat on the box, drive through the heel to stand on top, then step back down.", [0, on(0), F(0.12, 0, 0.12, 0, 0), T(3), H2(0.28, 0, 0.04)], [0.5, { rf: [0.12, 0.4, 0.42, 6], lf: [-0.12, 0, 0, 6], drop: 0.02 }, T(16, 0, 0, -8), { rh: [0.26, 0.06, -0.2, "back"], lh: [-0.24, 0.26, 0.26, "down"] }], [1.1, on(0.39), { rf: [0.12, 0, 0.02, 6], lf: [-0.12, 0.3, 0.3, 4], drop: 0.01 }, T(4), { rh: [0.24, 0.26, 0.26, "down"], lh: [-0.26, 0.06, -0.2, "back"] }], [1.4, { lf: [-0.12, 0, 0, 6], drop: 0.01 }, H2(0.28, 0, 0.04)], [1.8, {}], [2.4, on(0.02), { rf: [0.12, 0.4, 0.42, 6], lf: [-0.12, 0, 0, 6], drop: 0.03 }, T(16, 0, 0, -8)], [2.9, on(0), F(0.12, 0, 0.12, 0, 0), T(3)]);
act("depth_jump", "Depth jump: step off the box, land on both feet and rebound straight up as fast as possible, land soft.", [0, on(0.4), F(0.12, 0, 0.12, 0, 0), T(3), H2(0.28, 0, 0.04)], [0.4, { rf: [0.12, -0.02, 0.34, 4], lf: [-0.12, 0, 0, 6], drop: 0.02 }], [0.72, on(0), F(0.14, 0.04, 0.14, 0.04, 0), T(12), H2(0.34, 0.16, -0.1)], [0.9, on(-0.24), F(0.15, 0, 0.15, 0, 0.24), T(26, 0, 0, -12), H2(0.32, 0.04, -0.34, "back")], [1.1, on(0.06), { rf: [0.13, -0.05, -0.02, 4], lf: [-0.13, -0.05, -0.02, 4], drop: 0 }, T(2), H2(0.24, 0.8, 0.3)], [1.36, on(0.42), T(2), H2(0.24, 1.0, 0.16)], [1.64, on(0), F(0.14, 0.02, 0.14, 0.02, 0.02), H2(0.3, 0.3, 0.4)], [1.84, on(-0.26), F(0.15, 0, 0.15, 0, 0.26), T(28, 0, 0, -14), H2(0.3, 0.2, 0.4)], [2.4, on(0), F(0.13, 0, 0.13, 0, 0), T(3), H2(0.28, 0, 0.04)]);
// Hands on a bench behind, heels on the floor: pelvis height, then where the fixed hands and heels are from it.
const dip = (p) => [{ body: B(0, 0, 0, p - 0.84, 1) }, { rf: [0.12, 0, Math.sqrt(Math.max(0.2, 0.76 - p * p)), 4], lf: [-0.12, 0, Math.sqrt(Math.max(0.2, 0.76 - p * p)), 4], drop: 0.84 - p }, T(2), H2(0.26, 0.47 - p, -0.2, "back")];
cyc("bench_dip", "Bench dip: hands on a bench behind the hips, heels on the floor, lower the body by bending the elbows straight back, press up.", 1.8, [0, ...dip(0.56)], [0.8, ...dip(0.32)], [1, {}]);
// Straight body turning about the heels (or the hands' line): a = the body's angle above level.
const D = Math.PI / 180, LEGS = { right_leg: L(2, 90, 0, 2), left_leg: L(2, 90, 0, 2) };
const row = (a) => { const s = Math.sin(a * D), c = Math.cos(a * D), p = 0.12 + 0.84 * s; return [{ body: B(-90 + a, 0, 0, p - 0.84, 1) }, LEGS, T(0), { rh: [0.3, 1.0 - p, -1.34 + 0.84 * c, "out", "w"], lh: [-0.3, 1.0 - p, -1.34 + 0.84 * c, "out", "w"] }]; };
cyc("inverted_row", "Inverted row: hanging under a bar with the heels on the floor and the body straight, pull the chest up to the bar.", 1.8, [0, ...row(13)], [0.7, ...row(31)], [0.9, {}]);
// feet: how high the feet are; hands: how high the hands are. Prone, straight, the hands under the shoulders.
const push = (feet, hands, sh, ho = 0.04) => { const s = (hands + sh - feet - 0.12) / 1.33, a = Math.asin(s), p = feet + 0.12 + 0.84 * s; return [{ body: B(90 - a / D, 0, 0, p - 0.84, 1) }, LEGS, T(0, 0, 0, -12), { rh: [0.26, hands + ho - p, 0.5 * Math.cos(a), "out", "w"], lh: [-0.26, hands + ho - p, 0.5 * Math.cos(a), "out", "w"] }]; };
cyc("decline_push_up", "Decline push-up: feet up on a bench, hands on the floor, lower the chest between the hands and press up.", 1.7, [0, ...push(0.4, 0, 0.42, 0.14)], [0.7, ...push(0.4, 0, 0.26, 0.14)], [0.85, {}]);
cyc("incline_push_up", "Incline push-up: hands on a bench, feet on the floor, lower the chest to the edge of the bench and press up.", 1.7, [0, ...push(0, 0.45, 0.56)], [0.7, ...push(0, 0.45, 0.2)], [0.85, {}]);
act("one_arm_row", "One-arm dumbbell row: one hand and one knee on a bench, back flat, pull the weight from a long arm up to the hip.", [0, GND(), { rf: [0.2, 0, -0.06, 10], drop: 0.04, left_leg: L(18, 0, 0, 108) }, T(76, 0, 0, -20), { rh: [0.22, -0.36, 0.42, "down"], lh: [-0.18, -0.26, 0.5, "down"] }], [0.6, T(74, 8, 0, -20), { rh: [0.24, 0.02, 0.14, "back"] }], [0.8, {}], [1.5, T(76, 0, 0, -20), { rh: [0.22, -0.36, 0.42, "down"] }]);
const pair = (y, z, hint, x = 0.24) => ({ rh: [x, y, z, hint, "w"], lh: [-x, y, z, hint, "w"] });
act("tire_flip", "Tire flip: deep squat with the chest against the tire and the hands under its edge, drive up with the legs, turn the hands over, then walk it up with long pushing steps until it falls.", [0, GND(), F(0.26, 0, 0.26, 0, 0.42, 20), T(46, 0, 0, -24), pair(-0.34, 0.5, "back")], [0.7, F(0.26, 0, 0.26, 0, 0.1, 20), T(34, 0, 0, -18), pair(-0.02, 0.5, "back")], [0.95, { rf: [0.2, 0.2, 0.3, 10], lf: [-0.2, 0, -0.16, 10], drop: 0.06 }, T(24, 0, 0, -10), pair(0.22, 0.5, "down")], [1.2, { rf: [0.2, 0, 0.34, 10], lf: [-0.2, 0.02, -0.3, 10], drop: 0.12 }, T(34, 0, 0, -20), pair(0.16, 0.6, "down")], [1.5, { lf: [-0.2, 0.14, 0.16, 10], rf: [0.2, 0, 0.02, 10], drop: 0.06 }, pair(0.2, 0.6, "down")], [1.7, { lf: [-0.2, 0, 0.36, 10], rf: [0.2, 0.03, -0.3, 10], drop: 0.12 }, T(34, 0, 0, -20), pair(0.24, 0.62, "down")], [2.0, T(36, 0, 0, -20), pair(0.3, 0.66, "down")], [2.7, F(0.18, 0, 0.18, 0, 0.02, 10), T(6), pair(0.04, 0.2, "back")]);
// Re-authored over the captured base motion, whose hands sat inside the thighs at the bottom (6 cm, more once the grip
// pass held them to the bar) and drifted apart on the way up.
cyc("upright_row", "Upright row: hands close together on a bar hanging in front of the thighs, pull it straight up the body to the chest with the elbows leading high and out, then lower it slowly.", 2.2,
  [0, GND(), F(0.14, 0, 0.14, 0, 0.02), T(2), H2(0.1, -0.1, 0.26, "back")],
  [0.8, T(0, 0, 0, -4), H2(0.08, 0.44, 0.12, "out")],
  [1.1, H2(0.08, 0.46, 0.12, "out")],
  [2.0, T(2), H2(0.1, -0.08, 0.26, "back")]);
// Re-authored over the captured base motion, whose feet slid 39 cm apart and together along the floor: the feet hop.
{
  const top = push(0, 0, 0.56, 0.12), body = top[0].body, at = (dr, legs) => [{ body: B(body.pitch, 0, 0, body.root + dr, 1) }, legs, top[2], top[3]];
  cyc("plank_jacks", "Plank jacks: in a high plank on straight arms, hop both feet out wide and back together like a jumping jack, hips level and still.", 1.0,
    [0, ...at(0, { right_leg: L(2, 90, 0, 2), left_leg: L(2, 90, 0, 2) })],
    [0.18, ...at(0.02, { right_leg: L(14, 90, 0, 6), left_leg: L(14, 90, 0, 6) })],
    [0.35, ...at(0, { right_leg: L(22, 90, 0, 2), left_leg: L(22, 90, 0, 2) })],
    [0.5, ...at(0, { right_leg: L(22, 90, 0, 2), left_leg: L(22, 90, 0, 2) })],
    [0.68, ...at(0.02, { right_leg: L(12, 90, 0, 6), left_leg: L(12, 90, 0, 6) })],
    [0.85, ...at(0, { right_leg: L(2, 90, 0, 2), left_leg: L(2, 90, 0, 2) })]);
}
