// Builds the gardener SVG from the generated parts, the same way the mockups' art.hero() does.
import { PARTS, SKIN, HAIRC } from "./parts";
import type { Look } from "../game/types";

export const SHIRTS = {
  sage: ["#8DA66A", "#6F8A52"], sky: ["#7FA6C4", "#628AA8"], rust: ["#C2714A", "#A05A38"],
  mustard: ["#D3A944", "#B08A30"], plum: ["#9A6A92", "#7C5276"], oat: ["#D9CDB0", "#BCAE8E"],
} as const;
export const HAIRS = [["short", "Short"], ["crop", "Crop"], ["bob", "Bob"], ["curls", "Curls"], ["pony", "Ponytail"], ["long", "Long"]] as const;
export { SKIN, HAIRC };

export type ToolKind = keyof typeof PARTS.tool;
export type OutfitKind = keyof typeof PARTS.torso;
export type CharmKind = keyof typeof PARTS.charm;
export type HatKind = keyof typeof PARTS.hat | "none";
export type Rarity = "common" | "uncommon" | "rare" | "heirloom";

export interface HeroGear { tool: ToolKind; toolRarity: Rarity; outfit: OutfitKind; charm: CharmKind; hat: HatKind }
export const STARTER_GEAR: HeroGear = { tool: "trowel", toolRarity: "common", outfit: "apron", charm: "acorn", hat: "straw" };

let n = 0;
export const uniqueId = (p = "h") => `${p}${(n++).toString(36)}`;

function fill(s: string, fid: string, look: Look): string {
  const sk = SKIN[look.skin as keyof typeof SKIN] ?? SKIN.warm;
  const hc = HAIRC[look.hairColor as keyof typeof HAIRC] ?? HAIRC.brown;
  const sh = SHIRTS[look.shirt as keyof typeof SHIRTS] ?? SHIRTS.sage;
  return s
    .replaceAll("FIDX", fid)
    .replaceAll("#E00001", sk[0]).replaceAll("#E00002", sk[1]).replaceAll("#E00003", sk[2])
    .replaceAll("#E00004", hc[0]).replaceAll("#E00005", hc[1])
    .replaceAll("#E00006", sh[0]).replaceAll("#E00007", sh[1]);
}

export function toolSvg(kind: ToolKind, rarity: Rarity = "common"): string {
  return PARTS.tool[kind][rarity];
}

/** The full gardener in a 140 x 200 box (feet at y 197, facing right). armClass is the class
 *  on the tool arm, which the strike and idle animations move. */
export function heroSvg(look: Look, gear: HeroGear, fid = uniqueId(), opts: { armClass?: string; shadow?: boolean } = {}): string {
  const hat: HatKind = gear.hat === "straw" && !look.hat ? "none" : gear.hat;
  const p = [
    `<defs>${PARTS.wob}</defs>`,
    opts.shadow === false ? "" : '<ellipse class="h-shadow" cx="74" cy="197" rx="38" ry="5.5" fill="#14110C" opacity="0.28"></ellipse>',
    '<g class="h-body">',
    PARTS.legs,
    PARTS.torso[gear.outfit],
    PARTS.charm[gear.charm],
    PARTS.backArm[gear.outfit],
    '<g class="h-head">',
    PARTS.hairBack[look.hair as keyof typeof PARTS.hairBack] ?? "",
    PARTS.head,
    PARTS.hair[look.hair as keyof typeof PARTS.hair] ?? PARTS.hair.short,
    PARTS.ear,
    PARTS.face,
    hat === "none" ? "" : PARTS.hat[hat],
    "</g>",
    `<g transform="translate(86 135)"><g class="${opts.armClass ?? "h-arm"}">`,
    PARTS.tool[gear.tool][gear.toolRarity],
    PARTS.armSleeve[gear.outfit],
    "</g></g>",
    "</g>",
  ];
  return fill(p.join("\n"), fid, look);
}

export type RaiderArt = keyof typeof PARTS.raider;
/** A raider in a 180 x 112 box (base at y 106, facing left). */
export function raiderSvg(kind: RaiderArt, fid = uniqueId("r")): string {
  return PARTS.raider[kind].replaceAll("FIDX", fid);
}
