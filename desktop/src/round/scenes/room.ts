// What the two indoor scenes share: your own plants in pots, the light on things after dark, and a few
// shapes. Drawn like the world outside (ui/scenery.ts): thin outlines in a deeper shade of the thing itself,
// light from the upper left, nothing that moves. Returns SVG markup.
import { plantPicture, PIC_PAD, type PlantLook } from "../../art/plants";
import { leaves } from "../../ui/scenery";
import { mix, type Light } from "../../ui/daylight";

const n1 = (v: number) => (Math.round(v * 10) / 10).toString();
export const deep = (c: string, t: number) => mix(c, "#17120e", t);
export const lit = (c: string, t: number) => mix(c, "#fff1cf", t);
/** The outline of a thing in the room. */
export const edge = (c: string) => deep(c, 0.46);
/** How dark the room is, 0 to 0.72: it follows the sky outside. */
export const darkness = (L: Light) => Math.min(0.72, L.stars * 0.75 + (L.phase === "dusk" ? 0.22 : L.phase === "golden" ? 0.06 : 0));
/** Indoor things keep more of their colour at night than the land does, because a lamp is on. */
export const indoors = (dark: number, night: string) => (c: string, k = 0.55) => mix(c, night, dark * k);

/** Your newest plants, for the pots. Each pot keeps its plant until every pot is full; then a new plant takes the oldest one's. */
export function pottedPlants<P extends { finished: number }>(garden: readonly P[], pots: number): (P | null)[] {
  const order = [...garden].sort((a, b) => a.finished - b.finished), out: (P | null)[] = Array(pots).fill(null);
  for (let i = Math.max(0, order.length - pots); i < order.length; i++) out[i % pots] = order[i];
  return out;
}

export interface Pot { x: number; y: number; /** How wide the rim is. */ w: number; /** How tall the plant is drawn. */ h: number; colour: string }
// the plants in them are drawn in ink, and so is Shrubert's pot, so these are too
const POT_INK = "#2A2418";
const potShade = (x: number, y: number, w: number) => `<path d="M${n1(x - w * 0.42)} ${n1(y + 1)}Q${n1(x)} ${n1(y - 4)} ${n1(x + w * 0.8)} ${n1(y + 1)}Q${n1(x + w * 0.5)} ${n1(y + 6)} ${n1(x - w * 0.1)} ${n1(y + 5)}T${n1(x - w * 0.42)} ${n1(y + 1)}Z" fill="#0e0a08" opacity="0.24"></path>`;

/** An empty clay pot with its foot at (x, y), in two halves, so whatever grows in it can stand between them. */
export function clayPot(x: number, y: number, w: number, colour: string, tone: (c: string, k?: number) => string): { back: string; front: string; /** Where the soil is. */ top: number } {
  const tall = w * 0.74, rim = w * 0.24, c = tone(colour), line = POT_INK, pen = n1(Math.max(1.5, w * 0.036)), t = y - tall, r = w / 2, b = w * 0.34;
  const body = `M${n1(x - r * 0.88)} ${n1(t + rim * 0.7)}L${n1(x - b)} ${n1(y - 2)}Q${n1(x)} ${n1(y + 3)} ${n1(x + b)} ${n1(y - 2)}L${n1(x + r * 0.88)} ${n1(t + rim * 0.7)}Z`;
  const lip = `M${n1(x - r)} ${n1(t)}Q${n1(x)} ${n1(t + w * 0.13)} ${n1(x + r)} ${n1(t)}L${n1(x + r * 0.95)} ${n1(t + rim)}Q${n1(x)} ${n1(t + rim + w * 0.13)} ${n1(x - r * 0.95)} ${n1(t + rim)}Z`;
  const ink = (d: string) => `<path d="${d}" fill="none" stroke="${line}" stroke-width="${pen}" stroke-linejoin="round"></path>`;
  return { top: t,
    back: potShade(x, y, w) + `<path d="M${n1(x - r)} ${n1(t)}Q${n1(x)} ${n1(t - w * 0.1)} ${n1(x + r)} ${n1(t)}Q${n1(x)} ${n1(t + w * 0.13)} ${n1(x - r)} ${n1(t)}Z" fill="${tone("#5b4230")}" stroke="${line}" stroke-width="${pen}" stroke-linejoin="round"></path>`,
    front: `<path d="${body}" fill="${c}"></path>`
      // shade down the right, and the band of shadow the rim throws on the pot
      + `<path d="M${n1(x + r * 0.34)} ${n1(t + rim)}L${n1(x + r * 0.84)} ${n1(t + rim * 0.9)}L${n1(x + b - 1)} ${n1(y - 2.5)}L${n1(x + b * 0.4)} ${n1(y - 0.5)}Z" fill="${deep(c, 0.2)}"></path>`
      + `<path d="M${n1(x - r * 0.86)} ${n1(t + rim * 0.9)}Q${n1(x)} ${n1(t + rim + w * 0.15)} ${n1(x + r * 0.86)} ${n1(t + rim * 0.9)}L${n1(x + r * 0.78)} ${n1(t + rim * 1.34)}Q${n1(x)} ${n1(t + rim * 1.34 + w * 0.13)} ${n1(x - r * 0.78)} ${n1(t + rim * 1.34)}Z" fill="${deep(c, 0.3)}" opacity="0.6"></path>`
      + `<path d="M${n1(x - r * 0.6)} ${n1(t + rim * 1.85)}L${n1(x - b * 0.8)} ${n1(y - w * 0.1)}" stroke="${lit(c, 0.4)}" stroke-width="${n1(w * 0.055)}" stroke-linecap="round" opacity="0.8"></path>` + ink(body)
      + `<path d="${lip}" fill="${lit(c, 0.12)}"></path><path d="M${n1(x + r * 0.4)} ${n1(t + w * 0.06)}Q${n1(x + r * 0.8)} ${n1(t + w * 0.03)} ${n1(x + r * 0.96)} ${n1(t + 1.5)}L${n1(x + r * 0.92)} ${n1(t + rim - 0.5)}Q${n1(x + r * 0.7)} ${n1(t + rim + w * 0.06)} ${n1(x + r * 0.38)} ${n1(t + rim + w * 0.08)}Z" fill="${deep(c, 0.16)}"></path>`
      + `<path d="M${n1(x - r * 0.84)} ${n1(t + w * 0.085)}Q${n1(x - r * 0.5)} ${n1(t + w * 0.125)} ${n1(x - r * 0.1)} ${n1(t + w * 0.13)}" stroke="${lit(c, 0.45)}" stroke-width="${n1(w * 0.04)}" stroke-linecap="round" fill="none" opacity="0.75"></path>` + ink(lip) };
}

/** A clay pot with a plant of yours in it, or a seedling while you have none to show. Its foot is at (x, y). */
export function potted(p: Pot, plant: PlantLook | null, tone: (c: string, k?: number) => string, dim: string, /** How far grown it is, 1 to 4. */ stage = 4): string {
  const { x, y, w } = p, pot = clayPot(x, y, w, p.colour, tone), t = pot.top;
  let green: string;
  if (plant) {
    const box = p.h * (1 + 2 * PIC_PAD);
    green = `<image href="${plantPicture(plant, stage).src}" x="${n1(x - box / 2)}" y="${n1(t + 3 - p.h * (0.9 + PIC_PAD))}" width="${n1(box)}" height="${n1(box)}" style="filter: ${dim}"></image>`;
  } else {
    const g = tone("#7fae58"), s = w * 0.03;
    green = `<path d="M${n1(x)} ${n1(t + 2)}Q${n1(x - 1)} ${n1(t - w * 0.3)} ${n1(x + 1)} ${n1(t - w * 0.42)}" stroke="${edge(g)}" stroke-width="${n1(s * 2.6)}" fill="none" stroke-linecap="round"></path>`
      + `<path d="M${n1(x + 1)} ${n1(t - w * 0.4)}C${n1(x + w * 0.1)} ${n1(t - w * 0.72)} ${n1(x + w * 0.34)} ${n1(t - w * 0.7)} ${n1(x + w * 0.42)} ${n1(t - w * 0.62)}C${n1(x + w * 0.36)} ${n1(t - w * 0.44)} ${n1(x + w * 0.16)} ${n1(t - w * 0.34)} ${n1(x + 1)} ${n1(t - w * 0.4)}ZM${n1(x)} ${n1(t - w * 0.32)}C${n1(x - w * 0.08)} ${n1(t - w * 0.6)} ${n1(x - w * 0.28)} ${n1(t - w * 0.6)} ${n1(x - w * 0.36)} ${n1(t - w * 0.52)}C${n1(x - w * 0.3)} ${n1(t - w * 0.36)} ${n1(x - w * 0.14)} ${n1(t - w * 0.28)} ${n1(x)} ${n1(t - w * 0.32)}Z" fill="${g}" stroke="${edge(g)}" stroke-width="1.200" stroke-linejoin="round"></path>`;
  }
  return pot.back + green + pot.front;
}

/** How a plant looks under the hour's light, as in the Garden tab. */
export const plantLight = (L: Light) => (L.phase === "night" ? "brightness(0.86) saturate(0.92)" : L.phase === "dusk" ? "brightness(0.93) sepia(0.06)" : L.phase === "golden" ? "sepia(0.1) saturate(1.05)" : "none");

/** Books standing in a row from x, their feet at y. */
export function booksUp(x: number, y: number, list: [w: number, h: number, colour: string, lean?: number][], tone: (c: string, k?: number) => string): string {
  let at = x, out = "";
  for (const [w, h, colour, lean = 0] of list) {
    const c = tone(colour), l = edge(c);
    out += `<g transform="rotate(${lean} ${n1(at)} ${y})"><path d="M${n1(at)} ${y}V${n1(y - h + 2)}Q${n1(at)} ${n1(y - h)} ${n1(at + 2)} ${n1(y - h)}H${n1(at + w - 2)}Q${n1(at + w)} ${n1(y - h)} ${n1(at + w)} ${n1(y - h + 2)}V${y}Z" fill="${c}" stroke="${l}" stroke-width="1.100"></path><path d="M${n1(at + w * 0.68)} ${y - 0.6}V${n1(y - h + 1)}H${n1(at + w - 1)}V${y - 0.6}Z" fill="${deep(c, 0.18)}"></path><path d="M${n1(at + 1.5)} ${n1(y - h * 0.8)}H${n1(at + w - 1.5)}M${n1(at + 1.5)} ${n1(y - h * 0.72)}H${n1(at + w - 1.5)}" stroke="${lit(c, 0.55)}" stroke-width="1.200" opacity="0.8"></path></g>`;
    at += w + 0.6;
  }
  return out;
}

/** A trailing plant spilling out of whatever it hangs in: stems down from (x, y), with leaves. */
export function trailing(x: number, y: number, w: number, tone: (c: string, k?: number) => string, seed: number): string {
  const g = tone("#6f9a52"), hi = tone("#9cc070"), l = edge(g);
  let stems = "", lf = "";
  [-0.9, -0.5, -0.1, 0.34, 0.8].forEach((k, i) => {
    const len = 26 + ((seed * 7 + i * 13) % 5) * 8, x0 = x + k * w * 0.9, bend = k * 9;
    stems += `M${n1(x0)} ${n1(y - 4)}q${n1(bend)} ${n1(len * 0.5)} ${n1(bend * 0.6)} ${n1(len)}`;
    for (let j = 1; j <= 4; j++) { const t = j / 4, side = (j + i) % 2 ? 1 : -1, px = x0 + bend * (1.4 * t - 0.8 * t * t), py = y - 4 + len * t; lf += `<path d="M${n1(px)} ${n1(py)}c${n1(side * 2)} -5 ${n1(side * 8)} -5 ${n1(side * 9)} 0c${n1(side * -2)} 4 ${n1(side * -7)} 4 ${n1(side * -9)} 0Z"></path>`; }
  });
  return `<path d="${stems}" fill="none" stroke="${l}" stroke-width="1.800" stroke-linecap="round"></path><g fill="${hi}" stroke="${l}" stroke-width="0.900">${lf}</g><g transform="translate(${n1(x)} ${n1(y - 7)})">${leaves(w * 0.98, 12, seed, g, hi, 0.7)}</g>`;
}
