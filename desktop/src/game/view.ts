// Small helpers the screens share: names, colours, the gardener's gear, Shrubert's pest tips.
import { PEST_RULES, isPestRule, region as regionAt, subjectColor, RARE_TRAITS } from "./content";
import { dayKey, addDays, itemName, roundDamage, speciesOf, HOUR, type Game } from "./engine";
import type { Boss, GardenPlant } from "./types";
import type { HeroGear } from "../art/hero";

export function gearOf(g: Game): HeroGear {
  const it = (id: string) => g.items.find((i) => i.id === id)!;
  const tool = it(g.equipped.tool), outfit = it(g.equipped.outfit), charm = it(g.equipped.charm), hat = it(g.equipped.hat);
  return { tool: tool.base as HeroGear["tool"], toolRarity: tool.rarity, outfit: outfit.base as HeroGear["outfit"], charm: charm.base as HeroGear["charm"], hat: hat.base as HeroGear["hat"] };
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
/** What a finished plant looks like in words: "Golden daisy, striped". */
export const plantLook = (p: GardenPlant) => `${p.golden ? "Golden " + speciesOf(p.species).name.toLowerCase() : speciesOf(p.species).name}${p.trait ? `, ${traitName(p.trait).toLowerCase()}` : ""}`;
export const dayKeyOfDate = (ms: number) => dayKey(ms + 12 * HOUR);

/** About how many Good rounds of your length a pest still takes. */
export function goodRoundsLeft(g: Game, b: Boss, roundMin: number): number {
  const tool = g.items.find((i) => i.id === g.equipped.tool)!;
  return Math.max(1, Math.ceil(b.hp / Math.max(1, roundDamage(tool, "good", roundMin))));
}

/** Shrubert's one-line tip for a pest. */
export function tip(boss: Boss): string {
  const m = boss.mechanics.find(isPestRule);
  if (m === "shielded" && boss.shieldUp) return "One Clean round breaks its shield.";
  if (m === "bark") return "Rounds of 50 minutes or more hit it twice as hard.";
  if (m === "restless") return "A subject you haven't touched for a week hits it twice as hard.";
  return "Clean rounds hit it hardest.";
}

export { regionAt, subjectColor, itemName, addDays };
