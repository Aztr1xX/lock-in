import { describe, expect, it } from "vitest";
import { lightAt } from "../daylight";
import { HOME_POTS, lightMoved, orbAt, plantsOnHome } from "../skyline";

const plant = (i: number) => ({ id: `p${i}`, finished: i * 1000 });
const garden = (n: number) => Array.from({ length: n }, (_, i) => plant(i));
const ids = (n: number, picked: string[] = []) => plantsOnHome(garden(n), picked).map((p) => p?.id ?? null);

describe("your three plants on Home", () => {
  it("leaves the pots free in a new garden", () => expect(ids(0)).toEqual([null, null, null]));
  it("fills them in order, and then a new plant takes the oldest one's pot", () => {
    expect(ids(2)).toEqual(["p0", "p1", null]);
    const full = ids(3), next = ids(4);
    expect(full).not.toContain(null);
    expect(next.filter((id, i) => id !== full[i])).toEqual(["p3"]);
  });
  it("shows the newest ones, whatever order the garden is in", () => {
    const shown = plantsOnHome([...garden(50)].reverse(), []).map((p) => p!.id).sort();
    expect(shown).toEqual(["p47", "p48", "p49"]);
  });
  it("puts the ones you picked first, and never the same plant twice", () => {
    expect(ids(10, ["p2"])).toEqual(["p2", ...ids(10, ["p2"]).slice(1)]);
    expect(ids(10, ["p9", "p2"]).filter((id) => id === "p9")).toHaveLength(1);
    expect(ids(10, ["p1", "p2", "p3"])).toEqual(["p1", "p2", "p3"]);
    expect(ids(2, ["gone"])).toEqual(["p0", "p1", null]);
  });
  it("keeps the pots clear of the pest", () => { for (const s of HOME_POTS) expect(s.x).toBeGreaterThan(980); });
});

describe("the sun and moon", () => {
  const R = 38;
  // the words on each screen at a window size: [left, right, top, bottom]
  const home = (w: number) => [w / 2 - 200, w / 2 + 200, 160, 390];
  const timer = (w: number) => [w / 2 - 190, w / 2 + 190, 120, 330];
  for (const [w, h] of [[1180, 800], [1280, 800], [1422, 800], [1896, 800], [1180, 1180]])
    it(`never crosses the words at ${w} x ${h}`, () => {
      for (let k = 0; k <= 1.0001; k += 0.01) {
        const clear = (o: { x: number; y: number }, [l, r, t, b]: number[]) => o.x + R <= l || o.x - R >= r || o.y + R <= t || o.y - R >= b;
        expect(clear(orbAt(k, "home", false, w, h), home(w)), `home ${k}`).toBe(true);
        expect(clear(orbAt(k, "round", false, w, h), timer(w)), `round ${k}`).toBe(true);
        expect(orbAt(k, "round", true, w, h).x, `quiet sky ${k}`).toBeGreaterThan(w * 0.48);
        expect(Math.abs(orbAt(k, "moment", false, w, h).x - w / 2), `moment ${k}`).toBeGreaterThanOrEqual(246);
      }
    });
  it("comes up on the left and goes down on the right", () => {
    const at = (k: number) => orbAt(k, "home", false, 1280, 800);
    expect(at(0).x).toBeLessThan(at(0.5).x);
    expect(at(0.5).x).toBeLessThan(at(1).x);
    expect(at(0.5).y).toBeLessThan(at(0).y);
  });
});

describe("painting the land again", () => {
  it("doesn't, for a change nobody can see", () => {
    expect(lightMoved(lightAt(0, 13), lightAt(0, 13 + 15 / 3600))).toBe(false);
  });
  it("does when the hour has really changed", () => {
    expect(lightMoved(lightAt(0, 13), lightAt(0, 18))).toBe(true);
  });
  it("stays rare all day, even at sunset", () => {
    let held = lightAt(0, 0), all = 0, worst = 0, hour = 0;
    for (let i = 1; i < 24 * 240; i++) { // the clock ticks every 15 seconds
      if (i % 240 === 0) { worst = Math.max(worst, hour); hour = 0; }
      const L = lightAt(0, i / 240);
      if (lightMoved(held, L)) { held = L; all++; hour++; }
    }
    expect(worst).toBeLessThan(60);
    expect(all).toBeLessThan(500);
  });
});
