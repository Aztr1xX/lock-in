// The gardener as the rest of the app asks for them: with your looks and your gear. The drawings are in
// gardener.ts.
import { RAIDERS, SKIN, HAIRC } from "./parts";
import { gardener, outfitAlone, CHARMS, HATS, TOOLS, type Outfit, type Rarity, type Tool } from "./gardener";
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

export type ToolKind = Tool;
export type OutfitKind = Outfit;
export type CharmKind = keyof typeof CHARMS;
export type HatKind = keyof typeof HATS | "none";
export type { Rarity };

export interface HeroGear { tool: ToolKind; toolRarity: Rarity; toolRegion?: number; outfit: OutfitKind; charm: CharmKind; hat: HatKind }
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

export const toolSvg = (kind: ToolKind, rarity: Rarity = "common", region = 0): string => TOOLS[kind](rarity, region);

interface Opts { armClass?: string; shadow?: boolean }
const draw = (pose: "front" | "side", look: Look, gear: HeroGear, fid: string, o: Opts) => fill(gardener(pose, {
  ...gear, hair: look.hair,
  hat: look.hat === false ? "none" : gear.hat, // look.hat is "wear your hat", set in onboarding and the Hero tab
}, { armClass: o.armClass ?? "h-arm", shadow: o.shadow !== false }), fid, look);

/** The gardener facing you, in a 140 x 200 box (feet at y 197). This is how they stand everywhere
 *  except a fight. armClass is the class on the tool arm, which the idle animation moves. */
export const heroSvg = (look: Look, gear: HeroGear, fid = uniqueId(), opts: Opts = {}) => draw("front", look, gear, fid, opts);

/** The gardener turned to the right, toward a pest. Same box; the strike swings the tool arm. */
export const heroSideSvg = (look: Look, gear: HeroGear, fid = uniqueId(), opts: Opts = {}) => draw("side", look, gear, fid, opts);

export type RaiderArt = keyof typeof RAIDERS;
/** A raider in a 180 x 112 box (base at y 106, facing left). */
export function raiderSvg(kind: RaiderArt, fid = uniqueId("r")): string {
  return RAIDERS[kind].replaceAll("FIDX", fid);
}

// The strike moment animates parts of the gardener; these classes get the strike's timing.
const STRIKE_PARTS = ["h-body", "h-eyes", "h-eyez", "h-smile", "h-squint", "h-shout", "h-bdet", "h-grit", "h-grin", "h-bwor", "h-wob", "h-sweat", "t-bl1", "t-bl2"];
const GLOW: Record<ToolKind, [number, number]> = { trowel: [0, 64], shears: [0, 60], hoe: [8, 78], can: [5, 44] };

/** The gardener for the strike moment: the tool arm swings, with a glow at the tool's head. */
export function strikeHeroSvg(look: Look, gear: HeroGear, fid = uniqueId("sk")): string {
  const [gx, gy] = GLOW[gear.tool] ?? GLOW.trowel;
  const glow = `<g transform="translate(${gx} ${gy})"><circle class="sk-glow sk-anim" cx="0" cy="0" r="40" fill="url(#ob-glow)"></circle></g>`;
  const tool = toolSvg(gear.tool, gear.toolRarity, gear.toolRegion);
  const held = gear.tool === "can" ? `<g class="t-wrist sk-anim">${glow}${tool}</g>` : glow + tool;
  let s = heroSideSvg(look, gear, fid, { armClass: "h-arm sk-anim" });
  // a long handle is held near its end, so it doesn't stick out in front while the arm is up
  s = s.replace(tool, gear.tool === "hoe" ? held.replace("M-3.2 -28 C-3.2 -31.5 3.2 -31.5 3.2 -28", "M-3.2 0 C-3.2 -3.5 3.2 -3.5 3.2 0").replace("M-1.2 -26 L", "M-1.2 2 L").replace("M1.2 0 q-1 4 0.6 7", "") : held);
  return s.replace(/class="([^"]*)"/g, (m, c: string) => (c.split(" ").some((k) => STRIKE_PARTS.includes(k)) ? `class="${c} sk-anim"` : m));
}

/** One piece of gear on its own, for cards (outfits, charms and hats are drawn where they sit on
 *  the gardener, so show them in an svg that fits its viewBox to the drawing). */
export function gearSvg(slot: "tool" | "outfit" | "charm" | "hat", art: string, rarity: Rarity, look: Look, fid = uniqueId("g"), region = 0): string {
  const s = slot === "tool" ? `<g transform="rotate(-30)">${(TOOLS[art as ToolKind] ?? TOOLS.trowel)(rarity, region)}</g>`
    : slot === "outfit" ? outfitAlone(art as Outfit)
    : slot === "charm" ? CHARMS[art as CharmKind]
    : HATS[art as keyof typeof HATS];
  return fill(s, fid, look);
}
