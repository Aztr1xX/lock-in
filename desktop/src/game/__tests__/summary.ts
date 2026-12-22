// Everything a player would notice about their game, short enough to compare.
import { hash } from "../rng";
import type { OldLedger } from "../types";

const h = (x: unknown) => hash(JSON.stringify(x)).toString(36);
/** What every version of the game shows. */
const core = (g: any) => ({
  level: g.level, xp: g.xp, xpCost: g.xpCost, nectar: Math.round(g.nectar * 1e6) / 1e6, spent: g.nectarSpent, shop: g.nectarShop,
  plants: g.garden.length, golden: g.garden.filter((p: any) => p.golden).length,
  garden: h(g.garden.map((p: any) => [p.id, p.species, p.golden, p.trait, p.nickname, p.spot, p.finished, p.rounds])),
  growing: g.growing ? [g.growing.species, Math.round(g.growing.grown * 1000) / 1000, g.growing.need] : null, bank: Math.round(g.bank),
  items: g.items.length, gear: h(g.items.map((i: any) => [i.id, i.base, i.rarity, i.region, i.traits])), equipped: h(g.equipped),
  region: g.region, owned: [...g.owned].sort().join(), ascensions: g.ascensions, legacy: h(g.legacy), beaten: g.bossesBeaten.length,
  total: g.totalMin,
});
const storms = (list: any[]) => h(list.map((e: any) => [e.exam.id, e.progress, e.beaten]));

export const summary = (g: any) => ({
  ...core(g), today: g.todayMin, jars: storms([...g.exams, ...g.jars]), plans: h([...g.planDays.entries()].map(([k, d]: any) => [k, d.kept])),
  streak: [g.streak.weeks, g.streak.bestWeeks, g.streak.bestDays],
});
/** A ledger of the rules before 0.6.0, in the shape expected.json has. */
export const oldSummary = (l: OldLedger) => {
  return {
    ...core(l), explored: l.explored, guardian: l.guardian?.hp ?? null, siege: l.siege ? [l.siege.key, l.siege.hp] : null,
    held: h([l.held.nectar, Math.round(l.held.growth)]), learned: l.learned.length,
    plans: h(Object.entries(l.planDays).map(([k, d]) => [k, d.kept])),
  };
};
/** What only 0.4.19's screens worked out from the date, and what 0.6.0 changes on purpose. */
export const OLD_ONLY = {
  view: ["streak", "today", "raiderIn", "jars"],
  moved: ["nectar", "spent", "explored", "guardian", "siege", "held", "learned", "streak"],
} as const;
