// Turns a version 1 save (0.4.19 and earlier: a log of rounds and choices, replayed every time)
// into the ledger. Everything is worked out one last time with the rules it was earned under.

import { obj, CLOCK_TRUST } from "../check";
import { receipt } from "../engine";
import type { Exam, Ledger, RoundRecord } from "../types";
import { replayV1, dayKey } from "./engine";
import { cleanV1 } from "./save";
import type { ReplayInput } from "./engine";

const RELEASED = Date.UTC(2026, 11, 1); // a PC clock before this is certainly wrong

export function convertV1(s: Record<string, unknown>, created: number, now: number, clock: { clock: number; speed: number }):
  { game: Ledger; rounds: RoundRecord[]; exams: Exam[]; dev: { clock: number; speed: number; before?: Ledger; since?: [] } } {
  const all = { ...cleanV1(s), created };
  // The moment the save was last looked at: choices up to then had been made. Later ones came from a
  // clock that was wrong (or from the Dev clock) and had stopped counting, so they stay out.
  let at = now;
  const seenAt = Number(obj(s.seen)["clock.max"]) || 0;
  if (seenAt - now <= CLOCK_TRUST || now < RELEASED) at = Math.max(at, seenAt);
  for (const r of all.rounds) if (r.end - now <= CLOCK_TRUST) at = Math.max(at, r.end);
  const { game, outcomes } = settleAll(all, at);
  const rounds = all.rounds.map((r) => { const o = outcomes.get(r.id); return { ...r, paid: o ? receipt(o) : undefined }; });
  // test rounds can still be taken out afterwards
  const isTest = (c: { kind: string }) => c.kind === "devExplore" || c.kind === "devRaider";
  const tests = all.rounds.some((r) => r.test) || all.choices.some(isTest) || all.exams.some((e) => e.test);
  const before = tests ? settleAll({ created, rounds: all.rounds.filter((r) => !r.test), choices: all.choices.filter((c) => !isTest(c)), exams: all.exams.filter((e) => !e.test) }, at).game : undefined;
  return { game, rounds, exams: all.exams, dev: { ...clock, ...(before ? { before, since: [] } : {}) } };
}

function settleAll(input: ReplayInput, at: number) {
  const { g, lastDay, firstStarted, exams } = replayV1(input, at);
  const nectar = new Map<string, number>();
  for (const o of g.outcomes.values()) for (const h of o.exams) if (h.beaten) nectar.set(h.exam.id, h.nectar);
  const outs = [...g.outcomes.values()];
  const last = outs.length ? dayKey(outs[outs.length - 1].round.start) : "";
  const game: Ledger = {
    rules: 1,
    totalMin: g.totalMin, level: g.level, xp: g.xp, xpCost: g.xpCost, maxLevel: g.maxLevel, peakLevel: g.peakLevel,
    nectar: g.nectar, nectarCarry: g.nectarCarry, nectarSpent: g.nectarSpent, nectarShop: g.nectarShop,
    learned: [...g.learned], owned: [...g.owned], gifts: g.gifts,
    growing: g.growing, garden: g.garden, bank: g.bank, kindsFinished: [...g.kindsFinished], firstStarted,
    items: g.items, equipped: g.equipped, pity: g.pity, dropMisses: g.dropMisses, firstDropWeeks: [...g.firstDropWeeks],
    region: g.region, explored: g.explored, exploreNeed: g.exploreNeed, guardianReady: g.guardianReady, guardian: g.guardian,
    siege: g.siege, held: g.held, siegeClock: g.siegeClock, raiderEvery: g.raiderEvery, tutorialDone: g.tutorialDone, forceRaider: g.forceRaider,
    bossesBeaten: g.bossesBeaten,
    days: Object.fromEntries([...g.days].map(([k, d]) => [k, { ...d, ...(d.min >= 25 ? { counts: true } : {}) }])),
    planDays: Object.fromEntries(g.planDays), subjects: g.subjects, lastStudied: g.lastStudied, lastDay,
    cleanRounds: g.cleanRounds, goodRounds: g.goodRounds, longRounds: g.longRounds, lastStoneDay: g.lastStoneDay,
    ascensions: g.ascensions, legacy: g.legacy, actAtAscend: g.actAtAscend,
    exams: Object.fromEntries([...exams].map(([id, p]) => [id, { ...p, nectar: nectar.get(id) ?? 0 }])),
    recent: outs.filter((o, i) => i >= outs.length - 12 || (i >= outs.length - 40 && dayKey(o.round.start) === last)),
  };
  return { game: structuredClone(game), outcomes: g.outcomes };
}
