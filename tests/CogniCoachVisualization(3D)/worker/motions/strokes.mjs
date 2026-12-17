// Swimming rules, measured: hands travel forward ABOVE the water and backward BELOW it, and enter in front of the head.
import { track } from "./probe.mjs";
const RULES = { front_crawl: 1, freestyle_sighting: 1, front_crawl_sprint: 1, butterfly_stroke: 1, back_crawl: 1, dog_paddle: 0, breaststroke: 0 };
export function strokeFaults(name, over = RULES[name]) {
  const { r, pts: raw } = track(name + "(times=2)"), fw = Math.sign(raw[5].head[2] - raw[5].pelvis[2]), pts = raw.map((p) => ({ ...p, right_hand: [p.right_hand[0], p.right_hand[1], p.right_hand[2] * fw], left_hand: [p.left_hand[0], p.left_hand[1], p.left_hand[2] * fw], head: [p.head[0], p.head[1], p.head[2] * fw] })), out = r.report.issues.slice(), n = pts.length - 12;
  const mid = pts.slice(5, n).reduce((s, p) => s + (p.chest[1] + p.pelvis[1]) / 2, 0) / (n - 5), surface = mid + 0.07, info = {};
  for (const k of ["right_hand", "left_hand"]) {
    let hi = -9, lo = 9, badUp = 0, badDown = 0, entry = -9, nUp = 0;
    for (let i = 6; i < n; i++) {
      const p = pts[i][k], q = pts[i - 1][k], vz = (p[2] - q[2]) * 30, y = p[1] - surface;
      hi = Math.max(hi, y); lo = Math.min(lo, y);
      if (vz > 0.8) { nUp++; if (y < 0.03) badUp++; }
      if (vz < -0.8 && y > 0.02) badDown++;
      if (y < 0.04 && q[1] - surface >= 0.04) entry = p[2] - pts[i].head[2];
    }
    info[k] = [hi, lo, entry].map((x) => +x.toFixed(2)).join(" ");
    if (over) {
      if (badUp > nUp * 0.15) out.push(`${k} swings forward under the water (${badUp}/${nUp} frames)`);
      if (badDown > 2) out.push(`${k} pulls back above the water (${badDown} frames)`);
      if (entry < 0.1) out.push(`${k} enters ${(entry * 100).toFixed(0)} cm from the head, not in front of it`);
    } else if (hi > 0.12) out.push(`${k} leaves the water`);
  }
  return { out, info };
}
export const strokeNames = () => Object.keys(RULES);
if (process.argv[1].endsWith("strokes.mjs")) for (const s of strokeNames()) console.log(s, JSON.stringify(strokeFaults(s)));
