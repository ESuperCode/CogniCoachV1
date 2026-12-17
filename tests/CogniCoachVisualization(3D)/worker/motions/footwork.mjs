// Footwork that travels. The player moves a clip by its planted feet (a foot on the floor cannot slide), so a move that
// should cover ground has, at every moment, one foot on the floor moving against the direction of travel and the other
// one off the floor: then any rule for which foot holds gives the same travel. (The old backpedal and shuffle had both feet
// on the floor moving alike, and stayed on the spot.)
import { T, A, P, K, B, L, on, cyc as kcyc, motion } from "./kit.mjs";
// Legs and hips are the move; arms and trunk are soft, so a ball, a guard or a stick can be played over them (as before).
const SOFT = { soft: ["right_arm", "left_arm", "spine", "neck"] };
const cyc = (name, what, period, ...keys) => motion(name, what, "cycle", keys.map(([t, ...p], i) => K(t, on(i ? {} : { pelvis: P() }, ...p))), { period, ...SOFT });
const pump = (k) => ({ right_arm: A(36 + 14 * k, k > 0 ? 8 : 168, 0, 85), left_arm: A(36 - 14 * k, k > 0 ? 168 : 8, 0, 85) });
// Backpedal: short quick steps backwards on the balls of the feet, hips low, chest over the knees. A step is 0.25 s and
// 30 cm: the planted foot passes from behind the hips to in front of them while the other reaches back low.
cyc("backpedal", "Backpedal: short quick steps backward on the balls of the feet, low hips, chest over the knees, arms pumping.", 0.5,
  [0, { rf: [0.13, 0, -0.15, 6], lf: [-0.13, 0.03, 0.15, 6], drop: 0.14 }, T(16, 0, 0, -12), pump(1)],
  [0.125, { rf: [0.13, 0, 0, 6], lf: [-0.13, 0.09, 0, 6], drop: 0.15 }, T(16, 0, 0, -12), pump(0)],
  [0.25, { rf: [0.13, 0.03, 0.15, 6], lf: [-0.13, 0, -0.15, 6], drop: 0.14 }, T(16, 0, 0, -12), pump(-1)],
  [0.375, { rf: [0.13, 0.09, 0, 6], lf: [-0.13, 0, 0, 6], drop: 0.15 }, T(16, 0, 0, -12), pump(0)]);
// Defensive shuffle to the right (side=left: to the left): the trail (left) foot pushes while the lead (right) foot
// reaches out low, then the lead foot holds while the trail foot snaps in; the feet never cross or touch. 28 cm a push.
const ready = (side = 0) => ({ ...T(24, 0, side, -18), right_arm: A(42, 45, -20, 70), left_arm: A(42, 45, -20, 70) });
cyc("shuffle", "Lateral defensive shuffle to the athlete's right (side=left shuffles left): low stance, the lead foot reaches, the trail foot pushes and snaps back, feet never cross.", 0.46,
  [0, { rf: [0.17, 0, 0.02, 14], lf: [-0.17, 0, 0.02, 14], drop: 0.2 }, ready()],
  [0.1, { rf: [0.29, 0.05, 0.02, 14], lf: [-0.24, 0, 0.02, 14], drop: 0.21 }, ready(-2)],
  [0.2, { rf: [0.31, 0, 0.02, 14], lf: [-0.31, 0, 0.02, 14], drop: 0.23 }, ready(-2)],
  [0.33, { rf: [0.24, 0, 0.02, 14], lf: [-0.24, 0.05, 0.02, 14], drop: 0.21 }, ready(1)]);

// Kickboard kick: holding a foam board out in front at the surface, arms straight, head up, flutter kick from the hips.
kcyc("kickboard_kick", "Kickboard kick: lying on the water holding a kickboard out in front with straight arms, head up, flutter kicking from the hips with nearly straight knees.", 0.5,
  [0, { body: B(78, 0, 0, 0, 1) }, { right_arm: A(158, 6, 0, 8), left_arm: A(158, 6, 0, 8) }, T(-4, 0, 0, -36), { right_leg: L(12, 0, 0, 20), left_leg: L(10, 180, 0, 5) }],
  [0.25, { right_leg: L(10, 180, 0, 5), left_leg: L(12, 0, 0, 20) }]);
