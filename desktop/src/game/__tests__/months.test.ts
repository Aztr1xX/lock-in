import { describe, expect, it } from "vitest";
import { ALL_SPECIES, canPlant, freshLedger, replay, settle, upgradeLedger, unlockedSpecies, view, MIN } from "../engine";
import { MONTH_PLANTS } from "../content";
import { FLORA } from "../../art/floraData";
import { checkLedger } from "../save";
import type { Choice, GameLedger, RoundRecord } from "../types";

let n = 0;
const round = (at: Date, focused = 120): RoundRecord => ({ id: `m${n++}`, start: at.getTime(), end: at.getTime() + focused * MIN, planned: focused, focused, subject: "Maths", camera: false, ended: "done", deductions: [] });
const grow = (at: Date, species: string): Choice => ({ id: `c${n++}`, at: at.getTime(), kind: "grow", species }) as Choice;
// a daisy grown in March
const march = [round(new Date(2027, 2, 2, 9)), round(new Date(2027, 2, 2, 12)), round(new Date(2027, 2, 3, 9))];
const first = grow(new Date(2027, 2, 1, 9), "daisy");

describe("plants of the month", () => {
  it("there is one for each month, in order, each with a name of its own", () => {
    expect(FLORA.filter((f) => f.month).map((f) => f.month)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(MONTH_PLANTS).toHaveLength(12);
    expect(new Set(FLORA.map((f) => f.key)).size).toBe(FLORA.length);
    expect(new Set(FLORA.map((f) => f.name)).size).toBe(FLORA.length);
  });
  it("only this month's can be planted, and only after a first bloom", () => {
    const none = replay({ rounds: [], choices: [], exams: [] }, new Date(2027, 2, 5).getTime());
    expect(unlockedSpecies(none).some((s) => s.month)).toBe(false);
    const g = replay({ rounds: march, choices: [first], exams: [] }, new Date(2027, 2, 5, 12).getTime());
    expect(g.garden.length).toBeGreaterThan(0);
    expect(unlockedSpecies(g).filter((s) => s.month).map((s) => s.key)).toEqual(["freesia"]);
    const no = replay({ rounds: march, choices: [first, grow(new Date(2027, 2, 5, 9), "dahlia")], exams: [] }, new Date(2027, 2, 5, 12).getTime());
    expect(no.growing?.species).not.toBe("dahlia");
    expect(no.rejected).toHaveLength(1);
  });
  it("one started in its month finishes later, and is yours to plant from then on", () => {
    const later = [1, 2, 3, 4, 5].map((d) => round(new Date(2027, 3, d, 9), 180));
    const g = replay({ rounds: [...march, ...later], choices: [first, grow(new Date(2027, 2, 31, 9), "freesia")], exams: [] }, new Date(2027, 6, 1).getTime());
    expect(g.garden.some((p) => p.species === "freesia")).toBe(true);
    const sp = ALL_SPECIES.find((s) => s.key === "freesia")!;
    expect(canPlant(g, sp, "2027-08-01")).toBe(true);
    expect(canPlant(g, ALL_SPECIES.find((s) => s.key === "dahlia")!, "2027-08-01")).toBe(false);
  });
  it("aren't opened by the wild lands past the eighth region", () => {
    const g = view({ ...freshLedger(), region: 12 }, [], new Date(2027, 2, 5).getTime());
    expect(unlockedSpecies(g)).toHaveLength(96);
  });
  it("a ledger from before them moves on with nothing changed but its number", () => {
    const now = settle(freshLedger(), march.map((r) => ({ round: r })), []).ledger;
    const old = { ...now, rules: 3 } as GameLedger;
    expect(upgradeLedger(checkLedger(old))).toEqual(now);
  });
});
