// Five text sizes and two fonts, all from tokens.css. The Camera lab and the Dev panel are test tools
// that aren't in public builds, and v1 is frozen.
import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";

const TOOLS = /^(lab\/|game\/v1\/|ui\/DevPanel|ui\/tokens\.css|app\.css|assets\/|(ArtPreview|WorldPreview)|lib\/(CameraRound|LiveCamera|CaughtCard|TestClips|CameraBench))/;
const files = readdirSync("src", { recursive: true }).map((f) => f.replace(/\\/g, "/")).filter((f) => /\.(svelte|css)$/.test(f) && !TOOLS.test(f));

test("every text size comes from the five in tokens.css", () => {
  const odd = files.flatMap((f) => (readFileSync(`src/${f}`, "utf8").match(/\bfont(-size)?:[^;"}]*?\d(px|rem|em|vw)\b[^;"}]*/g) ?? []).filter((m) => !m.includes("{num}")).map((m) => `${f}: ${m}`));
  expect(files.length).toBeGreaterThan(40);
  expect(odd).toEqual([]);
});
