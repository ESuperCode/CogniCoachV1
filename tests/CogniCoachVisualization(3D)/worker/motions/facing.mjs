// A throw, a hit or a shot leaves in front of the athlete: when the fast hand comes to its release the chest must
// look that way too. Run over every motion of the library by check.mjs.
import { track } from "./probe.mjs"; import { MOTIONS as DB } from "../src/db.js";
const SENDS = /throw|shot|discus|pass|serve|pitch|bowl|toss|spike|smash|strike|punch|jab|hook|flick|swing|hurl|putt|drive|forehand|backhand/;
const NOT = /^(knee_drive|hammer_throw|shoulder_throw|hip_throw|spinning_hook_kick|\w*backfist\w*|cable_\w+|kettlebell_swing)$/;   // leave over the shoulder, or send nothing forward
export const senders = () => Object.keys(DB).filter((n) => SENDS.test(n) && !NOT.test(n));
export function facingFault(name) {
  const { r, pts } = track(name); let at = 0, top = 3;
  const sp = (i) => Math.hypot(...[0, 1, 2].map((k) => pts[i].right_hand[k] - pts[i - 1].right_hand[k])) * r.fps;
  for (let i = 1; i < pts.length; i++) top = Math.max(top, sp(i));
  for (let i = 1; i < pts.length; i++) if (sp(i) > top * 0.6) at = i;   // the last of the fast hand: the release or the hit
  if (!at) return "";
  const p = pts[at], a = p.right_upper_arm || p.right_shoulder, c = p.left_upper_arm || p.left_shoulder, f = (a[0] - c[0]) / Math.hypot(a[0] - c[0], a[2] - c[2]);
  return f < -0.1 ? `lets go with the chest ${Math.round(Math.acos(f) * 57.3)} degrees away from the target` : "";
}
