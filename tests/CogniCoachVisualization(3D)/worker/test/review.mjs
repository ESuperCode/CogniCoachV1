// Contact sheets for reviewing motion engine output without Unity: compiles each script with the real
// compiler, poses the rig with the same forward kinematics the compiler uses, and draws N moments of the
// clip from the front (top row) and the athlete's right side (bottom row) as an SVG.
//   node test/review.mjs entries.json out_dir [frames=10]
// entries.json: [{ "label": "...", "script": "...", "note": "..." }, ...]  ->  out_dir/<n>-<label>.svg
// Convert for viewing: convert -density 60 x.svg x.png  (or open the SVG in a browser).
import { build } from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, ".review-lib.mjs");
fs.writeFileSync(path.join(here, ".review-entry.js"),
  'export { compileScript } from "../src/script.js";\nexport * as rig from "../src/rig.js";\n');
await build({ entryPoints: [path.join(here, ".review-entry.js")], bundle: true, platform: "neutral", format: "esm",
  outfile: out, logLevel: "error", mainFields: ["module", "main"] });
const { compileScript, rig } = await import(pathToFileURL(out).href);

const [, , listFile, outDir, nArg] = process.argv;
const N = Number(nArg || 10);
const entries = JSON.parse(fs.readFileSync(listFile, "utf8"));
fs.mkdirSync(outDir, { recursive: true });

const STAND_SOLE_Y = rig.HIP_OFFSET[1] - rig.THIGH - rig.SHIN - rig.SOLE_DROP;
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));

function pose(f) {
  const local = {};
  for (const j of rig.JOINT_NAMES) local[j] = rig.frameRotation(f, j);
  local.body = rig.eulerToMatrix(f.positionx || 0, f.positiony || 0, f.positionz || 0);
  const world = rig.worldRotations(local);
  const p = rig.forwardKinematics(world);
  const lift = (f.rooty || 0) / rig.UNIT_TO_M;
  for (const k in p) p[k] = [p[k][0], p[k][1] + lift, p[k][2]];
  return p;
}

// view: front = camera in front of the athlete (athlete's right on the viewer's left); side = camera at
// the athlete's right (the athlete faces the viewer's right).
const project = (v, view) => (view === "front" ? [-v[0], -v[1], v[2]] : [v[2], -v[1], v[0]]);

function figure(p, view, ox, oy) {
  const segs = [];
  const L = (a, b, w, col) => segs.push({ a: project(p[a], view), b: project(p[b], view), w, col });
  L("pelvis", "neck", 17, "#1f7ae0");
  for (const [s, col] of [["right", "#ff6d05"], ["left", "#8a3c08"]]) {
    L(s + "_shoulder", s + "_elbow", 7, col); L(s + "_elbow", s + "_hand", 6.5, col);
    L(s + "_hip", s + "_knee", 8, s === "right" ? "#2e9bff" : "#0d4f94"); L(s + "_knee", s + "_foot", 7.5, s === "right" ? "#2e9bff" : "#0d4f94");
  }
  L("right_shoulder", "left_shoulder", 6, "#1f7ae0"); L("right_hip", "left_hip", 8, "#1f7ae0");
  // nearer to the camera drawn last (front view: +z is towards the camera; side view: +x is)
  segs.sort((u, v) => (u.a[2] + u.b[2]) - (v.a[2] + v.b[2]));
  const h = project(p.head, view);
  let svg = "";
  const headDepth = h[2];
  let headDrawn = false;
  for (const s of segs) {
    if (!headDrawn && (s.a[2] + s.b[2]) / 2 > headDepth) { svg += `<circle cx="${ox + h[0]}" cy="${oy + h[1]}" r="8" fill="#9fd2ff" stroke="#05070d"/>`; headDrawn = true; }
    svg += `<line x1="${(ox + s.a[0]).toFixed(1)}" y1="${(oy + s.a[1]).toFixed(1)}" x2="${(ox + s.b[0]).toFixed(1)}" y2="${(oy + s.b[1]).toFixed(1)}" stroke="${s.col}" stroke-width="${s.w}" stroke-linecap="round"/>`;
  }
  if (!headDrawn) svg += `<circle cx="${ox + h[0]}" cy="${oy + h[1]}" r="8" fill="#9fd2ff" stroke="#05070d"/>`;
  return svg;
}

entries.forEach((e, idx) => {
  let compiled, err = "";
  try { compiled = compileScript(e.script, { dominantSide: "right" }); } catch (ex) { err = ex.message; }
  const CW = 110, CH = 150, top = 46;
  const W = CW * N + 20, H = top + 2 * CH + 30;
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="100%" height="100%" fill="#f4f6fa"/>`;
  svg += `<text x="10" y="18" font-family="monospace" font-size="13" font-weight="bold">${esc(e.label)}</text>`;
  svg += `<text x="10" y="36" font-family="monospace" font-size="10">${esc(e.script.replace(/\n/g, "  /  ")).slice(0, 220)}</text>`;
  if (err) {
    svg += `<text x="10" y="80" font-family="monospace" font-size="12" fill="#c00">${esc(err)}</text>`;
  } else {
    const fr = compiled.frames;
    for (let i = 0; i < N; i++) {
      const f = fr[Math.min(fr.length - 1, Math.round(i * (fr.length - 1) / (N - 1)))];
      const p = pose(f);
      ["front", "side"].forEach((view, r) => {
        const ox = 10 + i * CW + CW / 2, oy = top + r * CH + 100;
        const gy = oy - STAND_SOLE_Y;
        svg += `<line x1="${ox - 45}" y1="${gy}" x2="${ox + 45}" y2="${gy}" stroke="#aab"/>`;
        svg += figure(p, view, ox, oy);
      });
      svg += `<text x="${10 + i * CW + 4}" y="${H - 8}" font-family="monospace" font-size="9">${(i * compiled.duration_seconds / (N - 1)).toFixed(1)}s</text>`;
    }
    svg += `<text x="${W - 260}" y="18" font-family="monospace" font-size="10">${compiled.duration_seconds}s ${compiled.frames.length}f ${esc((compiled.report.issues || []).join("; ")).slice(0, 60)}</text>`;
  }
  svg += "</svg>";
  const name = `${String(idx).padStart(2, "0")}-${e.label.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40)}.svg`;
  fs.writeFileSync(path.join(outDir, name), svg);
});
console.log(`wrote ${entries.length} sheets to ${outDir}`);
