import { describe, expect, it } from "vitest";
import { settleClock } from "../store.svelte";
import { DAY, HOUR, MIN, dayKey } from "../engine";
import type { RoundRecord } from "../types";

const NOON = new Date(2026, 11, 7, 12, 0).getTime();
const round = (start: number, id = "r"): RoundRecord =>
  ({ id, start, end: start + 25 * MIN, planned: 25, focused: 25, subject: "Maths", camera: false, ended: "done", deductions: [{ kind: "site", at: start + 5 * MIN }] });

describe("a PC clock that moved back", () => {
  it("leaves a normal round alone", () => {
    const r = round(NOON);
    expect(settleClock(r, [round(NOON - HOUR, "a")], NOON + 24 * MIN)).toEqual({ round: r, clockWasWrong: false });
  });
  it("was a month ahead: the round is kept where it is and the old reading is dropped", () => {
    const r = round(NOON);
    expect(settleClock(r, [], NOON + 30 * DAY)).toEqual({ round: r, clockWasWrong: true });
    // even with a round logged while it was wrong
    expect(settleClock(r, [round(NOON + 30 * DAY, "a")], NOON + 30 * DAY)).toEqual({ round: r, clockWasWrong: true });
  });
  it("can't fill in a missed day: the round counts for the latest day seen, whole", () => {
    const { round: r, clockWasWrong } = settleClock(round(NOON - DAY), [], NOON);
    expect(clockWasWrong).toBe(false);
    expect(dayKey(r.start)).toBe(dayKey(NOON));
    expect(r.end - r.start).toBe(25 * MIN);
    expect(r.deductions[0].at - r.start).toBe(5 * MIN);
  });
  it("never overlaps the round before", () => {
    const last = round(NOON, "a");
    expect(settleClock(round(NOON - 2 * HOUR), [last], 0).round.start).toBeGreaterThanOrEqual(last.end - MIN);
  });
});
