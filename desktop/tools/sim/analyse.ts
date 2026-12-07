// Turns a simulated year into numbers worth reading.
export * from "./personas";
import { dayKey, MIN, DAY } from "../../src/game/engine";
import type { simulate } from "./personas";

const r1 = (x: number) => Math.round(x * 10) / 10;
export function report(s: ReturnType<typeof simulate>) {
  const { snaps, end: g, rounds, persona } = s;
  const at = (d: number) => snaps[Math.min(d, snaps.length - 1)];
  const firstDay = (f: (x: (typeof snaps)[number]) => boolean) => snaps.find(f)?.d ?? null;
  const outs = rounds.map((r) => g.outcomes.get(r.id)!).filter(Boolean);
  const counted = outs.filter((o) => o.counted);
  const heldMin = counted.filter((o) => o.held).reduce((a, o) => a + Math.floor(o.round.focused), 0);
  const allMin = counted.reduce((a, o) => a + Math.floor(o.round.focused), 0);
  // sieges: from the round they arrived to the round they were beaten
  const sieges: { kind: string; key: string; region: number; arrive: number; end: number | null; rounds: number }[] = [];
  for (const o of outs) {
    const d = (o.round.start - s.rounds[0].start) / DAY;
    if (o.arrived) sieges.push({ kind: o.arrived.kind, key: o.arrived.key, region: o.arrived.region, arrive: Math.floor(d), end: null, rounds: 0 });
    const cur = sieges.at(-1);
    if (cur && cur.end === null && o.held) cur.rounds++;
    if (o.win && cur) cur.end = Math.floor(d);
  }
  const done = sieges.filter((x) => x.end !== null);
  const siegeDays = done.map((x) => x.end! - x.arrive + 1);
  const guardians = g.bossesBeaten.filter((b) => b.boss.kind === "guardian").map((b) => ({ key: b.boss.key, region: b.boss.region, rounds: b.rounds, day: Math.floor((b.at - s.rounds[0].start) / DAY) }));
  // longest run of calendar days with a siege on
  let run = 0, longest = 0;
  for (const x of snaps) { run = x.siege ? run + 1 : 0; longest = Math.max(longest, run); }
  const studied = snaps.filter((x) => x.min > 0).length;
  const rarity: Record<string, number> = {};
  for (const it of g.items) if (!it.id.startsWith("s-")) rarity[it.rarity] = (rarity[it.rarity] ?? 0) + 1;
  const levelDay = (L: number) => firstDay((x) => x.level >= L);
  const regionDays = Array.from({ length: g.region }, (_, i) => firstDay((x) => x.region >= i + 1));
  const nectarEarned = g.nectar + g.nectarSpent + g.nectarShop;
  const per = (k: number) => [30, 90, 180, 365].filter((d) => d < snaps.length).map((d) => ({ day: d, [k === 0 ? "level" : k === 1 ? "region" : "plants"]: k === 0 ? at(d).level : k === 1 ? at(d).region : at(d).garden }));
  const summary = {
    persona: persona.key, days: snaps.length, studiedDays: studied, hours: r1(allMin / 60),
    level: g.level, region: g.region, plants: g.garden.length, golden: g.garden.filter((x) => x.golden).length, rareLooks: g.garden.filter((x) => x.trait).length,
    firstPlantDay: firstDay((x) => x.garden > 0), levelDays: { 6: levelDay(6), 12: levelDay(12), 20: levelDay(20), 30: levelDay(30), 40: levelDay(40) },
    regionDays, guardians: guardians.map((x) => `${x.key}:${x.rounds}r`).join(" "),
    raiders: done.filter((x) => x.kind === "raider").length, tutorialDay: sieges[0]?.arrive ?? null,
    siegeRoundsAvg: r1(done.reduce((a, x) => a + x.rounds, 0) / Math.max(1, done.length)), siegeDaysAvg: r1(siegeDays.reduce((a, x) => a + x, 0) / Math.max(1, siegeDays.length)),
    siegeDaysMax: Math.max(0, ...siegeDays), longestSiegeRunDays: longest, heldShare: r1((100 * heldMin) / Math.max(1, allMin)),
    unbeatenSiege: sieges.some((x) => x.end === null) ? sieges.at(-1) : null,
    nectarEarned: Math.round(nectarEarned), nectarLeft: Math.round(g.nectar), learned: g.learned.size, drops: rarity,
    bestTool: at(snaps.length - 1).bestTool, streakBest: g.streak.best, streakNow: g.streak.current, weeksBest: g.streak.bestWeeks, bank: Math.round(g.bank),
    shopSpent: g.nectarShop, owned: g.owned.size, gifts: g.gifts.join(" "), ascensions: g.ascensions, ascendDays: snaps.filter((x, i) => i && x.asc > snaps[i - 1].asc).map((x) => x.d),
    legacy: g.legacy, peakLevel: g.peakLevel, easedRaiders: outs.filter((o) => o.arrived?.eased).length, heroicBosses: g.bossesBeaten.filter((b) => b.boss.heroic).length,
    goldenSeeds: g.garden.filter((x) => x.golden).length,
    allLearnedDay: firstDay((x) => x.learned >= 45),
    guardianRoundsLate: r1(guardians.filter((x) => x.region >= 8).reduce((a, x) => a + x.rounds, 0) / Math.max(1, guardians.filter((x) => x.region >= 8).length)),
    rejected: [...new Set(g.rejected.map((x) => `${x.choice.kind}: ${x.why}`))].slice(0, 6),
    exams: g.jars.concat(g.exams).map((e) => ({ title: e.exam.title, goal: e.exam.goalMin, progress: e.progress, beaten: e.beaten })),
  };
  return { summary, timeline: { level: per(0), region: per(1), plants: per(2) }, sieges, guardians, weekly: snaps.filter((x) => x.d % 7 === 6) };
}
