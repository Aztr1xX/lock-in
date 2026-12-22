// Bundles personas.ts and runs every persona (or the ones named), writing tools/sim/out/<key>.json
import { build } from "esbuild";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "out");
mkdirSync(out, { recursive: true });
await build({ entryPoints: [join(here, "analyse.ts")], bundle: true, platform: "node", format: "esm", outfile: join(out, `sim-${process.pid}.mjs`), logLevel: "error" });
const m = await import(pathToFileURL(join(out, `sim-${process.pid}.mjs`)).href + `?t=${Date.now()}`);
const only = process.argv.slice(2);
for (const p of m.PERSONAS) {
  if (only.length && !only.includes(p.key)) continue;
  const t0 = Date.now();
  const rep = m.report(m.simulate(p));
  writeFileSync(join(out, `${p.key}.json`), JSON.stringify(rep, null, 1));
  console.log(`${p.key}: ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  console.log(JSON.stringify(rep.summary));
}
