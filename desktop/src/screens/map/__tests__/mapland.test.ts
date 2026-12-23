// The map's trail goes round what stands on the land, and it runs without a break from the cottage to the wild lands.
import { describe, expect, it } from "vitest";
import { yardStyle } from "../../../ui/yard";
import { along, gateAt, NAMES, offTrail, REGION_COUNT, regionArt, SHAPES, stretch, THINGS, TRAIL } from "../mapland";
import { REGIONS } from "../../../game/content";

describe("the trail", () => {
  it("never runs over or behind anything standing on the land", () => {
    const hit = THINGS.flatMap((things, i) => things.flatMap((t) => {
      // the cottage is where the trail starts, so its own door doesn't count
      if (i === 0 && t === THINGS[0][0]) return [];
      const foot = offTrail(t.x, t.y) < Math.min(t.r, 14) + 4, crown = !!t.up && offTrail(t.x, t.y - t.up[0]) < t.up[1] + 1;
      return foot || crown ? [`region ${i + 1}: (${t.x}, ${t.y})`] : [];
    }));
    expect(hit).toEqual([]);
  });
  it("keeps off the pond", () => {
    // the water is a rough oval 66 by 40 round (514, 484)
    expect(TRAIL.filter(([x, y]) => Math.hypot((x - 514) / 76, (y - 484) / 50) < 1)).toEqual([]);
  });
  it("passes no name ribbon", () => {
    const names = [...REGIONS.map((r) => r.name), "Wild lands 10"];
    NAMES.forEach(([x, y], i) => {
      const half = Math.max(76, names[i].length * 7.8 + 24) / 2 + 9;
      expect(TRAIL.filter(([a, b]) => Math.abs(a - x) < half && Math.abs(b - y) < 12), names[i]).toEqual([]);
    });
  });
  it("joins every region to the next at its gate", () => {
    for (let i = 0; i < REGION_COUNT; i++) {
      const end = stretch(i).at(-1)!, gate = gateAt(i);
      expect(end).toEqual(stretch(i + 1)[0]);
      expect(Math.hypot(end[0] - gate[0], end[1] - gate[1])).toBeLessThan(0.1);
    }
  });
  it("puts you further along the more you have walked", () => {
    for (let i = 0; i <= REGION_COUNT; i++) {
      const steps = [0, 0.25, 0.5, 0.75, 1].map((t) => along(i, t).walked.length);
      expect([...steps].sort((a, b) => a - b)).toEqual(steps);
      expect(along(i, 0).at).toEqual(stretch(i)[0]);
      expect(along(i, 1).at[0]).toBeCloseTo(stretch(i).at(-1)![0], 3);
      expect(along(i, 7).at).toEqual(along(i, 1).at);
    }
  });
});

it("draws all eight regions and the wild lands", () => {
  expect(REGIONS.length).toBe(REGION_COUNT);
  expect([SHAPES.length, NAMES.length, regionArt().length]).toEqual([9, 9, 9]);
  for (const art of regionArt()) expect(art).not.toMatch(/NaN|undefined/);
});

it("your cottage and its fence are painted on the map as they are in your garden", () => {
  const mine = yardStyle({ fence: "cornflower", cottage: "winter", path: "", hedge: "" }), plain = regionArt(), art = regionArt(mine);
  expect(art[0]).not.toEqual(plain[0]);
  expect(art[0]).toContain(mine.fence);
  expect(art.slice(1)).toEqual(plain.slice(1));
});
