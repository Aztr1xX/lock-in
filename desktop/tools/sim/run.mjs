// Bundles the simulated players and runs every persona (or the ones named) every way of playing
// (--gear: in different clothes), writing tools/sim/out/<persona>.json and a table.
import { build } from "esbuild";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "out");
mkdirSync(out, { recursive: true });
const file = join(out, `sim-${process.pid}.mjs`);
await build({ entryPoints: [join(here, "analyse.ts")], bundle: true, platform: "node", format: "esm", outfile: file, logLevel: "error" });
const m = await import(pathToFileURL(file).href);
const gear = process.argv.includes("--gear");
const only = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const rows = [];
for (const p of m.PERSONAS) {
  if (only.length && !only.includes(p.key)) continue;
  const reports = (gear ? m.GEAR : m.WAYS).map((w) => m.report(m.simulate(p, w)));
  writeFileSync(join(out, `${p.key}${gear ? "-gear" : ""}.json`), JSON.stringify(reports, null, 1));
  rows.push(...reports);
}
console.table(rows.map(({ byRule, loot, opens, refused, ascensions, ...r }) => r));
for (const r of rows) if (r.way === "garden" || r.way === "timer") console.log(r.persona, r.way, JSON.stringify({ byRule: r.byRule, loot: r.loot, opens: r.opens, refused: r.refused }));
