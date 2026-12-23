// Two years of twenty-four made-up students through the app's own store, rounds and game.
//   node tools/sim/students/run.mjs [--out dir] [--compare] [--seeds n] [name ...]
// --compare also plays each student always and never following the plan. Four run at a time.
import { build } from "esbuild";
import { compileModule } from "svelte/compiler";
import { spawn } from "node:child_process";
import { readFileSync, mkdirSync } from "node:fs";
import { cpus } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { transform } from "esbuild";
const here = dirname(fileURLToPath(import.meta.url)), args = process.argv.slice(2);
const val = (k) => { const i = args.indexOf(k); return i < 0 ? undefined : args.splice(i, 2)[1]; };
const flag = (k) => { const i = args.indexOf(k); if (i >= 0) args.splice(i, 1); return i >= 0; };
const out = val("--out") ?? join(here, "../out/students"), seeds = +(val("--seeds") ?? 0), compare = flag("--compare");
mkdirSync(out, { recursive: true });
const runes = { name: "runes", setup(b) { b.onLoad({ filter: /\.svelte\.ts$/ }, async (a) => {
  const ts = await transform(readFileSync(a.path, "utf8"), { loader: "ts", target: "es2022", tsconfigRaw: { compilerOptions: { useDefineForClassFields: true, verbatimModuleSyntax: false } } });
  return { contents: compileModule(ts.code, { filename: a.path, generate: "client", dev: false }).js.code, loader: "js" };
}); } };
const shared = { bundle: true, platform: "node", format: "esm", logLevel: "error", conditions: ["browser", "svelte"], define: { __DEV_TOOLS__: "true", __RELEASE_NOTES__: '""', "import.meta.env.DEV": "false" }, plugins: [runes], banner: { js: "" } };
const file = join(out, "students.mjs");
await build({ ...shared, entryPoints: [join(here, "main.ts")], outfile: file });
await build({ ...shared, entryPoints: [join(here, "people.ts")], outfile: join(out, "people.mjs") });
const { PEOPLE } = await import(join(out, "people.mjs"));
const names = args.length ? args : PEOPLE.map((p) => p.key), jobs = [];
for (const n of names) { jobs.push([n]); if (compare) jobs.push([n, "1"], [n, "0"]); for (let s = 1; s <= seeds; s++) jobs.push([n, "", String(s)]); }
let bad = 0;
await Promise.all(Array.from({ length: Math.min(4, cpus().length) }, async () => { for (let j; (j = jobs.shift());) await new Promise((ok) => spawn(process.execPath, [file, out, ...j], { stdio: "inherit" }).on("exit", (c) => { if (c) { bad++; console.log("FAILED", j.join(" ")); } ok(); })); }));
process.exit(bad ? 1 : 0);
