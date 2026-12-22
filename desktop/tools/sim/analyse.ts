// Turns a simulated year into numbers worth reading.
export * from "./personas";
import { DAY, itemPower } from "../../src/game/engine";
import type { Played } from "./personas";

const r1 = (x: number) => Math.round(x * 10) / 10;
const avg = (xs: number[]) => r1(xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length));

/** The full screen a round ends with, by the same order as moments/moment.ts: at most one. */
export function fullScreen(o: Played["outcomes"][number]): string | null {
  if (o.exams.some((h) => h.beaten)) return "storm";
  if (o.regionOpened !== null) return "region";
  if (o.win?.boss.kind === "tutorial") return "first win";
  if (o.choice !== undefined) return "choice";
  if (o.drop && ["rare", "heirloom"].includes(o.drop.rarity)) return "gear";
  return o.blooms?.length ? "bloom" : null;
}

export function report(s: Played) {
  const { end: g, outcomes, persona } = s;
  const day = (at: number) => Math.floor((at - s.start) / DAY) + 1;
  const counted = outcomes.filter((o) => o.counted);
  const min = (xs: typeof counted) => xs.reduce((a, o) => a + Math.floor(o.round.focused), 0);
  // each pest from the round it arrived to the round it was beaten (or left)
  const fights: { kind: string; region: number; rule: string; rounds: number; days: number }[] = [];
  let from = 0;
  for (const o of counted) {
    if (o.arrived) from = o.round.start;
    if (o.win) fights.push({ kind: o.win.boss.kind, region: o.win.boss.region, rule: o.win.boss.mechanics[0] ?? "none", rounds: o.win.boss.rounds, days: day(o.round.end) - day(from) + 1 });
  }
  const small = fights.filter((f) => f.kind === "raider"), big = fights.filter((f) => f.kind === "guardian");
  const byRule = Object.fromEntries(["none", "shielded", "bark", "restless"].map((k) => [k, avg(small.filter((f) => f.rule === k).map((f) => f.rounds))]));
  const loot = Object.fromEntries(["gear", "packet", "nectar"].map((k) => [k, counted.filter((o) => o.win?.boss.kind === "raider" && o.loot === k).length]));
  const firstDay = (f: (o: (typeof counted)[number]) => boolean) => { const o = counted.find(f); return o ? day(o.round.start) : null; };
  const full = counted.map(fullScreen);
  return {
    persona: persona.key, way: s.way.name, hours: Math.round(min(counted) / 60), level: g.level, region: g.region, ascensions: g.ascensions,
    plants: g.garden.length, species: new Set(g.garden.map((p) => p.species)).size, golden: g.garden.filter((p) => p.golden).length, looks: g.garden.filter((p) => p.trait).length,
    nectar: Math.round(g.nectar + g.nectarSpent + g.nectarShop), left: Math.round(g.nectar), power: r1(Math.max(...g.items.filter((i) => i.slot === "tool").map(itemPower))),
    pests: small.length, pestRounds: avg(small.map((f) => f.rounds)), worst: Math.max(0, ...fights.map((f) => f.rounds)), guardianRounds: avg(big.map((f) => f.rounds)), longestDays: Math.max(0, ...fights.map((f) => f.days)),
    slowed: `${Math.round(100 * min(counted.filter((o) => o.held)) / Math.max(1, min(counted)))}%`,
    fullFirst20: full.slice(0, 20).filter(Boolean).length, fullPer10: r1(10 * full.slice(20).filter(Boolean).length / Math.max(1, full.length - 20)),
    bestWeeks: g.streak.bestWeeks, byRule, loot,
    opens: {
      firstPest: firstDay((o) => o.arrived?.kind === "tutorial"), stats: firstDay((o) => !!o.opened?.includes("stats")), shop: firstDay((o) => !!o.opened?.includes("shop")),
      hero: firstDay((o) => !!o.opened?.includes("hero")), map: firstDay((o) => !!o.opened?.includes("map")), choices: [0, 1, 2, 3, 4, 5].map((i) => firstDay((o) => o.choice === i)),
    },
    refused: s.refused,
  };
}
