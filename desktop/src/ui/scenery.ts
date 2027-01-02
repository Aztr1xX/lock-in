// The scenery of the garden world, as separate pieces any screen can place: trees, bushes, hedges,
// a fence, a cottage, a path, grass, wild flowers and clouds. Each returns SVG markup with its foot
// at (x, y), the way art/plants.ts does.
//
// Drawing rules, so a tree looks right standing next to a plant or Shrubert:
//  - leaves are one scalloped shape (like Shrubert's), never a circle or an oval
//  - light comes from the upper left, shade sits on the lower right
//  - outlines are thin and a deeper shade of the thing itself; ink is only for what you look AT
//  - every shape comes from a seed, so nothing moves or changes between two paintings
// Colours come from the light of the hour (daylight.ts). The fence, cottage and path take their own
// colours from a WorldStyle.
import { rng } from "../art/flora";
import { mix, type Light } from "./daylight";

/** The parts of the world whose colour is a matter of taste, in daylight colours. */
export interface WorldStyle { fence: string; wall: string; roof: string; door: string; path: string | null; stones?: "brick" | "flag"; petals?: string }
/** `path: null` is bare earth, which follows the light by itself. `stones` lays the path in bricks or flagstones,
 *  `petals` is the colour of the blossom that has fallen on it. */
export const DEFAULT_STYLE: WorldStyle = { fence: "#e6dabd", wall: "#e8dabb", roof: "#b9603f", door: "#5d7f63", path: null };

const f1 = (n: number) => (Math.round(n * 10) / 10).toString();
const deep = (c: string, t: number) => mix(c, "#141c1c", t);
const lit = (c: string, t: number) => mix(c, "#fff3cc", t);
/** The thin outline of a piece of scenery: its own colour, deeper. */
export const edgeOf = (c: string) => deep(c, 0.42);
/** After dark a daylight colour sinks towards the land around it. */
export const inLight = (c: string, L: Light) => mix(mix(c, L.sky1, 0.04 + (1 - Math.min(1, L.stars * 1.2)) * 0.03), L.near, Math.min(0.62, L.stars * 0.66 + (L.phase === "dusk" ? 0.12 : 0)));
const shadow = (cx: number, rx: number, ry: number) => `<path d="M${f1(cx - rx)} 0 Q${f1(cx - rx * 0.5)} ${f1(-ry)} ${f1(cx)} ${f1(-ry * 0.8)} T${f1(cx + rx)} ${f1(ry * 0.2)} Q${f1(cx + rx * 0.4)} ${f1(ry * 1.2)} ${f1(cx - rx * 0.2)} ${f1(ry)} T${f1(cx - rx)} 0 Z" fill="#0c1410" opacity="0.2"></path>`;

// ---------- leaves ----------
/** A closed scalloped outline around (0, 0): n uneven bumps on an oval. */
export function scallop(rx: number, ry: number, n: number, seed: number, cx = 0, cy = 0): string {
  const r = rng(seed), pts: [number, number][] = [];
  const turn = r() * 6.28;
  for (let i = 0; i < n; i++) {
    const a = turn + ((i + (r() - 0.5) * 0.45) / n) * Math.PI * 2, k = 0.87 + r() * 0.15;
    pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  let d = `M${f1(pts[0][0])} ${f1(pts[0][1])}`;
  for (let i = 1; i <= n; i++) {
    const [x0, y0] = pts[i - 1], [x, y] = pts[i % n], w = Math.hypot(x - x0, y - y0) * 0.56;
    d += `A${f1(w)} ${f1(w)} 0 0 1 ${f1(x)} ${f1(y)}`;
  }
  return d + "Z";
}

/** Leaf marks: small curved ticks inside a crown, light ones up on the left, dark ones low on the right. */
export function ticks(rx: number, ry: number, n: number, seed: number, size: number): [string, string] {
  const r = rng(seed + 91);
  let light = "", dark = "";
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283, q = Math.sqrt(r()) * 0.8, x = Math.cos(a) * rx * q, y = Math.sin(a) * ry * q, w = size * (0.8 + r() * 0.5);
    const d = `M${f1(x - w)} ${f1(y - w * 0.2)}q${f1(w * 0.35)} ${f1(w * 0.95)} ${f1(w)} ${f1(w * 0.3)}q${f1(w * 0.55)} ${f1(w * 0.5)} ${f1(w)} ${f1(-w * 0.35)}`;
    if (x / rx + y / ry < -0.05) light += d; else dark += d;
  }
  return [light, dark];
}

/** A mass of leaves around (0, 0): outline, shade, body, sunlit clumps and leaf marks. */
export function leaves(rx: number, ry: number, seed: number, body: string, hi: string, detail = 1): string {
  const m = Math.min(rx, ry), n = Math.max(7, Math.round((rx + ry) / Math.max(4.4, m * 0.26)));
  const line = edgeOf(body), w = Math.max(0.9, Math.min(1.7, m * 0.055));
  const [light, dark] = ticks(rx, ry, Math.round(detail * Math.min(20, 5 + (rx + ry) / 5)), seed, Math.max(1.7, m * 0.115));
  return `<path d="${scallop(rx, ry, n, seed)}" fill="${deep(body, 0.24)}" stroke="${line}" stroke-width="${f1(w)}" stroke-linejoin="round"></path>`
    + `<path d="${scallop(rx * 0.86, ry * 0.85, n - 1, seed + 5, -rx * 0.08, -ry * 0.1)}" fill="${body}"></path>`
    + `<path d="${scallop(rx * 0.44, ry * 0.36, 7, seed + 9, -rx * 0.3, -ry * 0.42)}${scallop(rx * 0.26, ry * 0.22, 6, seed + 13, rx * 0.22, -ry * 0.5)}${scallop(rx * 0.24, ry * 0.2, 6, seed + 17, -rx * 0.5, ry * 0.08)}" fill="${mix(body, hi, 0.75)}"></path>`
    + `<g fill="none" stroke-linecap="round" stroke-width="${f1(w * 0.95)}"><path d="${light}" stroke="${lit(hi, 0.24)}" opacity="0.75"></path><path d="${dark}" stroke="${line}" opacity="0.5"></path></g>`;
}

export type Fruit = { c: string; n: number };
/** Small five-petalled blossom or round fruit scattered over a crown. */
function dots(rx: number, ry: number, seed: number, f: Fruit, size: number): string {
  const r = rng(seed + 41);
  let d = "";
  for (let i = 0; i < f.n; i++) {
    const a = i * 2.4 + r() * 0.5, q = Math.sqrt((i + 0.6) / f.n) * 0.8;
    d += scallop(size, size, 5, seed + i, Math.cos(a) * rx * q, Math.sin(a) * ry * q);
  }
  return `<path d="${d}" fill="${f.c}" stroke="${deep(f.c, 0.4)}" stroke-width="0.7"></path>`;
}

/** Where a piece stands and how big. `far` fades its colours towards the sky (0 to 1). */
interface Place { x: number; y: number; k?: number; seed: number; far?: number }
const at = (p: Place, body: string) => `<g transform="translate(${f1(p.x)} ${f1(p.y)}) scale(${p.k ?? 1})">${body}</g>`;
const greens = (L: Light, far = 0) => ({ body: mix(L.tree, L.sky2, far), hi: mix(L.treeHi, L.sky2, far), bark: mix(L.trunk, L.sky2, far) });

/** The ways a garden tree grows: masses of leaves as [x, y, width, height], from the crown's middle, the front one
 *  last. Several shapes, so a row of trees never reads as one tree stamped out again and again. */
const CROWNS: [number, number, number, number][][] = [
  [[0, 0, 1, 1]], // round
  [[-15, 9, 0.56, 0.5], [17, 6, 0.54, 0.54], [0, -4, 0.8, 0.86]], // broad, with low boughs either side
  [[2, 7, 0.9, 0.66], [-2, -13, 0.62, 0.66]], // tall, in two tiers
  [[16, 10, 0.5, 0.44], [-4, -1, 0.9, 0.92]], // leaning, one bough out to the right
  [[-17, 5, 0.52, 0.5], [7, -3, 0.84, 0.94]], // leaning the other way
];
/** A garden tree, about 82 tall. With `fruit` it's an orchard tree, pruned round. */
export function tree(p: Place, L: Light, fruit?: Fruit): string {
  const c = greens(L, p.far), r = rng(p.seed * 13 + 1), lean = (r() - 0.5) * 5, wide = 27 + r() * 5, tall = 24 + r() * 4;
  const crown = CROWNS[fruit ? 0 : p.seed % CROWNS.length];
  return at(p, shadow(9, 31, 5)
    + `<path d="M-6 1 C-3 -8 -4 -20 -4 -29 L-14 -43 L-10 -45 L0 -34 L11 -45 L15 -42 L4.500 -28 C4 -18 3.500 -8 7.500 1 Q1 -2 -6 1 Z" fill="${c.bark}" stroke="${edgeOf(c.bark)}" stroke-width="1.200" stroke-linejoin="round"></path>`
    + `<path d="M2 -2 C1 -10 2 -20 1.500 -28" stroke="${deep(c.bark, 0.3)}" stroke-width="2.400" fill="none" stroke-linecap="round" opacity="0.6"></path>`
    + `<g transform="translate(${f1(lean)} -55)">${crown.map(([x, y, w, h], i) => `<g transform="translate(${x} ${y})">${leaves(wide * w, tall * h, p.seed + i * 7, c.body, c.hi, crown.length > 1 ? 0.7 : 1)}</g>`).join("")}${fruit ? dots(wide, tall, p.seed, { ...fruit, c: mix(fruit.c, L.near, Math.min(0.5, L.stars * 0.55)) }, 2.6) : ""}</g>`);
}

/** A tall thin tree, about 78 tall. */
export function poplar(p: Place, L: Light): string {
  const c = greens(L, p.far);
  return at(p, shadow(5, 12, 3)
    + `<path d="M-2.500 1 L-1.800 -14 H1.800 L3 1 Z" fill="${c.bark}" stroke="${edgeOf(c.bark)}" stroke-width="0.900"></path>`
    + `<g transform="translate(0 -42)">${leaves(9.5, 34, p.seed, c.body, c.hi, 0.8)}</g>`);
}

/** A low round bush w wide each way, with or without blossom. */
export function bush(p: Place & { w: number }, L: Light, bloom?: Fruit): string {
  const c = greens(L, p.far), h = p.w * 0.64;
  return at(p, shadow(p.w * 0.15, p.w * 1.02, p.w * 0.14)
    + `<g transform="translate(0 ${f1(-h * 0.78)})">${leaves(p.w, h, p.seed, c.body, c.hi, 0.8)}${bloom ? dots(p.w, h, p.seed, { ...bloom, c: mix(bloom.c, L.near, Math.min(0.45, L.stars * 0.5)) }, Math.max(1.8, p.w * 0.12)) : ""}</g>`);
}

/** A clipped hedge or a field's hedgerow along a line, h tall: one leafy run, lit along the top. */
export function hedge(line: [number, number][], h: number, seed: number, L: Light, far = 0): string {
  const c = greens(L, far), r = rng(seed * 7 + 3), top: [number, number][] = [], step = h * 0.62;
  for (let i = 1; i < line.length; i++) {
    const [x0, y0] = line[i - 1], [x1, y1] = line[i], n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / step));
    for (let j = i === 1 ? 0 : 1; j <= n; j++) top.push([x0 + ((x1 - x0) * j) / n, y0 + ((y1 - y0) * j) / n - h * (0.86 + r() * 0.22)]);
  }
  const bumps = (pts: [number, number][], first: string) => pts.reduce((d, [x, y], i) => {
    if (!i) return d;
    const [px, py] = pts[i - 1], w = Math.hypot(x - px, y - py) * 0.6;
    return `${d}A${f1(w)} ${f1(w)} 0 0 1 ${f1(x)} ${f1(y)}`;
  }, first);
  const side = h * 0.3, a = top[0], b = top[top.length - 1], foot = line[line.length - 1], start = line[0];
  // a hedge can run away from you as well as across, so its body is as wide as it is tall
  const steep = Math.abs(foot[1] - start[1]) > Math.abs(foot[0] - start[0]);
  if (steep) {
    let d = "", up = "";
    for (const [i, [x, y]] of top.entries()) { d += scallop(h * 0.52, h * 0.5, 7, seed + i, x, y + h * 0.5); up += scallop(h * 0.26, h * 0.2, 6, seed + i + 60, x - h * 0.12, y + h * 0.3); }
    return `<path d="${d}" fill="${c.body}" stroke="${edgeOf(c.body)}" stroke-width="${far ? 0 : 0.8}"></path><path d="${up}" fill="${mix(c.body, c.hi, 0.7)}"></path>`;
  }
  const body = bumps(top, `M${f1(a[0] - side)} ${f1(start[1])}Q${f1(a[0] - side * 1.4)} ${f1(a[1] + side)} ${f1(a[0])} ${f1(a[1])}`) + `Q${f1(b[0] + side * 1.4)} ${f1(b[1] + side)} ${f1(b[0] + side)} ${f1(foot[1])}` + [...line].reverse().map(([x, y]) => `L${f1(x)} ${f1(y)}`).join("") + "Z";
  let marks = "";
  for (const [x, y] of top) for (const v of [0.38, 0.66]) if (r() < 0.7) { const mx = x + (r() - 0.5) * step, my = y + h * v, w = h * 0.12; marks += `M${f1(mx - w)} ${f1(my)}q${f1(w)} ${f1(w)} ${f1(w * 2)} 0`; }
  return `<path d="${body}" fill="${c.body}" stroke="${edgeOf(c.body)}" stroke-width="${far ? 0 : 1.1}" stroke-linejoin="round"></path>`
    + `<path d="${bumps(top.map(([x, y]) => [x - h * 0.05, y + h * 0.16] as [number, number]), `M${f1(a[0])} ${f1(a[1] + h * 0.2)}`)}" fill="none" stroke="${mix(c.body, c.hi, 0.8)}" stroke-width="${f1(h * 0.17)}" stroke-linecap="round"></path>`
    + `<path d="${marks}" fill="none" stroke="${edgeOf(c.body)}" stroke-width="1" stroke-linecap="round" opacity="0.45"></path>`;
}

// ---------- things people built ----------
/** A picket fence from x0 to x1 following y(x), leaving out the gaps; posts stand at every gap and end. */
export function fence(x0: number, x1: number, y: (x: number) => number, L: Light, style: WorldStyle = DEFAULT_STYLE, gaps: [number, number][] = [], h = 27): string {
  const c = inLight(style.fence, L), line = edgeOf(c), back = deep(c, 0.2), r = rng(77);
  const runs: [number, number][] = [];
  let from = x0;
  for (const [a, b] of [...gaps].sort((p, q) => p[0] - q[0])) { runs.push([from, a]); from = b; }
  runs.push([from, x1]);
  let rails = "", pales = "", shades = "", posts = "", caps = "";
  for (const [a, b] of runs) {
    for (const at of [0.3, 0.68]) {
      rails += `M${f1(a)} ${f1(y(a) - h * at)}`;
      for (let x = a + 24; x < b; x += 24) rails += `L${f1(x)} ${f1(y(x) - h * at)}`;
      rails += `L${f1(b)} ${f1(y(b) - h * at)}`;
    }
    const n = Math.max(1, Math.round((b - a) / 12.5));
    for (let i = 1; i < n; i++) {
      const x = a + ((b - a) * i) / n + (r() - 0.5) * 0.8, v = y(x) + 1.5, t = h * (0.94 + r() * 0.1), w = 3.5, lean = (r() - 0.5) * 1.1;
      pales += `M${f1(x - w)} ${f1(v)}L${f1(x - w + lean)} ${f1(v - t + 4.5)}L${f1(x + lean)} ${f1(v - t - 0.5)}L${f1(x + w + lean)} ${f1(v - t + 4.5)}L${f1(x + w)} ${f1(v)}Z`;
      shades += `M${f1(x + 1.2)} ${f1(v)}L${f1(x + 1.2 + lean)} ${f1(v - t + 2)}L${f1(x + w + lean)} ${f1(v - t + 4.5)}L${f1(x + w)} ${f1(v)}Z`;
    }
    for (const x of [a, b]) {
      if (x <= x0 || x >= x1) continue;
      const v = y(x) + 2.5;
      posts += `M${f1(x - 4.6)} ${f1(v)}V${f1(v - h - 5)}H${f1(x + 4.6)}V${f1(v)}Z`;
      caps += `M${f1(x - 6.4)} ${f1(v - h - 5)}H${f1(x + 6.4)}L${f1(x + 3)} ${f1(v - h - 10)}H${f1(x - 3)}Z`;
    }
  }
  return `<g stroke-linejoin="round"><path d="${rails}" stroke="${line}" stroke-width="4.800" fill="none"></path><path d="${rails}" stroke="${back}" stroke-width="3" fill="none"></path>`
    + `<path d="${pales}" fill="${c}" stroke="${line}" stroke-width="1"></path><path d="${shades}" fill="${back}"></path>`
    + `<path d="${posts}${caps}" fill="${c}" stroke="${line}" stroke-width="1.200"></path></g>`;
}

/** A little cottage, about 108 wide and 84 tall, its door at (0, 0). The windows light up after dark. */
export function cottage(p: Place, L: Light, style: WorldStyle = DEFAULT_STYLE): string {
  const wall = inLight(style.wall, L), roof = inLight(style.roof, L), door = inLight(style.door, L), stone = inLight("#b3a58c", L);
  const line = edgeOf(wall), rline = edgeOf(roof), lamp = L.lamp > 0.15;
  const glass = lamp ? mix("#9fb9b4", "#ffd982", Math.min(1, L.lamp * 1.3)) : inLight("#9dbfc0", L);
  let tiles = "";
  for (let row = 0; row < 4; row++) for (let i = 0; i < 12; i++) {
    const v = -39 - row * 7.4, half = 49 - row * 5.6, x = -half + 3 + ((i + (row % 2) * 0.5) * (half * 2 - 6)) / 12, w = (half * 2 - 6) / 12;
    if (x + w <= half - 1) tiles += `M${f1(x)} ${f1(v)}q${f1(w / 2)} 4.500 ${f1(w)} 0`;
  }
  const r = rng(p.seed);
  let stones = "";
  for (let i = 0; i < 9; i++) stones += `M${f1(-36 + i * 8.4 + r() * 2)} ${f1(-2.5 - r() * 2)}q2 -2 4.500 0`;
  const win = (x: number) => `<rect x="${x - 7.5}" y="-27.500" width="15" height="14.500" rx="1.800" fill="${lit(wall, 0.4)}" stroke="${line}" stroke-width="1.100"></rect><rect x="${x - 5.5}" y="-25.500" width="11" height="10.500" rx="0.800" fill="${glass}"></rect><path d="M${x} -25.500v10.500M${x - 5.5} -20.500h11" stroke="${lit(wall, 0.4)}" stroke-width="1.500"></path>`
    + `<g transform="translate(${x} -10.500)">${leaves(8.4, 3.6, p.seed + x, L.tree, L.treeHi, 0.3)}${dots(7, 2.6, p.seed + x + 2, { c: inLight("#e98f94", L), n: 5 }, 1.7)}</g>`;
  return at(p, shadow(7, 58, 6)
    + (lamp ? `<ellipse cx="0" cy="-16" rx="70" ry="40" fill="url(#sc-glow)" opacity="${f1(L.lamp * 0.6)}"></ellipse>` : "")
    + `<path d="M19 -78 H30 V-50 H19 Z" fill="${stone}" stroke="${edgeOf(stone)}" stroke-width="1.200"></path><path d="M17 -81.500 H32 V-77 H17 Z" fill="${lit(stone, 0.2)}" stroke="${edgeOf(stone)}" stroke-width="1.100"></path>`
    + `<path d="M-40 1 V-38 H40 V1 Z" fill="${wall}" stroke="${line}" stroke-width="1.400"></path><path d="M20 1 L27 -36 H39.300 V1 Z" fill="${deep(wall, 0.12)}"></path>`
    + `<path d="M-40 1 V-5 H40 V1 Z" fill="${stone}"></path><path d="${stones}" fill="none" stroke="${edgeOf(stone)}" stroke-width="0.900" opacity="0.6"></path>`
    + `<path d="M-39 -33.500 H39" stroke="${deep(wall, 0.28)}" stroke-width="4" opacity="0.5"></path>`
    + `<path d="M-51 -35 Q-42 -50 -31 -67 Q0 -70 31 -67 Q42 -50 51 -35 Q0 -39 -51 -35 Z" fill="${roof}" stroke="${rline}" stroke-width="1.400" stroke-linejoin="round"></path>`
    + `<path d="M-49 -36.200 Q-41 -50 -30 -66 L-12 -67.500 Q-24 -52 -29 -37.200 Z" fill="${lit(roof, 0.28)}" opacity="0.55"></path>`
    + `<path d="${tiles}" fill="none" stroke="${rline}" stroke-width="1.100" stroke-linecap="round" opacity="0.55"></path>`
    + `<path d="M-8.500 1 V-17 Q-8.500 -26.500 0 -26.500 Q8.500 -26.500 8.500 -17 V1 Z" fill="${lit(wall, 0.4)}" stroke="${line}" stroke-width="1.100"></path><path d="M-6.200 1 V-16.500 Q-6.200 -24 0 -24 Q6.200 -24 6.200 -16.500 V1 Z" fill="${door}" stroke="${edgeOf(door)}" stroke-width="0.900"></path>`
    + `<path d="M-2 -23 V0.500 M2.200 -23 V0.500" stroke="${edgeOf(door)}" stroke-width="0.800" opacity="0.6"></path><path d="M3.400 -10.500 h1.600" stroke="#ecc873" stroke-width="2" stroke-linecap="round"></path>`
    + win(-24) + win(24)
    + `<path d="M-11 3.500 Q-11 0.500 -8 0.500 H8 Q11 0.500 11 3.500 Z" fill="${lit(stone, 0.2)}" stroke="${edgeOf(stone)}" stroke-width="0.900"></path>`);
}
/** The warm light around a lit window. Put it in <defs> wherever a cottage is drawn. */
export const GLOW = `<radialGradient id="sc-glow"><stop offset="0" stop-color="#ffd98a" stop-opacity="0.55"></stop><stop offset="1" stop-color="#ffd98a" stop-opacity="0"></stop></radialGradient>`;

// ---------- the ground ----------
export interface Path { d: string; has: (x: number, y: number, pad?: number) => boolean; line: [number, number, number][] }
/** A path through points [x, y, half its height on screen], smoothed. `has` says if a spot is on it. */
export function pathThrough(pts: [number, number, number][]): Path {
  const line: [number, number, number][] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]];
    for (let j = 0; j < 8; j++) {
      const t = j / 8, q = [0, 1, 2].map((k) => 0.5 * (2 * p[1][k] + (p[2][k] - p[0][k]) * t + (2 * p[0][k] - 5 * p[1][k] + 4 * p[2][k] - p[3][k]) * t * t + (3 * p[1][k] - p[0][k] - 3 * p[2][k] + p[3][k]) * t ** 3));
      line.push(q as [number, number, number]);
    }
  }
  line.push(pts[pts.length - 1]);
  // offset each side square to the way the path runs, squashed for the low angle we see it from
  const r = rng(pts.length * 31 + 5), a: string[] = [], b: string[] = [];
  line.forEach(([x, y, w], i) => {
    const [x0, y0] = line[Math.max(0, i - 1)], [x1, y1] = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(x1 - x0, y1 - y0) || 1;
    const nx = -(y1 - y0) / l, ny = (x1 - x0) / l, wob = 1 + (r() - 0.5) * 0.16;
    a.push(`${f1(x + nx * w * 2.1 * wob)} ${f1(y + ny * w * wob)}`);
    b.push(`${f1(x - nx * w * 2.1 * wob)} ${f1(y - ny * w * wob)}`);
  });
  const smooth = (p: string[]) => { let d = `L${p[0]}`; for (let i = 1; i < p.length - 1; i++) { const [x, y] = p[i].split(" ").map(Number), [u, v] = p[i + 1].split(" ").map(Number); d += `Q${p[i]} ${f1((x + u) / 2)} ${f1((y + v) / 2)}`; } return d + `L${p[p.length - 1]}`; };
  return {
    d: "M" + smooth(a).slice(1) + smooth([...b].reverse()) + "Z", line,
    has: (x, y, pad = 0) => line.some(([px, py, w]) => Math.hypot((x - px) / 2.1, y - py) < w + pad),
  };
}

/** A flat stone set in the ground: a rounded, uneven slab. */
function slab(x: number, y: number, w: number, r: () => number): string {
  const n = 6, p = Array.from({ length: n }, (_, i) => { const a = ((i + (r() - 0.5) * 0.5) / n) * Math.PI * 2, k = 0.85 + r() * 0.2; return [x + Math.cos(a) * w * k, y + Math.sin(a) * w * 0.46 * k]; });
  const mid = (i: number) => [(p[i % n][0] + p[(i + 1) % n][0]) / 2, (p[i % n][1] + p[(i + 1) % n][1]) / 2];
  let d = `M${f1(mid(n - 1)[0])} ${f1(mid(n - 1)[1])}`;
  for (let i = 0; i < n; i++) d += `Q${f1(p[i][0])} ${f1(p[i][1])} ${f1(mid(i)[0])} ${f1(mid(i)[1])}`;
  return d + "Z";
}

/** Bricks or flagstones along a path, row by row, smaller further away. Each is a shade of its own, and they
 *  are gathered into one shape per shade so the picture stays light. */
function laid(line: Path["line"], kind: "brick" | "flag", c: string, r: () => number): string {
  const rows = kind === "flag" ? 2 : 4, gap = kind === "flag" ? 0.1 : 0.07, wide = 1.86 / rows;
  const far = [0];
  for (let i = 1; i < line.length; i++) far.push(far[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const end = far[far.length - 1];
  let i = 1;
  // the point `q` along the path: where it is, half its height, and which way it runs
  const at = (q: number) => {
    while (i > 1 && far[i - 1] > q) i--;
    while (i < line.length - 1 && far[i] < q) i++;
    const [a, b] = [line[i - 1], line[i]], t = (q - far[i - 1]) / (far[i] - far[i - 1] || 1), run = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, w: a[2] + (b[2] - a[2]) * t, sin: (b[1] - a[1]) / run, cos: (b[0] - a[0]) / run };
  };
  const shades = [mix(c, "#fff3cc", 0.15), mix(c, "#fff3cc", 0.07), c, deep(c, 0.07), deep(c, 0.14)], d = shades.map(() => "");
  for (let q = 0; q < end; ) {
    const step = Math.max(4, at(q).w * (kind === "flag" ? 0.95 : 0.55));
    for (let k = 0; k < rows; k++) {
      const from = q + (k % 2) * step * 0.5, a = at(from), b = at(Math.min(end, from + step * 0.92)), u = -0.93 + k * wide, v = u + wide - gap;
      const pt = (p: typeof a, e: number) => `${f1(p.x - p.sin * p.w * 2.1 * e)} ${f1(p.y + p.cos * p.w * e)}`;
      if (from < end) d[Math.floor(r() * shades.length)] += `M${pt(a, u)}L${pt(b, u)}L${pt(b, v)}L${pt(a, v)}Z`;
    }
    q += step;
  }
  return d.map((p, k) => `<path d="${p}" fill="${shades[k]}" stroke="${shades[k]}" stroke-width="0.800" stroke-linejoin="round"></path>`).join("");
}

/** Petals fallen on a path: blown into drifts along both edges, with loose ones scattered in from there.
 *  Where it runs into one of `others` it has no edge, so nothing gathers there. */
function fallen(line: Path["line"], c: string, r: () => number, others: Path["line"][]): string {
  const shades = [c, mix(c, "#ffffff", 0.4), deep(c, 0.14)], d = shades.map(() => "");
  const joined = (x: number, y: number) => others.some((o) => o.some(([u, v, w]) => Math.hypot((x - u) / 2.1, y - v) < w * 1.15));
  let drifts = "";
  for (let i = 0; i < line.length - 1; i++) {
    const [a, b] = [line[i], line[i + 1]], far = Math.hypot(b[0] - a[0], b[1] - a[1]), run = far || 1, sin = (b[1] - a[1]) / run, cos = (b[0] - a[0]) / run;
    const at = (t: number, side: number): [number, number, number] => { const w = a[2] + (b[2] - a[2]) * t; return [a[0] + (b[0] - a[0]) * t - sin * w * 2.1 * side, a[1] + (b[1] - a[1]) * t + cos * w * side, w]; };
    for (const edge of [-1, 1]) for (let n = Math.round((far / Math.max(3, a[2])) * 1.1 + r()); n > 0; n--) {
      const [x, y, w] = at(r(), edge * (0.86 + r() * 0.1));
      if (joined(x, y)) continue;
      // a long soft lens lying along the edge: (u, v) is half its length, (p, q) half its width
      const l = w * (0.5 + r() * 0.7) * (Math.abs(cos) + Math.abs(sin) * 0.5), h = w * (0.1 + r() * 0.08), u = cos * l, v = sin * l, p = -sin * h * 2.1, q = cos * h;
      drifts += `M${f1(x - u)} ${f1(y - v)}Q${f1(x - u * 0.4 - p)} ${f1(y - v * 0.4 - q)} ${f1(x - p * 0.8)} ${f1(y - q * 0.8)}T${f1(x + u)} ${f1(y + v)}Q${f1(x + u * 0.3 + p)} ${f1(y + v * 0.3 + q)} ${f1(x + p * 0.7)} ${f1(y + q * 0.7)}T${f1(x - u)} ${f1(y - v)}Z`;
    }
    for (let n = Math.round((far / Math.max(3, a[2])) * 5); n > 0; n--) {
      const [x, y, w] = at(r(), (r() < 0.5 ? -1 : 1) * (1.02 - Math.pow(r(), 1.8) * 1.02)), s = Math.max(1.1, w * (0.1 + r() * 0.05)), turn = r() * Math.PI, u = Math.cos(turn) * s * 1.5, v = Math.sin(turn) * s * 0.7;
      // one petal: two curves from tip to tip, flattened the way the ground is
      d[Math.floor(r() * 3)] += `M${f1(x - u)} ${f1(y - v)}Q${f1(x + v * 1.6)} ${f1(y - s)} ${f1(x + u)} ${f1(y + v)}Q${f1(x + v * 0.6)} ${f1(y + s * 0.8)} ${f1(x - u)} ${f1(y - v)}Z`;
    }
  }
  return `<path d="${drifts}" fill="${c}" opacity="0.8"></path>` + d.map((p, k) => `<path d="${p}" fill="${shades[k]}"></path>`).join("");
}

/** Paths that meet, as one surface: bare earth or a chosen colour, worn lighter along the middle, a few flat stones. */
export function pathArt(paths: Path[], seed: number, L: Light, style: WorldStyle = DEFAULT_STYLE): string {
  const c = style.path ? inLight(style.path, L) : L.path, r = rng(seed), line = mix(deep(c, 0.3), L.near, 0.35), d = paths.map((p) => p.d).join("");
  const foot = `<path d="${d}" fill="${line}" transform="translate(0 2.500)" opacity="0.55"></path><path d="${d}" fill="none" stroke="${line}" stroke-width="2.400" stroke-linejoin="round"></path>`;
  if (style.stones) return foot + `<path d="${d}" fill="${deep(c, style.stones === "flag" ? 0.34 : 0.2)}"></path>` + paths.map((p) => laid(p.line, style.stones!, c, r)).join("");
  let worn = "", flat = "";
  for (const { line: pts } of paths) for (let i = 3; i < pts.length - 3; i += 2) {
    const [x, y, w] = pts[i], [u, v] = pts[i + 2];
    if (i % 4 === 3) { const o = (r() - 0.5) * w * 0.7; worn += `M${f1(x)} ${f1(y + o)}Q${f1((x + u) / 2)} ${f1((y + v) / 2 + o)} ${f1(u)} ${f1(v + o)}`; }
    if (w > 5 && r() < 0.75) {
      const side = r() < 0.5 ? -1 : 1, s = w * (0.2 + r() * 0.16), sx = x + (r() - 0.5) * w, sy = y + side * w * (0.25 + r() * 0.3);
      flat += slab(sx, sy, s, r);
    }
  }
  const stone = mix(c, inLight("#c9bfa8", L), 0.6);
  return foot + `<path d="${d}" fill="${c}"></path>`
    + `<path d="${worn}" fill="none" stroke="${lit(c, 0.35)}" stroke-width="3.500" stroke-linecap="round" opacity="${f1(0.45 * (1 - Math.min(1, L.stars)))}"></path>`
    + `<path d="${flat}" fill="${deep(c, 0.3)}" transform="translate(0.800 1.800)" opacity="0.7"></path><path d="${flat}" fill="${stone}" stroke="${deep(stone, 0.28)}" stroke-width="0.700"></path>`
    + (style.petals ? paths.map((p) => fallen(p.line, inLight(style.petals!, L), r, paths.filter((o) => o !== p).map((o) => o.line))).join("") : "");
}

const tuftAt = (x: number, y: number, h: number, r: () => number) => {
  const l = (r() - 0.5) * h * 0.3;
  return `M${f1(x - h * 0.42)} ${f1(y)}Q${f1(x - h * 0.4)} ${f1(y - h * 0.5)} ${f1(x - h * 0.66 + l)} ${f1(y - h * 0.74)}Q${f1(x - h * 0.2)} ${f1(y - h * 0.5)} ${f1(x - h * 0.12)} ${f1(y - h * 0.1)}Q${f1(x - h * 0.08)} ${f1(y - h * 0.7)} ${f1(x + h * 0.08 + l)} ${f1(y - h)}Q${f1(x + h * 0.14)} ${f1(y - h * 0.5)} ${f1(x + h * 0.14)} ${f1(y - h * 0.1)}Q${f1(x + h * 0.28)} ${f1(y - h * 0.5)} ${f1(x + h * 0.64 + l)} ${f1(y - h * 0.66)}Q${f1(x + h * 0.42)} ${f1(y - h * 0.4)} ${f1(x + h * 0.42)} ${f1(y)}Z`;
};
/** Tufts of grass gathered in loose patches, small far away and larger near you. */
export function grass(x0: number, x1: number, top: (x: number) => number, bottom: number, patches: number, seed: number, c: string, skip: (x: number, y: number) => boolean = () => false): string {
  const r = rng(seed);
  let dark = "", light = "";
  for (let i = 0; i < patches; i++) {
    const px = x0 + r() * (x1 - x0), t = top(px), py = t + 8 + r() * (bottom - t - 8), near = (py - t) / (bottom - t);
    for (let j = 0, n = 2 + Math.floor(r() * 5); j < n; j++) {
      const x = px + (r() - 0.5) * (34 + near * 50), y = py + (r() - 0.5) * (8 + near * 10), h = (4.5 + near * 7) * (0.8 + r() * 0.5);
      if (y < top(x) + 4 || y > bottom || skip(x, y)) continue;
      if (r() < 0.6) dark += tuftAt(x, y, h, r); else light += tuftAt(x, y, h, r);
    }
  }
  return `<path d="${dark}" fill="${deep(c, 0.2)}" opacity="0.6"></path><path d="${light}" fill="${lit(c, 0.2)}" opacity="0.6"></path>`;
}

const petal = (len: number, w: number) => `M0 0C${f1(w * 1.2)} ${f1(-len * 0.25)} ${f1(w)} ${f1(-len)} 0 ${f1(-len)}C${f1(-w)} ${f1(-len)} ${f1(-w * 1.2)} ${f1(-len * 0.25)} 0 0Z`;
/** One wild flower on its stem, with a leaf or two: k is its size. */
export function wildflower(x: number, y: number, k: number, c: string, L: Light, seed: number): string {
  const r = rng(seed), p = mix(c, L.near, Math.min(0.42, L.stars * 0.45)), green = mix(L.tuft, L.near, 0.35), h = 15 + r() * 7, lean = (r() - 0.5) * 5, n = 5 + Math.floor(r() * 3), line = deep(p, 0.42);
  let ring = "";
  for (let i = 0; i < n; i++) ring += `<path d="${petal(5.4, 2.5)}" transform="rotate(${f1((360 / n) * i + r() * 8)})"></path>`;
  return `<g transform="translate(${f1(x)} ${f1(y)}) scale(${f1(k)})"><path d="M0 0Q${f1(lean * 0.2)} ${f1(-h * 0.5)} ${f1(lean)} ${f1(-h)}" stroke="${green}" stroke-width="1.700" fill="none" stroke-linecap="round"></path><path d="M0.500 ${f1(-h * 0.2)}q5 -6 8 -5q-1 5 -8 5ZM0 ${f1(-h * 0.35)}q-5 -5 -7 -4q1 4 7 4Z" fill="${green}"></path>`
    + `<g transform="translate(${f1(lean)} ${f1(-h)}) scale(1 0.88)"><g fill="${p}" stroke="${line}" stroke-width="0.700">${ring}</g><path d="${scallop(2.1, 1.9, 6, seed)}" fill="${mix("#e9b64a", p, Math.min(0.5, L.stars * 0.5))}" stroke="${line}" stroke-width="0.600"></path></g></g>`;
}

/** Long grass along the very front of the picture, tall at the sides and low in the middle. */
export function frontGrass(L: Light, w = 1280, floor = 804): string {
  const r = rng(99);
  let back = "", front = "", mid = "";
  for (let i = 0; i < 260; i++) {
    const x = -16 + r() * (w + 32), side = Math.abs(x - w / 2) / (w / 2), h = 13 + r() * 14 + side ** 3 * 40, lean = (r() - 0.5) * h * 0.5, b = 2.3 + r() * 2.2;
    const d = `M${f1(x - b)} ${floor}Q${f1(x - b * 0.3 + lean * 0.15)} ${f1(floor - h * 0.6)} ${f1(x + lean)} ${f1(floor - h)}Q${f1(x + b * 1.1 + lean * 0.3)} ${f1(floor - h * 0.5)} ${f1(x + b)} ${floor}Z`;
    const q = r();
    if (q < 0.4) back += d; else if (q < 0.75) mid += d; else front += d;
  }
  return `<path d="${back}" fill="${mix(L.tuft, L.near, 0.55)}"></path><path d="${mid}" fill="${mix(L.tuft, L.near, 0.24)}"></path><path d="${front}" fill="${L.tuft}"></path>`;
}

// ---------- the sky ----------
/** A painted cloud, w wide with its foot at (0, 0): heaped puffs, each lit from the upper left with the shade
 *  gathering under it, and a loose, wispy foot instead of a ruled line. */
export function cloud(w: number, seed: number, L: Light): string {
  const r = rng(seed * 17 + 2), n = 4 + Math.floor(r() * 2), h = w * 0.34;
  // the puffs, tallest a little off the middle: [x, height, radius]
  const puffs = Array.from({ length: n }, (_, i) => {
    const t = (i + 0.5) / n, up = Math.sin(Math.PI * Math.min(1, t * 0.96 + 0.05)), x = w * (0.1 + 0.8 * t + (r() - 0.5) * 0.05);
    return [x, h * (0.2 + 0.42 * up + (r() - 0.5) * 0.12), w * (0.1 + 0.11 * up + r() * 0.02)] as const;
  });
  const heap = (k: number, dx: number, dy: number) => puffs.map(([x, y, q], i) => scallop(q * k, q * k * 0.92, k > 0.5 ? 6 : 5, seed * 5 + i, x + dx * q, -y + dy * q)).join("");
  // the foot: a long soft stroke with a few thinner ones trailing off it
  const foot = `M${f1(w * 0.02)} ${f1(-h * 0.1)}Q${f1(w * 0.16)} ${f1(-h * 0.34)} ${f1(w * 0.5)} ${f1(-h * 0.34)}T${f1(w * 0.98)} ${f1(-h * 0.12)}Q${f1(w * 0.8)} ${f1(h * 0.05)} ${f1(w * 0.52)} ${f1(-h * 0.01)}T${f1(w * 0.02)} ${f1(-h * 0.1)}Z`;
  const wisp = (x: number, y: number, l: number) => `M${f1(x)} ${f1(y)}q${f1(l * 0.45)} ${f1(-h * 0.07)} ${f1(l)} 0q${f1(-l * 0.5)} ${f1(h * 0.06)} ${f1(-l)} 0Z`;
  const wisps = wisp(-w * 0.03, -h * 0.02, w * 0.3) + wisp(w * 0.68, h * 0.03, w * 0.34) + wisp(w * 0.3, h * 0.08, w * 0.26);
  const shade = L.cloudShade, mid = mix(L.cloud, L.cloudShade, 0.42), hi = mix(L.cloud, "#fffaf0", L.stars > 0.2 ? 0.04 : 0.2);
  return `<path d="${heap(1, 0, 0)}${foot}" fill="${shade}"></path><path d="${wisps}" fill="${shade}" opacity="0.7"></path>`
    + `<path d="${heap(0.88, -0.07, -0.1)}" fill="${mid}"></path>`
    + `<path d="${heap(0.7, -0.16, -0.24)}" fill="${L.cloud}"></path>`
    + `<path d="${heap(0.4, -0.3, -0.44)}" fill="${hi}" opacity="0.8"></path>`;
}

/** High thin cloud: a few long soft brushstrokes across the top of the sky, w x h. Each is [x, y, length, weight]. */
export function highCloud(w: number, h: number, L: Light, strokes: [number, number, number, number][]): string {
  const c = mix(L.cloud, L.sky1, 0.2);
  const stroke = (x: number, y: number, l: number, t: number) => `<path d="M${f1(x)} ${f1(y)}C${f1(x + l * 0.28)} ${f1(y - t * 1.5)} ${f1(x + l * 0.6)} ${f1(y - t * 0.7)} ${f1(x + l)} ${f1(y - t * 1.7)}C${f1(x + l * 0.72)} ${f1(y + t * 0.5)} ${f1(x + l * 0.3)} ${f1(y + t * 0.5)} ${f1(x)} ${f1(y)}Z"></path>`;
  return `<filter id="sc-soft" x="-10%" y="-50%" width="120%" height="200%"><feGaussianBlur stdDeviation="2.2 0.9"></feGaussianBlur></filter><g fill="${c}" opacity="0.5" filter="url(#sc-soft)">`
    + strokes.map(([x, y, l, k]) => stroke(x * w, y * h, l, 7 * k) + stroke(x * w + l * 0.34, y * h + 9 * k, l * 0.8, 4.5 * k)).join("") + "</g>";
}
