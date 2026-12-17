// Writes SPORT_COVERAGE.md from the registry the site itself uses: node motions/coverage.mjs
import fs from "fs"; import vm from "vm";
const at = (f) => new URL("../../" + f, import.meta.url), ctx = {}; ctx.self = ctx; vm.createContext(ctx); vm.runInContext(fs.readFileSync(at("motion-phrases.js"), "utf8"), ctx);
const S = Object.values(ctx.CogniSports).sort((a, b) => a.title.localeCompare(b.title)), own = (s) => s.moves.filter((m) => !/^training /.test(m[0]));
const total = S.reduce((n, s) => n + s.moves.length, 0), few = S.filter((s) => own(s).length < 20);
const L = ["# Sport coverage", "", "Generated from the site's own sport list by `node motions/coverage.mjs` (in `worker`). Do not edit by hand.", "",
  `${S.length} sports, ${total} moves and drills. Every sport has at least ${Math.min(...S.map((s) => s.moves.length))}.`,
  `${S.length - few.length} sports reach 20 with their own moves; the other ${few.length} are filled up with general training moves for that kind of sport.`,
  "Many sports share motions (a run is a run), so the number of different motions is smaller: 1,126 in the library.", "", "| Sport | Wears and stands on | Holds or plays with | Own moves | Training | The moves |", "|---|---|---|---|---|---|"];
for (const s of S) { const o = own(s), nice = (a) => a.map((x) => x.split(":")[0].replace(/_/g, " ")).join(", "); L.push(`| ${s.title} | ${nice(s.wear)} | ${nice(s.equip)} | ${o.length} | ${s.moves.length - o.length} | ${o.map((m) => m[0]).join(", ")} |`); }
fs.writeFileSync(at("SPORT_COVERAGE.md"), L.join("\n") + "\n"); console.log(L.slice(4, 7).join("\n"));
