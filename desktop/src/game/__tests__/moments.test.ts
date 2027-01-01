import { describe, expect, it } from "vitest";
import { replay, DAY, HOUR, type Game } from "../engine";
import { T } from "../tuning";
import { PAIRS } from "../content";
import { fullScreen, moments, pouchNext, steps } from "../../moments/moment";
import { news } from "../../moments/news";
import type { Choice, Exam, RoundOutcome, RoundRecord } from "../types";

// what each round brings to the screen: one full screen at most, and the rest as cards on the break
const BASE = new Date(2026, 11, 7, 9, 0).getTime();
const rounds = (n: number, perDay: number): RoundRecord[] => Array.from({ length: n }, (_, i) => {
  const start = BASE + Math.floor(i / perDay) * DAY + (i % perDay) * HOUR;
  return { id: `r${i}`, start, end: start + 25 * 60_000, planned: 25, focused: 25, subject: "Maths", camera: true, ended: "done", deductions: [] };
});
const daisy: Choice = { id: "g", at: BASE - 1000, kind: "grow", species: "daisy" };
const play = (n: number, perDay: number, exams: Exam[] = []) => {
  const all = rounds(n, perDay), g = replay({ rounds: all, choices: [daisy], exams }, all[n - 1].end + 1000);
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

  it("celebrates every round that counts once, and never says the same thing twice", () => {
    const { outs } = play(400, 5);
    for (const o of outs) {
      const s = steps(o);
      expect(s.length).toBeGreaterThan(0);
      if (s.includes("ending")) expect(s).toEqual(["ending"]); // only when nothing else plays
      expect(s.includes("strike")).toBe(!!o.damage);
      expect(s.filter((x) => x !== "strike" && x !== "ending").length).toBeLessThanOrEqual(1);
      // the strike keeps quiet about the find only when it's in a pouch you're about to open
      expect(pouchNext(o)).toBe(s.includes("gear") || s.includes("firstWin"));
    }
    expect(outs.filter((o) => steps(o)[0] === "ending").length).toBeGreaterThan(100);
  });

  it("says why the first ability waits, when its level comes before the first pest", () => {
    const { g, outs } = play(28, 5, [{ id: "e", subject: "Art", kind: "test", title: "", date: BASE + 5 * DAY, goalMin: 300, created: BASE - DAY }]); // an exam in the first week keeps the pest away, and level 10 comes first
    const texts = outs.flatMap((o) => (o.levels.some((l) => l.level >= T.abilityLevel[0]) ? news(o, g).filter((c) => c.key === "level").map((c) => c.text) : []));
    expect(g.opened.has("hero")).toBe(false);
    expect(texts.length).toBeGreaterThan(0);
    for (const t of texts) expect(t).toContain("beaten your first pest");
  });

  it("reminds you of an ability you haven't picked, instead of an empty card", () => {
    const { g, outs } = play(60, 5); // well past the first pest, with nothing picked
    expect(g.choice?.ready).toBe(true);
    const cards = outs.flatMap((o) => news(o, g)).filter((c) => c.key === "level");
    for (const c of cards) expect(c.text).not.toBe("");
    expect(cards.at(-1)!.text).toBe("You have an ability to pick, under Gardener.");
  });

  it("plays nothing after a round too short to count", () => {
    const r = { ...rounds(1, 1)[0], focused: 6, planned: 6, end: BASE + 6 * 60_000 };
    const g = replay({ rounds: [r], choices: [daisy], exams: [] }, r.end + 1000);
    expect(steps(g.outcomes.get(r.id)!)).toEqual([]);
  });

  it("shows the biggest thing first", () => {
    const { g, outs } = play(1, 1);
    const o: RoundOutcome = { ...outs[0], regionOpened: 1, choice: 0, blooms: [{ ...g.garden[0], species: "daisy", id: "p" } as any] };
    expect(moments(o)).toEqual(["region", "choice", "bloom"]);
    expect(news(o, g as Game).map((c) => c.key)).toEqual(expect.arrayContaining(["choice", "bloom"]));
    expect(PAIRS.length).toBe(T.abilityLevel.length);
  });
});
