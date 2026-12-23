import { expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { hm } from "../view";

it("writes a time the same way everywhere", () => {
  expect([0, -3, 0.4, 5, 59.6, 60, 65, 125.4, 1450].map(hm)).toEqual(["0 min", "0 min", "0 min", "5 min", "1 h", "1 h", "1 h 5 min", "2 h 5 min", "24 h 10 min"]);
});

// these come over with the garden and the round's end (0.8.0), then this list goes
const LATER = ["garden/GardenPage.svelte", "screens/Jars.svelte", "moments/Storm.svelte"];
it("is the only one: no pop-up, panel or page has its own", () => {
  const files = readdirSync("src", { recursive: true }).map((f) => String(f).replace(/\\/g, "/"))
    .filter((f) => /\.svelte$/.test(f) && !/Dev|CameraLab/.test(f) && !LATER.includes(f));
  const own = files.filter((f) => /\b(const|function) (hm|hrs|fmt)\b[^\n]*(Math\.floor\(m \/ 60\)|toFixed\(1\)\} h)/.test(readFileSync(`src/${f}`, "utf8")));
  expect(own).toEqual([]);
});
