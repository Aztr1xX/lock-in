import { expect, it } from "vitest";
import { lightAt } from "../../../ui/daylight";
import { darkness, potted, pottedPlants } from "../room";

const plants = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, finished: i + 1 }));

it("pots hold your newest plants, and a new one changes only one pot", () => {
  expect(pottedPlants([], 3)).toEqual([null, null, null]);
  expect(pottedPlants(plants(2), 3).map((p) => p?.id ?? null)).toEqual(["p0", "p1", null]);
  const before = pottedPlants(plants(10), 3), after = pottedPlants(plants(11), 3);
  expect(before.map((p) => p!.id).sort()).toEqual(["p7", "p8", "p9"]);
  expect(after.filter((p, i) => p!.id !== before[i]!.id).map((p) => p!.id)).toEqual(["p10"]);
});

it("an empty pot has a seedling in it, so day one looks finished", () => {
  const pot = { x: 100, y: 200, w: 40, h: 80, colour: "#c97a52" }, same = (c: string) => c;
  expect(potted(pot, null, same, "none")).not.toContain("<image");
  expect(potted(pot, { species: "daisy", id: "a" }, same, "none")).toContain("<image");
});

it("the room is bright by day and never goes black", () => {
  expect(darkness(lightAt(0, 12))).toBe(0);
  for (let h = 0; h < 24; h += 0.5) expect(darkness(lightAt(0, h))).toBeLessThanOrEqual(0.72);
  expect(darkness(lightAt(0, 23))).toBeGreaterThan(0.6);
});
