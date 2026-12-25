// Collects the licences of everything that ships inside Study Shrub into public/notices.json, which Settings,
// About shows. Run `npm run notices` after adding, removing or updating a package (a test says when it's due).
//
//   { stamp, parts: [{ licence, names: ["serde 1.0", ...], text }] }
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { stampOf } from "./notices-stamp.mjs";

const cargo = (...a) => execFileSync("cargo", a, { encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] });
const found = []; // { name, licence, text }

// ---------- what the texts look like when a package doesn't bring its own ----------
const APACHE = readFileSync("scripts/notices/apache-2.0.txt", "utf8");
const mit = (who) => `MIT License\n\nCopyright (c) ${who}\n\nPermission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.\n`;

/** The licence files in a package's folder. Where there's a choice of licences, the shortest road: MIT if it's there. */
function texts(dir, licence) {
  const all = readdirSync(dir).filter((f) => /^(licen[cs]e|copying|copyright|notice|unlicense)/i.test(f) && !/\.(rs|json|html|spdx)$/i.test(f));
  const choice = / OR |\//.test(licence) && !/ AND /.test(licence);
  const pick = choice ? all.filter((f) => /mit/i.test(f)).slice(0, 1) : all;
  const files = pick.length ? [...new Set([...pick, ...all.filter((f) => /^(notice|copyright)/i.test(f))])] : all;
  return files.flatMap((f) => { try { return [readFileSync(join(dir, f), "utf8")]; } catch { return []; } }).join("\n\n----------\n\n");
}

// ---------- Rust ----------
const SHIPPED = ["lock-in", "lockin-guard", "lockin-camera"], WINDOWS = "x86_64-pc-windows-msvc";
const used = new Set(cargo("tree", "--locked", ...SHIPPED.flatMap((p) => ["-p", p]), "--target", WINDOWS, "-e", "normal,no-proc-macro", "--prefix", "none", "-f", "{p}").split("\n").map((l) => l.split(" ").slice(0, 2).join(" ").replace(" v", " ")).filter(Boolean));
const missing = [];
/** Packages that leave their licence out but come from the same place as one that has it. */
const TWIN = { "alloc-stdlib": "alloc-no-stdlib" };
const all = JSON.parse(cargo("metadata", "--locked", "--format-version", "1", "--filter-platform", WINDOWS)).packages;
for (const p of all) {
  if (!used.has(`${p.name} ${p.version}`) || !p.source) continue; // no source: ours
  const licence = p.license ?? "See the text";
  const from = TWIN[p.name] ? all.find((x) => x.name === TWIN[p.name]) ?? p : p;
  let text = texts(dirname(from.manifest_path), licence);
  if (!text) {
    const who = p.authors.length ? p.authors.map((a) => a.replace(/ <.*>/, "")).join(", ") : `the ${p.name} developers`;
    if (/\bMIT\b/.test(licence)) text = mit(who); else if (/Apache-2\.0/.test(licence)) text = APACHE; else { missing.push(`${p.name} (${licence})`); continue; }
  }
  found.push({ name: `${p.name} ${p.version}`, licence, text });
}

// ---------- the page ----------
const deps = Object.keys(JSON.parse(readFileSync("package.json", "utf8")).dependencies);
for (const n of [...deps, "svelte", "esm-env", "clsx"]) {
  const dir = join("node_modules", n), p = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
  let text = texts(dir, p.license);
  if (!text) { if (/MIT/.test(p.license)) text = mit(typeof p.author === "string" ? p.author : p.author?.name ?? `the ${n} developers`); else if (/Apache-2\.0/.test(p.license)) text = APACHE; else { missing.push(`${n} (${p.license})`); continue; } }
  found.push({ name: `${n} ${p.version}`, licence: p.license, text });
}

// ---------- the rest of what's in the installer ----------
const file = (p) => readFileSync(p, "utf8");
found.push(
  { name: "Figtree (font)", licence: "OFL-1.1", text: file("src/assets/fonts/Figtree-OFL.txt") },
  { name: "Fraunces (font)", licence: "OFL-1.1", text: file("src/assets/fonts/Fraunces-OFL.txt") },
  { name: "WinDivert 2 (strong blocking's network driver, downloaded only if you turn that on)", licence: "LGPL-3.0", text: file("guard/windivert/LICENSE.txt") },
  { name: "NanoDet-Plus, RF-DETR Nano and RTMPose-s (the camera check's models, converted and in part trained further for Study Shrub)", licence: "Apache-2.0", text: APACHE },
  { name: "ONNX Runtime", licence: "MIT", text: mit("Microsoft Corporation") + "\nThe notices of what is inside ONNX Runtime are in ONNXRuntime-ThirdPartyNotices.txt, in the folder Study Shrub is installed in.\n" },
  { name: "DirectML", licence: "Microsoft Software License Terms", text: "Copyright (c) Microsoft Corporation. All rights reserved.\n\nDirectML.dll is redistributed under the Microsoft Software License Terms that come with Microsoft.AI.DirectML: https://www.nuget.org/packages/Microsoft.AI.DirectML\n" },
  { name: "The Rust standard library", licence: "MIT OR Apache-2.0", text: mit("The Rust Project Contributors") },
);

if (missing.length) { console.error(`No licence text for: ${missing.join(", ")}`); process.exit(1); }

// the same text only once, with everything it belongs to
const parts = new Map();
for (const f of found) {
  const text = f.text.replace(/\r\n?/g, "\n").replace(/[ \t]+$/gm, "").trim(), key = createHash("sha256").update(f.licence.replace(/\W/g, "") + text.replace(/\s+/g, " ")).digest("hex");
  if (!parts.has(key)) parts.set(key, { licence: f.licence, names: [], text });
  parts.get(key).names.push(f.name);
}
const list = [...parts.values()].map((p) => ({ ...p, names: [...new Set(p.names)].sort((a, b) => a.localeCompare(b, "en")) })).sort((a, b) => a.names[0].localeCompare(b.names[0], "en", { sensitivity: "base" }));
writeFileSync("public/notices.json", JSON.stringify({ stamp: stampOf(readFileSync), parts: list }, null, 1) + "\n");
console.log(`${found.length} packages, ${list.length} texts`);
