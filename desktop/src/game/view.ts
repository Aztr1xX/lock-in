// Small helpers the screens share: names, colours, the gardener's gear, Shrubert's boss tips.
import { BASES, FAMILY_NAMES, MECHANICS, region as regionAt, subjectColor, RARE_TRAITS, type Family } from "./content";
import { dayKey, addDays, itemName, previewDamage, speciesOf, HOUR, type Game } from "./engine";
import type { Boss, GardenPlant, Item } from "./types";
import type { HeroGear } from "../art/hero";

export function gearOf(g: Game): HeroGear {
  const it = (id: string) => g.items.find((i) => i.id === id)!;
  const tool = it(g.equipped.tool), outfit = it(g.equipped.outfit), charm = it(g.equipped.charm), hat = it(g.equipped.hat);
  return { tool: tool.base as HeroGear["tool"], toolRarity: tool.rarity, outfit: outfit.base as HeroGear["outfit"], charm: charm.base as HeroGear["charm"], hat: hat.base as HeroGear["hat"] };
}

export const hm = (m: number) => {
  m = Math.round(m);
  const h = Math.floor(m / 60), r = m % 60;
  return h ? `${h} h${r ? ` ${r} min` : ""}` : `${r} min`;
};

export const famName = (f: Family) => FAMILY_NAMES[f];
export const mechanicName = (m: keyof typeof MECHANICS) => MECHANICS[m].name;
export const traitName = (k: string) => RARE_TRAITS.find((t) => t.key === k)?.name ?? k;
/** "Daisy", or its nickname with the kind after it: "Sunny (daisy)". */
export const plantName = (p: { species: string; nickname?: string }) => (p.nickname ? `${p.nickname} (${speciesOf(p.species).name.toLowerCase()})` : speciesOf(p.species).name);
/** What a finished plant looks like in words: "Golden daisy, striped". */
export const plantLook = (p: GardenPlant) => `${p.golden ? "Golden " + speciesOf(p.species).name.toLowerCase() : speciesOf(p.species).name}${p.trait ? `, ${traitName(p.trait).toLowerCase()}` : ""}`;
export const dayKeyOfDate = (ms: number) => dayKey(ms + 12 * HOUR);

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Shrubert's one-line boss tip: which tool hits this family harder. */
export function tip(boss: Boss, tool: Item): string {
  const strong = Object.values(BASES).find((b) => b.slot === "tool" && b.family === boss.family);
  if (BASES[tool.base].family === boss.family) return `Your ${BASES[tool.base].name} is strong against ${FAMILY_NAMES[boss.family]}.`;
  if (strong) return `${/s$/.test(strong.name) ? cap(strong.name) : (/^[aeiou]/i.test(strong.name) ? "An " : "A ") + strong.name} would hit it harder.`;
  return "Clean rounds hit it hardest.";
}

export { regionAt, subjectColor, itemName, previewDamage, addDays };
