// The garden's plants. The drawing itself lives in flora.ts (the painting engine) and floraData.ts
// (every species, its recipe and its colours). This file turns a garden plant into a drawing: its
// colour and its own small variation come from its id, so the same plant always looks the same.
// Returns SVG markup for a plant whose soil sits at (0, 0).

import { floraSvg, paintFilter, hashStr } from "./flora";
import { FLORA, floraOf, colourFor } from "./floraData";

/** What the drawing needs to know about a plant. `id` picks its colour and its little quirks. */
export interface PlantLook { species: string; trait?: string | null; golden?: boolean; id?: string; cw?: string }

export { paintFilter };

const fallback = FLORA[0];
// four small variations per look, so a garden of hundreds still makes few pictures
const variantOf = (id?: string) => (id ? (hashStr(id) % 4) + 1 : 1);

/** How tall a grown plant of this species is drawn (soil at 0), so frames can fit it. */
export function plantHeight(species: string): number {
  return (floraOf(species) ?? fallback).recipe.h;
}

/** The colour a plant blooms in (null for a plant still growing, which has no id yet). */
export function plantColour(p: PlantLook) {
  const f = floraOf(p.species) ?? fallback;
  if (p.cw) return f.colours.find((c) => c.key === p.cw) ?? f.colours[0];
  return p.id ? colourFor(f, p.id) : null;
}

/** Plant rarity, in the same three colours the app uses for gear. A plant is Rare when it has a
 *  rare colour or a rare look, Uncommon with an uncommon colour, otherwise Common. Golden is not
 *  luck (it is earned with Clean focus) so it stays apart from rarity. */
export const RARITY = [
  { key: "common", name: "Common", color: "#CFC6B0", odds: "" },
  { key: "uncommon", name: "Uncommon", color: "#9DBB6A", odds: "1 in 5 plants" },
  { key: "rare", name: "Rare", color: "#7FB0D9", odds: "1 in 16 plants" },
] as const;
export function plantRarity(p: PlantLook) {
  const cw = plantColour(p);
  const tier = Math.max(cw?.tier ?? 0, p.trait ? 2 : 0) as 0 | 1 | 2;
  // the odds belong to the colour: a plant made Rare by its look doesn't quote the colour's odds
  return { tier, ...RARITY[tier], odds: (cw?.tier ?? 0) === tier ? RARITY[tier].odds : "", byLook: (cw?.tier ?? 0) < tier, colour: cw };
}

export function plantSvg(p: PlantLook, stage: number, fid = "g2-wob"): string {
  const f = floraOf(p.species) ?? fallback;
  const cw = plantColour(p) ?? colourFor(f, p.id);
  return floraSvg({ recipe: f.recipe, cw, stage, seed: variantOf(p.id), trait: p.trait ?? null, golden: !!p.golden, budGreen: !p.id && !p.cw }, fid);
}

/** An empty bed of soil, centred on (0, 0). */
export function soilSvg(rx = 30, ry = 8): string {
  return `<ellipse cx="0" cy="0" rx="${rx}" ry="${ry}" fill="#4A3828"></ellipse><path d="M${-rx * 0.5} -1 q${rx * 0.2} -3 ${rx * 0.4} 0 M${rx * 0.1} 2 q${rx * 0.2} -3 ${rx * 0.4} 0" stroke="#6B5038" stroke-width="1.6" fill="none" stroke-linecap="round"></path>`;
}

// A plant as a picture (a standalone SVG in a data URL), for gardens with many plants: the browser
// draws each picture once and reuses it, where an inline SVG is redrawn with the page. Pictures are
// still (no twinkling glints). Cached by look, so a garden of 400 plants makes a couple of hundred at most.
const pictures = new Map<string, string>();
// The picture has a margin of PIC_PAD (a share of the box) on every side, so a golden plant's
// glow and sparkles aren't cut off at the edge of the box as they would be in a picture.
export const PIC_PAD = 0.3;
export function plantPicture(p: PlantLook, stage = 4, soil = false): { src: string; h: number } {
  const h = Math.max(56, plantHeight(p.species) + 22);
  const m = h * PIC_PAD;
  const key = `${p.species}|${plantColour(p)?.key ?? ""}|${variantOf(p.id)}|${p.trait ?? ""}|${p.golden ? 1 : 0}|${stage}|${soil ? 1 : 0}`;
  let src = pictures.get(key);
  if (!src) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-h * 0.5 - m} ${-h + 10 - m} ${h + 2 * m} ${h + 2 * m}">`
      + `<defs>${paintFilter("w")}</defs>`
      + (soil ? soilSvg(h * 0.3, h * 0.07) : "") + plantSvg(p, stage, "w") + `</svg>`;
    src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    pictures.set(key, src);
  }
  return { src, h };
}
