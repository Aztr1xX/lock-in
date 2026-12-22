import { expect, it } from "vitest";
import { replay, MIN, DAY } from "../engine";
import { rng } from "../rng";
import type { Choice, RoundRecord } from "../types";

// A normal studier: 2 h a day, 6 days a week, mostly focused, never touching a thing: no choices, no picked seeds.
it("a normal studier's year runs fast and lands near the simulation", () => {
  const BASE = new Date(2026, 0, 5, 9).getTime();
  const r = rng("year");
  const rounds: RoundRecord[] = [];
  const choices: Choice[] = [{ id: "g", at: BASE - MIN, kind: "grow", species: "daisy" }];
  let id = 0;
  for (let d = 0; d < 364; d++) {
    if (d % 7 === 6) continue;
    for (let k = 0; k < 4; k++) {
      const start = BASE + d * DAY + k * 32 * MIN;
      const x = r();
      const n = x < 0.5 ? 0 : x < 0.85 ? 2 : 5;
      rounds.push({ id: `y${id++}`, start, end: start + 30 * MIN, planned: 30, focused: 30, subject: "General", camera: false, guarded: true, ended: "done", deductions: Array.from({ length: n }, () => ({ kind: "site" as const, at: start })) });
    }
  }
  const t0 = performance.now();
  const g = replay({ rounds, choices, exams: [] }, BASE + 365 * DAY);
  const ms = performance.now() - t0;
  const pests = g.bossesBeaten.filter((b) => b.boss.kind === "raider");
  const avg = pests.reduce((a, b) => a + b.rounds, 0) / pests.length;
  console.log({ ms: Math.round(ms), level: g.level, region: g.region, pests: pests.length, avgRounds: avg.toFixed(1), nectar: Math.round(g.nectar), hours: g.totalMin / 60 });
  expect(ms).toBeLessThan(500);
  expect(g.level).toBeGreaterThan(40);
  expect(g.region).toBeGreaterThan(5);
  // the garden stays varied without ever picking (the review saw one kind of plant all year)
  expect(new Set(g.garden.map((p) => p.species)).size).toBeGreaterThanOrEqual(20);
  // and no pest overstays: a few rounds each
  expect(avg).toBeLessThan(6);
  expect(Math.max(...g.bossesBeaten.map((b) => b.rounds))).toBeLessThanOrEqual(12);
});
