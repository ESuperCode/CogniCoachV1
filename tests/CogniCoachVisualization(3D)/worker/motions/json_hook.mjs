// node --import ./motions/json_hook.mjs ...: lets plain Node run the Worker's sources (they import JSON the way esbuild
// does), and test/run_tests.mjs where esbuild is not installed (its "bundle" then just re-exports the entry file).
import { registerHooks } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
registerHooks({
  resolve(spec, ctx, next) {
    try { return next(spec, ctx); } catch (e) { if (spec !== "esbuild") throw e; return { url: "stub:esbuild", shortCircuit: true }; }
  },
  load(url, ctx, next) {
    if (url === "stub:esbuild") return { format: "module", shortCircuit: true, source: `import { writeFileSync } from "node:fs"; import { pathToFileURL } from "node:url";
      export async function build(o) { writeFileSync(o.outfile, "export * from " + JSON.stringify(pathToFileURL(o.entryPoints[0]).href) + ";\\n"); }` };
    if (url.endsWith(".json")) return { format: "module", shortCircuit: true, source: "export default " + readFileSync(fileURLToPath(url), "utf8") };
    return next(url, ctx);
  },
});
