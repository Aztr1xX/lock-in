// The ground the garden stands on: hedges, stone steps, walls, the front lawn and the low plants that
// fill the gaps. Same rules as the world's scenery (ui/scenery.ts): soft outlines in a thing's own deeper
// colour, light from the top left. Everything is painted in daylight colours; Terraces.svelte lays the
// light of the hour over it. Pieces are plain strings, made once for a given size.
import { rng } from "../art/flora";
import { lightAt, mix } from "../ui/daylight";
import { edgeOf, fence, grass, leaves, pathArt, pathThrough, scallop, ticks, tree, type WorldStyle } from "../ui/scenery";
import type { HedgeLook } from "../ui/yard";

/** Mid-morning, whatever the clock says. */
export const DAY = lightAt(0, 10);
export const LAWN = mix(DAY.near, DAY.mid, 0.35);
const STONE = "#b3a68d", STONE_D = "#85785f", STONE_HI = "#d3c6a8", MORTAR = "#655a48", GRAVEL = "#b9ab8e";
const f1 = (v: number) => v.toFixed(1);

// ---------- the hedge ----------
export const HEDGE_TILE = 240;
/** Where the sun is on the leaves: a green hedge turns yellower, any other colour brings its own. */
const sunOn = (l: HedgeLook) => l.sun ?? mix(l.green, "#a8cc72", 0.55);
/** A length of clipped hedge that repeats without a seam, as a picture for a background: `down` runs away
 *  from you up the hill, otherwise it runs across. `thick` is how wide the band is. */
export function hedgeTile(down: boolean, thick: number, leaf: HedgeLook, seed: number): string {
  const { green } = leaf, r = rng(seed), n = 12, step = HEDGE_TILE / n, hi = sunOn(leaf);
  const one = Array.from({ length: n }, (_, i) => ({ side: (i % 2 ? 1 : -1) * thick * 0.13 + (r() - 0.5) * 3, a: thick * (0.27 + r() * 0.05), b: step * (1.05 + r() * 0.25), s: seed * 100 + i }));
  let edge = "", body = "", sun = "", light = "", dark = "";
  for (let j = -3; j < n + 3; j++) {
    const c = one[((j % n) + n) % n], along = (j + 0.5) * step, across = thick / 2 + c.side;
    const [x, y, rx, ry] = down ? [across, along, c.a, c.b] : [along, across, c.b, c.a];
    edge += scallop(rx, ry, 11, c.s, x, y);
    body += scallop(rx * 0.86, ry * 0.86, 10, c.s + 5, x - 2.2, y - 2.6);
    sun += scallop(rx * 0.4, ry * 0.34, 7, c.s + 9, x - rx * 0.32, y - ry * 0.36);
    const [l, d] = ticks(rx * 0.95, ry * 0.95, 9, c.s, 2.5), move = (p: string) => p.replace(/M(-?[\d.]+) (-?[\d.]+)/g, (_, u, v) => `M${f1(+u + x)} ${f1(+v + y)}`);
    light += move(l); dark += move(d);
  }
  const line = edgeOf(green), [w, h] = down ? [thick, HEDGE_TILE] : [HEDGE_TILE, thick];
  return picture(w, h, `<path d="${edge}" fill="${line}" stroke="${line}" stroke-width="2.600" stroke-linejoin="round"></path><path d="${edge}" fill="${mix(green, "#141c1c", 0.2)}"></path><path d="${body}" fill="${green}"></path><path d="${sun}" fill="${mix(green, hi, 0.75)}"></path>`
    + `<g fill="none" stroke-linecap="round" stroke-width="1.400"><path d="${light}" stroke="${mix(hi, "#fff3cc", 0.2)}" opacity="0.75"></path><path d="${dark}" stroke="${line}" opacity="0.5"></path></g>`);
}
const picture = (w: number, h: number, body: string) => `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`)}")`;
/** A rounded clump that finishes a hedge off, where it turns a corner or stops. */
export const hedgeEnd = (x: number, y: number, rx: number, ry: number, leaf: HedgeLook, seed: number) => `<g transform="translate(${f1(x)} ${f1(y)})">${leaves(rx, ry, seed, leaf.green, sunOn(leaf), 1.3)}</g>`;

// ---------- the steps ----------
/** One terrace's share of the stone steps: each has a worn top in the sun and a front in the shade. */
export function steps(k: number, x: number, y0: number, w: number, h: number): string {
  const n = Math.max(2, Math.round(h / 26)), t = h / n, r = rng(k * 7 + 3), line = mix(STONE_D, "#2a2418", 0.35);
  let out = `<rect x="${x}" y="${f1(y0)}" width="${w}" height="${f1(h)}" fill="${GRAVEL}"></rect>`;
  for (let j = 0; j < n; j++) {
    const top = y0 + j * t, face = top + t * 0.6, foot = top + t, a = x + 6 + r() * 2, b = x + w - 6 - r() * 2, joint = a + (b - a) * (0.3 + r() * 0.4);
    const c = mix(STONE_HI, STONE, r() * 0.45);
    out += `<path d="M${f1(a + 2)} ${f1(face - 2)}H${f1(b - 2)}V${f1(foot)}H${f1(a + 2)}Z" fill="${STONE_D}"></path><path d="M${f1(joint)} ${f1(face)}V${f1(foot)}M${f1(a + 3)} ${f1(foot - 1)}H${f1(b - 3)}" stroke="${line}" stroke-width="1.300" opacity="0.6"></path>`
      + `<path d="M${f1(a + 4)} ${f1(top + 1)}Q${f1((a + b) / 2)} ${f1(top - 0.6 + r() * 1.6)} ${f1(b - 4)} ${f1(top + 1)}Q${f1(b + 1)} ${f1(top + 1)} ${f1(b + 1)} ${f1(top + t * 0.35)}Q${f1(b + 2)} ${f1(face + 1)} ${f1(b - 4)} ${f1(face + 0.6)}Q${f1(joint)} ${f1(face + 2.2 - r() * 1.6)} ${f1(a + 4)} ${f1(face + 0.8)}Q${f1(a - 2)} ${f1(face + 1)} ${f1(a - 1)} ${f1(top + t * 0.35)}Q${f1(a - 1)} ${f1(top + 1)} ${f1(a + 4)} ${f1(top + 1)}Z" fill="${c}" stroke="${line}" stroke-width="1.200"></path>`
      + `<path d="M${f1(a + 5)} ${f1(top + 3)}H${f1(b - 12 - r() * 14)}" stroke="#f1e8d2" stroke-width="1.600" stroke-linecap="round" opacity="0.7"></path>`
      + `<path d="M${f1(a + 8 + r() * 26)} ${f1(top + t * 0.36)}q${f1(3 + r() * 4)} ${f1(1.5 - r() * 3)} ${f1(9 + r() * 6)} 0.500" stroke="${STONE_D}" stroke-width="1.100" fill="none" stroke-linecap="round" opacity="0.7"></path>`;
    // moss in a corner here and there
    if (r() < 0.45) out += `<path d="${scallop(5 + r() * 3, 2.8, 7, k * 31 + j, r() < 0.5 ? a + 4 : b - 5, face + 1)}" fill="${mix(LAWN, DAY.tree, 0.4)}" stroke="${edgeOf(DAY.tree)}" stroke-width="0.700"></path>`;
  }
  // low blocks hold the steps in on both sides
  for (const [side, bx] of [[0, x - 1], [1, x + w - 8]] as const) for (let y = y0, i = 0; y < y0 + h - 1; i++) {
    const bh = Math.min(y0 + h - y, 17 + ((k * 5 + i * 3 + side) % 3) * 4), last = y + bh > y0 + h - 8 ? y0 + h - y : bh;
    out += `<rect x="${bx}" y="${f1(y + 0.5)}" width="9" height="${f1(last - 1)}" rx="3" fill="${mix(STONE, STONE_D, ((k + i * 2 + side) % 3) * 0.3)}" stroke="${line}" stroke-width="1"></rect>`;
    y += last;
  }
  return out;
}

// ---------- the walls ----------
/** A terrace's dry stone wall: two courses with their joints apart, a flat coping on top, moss where it's damp. */
export function wall(k: number, x0: number, x1: number, h: number): string {
  const r = rng(k * 13 + 5), ch = h / 2, line = mix(STONE_D, "#2a2418", 0.3), cap = Math.max(4, h * 0.24);
  let s = `<rect x="${x0}" y="0" width="${f1(x1 - x0)}" height="${f1(h)}" fill="${MORTAR}"></rect>`, sun = "";
  for (let row = 0; row < 2; row++) for (let x = x0; x < x1 - 2; ) {
    let w = 24 + r() * 32 - (x === x0 && row ? 14 : 0);
    if (x + w > x1 - 14) w = x1 - x;
    const y = row * ch + (row ? 0 : cap * 0.5), sh = ch - (row ? 0 : cap * 0.5);
    s += `<rect x="${f1(x + 0.8)}" y="${f1(y + 0.8)}" width="${f1(w - 1.6)}" height="${f1(sh - 1.6)}" rx="${f1(Math.min(5, sh / 2.6))}" fill="${mix(r() < 0.5 ? STONE_HI : STONE, STONE_D, r() * 0.42)}" stroke="${line}" stroke-width="0.900"></rect>`;
    if (h > 18) sun += `M${f1(x + 5)} ${f1(y + 3.4)}h${f1(w * 0.45)}`;
    x += w;
  }
  s += `<path d="${sun}" stroke="#f1e8d2" stroke-width="1.300" stroke-linecap="round" opacity="0.45"></path><rect x="${x0 - 2}" y="${f1(-cap * 0.4)}" width="${f1(x1 - x0 + 4)}" height="${f1(cap)}" rx="${f1(cap * 0.4)}" fill="${STONE_HI}" stroke="${line}" stroke-width="1"></rect>`;
  let cuts = "";
  for (let x = x0 + 40 + r() * 40; x < x1 - 20; x += 54 + r() * 50) cuts += `M${f1(x)} ${f1(-cap * 0.35)}v${f1(cap * 0.9)}`;
  return s + `<path d="${cuts}" stroke="${line}" stroke-width="1" opacity="0.6"></path>`;
}

// ---------- low plants between the ones you grew ----------
const PETALS = ["#f8efda", "#f2b8c6", "#f6dd8a", "#c9b6e0"];
const blade = (x: number, h: number, lean: number, w = 2.6) => `M${f1(x - w)} 1Q${f1(x - w * 0.4 + lean * 0.15)} ${f1(-h * 0.6)} ${f1(x + lean)} ${f1(-h)}Q${f1(x + w * 0.9 + lean * 0.3)} ${f1(-h * 0.5)} ${f1(x + w)} 1Z`;
const heads = (spots: number[][], f: number, size: number) => (f < 0 ? "" : `<path d="${spots.map(([x, y], i) => scallop(size, size * 0.92, 5, i + f * 7 + 3, x, y)).join("")}" fill="${PETALS[f]}" stroke="${mix(PETALS[f], "#2a2418", 0.5)}" stroke-width="0.800"></path>`);
/** 0: a round cushion, 1: a rosette of broad leaves, 2: a tuft of grass. `f` picks its flowers (-1 for none). */
function filler(kind: number, f: number): string {
  const g = mix(DAY.tree, LAWN, 0.35), hi = mix(DAY.treeHi, LAWN, 0.25), line = edgeOf(DAY.tree);
  if (kind === 0) return `<g transform="translate(0 -7)">${leaves(14, 9.5, 21 + f, g, hi, 0.5)}</g>` + heads([[-8, -10], [3, -13], [9, -6], [-2, -5]], f, 2.7);
  if (kind === 1) return [-78, 78, -54, 54, -28, 28, 0].map((a, i) => `<g transform="rotate(${a})"><path d="M0 1C-6 -4 -5 -13 0 -18C5 -13 6 -4 0 1Z" fill="${i % 2 ? g : hi}" stroke="${line}" stroke-width="1"></path><path d="M0 -2V-13" stroke="${line}" stroke-width="0.800" opacity="0.55"></path></g>`).join("") + (f < 0 ? "" : `<path d="M-3 -10V-23M4 -10V-20" stroke="${line}" stroke-width="1.400" stroke-linecap="round"></path>`) + heads([[-3, -24], [4, -21]], f, 3);
  return `<path d="${blade(-8, 13, -6)}${blade(-3.5, 20, -3)}${blade(1.5, 23, 2)}${blade(6, 17, 5)}${blade(10, 11, 7)}" fill="${g}" stroke="${line}" stroke-width="1" stroke-linejoin="round"></path><path d="M-3.500 -4Q-4 -12 -6 -17M2 -4Q2.500 -13 3.400 -19" stroke="${hi}" stroke-width="1.200" fill="none" stroke-linecap="round"></path>` + heads([[-6, -19], [4, -23], [11, -17]], f, 2.8);
}
const made = new Map<string, string>();
export const fill = (kind: number, f: number) => { const key = `${kind}:${f}`; let s = made.get(key); if (!s) made.set(key, (s = filler(kind, f))); return s; };

/** A plant hanging over the top of a wall, about 36 wide. */
export function trail(seed: number, f: number): string {
  const r = rng(seed * 11 + 7), g = mix(DAY.tree, LAWN, 0.3), hi = mix(DAY.treeHi, LAWN, 0.2), line = edgeOf(DAY.tree);
  let stems = "", dark = "", light = "";
  const ends: number[][] = [];
  for (const [x, len] of [[-13, 12 + r() * 6], [-6, 20 + r() * 6], [2, 15 + r() * 7], [10, 9 + r() * 7]]) {
    stems += `M${x} 0Q${f1(x - 2)} ${f1(len * 0.5)} ${x} ${f1(len)}`;
    for (let y = 3; y <= len; y += 4.6) for (const s of [-1, 1]) { const d = `M${x} ${f1(y - 1)}q${f1(s * 2)} -3.200 ${f1(s * 6)} -1.400q${f1(-s * 1)} 4.200 ${f1(-s * 6)} 1.400Z`; if (r() < 0.5) dark += d; else light += d; }
    ends.push([x, len]);
  }
  return `<path d="${stems}" stroke="${line}" stroke-width="1.200" fill="none"></path><g stroke="${line}" stroke-width="0.800"><path d="${dark}" fill="${g}"></path><path d="${light}" fill="${hi}"></path></g><g transform="translate(-1 -2)">${leaves(18, 6.5, seed, g, hi, 0.5)}</g>` + heads([[-10, -4], [2, -5], ...ends.slice(1, 3)], f, 2.6);
}

// ---------- the front lawn and the top of the hill ----------
/** The two sides of the gate, from the middle of the steps. */
export const GATE = [62, 152] as const;
/** The front: grass, wild flowers, the path in through the fence and up to the steps. */
export function frontLawn(w: number, h: number, stairX: number, leaf: HedgeLook, style: WorldStyle): string {
  const lane = pathThrough([[stairX, -14, 13.5], [stairX, 16, 14], [stairX + 4, 52, 14.5], [stairX + 26, 94, 15], [stairX + 66, 130, 16.5], [stairX + 110, h + 14, 19]]);
  const on = (x: number, y: number) => lane.has(x, y, 3), r = rng(17);
  let flowers = "";
  for (let i = 0; i < 26; i++) { const x = 70 + r() * (w - 130), y = 26 + r() * (h - 62); if (!on(x, y) && !on(x, y - 10)) flowers += `<g transform="translate(${f1(x)} ${f1(y)}) scale(${f1(0.42 + (y / h) * 0.22)})">${fill(2, i % 4)}</g>`; }
  return `<path d="M20 34C${f1(w * 0.3)} 18 ${f1(w * 0.6)} 40 ${w - 20} 24C${f1(w * 0.7)} 52 ${f1(w * 0.3)} 56 20 34ZM${f1(w * 0.36)} 96C${f1(w * 0.55)} 78 ${f1(w * 0.8)} 92 ${w - 20} 82C${f1(w * 0.8)} 112 ${f1(w * 0.55)} 116 ${f1(w * 0.36)} 96Z" fill="${mix(LAWN, DAY.treeHi, 0.4)}" opacity="0.45"></path>`
    + pathArt([lane], 9, DAY, style) + grass(20, w - 20, () => -8, h - 4, Math.round(w / 9), 29, LAWN, on)
    // grass grows up against the foot of the last wall, so the lawn has no hard edge
    + grass(stairX + 34, w - 30, () => -10, 9, Math.round(w / 9), 31, mix(LAWN, DAY.tree, 0.35), on) + flowers
    + fence(26, w - 26, () => h - 5, DAY, style, [[stairX + GATE[0], stairX + GATE[1]]], 25)
    + hedgeEnd(17, h - 20, 27, 24, leaf, 5) + hedgeEnd(w - 17, h - 20, 27, 24, leaf, 8);
}
/** The top: trees behind the back hedge, and grass up to the first bed. `y` is the hedge's middle. */
export const hilltopTrees = (w: number, y: number) => ([[0.09, 0.8, 3, 0], [0.2, 0.6, 8, 0], [0.47, 0.66, 14, 0], [0.74, 0.72, 21, 1], [0.86, 0.82, 11, 0]] as const).map(([x, k, seed, fruit]) => tree({ x: w * x, y: y + 2, k, seed }, DAY, fruit ? { c: "#e58a80", n: 9 } : undefined)).join("");
export const hilltopGrass = (w: number, h: number, from: number) => grass(50, w - 50, () => from, h - 4, Math.round((w * (h - from)) / 5200), 37, LAWN);
/** Grass on the strip beside a terrace, and over the edge of the bank behind its bed. */
export const sideGrass = (k: number, x0: number, x1: number, y0: number, h: number) => grass(x0, x1, () => y0 - 6, y0 + h, Math.max(2, Math.round(h / 30)), k * 3 + 1, LAWN);
