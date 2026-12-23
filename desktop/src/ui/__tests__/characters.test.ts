import { expect, test } from "vitest";
import { readdirSync, readFileSync } from "node:fs";

// The gardener and Shrubert move the same way on every screen, from art/characters.css. Screens used
// to carry their own copies, and a pose changed in one place looked wrong in the others.
const src = new URL("../../", import.meta.url);
const files = (readdirSync(src, { recursive: true }) as string[]).map((f) => f.replaceAll("\\", "/")).filter((f) => /\.(css|svelte)$/.test(f));
const read = (f: string) => readFileSync(new URL(f, src), "utf8");

test("only characters.css has the characters' own moves", () => {
  const copies = files.filter((f) => f !== "art/characters.css" && /@keyframes (sh|rsh|hi)-|@keyframes t-glint/.test(read(f)));
  expect(copies).toEqual([]);
});

test("every move characters.css uses is there, and none is left over", () => {
  const css = read("art/characters.css");
  const made = new Set([...css.matchAll(/@keyframes ([\w-]+)/g)].map((m) => m[1]));
  const used = new Set([...css.matchAll(/animation: ([a-z][\w-]*) /g)].map((m) => m[1]));
  used.delete("none");
  expect([...used].filter((k) => !made.has(k))).toEqual([]);
  expect([...made].filter((k) => !used.has(k))).toEqual([]);
});
