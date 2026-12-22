// Everything a player would notice about their game, short enough to compare.
import { hash } from "../rng";

const h = (x: unknown) => hash(JSON.stringify(x)).toString(36);
export const summary = (g: any) => ({
  level: g.level, xp: g.xp, xpCost: g.xpCost, nectar: Math.round(g.nectar * 1e6) / 1e6, spent: g.nectarSpent, shop: g.nectarShop,
  plants: g.garden.length, golden: g.garden.filter((p: any) => p.golden).length,
  garden: h(g.garden.map((p: any) => [p.id, p.species, p.golden, p.trait, p.nickname, p.spot, p.finished, p.rounds])),
  growing: g.growing ? [g.growing.species, Math.round(g.growing.grown * 1000) / 1000, g.growing.need] : null, bank: Math.round(g.bank),
  items: g.items.length, gear: h(g.items.map((i: any) => [i.id, i.base, i.rarity, i.region, i.traits])), equipped: h(g.equipped),
  region: g.region, explored: g.explored, guardian: g.guardian?.hp ?? null, siege: g.siege ? [g.siege.key, g.siege.hp] : null, held: h([g.held.nectar, Math.round(g.held.growth)]),
  learned: g.learned.size, owned: [...g.owned].sort().join(), ascensions: g.ascensions, legacy: h(g.legacy), beaten: g.bossesBeaten.length,
  streak: [g.streak.current, g.streak.best, g.streak.weeks, g.streak.bestWeeks, g.streak.freezes], today: g.todayMin, total: g.totalMin,
  jars: h([...g.exams, ...g.jars].map((e: any) => [e.exam.id, e.progress, e.beaten])), plans: h([...g.planDays.entries()].map(([k, d]: any) => [k, d.kept])), raiderIn: g.nextRaiderIn,
});
