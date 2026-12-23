import { describe, expect, it } from "vitest";
import { SHOP, YARD_PARTS } from "../../game/extras";
import { freshSave, readSave } from "../../game/save";
import { goldenLine } from "../../game/view";
import { freshLedger, settle, view, MIN } from "../../game/engine";
import { lightAt } from "../daylight";
import { gardenLand } from "../land";
import { DEFAULT_STYLE } from "../scenery";
import { FIRST_YARD, YARD, ownedYard, yardHedge, yardStyle } from "../yard";

describe("the colours for the fence, cottage, path and hedge", () => {
  it("everything sold can be drawn, and everything drawn is sold", () => {
    for (const p of YARD_PARTS) expect(SHOP.filter((x) => x.kind === p).map((x) => x.art).sort()).toEqual(Object.keys(YARD[p]).sort());
    expect(new Set(SHOP.map((x) => x.key)).size).toBe(SHOP.length);
  });
  it("a garden nobody has repainted looks as it did", () => {
    expect(yardStyle(FIRST_YARD)).toEqual(DEFAULT_STYLE);
    // the same object each time, or every change in the game would paint the whole land again
    expect(yardStyle({ ...FIRST_YARD })).toBe(yardStyle(FIRST_YARD));
    expect(yardHedge({ ...FIRST_YARD })).toBe(yardHedge(FIRST_YARD));
    expect(yardHedge(FIRST_YARD).green).toBe(lightAt(0, 10).tree);
  });
  it("only shows what you own", () => {
    const want = { fence: "oak", cottage: "rose", path: "brick", hedge: "yew" };
    expect(ownedYard(want, new Set(["fence-oak", "path-brick"]))).toEqual({ fence: "oak", cottage: "", path: "brick", hedge: "" });
  });
  it("is kept in the save, and a colour that doesn't exist is dropped", () => {
    const s = JSON.parse(JSON.stringify(freshSave()));
    expect(readSave(s).profile.yard).toEqual(FIRST_YARD);
    s.profile.yard = { fence: "oak", cottage: "<b>", path: 4 };
    expect(readSave(s).profile.yard).toEqual({ ...FIRST_YARD, fence: "oak" });
    delete s.profile.yard; // saves from before 0.8.0
    expect(readSave(s).profile.yard).toEqual(FIRST_YARD);
  });
  it("draws laid paths without a broken number, the same way every time", () => {
    for (const path of ["brick", "flagstone", "blossom"]) for (const hour of [10, 19, 23]) {
      const L = lightAt(0, hour), land = gardenLand(L, yardStyle({ ...FIRST_YARD, path }), "t");
      expect(land).not.toMatch(/NaN|undefined|Infinity/);
      expect(gardenLand(L, yardStyle({ ...FIRST_YARD, path }), "t")).toBe(land);
    }
  });
});

describe("buying one", () => {
  const at = new Date(2026, 11, 7, 9).getTime();
  it("costs its Nectar once", () => {
    const l = { ...freshLedger(at), nectar: 200 }, buy = (id: string) => ({ choice: { id, at, kind: "buy" as const, item: "fence-buttercup" } });
    const s = settle(l, [buy("a"), buy("b")], []);
    expect(s.ledger).toMatchObject({ nectar: 120, nectarShop: 80, owned: ["fence-buttercup"] });
    expect(s.rejected.map((r) => r.why)).toEqual(["you already have that"]);
  });
});

describe("the line about the next golden plant", () => {
  const at = new Date(2026, 11, 7, 9).getTime();
  const line = (o: object) => goldenLine({ ...view(freshLedger(at), [], at + MIN), ...o });
  it("says how far, and when it's certain", () => {
    expect(line({})).toBe("Next golden plant: 0 of 5 Clean hours");
    expect(line({ golden: { min: 779, owed: 0, first: false }, goldenNeed: 1200 })).toBe("Next golden plant: 12 of 20 Clean hours");
    expect(line({ golden: { min: 1200, owed: 0, first: false }, goldenNeed: 1200 })).toBe("Your next bloom will be golden");
    expect(line({ golden: { min: 0, owed: 1, first: true } })).toBe("Your next bloom will be golden");
  });
});
