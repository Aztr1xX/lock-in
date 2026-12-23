// The country on Your map, painted once: eight regions side by side, a river between the two rows, the sea
// in the east and the wild lands along the top. The trees, bushes, hedges and cottage are the same pieces as
// the world behind every tab (ui/scenery.ts), under a light that never changes, because this is a painting.
//
// The trail is one line from your cottage to the edge of the paper. It's planned first, and everything that
// stands on the land is placed off it, so it goes round the pond and between the trees (mapland.test.ts checks).
import { rng } from "../../art/flora";
import { lightAt, mix, type Light } from "../../ui/daylight";
import { bush, cloud, cottage, grass, hedge, leaves, pathThrough, tree, DEFAULT_STYLE, type Fruit, type WorldStyle } from "../../ui/scenery";

export type Pt = [number, number];
export const MAP_W = 860, MAP_H = 660;
const n1 = (v: number) => (Math.round(v * 10) / 10).toString();

// ---------- the trail ----------
// One stretch per region, from where you come in to the gate you leave by. The last is the wild lands'.
const STRETCHES: Pt[][] = [
  [[104, 462], [110, 482], [138, 502], [176, 500], [208, 480], [236, 470]],
  [[236, 470], [268, 474], [296, 492], [334, 496], [368, 478], [392, 456], [417, 446]],
  [[417, 446], [442, 432], [474, 408], [516, 402], [556, 410], [586, 434], [614, 458]],
  [[614, 458], [636, 484], [640, 516], [668, 536], [702, 524], [716, 492], [700, 458], [690, 424], [706, 386], [708, 348]],
  [[708, 348], [704, 312], [722, 280], [718, 246], [688, 224], [650, 226], [610, 238]],
  [[610, 238], [576, 246], [548, 228], [512, 214], [474, 224], [446, 242], [412, 240]],
  [[412, 240], [382, 236], [358, 254], [326, 268], [290, 258], [262, 238], [228, 236]],
  [[228, 236], [196, 246], [164, 254], [138, 240], [136, 216], [152, 192], [148, 160], [156, 126]],
  [[156, 126], [176, 100], [214, 86], [262, 94], [312, 100], [360, 84], [408, 74], [458, 84], [508, 78], [560, 58]],
];
export const REGION_COUNT = 8;
const all = STRETCHES.flatMap((s, i) => (i ? s.slice(1) : s));
/** The whole trail, eight points to every bend. */
export const TRAIL: Pt[] = pathThrough(all.map(([x, y]) => [x, y, 1])).line.map(([x, y]) => [x, y]);
const START = STRETCHES.map((_, i) => STRETCHES.slice(0, i).reduce((n, s) => n + s.length - 1, 0) * 8);
/** The trail through region i. */
export const stretch = (i: number): Pt[] => TRAIL.slice(START[i], i + 1 < START.length ? START[i + 1] + 1 : undefined);
export const lineOf = (pts: Pt[]) => pts.map(([x, y], i) => `${i ? "L" : "M"}${n1(x)} ${n1(y)}`).join("");

/** The spot a share `t` (0 to 1) of the way along region i's trail, and the trail up to it. */
export function along(i: number, t: number): { at: Pt; walked: Pt[] } {
  const p = stretch(i), d = p.slice(1).map((q, k) => Math.hypot(q[0] - p[k][0], q[1] - p[k][1]));
  let left = Math.max(0, Math.min(1, t)) * d.reduce((a, b) => a + b, 0);
  for (let k = 0; k < d.length; k++) {
    if (left <= d[k]) {
      const u = d[k] ? left / d[k] : 0, at: Pt = [p[k][0] + (p[k + 1][0] - p[k][0]) * u, p[k][1] + (p[k + 1][1] - p[k][1]) * u];
      return { at, walked: [...p.slice(0, k + 1), at] };
    }
    left -= d[k];
  }
  return { at: p[p.length - 1], walked: p };
}
/** The gate at the end of region i's trail. */
export const gateAt = (i: number): Pt => STRETCHES[i][STRETCHES[i].length - 1];
/** How far (x, y) is from the trail. */
export const offTrail = (x: number, y: number) => Math.min(...TRAIL.map(([a, b]) => Math.hypot(a - x, b - y)));

// ---------- the regions' shapes ----------
const EDGES: Pt[][] = [
  [[34, 382], [122, 366], [216, 374], [235, 432], [225, 520], [234, 604], [130, 622], [38, 612], [26, 500]],
  [[230, 374], [326, 368], [408, 376], [416, 448], [408, 540], [420, 610], [330, 623], [241, 607], [232, 520], [242, 432]],
  [[416, 378], [520, 366], [604, 374], [613, 456], [598, 530], [611, 608], [520, 622], [428, 611], [416, 540], [424, 450]],
  [[614, 376], [700, 365], [766, 378], [772, 452], [764, 540], [774, 604], [700, 621], [620, 609], [607, 530], [621, 456]],
  [[610, 146], [690, 128], [752, 140], [760, 200], [750, 260], [760, 318], [690, 331], [618, 322], [608, 238]],
  [[416, 144], [510, 128], [602, 144], [600, 238], [608, 320], [510, 331], [420, 321], [411, 238]],
  [[230, 144], [318, 130], [408, 142], [402, 238], [411, 321], [320, 332], [234, 321], [240, 238]],
  [[32, 144], [128, 126], [220, 142], [231, 238], [224, 320], [122, 332], [36, 322], [24, 230]],
  [[34, 40], [200, 26], [400, 32], [572, 26], [606, 62], [566, 112], [400, 118], [226, 112], [64, 118], [22, 82]],
];
const loop = (pts: Pt[]) => {
  const n = pts.length, at = (i: number) => pts[(i + n) % n];
  let d = `M${n1(pts[0][0])} ${n1(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${n1(b[0] + (c[0] - a[0]) / 6)} ${n1(b[1] + (c[1] - a[1]) / 6)} ${n1(c[0] - (e[0] - b[0]) / 6)} ${n1(c[1] - (e[1] - b[1]) / 6)} ${n1(c[0])} ${n1(c[1])}`;
  }
  return d + "Z";
};
/** A hand-cut edge: every side gets a few small bends of its own. */
const ragged = (pts: Pt[], seed: number, by = 9): Pt[] => {
  const r = rng(seed * 53 + 7);
  return pts.flatMap((p, i) => {
    const q = pts[(i + 1) % pts.length], n = 3;
    return Array.from({ length: n }, (_, k) => { const t = k / n; return [p[0] + (q[0] - p[0]) * t + (k ? (r() - 0.5) * by : 0), p[1] + (q[1] - p[1]) * t + (k ? (r() - 0.5) * by : 0)] as Pt; });
  });
};
export const SHAPES = EDGES.map((e, i) => loop(ragged(e, i + 1)));
/** Where each region's name goes: off the trail, along the edge of its land. */
export const NAMES: Pt[] = [[128, 602], [326, 604], [514, 604], [692, 603], [676, 151], [510, 314], [320, 316], [130, 316], [424, 110]];

// ---------- the light it's painted in ----------
const L = lightAt(0, 12.6);
const lit = (o: Partial<Light>): Light => ({ ...L, ...o });
const WOODS = lit({ tree: "#456b3a", treeHi: "#648a48", trunk: "#54402e" });
const DRY = lit({ tree: "#7f8a48", treeHi: "#a6ad62" });
const WILD = lit({ tree: "#55744f", treeHi: "#7d9a66", trunk: "#5d4d3b" });
const deep = (c: string, t: number) => mix(c, "#1d2420", t);
const EARTH = "#d9bd8a";
const GROUND = ["#a9c877", "#97bb69", "#9fc27a", "#7c9e58", "#b6bd7e", "#a3a96c", "#eaf0ef", "#b9bcae", "#93a27c"];

// ---------- small pieces that only the map needs ----------
/** Something standing on the land: its foot, how much ground it takes, and the middle and size of what rises above it. */
/** `svg` is how it looks; a function for what is painted like your own garden. */
export interface Thing { x: number; y: number; r: number; up?: [number, number]; svg: string | ((style: WorldStyle) => string) }
const water = (d: string, c = "#86b6c6") => `<path d="${d}" fill="${deep(c, 0.3)}" transform="translate(0 -1.600)"></path><path d="${d}" fill="${c}" stroke="${deep(c, 0.42)}" stroke-width="1.100"></path>`;
const ripples = (at: Pt[], c = "#e2f2f1") => `<path d="${at.map(([x, y]) => `M${x} ${y}q5 -3 10 0t10 0`).join("")}" fill="none" stroke="${c}" stroke-width="1.500" stroke-linecap="round" opacity="0.85"></path>`;
const pool = (x: number, y: number, w: number, h: number, seed: number) => { const r = rng(seed); return loop(Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * 6.283, k = 0.86 + r() * 0.24; return [x + Math.cos(a) * w * k, y + Math.sin(a) * h * k] as Pt; })); };

function reeds(x: number, y: number, k: number, seed: number, heads = true): string {
  const r = rng(seed), c = "#6f8445";
  let blades = "", tips = "";
  for (let i = -2; i <= 2; i++) {
    const h = (15 + r() * 8) * k, lean = (i * 1.7 + (r() - 0.5) * 2) * k, bx = x + i * 2 * k;
    blades += `M${n1(bx - 0.9 * k)} ${n1(y)}Q${n1(bx)} ${n1(y - h * 0.6)} ${n1(bx + lean)} ${n1(y - h)}Q${n1(bx + 1.3 * k)} ${n1(y - h * 0.5)} ${n1(bx + 0.9 * k)} ${n1(y)}Z`;
    if (heads && i % 2 === 0) tips += `M${n1(bx + lean * 0.7)} ${n1(y - h * 0.78)}L${n1(bx + lean)} ${n1(y - h - 4 * k)}`;
  }
  return `<path d="${blades}" fill="${c}" stroke="${deep(c, 0.4)}" stroke-width="0.600"></path>${tips ? `<path d="${tips}" stroke="#4d3624" stroke-width="${n1(3.4 * k)}" stroke-linecap="round"></path><path d="${tips}" stroke="#8a6340" stroke-width="${n1(2.2 * k)}" stroke-linecap="round"></path>` : ""}`;
}

/** A pine, 44 tall. With snow it carries a white edge on every tier, thicker on the lit side. */
function pine(x: number, y: number, k: number, seed: number, snow = false): string {
  const r = rng(seed), c = snow ? "#5b7f70" : "#4c7250", line = deep(c, 0.5);
  const tier = (top: number, w: number, h: number) => { const j = () => (r() - 0.5) * 1.6; return `M0 ${-top}Q${n1(w * 0.3)} ${n1(-top + h * 0.6)} ${n1(w + j())} ${n1(-top + h)}Q${n1(w * 0.72)} ${n1(-top + h + 2.4)} ${n1(w * 0.45)} ${n1(-top + h)}Q${n1(w * 0.2)} ${n1(-top + h + 3)} 0 ${n1(-top + h + 0.6)}Q${n1(-w * 0.2)} ${n1(-top + h + 3)} ${n1(-w * 0.45)} ${n1(-top + h)}Q${n1(-w * 0.72)} ${n1(-top + h + 2.4)} ${n1(-w + j())} ${n1(-top + h)}Q${n1(-w * 0.3)} ${n1(-top + h * 0.6)} 0 ${-top}Z`; };
  const cap = (top: number, w: number, h: number) => `M0 ${-top}Q${n1(w * 0.18)} ${n1(-top + h * 0.45)} ${n1(w * 0.5)} ${n1(-top + h * 0.72)}Q${n1(w * 0.1)} ${n1(-top + h * 0.56)} ${n1(-w * 0.12)} ${n1(-top + h * 0.86)}Q${n1(-w * 0.4)} ${n1(-top + h * 0.7)} ${n1(-w * 0.86)} ${n1(-top + h * 0.95)}Q${n1(-w * 0.28)} ${n1(-top + h * 0.55)} 0 ${-top}Z`;
  const T: [number, number, number][] = [[27, 14, 21], [36, 11.5, 18], [45, 8.5, 16]];
  return `<g transform="translate(${n1(x)} ${n1(y)}) scale(${k})"><path d="M-11 1Q0 -3 15 1Q8 5 -4 4Z" fill="#1d2a2c" opacity="0.2"></path><path d="M-2 1V-7H2V1Z" fill="#6b4c36" stroke="${line}" stroke-width="0.900"></path>`
    + T.map(([t, w, h]) => `<path d="${tier(t, w, h)}" fill="${c}" stroke="${line}" stroke-width="1.200" stroke-linejoin="round"></path>${snow ? `<path d="${cap(t, w, h)}" fill="#fcfdfa"></path>` : `<path d="${cap(t, w * 0.9, h)}" fill="${mix(c, "#b8d08a", 0.4)}" opacity="0.7"></path>`}`).join("") + `</g>`;
}

/** A mountain, its top at (x, y - h): lit on the left, in shade on the right, snow down to a ragged line. */
function peak(x: number, y: number, w: number, h: number, seed: number, stone = "#a9a59b"): string {
  const r = rng(seed), line = deep(stone, 0.5), j = () => (r() - 0.5) * w * 0.06;
  const L1: Pt[] = [[x - w, y], [x - w * 0.62 + j(), y - h * 0.4], [x - w * 0.3 + j(), y - h * 0.68], [x, y - h]];
  const R1: Pt[] = [[x, y - h], [x + w * 0.22 + j(), y - h * 0.72], [x + w * 0.6 + j(), y - h * 0.34], [x + w, y]];
  const ridge: Pt[] = [[x, y - h], [x + w * 0.05, y - h * 0.7], [x - w * 0.06, y - h * 0.45], [x + w * 0.1, y - h * 0.2], [x + w * 0.02, y]];
  const P = (a: Pt[]) => a.map(([u, v]) => `${n1(u)} ${n1(v)}`).join("L");
  const s = [0.36, 0.22, 0.4, 0.24, 0.34];
  const snow = `M${n1(x)} ${n1(y - h)}L${n1(x - w * 0.3)} ${n1(y - h * 0.68)}L${n1(x - w * 0.17)} ${n1(y - h * (1 - s[0]))}L${n1(x - w * 0.1)} ${n1(y - h * (1 - s[1]) + 3)}L${n1(x)} ${n1(y - h * (1 - s[2]))}L${n1(x + w * 0.08)} ${n1(y - h * (1 - s[3]))}L${n1(x + w * 0.2)} ${n1(y - h * 0.74)}Z`;
  return `<path d="M${P([...L1, ...R1.slice(1)])}Z" fill="${mix(stone, "#fff3d6", 0.16)}"></path><path d="M${P([...R1, ...[...ridge].reverse()])}Z" fill="${deep(stone, 0.2)}"></path>`
    + `<path d="${snow}" fill="#fbfcf8"></path><path d="M${n1(x)} ${n1(y - h)}L${n1(x + w * 0.05)} ${n1(y - h * 0.7)}L${n1(x + w * 0.08)} ${n1(y - h * 0.76)}L${n1(x + w * 0.2)} ${n1(y - h * 0.74)}Z" fill="#cfdadd"></path>`
    + `<path d="M${n1(x - w * 0.5)} ${n1(y - h * 0.2)}l${n1(w * 0.1)} ${n1(-h * 0.12)}M${n1(x - w * 0.3)} ${n1(y - h * 0.32)}l${n1(w * 0.08)} ${n1(-h * 0.1)}M${n1(x + w * 0.36)} ${n1(y - h * 0.3)}l${n1(w * 0.12)} ${n1(h * 0.12)}" stroke="${line}" stroke-width="1" stroke-linecap="round" opacity="0.5"></path>`
    + `<path d="M${P([...L1, ...R1.slice(1)])}" fill="none" stroke="${line}" stroke-width="1.300" stroke-linejoin="round"></path>`;
}

function rock(x: number, y: number, w: number, seed: number, c = "#b5ab93"): string {
  const r = rng(seed), h = w * 0.62, a = w * (0.3 + r() * 0.3);
  return `<path d="M${n1(x - w)} ${n1(y)}Q${n1(x - w * 0.95)} ${n1(y - h * 0.7)} ${n1(x - a)} ${n1(y - h)}Q${n1(x + w * 0.35)} ${n1(y - h * 1.1)} ${n1(x + w * 0.7)} ${n1(y - h * 0.55)}Q${n1(x + w * 1.02)} ${n1(y - h * 0.3)} ${n1(x + w)} ${n1(y)}Q${n1(x)} ${n1(y + h * 0.24)} ${n1(x - w)} ${n1(y)}Z" fill="${c}" stroke="${deep(c, 0.45)}" stroke-width="1"></path>`
    + `<path d="M${n1(x + w * 0.2)} ${n1(y - h * 0.9)}Q${n1(x + w * 0.1)} ${n1(y - h * 0.4)} ${n1(x + w * 0.3)} ${n1(y + 1)}Q${n1(x + w * 0.8)} ${n1(y + 1)} ${n1(x + w * 0.95)} ${n1(y - 1)}Q${n1(x + w)} ${n1(y - h * 0.4)} ${n1(x + w * 0.62)} ${n1(y - h * 0.52)}Z" fill="${deep(c, 0.18)}"></path>`;
}

/** A lily pad with its notch, w wide, with a flower if `c` is given. */
const pad = (x: number, y: number, w: number, turn: number, c = "") => `<g transform="translate(${x} ${y}) scale(1 0.6) rotate(${turn})"><path d="M0 0L${n1(w * 0.94)} ${n1(-w * 0.34)}A${w} ${w} 0 1 0 ${n1(w * 0.94)} ${n1(w * 0.34)}Z" fill="#79a557" stroke="#3f6236" stroke-width="1"></path></g>`
  + (c ? `<g transform="translate(${x - 1} ${y - 2})">${[-60, -28, 0, 28, 60].map((a) => `<path d="M0 0C3 -2 2.500 -7 0 -8C-2.500 -7 -3 -2 0 0Z" transform="rotate(${a})" fill="${c}" stroke="${deep(c, 0.4)}" stroke-width="0.600"></path>`).join("")}</g>` : "");

/** A run of picket fence on the map. */
const pickets = (x: number, y: number, n: number, slope = 0, c = "#f6ecd4") => {
  let d = "";
  for (let i = 0; i < n; i++) { const u = x + i * 6, v = y + i * slope; d += `M${n1(u - 1.7)} ${n1(v)}V${n1(v - 9)}L${n1(u)} ${n1(v - 11.5)}L${n1(u + 1.7)} ${n1(v - 9)}V${n1(v)}Z`; }
  const w = (n - 1) * 6;
  return `<path d="M${x - 3} ${y - 3.5}L${x + w + 3} ${n1(y - 3.5 + w / 6 * slope)}M${x - 3} ${y - 7.5}L${x + w + 3} ${n1(y - 7.5 + w / 6 * slope)}" stroke="#9c8a66" stroke-width="1.700"></path><path d="${d}" fill="${c}" stroke="${deep(c, 0.42)}" stroke-width="0.700" stroke-linejoin="round"></path>`;
};

const glasshouse = (x: number, y: number) => {
  const G = "#dcebe2", l = "#5f7568", v = [-33, -22, -11, 0, 11, 22, 33];
  return `<g transform="translate(${x} ${y})"><path d="M-36 2Q0 -4 46 2Q30 8 -10 7Z" fill="#1d2a2c" opacity="0.2"></path><path d="M-33 0V-22L-22 -36H22L33 -22V0Z" fill="${G}"></path>`
    + `<g transform="translate(-20 -7)">${leaves(9, 8, 3, "#6f9a52", "#9cc070", 0.4)}</g><g transform="translate(2 -10)">${leaves(8, 11, 4, "#5f8c4c", "#8db565", 0.4)}</g><g transform="translate(21 -6)">${leaves(9, 7, 6, "#7ba65a", "#a8c97c", 0.4)}</g>`
    + `<path d="M-19 -13q2 -4 4 0t-4 0M19 -12q2 -4 4 0t-4 0" fill="#e58aa0" stroke="#8c4558" stroke-width="0.600"></path>`
    + `<path d="M-33 -22L-22 -36H22L33 -22Z" fill="#eef7f1" opacity="0.7"></path><path d="M-29 -3L-20 -20H-15L-24 -3Z" fill="#fff" opacity="0.45"></path>`
    + `<path d="M${v.map((q) => `${q} 0V-22L${n1(q * 0.667)} -36`).join("M")}M-33 -22H33M-22 -36H22M-33 -10.500H33" fill="none" stroke="#fbfaf0" stroke-width="2"></path><path d="M-33 0V-22L-22 -36H22L33 -22V0" fill="none" stroke="${l}" stroke-width="1.200" stroke-linejoin="round"></path>`
    + `<path d="M-35 -3H35V2H-35Z" fill="#b98d6c" stroke="#6c4b36" stroke-width="1"></path></g>`;
};

const lighthouse = (x: number, y: number) => `<g transform="translate(${x} ${y})"><path d="M-10 1Q2 -3 20 2Q8 6 -6 5Z" fill="#1d2a2c" opacity="0.22"></path><path d="M-7.500 0L-5 -36H5L7.500 0Z" fill="#fbf3e2"></path><path d="M-6.900 -9L-6.200 -18H6.200L6.900 -9ZM-5.600 -27L-5 -36H5L5.600 -27Z" fill="#c8553f"></path><path d="M2.500 0L2 -36H5L7.500 0Z" fill="#7a3a2a" opacity="0.22"></path>`
  + `<path d="M-7.500 0L-5 -36H5L7.500 0Z" fill="none" stroke="#5b3a2c" stroke-width="1.100" stroke-linejoin="round"></path><path d="M-6.500 -38.500H6.500V-36H-6.500Z" fill="#5d5348"></path><path d="M-3.800 -46H3.800V-38.500H-3.800Z" fill="#ffe39a" stroke="#5b3a2c" stroke-width="1"></path><path d="M-5.500 -46Q0 -53 5.500 -46Z" fill="#c8553f" stroke="#5b3a2c" stroke-width="1"></path><path d="M-2 0V-6Q0 -8.500 2 -6V0Z" fill="#6b4a36"></path></g>`;

/** A tangle of bramble: a hooped stem with thorns, leaves and a few berries. */
function bramble(x: number, y: number, k: number, flip = 1): string {
  const thorn = [[8, -9], [18, -14], [30, -13], [40, -6], [52, -9], [62, -6]].map(([a, b]) => `M${a} ${b}l-1 -4l3.500 2.500Z`).join("");
  return `<g transform="translate(${x} ${y}) scale(${k * flip} ${k})"><path d="M0 0Q16 -30 36 -10Q50 -22 66 0" fill="none" stroke="#4e2f2a" stroke-width="4" stroke-linecap="round"></path><path d="M0 0Q16 -30 36 -10Q50 -22 66 0" fill="none" stroke="#8a5248" stroke-width="2.200" stroke-linecap="round"></path><path d="${thorn}" fill="#4e2f2a"></path>`
    + [[14, -15], [27, -17], [48, -14], [58, -9]].map(([a, b], i) => `<g transform="translate(${a} ${b})">${leaves(5.2, 3.8, i + 3, "#557a43", "#7fa35a", 0)}</g>`).join("")
    + `<path d="M21 -10a2.600 2.600 0 1 1 .1 0M42 -8a2.600 2.600 0 1 1 .1 0M54 -4a2.600 2.600 0 1 1 .1 0" fill="#4a2f58" stroke="#271a33" stroke-width="0.700"></path></g>`;
}

const crate = (x: number, y: number) => `<g transform="translate(${x} ${y})"><path d="M-9 -7q3 -5 6 -1q3 -5 6 0q3 -4 6 1Z" fill="#cf4f42" stroke="#7a2c26" stroke-width="0.800"></path><path d="M-10 -7H10L9 1H-9Z" fill="#c69a63" stroke="#6b4c30" stroke-width="1"></path><path d="M-9.500 -3H9.500" stroke="#6b4c30" stroke-width="0.800"></path></g>`;
const ladder = (x: number, y: number) => `<path d="M${x} ${y}L${x + 7} ${y - 32}M${x + 8} ${y + 1}L${x + 13} ${y - 32}M${x + 1.6} ${y - 6}h7.300M${x + 3} ${y - 13}h7M${x + 4.500} ${y - 20}h6.400M${x + 6} ${y - 27}h6" stroke="#5e4329" stroke-width="2.600" stroke-linecap="round"></path><path d="M${x} ${y}L${x + 7} ${y - 32}M${x + 8} ${y + 1}L${x + 13} ${y - 32}M${x + 1.6} ${y - 6}h7.300M${x + 3} ${y - 13}h7M${x + 4.500} ${y - 20}h6.400M${x + 6} ${y - 27}h6" stroke="#c9a06a" stroke-width="1.400" stroke-linecap="round"></path>`;

// ---------- what stands in each region ----------
const T = (x: number, y: number, k: number, seed: number, l = L, fruit?: Fruit): Thing => ({ x, y, r: 9 * k + 6, up: [55 * k, 27 * k], svg: tree({ x, y, k, seed }, l, fruit) });
const B = (x: number, y: number, w: number, seed: number, l = L, bloom?: Fruit): Thing => ({ x, y, r: w, svg: bush({ x, y, w, seed }, l, bloom) });
const P = (x: number, y: number, k: number, seed: number, snow = false): Thing => ({ x, y, r: 10 * k + 4, up: [16 * k, 13 * k], svg: pine(x, y, k, seed, snow) });
const X = (x: number, y: number, r: number, svg: Thing["svg"]): Thing => ({ x, y, r, svg });
const PINK: Fruit = { c: "#f0a5b4", n: 9 }, APPLES: Fruit = { c: "#d4523f", n: 8 }, PEARS: Fruit = { c: "#e2c24e", n: 7 }, GORSE: Fruit = { c: "#f0c83c", n: 13 };
const ROW = (y: number, xs: number[], seed: number) => xs.map((x, i) => T(x, y + ((i * 7 + seed) % 5) - 2, 0.5, seed + i, L, [APPLES, PEARS, PINK][(i + seed) % 3]));

export const THINGS: Thing[][] = [
  // Meadow: your cottage behind its fence, flowers everywhere
  [X(104, 458, 30, (s) => cottage({ x: 104, y: 458, k: 0.6, seed: 2 }, L, s)), T(56, 446, 0.6, 3), T(192, 446, 0.52, 5, L, PINK), T(60, 552, 0.5, 9), B(158, 448, 11, 4, L, PINK), B(200, 560, 12, 7), B(44, 484, 10, 8, L, { c: "#f7e2a0", n: 7 }),
    X(140, 530, 12, (s) => pickets(136, 530, 10, 0.3, s.fence)), X(62, 508, 14, (s) => pickets(36, 508, 9, -0.3, s.fence))],
  // Orchard: rows of fruit trees with the trail between them
  [...ROW(418, [262, 300, 338, 376], 3), ...ROW(458, [280, 318, 352], 11), ...ROW(546, [262, 300, 338, 378], 21), ...ROW(588, [280, 322, 362], 31), X(392, 508, 10, crate(394, 510)), X(312, 528, 10, ladder(310, 534))],
  // Pond: open water, a jetty, a willow and reeds
  [X(514, 482, 58, water(pool(514, 484, 66, 40, 3)) + ripples([[478, 474], [530, 500], [492, 506], [540, 470]])
    + pad(478, 492, 8, 20) + pad(494, 482, 6.500, -30, "#f7c9d6") + pad(548, 490, 8, 200, "#fdf6ea") + pad(534, 484, 5.500, 90) + pad(520, 512, 7, 150)
    + `<g transform="translate(510 462)"><path d="M-12 0Q-13 5 -4 6H5Q12 5 13 -2Q9 0 6 -1Q-2 -4 -7 -1Q-7 -7 -10 -8Q-14 -9 -15 -5L-18 -3.500L-14.500 -3Q-13 -2 -12 0Z" fill="#fbf4e4" stroke="#4b4032" stroke-width="1"></path><path d="M-15 -5L-18 -3.500L-14.500 -3Z" fill="#e39a3b"></path><path d="M-3 1Q3 4 8 0" fill="none" stroke="#b9ab8e" stroke-width="1"></path><circle cx="-11.500" cy="-6" r="0.800" fill="#1e1a14"></circle></g>`),
    X(456, 460, 8, reeds(450, 470, 1, 3)), X(578, 494, 8, reeds(582, 498, 1.05, 5)), X(462, 520, 8, reeds(464, 524, 0.95, 7)), X(570, 526, 8, reeds(566, 526, 0.9, 9)),
    X(530, 536, 12, `<path d="M524 520V540M540 520V540" stroke="#5e4329" stroke-width="3" stroke-linecap="round"></path><path d="M521 508H543L545 536H519Z" fill="#c69a63" stroke="#6b4c30" stroke-width="1.100"></path><path d="M521 514H543.500M520.500 520.500H544M520 527H544.300" stroke="#6b4c30" stroke-width="0.900"></path>`),
    T(446, 562, 0.62, 41), T(588, 566, 0.6, 43), B(484, 556, 10, 45, L, { c: "#f6d163", n: 7 }), T(446, 402, 0.44, 47), T(590, 404, 0.48, 49), B(560, 560, 9, 46)],
  // Bramble Wood: old trees standing close, brambles in the gaps
  [...([[640, 414, 0.66], [664, 402, 0.56], [664, 446, 0.6], [738, 410, 0.7], [754, 448, 0.66], [736, 470, 0.58], [672, 494, 0.7], [752, 506, 0.72], [742, 556, 0.66], [628, 580, 0.52], [655, 594, 0.5], [752, 582, 0.6], [720, 584, 0.52]] as const).map(([x, y, k], i) => T(x, y, k, 60 + i, WOODS)),
    X(684, 580, 8, bramble(666, 582, 0.66)), X(676, 512, 6, bramble(662, 512, 0.4)), X(630, 540, 6, bramble(618, 548, 0.42))],
  // Cliffside: short grass, gorse and rock, a lighthouse over the sea
  [X(738, 192, 8, lighthouse(738, 194)), B(642, 196, 11, 71, DRY, GORSE), B(696, 192, 10, 73, DRY, GORSE), B(640, 288, 13, 75, DRY, GORSE), B(676, 262, 9, 77, DRY, GORSE), X(666, 304, 11, rock(664, 306, 11, 3)), X(684, 292, 8, rock(684, 294, 7, 5)), X(742, 292, 7, rock(743, 300, 9, 7)), X(624, 212, 7, rock(626, 206, 8, 9)), X(690, 262, 5, rock(696, 264, 5, 11))],
  // Marsh: pools and reeds
  [X(462, 184, 28, water(pool(464, 184, 34, 12, 11), "#93b7ac") + ripples([[450, 182]], "#e3efe6") + pad(482, 186, 6, 40)), X(560, 192, 24, water(pool(560, 194, 28, 11, 13), "#93b7ac") + ripples([[552, 196]], "#e3efe6")), X(500, 270, 34, water(pool(502, 270, 42, 13, 15), "#93b7ac") + ripples([[478, 268], [512, 274]], "#e3efe6") + pad(526, 266, 6.500, 160, "#f7c9d6")), X(572, 286, 18, water(pool(574, 286, 20, 8, 17), "#93b7ac")), X(436, 284, 14, water(pool(436, 286, 16, 7, 19), "#93b7ac")),
    ...([[430, 188, 1], [500, 188, 1.1], [526, 180, 0.9], [590, 204, 1], [462, 282, 1.1], [546, 278, 1.1], [594, 276, 0.9], [424, 270, 0.9], [540, 160, 0.9], [450, 166, 0.85]] as const).map(([x, y, k], i) => X(x, y, 6, reeds(x, y, k, 80 + i))),
    X(566, 184, 6, `<g transform="translate(566 192)"><path d="M-1 0V-12M2 0V-12" stroke="#4d4a48" stroke-width="1.100"></path><path d="M-9 -13Q-2 -22 6 -20Q8 -26 5 -30Q3 -34 7 -35Q11 -35 11 -32L19 -30L11 -29.500Q12 -24 9 -18Q5 -10 -9 -13Z" fill="#9fb0ba" stroke="#3f474c" stroke-width="1"></path><path d="M11 -32L19 -30L11 -29.500Z" fill="#e0a14a"></path><circle cx="8.500" cy="-32.500" r="0.700" fill="#1e1a14"></circle></g>`)],
  // Winter Hollow: pines under snow round a frozen pool
  [X(322, 214, 24, water(pool(322, 210, 34, 12, 21), "#c3dbe4") + `<path d="M302 208l12 5l8 -4M330 214l10 -5M318 204l8 -1" stroke="#fff" stroke-width="1.400" fill="none" stroke-linecap="round"></path>`),
    ...([[254, 196, 0.86], [276, 178, 0.74], [270, 212, 0.66], [370, 184, 0.86], [390, 200, 0.72], [350, 172, 0.7], [312, 172, 0.66], [386, 284, 0.84], [364, 296, 0.7], [262, 290, 0.86], [284, 298, 0.7], [332, 302, 0.66]] as const).map(([x, y, k], i) => P(x, y, k, 100 + i, true)),
    X(316, 244, 7, `<g transform="translate(314 246)"><path d="M-9 0Q-10 -9 0 -10Q10 -9 9 0Q0 3 -9 0Z" fill="#fff" stroke="#8fa6ad" stroke-width="1"></path><path d="M-6 -9Q-7 -17 0 -18Q7 -17 6 -9Q0 -6 -6 -9Z" fill="#fff" stroke="#8fa6ad" stroke-width="1"></path><path d="M-2.500 -13.500h0M2 -13.500h0" stroke="#1e1a14" stroke-width="1.600" stroke-linecap="round"></path><path d="M0 -12L6 -11L0 -10.500Z" fill="#e58a3b"></path><path d="M-6 -9Q0 -6 6 -9" stroke="#c8553f" stroke-width="2.600" fill="none" stroke-linecap="round"></path></g>`)],
  // Mountain Greenhouse: the pass between the peaks, the glasshouse in the lee of them
  [X(76, 214, 34, peak(70, 214, 42, 62, 1)), X(104, 220, 20, peak(104, 222, 26, 36, 3)), X(192, 206, 26, peak(192, 208, 34, 54, 5)), X(212, 214, 10, peak(210, 214, 17, 26, 7)), X(82, 284, 38, glasshouse(82, 284)),
    ...([[42, 252, 0.6], [178, 226, 0.56], [214, 280, 0.66], [196, 292, 0.56], [146, 288, 0.6], [48, 300, 0.5]] as const).map(([x, y, k], i) => P(x, y, k, 120 + i)), X(170, 280, 8, rock(172, 282, 8, 13, "#b4b0a4"))],
  // the wild lands: hill after hill, woods and standing stones
  [X(80, 92, 34, peak(76, 100, 36, 42, 9, "#a3a691")), X(108, 104, 20, peak(112, 106, 24, 28, 11, "#a3a691")), ...([[214, 68, 0.5], [238, 72, 0.42], [290, 82, 0.46], [268, 74, 0.38], [312, 78, 0.4], [446, 66, 0.44], [470, 66, 0.36], [402, 60, 0.4], [424, 62, 0.36]] as const).map(([x, y, k], i) => T(x, y, k, 140 + i, WILD)), P(336, 76, 0.56, 160), P(488, 64, 0.5, 162), P(586, 90, 0.62, 163), P(374, 62, 0.44, 164), B(514, 103, 11, 167, WILD), B(538, 106, 8, 168, WILD), B(228, 109, 8, 169, WILD),
    X(306, 115, 6, rock(300, 115, 4, 15, "#aaa796") + `<path d="M306 116V105Q309 101 312 105V116ZM316 116V108Q318.500 105 321 108V116Z" fill="#aaa796" stroke="#5f5d50" stroke-width="1"></path>`)],
];

/** Small growth over the open ground, never on the trail. */
function cover(i: number): string {
  const e = EDGES[i], x0 = Math.min(...e.map((p) => p[0])) + 14, x1 = Math.max(...e.map((p) => p[0])) - 14, y0 = Math.min(...e.map((p) => p[1])) + 8, y1 = Math.max(...e.map((p) => p[1])) - 10;
  const busy = (x: number, y: number, r: number) => offTrail(x, y) < 7 + r || THINGS[i].some((t) => Math.hypot(t.x - x, (t.y - y) * 1.4) < t.r + r);
  const near = (c: string) => grass(x0, x1, () => y0, y1, i === 5 ? 34 : 20, 40 + i, c, (x, y) => busy(x, y, 1));
  if (i === 6) {
    // drifts: soft blue shadows in the snow
    let d = "";
    const r = rng(66);
    for (let k = 0; k < 26; k++) { const x = x0 + r() * (x1 - x0), y = y0 + 20 + r() * (y1 - y0 - 24), w = 7 + r() * 11; if (!busy(x, y, 4)) d += `M${n1(x - w)} ${n1(y)}Q${n1(x)} ${n1(y - w * 0.36)} ${n1(x + w)} ${n1(y)}`; }
    return `<path d="${d}" fill="none" stroke="#c2d3d9" stroke-width="2" stroke-linecap="round"></path>`;
  }
  let flowers = "";
  const r = rng(300 + i), many = [58, 12, 14, 0, 10, 8, 0, 6, 8][i], C = [["#f6d163", "#fbf1dc", "#ef9fa6", "#b9a2df"], ["#fbf1dc", "#f0a5b4"], ["#f6d163", "#fbf1dc"], ["#fbf1dc"], ["#e99ab4", "#fbf1dc"], ["#d8b8df", "#fbf1dc"], ["#fff"], ["#cdb6e6", "#fbf1dc"], ["#c9a5d8", "#f6d163"]][i];
  const spots: Pt[] = [];
  for (let k = 0; k < many * 3 && spots.length < many; k++) { const x = x0 + r() * (x1 - x0), y = y0 + 16 + r() * (y1 - y0 - 34); if (!busy(x, y, 3) && !busy(x, y - 9, 0)) spots.push([x, y]); }
  // each colour is one shape, since at this size a flower is five petals and a dot
  const petals = C.map(() => ""), hearts: string[] = [];
  let stems = "";
  spots.forEach(([x, y], k) => {
    const h = 6 + (k % 3), t = (k % 5) * 0.4;
    stems += `M${n1(x)} ${n1(y)}v${-h}`;
    for (let p = 0; p < 5; p++) { const a = t + p * 1.257, u = x + Math.cos(a) * 1.7, v = y - h + Math.sin(a) * 1.5; petals[k % C.length] += `M${n1(u - 1.3)} ${n1(v)}a1.300 1.200 0 1 0 2.600 0a1.300 1.200 0 1 0 -2.600 0`; }
    hearts.push(`M${n1(x)} ${n1(y - h)}h0`);
  });
  flowers = `<path d="${stems}" stroke="#5f8445" stroke-width="0.900"></path>` + petals.map((d, k) => `<path d="${d}" fill="${C[k]}" stroke="${deep(C[k], 0.42)}" stroke-width="0.350"></path>`).join("") + `<path d="${hearts.join("")}" stroke="#d99a34" stroke-width="1.500" stroke-linecap="round"></path>`;
  return near(GROUND[i]) + flowers;
}

/** The trail itself: worn earth, planks over the marsh, trodden snow in the hollow. */
function track(i: number): string {
  const p = stretch(i), d = lineOf(p), c = i === 6 ? "#cddbe0" : i === 7 ? "#d3c4a4" : EARTH;
  const base = `<path d="${d}" fill="none" stroke="${deep(c, 0.32)}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" opacity="0.7"></path><path d="${d}" fill="none" stroke="${c}" stroke-width="8.600" stroke-linecap="round" stroke-linejoin="round"></path>`;
  if (i !== 5) return base;
  let planks = "";
  for (let k = 1; k < p.length - 1; k += 1) { const [x0, y0] = p[k - 1], [x1, y1] = p[k + 1], l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l * 5.4, ny = (x1 - x0) / l * 5.4, [x, y] = p[k]; planks += `M${n1(x - nx)} ${n1(y - ny)}L${n1(x + nx)} ${n1(y + ny)}`; }
  return `<path d="${d}" fill="none" stroke="#5b4531" stroke-width="12" stroke-linecap="butt" opacity="0.8"></path><path d="${planks}" stroke="#c39d6e" stroke-width="3.500" stroke-linecap="butt"></path>`;
}

/** The ground of region i and everything on it. */
function region(i: number, style: WorldStyle = DEFAULT_STYLE): string {
  const d = SHAPES[i], c = GROUND[i], id = `ml-c${i}`;
  let land = `<path d="${d}" fill="${c}"></path>`;
  const r = rng(i * 11 + 3), e = EDGES[i], x0 = e[0][0], w = Math.max(...e.map((p) => p[0])) - x0, y0 = Math.min(...e.map((p) => p[1])), h = Math.max(...e.map((p) => p[1])) - y0;
  // broad washes of lighter and deeper ground, so it isn't one flat colour
  for (let k = 0; k < 5; k++) land += `<path d="${pool(x0 + w * (0.12 + r() * 0.76), y0 + h * (0.15 + r() * 0.7), w * (0.16 + r() * 0.12), h * (0.1 + r() * 0.08), i * 7 + k)}" fill="${k % 2 ? deep(c, 0.12) : mix(c, "#fff6cf", 0.3)}" opacity="0.5"></path>`;
  if (i === 1) land += hedge([[246, 392], [300, 386], [404, 390]], 11, 5, L);
  // the cliff: the land breaks off into rock, with the sea at its foot
  if (i === 4) {
    const top = "M756 128L748 160L754 190L746 214L752 246L742 272L750 300L744 336", rockC = "#c3ae86";
    land += `<path d="${top}H790V128Z" fill="${rockC}"></path><path d="M756 150l10 3M752 172l14 4M752 200l12 2M750 226l14 5M750 256l12 2M748 284l14 4M750 310l12 3M764 162l8 10M766 206l8 12M764 262l8 12" stroke="${deep(rockC, 0.38)}" stroke-width="1.300" stroke-linecap="round"></path><path d="${top}" fill="none" stroke="${deep(rockC, 0.5)}" stroke-width="1.800" stroke-linejoin="round"></path>`;
  }
  if (i === 8) land += `<path d="M150 118Q210 66 280 90T420 70T620 84V130H150Z" fill="${deep(c, 0.1)}" opacity="0.6"></path>`;
  const things = [...THINGS[i]].sort((a, b) => a.y - b.y).map((t) => (typeof t.svg === "string" ? t.svg : t.svg(style))).join("");
  return `<clipPath id="${id}"><path d="${d}"></path></clipPath><g clip-path="url(#${id})">${land}${cover(i)}</g><path d="${d}" fill="none" stroke="${deep(c, 0.5)}" stroke-width="1.300" opacity="0.75"></path>${track(i)}${things}`;
}

let art: string[] | null = null;
/** Each region as SVG markup, the wild lands last. They're the same every time, so they're drawn once, when the
 *  map first opens: all but the Meadow, where your cottage and its fence are painted as they are in your garden. */
export const regionArt = (style: WorldStyle = DEFAULT_STYLE) => { art ??= SHAPES.map((_, i) => region(i)); return style === DEFAULT_STYLE ? art : [region(0, style), ...art.slice(1)]; };

// ---------- between the regions ----------
const COAST: Pt[] = [[800, -20], [790, 60], [806, 116], [786, 160], [776, 210], [784, 262], [774, 312], [786, 352], [800, 392], [790, 450], [802, 510], [792, 566], [808, 612], [800, 690]];
const curve = (p: Pt[]) => lineOf(pathThrough(p.map(([x, y]) => [x, y, 1])).line.map(([x, y]) => [x, y]));
const RIVER = curve([[-12, 356], [34, 350], [110, 342], [200, 351], [300, 344], [400, 352], [500, 345], [600, 353], [690, 345], [752, 356], [800, 352]]);
const SEA = "#9fc3c6";

/** The river, the sea and what sails on it: these are on the map from the first day. */
const WATERS = `<path d="${RIVER}" fill="none" stroke="${deep(SEA, 0.4)}" stroke-width="14" stroke-linecap="round"></path><path d="${RIVER}" fill="none" stroke="${SEA}" stroke-width="11.500" stroke-linecap="round"></path>`
  + `<path d="${curve(COAST)}L880 690V-20Z" fill="${SEA}"></path><path d="${curve(COAST)}" fill="none" stroke="${deep(SEA, 0.42)}" stroke-width="1.500"></path><path d="${curve(COAST.map(([x, y]) => [x + 7, y]))}" fill="none" stroke="#e6f1ea" stroke-width="2.200" opacity="0.75"></path><path d="${curve(COAST.map(([x, y]) => [x + 13, y + 6]))}" fill="none" stroke="#e6f1ea" stroke-width="1.200" opacity="0.5" stroke-dasharray="16 9"></path>`
  + `<path d="M786 353L792 347V359Z" fill="${SEA}"></path>${ripples([[90, 344], [250, 347], [448, 349], [560, 349]], "#e6f1ea")}`
  + `<path d="${[[824, 60], [834, 128], [822, 200], [832, 330], [826, 400], [836, 560], [824, 622]].map(([x, y]) => `M${x} ${y}q4.500 -5 9 0t9 0`).join("")}" fill="none" stroke="${deep(SEA, 0.32)}" stroke-width="1.500" stroke-linecap="round"></path>`
  + `<g transform="translate(828 478)"><path d="M-14 0H14Q11 9 6 9H-7Q-12 8 -14 0Z" fill="#a8603f" stroke="#4d2f22" stroke-width="1.200" stroke-linejoin="round"></path><path d="M0 0V-32" stroke="#4d2f22" stroke-width="1.600"></path><path d="M2 -31Q16 -16 13 -4H2Z" fill="#fbf3e2" stroke="#4d2f22" stroke-width="1.100" stroke-linejoin="round"></path><path d="M-2 -27Q-11 -14 -11 -4H-2Z" fill="#eedcb6" stroke="#4d2f22" stroke-width="1.100" stroke-linejoin="round"></path><path d="M-19 11q5 -4 10 0t10 0t10 0t8 0" fill="none" stroke="#e6f1ea" stroke-width="1.800" stroke-linecap="round"></path></g>`;

/** The bridge from Bramble Wood over the river to the cliffs. */
const BRIDGE = `<g transform="translate(708 349)"><path d="M-11 -13V13H11V-13Z" fill="#c69a63" stroke="#5e4329" stroke-width="1.200"></path><path d="M-11 -8.500H11M-11 -4H11M-11 0.500H11M-11 5H11M-11 9.500H11" stroke="#5e4329" stroke-width="0.900"></path><path d="M-11 -15V15M11 -15V15" stroke="#5e4329" stroke-width="3.600" stroke-linecap="round"></path><path d="M-11 -15V15M11 -15V15" stroke="#e0bd86" stroke-width="1.800" stroke-linecap="round"></path></g>`;

/** Mist over a region you haven't reached. The next one along has less of it. */
export function mist(i: number, near: boolean): string {
  const e = EDGES[i], x0 = Math.min(...e.map((p) => p[0])), x1 = Math.max(...e.map((p) => p[0])), y0 = Math.min(...e.map((p) => p[1])), h = Math.max(...e.map((p) => p[1])) - y0, w = x1 - x0;
  const paper = lit({ cloud: "#f5ebd0", cloudShade: "#d6c39a" });
  const at: [number, number, number][] = near ? [[0.02, 0.3, 0.4], [0.62, 0.86, 0.38]] : [[-0.02, 0.34, 0.5], [0.5, 0.26, 0.46], [0.2, 0.62, 0.6], [0.56, 0.86, 0.46], [0.02, 0.9, 0.4]];
  // the wild lands are a long low strip: a bank of small clouds from end to end
  if (i === REGION_COUNT) at.splice(0, 9, ...([[0, 0.5, 0.2], [0.16, 0.9, 0.24], [0.24, 0.44, 0.2], [0.43, 0.86, 0.22], [0.5, 0.4, 0.2], [0.68, 0.94, 0.2], [0.76, 0.5, 0.2]] as [number, number, number][]).filter((_, k) => !near || k % 3 === 0));
  return at.map(([x, y, s], k) => `<g transform="translate(${n1(x0 + w * x)} ${n1(y0 + h * y)})">${cloud(w * s, i * 5 + k + 1, paper)}</g>`).join("");
}

// ---------- the painting ----------
/** The sheet of paper: a hand-torn edge. */
export const SHEET = "M14 18Q220 8 430 16T846 14Q852 200 846 330T848 642Q640 652 430 644T12 646Q6 460 12 330T14 18Z";
const DEFS = `<defs><filter id="mv-paper" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" seed="5" result="n"></feTurbulence><feColorMatrix in="n" values="0 0 0 0 0.45  0 0 0 0 0.36  0 0 0 0 0.24  0 0 0 0.16 0" result="g"></feColorMatrix><feComposite in="g" in2="SourceGraphic" operator="in" result="gg"></feComposite><feMerge><feMergeNode in="SourceGraphic"></feMergeNode><feMergeNode in="gg"></feMergeNode></feMerge></filter><filter id="mv-paint" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="3" seed="2" result="n"></feTurbulence><feColorMatrix in="n" type="matrix" values="0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0 0 0 0 1" result="m"></feColorMatrix><feComposite in="SourceGraphic" in2="m" operator="arithmetic" k1="0.34" k2="0.84" result="c"></feComposite><feComposite in="c" in2="SourceGraphic" operator="in"></feComposite></filter><radialGradient id="mv-vig" cx="50%" cy="50%" r="70%"><stop offset="0.6" stop-color="#6b4f2c" stop-opacity="0"></stop><stop offset="1" stop-color="#6b4f2c" stop-opacity="0.32"></stop></radialGradient><clipPath id="mv-clip"><path d="${SHEET}"></path></clipPath></defs>`;
const COMPASS = `<g transform="translate(694 74)"><circle r="25" fill="#f0e4c3" stroke="#7d6644" stroke-width="1.200"></circle><circle r="19.500" fill="none" stroke="#7d6644" stroke-width="0.800" stroke-dasharray="1 3"></circle><path d="M-29 0L0 4.500L29 0L0 -4.500Z" fill="#dcc896" stroke="#5a442a" stroke-width="1"></path><path d="M0 -30L5.500 0L0 30L-5.500 0Z" fill="#f6ecd0" stroke="#5a442a" stroke-width="1.200"></path><path d="M0 -30L5.500 0H-5.500Z" fill="#b8553a" stroke="#5a442a" stroke-width="1"></path><path d="M0 -30V30L5.500 0Z" fill="#3a2614" opacity="0.18"></path></g>`;
const FOLDS = [286, 573].map((x) => `<path d="M${x} 0V660" stroke="#fff8e6" stroke-width="2.500" opacity="0.26"></path><path d="M${x + 2} 0V660" stroke="#6b4f2c" stroke-width="1.600" opacity="0.1"></path>`).join("")
  + `<path d="M0 339H860" stroke="#fff8e6" stroke-width="2.500" opacity="0.22"></path><path d="M0 341H860" stroke="#6b4f2c" stroke-width="1.600" opacity="0.09"></path>`;
const pictures = new Map<string, string>();
const picture = (key: string, body: () => string) => {
  let src = pictures.get(key);
  if (!src) pictures.set(key, (src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${MAP_W} ${MAP_H}">${DEFS}<g clip-path="url(#mv-clip)">${body()}</g></svg>`)}`));
  return src;
};

const looks = (s: WorldStyle) => [s.fence, s.wall, s.roof, s.door].join("");

/** The whole painting for someone who has reached region `cur`, as an image address. Lands further on are a pencil
 *  sketch under mist; with `opening`, so is `cur` itself, ready for its colours to come in on top. */
export function landPicture(cur: number, opening = false, style: WorldStyle = DEFAULT_STYLE): string {
  const key = `${cur}${opening ? "o" : ""}${looks(style)}`, lands = pictures.has(key) ? [] : regionArt(style);
  const done = opening ? cur - 1 : cur;
  return picture(key, () => `<rect width="${MAP_W}" height="${MAP_H}" fill="#eadcb6" filter="url(#mv-paper)"></rect><g filter="url(#mv-paint)">${WATERS}</g>`
    + `<g style="filter: grayscale(1) sepia(0.5) brightness(1.12) contrast(0.8)" opacity="0.42">${lands.slice(done + 1).join("")}</g><g filter="url(#mv-paint)">${lands.slice(0, done + 1).join("")}</g>${BRIDGE}`
    + SHAPES.map((_, i) => (i > cur ? `<g opacity="${i === cur + 1 ? 0.8 : 0.9}">${mist(i, i === cur + 1)}</g>` : "")).join("")
    + `${COMPASS}${FOLDS}<rect width="${MAP_W}" height="${MAP_H}" fill="url(#mv-vig)"></rect>`);
}
/** Region `i` alone in its colours, to fade in over the sketch when it opens. */
export const openedPicture = (i: number, style: WorldStyle = DEFAULT_STYLE) => picture(`+${i}${looks(style)}`, () => `<g filter="url(#mv-paint)">${regionArt(style)[i]}</g>`);
