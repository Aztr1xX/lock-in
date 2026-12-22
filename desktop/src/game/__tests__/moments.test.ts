import { describe, expect, it } from "vitest";
import { replay, DAY, HOUR, type Game } from "../engine";
import { T } from "../tuning";
import { PAIRS } from "../content";
import { fullScreen, moments } from "../../moments/moment";
import { news } from "../../moments/news";
import type { Choice, RoundOutcome, RoundRecord } from "../types";

// what each round brings to the screen: one full screen at most, and the rest as cards on the break
const BASE = new Date(2026, 11, 7, 9, 0).getTime();
const rounds = (n: number, perDay: number): RoundRecord[] => Array.from({ length: n }, (_, i) => {
  const start = BASE + Math.floor(i / perDay) * DAY + (i % perDay) * HOUR;
  return { id: `r${i}`, start, end: start + 25 * 60_000, planned: 25, focused: 25, subject: "Maths", camera: true, ended: "done", deductions: [] };
});
const daisy: Choice = { id: "g", at: BASE - 1000, kind: "grow", species: "daisy" };
const play = (n: number, perDay: number) => {
  const all = rounds(n, perDay), g = replay({ rounds: all, choices: [daisy], exams: [] }, all[n - 1].end + 1000);
  return { g, outs: all.map((r) => g.outcomes.get(r.id)!) };
};

describe("moments", () => {
  it("gives the first 20 rounds no more than 5 full screens", () => {
    for (const perDay of [2, 4, 8]) expect(play(20, perDay).outs.filter(fullScreen).length).toBeLessThanOrEqual(5);
  });

  it("puts everything else a round brought on the break, once", () => {
    const { g, outs } = play(400, 5);
    const seen = new Set<string>();
    for (const o of outs) {
      const shown = fullScreen(o), cards = news(o, g).map((c) => c.key);
      expect(new Set(cards).size).toBe(cards.length);
      if (shown) expect(cards).not.toContain(shown);
      for (const m of moments(o)) if (m !== shown && m !== "gear" && m !== "firstWin" && m !== "storm") expect(cards).toContain(m);
      if (o.drop && shown !== "gear" && shown !== "firstWin" && shown !== "region") expect(cards).toContain("drop");
      if (o.levels.length) expect(cards).toContain("level");
      for (const k of [...cards, shown]) if (k) seen.add(k);
    }
    for (const k of ["firstWin", "region", "choice", "bloom", "arrived", "win", "level", "tab-stats", "tab-shop", "tab-map"]) expect(seen).toContain(k);
  });

  it("shows the biggest thing first", () => {
    const { g, outs } = play(1, 1);
    const o: RoundOutcome = { ...outs[0], regionOpened: 1, choice: 0, blooms: [{ ...g.garden[0], species: "daisy", id: "p" } as any] };
    expect(moments(o)).toEqual(["region", "choice", "bloom"]);
    expect(news(o, g as Game).map((c) => c.key)).toEqual(expect.arrayContaining(["choice", "bloom"]));
    expect(PAIRS.length).toBe(T.abilityLevel.length);
  });
});
