/** Builds generated public assets: the AudioWorklet bundle and the versioned service worker. */
import { build } from "esbuild";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

await build({
  entryPoints: ["src/audio/worklet/noise-processor.ts"],
  bundle: true,
  format: "esm",
  target: "es2020",
  minify: true,
  outfile: "public/worklets/noise-processor.js",
  logLevel: "warning",
});

// Cache version = hash of the worklet + every registry file + app version.
const hash = createHash("sha256");
const walk = (dir) => {
  for (const f of readdirSync(dir).sort()) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p);
    else hash.update(p).update(readFileSync(p));
  }
};
walk("data");
hash.update(readFileSync("public/worklets/noise-processor.js"));
hash.update(JSON.parse(readFileSync("package.json", "utf8")).version);
const version = hash.digest("hex").slice(0, 12);
writeFileSync("public/sw.js", readFileSync("scripts/templates/sw.template.js", "utf8").replace("__VERSION__", version));
console.log(`Built worklet and sw.js (cache ${version})`);
