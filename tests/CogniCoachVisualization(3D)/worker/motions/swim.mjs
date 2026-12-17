import { K, S, P, N, B, L, A, cyc, motion } from "./kit.mjs";
// Prone in the water. Hand points are in the BODY frame: up (+y) is toward the head (forward in the pool), -z is up out of the
// water, +z is down into it. The surface is about z = -0.06 from the middle of the body.
// Freestyle. The body rolls to the recovering side, the elbow leads out of the water and stays highest, the relaxed forearm
// swings past it and the hand enters in FRONT of the shoulder, then reaches. The other arm pulls under the body.
const roll = (r) => ({ body: B(86, 0, 0, 0, 1), spine: S(0, r, 0), pelvis: P(0, r * 0.6, 0) });
// One arm's whole stroke, from full reach; the other is half a stroke behind.
const CRAWL = [
  [0.00, [0.20, 1.10, 0.02, [0.6, 0.2, -0.6]]],      // full reach in front, just under the surface
  [0.20, [0.24, 0.98, 0.20, [0.8, 0.5, -0.5]]],      // catch: fingers tip down, elbow stays up
  [0.38, [0.20, 0.62, 0.40, [1, 0.3, -0.3]]],        // pull: forearm vertical under the shoulder
  [0.55, [0.16, 0.22, 0.32, [1, -0.2, -0.5]]],       // under the hips
  [0.70, [0.32, -0.12, 0.02, [0.5, 0.2, -1]]],       // push past the hip
  [0.82, [0.42, 0.06, -0.20, [0.75, 0, -0.8]]],      // elbow lifts the hand out
  [0.99, [0.58, 0.46, -0.22, [0.35, 0, -1]]],        // high elbow, forearm hanging over the water beside the shoulder
  [1.14, [0.44, 0.84, -0.20, [0.5, 0, -1]]],         // forearm swings forward of the elbow
  [1.28, [0.25, 1.06, -0.08, [0.7, 0.1, -0.8]]],     // enters in front of the head
];
// Butterfly: both arms together. They swing low and nearly straight over the water at the sides while the chest is up, and
// enter in front of the shoulders.
const FLY = [
  [0.00, [0.22, 1.10, 0.00, [1, 0, -0.5]]],          // entry: hands in front of the shoulders
  [0.18, [0.34, 1.04, 0.16, [1, 0.3, -0.4]]],        // press out and catch
  [0.38, [0.30, 0.66, 0.40, [1, 0.3, -0.2]]],        // pull in with high elbows
  [0.55, [0.16, 0.24, 0.34, [1, 0, -0.4]]],          // hands close under the belly
  [0.70, [0.34, -0.10, 0.02, [0.6, 0, -1]]],         // push out past the hips
  [0.82, [0.62, 0.06, -0.22, [0.5, 0.2, -1]]],       // out of the water, thumbs down
  [0.96, [0.88, 0.50, -0.30, [0.2, -0.3, -1]]],      // wide and straight over the water
  [1.10, [0.62, 0.96, -0.24, [0.5, 0, -1]]],         // forward
];
// Backstroke: on the back (+z is up out of the water). Straight arm up over the shoulder, entry above the head, bent-arm pull.
const BACK = [
  [0.00, [0.26, 1.10, -0.06, [1, 0, -0.4]]],         // entry behind the head, little finger first
  [0.22, [0.52, 0.86, -0.22, [0.3, -0.6, -1]]],      // catch, deep to the side
  [0.44, [0.60, 0.46, -0.14, [0.2, -0.9, -0.6]]],    // elbow bent, hand passing the shoulder
  [0.62, [0.48, 0.06, -0.16, [0.8, 0, -0.6]]],       // push to the hip
  [0.75, [0.32, -0.14, -0.04, [1, 0, -0.3]]],        // hand by the thigh
  [0.88, [0.30, -0.02, 0.26, [1, 0, -0.3]]],         // straight arm leaves the water, thumb first
  [1.08, [0.28, 0.48, 0.62, [1, 0, 0]]],             // straight up over the shoulder
  [1.26, [0.26, 0.92, 0.42, [1, 0, -0.2]]],
];
const mirrorH = ([x, y, z, h]) => [-x, y, z, [-h[0], h[1], h[2]]], smoothAt = (xs, ys, t) => hermite(xs, ys, pchipSlopes(xs, ys), t);
import { hermite, pchipSlopes } from "../src/rig.js";
function along(path, T, t) {
  t = ((t % T) + T) % T;
  const e = [...path.slice(-2).map(([a, p]) => [a - T, p]), ...path, ...path.slice(0, 2).map(([a, p]) => [a + T, p])], x = e.map((q) => q[0]);
  const f = (g) => smoothAt(x, e.map((q) => g(q[1])), t);
  return [f((p) => p[0]), f((p) => p[1]), f((p) => p[2]), [0, 1, 2].map((i) => f((p) => p[3][i]))];
}
const beat = (s) => ({ raise: 2 + 9 * Math.max(0, s), knee: 5 + 14 * Math.max(0, s) });
function strokes(T, n, make) { return Array.from({ length: n }, (_, i) => K(Math.round(1e4 * i * T / n) / 1e4, make(i / n, i * T / n))); }
const cr = (u) => Math.cos(2 * Math.PI * u);

const crawl = (breath) => strokes(1.4, 20, (u, t) => {
  const r = -36 * cr(u - 0.16), b = breath ? Math.max(0, cr(u - 0.7)) : 0, l = beat(Math.sin(2 * Math.PI * 3 * u)), m = beat(-Math.sin(2 * Math.PI * 3 * u));
  return { ...roll(r), neck: N(-12, -r * 0.85 + 62 * b * b, 0), rh: along(CRAWL, 1.4, t), lh: mirrorH(along(CRAWL, 1.4, t + 0.7)), right_leg: L(l.raise, 0, 0, l.knee), left_leg: L(m.raise, 0, 0, m.knee) };
});
motion("front_crawl", "Front crawl (freestyle) swimming: high-elbow recovery over the water, hands entering in front of the head, body roll, flutter kick and a breath to the side.", "cycle", crawl(true), { period: 1.4 });
motion("front_crawl_sprint", "Sprint freestyle with the face down: the crawl stroke without a breath.", "cycle", crawl(false), { period: 1.4 });
// Looking ahead: once a stroke the eyes come up in front as that hand presses, then the face drops back.
motion("freestyle_sighting", "Open-water sighting: freestyle with the eyes lifted forward just over the surface once every stroke, then the face drops back in.", "cycle",
  strokes(1.4, 20, (u, t) => { const k = crawl(false)[Math.round(u * 20) % 20][1], s = Math.max(0, cr(u - 0.2)) ** 2; return { ...k, spine: S(k.spine ? k.spine.lean - 10 * s : -10 * s, k.spine ? k.spine.twist : 0, k.spine ? k.spine.side : 0), neck: N(-12 - 46 * s, k.neck.turn * (1 - s), 0) }; }), { period: 1.4 });
motion("butterfly_stroke", "Butterfly stroke: both arms swing wide over the water together and enter in front of the shoulders, chest lifting to breathe, two dolphin kicks per stroke.", "cycle",
  strokes(1.25, 18, (u, t) => {
    const up = Math.max(0, cr(u - 0.66)), k2 = Math.max(0, cr(2 * (u - 0.04))), h = along(FLY, 1.25, t);
    return { body: B(86 - 12 * up, 0, 0, 0, 1), spine: S(4 - 16 * up, 0, 0), pelvis: P(6 - 14 * k2, 0, 0), neck: N(up > 0 ? -8 - 34 * up : -4, 0, 0), rh: h, lh: mirrorH(h), right_leg: L(4 + 14 * k2, 0, 0, 4 + 36 * k2), left_leg: L(4 + 14 * k2, 0, 0, 4 + 36 * k2) };
  }), { period: 1.25 });
motion("back_crawl", "Backstroke: on the back, straight-arm recovery over the shoulder, entry above the head, bent-arm pull at the side, body roll and flutter kick.", "cycle",
  strokes(1.4, 20, (u, t) => {
    const r = 30 * cr(u - 0.2), l = beat(Math.sin(2 * Math.PI * 3 * u)), m = beat(-Math.sin(2 * Math.PI * 3 * u));
    return { body: B(-86, 0, 0, 0, 1), spine: S(-2, r, 0), pelvis: P(0, r * 0.6, 0), neck: N(8, -r, 0), rh: along(BACK, 1.4, t), lh: mirrorH(along(BACK, 1.4, t + 0.7)), right_leg: L(l.raise, 0, 0, l.knee), left_leg: L(m.raise, 0, 0, m.knee) };
  }), { period: 1.4 });
// Sidestroke with a real scissor kick: from the glide the knees draw up together, the top leg reaches forward and the bottom
// leg back (wide open, about 100 degrees between the thighs), then both sweep shut and straight like closing scissors - the
// drive - and the swimmer glides on the side with the bottom arm reaching ahead. (The old kick never opened the legs.)
const SIDE = { body: B(88, 0, -80, 0, 1) }, glide = { left_arm: A(170, 5, 0, 5), right_arm: A(20, 170, 0, 10), right_leg: L(2, 0, 0, 2), left_leg: L(2, 0, 0, 2), spine: S(0) };
cyc("sidestroke", "Sidestroke: lying on the left side in the water, the lower arm reaching forward and pulling while the upper arm pushes back, with a wide scissor kick that snaps the legs together.", 1.8,
  [0, SIDE, glide],
  [0.45, { left_arm: A(95, 5, 0, 90), right_arm: A(80, 10, 0, 100), right_leg: L(50, 0, 0, 100), left_leg: L(40, 0, 0, 105), spine: S(4) }],
  [0.72, { left_arm: A(140, 5, 0, 30), right_arm: A(60, 120, 0, 40), right_leg: L(75, 0, 0, 15), left_leg: L(30, 180, 0, 70), spine: S(2) }],
  [0.98, glide]);
