// Small helpers the screens share: names, colours, the gardener's gear, Shrubert's pest tips.
import { T } from "./tuning";
import { PAIRS, PEST_RULES, isPestRule, region as regionAt, subjectColor, RARE_TRAITS } from "./content";
import { dayKey, addDays, itemName, itemPower, roundDamage, speciesOf, examDay, type Game } from "./engine";
import type { Boss, GardenPlant, Item } from "./types";
import type { HeroGear } from "../art/hero";

export function gearOf(g: Game): HeroGear {
  const it = (id: string) => g.items.find((i) => i.id === id)!;
  const tool = it(g.equipped.tool), outfit = it(g.equipped.outfit), charm = it(g.equipped.charm), hat = it(g.equipped.hat);
  return { tool: tool.base as HeroGear["tool"], toolRarity: tool.rarity, toolRegion: tool.region, outfit: outfit.base as HeroGear["outfit"], charm: charm.base as HeroGear["charm"], hat: hat.base as HeroGear["hat"] };
}

/** Time in words, "2 h 5 min". Every screen uses this one, so it reads the same everywhere. */
export const hm = (m: number) => {
  m = Math.max(0, Math.round(m));
  const h = Math.floor(m / 60), r = m % 60;
  return h ? `${h} h${r ? ` ${r} min` : ""}` : `${r} min`;
};

/** A pest's special rule, if it has one: its name and what it means. */
export const ruleOf = (b: Pick<Boss, "mechanics">) => { const m = b.mechanics.find(isPestRule); return m ? PEST_RULES[m] : null; };
export const traitName = (k: string) => RARE_TRAITS.find((t) => t.key === k)?.name ?? k;
/** "Daisy", or its nickname with the kind after it: "Sunny (daisy)". */
export const plantName = (p: { species: string; nickname?: string }) => (p.nickname ? `${p.nickname} (${speciesOf(p.species).name.toLowerCase()})` : speciesOf(p.species).name);
/** "a copper trowel", "an heirloom hoe", and just "glass shears". */
export const withArticle = (thing: string) => /shears$/i.test(thing) ? thing : `${/^([aeiou]|heirloom)/i.test(thing) ? "an" : "a"} ${thing}`;
/** What a finished plant looks like in words: "Golden daisy, striped". */
export const plantLook = (p: GardenPlant) => `${p.golden ? "Golden " + speciesOf(p.species).name.toLowerCase() : speciesOf(p.species).name}${p.trait ? `, ${traitName(p.trait).toLowerCase()}` : ""}`;
/** How far off the next golden plant is, in one line. */
export function goldenLine(g: Pick<Game, "golden" | "goldenNeed" | "goldenUntil" | "today" | "growing">): string {
  const p = g.growing;
  if (p?.seedGolden) return `Your ${speciesOf(p.species).name.toLowerCase()} will be golden`;
  if (g.golden.owed > 0 || g.golden.min >= g.goldenNeed || (g.goldenUntil && g.today <= g.goldenUntil)) return "Your next bloom will be golden";
  if (p?.onCourse) return `Your ${speciesOf(p.species).name.toLowerCase()} is on its way to golden`;
  return `Next golden plant: ${Math.floor(g.golden.min / 60)} of ${Math.round(g.goldenNeed / 6) / 10} Clean hours`;
}
/** A word of warning before buying something: what's left, when that isn't enough for the next ability.
 *  Only once that ability is near (a few levels off), so an early shirt isn't spoiled by one far away. */
export function abilityWarning(g: Pick<Game, "nectar" | "level" | "picks" | "kept">, price: number): string {
  const pair = PAIRS.findIndex((_, i) => !g.picks[i] && !g.kept.includes(i));
  if (pair < 0 || T.abilityLevel[pair] > g.level + 5) return "";
  const cost = T.abilityNectar[pair], left = Math.floor(g.nectar - price + 1e-9);
  return left >= cost ? "" : `Your next ability costs ${cost} Nectar${g.level < T.abilityLevel[pair] ? ` at level ${T.abilityLevel[pair]}` : ""}. This would leave you with ${left}.`;
}
/** The day an exam is on, and that day as a Date to write out. */
export const dayKeyOfDate = examDay;
export const examDate = (ms: number): Date => { const [y, m, d] = examDay(ms).split("-").map(Number); return new Date(y, m - 1, d); };

/** About how many Good rounds of your length a pest still takes. */
export function goodRoundsLeft(g: Game, b: Boss, roundMin: number): number {
  const tool = g.items.find((i) => i.id === g.equipped.tool)!;
  return Math.max(1, Math.ceil(b.hp / Math.max(1, roundDamage(tool, "good", roundMin))));
}

/** How strong a tool is next to the strongest one you own, 0 to 100. Said with a bar, never as a number. */
export function strength(i: Item, items: readonly Item[]): number {
  return Math.round((100 * itemPower(i)) / Math.max(itemPower(i), ...items.filter((x) => x.slot === "tool").map(itemPower)));
}

/** Shrubert's one-line tip for a pest. */
export function tip(boss: Boss): string {
  const m = boss.mechanics.find(isPestRule);
  if (m === "shielded" && boss.shieldUp) return "One Clean round breaks its shield.";
  if (m === "bark") return "Rounds of 50 minutes or more hit it twice as hard.";
  if (m === "restless") return "A subject you haven't touched for a week hits it twice as hard.";
  return "Clean rounds hit it hardest.";
}

/** Exams still to come, soonest first, also the ones whose goal is reached: the day itself still matters. */
export const upcoming = (g: Pick<Game, "exams" | "jars">) => [...g.exams, ...g.jars.filter((x) => !x.passed)].sort((a, b) => a.exam.date - b.exam.date);

export { regionAt, subjectColor, itemName, addDays };
