// Builds the gardener SVG from the generated parts, the same way the mockups' art.hero() does.
import { PARTS, SKIN, HAIRC } from "./parts";
import { FRONT } from "./front";
import type { Look } from "../game/types";

export const SHIRTS = {
  sage: ["#8DA66A", "#6F8A52"], sky: ["#7FA6C4", "#628AA8"], rust: ["#C2714A", "#A05A38"],
  mustard: ["#D3A944", "#B08A30"], plum: ["#9A6A92", "#7C5276"], oat: ["#D9CDB0", "#BCAE8E"],
  // from the Nectar shop and level gifts
  teal: ["#5FA39A", "#47857D"], rose: ["#D98A9A", "#B86E7E"], navy: ["#4E6488", "#3A4D6C"], berry: ["#A84E6A", "#863C54"],
  moss: ["#6E8A44", "#566E32"], midnight: ["#3E3A5E", "#2C2946"], gold: ["#E2B947", "#C29A2E"],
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

/** The gardener facing you, both arms in front, in a 140 x 200 box (feet at y 197). This is how
 *  they stand everywhere except a fight, where heroSideSvg turns them toward the foe. armClass is
 *  the class on the tool arm, which the idle animation moves. */
export function heroSvg(look: Look, gear: HeroGear, fid = uniqueId(), opts: { armClass?: string; shadow?: boolean } = {}): string {
  const hat: HatKind = look.hat === false ? "none" : gear.hat; // look.hat is "wear your hat", set in onboarding and the Hero tab
  const hair = (look.hair in FRONT.hair ? look.hair : "short") as keyof typeof FRONT.hair;
  const p = [
    `<defs>${PARTS.wob}</defs>`,
    opts.shadow === false ? "" : '<ellipse class="h-shadow" cx="72" cy="197" rx="36" ry="5.5" fill="#14110C" opacity="0.28"></ellipse>',
    '<g class="h-body">',
    FRONT.legs,
    PARTS.torso[gear.outfit],
    PARTS.charm[gear.charm],
    '<g class="h-head">',
    FRONT.hairBack[hair],
    FRONT.ears,
    PARTS.head,
    FRONT.hair[hair],
    FRONT.face,
    hat === "none" ? "" : PARTS.hat[hat],
    "</g>",
    // arms after the head, so long hair falls behind them
    `<g transform="translate(52 134) rotate(8)">${FRONT.leftArm[gear.outfit]}</g>`,
    `<g transform="translate(92 134)"><g class="${opts.armClass ?? "h-arm"}">`,
    PARTS.tool[gear.tool][gear.toolRarity],
    FRONT.rightSleeve[gear.outfit],
    "</g></g>",
    "</g>",
  ];
  return fill(p.join("\n"), fid, look);
}

/** The gardener side-on, facing right, for fights. 140 x 200 box, feet at y 197. armClass is the class
 *  on the tool arm, which the strike and idle animations move. */
export function heroSideSvg(look: Look, gear: HeroGear, fid = uniqueId(), opts: { armClass?: string; shadow?: boolean } = {}): string {
  const hat: HatKind = look.hat === false ? "none" : gear.hat; // look.hat is "wear your hat", set in onboarding and the Hero tab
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

// The strike moment animates parts of the gardener; these classes get the strike's timing.
const STRIKE_PARTS = ["h-body", "h-eyes", "h-eyez", "h-smile", "h-squint", "h-shout", "h-bdet", "h-grit", "h-grin", "h-bwor", "h-wob", "h-sweat", "t-bl1", "t-bl2"];
const GLOW: Record<ToolKind, [number, number]> = { trowel: [0, 64], shears: [0, 60], hoe: [8, 78], can: [5, 44] };

/** The gardener for the strike moment: the tool arm swings, with a glow at the tool's head. */
export function strikeHeroSvg(look: Look, gear: HeroGear, fid = uniqueId("sk")): string {
  const [gx, gy] = GLOW[gear.tool] ?? GLOW.trowel;
  const glow = `<g transform="translate(${gx} ${gy})"><circle class="sk-glow sk-anim" cx="0" cy="0" r="40" fill="url(#ob-glow)"></circle></g>`;
  const tool = PARTS.tool[gear.tool][gear.toolRarity];
  const held = gear.tool === "can" ? `<g class="t-wrist sk-anim">${glow}${tool}</g>` : glow + tool;
  let s = heroSideSvg(look, gear, fid, { armClass: "h-arm sk-anim" });
  s = s.replace(tool, held);
  return s.replace(/class="([^"]*)"/g, (m, c: string) => (c.split(" ").some((k) => STRIKE_PARTS.includes(k)) ? `class="${c} sk-anim"` : m));
}

/** One piece of gear on its own, for cards (outfits, charms and hats are drawn where they sit on
 *  the gardener, so show them in an svg that fits its viewBox to the drawing). */
export function gearSvg(slot: "tool" | "outfit" | "charm" | "hat", art: string, rarity: Rarity, look: Look, fid = uniqueId("g")): string {
  const P = PARTS as unknown as Record<string, Record<string, unknown>>;
  let s = "";
  if (slot === "tool") s = `<g transform="rotate(-30)">${PARTS.tool[art as ToolKind]?.[rarity] ?? PARTS.tool.trowel.common}</g>`;
  else if (slot === "outfit") s = String(P.torso[art] ?? "");
  else if (slot === "charm") s = String(P.charm[art] ?? "");
  else s = String(P.hat[art] ?? "");
  return fill(`<defs>${PARTS.wob}</defs>${s}`, fid, look);
}
