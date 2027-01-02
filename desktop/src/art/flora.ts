// Flora: the garden's plants, drawn like a gouache picture book. Each species is a recipe (a head,
// a habit and a leaf, plus a few numbers) and each grown plant gets one of the species' colourways
// and a little variation of its own from its id, so no two plants are quite alike.
//
// Painting rules: warm brown ink outlines; petals shaded base to tip with a gradient, lit on the
// upper left and in shade on the lower right; flat leaves with a midrib; big heads and full clumps
// so a plant still reads as a spot of colour when it is small on screen. Soil sits at (0, 0).

import { onLeaves } from "./looks";

export type Head =
  | "daisy" | "cosmos" | "zinnia" | "sunflower" | "anemone" | "poppy" | "camellia" | "rose" | "peony"
  | "pompom" | "star" | "pansy" | "blossom" | "ball" | "umbel" | "mophead" | "thistle" | "seaholly"
  | "tulip" | "bell" | "snowdrop" | "fuchsia" | "trumpet" | "lily" | "iris" | "orchid" | "lotus"
  | "waterlily" | "passion" | "gentian" | "hellebore" | "edelweiss" | "heart" | "cattail" | "sundew"
  | "pitcher" | "pea" | "tube" | "tiny" | "berry" | "cone" | "plume" | "fruit" | "magnolia" | "protea" | "bird" | "cyclamen" | "hibiscus" | "primula" | "globe" | "whorls" | "lantern";
export type Habit = "spray" | "mound" | "spike" | "single" | "arch" | "bush" | "tree" | "rosette" | "pond" | "grass" | "fern" | "herb" | "cane" | "pine" | "tubes";
export type Leaf = "lance" | "strap" | "round" | "heart" | "lobed" | "needle" | "blade" | "pad" | "small" | "fern" | "fleshy" | "holly" | "trefoil";
export type PetalShape = "round" | "oval" | "point" | "strap" | "notch" | "tooth" | "frill";

export interface Recipe {
  key?: string; // the species' key
  head: Head;
  habit: Habit;
  leaf: Leaf;
  h: number; // grown height, soil to top
  heads?: number; // flower heads (or spikes, or crowns' blossoms)
  s?: number; // head radius
  n?: number; // petal count
  shape?: PetalShape;
  layers?: number;
  green?: string; // leaf colour if not the usual green
  w?: number; // spread (half width) of the clump
  form?: "dome" | "wide" | "upright"; // shrubs and trees
  bark?: string;
  own?: Own; // drawn by its own function instead of its habit
}

export interface Colourway {
  key: string;
  name: string;
  tier: 0 | 1 | 2; // 0 common, 1 uncommon, 2 rare
  p: string; // petal
  t?: string; // petal tip (defaults to a lighter petal)
  e?: string; // eye: petal base / face (defaults to a deeper petal)
  c?: string; // centre
  leaf?: string; // leaves, when this colour changes those too
}

export interface Look {
  recipe: Recipe;
  cw: Colourway;
  stage: number; // 0 seed .. 4 grown
  seed: number; // per plant variation
  trait?: string | null;
  golden?: boolean;
  budGreen?: boolean; // buds of a plant whose colour isn't known yet stay green
}

export const INK = "#2B2118";
const STEM = "#5F8240";
const GREEN = "#74A044";
const SUCC = "#8AB48A";

// ---------- small helpers ----------
export function rng(seed: number) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
export function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(c + (amt < 0 ? c * amt : (255 - c) * amt))));
  return "#" + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => f(c).toString(16).padStart(2, "0")).join("");
}
export function mix(a: string, b: string, t: number): string {
  const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16);
  const c = (s: number) => Math.round(((x >> s) & 255) * (1 - t) + ((y >> s) & 255) * t);
  return "#" + [c(16), c(8), c(0)].map((v) => v.toString(16).padStart(2, "0")).join("");
}
const f1 = (v: number) => (Math.round(v * 10) / 10).toString();
const P = (pts: number[]) => pts.map(f1).join(" ");
const GA = 137.508;

// how much light a part facing this way gets (0 = up, clockwise, degrees); light from the upper left
const lightAt = (a: number) => Math.cos(((a + 45) * Math.PI) / 180);
const toneOf = (a: number): "l" | "m" | "d" => { const k = lightAt(a); return k > 0.3 ? "l" : k < -0.35 ? "d" : "m"; };

// ---------- painting context ----------
class Ctx {
  defs = new Map<string, string>();
  r: () => number;
  ink: string;
  frost: boolean;
  constructor(public look: Look, public cw: Colourway, public green: string) {
    this.r = rng(look.seed * 7 + 3);
    this.frost = look.trait === "frost";
    this.ink = INK;
  }
  ext = 0; // how far the drawing reaches sideways from the stem (for keeping clear of neighbours)
  reach(x: number, r: number) { this.ext = Math.max(this.ext, Math.abs(x) + r); }
  get trait() { return this.look.trait ?? null; }
  // petal outlines are a deep shade of the petal mixed with ink, so small flowers keep their colour
  stroke(w = 1) { return this.frost ? `stroke="#F4FAFF" stroke-width="${w * 1.4}"` : `stroke="${mix(this.ink, shade(this.cw.e ?? this.cw.p, -0.5), 0.45)}" stroke-width="${w * 0.9}"`; }
  ln(w = 1) { return `stroke="${this.ink}" stroke-width="${w}"`; }
  // a base-to-tip gradient for petals of this colourway, in light (l), middle (m) or shade (d)
  pet(tone: "l" | "m" | "d", cw: { p: string; t?: string; e?: string } = this.cw, down = false): string {
    const k = tone === "l" ? 0.12 : tone === "d" ? -0.16 : 0;
    const adj = (c: string) => (k > 0 ? shade(c, k) : k < 0 ? shade(c, k) : c);
    const tip = cw.t ?? shade(cw.p, 0.28);
    const eye = cw.e ?? shade(cw.p, -0.22);
    const id = `fl${hashStr(cw.p + tip + eye + tone + (down ? 1 : 0)).toString(36)}`;
    if (!this.defs.has(id)) {
      const [y1, y2] = down ? [0, 1] : [1, 0];
      this.defs.set(id, `<linearGradient id="${id}" x1="0.5" y1="${y1}" x2="0.5" y2="${y2}"><stop offset="0" stop-color="${adj(eye)}"></stop><stop offset="0.4" stop-color="${adj(cw.p)}"></stop><stop offset="1" stop-color="${adj(tip)}"></stop></linearGradient>`);
    }
    return `url(#${id})`;
  }
  leafFill(tone: "l" | "m" | "d", g = this.green): string {
    const k = tone === "l" ? 0.06 : tone === "d" ? -0.2 : -0.06;
    const base = shade(g, k);
    const id = `lf${hashStr(base).toString(36)}`;
    if (!this.defs.has(id)) this.defs.set(id, `<linearGradient id="${id}" x1="0.5" y1="1" x2="0.5" y2="0"><stop offset="0" stop-color="${shade(base, -0.22)}"></stop><stop offset="1" stop-color="${shade(base, 0.08)}"></stop></linearGradient>`);
    return `url(#${id})`;
  }
  disc(r: number, c: string): string {
    const id = `dc${hashStr(c).toString(36)}`;
    if (!this.defs.has(id)) this.defs.set(id, `<radialGradient id="${id}" cx="0.38" cy="0.35" r="0.75"><stop offset="0" stop-color="${shade(c, 0.3)}"></stop><stop offset="0.6" stop-color="${c}"></stop><stop offset="1" stop-color="${shade(c, -0.3)}"></stop></radialGradient>`);
    return `url(#${id})`;
  }
}

// ---------- petals and leaves (drawn upright: base at (0, 0), tip at (0, -len)) ----------
export function petalPath(len: number, w: number, shape: PetalShape): string {
  const L = -len;
  switch (shape) {
    case "round":
      return `M0 0 C${P([w * 0.7, L * 0.08, w * 1.2, L * 0.55, w * 0.75, L * 0.9])} Q${P([0, L * 1.06, -w * 0.75, L * 0.9])} C${P([-w * 1.2, L * 0.55, -w * 0.7, L * 0.08, 0, 0])}Z`;
    case "oval":
      return `M0 0 C${P([w * 1.05, L * 0.18, w * 1.05, L * 0.86, 0, L])} C${P([-w * 1.05, L * 0.86, -w * 1.05, L * 0.18, 0, 0])}Z`;
    case "point":
      return `M0 0 C${P([w * 1.15, L * 0.28, w * 0.7, L * 0.74, 0, L])} C${P([-w * 0.7, L * 0.74, -w * 1.15, L * 0.28, 0, 0])}Z`;
    case "strap":
      return `M0 0 C${P([w * 0.9, 0, w * 1.0, L * 0.75, w * 0.6, L * 0.95])} Q${P([0, L * 1.05, -w * 0.6, L * 0.95])} C${P([-w * 1.0, L * 0.75, -w * 0.9, 0, 0, 0])}Z`;
    case "notch":
      return `M0 0 C${P([w * 1.1, L * 0.25, w * 1.15, L * 0.8, w * 0.55, L])} Q${P([w * 0.15, L * 1.0, 0, L * 0.86])} Q${P([-w * 0.15, L * 1.0, -w * 0.55, L])} C${P([-w * 1.15, L * 0.8, -w * 1.1, L * 0.25, 0, 0])}Z`;
    case "tooth":
      return `M0 0 C${P([w * 1.1, L * 0.25, w * 1.1, L * 0.75, w * 0.85, L * 0.92])} L${P([w * 0.5, L * 1.0, w * 0.3, L * 0.92, 0, L * 1.02, -w * 0.3, L * 0.92, -w * 0.5, L * 1.0, -w * 0.85, L * 0.92])} C${P([-w * 1.1, L * 0.75, -w * 1.1, L * 0.25, 0, 0])}Z`;
    case "frill":
      return `M0 0 C${P([w * 1.1, L * 0.2, w * 1.25, L * 0.62, w * 0.95, L * 0.8])} Q${P([w * 0.95, L * 0.98, w * 0.5, L * 0.95])} Q${P([w * 0.28, L * 1.08, 0, L * 0.97])} Q${P([-w * 0.28, L * 1.08, -w * 0.5, L * 0.95])} Q${P([-w * 0.95, L * 0.98, -w * 0.95, L * 0.8])} C${P([-w * 1.25, L * 0.62, -w * 1.1, L * 0.2, 0, 0])}Z`;
  }
}

function leafPath(len: number, w: number, kind: Leaf): string {
  const L = -len;
  switch (kind) {
    case "round":
      return `M0 0 C${P([w * 1.3, L * 0.05, w * 1.25, L * 0.95, 0, L])} C${P([-w * 1.25, L * 0.95, -w * 1.3, L * 0.05, 0, 0])}Z`;
    case "heart":
      return `M0 ${f1(L * 0.12)} C${P([w * 0.6, L * -0.12, w * 1.3, L * 0.2, w * 0.9, L * 0.6])} Q${P([w * 0.5, L * 0.95, 0, L])} Q${P([-w * 0.5, L * 0.95, -w * 0.9, L * 0.6])} C${P([-w * 1.3, L * 0.2, -w * 0.6, L * -0.12, 0, L * 0.12])}Z`;
    case "lobed":
      return `M0 0 C${P([w * 0.5, L * 0.1, w * 1.2, L * 0.15, w * 1.1, L * 0.45])} Q${P([w * 0.75, L * 0.5, w * 0.8, L * 0.7])} Q${P([w * 0.45, L * 0.72, 0, L])} Q${P([-w * 0.45, L * 0.72, -w * 0.8, L * 0.7])} Q${P([-w * 0.75, L * 0.5, -w * 1.1, L * 0.45])} C${P([-w * 1.2, L * 0.15, -w * 0.5, L * 0.1, 0, 0])}Z`;
    case "strap":
    case "blade":
      return `M${f1(-w * 0.5)} 0 C${P([-w * 0.6, L * 0.5, -w * 0.2, L * 0.85, 0, L])} C${P([w * 0.2, L * 0.85, w * 0.6, L * 0.5, w * 0.5, 0])}Z`;
    case "needle":
      return `M0 0 L${P([w * 0.3, L * 0.5, 0, L, -w * 0.3, L * 0.5])}Z`;
    case "trefoil": {
      // three heart-shaped leaflets on a short stalk, notch at the outer end
      const r = w * 0.55, cy = L * 0.7;
      const lf = (deg: number) => {
        const t = (deg * Math.PI) / 180, co = Math.cos(t), si = Math.sin(t);
        const q = (u: number, v: number) => `${f1(u * co + v * si)} ${f1(cy + u * si - v * co)}`;
        return `M${q(0, 0)} C${q(r * 0.75, r * 0.1)} ${q(r * 0.95, r * 0.95)} ${q(r * 0.4, r * 1.08)} Q${q(r * 0.12, r * 1.1)} ${q(0, r * 0.82)} Q${q(-r * 0.12, r * 1.1)} ${q(-r * 0.4, r * 1.08)} C${q(-r * 0.95, r * 0.95)} ${q(-r * 0.75, r * 0.1)} ${q(0, 0)}Z `;
      };
      return `M${f1(-w * 0.06)} 0 L${f1(-w * 0.06)} ${f1(cy)} L${f1(w * 0.06)} ${f1(cy)} L${f1(w * 0.06)} 0Z ` + lf(-105) + lf(0) + lf(105);
    }
    case "holly":
      return `M0 0 L${P([w * 0.9, L * 0.12, w * 0.7, L * 0.3, w * 1.15, L * 0.42, w * 0.75, L * 0.56, w * 0.95, L * 0.72, w * 0.45, L * 0.8, 0, L, -w * 0.45, L * 0.8, -w * 0.95, L * 0.72, -w * 0.75, L * 0.56, -w * 1.15, L * 0.42, -w * 0.7, L * 0.3, -w * 0.9, L * 0.12])}Z`;
    case "fleshy":
      return `M0 0 C${P([w * 1.2, L * 0.2, w * 1.1, L * 0.8, 0, L])} C${P([-w * 1.1, L * 0.8, -w * 1.2, L * 0.2, 0, 0])}Z`;
    case "lance":
    case "small":
    case "fern":
    case "pad":
    default:
      return `M0 0 C${P([w * 1.2, L * 0.25, w * 0.85, L * 0.75, 0, L])} C${P([-w * 0.85, L * 0.75, -w * 1.2, L * 0.25, 0, 0])}Z`;
  }
}

/** One leaf at (x, y), pointing at angle a (0 up, clockwise), with a midrib. */
function leaf(c: Ctx, x: number, y: number, a: number, len: number, w: number, kind: Leaf = "lance", g?: string, soft = false): string {
  const t = toneOf(a);
  const fill = c.leafFill(t, g ?? c.green);
  c.reach(x, len);
  const rib = kind === "blade" || kind === "needle" || kind === "fleshy" || kind === "trefoil" ? "" : `<path d="M0 ${f1(-len * 0.08)} Q${f1(w * 0.12)} ${f1(-len * 0.5)} 0 ${f1(-len * 0.88)}" stroke="${shade(g ?? c.green, -0.38)}" stroke-width="0.7" fill="none" opacity="0.75"></path>`;
  const line = soft ? `stroke="${shade(g ?? c.green, -0.55)}" stroke-width="0.6"` : c.ln(0.9);
  return `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(a)})"><path d="${leafPath(len, w, kind)}" fill="${fill}" ${line}></path>${rib}</g>`;
}

function stem(c: Ctx, x0: number, y0: number, x1: number, y1: number, bend = 0, w = 1.6, col = STEM): string {
  const mx = (x0 + x1) / 2 + bend, my = (y0 + y1) / 2;
  return `<path d="M${P([x0, y0])} Q${P([mx, my, x1, y1])}" stroke="${INK}" stroke-width="${f1(w + 1.1)}" fill="none" stroke-linecap="round"></path><path d="M${P([x0, y0])} Q${P([mx, my, x1, y1])}" stroke="${col}" stroke-width="${f1(w)}" fill="none" stroke-linecap="round"></path>`;
}

// ---------- traits that change petals ----------
function petalShapeFor(c: Ctx, s: PetalShape): PetalShape { return c.trait === "ruffled" ? "frill" : s; }
function petalExtras(c: Ctx, len: number, w: number): string {
  const p = c.cw.p;
  if (c.trait === "striped") return `<path d="M0 ${f1(-len * 0.1)} L0 ${f1(-len * 0.88)}" stroke="${mix(p, "#FFFFFF", 0.78)}" stroke-width="${f1(Math.max(1, w * 0.5))}" stroke-linecap="round" opacity="0.95"></path>`;
  if (c.trait === "speckled") return `<g fill="${shade(c.cw.e ?? p, -0.55)}"><circle cx="${f1(-w * 0.35)}" cy="${f1(-len * 0.3)}" r="${f1(Math.max(0.8, w * 0.16))}"></circle><circle cx="${f1(w * 0.3)}" cy="${f1(-len * 0.45)}" r="${f1(Math.max(0.75, w * 0.15))}"></circle><circle cx="0" cy="${f1(-len * 0.2)}" r="${f1(Math.max(0.7, w * 0.14))}"></circle><circle cx="${f1(-w * 0.1)}" cy="${f1(-len * 0.62)}" r="${f1(Math.max(0.7, w * 0.13))}"></circle></g>`;
  return "";
}

/** A ring of n petals around (0, 0), each starting r0 from the centre. */
function ring(c: Ctx, n: number, len: number, w: number, shape: PetalShape, opts: { r0?: number; rot?: number; cw?: Colourway; skipBack?: boolean; jitter?: number } = {}): string {
  const r0 = opts.r0 ?? 0, rot = opts.rot ?? 0;
  const sh = petalShapeFor(c, shape);
  const curl = c.trait === "curled" ? 28 : 0;
  let out = "";
  const order = [...Array(n).keys()].sort((a, b) => lightAt(rot + (360 / n) * a) - lightAt(rot + (360 / n) * b));
  for (const i of order) {
    const a = rot + (360 / n) * i + (opts.jitter ? (c.r() - 0.5) * opts.jitter : 0);
    const ll = len * (opts.jitter ? 0.92 + c.r() * 0.16 : 1);
    const fill = c.pet(toneOf(a), opts.cw ?? c.cw);
    out += `<g transform="rotate(${f1(a)}) translate(0 ${f1(-r0)}) rotate(${curl})"><path d="${petalPath(ll, w, sh)}" fill="${fill}" ${c.stroke(0.9)}></path>${petalExtras(c, ll, w)}</g>`;
  }
  return out;
}

function seedDisc(c: Ctx, r: number, col: string, dots = true): string {
  let s = `<circle r="${f1(r)}" fill="${c.disc(r, col)}" ${c.ln(0.9)}></circle>`;
  if (dots && r > 2.4) {
    const n = Math.min(26, Math.round(r * r * 0.55));
    s += `<g fill="${shade(col, -0.45)}" opacity="0.8">`;
    for (let i = 1; i <= n; i++) {
      const rr = r * 0.82 * Math.sqrt(i / n), a = (i * GA * Math.PI) / 180;
      s += `<circle cx="${f1(Math.cos(a) * rr)}" cy="${f1(Math.sin(a) * rr)}" r="${f1(Math.max(0.35, r * 0.07))}"></circle>`;
    }
    s += `</g><path d="M${f1(-r * 0.5)} ${f1(-r * 0.35)} q${f1(r * 0.3)} ${f1(-r * 0.3)} ${f1(r * 0.7)} ${f1(-r * 0.2)}" stroke="#FFF6DC" stroke-width="0.8" fill="none" opacity="0.55" stroke-linecap="round"></path>`;
  }
  return s;
}

function stamens(c: Ctx, r: number, n: number, col: string, anther: string): string {
  let s = "";
  for (let i = 0; i < n; i++) {
    const a = (360 / n) * i * (Math.PI / 180), x = Math.cos(a) * r, y = Math.sin(a) * r;
    s += `<path d="M0 0 L${f1(x)} ${f1(y)}" stroke="${col}" stroke-width="0.6"></path><circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(Math.max(0.6, r * 0.16))}" fill="${anther}" stroke="${INK}" stroke-width="0.4"></circle>`;
  }
  return s;
}

const centreOf = (c: Ctx, dflt = "#E3B341") => (c.look.golden ? "#E8B830" : c.cw.c ?? dflt);

// ---------- heads ----------
/** The green collar under a winter aconite: the half behind the flower, or the half in front. */
function ruff(c: Ctx, s: number, back: boolean): string {
  let d = "";
  for (const a of back ? [-88, -64, 64, 88] : [-108, -132, -158, 158, 132, 108]) d += leafAt(0, s * 0.45, a, s * (back ? 1.5 : Math.abs(a) > 140 ? 0.85 : 1.3), s * 0.33, 0.75);
  return `<path d="${d}" fill="${c.leafFill(back ? "d" : "l")}" stroke="${shade(c.green, -0.62)}" stroke-width="0.75" stroke-linejoin="round"></path>`;
}
// Each head is drawn around (0, 0) at radius s. `face` heads look up at you a little (squashed).
type HeadFn = (c: Ctx, s: number, r: Recipe) => string;

const HEADS: Record<Head, HeadFn> = {
  daisy: (c, s, r) => {
    const n = r.n ?? 16;
    let g = ring(c, n, s, Math.max(1.1, s * (r.shape === "point" ? 0.2 : 0.16)), r.shape ?? "strap", { r0: s * 0.12, jitter: 6 });
    if ((r.layers ?? 1) > 1 || c.trait === "double") g = ring(c, n, s * 0.92, s * 0.15, r.shape ?? "strap", { rot: 180 / n, r0: s * 0.1 }) + g;
    return g + seedDisc(c, s * 0.32, centreOf(c));
  },
  cosmos: (c, s, r) => ring(c, r.n ?? 8, s, s * 0.36, r.shape ?? "tooth", { jitter: 8 }) + (c.trait === "double" ? ring(c, 6, s * 0.6, s * 0.28, "tooth", { rot: 20 }) : "") + seedDisc(c, s * 0.22, centreOf(c)),
  zinnia: (c, s, r) => {
    const n = r.n ?? 12;
    let g = "";
    for (let k = 0; k < (r.layers ?? 3); k++) g += ring(c, n - k * 2, s * (1 - k * 0.24), s * (0.24 - k * 0.03), r.shape ?? "round", { rot: k * 15 });
    g += `<circle r="${f1(s * 0.2)}" fill="${shade(c.cw.p, -0.45)}" ${c.ln(0.8)}></circle>`;
    for (let i = 0; i < 7; i++) { const a = i * 51.4 * Math.PI / 180; g += `<circle cx="${f1(Math.cos(a) * s * 0.2)}" cy="${f1(Math.sin(a) * s * 0.2)}" r="${f1(s * 0.06)}" fill="${centreOf(c)}"></circle>`; }
    return g;
  },
  sunflower: (c, s, r) => ring(c, r.n ?? 18, s, s * 0.17, "point", { rot: 10, r0: s * 0.3 }) + ring(c, r.n ?? 18, s * 0.95, s * 0.17, "point", { r0: s * 0.3, jitter: 6 }) + seedDisc(c, s * 0.46, c.look.golden ? "#B8862A" : c.cw.c ?? "#5A3A22"),
  anemone: (c, s, r) => ring(c, r.n ?? 6, s, s * 0.5, r.shape ?? "round", { jitter: 10 }) + (c.trait === "double" ? ring(c, 5, s * 0.66, s * 0.36, "round", { rot: 30 }) : "") + `<circle r="${f1(s * 0.3)}" fill="${c.look.golden ? "#E8B830" : c.cw.c ?? "#22202A"}" ${c.ln(0.6)}></circle>` + stamens(c, s * 0.42, 12, "#22202A", "#22202A") + `<circle r="${f1(s * 0.2)}" fill="${shade(c.cw.c ?? "#22202A", 0.15)}"></circle>`,
  poppy: (c, s, r) => {
    const g = ring(c, r.n ?? 4, s, s * 0.66, "frill", { rot: 45, jitter: 14 }) + ring(c, 4, s * 0.8, s * 0.5, "frill", { rot: 0 });
    return g + stamens(c, s * 0.36, 14, INK, "#2A2418") + `<circle r="${f1(s * 0.2)}" fill="${c.look.golden ? "#E8B830" : c.cw.c ?? "#9DB06A"}" ${c.ln(0.7)}></circle><path d="M${f1(-s * 0.18)} 0 H${f1(s * 0.18)} M0 ${f1(-s * 0.18)} V${f1(s * 0.18)}" stroke="${INK}" stroke-width="0.5"></path>`;
  },
  camellia: (c, s, r) => ring(c, r.n ?? 7, s, s * 0.5, r.shape ?? "round", { jitter: 10 }) + ring(c, 6, s * 0.72, s * 0.42, r.shape ?? "round", { rot: 25, jitter: 10 }) + ring(c, 5, s * 0.42, s * 0.3, "round", { rot: 10 }) + `<g fill="${centreOf(c)}" stroke="${INK}" stroke-width="0.4"><circle r="${f1(s * 0.12)}"></circle><circle cx="${f1(s * 0.12)}" cy="${f1(-s * 0.05)}" r="${f1(s * 0.07)}"></circle><circle cx="${f1(-s * 0.1)}" cy="${f1(s * 0.08)}" r="${f1(s * 0.07)}"></circle></g>`,
  rose: (c, s) => {
    let g = ring(c, 5, s, s * 0.62, "round", { jitter: 12 });
    g += `<circle r="${f1(s * 0.6)}" fill="${c.pet("m")}" ${c.stroke(0.9)}></circle>`;
    // the swirl of inner petals
    const d = shade(c.cw.e ?? c.cw.p, -0.28);
    g += `<path d="M${f1(s * 0.05)} ${f1(-s * 0.08)} c${P([s * 0.2, -s * 0.05, s * 0.2, s * 0.25, -s * 0.05, s * 0.25])} c${P([-s * 0.3, 0, -s * 0.35, -s * 0.38, -s * 0.02, -s * 0.45])} c${P([s * 0.38, -s * 0.06, s * 0.55, s * 0.32, s * 0.3, s * 0.58])}" stroke="${d}" stroke-width="${f1(Math.max(0.8, s * 0.09))}" fill="none" stroke-linecap="round"></path>`;
    g += `<path d="M${f1(-s * 0.45)} ${f1(-s * 0.2)} q${P([s * 0.1, -s * 0.3, s * 0.4, -s * 0.32])}" stroke="#FFF6EC" stroke-width="${f1(Math.max(0.6, s * 0.06))}" fill="none" opacity="0.5" stroke-linecap="round"></path>`;
    return g;
  },
  peony: (c, s) => {
    let g = ring(c, 8, s, s * 0.45, "frill", { jitter: 16 });
    const n = 11;
    for (let i = 0; i < n; i++) {
      const a = i * GA, rr = s * 0.55 * Math.sqrt((n - i) / n);
      const x = Math.cos((a * Math.PI) / 180) * rr, y = Math.sin((a * Math.PI) / 180) * rr * 0.8;
      g += `<g transform="translate(${f1(x)} ${f1(y + s * 0.18)}) rotate(${f1(a % 50 - 25)})"><path d="${petalPath(s * 0.42, s * 0.3, "frill")}" fill="${c.pet(toneOf(a))}" ${c.stroke(0.8)}></path></g>`;
    }
    return g;
  },
  pompom: (c, s) => {
    // a dahlia ball: rings of little cupped petals
    let g = `<circle r="${f1(s)}" fill="${c.pet("d")}" ${c.stroke(0.9)}></circle>`;
    const rings = [[1, 11, 0.24], [0.74, 9, 0.22], [0.48, 7, 0.2], [0.22, 4, 0.18]];
    for (const [rf, n, pr] of rings) {
      for (let i = 0; i < n; i++) {
        const a = (360 / n) * i + rf * 40, rad = (a * Math.PI) / 180, x = Math.sin(rad) * s * rf * 0.82, y = -Math.cos(rad) * s * rf * 0.82;
        const R = s * pr;
        g += `<g transform="translate(${f1(x)} ${f1(y)})"><circle r="${f1(R)}" fill="${c.pet(toneOf(a))}" ${c.stroke(0.6)}></circle><path d="M${f1(-R * 0.55)} ${f1(-R * 0.1)} Q0 ${f1(R * 0.6)} ${f1(R * 0.55)} ${f1(-R * 0.1)}" stroke="${shade(c.cw.p, -0.35)}" stroke-width="0.6" fill="none"></path></g>`;
      }
    }
    return g;
  },
  star: (c, s, r) => ring(c, r.n ?? 5, s, s * 0.34, r.shape ?? "point", { jitter: 6 }) + (c.trait === "double" ? ring(c, r.n ?? 5, s * 0.62, s * 0.24, r.shape ?? "point", { rot: 180 / (r.n ?? 5) }) : "") + `<circle r="${f1(s * 0.18)}" fill="${centreOf(c)}" ${c.ln(0.6)}></circle>` + stamens(c, s * 0.3, 6, shade(centreOf(c), -0.3), centreOf(c)),
  pansy: (c, s) => {
    const sh = petalShapeFor(c, "round");
    const back = c.cw.t ?? c.cw.p;
    const pt = (a: number, len: number, w: number, cw: { p: string; t?: string; e?: string }) => `<g transform="rotate(${a})"><path d="${petalPath(len, w, sh)}" fill="${c.pet(toneOf(a), cw)}" ${c.stroke(0.9)}></path>${petalExtras(c, len, w)}</g>`;
    const face = { p: c.cw.p, t: shade(c.cw.p, 0.15), e: c.cw.e ?? shade(c.cw.p, -0.5) };
    let g = pt(-28, s * 1.0, s * 0.56, { p: back, t: shade(back, 0.2), e: shade(back, -0.1) }) + pt(28, s * 1.0, s * 0.56, { p: back, t: shade(back, 0.2), e: shade(back, -0.1) });
    g += pt(-105, s * 0.85, s * 0.5, face) + pt(105, s * 0.85, s * 0.5, face) + pt(180, s * 0.95, s * 0.66, face);
    const e = c.cw.e ?? shade(c.cw.p, -0.55);
    g += `<g stroke="${e}" stroke-width="0.7" stroke-linecap="round" opacity="0.9"><path d="M0 ${f1(s * 0.15)} L0 ${f1(s * 0.55)} M${f1(-s * 0.1)} ${f1(s * 0.14)} L${f1(-s * 0.3)} ${f1(s * 0.5)} M${f1(s * 0.1)} ${f1(s * 0.14)} L${f1(s * 0.3)} ${f1(s * 0.5)} M${f1(-s * 0.15)} 0 L${f1(-s * 0.55)} ${f1(s * 0.08)} M${f1(s * 0.15)} 0 L${f1(s * 0.55)} ${f1(s * 0.08)}"></path></g>`;
    return g + `<circle cy="${f1(s * 0.04)}" r="${f1(s * 0.13)}" fill="${centreOf(c, "#F2C94C")}" ${c.ln(0.5)}></circle>`;
  },
  blossom: (c, s, r) => ring(c, r.n ?? 5, s, s * 0.52, r.shape ?? "notch", { jitter: 8 }) + (c.trait === "double" ? ring(c, 5, s * 0.6, s * 0.36, "notch", { rot: 36 }) : "") + stamens(c, s * 0.38, 8, shade(centreOf(c), -0.2), centreOf(c)) + `<circle r="${f1(s * 0.15)}" fill="${shade(centreOf(c), 0.1)}"></circle>`,
  ball: (c, s) => {
    let g = `<circle r="${f1(s)}" fill="${c.pet("d")}" ${c.stroke(0.9)}></circle>`;
    const n = 22;
    for (let i = 1; i <= n; i++) {
      const rr = s * 0.86 * Math.sqrt(i / n), a = (i * GA * Math.PI) / 180, x = Math.cos(a) * rr, y = Math.sin(a) * rr;
      const tone = toneOf((Math.atan2(x, -y) * 180) / Math.PI);
      const sc = s * 0.16 * (1 - (rr / s) * 0.3);
      g += `<g transform="translate(${f1(x)} ${f1(y)})">${[0, 72, 144, 216, 288].map((b) => `<ellipse cy="${f1(-sc)}" rx="${f1(sc * 0.45)}" ry="${f1(sc)}" transform="rotate(${b + i * 11})" fill="${c.pet(tone)}"></ellipse>`).join("")}</g>`;
    }
    return g;
  },
  umbel: (c, s) => {
    // a flat-topped dome of tiny flowers
    let g = `<path d="M${f1(-s)} ${f1(s * 0.15)} Q0 ${f1(-s * 0.9)} ${f1(s)} ${f1(s * 0.15)} Q0 ${f1(s * 0.4)} ${f1(-s)} ${f1(s * 0.15)}Z" fill="${c.pet("d")}" ${c.stroke(0.9)}></path>`;
    for (let i = 0; i < 16; i++) {
      const x = (c.r() * 2 - 1) * s * 0.85, top = -s * 0.55 * (1 - (x / s) ** 2) + s * 0.1, y = top + c.r() * s * 0.35;
      g += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(s * 0.16)}" fill="${c.pet(x < 0 ? "l" : "m")}" ${c.stroke(0.5)}></circle><circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(s * 0.05)}" fill="${centreOf(c, shade(c.cw.p, -0.3))}"></circle>`;
    }
    return g;
  },
  mophead: (c, s) => {
    let g = `<circle r="${f1(s)}" fill="${c.pet("d")}" ${c.stroke(0.9)}></circle>`;
    const n = 15;
    for (let i = 1; i <= n; i++) {
      const rr = s * 0.78 * Math.sqrt(i / n), a = (i * GA * Math.PI) / 180, x = Math.cos(a) * rr, y = Math.sin(a) * rr;
      const tone = toneOf((Math.atan2(x, -y) * 180) / Math.PI);
      const k = s * 0.24;
      g += `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${i * 23})">${[0, 90, 180, 270].map((b) => `<path d="${petalPath(k, k * 0.62, "round")}" transform="rotate(${b})" fill="${c.pet(tone)}" stroke="${INK}" stroke-width="0.45"></path>`).join("")}<circle r="${f1(k * 0.18)}" fill="${shade(c.cw.p, -0.4)}"></circle></g>`;
    }
    return g;
  },
  thistle: (c, s) => {
    const g = c.green;
    let o = "";
    for (let i = -6; i <= 6; i++) { const a = i * 9; o += `<path d="M0 ${f1(-s * 0.1)} L${f1(Math.sin(a * Math.PI / 180) * s * 1.05)} ${f1(-s * 0.1 - Math.cos(a * Math.PI / 180) * s * 1.05)}" stroke="${c.pet(toneOf(a))}" stroke-width="${f1(s * 0.13)}" stroke-linecap="round"></path>`; }
    o = `<g>${o}</g><path d="M${f1(-s * 0.55)} ${f1(-s * 0.25)} Q0 ${f1(-s * 0.5)} ${f1(s * 0.55)} ${f1(-s * 0.25)}" stroke="${INK}" stroke-width="0.8" fill="none"></path>`;
    o += `<path d="M${f1(-s * 0.55)} ${f1(-s * 0.2)} C${P([-s * 0.7, s * 0.5, s * 0.7, s * 0.5, s * 0.55, -s * 0.2])} Z" fill="${c.leafFill("m", g)}" ${c.ln(0.9)}></path>`;
    o += `<path d="M${f1(-s * 0.4)} ${f1(s * 0.05)} l${f1(s * 0.2)} ${f1(s * 0.2)} M${f1(-s * 0.05)} ${f1(-s * 0.05)} l${f1(s * 0.2)} ${f1(s * 0.25)} M${f1(s * 0.3)} ${f1(-s * 0.05)} l${f1(-s * 0.18)} ${f1(s * 0.25)}" stroke="${shade(g, -0.4)}" stroke-width="0.7"></path>`;
    return o;
  },
  seaholly: (c, s) => {
    let o = "";
    for (let i = 0; i < 9; i++) { const a = -100 + i * 25; o += `<g transform="rotate(${a})"><path d="M0 0 L${f1(s * 0.16)} ${f1(-s * 0.6)} L${f1(s * 0.05)} ${f1(-s * 0.62)} L0 ${f1(-s * 1.05)} L${f1(-s * 0.05)} ${f1(-s * 0.62)} L${f1(-s * 0.16)} ${f1(-s * 0.6)}Z" fill="${c.pet(toneOf(a))}" ${c.stroke(0.7)}></path></g>`; }
    o += `<ellipse cy="${f1(-s * 0.3)}" rx="${f1(s * 0.28)}" ry="${f1(s * 0.42)}" fill="${c.pet("m", { p: c.cw.c ?? shade(c.cw.p, -0.2), t: shade(c.cw.c ?? c.cw.p, 0.2) })}" ${c.ln(0.8)}></ellipse>`;
    o += `<g fill="${shade(c.cw.c ?? c.cw.p, -0.35)}">${[[-0.1, -0.5], [0.1, -0.35], [-0.08, -0.2], [0.08, -0.6], [0, -0.05]].map(([x, y]) => `<circle cx="${f1(x * s)}" cy="${f1(y * s)}" r="${f1(s * 0.05)}"></circle>`).join("")}</g>`;
    return o;
  },
  tulip: (c, s) => {
    const w = s * 0.8, H = s * 1.5;
    const back = `<path d="M${f1(-w * 0.2)} 0 C${P([-w * 0.6, -H * 0.4, -w * 0.25, -H * 0.85, 0, -H])} C${P([w * 0.25, -H * 0.85, w * 0.6, -H * 0.4, w * 0.2, 0])}Z" fill="${c.pet("d")}" ${c.stroke(0.9)}></path>`;
    const left = `<path d="M${f1(w * 0.15)} ${f1(s * 0.15)} C${P([-w * 1.05, s * 0.1, -w * 1.0, -H * 0.6, -w * 0.62, -H * 0.9])} C${P([-w * 0.35, -H * 0.62, -w * 0.05, -H * 0.4, w * 0.15, s * 0.15])}Z" fill="${c.pet("l")}" ${c.stroke(0.9)}></path>`;
    const right = `<path d="M${f1(-w * 0.15)} ${f1(s * 0.15)} C${P([w * 1.05, s * 0.1, w * 1.0, -H * 0.6, w * 0.62, -H * 0.9])} C${P([w * 0.35, -H * 0.62, w * 0.05, -H * 0.4, -w * 0.15, s * 0.15])}Z" fill="${c.pet("m")}" ${c.stroke(0.9)}></path>`;
    const mid = `<path d="M${f1(-w * 0.5)} ${f1(s * 0.05)} C${P([-w * 0.75, -H * 0.4, -w * 0.3, -H * 0.82, 0, -H * 0.95])} C${P([w * 0.3, -H * 0.82, w * 0.75, -H * 0.4, w * 0.5, s * 0.05])} Q0 ${f1(s * 0.35)} ${f1(-w * 0.5)} ${f1(s * 0.05)}Z" fill="${c.pet("l")}" ${c.stroke(0.9)}></path>`;
    const extra = c.trait === "striped" || c.trait === "speckled" ? `<g transform="translate(0 0)">${petalExtras(c, H * 0.95, w * 0.5)}</g>` : "";
    return `<g transform="translate(0 ${f1(H * 0.45)})">${back}${left}${right}${mid}${extra}<path d="M${f1(-w * 0.2)} ${f1(-H * 0.35)} q${P([w * 0.05, -H * 0.3, w * 0.22, -H * 0.42])}" stroke="#FFF6EC" stroke-width="0.8" fill="none" opacity="0.5" stroke-linecap="round"></path></g>`;
  },
  bell: (c, s) => {
    // a hanging bell, mouth down, flared tips
    const w = s * 0.62, H = s * 1.15;
    return `<g><path d="M0 ${f1(-s * 0.15)} C${P([w * 0.9, -s * 0.1, w * 0.85, H * 0.55, w * 1.1, H * 0.8])} L${f1(w * 0.55)} ${f1(H * 0.7)} L${f1(w * 0.3)} ${f1(H * 0.88)} L0 ${f1(H * 0.74)} L${f1(-w * 0.3)} ${f1(H * 0.88)} L${f1(-w * 0.55)} ${f1(H * 0.7)} L${f1(-w * 1.1)} ${f1(H * 0.8)} C${P([-w * 0.85, H * 0.55, -w * 0.9, -s * 0.1, 0, -s * 0.15])}Z" fill="${c.pet("m", c.cw, true)}" ${c.stroke(0.9)}></path><path d="M${f1(-w * 0.45)} ${f1(H * 0.05)} q${P([-w * 0.1, H * 0.3, -w * 0.05, H * 0.5])}" stroke="#FFF6EC" stroke-width="0.8" fill="none" opacity="0.55" stroke-linecap="round"></path></g>`;
  },
  snowdrop: (c, s) => {
    const g = `<path d="M0 ${f1(-s * 0.2)} C${P([s * 0.75, s * 0.0, s * 0.6, s * 1.0, s * 0.18, s * 1.25])} C${P([s * 0.0, s * 0.9, s * 0.05, s * 0.3, 0, -s * 0.2])}Z" fill="${c.pet("d", c.cw, true)}" ${c.stroke(0.8)}></path>`
      + `<path d="M${f1(-s * 0.28)} ${f1(s * 0.35)} Q0 ${f1(s * 1.0)} ${f1(s * 0.28)} ${f1(s * 0.35)}Z" fill="${c.cw.e ?? "#9DBB6A"}" ${c.ln(0.6)}></path>`
      + `<path d="M0 ${f1(-s * 0.2)} C${P([-s * 0.75, s * 0.0, -s * 0.6, s * 1.0, -s * 0.18, s * 1.25])} C${P([-s * 0.0, s * 0.9, -s * 0.05, s * 0.3, 0, -s * 0.2])}Z" fill="${c.pet("l", c.cw, true)}" ${c.stroke(0.8)}></path>`
      + `<ellipse cy="${f1(-s * 0.32)}" rx="${f1(s * 0.16)}" ry="${f1(s * 0.2)}" fill="#9DBB6A" ${c.ln(0.6)}></ellipse>`;
    return g;
  },
  fuchsia: (c, s) => {
    const sep = c.cw.p, skirt = c.cw.t ?? "#7A3E9A";
    const scw = { p: skirt, t: shade(skirt, 0.2), e: shade(skirt, -0.2) };
    let g = `<path d="M${f1(-s * 0.12)} ${f1(-s * 0.7)} L${f1(-s * 0.16)} ${f1(-s * 0.1)} L${f1(s * 0.16)} ${f1(-s * 0.1)} L${f1(s * 0.12)} ${f1(-s * 0.7)}Z" fill="${c.pet("m", { p: sep, e: sep })}" ${c.ln(0.7)}></path>`;
    g += `<g stroke="${INK}" stroke-width="0.5"><path d="M0 ${f1(s * 0.6)} L${f1(-s * 0.15)} ${f1(s * 1.3)} M0 ${f1(s * 0.6)} L${f1(s * 0.1)} ${f1(s * 1.35)} M0 ${f1(s * 0.6)} L0 ${f1(s * 1.45)}" stroke="${shade(sep, -0.1)}" stroke-width="0.6"></path></g><g fill="${shade(sep, -0.2)}"><circle cx="${f1(-s * 0.15)}" cy="${f1(s * 1.32)}" r="0.9"></circle><circle cx="${f1(s * 0.1)}" cy="${f1(s * 1.37)}" r="0.9"></circle><circle cy="${f1(s * 1.48)}" r="0.9"></circle></g>`;
    g += `<path d="M${f1(-s * 0.36)} ${f1(-s * 0.05)} C${P([-s * 0.5, s * 0.4, -s * 0.4, s * 0.75, -s * 0.15, s * 0.72])} Q0 ${f1(s * 0.9)} ${f1(s * 0.15)} ${f1(s * 0.72)} C${P([s * 0.4, s * 0.75, s * 0.5, s * 0.4, s * 0.36, -s * 0.05])}Z" fill="${c.pet("m", scw, true)}" ${c.stroke(0.8)}></path>`;
    for (const a of [-118, -62, 62, 118]) g += `<g transform="translate(0 ${f1(-s * 0.1)}) rotate(${a + 180})"><path d="${petalPath(s * 0.9, s * 0.2, "point")}" transform="rotate(180)" fill="${c.pet(a < 0 ? "l" : "m", { p: sep, t: shade(sep, 0.15) })}" ${c.stroke(0.7)}></path></g>`;
    return g;
  },
  trumpet: (c, s) => {
    const cup = { p: c.cw.t ?? "#F2A33A", t: shade(c.cw.t ?? "#F2A33A", 0.15), e: shade(c.cw.t ?? "#F2A33A", -0.25) };
    let g = ring(c, 6, s, s * 0.36, "point", { cw: { ...c.cw, t: shade(c.cw.p, 0.2) } });
    g += `<ellipse rx="${f1(s * 0.42)}" ry="${f1(s * 0.42)}" fill="${c.pet("d", cup)}" ${c.stroke(0.9)}></ellipse>`;
    g += `<path d="M${f1(-s * 0.46)} ${f1(-s * 0.05)} Q${f1(-s * 0.3)} ${f1(-s * 0.18)} ${f1(-s * 0.15)} ${f1(-s * 0.06)} Q0 ${f1(-s * 0.2)} ${f1(s * 0.15)} ${f1(-s * 0.06)} Q${f1(s * 0.3)} ${f1(-s * 0.18)} ${f1(s * 0.46)} ${f1(-s * 0.05)} Q${f1(s * 0.5)} ${f1(s * 0.4)} 0 ${f1(s * 0.5)} Q${f1(-s * 0.5)} ${f1(s * 0.4)} ${f1(-s * 0.46)} ${f1(-s * 0.05)}Z" fill="${c.pet("l", cup)}" ${c.stroke(0.9)}></path>`;
    return g + `<ellipse cy="${f1(s * 0.12)}" rx="${f1(s * 0.2)}" ry="${f1(s * 0.14)}" fill="${shade(cup.p, -0.35)}"></ellipse>`;
  },
  lily: (c, s) => {
    let g = "";
    for (const a of [-150, 150, -90, 90, -30, 30]) {
      g += `<g transform="rotate(${a})"><path d="${petalPath(s * 1.1, s * 0.3, "point")}" fill="${c.pet(toneOf(a))}" ${c.stroke(0.85)}></path>`
        + `<g fill="${c.cw.e ?? shade(c.cw.p, -0.5)}"><circle cx="-0.8" cy="${f1(-s * 0.35)}" r="0.6"></circle><circle cx="0.9" cy="${f1(-s * 0.5)}" r="0.55"></circle><circle cx="-0.3" cy="${f1(-s * 0.62)}" r="0.5"></circle></g>`
        + `<path d="M0 ${f1(-s * 0.15)} L0 ${f1(-s * 0.85)}" stroke="${shade(c.cw.p, -0.25)}" stroke-width="0.6" opacity="0.6"></path></g>`;
    }
    for (const a of [-40, -15, 10, 35]) { const rad = (a * Math.PI) / 180; g += `<path d="M0 0 L${f1(Math.sin(rad) * s * 0.85)} ${f1(-Math.cos(rad) * s * 0.85)}" stroke="#7FA052" stroke-width="0.6"></path><ellipse cx="${f1(Math.sin(rad) * s * 0.88)}" cy="${f1(-Math.cos(rad) * s * 0.88)}" rx="0.8" ry="1.5" transform="rotate(${a} ${f1(Math.sin(rad) * s * 0.88)} ${f1(-Math.cos(rad) * s * 0.88)})" fill="${c.look.golden ? "#E8B830" : c.cw.c ?? "#A4502C"}"></ellipse>`; }
    return g;
  },
  iris: (c, s) => {
    const beard = c.look.golden ? "#E8B830" : c.cw.c ?? "#F2C94C";
    const fall = (side: number) => `<path d="M0 ${f1(-s * 0.1)} C${P([side * s * 0.9, -s * 0.2, side * s * 1.2, s * 0.5, side * s * 0.75, s * 0.95])} C${P([side * s * 0.45, s * 0.85, side * s * 0.15, s * 0.3, 0, -s * 0.1])}Z" fill="${c.pet(side < 0 ? "l" : "d", { p: c.cw.p, t: c.cw.e ?? shade(c.cw.p, -0.2), e: shade(c.cw.p, 0.1) })}" ${c.stroke(0.9)}></path><path d="M${f1(side * s * 0.15)} ${f1(-s * 0.02)} Q${f1(side * s * 0.55)} ${f1(s * 0.15)} ${f1(side * s * 0.62)} ${f1(s * 0.5)}" stroke="${beard}" stroke-width="${f1(s * 0.12)}" fill="none" stroke-linecap="round"></path>`;
    const std = c.cw.t ?? shade(c.cw.p, 0.2);
    const stdCw = { p: std, t: shade(std, 0.2), e: shade(std, -0.15) };
    let g = `<g transform="rotate(-14)"><path d="${petalPath(s * 1.15, s * 0.42, "round")}" fill="${c.pet("l", stdCw)}" ${c.stroke(0.9)}></path></g><g transform="rotate(14)"><path d="${petalPath(s * 1.15, s * 0.42, "round")}" fill="${c.pet("m", stdCw)}" ${c.stroke(0.9)}></path></g>`;
    g += `<path d="${petalPath(s * 1.25, s * 0.38, "round")}" fill="${c.pet("m", stdCw)}" ${c.stroke(0.9)}></path>`;
    return g + fall(-1) + fall(1) + `<path d="M0 ${f1(-s * 0.15)} C${P([s * 0.35, s * 0.1, s * 0.3, s * 0.75, 0, s * 1.05])} C${P([-s * 0.3, s * 0.75, -s * 0.35, s * 0.1, 0, -s * 0.15])}Z" fill="${c.pet("m", { p: c.cw.p, t: c.cw.e ?? shade(c.cw.p, -0.2) })}" ${c.stroke(0.9)}></path>`;
  },
  orchid: (c, s) => {
    const lip = c.cw.e ?? shade(c.cw.p, -0.35);
    let g = ring(c, 3, s * 0.95, s * 0.26, "point", { rot: 0 }).replace(/rotate\(0\)/, "rotate(0)");
    g = `<g transform="rotate(180)">${g}</g>`;
    for (const a of [-72, 72]) g += `<g transform="rotate(${a})"><path d="${petalPath(s * 0.95, s * 0.58, "round")}" fill="${c.pet(toneOf(a))}" ${c.stroke(0.9)}></path>${petalExtras(c, s * 0.95, s * 0.58)}</g>`;
    g += `<path d="M${f1(-s * 0.32)} ${f1(s * 0.05)} C${P([-s * 0.45, s * 0.5, -s * 0.15, s * 0.75, 0, s * 0.72])} C${P([s * 0.15, s * 0.75, s * 0.45, s * 0.5, s * 0.32, s * 0.05])} Q0 ${f1(s * 0.25)} ${f1(-s * 0.32)} ${f1(s * 0.05)}Z" fill="${c.pet("m", { p: lip, t: shade(lip, 0.15), e: shade(lip, -0.2) })}" ${c.stroke(0.8)}></path>`;
    return g + `<ellipse cy="${f1(-s * 0.02)}" rx="${f1(s * 0.14)}" ry="${f1(s * 0.18)}" fill="${centreOf(c, "#F2C94C")}" ${c.ln(0.5)}></ellipse>`;
  },
  lotus: (c, s) => {
    // a cup of pointed petals seen from the side
    let g = "";
    for (const [a, len, t] of [[-62, 0.9, "d"], [62, 0.9, "d"], [-36, 1.05, "m"], [36, 1.05, "m"], [-12, 1.15, "m"], [12, 1.15, "l"]] as const) g += `<g transform="translate(0 ${f1(s * 0.45)}) rotate(${a})"><path d="${petalPath(s * len, s * 0.36, petalShapeFor(c, "point"))}" fill="${c.pet(t)}" ${c.stroke(0.85)}></path>${petalExtras(c, s * len, s * 0.36)}</g>`;
    for (const [a, len] of [[-48, 0.8], [48, 0.8], [-20, 0.95], [20, 0.95], [0, 1.0]] as const) g += `<g transform="translate(0 ${f1(s * 0.5)}) rotate(${a})"><path d="${petalPath(s * len, s * 0.34, petalShapeFor(c, "point"))}" fill="${c.pet(a < 0 ? "l" : "m")}" ${c.stroke(0.85)}></path></g>`;
    return g;
  },
  waterlily: (c, s) => {
    const back = ring(c, 10, s, s * 0.26, "point", { rot: 18 });
    const front = ring(c, 8, s * 0.72, s * 0.24, "point");
    return `<g transform="scale(1 0.55)">${back}${front}<circle r="${f1(s * 0.24)}" fill="${centreOf(c)}" ${c.ln(0.7)}></circle></g>`;
  },
  passion: (c, s) => {
    const fil = c.cw.e ?? "#5A3A8A", band = c.cw.t ?? "#F6EEDC";
    let g = ring(c, 5, s, s * 0.3, "oval", { rot: 36 }) + ring(c, 5, s * 0.95, s * 0.3, "oval");
    for (let i = 0; i < 40; i++) {
      const a = (i * 9 * Math.PI) / 180, x = Math.cos(a), y = Math.sin(a);
      g += `<path d="M${f1(x * s * 0.15)} ${f1(y * s * 0.15)} L${f1(x * s * 0.72)} ${f1(y * s * 0.72)}" stroke="${fil}" stroke-width="0.7"></path>`;
    }
    g += `<circle r="${f1(s * 0.48)}" fill="none" stroke="${band}" stroke-width="${f1(s * 0.12)}" opacity="0.95"></circle><circle r="${f1(s * 0.3)}" fill="none" stroke="${shade(fil, -0.3)}" stroke-width="${f1(s * 0.1)}"></circle>`;
    g += `<circle r="${f1(s * 0.14)}" fill="#9DBB6A" ${c.ln(0.5)}></circle>`;
    for (const a of [0, 72, 144, 216, 288]) g += `<g transform="rotate(${a})"><ellipse cy="${f1(-s * 0.28)}" rx="${f1(s * 0.06)}" ry="${f1(s * 0.11)}" fill="${centreOf(c, "#E9C25A")}" ${c.ln(0.4)}></ellipse></g>`;
    return g;
  },
  gentian: (c, s) => {
    const w = s * 0.55, H = s * 1.5;
    let g = `<path d="M${f1(-w * 0.35)} ${f1(H * 0.4)} C${P([-w * 0.5, 0, -w * 0.9, -H * 0.35, -w * 1.1, -H * 0.55])} L${f1(-w * 0.6)} ${f1(-H * 0.5)} L${f1(-w * 0.35)} ${f1(-H * 0.68)} L0 ${f1(-H * 0.52)} L${f1(w * 0.35)} ${f1(-H * 0.68)} L${f1(w * 0.6)} ${f1(-H * 0.5)} L${f1(w * 1.1)} ${f1(-H * 0.55)} C${P([w * 0.9, -H * 0.35, w * 0.5, 0, w * 0.35, H * 0.4])}Z" fill="${c.pet("m")}" ${c.stroke(0.9)}></path>`;
    g += `<g stroke="${c.cw.e ?? shade(c.cw.p, -0.4)}" stroke-width="0.7" opacity="0.8"><path d="M0 ${f1(H * 0.35)} L0 ${f1(-H * 0.45)} M${f1(-w * 0.2)} ${f1(H * 0.35)} L${f1(-w * 0.6)} ${f1(-H * 0.42)} M${f1(w * 0.2)} ${f1(H * 0.35)} L${f1(w * 0.6)} ${f1(-H * 0.42)}"></path></g>`;
    return `<g transform="translate(0 ${f1(H * 0.1)})">${g}<ellipse cy="${f1(-H * 0.52)}" rx="${f1(w * 0.55)}" ry="${f1(w * 0.18)}" fill="${shade(c.cw.p, -0.45)}" opacity="0.8"></ellipse></g>`;
  },
  hellebore: (c, s) => `<g transform="rotate(28) scale(1 0.85)">${ring(c, 5, s, s * 0.55, "round", { jitter: 8 })}${stamens(c, s * 0.42, 14, "#C9C27A", "#F2EFC8")}<circle r="${f1(s * 0.2)}" fill="${c.look.golden ? "#E8B830" : c.cw.c ?? "#9DBB6A"}" ${c.ln(0.6)}></circle></g>`,
  edelweiss: (c, s) => {
    let g = ring(c, 8, s, s * 0.3, "point", { jitter: 14 });
    g += `<g fill="${centreOf(c, "#E8DDB0")}" stroke="${INK}" stroke-width="0.4">${[[0, 0], [-0.22, -0.12], [0.22, -0.1], [-0.12, 0.18], [0.14, 0.18], [0, -0.26]].map(([x, y]) => `<circle cx="${f1(x * s)}" cy="${f1(y * s)}" r="${f1(s * 0.13)}"></circle>`).join("")}</g>`;
    return g + `<g fill="#FFFFFF" opacity="0.6">${[[-0.5, -0.4], [0.55, -0.2], [-0.3, 0.55], [0.35, 0.5]].map(([x, y]) => `<circle cx="${f1(x * s)}" cy="${f1(y * s)}" r="0.7"></circle>`).join("")}</g>`;
  },
  heart: (c, s) => {
    const tip = c.cw.t ?? "#F6EEDC";
    return `<path d="M0 ${f1(-s * 0.55)} C${P([s * 0.25, -s * 0.9, s * 0.95, -s * 0.6, s * 0.75, s * 0.05])} Q${P([s * 0.55, s * 0.5, 0, s * 0.75])} Q${P([-s * 0.55, s * 0.5, -s * 0.75, s * 0.05])} C${P([-s * 0.95, -s * 0.6, -s * 0.25, -s * 0.9, 0, -s * 0.55])}Z" fill="${c.pet("m", c.cw, true)}" ${c.stroke(0.9)}></path><path d="M${f1(-s * 0.18)} ${f1(s * 0.55)} Q0 ${f1(s * 1.05)} ${f1(s * 0.18)} ${f1(s * 0.55)}Z" fill="${tip}" ${c.ln(0.6)}></path><path d="M${f1(-s * 0.5)} ${f1(-s * 0.3)} q${P([-s * 0.05, s * 0.25, s * 0.08, s * 0.45])}" stroke="#FFF6EC" stroke-width="0.8" fill="none" opacity="0.55" stroke-linecap="round"></path>`;
  },
  cattail: (c, s) => `<rect x="${f1(-s * 0.32)}" y="${f1(-s * 1.1)}" width="${f1(s * 0.64)}" height="${f1(s * 2)}" rx="${f1(s * 0.32)}" fill="${c.pet("m", { p: c.cw.p, t: shade(c.cw.p, 0.15), e: shade(c.cw.p, -0.15) })}" ${c.stroke(0.9)}></rect><path d="M0 ${f1(-s * 1.1)} L0 ${f1(-s * 1.6)}" stroke="${INK}" stroke-width="1"></path><path d="M${f1(-s * 0.15)} ${f1(-s * 0.8)} V${f1(s * 0.6)}" stroke="#FFF6EC" stroke-width="0.8" opacity="0.4" stroke-linecap="round"></path>`,
  sundew: (c, s) => {
    let g = `<ellipse rx="${f1(s * 0.4)}" ry="${f1(s * 0.5)}" fill="${c.pet("m", { p: c.cw.t ?? "#C9D46A", t: shade(c.cw.t ?? "#C9D46A", 0.15) })}" ${c.ln(0.7)}></ellipse>`;
    for (let i = 0; i < 12; i++) { const a = (i * 30 * Math.PI) / 180; const x = Math.cos(a) * s * 0.42, y = Math.sin(a) * s * 0.52; g += `<path d="M${f1(x * 0.8)} ${f1(y * 0.8)} L${f1(x * 1.5)} ${f1(y * 1.4)}" stroke="${c.cw.p}" stroke-width="0.8"></path><circle cx="${f1(x * 1.55)}" cy="${f1(y * 1.45)}" r="1.1" fill="${shade(c.cw.p, 0.2)}" stroke="${INK}" stroke-width="0.35"></circle>`; }
    return g;
  },
  pitcher: (c, s) => {
    const w = s * 0.45, H = s * 2;
    return `<path d="M${f1(-w * 0.5)} ${f1(H * 0.5)} C${P([-w * 1.0, H * 0.1, -w * 1.1, -H * 0.3, -w, -H * 0.45])} L${f1(w)} ${f1(-H * 0.45)} C${P([w * 1.1, -H * 0.3, w * 1.0, H * 0.1, w * 0.5, H * 0.5])}Z" fill="${c.pet("m", { p: c.cw.p, t: c.cw.t ?? shade(c.cw.p, 0.3), e: c.cw.e ?? "#7FA052" })}" ${c.stroke(0.9)}></path><ellipse cy="${f1(-H * 0.45)}" rx="${f1(w)}" ry="${f1(w * 0.3)}" fill="${shade(c.cw.p, -0.45)}" ${c.ln(0.8)}></ellipse><path d="M${f1(-w * 0.8)} ${f1(-H * 0.5)} Q${f1(w * 0.2)} ${f1(-H * 0.85)} ${f1(w * 1.1)} ${f1(-H * 0.55)} Q${f1(w * 0.2)} ${f1(-H * 0.6)} ${f1(-w * 0.8)} ${f1(-H * 0.5)}Z" fill="${c.pet("l")}" ${c.stroke(0.8)}></path><g stroke="${shade(c.cw.p, -0.35)}" stroke-width="0.6" opacity="0.8" fill="none"><path d="M${f1(-w * 0.4)} ${f1(H * 0.3)} Q${f1(-w * 0.7)} 0 ${f1(-w * 0.5)} ${f1(-H * 0.35)} M${f1(w * 0.3)} ${f1(H * 0.3)} Q${f1(w * 0.6)} 0 ${f1(w * 0.45)} ${f1(-H * 0.35)}"></path></g>`;
  },
  cyclamen: (c, s) => {
    // petals swept straight up from a nodding base
    let g = "";
    for (const [a, t] of [[-34, "d"], [34, "m"], [-12, "m"], [12, "l"], [0, "l"]] as const) g += `<g transform="translate(0 ${f1(s * 0.55)}) rotate(${a})"><path d="${petalPath(s * 1.25, s * 0.3, petalShapeFor(c, "point"))}" fill="${c.pet(t)}" ${c.stroke(0.85)}></path>${petalExtras(c, s * 1.25, s * 0.3)}</g>`;
    return g + `<ellipse cy="${f1(s * 0.6)}" rx="${f1(s * 0.3)}" ry="${f1(s * 0.2)}" fill="${c.cw.e ?? shade(c.cw.p, -0.45)}" ${c.ln(0.7)}></ellipse>`;
  },
  hibiscus: (c, s) => {
    let g = ring(c, 5, s, s * 0.62, petalShapeFor(c, "round"), { jitter: 10 });
    const col = c.cw.c ?? "#F2EFC8";
    g += `<path d="M0 0 Q${f1(s * 0.2)} ${f1(-s * 0.5)} ${f1(s * 0.15)} ${f1(-s * 0.95)}" stroke="${shade(c.cw.e ?? c.cw.p, -0.1)}" stroke-width="1.4" fill="none" stroke-linecap="round"></path>`;
    for (const [x, y] of [[0.1, -0.8], [0.25, -0.88], [0.05, -0.95], [0.22, -0.72], [0.18, -1.0]]) g += `<circle cx="${f1(x * s)}" cy="${f1(y * s)}" r="${f1(Math.max(0.7, s * 0.07))}" fill="${c.look.golden ? "#E8B830" : col}" stroke="${INK}" stroke-width="0.4"></circle>`;
    return g;
  },
  // florets for spikes
  // a sweet pea from the front: a wide notched sail at the back, two wings folded forward, a small pale keel
  pea: (c, s) => {
    const wing = (x: number) => `<path d="M0 ${f1(s * 0.72)} C${P([x * s * 0.95, s * 0.6, x * s * 0.8, -s * 0.22, x * s * 0.26, -s * 0.16])} Q${P([0, -s * 0.05, 0, s * 0.72])}Z" fill="${c.pet(x < 0 ? "l" : "m", { p: c.cw.t ?? shade(c.cw.p, 0.35), t: shade(c.cw.t ?? c.cw.p, 0.2), e: c.cw.p })}" ${c.stroke(0.7)}></path>`;
    const veins = s > 5 ? `<path d="M${P([-s * 0.3, -s * 0.2])} Q${P([-s * 0.5, -s * 0.5, -s * 0.62, -s * 0.62])} M${P([s * 0.3, -s * 0.2])} Q${P([s * 0.5, -s * 0.5, s * 0.62, -s * 0.62])}" stroke="${c.cw.e ?? shade(c.cw.p, -0.25)}" stroke-width="0.6" fill="none" opacity="0.55" stroke-linecap="round"></path>` : "";
    return `<path d="M0 ${f1(s * 0.6)} C${P([s * 0.7, s * 0.55, s * 1.35, -s * 0.05, s * 0.98, -s * 0.72])} C${P([s * 0.78, -s * 1.08, s * 0.2, -s * 1.05, 0, -s * 0.74])} C${P([-s * 0.2, -s * 1.05, -s * 0.78, -s * 1.08, -s * 0.98, -s * 0.72])} C${P([-s * 1.35, -s * 0.05, -s * 0.7, s * 0.55, 0, s * 0.6])}Z" fill="${c.pet("m")}" ${c.stroke(0.85)}></path>${veins}${petalExtras(c, s * 0.8, s * 0.7)}${wing(1)}${wing(-1)}<path d="M${f1(-s * 0.15)} ${f1(s * 0.32)} Q0 ${f1(s * 0.12)} ${f1(s * 0.15)} ${f1(s * 0.32)} L0 ${f1(s * 0.72)}Z" fill="${shade(c.cw.t ?? c.cw.p, 0.45)}" ${c.stroke(0.5)}></path>`;
  },
  tube: (c, s) => `<path d="M${f1(-s * 0.3)} ${f1(-s * 0.6)} C${P([-s * 0.4, 0, -s * 0.8, s * 0.6, -s * 0.85, s * 0.85])} Q0 ${f1(s * 1.0)} ${f1(s * 0.85)} ${f1(s * 0.85)} C${P([s * 0.8, s * 0.6, s * 0.4, 0, s * 0.3, -s * 0.6])}Z" fill="${c.pet("m", c.cw, true)}" ${c.stroke(0.75)}></path><ellipse cy="${f1(s * 0.82)}" rx="${f1(s * 0.6)}" ry="${f1(s * 0.2)}" fill="${c.cw.t ?? shade(c.cw.p, 0.4)}"></ellipse><g fill="${c.cw.e ?? shade(c.cw.p, -0.5)}"><circle cx="${f1(-s * 0.2)}" cy="${f1(s * 0.78)}" r="0.55"></circle><circle cx="${f1(s * 0.15)}" cy="${f1(s * 0.84)}" r="0.55"></circle><circle cx="0" cy="${f1(s * 0.74)}" r="0.5"></circle></g>`,
  tiny: (c, s, r) => {
    if (r?.habit !== "herb") return `<ellipse rx="${f1(s * 0.55)}" ry="${f1(s * 0.75)}" fill="${c.pet("m")}" ${c.stroke(0.6)}></ellipse>`;
    // a herb's flowers: a little knot of four-lobed florets
    let g = "";
    for (const [x, y, k] of [[-s * 0.55, s * 0.15, 0.8], [s * 0.55, s * 0.2, 0.8], [0, -s * 0.35, 1]] as const) {
      const q = s * 0.42 * k;
      g += `<g transform="translate(${f1(x)} ${f1(y)})">${[0, 90, 180, 270].map((b) => `<ellipse cy="${f1(-q * 0.7)}" rx="${f1(q * 0.5)}" ry="${f1(q * 0.75)}" transform="rotate(${b + 45})" fill="${c.pet(b < 180 ? "l" : "m")}" ${c.stroke(0.5)}></ellipse>`).join("")}<circle r="${f1(q * 0.3)}" fill="${shade(c.cw.p, -0.35)}"></circle></g>`;
    }
    return g;
  },
  berry: (c, s) => `<circle r="${f1(s * 0.6)}" fill="${c.disc(s, c.cw.p)}" ${c.ln(0.7)}></circle><circle cx="${f1(-s * 0.2)}" cy="${f1(-s * 0.2)}" r="${f1(s * 0.15)}" fill="#FFF6EC" opacity="0.7"></circle>`,
  cone: (c, s) => `<ellipse rx="${f1(s * 0.5)}" ry="${f1(s * 0.75)}" fill="${c.pet("m")}" ${c.stroke(0.7)}></ellipse><path d="M${f1(-s * 0.4)} ${f1(-s * 0.2)} L${f1(s * 0.4)} ${f1(s * 0.2)} M${f1(-s * 0.4)} ${f1(s * 0.25)} L${f1(s * 0.4)} ${f1(-s * 0.25)}" stroke="${shade(c.cw.p, -0.4)}" stroke-width="0.6"></path>`,
  plume: (c, s) => {
    let g = "";
    for (let i = 0; i < 7; i++) { const y = -i * s * 0.32, w = s * (0.45 - i * 0.04); g += `<ellipse cx="${f1((i % 2 ? 1 : -1) * s * 0.08)}" cy="${f1(y)}" rx="${f1(w)}" ry="${f1(s * 0.32)}" fill="${c.pet(i % 2 ? "m" : "l")}" ${c.stroke(0.5)}></ellipse>`; }
    return g;
  },
  fruit: (c, s) => `<circle r="${f1(s * 0.55)}" fill="${c.disc(s, c.cw.p)}" ${c.ln(0.8)}></circle><path d="M0 ${f1(-s * 0.5)} q${P([s * 0.05, -s * 0.3, s * 0.2, -s * 0.35])}" stroke="#5A3A22" stroke-width="0.9" fill="none"></path><ellipse cx="${f1(s * 0.35)}" cy="${f1(-s * 0.75)}" rx="${f1(s * 0.28)}" ry="${f1(s * 0.13)}" transform="rotate(-25 ${f1(s * 0.35)} ${f1(-s * 0.75)})" fill="${GREEN}" ${c.ln(0.5)}></ellipse><circle cx="${f1(-s * 0.18)}" cy="${f1(-s * 0.15)}" r="${f1(s * 0.12)}" fill="#FFF6EC" opacity="0.6"></circle>`,
  lantern: (c, s) => {
    // a papery husk hanging from its stalk, ribbed from the shoulders to the point
    const top = -s * 0.5, tip = s * 1.05, w = s * 0.72;
    const rib = (k: number) => `<path d="M0 ${f1(top)} C${P([w * k, top, w * k * 1.15, s * 0.45, 0, tip])}" fill="none" stroke="${shade(c.cw.p, -0.32)}" stroke-width="0.7" opacity="0.75"></path>`;
    return `<path d="M0 ${f1(top)} C${P([w * 1.25, top, w * 1.4, s * 0.5, 0, tip])} C${P([-w * 1.4, s * 0.5, -w * 1.25, top, 0, top])}Z" fill="${c.pet("l")}" ${c.stroke(0.9)}></path>${rib(-0.6)}${rib(0)}${rib(0.6)}<path d="M${f1(-s * 0.3)} ${f1(top + s * 0.06)} Q0 ${f1(top - s * 0.25)} ${f1(s * 0.3)} ${f1(top + s * 0.06)} Q0 ${f1(top + s * 0.2)} ${f1(-s * 0.3)} ${f1(top + s * 0.06)}Z" fill="${GREEN}" ${c.ln(0.5)}></path>`;
  },
  magnolia: (c, s) => {
    let g = "";
    for (const [a, t] of [[-40, "d"], [40, "d"], [-14, "m"], [14, "l"]] as const) g += `<g transform="translate(0 ${f1(s * 0.4)}) rotate(${a})"><path d="${petalPath(s * 1.1, s * 0.4, "oval")}" fill="${c.pet(t)}" ${c.stroke(0.85)}></path></g>`;
    return g + `<g transform="translate(0 ${f1(s * 0.42)}) rotate(0)"><path d="${petalPath(s * 0.95, s * 0.38, "oval")}" fill="${c.pet("l")}" ${c.stroke(0.85)}></path></g>`;
  },
  protea: (c, s) => {
    // stiff pointed bracts cupping a soft dome of fine bristles
    let g = "";
    const bract = (a: number, len: number) => `<g transform="translate(0 ${f1(s * 0.4)}) rotate(${a})"><path d="${petalPath(s * len, s * 0.34, "point")}" fill="${c.pet(toneOf(a))}" ${c.stroke(0.8)}></path></g>`;
    for (const [a, len] of [[-72, 0.8], [72, 0.8], [-50, 0.98], [50, 0.98], [-28, 1.08], [28, 1.08]] as const) g += bract(a, len);
    const dome = c.cw.c ?? mix(c.cw.p, "#FFF6EA", 0.62), tip = shade(c.cw.p, -0.15);
    g += `<path d="M${f1(-s * 0.42)} ${f1(s * 0.2)} C${P([-s * 0.46, -s * 0.5, s * 0.46, -s * 0.5, s * 0.42, s * 0.2])}Z" fill="${dome}" ${c.ln(0.7)}></path>`;
    let st = "";
    for (let i = 0; i < 11; i++) { const t = i / 10 - 0.5, x0 = t * s * 0.7, y0 = s * 0.15 - (1 - Math.abs(t) * 1.6) * s * 0.42; st += `M${f1(x0 * 0.7)} ${f1(s * 0.15)} L${f1(x0)} ${f1(y0)} `; }
    g += `<path d="${st}" stroke="${tip}" stroke-width="0.7" stroke-linecap="round" opacity="0.85"></path>`;
    return g + bract(-12, 0.62) + bract(12, 0.62);
  },
  bird: (c, s) => {
    // a bird of paradise: a green beak with orange crest and a blue tongue
    const crest = c.cw.p, tongue = c.cw.t ?? "#4A6AC8";
    let g = `<path d="M${f1(-s * 1.1)} ${f1(s * 0.25)} Q0 ${f1(-s * 0.1)} ${f1(s * 1.0)} ${f1(s * 0.05)} Q${f1(s * 0.1)} ${f1(s * 0.4)} ${f1(-s * 1.1)} ${f1(s * 0.25)}Z" fill="${c.leafFill("m", "#5E8A5A")}" ${c.ln(0.8)}></path>`;
    for (const a of [-60, -40, -20, 0]) g += `<g transform="translate(${f1(-s * 0.1)} 0) rotate(${a})"><path d="${petalPath(s * 1.1, s * 0.18, "point")}" fill="${c.pet(toneOf(a), { p: crest, t: shade(crest, 0.25) })}" ${c.stroke(0.7)}></path></g>`;
    g += `<g transform="translate(${f1(s * 0.1)} 0) rotate(15)"><path d="${petalPath(s * 0.9, s * 0.14, "point")}" fill="${tongue}" ${c.stroke(0.7)}></path></g>`;
    return g;
  },
  // a primrose: five heart-shaped petals lying flat, round a deep yellow star
  primula: (c, s) => {
    let star = "";
    for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5, q = s * (i % 2 ? 0.2 : 0.5); star += `${i ? "L" : "M"}${P([Math.sin(a) * q, -Math.cos(a) * q])} `; }
    return ring(c, 5, s, s * 0.62, "notch", { jitter: 5 }) + (c.trait === "double" ? ring(c, 5, s * 0.62, s * 0.4, "notch", { rot: 36 }) : "")
      + `<path d="${star}Z" fill="${centreOf(c)}" stroke="${shade(centreOf(c), -0.3)}" stroke-width="0.5" stroke-linejoin="round"></path><circle r="${f1(s * 0.11)}" fill="#7E9A3E"></circle>`;
  },
  // a winter aconite: a round cup of petals sitting in a frilled green collar
  globe: (c, s) => ruff(c, s, true) + [[-34, "m"], [34, "d"], [0, "m"]].map(([a, t]) => `<g transform="translate(0 ${f1(s * 0.5)}) rotate(${a})"><path d="${petalPath(s * 1.5, s * 0.56, petalShapeFor(c, "round"))}" fill="${c.pet(t as "m")}" ${c.stroke(0.9)}></path></g>`).join("")
    + `<g transform="translate(0 ${f1(-s * 0.42)})">${stamens(c, s * 0.34, 7, "#E9C84A", centreOf(c))}</g>`
    + [[-20, "l"], [20, "m"]].map(([a, t]) => `<g transform="translate(0 ${f1(s * 0.6)}) rotate(${a})"><path d="${petalPath(s * 1.25, s * 0.6, petalShapeFor(c, "round"))}" fill="${c.pet(t as "m")}" ${c.stroke(0.9)}></path>${petalExtras(c, s * 1.25, s * 0.6)}</g>`).join("") + ruff(c, s, false),
  // a mint's spike: rings of tiny flowers, smaller to the top
  whorls: (c, s) => {
    let g = "";
    for (let i = 4; i >= 0; i--) {
      const w = s * (0.66 - i * 0.115), y = -s * (0.2 + i * 0.52), n = i < 2 ? 5 : i < 4 ? 4 : 3; // florets in this ring
      let d = "", lo = "";
      for (let j = 0; j < n; j++) { const t = (j / (n - 1)) * 2 - 1, q = leafAt(t * w * 0.55, y + s * 0.18, t * 62, s * 0.6, s * 0.2, 0.95); if (t > 0.3) lo += q; else d += q; }
      g += `<path d="${d}${lo}" fill="${c.pet("m")}" ${c.stroke(1.7)} stroke-linejoin="round"></path><path d="${d}" fill="${c.pet("l")}" stroke="${shade(c.cw.p, -0.32)}" stroke-width="0.35"></path><path d="${lo}" fill="${c.pet("d")}" stroke="${shade(c.cw.p, -0.4)}" stroke-width="0.35"></path>`;
    }
    return g;
  },
};


/** A spiky tuft of needles around (x, y): a many-pointed star. */
function tuftPath(x: number, y: number, r: number, seed: number): string {
  const n = 16;
  let d = "";
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2 + seed, rr = i % 2 ? r * 0.72 : r * (0.95 + ((i * 7 + seed * 13) % 5) * 0.03);
    d += `${i ? "L" : "M"}${f1(x + Math.cos(a) * rr)} ${f1(y + Math.sin(a) * rr)} `;
  }
  return d + "Z";
}

/** A clump of leafy circles drawn as one silhouette: an ink outline round the whole, then shade, then light on the upper left. */
function clump(c: Ctx, circles: number[][], g: string): string {
  let o = "", f = "", l = "";
  for (const [x, y, r] of circles) {
    o += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r + 0.9)}" fill="${INK}"></circle>`;
    f += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${shade(g, -0.16)}"></circle>`;
    l += `<circle cx="${f1(x - r * 0.18)}" cy="${f1(y - r * 0.2)}" r="${f1(r * 0.74)}" fill="${shade(g, 0.04)}"></circle>`;
  }
  return o + f + `<g opacity="0.9">${l}</g>`;
}

// ---------- habits: how a plant holds its heads ----------
interface Spot { x: number; y: number; a: number; s: number } // head positions (a = lean)

function basal(c: Ctx, r: Recipe, n: number, len: number, w: number, spread = 1): string {
  let g = "";
  const kind = r.leaf === "small" || r.leaf === "needle" ? "lance" : r.leaf;
  const angles = [...Array(n).keys()].map((i) => (-58 + (116 * i) / Math.max(1, n - 1)) * spread + (c.r() - 0.5) * 10);
  // back leaves first (the steep ones), then the low ones
  angles.sort((a, b) => Math.abs(a) - Math.abs(b));
  for (const a of angles) g += leaf(c, 0, -1, a, len * (0.82 + c.r() * 0.3) * (1 - Math.abs(a) / 300), w, kind as Leaf);
  return g;
}

function drawHead(c: Ctx, r: Recipe, sp: Spot, stage: number, face = true): string {
  const head = r.head;
  c.reach(sp.x, sp.s * (stage === 3 ? 0.7 : 1.2));
  const sideView = ["tulip", "bell", "snowdrop", "fuchsia", "lotus", "gentian", "thistle", "seaholly", "cattail", "pitcher", "magnolia", "protea", "bird", "heart", "iris", "plume", "pea", "tube", "tiny", "cone", "cyclamen", "globe", "whorls"].includes(head);
  if (stage === 3) {
    // a bud: a closed teardrop in the petal colour inside green sepals
    const s = sp.s * 0.7, bg = c.look.budGreen, line = `stroke="${mix(INK, shade(c.green, -0.5), 0.5)}" stroke-width="0.8" stroke-linejoin="round"`;
    // a swelling bud: pale green with a lighter seam (colour stays hidden until it blooms)
    const seam = bg ? `<path d="M0 ${f1(s * 0.25)} Q${f1(s * 0.18)} ${f1(-s * 0.5)} 0 ${f1(-s * 1.15)}" stroke="${shade(c.green, 0.55)}" stroke-width="0.8" fill="none"></path>` : "";
    return `<g transform="translate(${f1(sp.x)} ${f1(sp.y)}) rotate(${f1(sp.a)})"><path d="M0 ${f1(s * 0.4)} C${P([s * 0.9, s * 0.1, s * 0.5, -s * 1.1, 0, -s * 1.3])} C${P([-s * 0.5, -s * 1.1, -s * 0.9, s * 0.1, 0, s * 0.4])}Z" fill="${bg ? c.leafFill("l", shade(c.green, 0.35)) : c.pet("m")}" ${line}></path>${seam}<path d="M${f1(-s * 0.6)} ${f1(-s * 0.1)} Q0 ${f1(s * 0.9)} ${f1(s * 0.6)} ${f1(-s * 0.1)} Q0 ${f1(s * 0.2)} ${f1(-s * 0.6)} ${f1(-s * 0.1)}Z" fill="${c.leafFill("m")}" ${line}></path></g>`;
  }
  // heads a little bigger than life: the garden should read as colour, not stems
  const big = ["pea", "tube", "tiny", "berry", "cone", "plume", "fruit", "cattail"].includes(head) ? 1.08 : 1.16;
  let g = HEADS[head](c, sp.s * big, r);
  const glow = c.trait === "glow" ? `<circle r="${f1(sp.s * 1.9)}" fill="url(#flglow)"></circle>` : "";
  if (glow) c.defs.set("flglow", `<radialGradient id="flglow"><stop offset="0" stop-color="#FFF4B8" stop-opacity="0.75"></stop><stop offset="1" stop-color="#FFF4B8" stop-opacity="0"></stop></radialGradient>`);
  if (c.trait === "double" && !sideView && !["daisy", "cosmos", "anemone", "star", "blossom"].includes(head)) g += `<g transform="rotate(32) scale(0.6)">${HEADS[head](c, sp.s * big, r)}</g>`;
  const squash = face && !sideView ? " scale(1 0.86)" : "";
  return `<g transform="translate(${f1(sp.x)} ${f1(sp.y)}) rotate(${f1(sp.a)})${squash}">${glow}${g}</g>`;
}

// ---------- plants with a drawing of their own ----------
// These grow in ways the shared habits can't show, so each has its own function. They take the same
// stages, colours and traits as every other plant.
export type Own = "hazel" | "birch" | "fern" | "royalfern" | "myrtle" | "mugo" | "balm" | "samphire" | "mint" | "kingcup" | "aconite" | "primrose" | "orchard" | "magnolia" | "gorse" | "sweetpea" | "asphodel" | "pitcher";

const growOf = (stage: number) => (stage === 2 ? 0.62 : stage === 3 ? 0.85 : 1);
const rad = (a: number) => (a * Math.PI) / 180;
/** A small leaf as plain path data, so a whole spray of them is one element. */
function leafAt(x: number, y: number, a: number, len: number, w: number, blunt = 0.72): string {
  const u = [Math.sin(rad(a)), -Math.cos(rad(a))], v = [-u[1], u[0]];
  const q = (l: number, s: number) => `${f1(x + u[0] * l * len + v[0] * s * w)} ${f1(y + u[1] * l * len + v[1] * s * w)}`;
  return `M${q(0, 0)}C${q(0.2, 1.15)} ${q(blunt, 0.95)} ${q(1, 0)}C${q(blunt, -0.95)} ${q(0.2, -1.15)} ${q(0, 0)}Z`;
}
/** Leaves drawn as one spray: ink round the outside, then the shaded ones, then the lit ones. */
function sprayOf(c: Ctx, dark: string, lit: string, g: string, ribs = ""): string {
  const thin = `stroke="${shade(g, -0.5)}" stroke-width="0.55" stroke-linejoin="round"`;
  return `<path d="${dark}${lit}" fill="${INK}" ${c.ln(1.9)} stroke-linejoin="round"></path>`
    + (dark ? `<path d="${dark}" fill="${shade(g, -0.2)}" ${thin}></path>` : "") + (lit ? `<path d="${lit}" fill="${shade(g, 0.05)}" ${thin}></path>` : "")
    + (ribs ? `<path d="${ribs}" stroke="${shade(g, 0.3)}" stroke-width="0.6" fill="none" stroke-linecap="round" opacity="0.8"></path>` : "");
}
/** A round spray of leaves growing out from (x, y), fuller towards the side it faces. */
function puff(c: Ctx, x: number, y: number, r: number, out: number, n: number, w: number, g: string, blunt = 0.72): string {
  let dark = "", lit = "", ribs = "";
  c.reach(x, r);
  for (const [k, count] of [[1, n], [0.74, 3]]) for (let i = 0; i < count; i++) {
    const a = (k < 1 ? out - 62 + i * 62 : out + 180 + ((i + 0.5) / count) * 360) + (c.r() - 0.5) * 16, len = r * k * (0.92 + c.r() * 0.16);
    const p = leafAt(x, y, a, len, r * w * (k < 1 ? 0.9 : 1), blunt);
    if (lightAt(a) > (k < 1 ? -0.5 : 0.1)) { lit += p; ribs += `M${f1(x + Math.sin(rad(a)) * len * 0.35)} ${f1(y - Math.cos(rad(a)) * len * 0.35)} L${f1(x + Math.sin(rad(a)) * len * 0.82)} ${f1(y - Math.cos(rad(a)) * len * 0.82)} `; } else dark += p;
  }
  return sprayOf(c, dark, lit, g, ribs);
}
/** A soft hanging catkin, len long, from (x, y). Before it opens it is short, tight and green. */
function catkin(c: Ctx, x: number, y: number, len: number, w: number, open: boolean, a = 0): string {
  const l = open ? len : len * 0.5, ww = open ? w : w * 0.75;
  let d = "";
  for (let i = 1; i < 5; i++) d += `M${f1(-ww * 0.7)} ${f1(l * i * 0.2)} q${f1(ww * 0.7)} ${f1(ww * 0.5)} ${f1(ww * 1.4)} 0 `;
  return `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(a)})"><path d="M0 0 C${P([ww * 1.5, l * 0.12, ww * 1.2, l * 0.9, 0, l])} C${P([-ww * 1.2, l * 0.9, -ww * 1.5, l * 0.12, 0, 0])}Z" fill="${open ? c.pet("m", c.cw, true) : c.leafFill("l", shade(c.green, 0.25))}" ${open ? c.stroke(0.85) : c.ln(0.7)}></path><path d="${d}" stroke="${open ? c.cw.e ?? shade(c.cw.p, -0.3) : shade(c.green, -0.3)}" stroke-width="0.55" fill="none" opacity="0.8"></path></g>`;
}

const OWN: Record<Own, (c: Ctx, r: Recipe, stage: number) => string> = {
  // many stems from one root, wide round leaves with air between them, and lambs' tails or nuts
  hazel: (c, r, stage) => {
    const k = growOf(stage), h = r.h * k, bark = "#8E7556", g = c.green, out: string[] = [];
    const tips = [[-0.29, 0.62], [-0.16, 0.84], [0.03, 0.9], [0.19, 0.78], [0.31, 0.56]];
    tips.forEach(([x, y], i) => out.push(stem(c, (i - 2) * 1.7, 0, x * h, -y * h, (x < 0 ? -1 : 1) * 2.5 + x * h * 0.3, 2.9 - Math.abs(i - 2) * 0.35, i % 2 ? shade(bark, -0.14) : bark)));
    const puffs = [[0.02, 0.62, 0.125], [-0.2, 0.52, 0.12], [0.2, 0.47, 0.115], [-0.31, 0.68, 0.125], [0.31, 0.66, 0.125], [-0.15, 0.83, 0.14], [0.17, 0.83, 0.14], [0.01, 0.91, 0.13], [-0.05, 0.72, 0.12]];
    for (const [x, y, s] of puffs) out.push(puff(c, x * h, -y * h, s * h, x * 160, 8, 0.4, g, 0.98));
    if (stage >= 3) {
      if (c.cw.key === "nuts" && stage >= 4) for (const [x, y] of [[-0.29, 0.55], [-0.07, 0.61], [0.12, 0.7], [0.27, 0.53], [-0.17, 0.75], [0.05, 0.48]]) {
        const nut = (dx: number, a: number) => `<g transform="translate(${f1(x * h + dx)} ${f1(-y * h + 1)}) rotate(${a})"><path d="M-2.9 0 C-3.2 4 -1.6 6.4 0 7 C1.6 6.4 3.2 4 2.9 0Z" fill="${c.pet("l", c.cw, true)}" ${c.stroke(0.9)}></path><path d="M-3.6 2.8 L-3.4 -1.4 Q0 -4 3.4 -1.4 L3.6 2.8 L1.9 1.6 L0 3.2 L-1.9 1.6Z" fill="${c.leafFill("l", shade(g, 0.22))}" ${c.ln(0.75)} stroke-linejoin="round"></path></g>`;
        out.push(nut(-2.6, 16), nut(2.6, -14));
      } else for (const [x, y, l] of [[-0.33, 0.6, 1], [-0.22, 0.45, 0.85], [-0.1, 0.65, 1.1], [0.03, 0.55, 0.95], [0.1, 0.76, 1], [0.23, 0.62, 1.1], [0.34, 0.57, 0.9]]) for (const d of [-1.9, 1.9]) out.push(catkin(c, x * h + d, -y * h + (d > 0 ? 1.5 : 0), 14 * l, 1.55, stage >= 4, d * -3));
    }
    return out.join("");
  },
  // a slim white trunk all the way up, with fine twigs that weep
  birch: (c, r, stage) => {
    const k = growOf(stage), h = r.h * k, bark = "#F2ECDF", twig = "#7A5A4E", out: string[] = [];
    const g = c.green;
    const tx = (t: number) => Math.sin(t * 2.6) * h * 0.035; // the trunk's slight sway
    // [height on the trunk, how far out, how far it hangs]
    const limbs = [[0.9, -0.07, 0.15], [0.88, 0.09, 0.16], [0.78, -0.14, 0.18], [0.75, 0.16, 0.19], [0.63, -0.2, 0.2], [0.59, 0.22, 0.21], [0.47, -0.21, 0.2], [0.43, 0.21, 0.19], [0.97, 0.0, 0.13], [0.8, 0.03, 0.17], [0.66, -0.07, 0.19], [0.58, 0.09, 0.19], [0.45, -0.07, 0.15]];
    const back: string[] = [], front: string[] = [];
    limbs.forEach(([t, o, drop], i) => {
      const x0 = tx(t), y0 = -t * h, x1 = x0 + o * h, y1 = y0 - Math.abs(o) * h * 0.55 - (o ? 0 : 2), x2 = x1 + Math.sign(o) * h * 0.035, len = drop * h;
      const n = Math.max(5, Math.round(len / 2.7));
      let dark = "", lit = "";
      for (let j = 0; j <= n; j++) {
        const q = j / n, x = x1 + (x2 - x1) * q + Math.sin(q * 3 + i) * 1.1, y = y1 + len * q, s = 1 - q * 0.35;
        for (const side of [-1, 1]) { const a = 180 - side * (q < 0.12 ? 105 : 46) + (c.r() - 0.5) * 26, p = leafAt(x, y, a, 6.6 * s, 2.7 * s, 0.6); if (side > 0) dark += p; else lit += p; }
      }
      c.reach(x2, 5);
      const limb = `<path d="M${P([x0, y0])} Q${P([(x0 + x1) / 2, y1 - 2, x1, y1])} L${P([x2, y1 + len * 0.9])}" stroke="${twig}" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round"></path>`;
      const cat = stage >= 3 && i > 1 && i !== 8 && i !== 9 ? catkin(c, x2, y1 + len - 1, 9, 1.35, stage >= 4) : "";
      (i < 8 ? back : front).push(limb + cat + sprayOf(c, dark, lit, i < 8 ? shade(g, -0.06) : g));
    });
    let l = "", rr = "";
    for (let i = 0; i <= 8; i++) { const t = i / 8, w = h * 0.036 * (1 - t * 0.82) + (i ? 0 : 1.2); l += `${i ? "L" : "M"}${P([tx(t) - w, -t * h * 0.95])} `; rr = `L${P([tx(t) + w, -t * h * 0.95])} ` + rr; }
    let marks = "";
    for (const [t, side, w] of [[0.08, -1, 0.9], [0.17, 1, 0.7], [0.27, -1, 0.75], [0.36, 1, 0.9], [0.46, -1, 0.6], [0.55, 1, 0.6], [0.68, -1, 0.5]]) { const x = tx(t) + side * h * 0.03 * (1 - t * 0.8), y = -t * h, q = w * h * 0.045; marks += `M${P([x, y - 1.2])} L${P([x - side * q, y])} L${P([x, y + 1.3])}Z `; }
    const trunk = `<path d="${l}${rr}Z" fill="${bark}" ${c.ln(1.1)} stroke-linejoin="round"></path><path d="M${P([h * 0.014, 0])} L${P([tx(0.5) + h * 0.008, -h * 0.5])} L${P([tx(0.5) + h * 0.02, -h * 0.5])} L${P([h * 0.044, 0])}Z" fill="#B9AFA6" opacity="0.6"></path><path d="${marks}" fill="#3A2E2A"></path>`;
    return back.reverse().join("") + trunk + front.reverse().join("");
  },
  // arching fronds, each one clean feathery shape with a pale rib
  fern: (c, r, stage) => {
    const h = r.h * growOf(stage), out: string[] = [];
    const g = c.look.budGreen || c.trait === "silver" ? c.green : mix(c.green, c.cw.p, 0.8), rib = c.look.budGreen ? shade(g, 0.35) : c.cw.key === "paintedsilver" ? "#8A3A5A" : shade(g, 0.4);
    const frond = (a0: number, len: number) => {
      const a = rad(a0 + (c.r() - 0.5) * 7), ex = Math.sin(a) * len * 0.98, ey = -Math.cos(a) * len * 0.86 + Math.abs(Math.sin(a)) * len * 0.1, cx = Math.sin(a) * len * 0.3, cy = -len * 0.74;
      const pt = (t: number) => [2 * (1 - t) * t * cx + t * t * ex, 2 * (1 - t) * t * cy + t * t * ey];
      const dir = (t: number) => (Math.atan2(2 * (1 - t) * cx + 2 * t * (ex - cx), -(2 * (1 - t) * cy + 2 * t * (ey - cy))) * 180) / Math.PI;
      c.reach(ex, len * 0.06);
      const n = 10, wide = (t: number) => len * 0.27 * Math.min(1, 0.45 + t * 2.4) * Math.pow(1 - t, 0.75) + 0.6;
      const side = (s: number) => {
        const p: string[] = []; let veins = "";
        for (let i = 0; i < n; i++) {
          const t = 0.16 + (i / n) * 0.8, [x, y] = pt(t), d = dir(t), w = wide(t), tip = rad(d + s * 68), [nx, ny] = pt(Math.min(1, t + 0.8 / n)), fw = rad(d), half = len * 0.034;
          const X = x + Math.sin(tip) * w, Y = y - Math.cos(tip) * w, ox = Math.sin(fw) * half, oy = -Math.cos(fw) * half;
          p.push(`Q${P([X - ox * 0.9, Y - oy * 0.9, X, Y])} Q${P([X + ox * 1.1, Y + oy * 1.1, nx + Math.sin(tip) * 0.9, ny - Math.cos(tip) * 0.9])}`);
          veins += `M${P([x, y])} L${P([x + Math.sin(tip) * w * 0.72, y - Math.cos(tip) * w * 0.72])} `;
        }
        return [p.join(" "), veins];
      };
      const [sx, sy] = pt(0.14), rib0 = `M0 0 Q${P([cx, cy, ex, ey])}`, [L, vl] = side(-1), [Rr, vr] = side(1);
      const half = (d: string) => `M${P([sx, sy])} ${d} L${P([ex, ey])} Q${P([(pt(0.6)[0]), pt(0.6)[1], ...pt(0.45)])} Z`;
      const litLeft = lightAt(a0 - 68) >= lightAt(a0 + 68);
      out.push(`<path d="${rib0}" stroke="${INK}" stroke-width="2.7" fill="none" stroke-linecap="round"></path><path d="${half(L)}${half(Rr)}" fill="${INK}" ${c.ln(2)} stroke-linejoin="round"></path><path d="${half(L)}" fill="${shade(g, litLeft ? 0.06 : -0.2)}"></path><path d="${half(Rr)}" fill="${shade(g, litLeft ? -0.2 : 0.06)}"></path><path d="${vl}${vr}" stroke="${shade(g, -0.38)}" stroke-width="0.5" opacity="0.55"></path><path d="${rib0}" stroke="${rib}" stroke-width="1.2" fill="none" stroke-linecap="round"></path>`);
    };
    const curl = (a0: number, len: number) => {
      const x = Math.sin(rad(a0)) * len, y = -Math.cos(rad(a0)) * len, q = h * 0.055, s = a0 < 0 ? -1 : 1;
      const d = `M0 0 Q${P([x * 0.2, y * 0.6, x, y])} c${P([0, -q * 1.9, s * q * 2.5, -q * 1.9, s * q * 2.5, 0])} c${P([0, q * 1.5, -s * q * 1.8, q * 1.4, -s * q * 1.6, 0])}`;
      out.push(`<path d="${d}" fill="none" stroke="${INK}" stroke-width="3.8" stroke-linecap="round"></path><path d="${d}" fill="none" stroke="${shade(g, 0.16)}" stroke-width="2.2" stroke-linecap="round"></path>`);
    };
    for (const [a, l] of [[-24, 1.05], [22, 1.08], [-52, 1.06], [54, 1.04], [-80, 0.8], [80, 0.8]]) if (stage > 2 || Math.abs(a) > 30) frond(a, h * l);
    if (stage > 2) frond(-3, h * 0.98);
    curl(-13, h * (stage === 2 ? 0.7 : 0.34)); curl(12, h * (stage === 2 ? 0.55 : 0.26));
    out.push(`<path d="M-5.5 0 C-5 -4 5 -4 5.5 0 C4 1.6 -4 1.6 -5.5 0Z" fill="#6B4E36" ${c.ln(0.8)}></path>`);
    return out.join("");
  },
  // tall bare stalks with broad separate leaflets, and rusty flowering plumes in the middle
  royalfern: (c, r, stage) => {
    const h = r.h * growOf(stage), out: string[] = [], known = !c.look.budGreen;
    const g = !known || c.trait === "silver" ? c.green : mix(c.green, c.cw.p, 0.85), stalk = known && c.cw.key === "purplestem" ? "#7A3A68" : known && c.cw.key === "bronze" ? "#8A5230" : "#7E9450";
    const frond = (x1: number, top: number, bend: number) => {
      const y1 = -top, cx = x1 * 0.25 + bend, cy = -top * 0.62;
      const pt = (t: number) => [2 * (1 - t) * t * cx + t * t * x1, 2 * (1 - t) * t * cy + t * t * y1];
      let dark = "", lit = "", ribs = "";
      const n = 6;
      for (let i = 0; i < n; i++) {
        const t = 0.4 + (i / n) * 0.58, [x, y] = pt(t), [x2, y2] = pt(Math.min(1, t + 0.02)), d = (Math.atan2(x2 - x, -(y2 - y)) * 180) / Math.PI;
        const len = h * 0.165 * (1 - Math.abs(t - 0.6) * 0.95), w = len * 0.23;
        for (const s of [-1, 1]) { const a = d + s * 66, p = leafAt(x, y, a, len, w, 0.95); if (s < 0) lit += p; else dark += p; ribs += `M${P([x + Math.sin(rad(a)) * len * 0.15, y - Math.cos(rad(a)) * len * 0.15])} L${P([x + Math.sin(rad(a)) * len * 0.8, y - Math.cos(rad(a)) * len * 0.8])} `; }
        c.reach(x, len);
      }
      const [ex, ey] = pt(1); lit += leafAt(ex, ey, x1 * 0.6, h * 0.13, h * 0.032, 0.95);
      const s = `M0 0 Q${P([cx, cy, x1, y1])}`;
      return `<path d="${s}" stroke="${INK}" stroke-width="2.7" fill="none" stroke-linecap="round"></path>${sprayOf(c, dark, lit, g, ribs)}<path d="${s}" stroke="${stalk}" stroke-width="1.5" fill="none" stroke-linecap="round"></path>`;
    };
    out.push(frond(-h * 0.13, h * 0.9, -2), frond(h * 0.15, h * 0.88, 2));
    if (stage >= 3) for (const [x, y] of [[-0.02, 1.0], [0.07, 0.86], [-0.09, 0.84]]) {
      const X = x * h, Y = -y * h, rust = stage >= 4 ? "#B4713C" : shade(c.green, 0.1);
      let beads = "";
      for (let i = 0; i < 8; i++) for (const s of [-1, 1]) { const q = i / 8; beads += leafAt(X * (0.72 + q * 0.28), Y * (0.72 + q * 0.28), s * (52 - q * 20), h * 0.062 * (1 - q * 0.5), h * 0.017, 0.9); }
      out.push(stem(c, 0, 0, X, Y, X * 0.2, 1.3, stage >= 4 ? "#9A6A3A" : stalk), `<path d="${beads}" fill="${rust}" stroke="${shade(rust, -0.55)}" stroke-width="0.7" stroke-linejoin="round"></path>`);
    }
    out.push(frond(-h * 0.31, h * 0.64, -4), frond(h * 0.32, h * 0.62, 4));
    if (stage >= 3) out.push(frond(h * 0.02, h * 0.56, 1));
    out.push(`<path d="M-6 0 C-5 -4.5 5 -4.5 6 0 C4 1.6 -4 1.6 -6 0Z" fill="#5E4230" ${c.ln(0.8)}></path>`);
    return out.join("");
  },
  // a twiggy fan: red-brown stems, narrow leaves at the ends, upright catkins along the wood
  myrtle: (c, r, stage) => {
    const h = r.h * growOf(stage), wood = "#94543A", g = c.green, out: string[] = [];
    const twigs = [[-0.36, 0.74], [0.35, 0.76], [-0.2, 0.93], [0.21, 0.92], [0.0, 1.0], [-0.42, 0.48], [0.42, 0.5], [-0.26, 0.62], [0.24, 0.6], [-0.05, 0.7]];
    twigs.forEach(([x, y], i) => {
      const X = x * h, Y = -(y * h - h * 0.12), front = i > 6, bend = X * -0.12, at = (t: number) => [X * t * (0.75 + t * 0.25) - bend * t * (1 - t), Y * t];
      let dark = "", lit = "", ribs = "";
      const lean = x * 85;
      for (const a of [-72, -44, -18, 8, 34, 64]) { const len = h * 0.2 * (1 - Math.abs(a) / 260), p = leafAt(X, Y, lean + a, len, h * 0.043, 0.88); if (lightAt(lean + a) > 0.42) lit += p; else dark += p; ribs += `M${P([X, Y])} L${P([X + Math.sin(rad(lean + a)) * len * 0.75, Y - Math.cos(rad(lean + a)) * len * 0.75])} `; }
      for (const [t, s] of [[0.84, -1], [0.78, 1]]) { const [lx, ly] = at(t); dark += leafAt(lx, ly, lean + s * 70, h * 0.13, h * 0.034, 0.88); }
      c.reach(X, h * 0.16);
      out.push(stem(c, x * 5, 0, X, Y, -bend, front ? 1.7 : 1.5, front ? wood : shade(wood, -0.18)), sprayOf(c, dark, lit, front ? g : shade(g, -0.08), ribs));
      if (stage >= 3 && (front || i % 2 === 0)) for (let j = 0; j < 4; j++) {
        const [cx, cy] = at(0.38 + j * 0.13), s = j % 2 ? 1 : -1, l = h * (stage >= 4 ? 0.105 : 0.07);
        out.push(`<g transform="translate(${f1(cx)} ${f1(cy)}) rotate(${f1(lean * 0.6 + s * 38)})"><path d="M0 0.5 C${P([l * 0.42, -l * 0.1, l * 0.36, -l * 0.9, 0, -l])} C${P([-l * 0.36, -l * 0.9, -l * 0.42, -l * 0.1, 0, 0.5])}Z" fill="${stage >= 4 ? c.pet(s < 0 ? "l" : "m") : c.leafFill("l", shade(g, 0.2))}" ${stage >= 4 ? c.stroke(0.85) : c.ln(0.6)}></path><path d="M${P([-l * 0.2, -l * 0.35])} h${f1(l * 0.4)} M${P([-l * 0.2, -l * 0.62])} h${f1(l * 0.4)}" stroke="${stage >= 4 ? c.cw.e ?? shade(c.cw.p, -0.35) : shade(g, -0.3)}" stroke-width="0.55"></path></g>`);
      }
    });
    return out.join("");
  },
  // a low mountain pine: crooked wood, brushes of long needles, pale new shoots and fat cones
  mugo: (c, r, stage) => {
    const h = r.h * growOf(stage), out: string[] = [], wood = "#8A5A3C", g = c.green, snow = c.cw.key === "snowtipped" && !c.look.budGreen;
    const arms = [[-0.4, 0.34], [0.41, 0.36], [-0.3, 0.6], [0.31, 0.62], [-0.02, 0.8], [-0.17, 0.42], [0.18, 0.44], [0.0, 0.28]];
    for (const [x, y] of arms) out.push(`<path d="M${P([x * 6, 0])} Q${P([x * h * 1.05, -y * h * 0.25, x * h, -y * h])}" stroke="${INK}" stroke-width="5" fill="none" stroke-linecap="round"></path>`);
    for (const [x, y] of arms) out.push(`<path d="M${P([x * 6, 0])} Q${P([x * h * 1.05, -y * h * 0.25, x * h, -y * h])}" stroke="${wood}" stroke-width="3.4" fill="none" stroke-linecap="round"></path>`);
    arms.forEach(([x, y], i) => {
      const X = x * h, Y = -y * h, R0 = h * (i > 4 ? 0.215 : 0.235), lean = x * 70, n = 13;
      let d = "", hi = "", lo = "";
      for (let j = 0; j <= n; j++) {
        const a = lean - 125 + (250 * j) / n, len = R0 * (1 - Math.abs(j / n - 0.5) * 0.5) * (0.93 + c.r() * 0.14), b = a + 125 / n;
        d += `${j ? "L" : "M"}${P([X + Math.sin(rad(a)) * len, Y - Math.cos(rad(a)) * len])} ` + (j < n ? `L${P([X + Math.sin(rad(b)) * len * 0.66, Y - Math.cos(rad(b)) * len * 0.66])} ` : "");
        const s = `M${P([X + Math.sin(rad(a)) * R0 * 0.12, Y - Math.cos(rad(a)) * R0 * 0.12])} L${P([X + Math.sin(rad(a)) * len * 0.8, Y - Math.cos(rad(a)) * len * 0.8])} `;
        if (lightAt(a) > 0.15) hi += s; else lo += s;
      }
      c.reach(X, R0);
      out.push(`<path d="${d} Q${P([X, Y + R0 * 0.42, X + Math.sin(rad(lean - 125)) * R0 * 0.7, Y - Math.cos(rad(lean - 125)) * R0 * 0.7])}Z" fill="${c.leafFill(i > 4 ? "l" : "m", g)}" ${c.ln(1.1)} stroke-linejoin="round"></path><path d="${lo}" stroke="${shade(g, -0.35)}" stroke-width="0.8" stroke-linecap="round" opacity="0.8"></path><path d="${hi}" stroke="${shade(g, 0.34)}" stroke-width="0.9" stroke-linecap="round" opacity="0.85"></path>`);
      if (snow) out.push(`<path d="M${P([X - R0 * 0.62, Y - R0 * 0.42])} Q${P([X - R0 * 0.6, Y - R0 * 0.98, X, Y - R0 * 1.06])} Q${P([X + R0 * 0.6, Y - R0 * 0.98, X + R0 * 0.62, Y - R0 * 0.42])} Q${P([X + R0 * 0.42, Y - R0 * 0.62, X + R0 * 0.28, Y - R0 * 0.4])} Q${P([X + R0 * 0.1, Y - R0 * 0.68, X - R0 * 0.08, Y - R0 * 0.38])} Q${P([X - R0 * 0.28, Y - R0 * 0.66, X - R0 * 0.62, Y - R0 * 0.42])}Z" fill="#F7FAFC" stroke="#8FA3B4" stroke-width="0.8" stroke-linejoin="round"></path>`);
      else if (stage >= 3) out.push(`<path d="${leafAt(X, Y - R0 * 0.5, lean, R0 * 0.72, R0 * 0.105, 0.9)}${leafAt(X, Y - R0 * 0.5, lean - 24, R0 * 0.5, R0 * 0.09, 0.9)}${leafAt(X, Y - R0 * 0.5, lean + 24, R0 * 0.5, R0 * 0.09, 0.9)}" fill="#DCC58A" stroke="#7A5A34" stroke-width="0.7"></path>`);
    });
    if (stage >= 4) for (const [x, y, a] of [[-0.27, 0.36, 24], [0.29, 0.37, -22], [-0.08, 0.55, 8], [0.11, 0.22, -10]]) {
      const q = h * 0.075;
      let sc = ""; for (let i = 0; i < 4; i++) sc += `M${P([-q * (0.8 - i * 0.12), q * (0.75 - i * 0.55)])} q${P([q * 0.4, q * 0.5, q * (0.8 - i * 0.12), 0])} q${P([q * 0.4, q * 0.5, q * (0.8 - i * 0.12), 0])} `;
      out.push(`<g transform="translate(${f1(x * h)} ${f1(-y * h)}) rotate(${a})"><path d="M0 ${f1(q * 1.3)} C${P([q * 1.3, q * 1.1, q * 1.1, -q * 0.7, 0, -q * 1.5])} C${P([-q * 1.1, -q * 0.7, -q * 1.3, q * 1.1, 0, q * 1.3])}Z" fill="${c.pet("m")}" ${c.stroke(1)}></path><path d="${sc}" stroke="${c.cw.e ?? shade(c.cw.p, -0.4)}" stroke-width="0.8" fill="none"></path></g>`);
    }
    return out.join("");
  },
  // a soft bushy heap of big crinkled leaves, with small flowers tucked in where they join
  balm: (c, r, stage) => {
    const h = r.h * growOf(stage), g = c.green, out: string[] = [];
    const big = (x: number, y: number, a: number, len: number) => {
      const w = len * 0.43, L = -len, t = toneOf(a);
      // scalloped edge, and side veins that make it look crinkled
      const half = (s: number) => `Q${P([s * w * 0.75, L * -0.06, s * w * 0.95, L * 0.16])} Q${P([s * w * 1.32, L * 0.26, s * w * 1.02, L * 0.38])} Q${P([s * w * 1.18, L * 0.52, s * w * 0.8, L * 0.6])} Q${P([s * w * 0.82, L * 0.76, s * w * 0.42, L * 0.8])} Q${P([s * w * 0.3, L * 0.95, 0, L])}`;
      c.reach(x, len);
      const rev = `M0 ${f1(L * 0.06)} ${half(1)} M0 ${f1(L * 0.06)} ${half(-1)}`;
      return `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(a)})"><path d="${rev}" fill="${c.leafFill(t, g)}" ${c.ln(1.7)} stroke-linejoin="round"></path><path d="${rev}" fill="${c.leafFill(t, g)}"></path><path d="M0 0 V${f1(L * 0.86)} M0 ${f1(L * 0.25)} L${P([w * 0.65, L * 0.4])} M0 ${f1(L * 0.25)} L${P([-w * 0.65, L * 0.4])} M0 ${f1(L * 0.48)} L${P([w * 0.5, L * 0.63])} M0 ${f1(L * 0.48)} L${P([-w * 0.5, L * 0.63])}" stroke="${shade(g, -0.34)}" stroke-width="0.65" fill="none" stroke-linecap="round" opacity="0.8"></path></g>`;
    };
    const stems2: number[][] = [[-0.36, 0.72], [0.37, 0.7], [-0.17, 0.92], [0.18, 0.94], [0, 0.78]];
    const knots: string[] = [];
    stems2.forEach(([x, y], i) => {
      const X = x * h, Y = -y * h;
      out.push(stem(c, x * 8, 0, X, Y * 0.9, X * 0.15, 1.7));
      for (const t of i < 4 ? [0.34, 0.62, 0.86] : [0.24, 0.5, 0.78]) {
        const px = X * t + X * 0.12 * t, py = Y * t * 0.95, len = h * 0.27 * (1.1 - t * 0.42);
        out.push(big(px, py, x * 60 - 74, len), big(px, py, x * 60 + 74, len));
        if (stage >= 3 && t > 0.4) knots.push(drawHead(c, r, { x: px, y: py - 0.5, a: 0, s: (r.s ?? 3) * (stage === 3 ? 0.8 : 1) }, stage));
      }
      out.push(big(X * 1.05, Y * 0.9, x * 50 - 26, h * 0.17), big(X * 1.05, Y * 0.9, x * 50 + 26, h * 0.17));
      if (stage >= 4) knots.push(drawHead(c, r, { x: X * 1.06, y: Y * 0.94, a: 0, s: (r.s ?? 3) * 0.95 }, 4));
      out.push(...knots.splice(0));
    });
    return out.join("");
  },
  // no leaves at all: jointed fleshy fingers that branch in pairs, with coloured tips
  samphire: (c, r, stage) => {
    const h = r.h * growOf(stage), g = c.green, out: string[] = [];
    const finger = (x: number, y: number, a0: number, n: number, w: number, bend: number) => {
      const beads: string[] = [], pts: number[][] = []; let a = a0;
      for (let i = 0; i < n; i++) {
        const len = w * 1.65, x2 = x + Math.sin(rad(a)) * len, y2 = y - Math.cos(rad(a)) * len, tip = i >= n - 2 && stage >= 4, ww = w * (1 - i / (n * 3.2));
        beads.push(`<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(a)})"><path d="M${P([-ww * 0.36, 0.4])} C${P([-ww * 0.5, -len * 0.35, -ww * 0.72, -len * 0.7, -ww * 0.52, -len * 0.98])} Q0 ${f1(-len * 1.24)} ${f1(ww * 0.52)} ${f1(-len * 0.98)} C${P([ww * 0.72, -len * 0.7, ww * 0.5, -len * 0.35, ww * 0.36, 0.4])}Z" fill="${tip ? c.pet("m") : c.leafFill(a0 < 20 ? "l" : "m", g)}" ${tip ? c.stroke(1.05) : c.ln(0.95)} stroke-linejoin="round"></path><path d="M${P([-ww * 0.24, -len * 0.3])} V${f1(-len * 0.8)}" stroke="#FFFFFF" stroke-width="0.8" stroke-linecap="round" opacity="0.42"></path></g>`);
        x = x2; y = y2; a += bend; pts.push([x, y, a]);
      }
      c.reach(x, w);
      return { svg: beads.join(""), pts };
    };
    const n = 6, w = h * 0.105;
    const whole = (x: number, a: number, m: number, ww: number) => {
      const main = finger(x, 0, a, m, ww, -a * 0.12);
      const side = main.pts.slice(0, m - 2).map(([px, py, pa], i) => [-1, 1].map((s) => finger(px, py + 0.5, pa + s * 58, Math.max(2, m - 2 - i), ww * 0.8, s * -13).svg).join(""));
      return side.join("") + main.svg;
    };
    out.push(whole(-3, -40, 5, w * 0.92), whole(3, 40, 5, w * 0.92), whole(0, 0, n, w));
    return out.join("");
  },
  // straight stems, pairs of pointed toothed leaves well apart, and a tapering flower spike on each
  mint: (c, r, stage) => {
    const h = r.h * growOf(stage), out: string[] = [], choc = c.cw.key === "chocolate" && !c.look.budGreen && c.trait !== "silver", pine = c.cw.key === "pineapple" && !c.look.budGreen;
    const g = c.green, wood = choc ? "#6A3A4E" : STEM;
    const lf = (x: number, y: number, a: number, len: number) => {
      const w = len * 0.31, half = (s: number) => { let d = ""; for (let i = 1; i <= 5; i++) { const t = i / 5, ww = w * Math.sin(Math.PI * Math.pow(t, 0.62)) * 1.05; d += `L${P([s * (ww + (i < 5 ? 0.75 : 0)), -len * (t - 0.02)])} ${i < 5 ? `L${P([s * ww * 0.94, -len * (t + 0.035)])} ` : ""}`; } return d; };
      const d = `M0 0 ${half(1)}L0 ${f1(-len)} M0 0 ${half(-1)}L0 ${f1(-len)}`; c.reach(x, len);
      return `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(a)})"><path d="${d}" fill="${INK}" ${c.ln(1.7)} stroke-linejoin="round"></path><path d="${d}" fill="${pine ? "#F3EBC4" : c.leafFill(toneOf(a), g)}"></path>${pine ? `<path d="${leafPath(len * 0.86, w * 0.62, "lance")}" fill="${c.leafFill(toneOf(a), g)}"></path>` : ""}<path d="M0 0 V${f1(-len * 0.85)}" stroke="${choc ? "#8A4A5E" : shade(g, -0.34)}" stroke-width="0.75"></path></g>`;
    };
    for (const [x, y] of [[-0.3, 0.72], [0.31, 0.7], [-0.13, 0.9], [0.15, 0.94]]) {
      const X = x * h * 1.15, Y = -y * h * (stage >= 3 ? 0.72 : 0.92);
      out.push(stem(c, x * 9, 0, X, Y, 0, 1.7, wood));
      for (const [t, l] of [[0.24, 0.25], [0.52, 0.24], [0.8, 0.2], [1, 0.14]]) out.push(lf(x * 9 + (X - x * 9) * t, Y * t, x * 40 - 68 + t * 14, h * l), lf(x * 9 + (X - x * 9) * t, Y * t, x * 40 + 68 - t * 14, h * l));
      if (stage >= 3) out.push(drawHead(c, r, { x: X + x * 1.5, y: Y - 0.5, a: x * 26, s: r.s ?? 6 }, stage));
      else out.push(lf(X, Y, x * 40 - 18, h * 0.12), lf(X, Y, x * 40 + 18, h * 0.12));
    }
    return out.join("");
  },
  // big glossy kidney leaves low down, golden cups held above on branching stalks
  kingcup: (c, r, stage) => {
    const h = r.h * growOf(stage), g = c.green, out: string[] = [], front: string[] = [];
    const pad = (x: number, y: number, q: number, a: number) => {
      c.reach(x, q * 1.1);
      return `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${a})"><path d="M0 ${f1(q * 0.42)} C${P([q * 0.2, q * 0.95, q * 1.2, q * 0.85, q * 1.12, 0])} C${P([q * 1.05, -q * 0.75, q * 0.4, -q * 0.92, 0, -q * 0.9])} C${P([-q * 0.4, -q * 0.92, -q * 1.05, -q * 0.75, -q * 1.12, 0])} C${P([-q * 1.2, q * 0.85, -q * 0.2, q * 0.95, 0, q * 0.42])}Z" fill="${c.leafFill(x < -2 ? "l" : x > 7 ? "d" : "m", g)}" ${c.ln(1)}></path><path d="M0 ${f1(q * 0.42)} L0 ${f1(-q * 0.62)} M0 ${f1(q * 0.42)} L${P([q * 0.72, -q * 0.3])} M0 ${f1(q * 0.42)} L${P([-q * 0.72, -q * 0.3])} M0 ${f1(q * 0.42)} L${P([q * 0.8, q * 0.3])} M0 ${f1(q * 0.42)} L${P([-q * 0.8, q * 0.3])}" stroke="${shade(g, 0.32)}" stroke-width="0.7" opacity="0.8" fill="none"></path></g>`;
    };
    for (const [x, y, q, a] of [[-0.3, 0.3, 0.19, -24], [0.31, 0.29, 0.19, 22], [0.02, 0.36, 0.2, 2]]) out.push(stem(c, 0, 0, x * h, -y * h + 3, 0, 1.4), pad(x * h, -y * h, q * h, a));
    for (const [x, y, q, a] of [[-0.42, 0.13, 0.17, -34], [0.43, 0.12, 0.17, 32], [-0.17, 0.12, 0.19, -10], [0.17, 0.11, 0.19, 12]]) front.push(pad(x * h, -y * h, q * h, a));
    if (stage >= 3) for (const [x0, y0, x, y, k] of [[-0.05, 0.4, -0.36, 0.62, 0.92], [0.05, 0.4, 0.37, 0.64, 0.95], [0, 0.45, -0.13, 0.84, 1], [0.03, 0.5, 0.17, 0.92, 1.02], [0, 0.2, 0.03, 0.57, 0.9]]) {
      out.push(stem(c, x0 * h, -y0 * h * 0.3, x * h, -y * h, x * h * 0.25, 1.6), drawHead(c, r, { x: x * h, y: -y * h, a: x * 60, s: (r.s ?? 7.5) * k }, stage));
    }
    return out.join("") + front.join("");
  },
  // single globes, each sitting in its own green ruff on a short bare stalk
  aconite: (c, r, stage) => {
    const h = r.h * growOf(stage), out: string[] = [];
    const spots = [[-0.16, 0.92, 0.98], [0.2, 0.98, 1], [-0.46, 0.62, 0.92], [0.49, 0.64, 0.92], [0.03, 0.5, 1]];
    // young ones are just the ruff, then a green bud sits in it
    const head = (x: number, y: number, a: number, s: number) => stage >= 4 ? drawHead(c, r, { x, y, a, s }, 4)
      : `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(a)})">${ruff(c, s, true)}</g>${stage === 3 ? drawHead(c, r, { x, y, a, s: s * 1.15 }, 3) : ""}<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(a)})">${ruff(c, s, false)}</g>`;
    for (const [x, y, k] of spots) out.push(stem(c, x * h * 0.72, 0, x * h, -y * h * 0.86, x * 3, 1.6, "#8A9A52"), head(x * h, -y * h * 0.86, x * 34, (r.s ?? 6) * k));
    return out.join("");
  },
  // a flat rosette of long crinkled leaves with a posy sitting right in the middle
  primrose: (c, r, stage) => {
    const h = r.h * growOf(stage), g = c.green, out: string[] = [];
    const tongue = (a: number, len: number) => {
      const w = len * 0.2, L = -len; c.reach(0, Math.abs(Math.sin(rad(a))) * len);
      let v = ""; for (let i = 1; i < 6; i++) { const t = 0.18 + i * 0.125, ww = w * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.1)) * 0.85; v += `M0 ${f1(L * t)} L${P([ww, L * (t + 0.07)])} M0 ${f1(L * t)} L${P([-ww, L * (t + 0.07)])} `; }
      return `<g transform="translate(0 -1) rotate(${f1(a)})"><path d="M0 0 C${P([w * 0.45, L * 0.15, w * 0.7, L * 0.28, w * 0.95, L * 0.5])} Q${P([w * 1.25, L * 0.62, w * 0.98, L * 0.74])} Q${P([w * 0.98, L * 0.93, w * 0.4, L * 0.97])} Q0 ${f1(L * 1.05)} ${f1(-w * 0.4)} ${f1(L * 0.97)} Q${P([-w * 0.98, L * 0.93, -w * 0.98, L * 0.74])} Q${P([-w * 1.25, L * 0.62, -w * 0.95, L * 0.5])} C${P([-w * 0.7, L * 0.28, -w * 0.45, L * 0.15, 0, 0])}Z" fill="${c.leafFill(toneOf(a), g)}" ${c.ln(1)}></path><path d="${v}" stroke="${shade(g, -0.3)}" stroke-width="0.6" fill="none" opacity="0.75"></path><path d="M0 0 V${f1(L * 0.9)}" stroke="${shade(g, 0.5)}" stroke-width="1.1" stroke-linecap="round"></path></g>`;
    };
    for (const [a, l] of [[-14, 0.66], [16, 0.66], [-38, 0.74], [40, 0.74], [-60, 0.76], [62, 0.76], [-83, 0.72], [84, 0.72]]) out.push(tongue(a + (c.r() - 0.5) * 6, h * l));
    if (stage >= 3) for (const [x, y, k] of [[0, 0.86, 0.96], [-0.27, 0.7, 0.94], [0.27, 0.72, 0.94], [-0.36, 0.42, 0.9], [0.37, 0.43, 0.9], [0, 0.48, 1.02]]) out.push(stem(c, x * 5, -2, x * h, -y * h, 0, 1.3, "#A9BC78"), drawHead(c, r, { x: x * h, y: -y * h, a: x * 40, s: (r.s ?? 7) * k }, stage));
    return out.join("");
  },
  // a fruit tree: a short trunk that forks in plain sight, and a crown of separate leafy boughs with sky
  // between them, each bough carrying its own bunch of blossom or fruit
  orchard: (c, r, stage) => {
    const h = r.h * growOf(stage), g = c.green, bark = r.bark ?? "#7A5236", out: string[] = [], wide = r.form === "wide", up = r.form === "upright";
    // [across, up, size], the back ones first
    const boughs = wide ? [[-0.12, 0.84, 0.15], [0.13, 0.86, 0.15], [-0.33, 0.66, 0.15], [0.33, 0.68, 0.15], [0, 0.68, 0.16], [-0.19, 0.55, 0.12], [0.2, 0.55, 0.12]]
      : up ? [[0, 0.9, 0.13], [-0.15, 0.78, 0.135], [0.16, 0.76, 0.135], [-0.24, 0.57, 0.135], [0.25, 0.56, 0.135], [0.01, 0.64, 0.145], [0, 0.45, 0.1]]
      : [[-0.11, 0.86, 0.145], [0.14, 0.84, 0.145], [-0.29, 0.69, 0.15], [0.3, 0.66, 0.15], [0.01, 0.68, 0.155], [-0.22, 0.5, 0.125], [0.23, 0.48, 0.125]];
    const fy = -h * 0.27, tw = h * 0.042;
    for (const [x, y] of boughs) out.push(`<path d="M0 ${f1(fy)} Q${P([x * h * 0.35, fy - (y * h + fy) * 0.62, x * h * 0.9, -y * h])}" stroke="${INK}" stroke-width="${f1(tw * 0.8 + 1.8)}" fill="none" stroke-linecap="round"></path>`);
    const trunk = `M${f1(-tw * 1.7)} 0 C${P([-tw * 0.9, -h * 0.05, -tw * 0.95, fy * 0.7, -tw * 0.85, fy - 1.5])} L${f1(tw * 0.85)} ${f1(fy - 1.5)} C${P([tw * 0.95, fy * 0.7, tw * 0.9, -h * 0.05, tw * 1.7, 0])}Z`;
    out.push(`<path d="${trunk}" fill="${bark}" ${c.ln(1.1)} stroke-linejoin="round"></path>`);
    for (const [x, y] of boughs) out.push(`<path d="M0 ${f1(fy + 1)} Q${P([x * h * 0.35, fy - (y * h + fy) * 0.62, x * h * 0.9, -y * h])}" stroke="${x > 0.1 ? shade(bark, -0.16) : bark}" stroke-width="${f1(tw * 0.8)}" fill="none" stroke-linecap="round"></path>`);
    out.push(`<path d="M${f1(tw * 0.35)} ${f1(-h * 0.03)} Q${P([tw * 0.2, fy * 0.5, tw * 0.45, fy * 0.95])}" stroke="${shade(bark, -0.32)}" stroke-width="1.2" fill="none" opacity="0.7" stroke-linecap="round"></path>`);
    const fruit = r.head === "fruit", s = r.s ?? 5.5, late: string[] = [];
    boughs.forEach(([x, y, k], i) => {
      const q = k * h, X = x * h, Y = -y * h;
      out.push(puff(c, X, Y, q, x * 200, 9, r.leaf === "round" ? 0.42 : 0.33, g, r.leaf === "round" ? 0.95 : 0.8));
      if (stage < 3) return;
      const spots = fruit ? [[-0.42, 0.5], [0.4, 0.62]] : wide ? [[-0.5, -0.12], [0.1, -0.55], [0.55, 0.02], [0, 0.32]] : [[-0.45, 0.02], [0.2, -0.45], [0.42, 0.3]];
      spots.forEach(([dx, dy], j) => {
        if (fruit && (i + j) % 7 === 6) return;
        const sp: Spot = { x: X + dx * q + (c.r() - 0.5) * 1.6, y: Y + dy * q + (c.r() - 0.5) * 1.6, a: fruit ? (c.r() - 0.5) * 16 : dx * 50, s: s * (0.86 + c.r() * 0.24) };
        const svg = drawHead(c, r, sp, stage, !fruit);
        if (fruit) late.push(svg); else out.push(svg);
      });
    });
    out.push(...late);
    if (stage >= 4 && !fruit) for (const [x, y, a] of [[-0.3, 0.3, 20], [-0.12, 0.16, -30], [0.2, 0.34, 60], [0.33, 0.14, 10], [0.13, 0.05, -15]]) out.push(`<path transform="translate(${f1(x * h)} ${f1(-y * h)}) rotate(${a})" d="M-1.900 0 Q0 -1.700 1.900 0 Q0 1.500 -1.900 0Z" fill="${c.cw.p}" ${c.stroke(0.45)}></path>`);
    return out.join("");
  },
  // big upright cups on dark branches, before the leaves: one at every tip and a few along the way
  magnolia: (c, r, stage) => {
    const h = r.h * growOf(stage), bark = "#6B4E3E", out: string[] = [], s = r.s ?? 11;
    const tips = [[-0.4, 0.62, 0.86], [-0.27, 0.8, 0.95], [-0.08, 0.93, 1], [0.13, 0.87, 0.98], [0.29, 0.76, 0.94], [0.41, 0.56, 0.86], [-0.17, 0.6, 0.86], [0.13, 0.62, 0.9], [-0.02, 0.73, 0.88]];
    const fx = (x: number) => (x < -0.05 ? -0.05 : x > 0.05 ? 0.05 : 0) * h, fy = -h * 0.3;
    const path = (x: number, y: number) => `M${P([0, -h * 0.2])} Q${P([fx(x) * 0.6, fy, fx(x) + x * h * 0.25, fy - h * 0.09])} Q${P([x * h * 0.85, -y * h * 0.72, x * h, -y * h + s * 0.35])}`;
    const w = (i: number) => (i < 6 ? 1.9 : 1.4);
    tips.forEach(([x, y], i) => out.push(`<path d="${path(x, y)}" stroke="${INK}" stroke-width="${f1(w(i) + 1.7)}" fill="none" stroke-linecap="round"></path>`));
    out.push(`<path d="M-5.500 0 C${P([-3, -h * 0.04, -3.1, -h * 0.16, -2.6, -h * 0.29])} L2.6 ${f1(-h * 0.29)} C${P([3.1, -h * 0.16, 3, -h * 0.04, 5.5, 0])}Z" fill="${bark}" ${c.ln(1.1)}></path>`);
    tips.forEach(([x, y], i) => out.push(`<path d="${path(x, y)}" stroke="${x > 0.1 ? shade(bark, -0.14) : bark}" stroke-width="${f1(w(i))}" fill="none" stroke-linecap="round"></path>`));
    out.push(`<path d="M1.200 -3 Q${P([0.8, -h * 0.14, 1.3, -h * 0.26])}" stroke="${shade(bark, -0.35)}" stroke-width="1.1" fill="none" opacity="0.7" stroke-linecap="round"></path>`);
    // a few young leaves
    let lit = "";
    for (const [x, y, a] of [[-0.31, 0.58, -70], [-0.33, 0.6, 20], [-0.1, 0.55, 40], [-0.07, 0.5, -40], [0.2, 0.52, -35], [0.32, 0.56, 75], [0.3, 0.6, 10], [0.04, 0.6, 35], [-0.2, 0.7, 60], [0.22, 0.7, -50], [-0.1, 0.76, -50], [0.09, 0.76, 50]]) lit += leafAt(x * h, -y * h, a, h * 0.1, h * 0.033, 0.8);
    out.push(sprayOf(c, "", lit, shade(c.green, 0.06)));
    if (stage >= 3) [...tips].map((t, i) => ({ t, i })).sort((a, b) => a.t[1] < b.t[1] ? 1 : -1).forEach(({ t: [x, y, k] }) => out.push(drawHead(c, r, { x: x * h, y: -y * h - s * 0.12, a: x * 34, s: s * k * 1.12 * (0.95 + c.r() * 0.1) }, stage, false)));
    return out.join("");
  },
  // spiny upright shoots, packed with small yellow pea flowers towards the tips
  gorse: (c, r, stage) => {
    const h = r.h * growOf(stage), g = c.green, out: string[] = [];
    const shoots = [[-34, 0.72, -0.12], [34, 0.72, 0.12], [-17, 0.9, -0.07], [18, 0.92, 0.07], [0, 0.98, 0], [-50, 0.52, -0.16], [50, 0.52, 0.16], [-25, 0.58, -0.05], [26, 0.6, 0.05], [2, 0.66, 0]];
    shoots.forEach(([a0, l, x0], n) => {
      const a = rad(a0), len = l * h, X = x0 * h, dark: string[] = [], lit: string[] = [], m = Math.max(7, Math.round(len / 5.6));
      for (let i = 1; i <= m; i++) {
        const t = i / m, x = X + Math.sin(a) * len * t, y = -Math.cos(a) * len * t, q = h * (0.17 - t * 0.075);
        for (const side of [-1, 1]) { const q2 = leafAt(x, y, a0 + side * (58 - t * 18) + (c.r() - 0.5) * 14, q * 1.05, q * 0.2, 0.45); (side * (a0 > 25 ? 1 : -1) > 0 || a0 < -25 ? lit : dark).push(q2); }
      }
      lit.push(leafAt(X + Math.sin(a) * len * 0.94, -Math.cos(a) * len * 0.94, a0, h * 0.11, h * 0.014, 0.5));
      c.reach(X + Math.sin(a) * len, h * 0.08);
      out.push(stem(c, X * 0.4, 0, X + Math.sin(a) * len, -Math.cos(a) * len, 0, 1.6, "#6E7A44"), sprayOf(c, dark.join(""), lit.join(""), n < 7 ? g : shade(g, 0.1)));
      if (stage >= 3) for (const [t, side] of [[0.46, 1], [0.6, -1], [0.74, 1], [0.88, -1], [1, 0]]) {
        if (n < 5 && t < 0.55) continue;
        out.push(drawHead(c, r, { x: X + Math.sin(a) * len * t + side * 2.4 * Math.cos(a), y: -Math.cos(a) * len * t + side * 2.4 * Math.sin(a), a: a0 * 0.5 + side * 22, s: (r.s ?? 4.2) * (1.08 - t * 0.2) }, stage));
      }
    });
    return out.join("");
  },
  // a vine up a cane, with curling tendrils and long stalks that hold the flowers well clear of it
  sweetpea: (c, r, stage) => {
    const h = r.h * growOf(stage), g = c.green, out: string[] = [], s = r.s ?? 7.2;
    out.push(`<path d="M1 1 L0 ${f1(-h * 1.02)}" stroke="${INK}" stroke-width="3.600" stroke-linecap="round"></path><path d="M1 1 L0 ${f1(-h * 1.02)}" stroke="#C09A66" stroke-width="2.200" stroke-linecap="round"></path>`);
    let d = `M-3 0`; for (let i = 1; i <= 6; i++) d += ` Q${P([i % 2 ? 7.5 : -7.5, -h * (i - 0.5) / 6.4, 0, -h * i / 6.4])}`;
    out.push(`<path d="${d}" stroke="${INK}" stroke-width="3.200" fill="none" stroke-linecap="round"></path><path d="${d}" stroke="${shade(STEM, 0.1)}" stroke-width="1.900" fill="none" stroke-linecap="round"></path>`);
    for (const [y, side, k] of [[0.1, -1, 1.15], [0.17, 1, 1.15], [0.33, -1, 1], [0.44, 1, 0.95], [0.6, -1, 0.8], [0.74, 1, 0.65]]) {
      const X = side * 3, Y = -y * h, q = h * 0.17 * k;
      const lf = leafAt(X, Y, side * 58, q, q * 0.3, 0.8), lf2 = leafAt(X, Y, side * 98, q * 0.86, q * 0.27, 0.8);
      out.push(sprayOf(c, side > 0 ? lf2 : "", side > 0 ? lf : lf + lf2, g)); c.reach(X, q);
      out.push(`<path d="M${P([X + side * q * 0.7, Y - q * 0.5])} q${P([side * 4, -3, side * 5.5, -0.5])} q${P([side * 0.6, 2.6, -side * 1.6, 2.2])} q${P([-side * 1.6, -0.6, -side * 0.6, -1.9])}" stroke="${shade(STEM, -0.12)}" stroke-width="0.900" fill="none" stroke-linecap="round"></path>`);
    }
    if (stage >= 3) for (const [y0, x, y, k] of [[0.36, -0.27, 0.5, 1], [0.44, 0.28, 0.55, 1], [0.55, -0.25, 0.74, 0.98], [0.62, 0.26, 0.79, 0.98], [0.8, -0.13, 0.95, 0.92], [0.84, 0.14, 1.0, 0.92]]) {
      out.push(stem(c, 0, -y0 * h, x * h, -y * h, 0, 1.2, shade(STEM, 0.08)));
      out.push(drawHead(c, r, { x: x * h + Math.sign(x) * s * 0.1, y: -y * h + s * 0.95, a: x * 40, s: s * k * 0.86 }, stage), drawHead(c, r, { x: x * h, y: -y * h - s * 0.35, a: x * 30, s: s * k }, stage));
    }
    return out.join("");
  },
  // slim spires with room between the stars, buds still closed at the top
  asphodel: (c, r, stage) => {
    const h = r.h * growOf(stage), out: string[] = [], s = r.s ?? 5.2;
    for (const [a, l] of [[-34, 0.52], [34, 0.5], [-20, 0.62], [21, 0.6], [-7, 0.5], [9, 0.54], [-50, 0.38], [50, 0.36]]) out.push(leaf(c, a * 0.09, 0, a, h * l, 3.2, "strap"));
    for (const [x, y, k] of [[-0.36, 0.76, 0.94], [0.36, 0.8, 0.95], [0, 1, 1]]) {
      const X = x * h, Y = -y * h, at = (t: number) => [X * (0.25 + 0.75 * t) + 0, Y * t];
      out.push(stem(c, X * 0.2, 0, X, Y, X * 0.12, 1.7, c.look.budGreen ? STEM : mix(STEM, c.cw.c ?? c.cw.e ?? "#B8601A", stage >= 4 ? 0.4 : 0)));
      if (stage < 3) continue;
      for (const t of [1.0, 0.94, 0.88]) { const [bx, by] = at(t); out.push(`<ellipse cx="${f1(bx + (t === 0.94 ? 1.8 : t === 0.88 ? -2 : 0))}" cy="${f1(by)}" rx="1.700" ry="2.600" fill="${stage >= 4 ? c.pet("m") : c.leafFill("l", shade(c.green, 0.25))}" ${stage >= 4 ? c.stroke(0.7) : c.ln(0.7)}></ellipse>`); }
      for (const [t, side] of [[0.8, 1], [0.7, -1], [0.57, 1], [0.44, -1]]) { const [bx, by] = at(t), q = s * k * (1.22 - t * 0.42); c.reach(bx + side * q * 0.75, q); out.push(drawHead(c, r, { x: bx + side * q * 0.75, y: by, a: side * 16, s: q }, stage)); }
    }
    return out.join("");
  },
  // tall trumpets, narrow at the foot, with a rolled lip and a lid held up like a little roof
  pitcher: (c, r, stage) => {
    const h = r.h * growOf(stage), out: string[] = [];
    for (const [a, l] of [[-52, 0.4], [52, 0.4], [-30, 0.5], [32, 0.48]]) out.push(leaf(c, a * 0.05, 0, a, h * l, 3.6, "strap"));
    const trumpet = (x: number, l: number, lean: number, k: number) => {
      const L = -l * h, w = h * 0.115 * k, b = h * 0.03, open = stage >= 4, col = c.look.budGreen && stage < 4 ? c.green : c.cw.p, tip = c.look.budGreen && stage < 4 ? shade(c.green, 0.25) : c.cw.t ?? shade(c.cw.p, 0.3), foot = c.look.budGreen && stage < 4 ? shade(c.green, -0.12) : c.cw.e ?? "#7FA052";
      const id = `pt${hashStr(col + tip + foot).toString(36)}`;
      c.defs.set(id, `<linearGradient id="${id}" x1="0.5" y1="1" x2="0.5" y2="0"><stop offset="0.05" stop-color="${foot}"></stop><stop offset="0.5" stop-color="${mix(foot, tip, 0.65)}"></stop><stop offset="0.8" stop-color="${tip}"></stop><stop offset="1" stop-color="${mix(tip, col, 0.55)}"></stop></linearGradient>`);
      const body = `M${f1(-b)} 0 C${P([-b * 1.2, L * 0.4, -w * 0.72, L * 0.6, -w, L])} L${f1(w)} ${f1(L)} C${P([w * 0.72, L * 0.6, b * 1.2, L * 0.4, b, 0])}Z`;
      c.reach(x + Math.sin(rad(lean)) * l * h, w * 1.3);
      const veins = [-0.62, -0.22, 0.22, 0.62].map((v) => `M${P([v * w, L * 0.97])} Q${P([v * w * 0.8, L * 0.7, v * b * 1.6, L * 0.38])} `).join("") + `M${P([-w * 0.62, L * 0.82])} L${P([-w * 0.2, L * 0.76])} M${P([w * 0.2, L * 0.86])} L${P([w * 0.6, L * 0.8])} M${P([-w * 0.18, L * 0.66])} L${P([w * 0.18, L * 0.7])}`;
      const lid = open ? `<path d="M${f1(-w * 0.35)} ${f1(L - w * 0.12)} C${P([-w * 1.55, L - w * 0.35, -w * 1.5, L - w * 1.35, 0, L - w * 1.6])} C${P([w * 1.5, L - w * 1.35, w * 1.55, L - w * 0.35, w * 0.35, L - w * 0.12])}Z" fill="${mix(tip, col, 0.35)}" ${c.stroke(1.05)}></path><path d="M0 ${f1(L - w * 0.25)} V${f1(L - w * 1.32)} M${f1(-w * 0.18)} ${f1(L - w * 0.45)} Q${P([-w * 0.6, L - w * 0.8, -w * 0.62, L - w * 1.05])} M${f1(w * 0.18)} ${f1(L - w * 0.45)} Q${P([w * 0.6, L - w * 0.8, w * 0.62, L - w * 1.05])}" stroke="${shade(col, -0.12)}" stroke-width="0.900" fill="none" stroke-linecap="round" opacity="0.85"></path>`
        : `<path d="M${f1(-w)} ${f1(L)} Q0 ${f1(L - w * 1.5)} ${f1(w)} ${f1(L)}Z" fill="${c.leafFill("l")}" ${c.ln(0.9)}></path>`;
      const lip = open ? `<ellipse cy="${f1(L)}" rx="${f1(w * 1.06)}" ry="${f1(w * 0.38)}" fill="${tip}" ${c.stroke(1)}></ellipse><ellipse cy="${f1(L + w * 0.03)}" rx="${f1(w * 0.76)}" ry="${f1(w * 0.23)}" fill="${shade(col, -0.55)}"></ellipse>` : "";
      return `<g transform="translate(${f1(x)} 0) rotate(${lean})">${open ? lid : ""}<path d="${body}" fill="url(#${id})" ${open ? c.stroke(1.1) : c.ln(1)} stroke-linejoin="round"></path>${stage >= 3 ? `<path d="${veins}" stroke="${shade(col, -0.1)}" stroke-width="0.900" fill="none" opacity="0.75" stroke-linecap="round"></path>` : ""}<path d="M${P([w * 0.86, L * 0.94])} Q${P([w * 0.58, L * 0.6, b * 0.9, L * 0.3])}" stroke="${shade(foot, -0.35)}" stroke-width="1.700" fill="none" opacity="0.4" stroke-linecap="round"></path><path d="M${P([-w * 0.74, L * 0.92])} Q${P([-w * 0.5, L * 0.68, -b * 1.1, L * 0.45])}" stroke="#FFF8EC" stroke-width="1.100" fill="none" opacity="0.55" stroke-linecap="round"></path>${open ? lip : lid}</g>`;
    };
    out.push(trumpet(-h * 0.1, 0.56, -15, 0.88), trumpet(h * 0.12, 0.62, 13, 0.92), trumpet(0, 0.76, -1, 1.05), trumpet(-h * 0.19, 0.34, -26, 0.76), trumpet(h * 0.2, 0.36, 25, 0.78));
    return out.join("");
  },
};

function habitSvg(c: Ctx, r: Recipe, stage: number): string {
  if (r.own) return OWN[r.own](c, r, stage);
  const R = c.r;
  const H = r.h, s = r.s ?? 9, nh = r.heads ?? 3;
  const grow = stage === 2 ? 0.62 : stage === 3 ? 0.85 : 1;
  const out: string[] = [];
  const heads: Spot[] = [];
  const wSpread = r.w ?? 14;
  const leafLen = r.leaf === "strap" || r.leaf === "blade" ? H * 0.5 : H * 0.3;
  const leafW = r.leaf === "strap" || r.leaf === "blade" ? 3.2 : r.leaf === "trefoil" ? leafLen * 0.95 : r.leaf === "round" || r.leaf === "heart" ? leafLen * 0.42 : leafLen * 0.3;
  switch (r.habit) {
    case "spray": {
      // stems fanning from the ground, heads at different heights
      const order = [...Array(nh).keys()];
      for (const i of order) {
        const f = nh === 1 ? 0 : i / (nh - 1) - 0.5;
        const hh = H * grow * (0.72 + 0.28 * (1 - Math.abs(f) * 1.4)) * (0.92 + R() * 0.12) - s * 0.8;
        const x = f * wSpread * 1.3 + (R() - 0.5) * 3;
        heads.push({ x, y: -hh, a: f * 30 + (R() - 0.5) * 10, s: s * (0.9 + R() * 0.2) });
        out.push(stem(c, f * 4, 0, x, -hh, f * -6, 1.8));
        if (r.leaf !== "blade" && r.leaf !== "strap") out.push(leaf(c, x * 0.4 + f * 2, -hh * 0.4, f <= 0 ? -55 : 55, leafLen * 0.6, leafW * 0.6, r.leaf), leaf(c, x * 0.65, -hh * 0.66, f <= 0 ? 50 : -50, leafLen * 0.45, leafW * 0.45, r.leaf));
      }
      out.unshift(basal(c, r, 7, leafLen, leafW));
      break;
    }
    case "mound": {
      if (r.leaf === "trefoil") {
        // a low carpet of three-leaf clovers with pom heads held just above it
        const W = wSpread * 1.9, lw = H * 0.26;
        const back: string[] = [], front: string[] = [];
        for (let i = 0; i < 11; i++) {
          const t = i / 10, x = (t - 0.5) * W + (R() - 0.5) * 3, row = i % 2;
          const a = (t - 0.5) * 50 + (R() - 0.5) * 16, l = H * (row ? 0.42 : 0.3) * (1 - Math.abs(t - 0.5) * 0.6);
          (row ? back : front).push(leaf(c, x * 0.5, 0, a, l + lw * 0.7, lw, "trefoil", undefined, true));
        }
        out.push(...back);
        for (let i = 0; i < nh; i++) {
          const t = nh === 1 ? 0.5 : i / (nh - 1);
          const x = (t - 0.5) * W * 0.75 + (R() - 0.5) * 3;
          const y = -H * grow * (0.7 + 0.3 * Math.sin(Math.PI * t)) + R() * 3;
          heads.push({ x, y, a: (t - 0.5) * 24, s: s * (0.85 + R() * 0.25) });
          out.push(stem(c, x * 0.5, -1, x, y, (t - 0.5) * 4, 1.2));
        }
        out.push(...front);
        break;
      }
      // a low dome of leaves dotted with heads
      out.push(basal(c, r, 7, leafLen * 1.1, leafW * 1.1, 1.15));
      const n = nh;
      for (let i = 0; i < n; i++) {
        const t = n === 1 ? 0.5 : i / (n - 1);
        const x = (t - 0.5) * wSpread * 1.7 + (R() - 0.5) * 3;
        const y = -H * grow * (0.55 + 0.4 * Math.sin(Math.PI * t)) + R() * 3;
        heads.push({ x, y, a: (t - 0.5) * 30, s: s * (0.85 + R() * 0.25) });
        out.push(stem(c, x * 0.4, -2, x, y, 0, 1.4));
      }
      break;
    }
    case "spike": {
      // upright stems lined with florets, smaller at the top
      out.push(basal(c, r, 6, leafLen, leafW));
      const n = nh;
      for (let k = 0; k < n; k++) {
        const f = n === 1 ? 0 : k / (n - 1) - 0.5;
        const x0 = f * wSpread * 1.0, top = -H * grow * (1 - Math.abs(f) * 0.25) * (0.94 + R() * 0.1);
        out.push(stem(c, x0 * 0.5, 0, x0, top, 0, 2));
        const florets = Math.round(12 * grow);
        for (let i = 0; i < florets; i++) {
          const t = i / florets; // 0 at the bottom of the spike
          const y = top * (0.38 + t * 0.6);
          const side = i % 2 ? 1 : -1;
          const fs = s * (1.05 - t * 0.55);
          heads.push({ x: x0 + side * fs * 0.62 * (1 - t * 0.5), y, a: side * 14, s: fs });
        }
      }
      // draw from the bottom up so upper florets overlap lower ones
      heads.sort((a, b) => b.y - a.y);
      break;
    }
    case "single": {
      const top = -H * grow + s;
      out.push(basal(c, r, 3, leafLen * 0.8, leafW * 0.8));
      out.push(stem(c, 0, 0, 2, top, -3, 2.2));
      out.push(leaf(c, 1, top * 0.4, -58, leafLen * 0.7, leafW * 0.7, r.leaf), leaf(c, 1.5, top * 0.58, 58, leafLen * 0.62, leafW * 0.62, r.leaf));
      for (let i = 1; i < nh; i++) { const side = i % 2 ? -1 : 1; const y = top * (0.62 - i * 0.04); const x = side * s * 1.25; out.push(stem(c, 1.5, y * 0.72, x, y, 0, 1.3)); heads.push({ x, y, a: side * 25, s: s * 0.62 }); }
      heads.push({ x: 2, y: top, a: -6 + (R() - 0.5) * 8, s: s * (0.95 + R() * 0.1) });
      break;
    }
    case "arch": {
      // arching stems with pendant flowers hanging below
      out.push(basal(c, r, 5, leafLen, leafW));
      const n = Math.max(1, Math.round(nh / 3));
      for (let k = 0; k < n; k++) {
        const side = n === 1 ? 1 : k % 2 ? -1 : 1;
        const ex = side * wSpread * (1.1 + R() * 0.3), top = -H * grow, ey = top * 0.6;
        out.push(`<path d="M0 0 Q${f1(side * 2)} ${f1(top * 1.05)} ${f1(ex)} ${f1(ey)}" stroke="${INK}" stroke-width="3.4" fill="none" stroke-linecap="round"></path><path d="M0 0 Q${f1(side * 2)} ${f1(top * 1.05)} ${f1(ex)} ${f1(ey)}" stroke="${STEM}" stroke-width="1.8" fill="none" stroke-linecap="round"></path>`);
        const per = Math.max(2, Math.round(nh / n));
        for (let i = 0; i < per; i++) {
          const t = 0.4 + (i / per) * 0.6;
          // point on the quadratic at t
          const cx = side * 2, cy = top * 1.05;
          const px = 2 * (1 - t) * t * cx + t * t * ex, py = 2 * (1 - t) * t * cy + t * t * ey;
          const drop = s * 0.9;
          out.push(`<path d="M${f1(px)} ${f1(py)} q${f1(side * 2)} ${f1(drop * 0.3)} ${f1(side * 1)} ${f1(drop)}" stroke="${STEM}" stroke-width="1" fill="none"></path>`);
          heads.push({ x: px + side * 1, y: py + drop + s * 0.15, a: side * -8, s: s * (1 - i * 0.07) });
        }
      }
      break;
    }
    case "bush":
    case "tree": {
      // A shrub or a tree built from leafy clusters. Each cluster is a spray of real leaves, and the
      // flowers (or fruit, or catkins) grow out of the clusters, so leaves of the clusters in front
      // overlap the flowers behind them instead of flowers sitting on top of a green ball.
      const tree = r.habit === "tree";
      const h = H * grow;
      const form = r.form ?? "dome";
      const ry = tree ? h * 0.3 : h * 0.42;
      const rx = ry * (tree ? (form === "wide" ? 1.1 : form === "upright" ? 0.72 : 0.9) : form === "wide" ? 1.0 : form === "upright" ? 0.66 : 0.8);
      const cy0 = tree ? -h + ry * 1.05 : -ry * 1.02;
      const g = c.green;
      const bark = r.bark ?? "#7A5236";
      const cr = ry * (tree ? 0.4 : 0.46); // a cluster's reach
      const N = Math.round((tree ? 13 : 11) * (form === "wide" ? 1.15 : 1));
      type Cl = { x: number; y: number; out: number; edge: number; heads: number };
      const cl: Cl[] = [];
      for (let i = 0; i < N; i++) {
        const t = (i + 0.5) / N, rad = Math.sqrt(t), ang = (i * GA * Math.PI) / 180 + R() * 0.3;
        const x = Math.cos(ang) * rad * rx * 0.8, y = cy0 + Math.sin(ang) * rad * ry * 0.74;
        cl.push({ x, y, out: (Math.atan2(x, -(y - cy0)) * 180) / Math.PI, edge: rad, heads: 0 });
      }
      if (!tree) for (const fx of [-0.62, 0, 0.62]) cl.push({ x: fx * rx, y: -cr * 0.75, out: fx * 120 || 180, edge: 0.9, heads: 0 });
      // trunk or woody stems, under everything
      if (tree) {
        const tw = 1.8 + h * 0.035, top = cy0 + ry * 0.35;
        out.push(`<path d="M${f1(-tw)} 0 C${P([-tw * 0.8, top * 0.5, -tw * 0.45, top * 0.85, -1, top])} L1 ${f1(top)} C${P([tw * 0.45, top * 0.85, tw * 0.8, top * 0.5, tw, 0])}Z" fill="${bark}" ${c.ln(1)}></path>`);
        if (r.bark === "#EDE6D6") out.push(`<path d="M${f1(-tw * 0.7)} ${f1(top * 0.25)} h${f1(tw * 0.8)} M${f1(tw * 0.05)} ${f1(top * 0.5)} h${f1(tw * 0.7)} M${f1(-tw * 0.5)} ${f1(top * 0.75)} h${f1(tw * 0.55)}" stroke="${INK}" stroke-width="1.3" stroke-linecap="round"></path>`);
        else out.push(`<path d="M${f1(tw * 0.25)} ${f1(top * 0.15)} q${f1(tw * 0.3)} ${f1(top * 0.3)} 0 ${f1(top * 0.6)}" stroke="${shade(bark, -0.35)}" stroke-width="0.8" fill="none" opacity="0.7"></path>`);
      } else {
        for (const fx of [-0.45, 0, 0.45]) out.push(stem(c, fx * 3, 0, fx * rx * 0.6, cy0 + ry * 0.4, fx * 4, 1.6, "#7A5A3E"));
      }
      // a dark mass behind the clusters so the gaps between them read as depth, not holes
      let mass = "", massF = "";
      for (const k of cl) { mass += `<circle cx="${f1(k.x)}" cy="${f1(k.y)}" r="${f1(cr * 0.82 + 0.9)}" fill="${INK}"></circle>`; massF += `<circle cx="${f1(k.x)}" cy="${f1(k.y)}" r="${f1(cr * 0.82)}" fill="${shade(g, -0.42)}"></circle>`; }
      out.push(mass, massF);
      if (tree) {
        // limbs reaching into the crown, seen through the gaps
        const top = cy0 + ry * 0.35;
        for (const k of cl.filter((_, i) => i % 3 === 0)) out.push(`<path d="M0 ${f1(top)} Q${f1(k.x * 0.3)} ${f1((top + k.y) / 2)} ${f1(k.x * 0.8)} ${f1(k.y)}" stroke="${shade(bark, -0.15)}" stroke-width="1.6" fill="none" stroke-linecap="round"></path>`);
      }
      // which clusters carry flowers: the outer ones first, spread round the edge
      const total = stage >= 3 ? nh : 0;
      const order = cl.map((k, i) => ({ i, w: k.edge * 0.35 + R() - (k.out > 120 || k.out < -120 ? 0.5 : 0) })).sort((a, b) => b.w - a.w);
      // spread the flowers out: each next one goes to a cluster far from the ones already chosen
      const chosen: number[] = [];
      for (let n2 = 0; n2 < total; n2++) {
        if (n2 >= cl.length) { cl[chosen[n2 % chosen.length]].heads++; continue; }
        let best = order[0].i, bestScore = -1;
        for (const o of order) {
          if (chosen.includes(o.i)) continue;
          const d = chosen.length ? Math.min(...chosen.map((j) => Math.hypot(cl[j].x - cl[o.i].x, cl[j].y - cl[o.i].y))) : 1;
          const sc = Math.min(d, cr * 1.3) * (0.6 + o.w);
          if (sc > bestScore) { bestScore = sc; best = o.i; }
        }
        chosen.push(best); cl[best].heads++;
      }
      const hangs = ["fruit", "berry", "plume", "cone"].includes(r.head);
      cl.sort((a, b) => a.y - b.y);
      const lk: Leaf = r.leaf === "small" ? "lance" : r.leaf;
      const needle = lk === "needle";
      const lw = lk === "round" || lk === "heart" ? cr * 0.42 : lk === "lobed" || lk === "holly" ? cr * 0.4 : cr * 0.32;
      const leaves = cl.map((k) => [...Array(6).keys()].map((j) => ({ a: k.out + (j / 5 - 0.5) * 230 + (R() - 0.5) * 20, len: cr * (0.78 + R() * 0.3) })));
      // outline pass: one ink edge round the whole mass of leaves
      let edge = "";
      cl.forEach((k, i) => {
        if (needle) { edge += `<path d="${tuftPath(k.x, k.y, cr * 0.9, i)}" fill="${INK}" stroke="${INK}" stroke-width="2"></path>`; c.reach(k.x, cr * 0.9); return; }
        for (const l of leaves[i]) edge += `<g transform="translate(${f1(k.x)} ${f1(k.y)}) rotate(${f1(l.a)})"><path d="${leafPath(l.len, lw, lk)}" fill="${INK}" stroke="${INK}" stroke-width="2"></path></g>`;
      });
      out.push(edge);
      const late: string[] = [];
      const flowers: { y: number; svg: string }[] = [];
      cl.forEach((k, i) => {
        if (needle) {
          // evergreen needles: a soft tuft with light needle strokes
          out.push(`<path d="${tuftPath(k.x, k.y, cr * 0.9, i)}" fill="${c.leafFill(k.out < -20 ? "l" : k.out > 60 ? "d" : "m")}" stroke="${shade(c.green, -0.55)}" stroke-width="0.6"></path>`);
          let st = "";
          for (let j = 0; j < 9; j++) { const a = (j * 40 + R() * 20) * Math.PI / 180, d0 = cr * 0.15, d1 = cr * (0.6 + R() * 0.2); st += `M${f1(k.x + Math.cos(a) * d0)} ${f1(k.y + Math.sin(a) * d0)} L${f1(k.x + Math.cos(a) * d1)} ${f1(k.y + Math.sin(a) * d1)} `; }
          out.push(`<path d="${st}" stroke="${shade(c.green, 0.25)}" stroke-width="0.9" stroke-linecap="round" opacity="0.8"></path><path d="M${f1(k.x + cr * 0.1)} ${f1(k.y + cr * 0.75)} q${f1(cr * 0.4)} ${f1(-cr * 0.1)} ${f1(cr * 0.62)} ${f1(-cr * 0.45)}" stroke="${shade(c.green, -0.35)}" stroke-width="1.4" fill="none" opacity="0.6"></path>`);
        } else {
          for (const l of leaves[i]) out.push(leaf(c, k.x, k.y, l.a, l.len, lw, lk, undefined, true));
        }
        for (let m = 0; m < k.heads; m++) {
          const spread = k.heads > 1 ? ((m / (k.heads - 1)) - 0.5) * 1.3 : 0;
          if (hangs) {
            // fruit and catkins hang below the leaves on a little stalk, in front of everything
            const hx = k.x + spread * cr * 0.8 + (R() - 0.5) * 2, top2 = k.y + cr * 0.3, drop = s * (r.head === "plume" ? 1.1 : 0.7);
            const hs = { x: hx, y: top2 + drop + s * (r.head === "plume" ? 0.1 : 0.45), a: r.head === "plume" ? 180 + (R() - 0.5) * 20 : (R() - 0.5) * 20, s: s * (0.85 + R() * 0.25) };
            if (stage >= 4) late.push(`<path d="M${f1(hx)} ${f1(top2)} q${f1((R() - 0.5) * 3)} ${f1(drop * 0.5)} 0 ${f1(drop)}" stroke="#5A3A22" stroke-width="0.9" fill="none"></path>` + drawHead(c, r, hs, 4, false));
          } else {
            const dist = cr * 0.32;
            const ang = ((k.out + spread * 70) * Math.PI) / 180;
            const hx = k.x + Math.sin(ang) * dist, hy = k.y - Math.cos(ang) * dist * 0.8;
            const hs = { x: hx, y: hy, a: (k.out + spread * 70) * 0.22, s: s * (0.82 + R() * 0.3) * (k.heads > 1 ? 0.8 : 1) };
            // flowers are drawn after all the leaf clusters (so none is lost behind the shrub), each
            // with two small leaves tucked over its lower edge, so it still grows out of the leaves
            flowers.push({ y: hy, svg: drawHead(c, r, hs, stage === 3 ? 3 : 4) });
            if (m === k.heads - 1 && !needle) flowers[flowers.length - 1].svg += leaf(c, hx - s * 0.35, hy + s * 0.72, -125 + (R() - 0.5) * 20, s * 0.85, s * 0.34, lk, undefined, true) + leaf(c, hx + s * 0.35, hy + s * 0.75, 125 + (R() - 0.5) * 20, s * 0.8, s * 0.32, lk, undefined, true);
          }
        }
      });
      out.push(...flowers.sort((a, b) => a.y - b.y).map((f) => f.svg), ...late);
      // a few petals drifting down from a blossom tree
      if (tree && stage >= 4 && r.head === "blossom") for (let i = 0; i < 4; i++) { const px = (R() - 0.5) * rx * 2.2, py = cy0 + ry * (0.9 + R() * 0.9); out.push(`<ellipse cx="${f1(px)}" cy="${f1(py)}" rx="1.5" ry="0.9" transform="rotate(${f1(R() * 180)} ${f1(px)} ${f1(py)})" fill="${c.cw.p}" stroke="${mix(INK, shade(c.cw.p, -0.5), 0.45)}" stroke-width="0.4"></ellipse>`); }
      break;
    }
    case "pine": {
      const h = H * grow, w = h * 0.34;
      out.push(`<rect x="-2.5" y="${f1(-h * 0.22)}" width="5" height="${f1(h * 0.22)}" fill="#7A5236" ${c.ln(1)}></rect>`);
      const tiers = 4;
      for (let i = 0; i < tiers; i++) {
        const y = -h * (0.18 + i * 0.2), ww = w * (1 - i * 0.2);
        out.push(`<path d="M${f1(-ww)} ${f1(y)} Q${f1(-ww * 0.4)} ${f1(y - h * 0.12)} 0 ${f1(y - h * 0.34)} Q${f1(ww * 0.4)} ${f1(y - h * 0.12)} ${f1(ww)} ${f1(y)} Q${f1(ww * 0.5)} ${f1(y - h * 0.035)} 0 ${f1(y - h * 0.02)} Q${f1(-ww * 0.5)} ${f1(y - h * 0.035)} ${f1(-ww)} ${f1(y)}Z" fill="${c.leafFill(i % 2 ? "m" : "l")}" ${c.ln(1)}></path>`);
        out.push(`<path d="M${f1(ww * 0.25)} ${f1(y - h * 0.04)} Q${f1(ww * 0.7)} ${f1(y - h * 0.03)} ${f1(ww * 0.9)} ${f1(y - h * 0.005)}" stroke="${shade(c.green, -0.4)}" stroke-width="1.6" fill="none" opacity="0.7"></path>`);
        // cones or berries hang from the tier's edge
        if (stage >= 4) for (const side of [-1, 1]) if ((i + (side > 0 ? 1 : 0)) % 2 === 0 && i < tiers - 1) {
          const hx = side * ww * (0.62 + R() * 0.2), hy = y + s * 0.4;
          out.push(drawHead(c, r, { x: hx, y: hy, a: (R() - 0.5) * 16, s }, 4, false));
        }
      }
      break;
    }
    case "rosette": {
      // a succulent: plump leaves in rings, a flower stalk when grown
      const rr = (H * grow) * 0.45;
      const leaves = [-78, -52, -26, 0, 26, 52, 78];
      for (const ring2 of [1, 0.72, 0.45]) {
        for (const a0 of leaves) {
          const a = a0 * (ring2 < 1 ? 0.8 : 1) + (ring2 === 0.72 ? 13 : 0);
          if (ring2 === 0.45 && Math.abs(a) > 40) continue;
          const len = rr * ring2 * 1.05, w = rr * 0.32 * ring2;
          const tipC: string | null = null;
          out.push(`<g transform="translate(0 -2) rotate(${f1(a)})"><path d="${leafPath(len, w, "fleshy")}" fill="${c.leafFill(toneOf(a))}" ${c.ln(0.9)}></path>${tipC ? `<path d="M${f1(-w * 0.35)} ${f1(-len * 0.88)} Q0 ${f1(-len * 1.04)} ${f1(w * 0.35)} ${f1(-len * 0.88)}" stroke="${tipC}" stroke-width="${f1(w * 0.3)}" fill="none" stroke-linecap="round"></path>` : ""}</g>`);
        }
      }
      if (stage === 4 || stage === 3) {
        for (let i = 0; i < nh; i++) {
          const side = i % 2 ? -1 : 1, tx = side * (4 + i * 3), ty = -H * (0.9 - i * 0.12);
          out.push(stem(c, side * 2, -rr * 0.5, tx, ty, side * 4, 1.4, "#8A9A5A"));
          // an aloe's flowers hang all the way down the top of the stalk
          if (r.head === "tube") for (const [t, sd, k] of [[0.52, -1, 1], [0.58, 1, 1], [0.7, -1, 0.95], [0.76, 1, 0.92], [0.88, -1, 0.82], [0.93, 1, 0.78], [1.03, 0, 0.7]]) heads.push({ x: side * 2 + (tx - side * 2) * t + sd * s * 0.75, y: -rr * 0.5 + (ty + rr * 0.5) * t + s * 0.4, a: -sd * 32, s: s * k });
          else for (const [dx, dy, k] of [[-0.7, 0.5, 0.85], [0.75, 0.6, 0.85], [0, -0.2, 1]]) heads.push({ x: tx + dx * s, y: ty + dy * s, a: side * 15 + dx * 20, s: s * k });
        }
      }
      break;
    }
    case "pond": {
      // pads on the ground, the flower sitting on top
      const pads = [[-12, -1, 9], [11, 0, 8], [1, 2, 7]];
      for (const [px, py, pr] of pads) { const ry = pr * 0.42; out.push(`<path d="M${px} ${py} L${f1(px + pr * 0.3)} ${f1(py - ry * 0.95)} A${pr} ${f1(ry)} 0 1 1 ${f1(px - pr * 0.3)} ${f1(py - ry * 0.95)}Z" fill="${c.leafFill(px < 0 ? "m" : "d")}" ${c.ln(0.9)}></path><path d="M${f1(px - pr * 0.5)} ${f1(py - ry * 0.2)} Q${px} ${f1(py + ry * 0.5)} ${f1(px + pr * 0.55)} ${f1(py - ry * 0.1)}" stroke="${shade(c.green, -0.3)}" stroke-width="0.7" fill="none" opacity="0.6"></path>`); }
      if (r.head === "lotus") {
        out.push(stem(c, 3, 0, 2, -H * grow + s * 1.4, 2, 2));
        out.push(`<g transform="translate(14 ${f1(-H * 0.55 * grow)}) rotate(14) scale(1 0.5)"><circle r="9" fill="${c.leafFill("m")}" ${c.ln(2)}></circle><circle r="2" fill="${shade(c.green, -0.3)}"></circle></g>`, stem(c, 10, 0, 14, -H * 0.55 * grow, 2, 1.6));
        heads.push({ x: 2, y: -H * grow + s * 1.4, a: 0, s });
      } else {
        for (let i = 0; i < nh; i++) heads.push({ x: -5 + i * 11, y: -6 - i * 3, a: 0, s: s * (1 - i * 0.15) });
      }
      break;
    }
    case "grass": {
      const h = H * grow;
      const blades = 9;
      for (let i = 0; i < blades; i++) {
        const arch = r.form === "wide", t = i / (blades - 1) - 0.5, lean = t * (arch ? 3.2 : 1.8), hh = h * (arch ? 0.6 : 0.7 + R() * 0.35) * (1 - Math.abs(t) * (arch ? 0.5 : 0.4)) * (arch ? 0.9 + R() * 0.3 : 1);
        const x = t * wSpread, tx = x + lean * 12;
        const col = shade(c.green, (R() - 0.5) * 0.25);
        out.push(`<path d="M${f1(x - 2.2)} 0 Q${f1(x + lean * 3)} ${f1(-hh * 0.6)} ${f1(tx)} ${f1(-hh)} Q${f1(x + lean * 5 + 2)} ${f1(-hh * 0.5)} ${f1(x + 2.2)} 0Z" fill="${c.leafFill(t < 0 ? "m" : "d", col)}" ${c.ln(0.8)}></path>`);
      }
      for (let i = 0; i < nh; i++) { const t = nh === 1 ? 0 : i / (nh - 1) - 0.5; const tx = t * wSpread * (r.form === "wide" ? 2.2 : 1.6), ty = -h * (r.form === "wide" ? 0.82 + (1 - Math.abs(t)) * 0.12 : 0.98 + (1 - Math.abs(t)) * 0.08); out.push(stem(c, t * 4, 0, tx, ty + s * 0.6, t * -4, 1.1, "#9A9A5A")); heads.push({ x: tx, y: ty, a: t * 30, s }); }
      break;
    }
    case "fern": {
      // arching fronds: a curved midrib lined with little leaflets, smaller towards the tip
      const h = H * grow;
      const fronds = [[-66, 0.66], [66, 0.66], [-42, 0.84], [42, 0.84], [-18, 0.97], [18, 0.97], [0, 0.9]];
      const g = c.look.budGreen ? c.green : mix(c.green, c.cw.p, 0.6), rib = c.look.budGreen ? shade(g, -0.45) : c.cw.e ?? shade(g, -0.45);
      const curls = stage === 2 ? 3 : stage === 3 ? 1 : 0;
      fronds.forEach((fr, i) => { if (i >= fronds.length - curls) fr[1] = -fr[1]; });
      for (const [a0, k0] of fronds) {
        if (k0 < 0) {
          // a fiddlehead: a young frond still rolled up in a tight spiral
          const k = -k0, len = h * k * 0.75, x1 = Math.sin((a0 * Math.PI) / 180) * len * 0.5, y1 = -len, r0 = len * 0.16;
          out.push(stem(c, 0, 0, x1, y1 + r0, a0 * 0.05, 1.4, g));
          out.push(`<path d="M${f1(x1)} ${f1(y1 + r0)} a${f1(r0)} ${f1(r0)} 0 1 1 ${f1(r0 * 0.9)} ${f1(-r0 * 1.2)} a${f1(r0 * 0.55)} ${f1(r0 * 0.55)} 0 1 1 ${f1(-r0 * 0.6)} ${f1(r0 * 0.5)}" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"></path><path d="M${f1(x1)} ${f1(y1 + r0)} a${f1(r0)} ${f1(r0)} 0 1 1 ${f1(r0 * 0.9)} ${f1(-r0 * 1.2)} a${f1(r0 * 0.55)} ${f1(r0 * 0.55)} 0 1 1 ${f1(-r0 * 0.6)} ${f1(r0 * 0.5)}" fill="none" stroke="${shade(g, 0.2)}" stroke-width="1.4" stroke-linecap="round"></path>`);
          continue;
        }
        const k = k0;
        const up = r.form === "upright" ? 0.62 : 1, len = h * k * (r.form === "upright" ? 0.95 : 1.12), rad = ((a0 * up + (R() - 0.5) * 6) * Math.PI) / 180;
        const ex = Math.sin(rad) * len * 0.95, ey = -Math.cos(rad) * len * 0.8 + Math.abs(Math.sin(rad)) * len * 0.12;
        const cx = Math.sin(rad) * len * 0.35, cy = -len * 0.85;
        const pt = (t: number) => [(1 - t) * (1 - t) * 0 + 2 * (1 - t) * t * cx + t * t * ex, 2 * (1 - t) * t * cy + t * t * ey];
        const tan = (t: number) => Math.atan2(2 * (1 - t) * cx + 2 * t * (ex - cx), -(2 * (1 - t) * cy + 2 * t * (ey - cy))) * 180 / Math.PI;
        c.reach(ex, len * 0.2);
        let fr = "";
        const n = 9;
        for (let i = n; i >= 1; i--) {
          const t = 0.12 + (i / n) * 0.86, [x, y] = pt(t), d = tan(t), pl = len * 0.2 * (1 - t * 0.7);
          for (const side of [-1, 1]) fr += leaf(c, x, y, d + side * 62, pl, pl * 0.32, "lance", g, true);
        }
        const [tx, ty] = pt(1);
        fr += leaf(c, tx, ty, tan(1), len * 0.08, len * 0.03, "lance", g, true);
        out.push(`<path d="M0 0 Q${f1(cx)} ${f1(cy)} ${f1(ex)} ${f1(ey)}" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"></path><path d="M0 0 Q${f1(cx)} ${f1(cy)} ${f1(ex)} ${f1(ey)}" fill="none" stroke="${rib}" stroke-width="1.2" stroke-linecap="round"></path>${fr}`);
      }
      out.push(`<ellipse cx="0" cy="-1.5" rx="4" ry="2.4" fill="#6B4E36" ${c.ln(0.7)}></ellipse>`);
      break;
    }
    case "herb": {
      const h = H * grow;
      const stems2 = [[-9, -7], [-3, -2], [3, 3], [9, 7]];
      for (const [x0, bend] of stems2) {
        const hh = h * (Math.abs(x0) < 5 ? 1 : 0.82) * (0.92 + R() * 0.12);
        out.push(stem(c, x0 / 3, 0, x0 + bend, -hh, 0, 1.6));
        for (let i = 1; i <= 4; i++) {
          const t = i / 4.6, x = x0 / 3 + (x0 * 0.67 + bend) * t, y = -hh * t;
          out.push(leaf(c, x, y, -62, 6.5, 2.8, r.leaf === "small" ? "lance" : r.leaf), leaf(c, x, y, 62, 6.5, 2.8, r.leaf === "small" ? "lance" : r.leaf));
        }
        const per = Math.max(1, Math.round(nh / 4));
        for (let i = 0; i < per; i++) heads.push({ x: x0 + bend + (i % 2 ? 2 : -2), y: -hh - 2 + i * 4, a: 0, s: s * (1 - i * 0.12) });
      }
      break;
    }
    case "cane": {
      // a climber tied to a little cane
      const h = H * grow;
      out.push(`<path d="M8 2 L6 ${f1(-h - 4)}" stroke="#B08A5A" stroke-width="2.4" stroke-linecap="round"></path><path d="M8 2 L6 ${f1(-h - 4)}" stroke="${INK}" stroke-width="0.6" opacity="0.6"></path>`);
      let d = `M0 0`;
      for (let i = 1; i <= 5; i++) d += ` Q${f1(i % 2 ? 14 : -4)} ${f1(-h * (i - 0.5) / 5)} ${f1(6)} ${f1(-h * i / 5)}`;
      out.push(`<path d="${d}" stroke="${INK}" stroke-width="3.2" fill="none"></path><path d="${d}" stroke="${STEM}" stroke-width="1.8" fill="none"></path>`);
      for (let i = 1; i <= 5; i++) out.push(leaf(c, i % 2 ? 11 : 0, -h * (i - 0.3) / 5, i % 2 ? 60 : -60, 8, 3.4, r.leaf));
      out.push(`<path d="M6 ${f1(-h * 0.4)} q-6 -3 -4 -8 q3 -3 4 1" stroke="${STEM}" stroke-width="0.9" fill="none"></path>`);
      for (let i = 0; i < nh; i++) { const side = i % 2 ? -1 : 1; heads.push({ x: 6 + side * (7 + R() * 3), y: -h * (0.45 + (i / nh) * 0.55), a: side * 20, s: s * (0.9 + R() * 0.2) }); }
      break;
    }
    case "tubes": {
      // pitcher plants: a few standing tubes
      out.push(basal(c, r, 4, leafLen * 0.8, leafW * 0.8));
      for (let i = 0; i < nh; i++) { const f = nh === 1 ? 0 : i / (nh - 1) - 0.5; const ss = s * grow * (0.75 + (1 - Math.abs(f)) * 0.35 + R() * 0.1); heads.push({ x: f * wSpread * 1.5, y: -ss * 1.0, a: f * 10, s: ss }); }
      break;
    }
  }
  if (stage >= 3) for (const sp of heads) out.push(drawHead(c, r, sp, stage === 3 ? 3 : 4));
  return out.join("");
}

// ---------- the whole plant ----------
const sparkle = (x: number, y: number, r: number) => `<path d="M${x} ${y - r} Q${x + r * 0.2} ${y - r * 0.2} ${x + r} ${y} Q${x + r * 0.2} ${y + r * 0.2} ${x} ${y + r} Q${x - r * 0.2} ${y + r * 0.2} ${x - r} ${y} Q${x - r * 0.2} ${y - r * 0.2} ${x} ${y - r} Z"></path>`;

/** The plant's SVG markup (soil at (0, 0)), and the defs it needs. `fid` is the paint filter's id. */
export function floraSvg(look: Look, fid: string): string {
  const r = look.recipe;
  const t = look.trait ?? null;
  let cw = look.cw;
  if (t === "night") cw = { ...cw, p: mix(cw.p, "#2A2450", 0.55), t: mix(cw.t ?? shade(cw.p, 0.28), "#6A6AB0", 0.5), e: mix(cw.e ?? shade(cw.p, -0.22), "#151230", 0.5) };
  if (t === "twotone") cw = { ...cw, t: mix(cw.p, "#FFF8EC", 0.9), e: shade(cw.e ?? cw.p, -0.3) };
  if (look.golden) cw = { ...cw, c: "#E8B830" };
  const green = t === "silver" ? "#C4D0CC" : (!look.budGreen && cw.leaf) || (r.green ?? GREEN);
  const c = new Ctx(look, cw, green);
  const scale = t === "giant" ? 1.18 : t === "tiny" ? 0.75 : 1;
  const st = look.stage;
  let body: string;
  if (st <= 0) body = `<ellipse cx="0" cy="-2" rx="6" ry="3" fill="#6B4E36"></ellipse><circle cx="1" cy="-4" r="1.8" fill="${look.golden ? "#E3B341" : "#C9A27E"}" stroke="${INK}" stroke-width="0.6"></circle>`;
  else if (st === 1) body = stem(c, 0, 0, 0, -11, 0, 1.8) + leaf(c, 0, -10, -55, 8, 3.6, "lance") + leaf(c, 0, -11, 55, 8, 3.6, "lance");
  else body = habitSvg(c, r, st);
  // keep clear of the neighbours: a plant never reaches further sideways than its share of a terrace
  const limit = 0.36 * Math.max(56, r.h + 22) * (t === "giant" ? 1.15 : 1);
  // a young plant shrinks by the same amount as it will when grown, so it grows into its spot
  let ext = c.ext;
  if (st === 2 || st === 3) { const full = new Ctx({ ...look, stage: 4 }, cw, green); habitSvg(full, r, 4); ext = Math.max(ext, full.ext); }
  const fit = ext * scale > limit ? limit / (ext * scale) : 1;
  if (fit < 1) body = `<g transform="scale(${fit.toFixed(3)})">${body}</g>`;
  const bloom = st === 4;
  const top = -r.h * scale;
  const halo = look.golden && bloom ? `<ellipse cx="0" cy="${f1(top * 0.55)}" rx="${f1(Math.max(34, r.h * 0.5))}" ry="${f1(r.h * 0.62)}" fill="url(#flgold)"></ellipse>` : "";
  if (halo) c.defs.set("flgold", `<radialGradient id="flgold"><stop offset="0" stop-color="#F6E7A0" stop-opacity="0.5"></stop><stop offset="0.6" stop-color="#F2D98A" stop-opacity="0.16"></stop><stop offset="1" stop-color="#F2D98A" stop-opacity="0"></stop></radialGradient>`);
  const glints = look.golden && bloom ? `<g class="pl-glint" fill="#F6E7A0" stroke="#C08A2E" stroke-width="0.6">${sparkle(-18, Math.round(top * 0.7), 4)}${sparkle(17, Math.round(top * 0.45), 3.2)}${sparkle(6, Math.round(top * 1.0), 2.6)}</g>` : "";
  const stars = t === "night" && bloom ? `<g fill="#F2D98A"><circle cx="-14" cy="${f1(top * 0.95)}" r="1.2"></circle><circle cx="12" cy="${f1(top * 1.05)}" r="1"></circle><circle cx="16" cy="${f1(top * 0.75)}" r="1.1"></circle></g>` : "";
  const defs = c.defs.size ? `<defs>${[...c.defs.values()].join("")}</defs>` : "";
  const worn = t && bloom && onLeaves(t, r.key) ? wornLook(t, r, body, `${fid}-${hashStr(`${r.key}${look.seed}${cw.key}${t}`).toString(36)}`) : { under: "", over: "", body };
  return `${defs}<g transform="scale(${scale})" data-fit="${fit.toFixed(2)}">${halo}${worn.under}<g filter="url(#${fid})">${worn.body}${worn.over}</g>${stars}${glints}</g>`;
}

/** A rare look on the leaves, for plants whose petals are too small (or missing) to show it: see
 *  looks.ts for which. Patterns are laid over the plant using the plant itself as the stencil. */
function wornLook(t: string, r: Recipe, body: string, id: string): { under: string; over: string; body: string } {
  const H = r.h * 1.5 + 20, box = `x="${f1(-H)}" y="${f1(-H)}" width="${f1(H * 2)}" height="${f1(H + 12)}"`;
  const lay = (defs: string, fills: string[], blend = "normal") => ({ under: "", body, over: `${defs}<mask id="${id}m" maskUnits="userSpaceOnUse" ${box} style="mask-type: alpha">${body}</mask><g mask="url(#${id}m)" style="mix-blend-mode: ${blend}">${fills.map((f) => `<rect ${box} ${f}></rect>`).join("")}</g>` });
  const fall = (stops: string) => `<linearGradient id="${id}g" x1="0" y1="${f1(-r.h)}" x2="0" y2="0" gradientUnits="userSpaceOnUse">${stops}</linearGradient>`;
  switch (t) {
    case "speckled":
      return lay(`<pattern id="${id}" width="7" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(18)"><circle cx="1.6" cy="1.8" r="1.15" fill="#FBF3E2"></circle><circle cx="5.2" cy="5.6" r="0.85" fill="#FBF3E2"></circle></pattern>`, [`fill="url(#${id})"`]);
    case "striped":
      return lay(`<pattern id="${id}" width="5.4" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><path d="M2.700 -0.200 Q4.700 2.500 2.700 5 Q0.700 7.500 2.700 10.200" stroke="#F1EBC4" stroke-width="1.250" fill="none"></path></pattern>`, [`fill="url(#${id})" opacity="0.8"`]);
    case "twotone":
      return lay(fall('<stop offset="0.1" stop-color="#FFD873"></stop><stop offset="0.5" stop-color="#D9788E" stop-opacity="0.85"></stop><stop offset="0.95" stop-color="#5A2A4A"></stop>'), [`fill="url(#${id}g)"`], "color");
    case "frost":
      return lay(`<pattern id="${id}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><path d="M1 3 H4 M2.500 1.500 V4.500" stroke="#F4FBFF" stroke-width="0.900" stroke-linecap="round"></path></pattern>` + fall('<stop offset="0" stop-color="#DDEFFA" stop-opacity="0.75"></stop><stop offset="0.8" stop-color="#BFDDF0" stop-opacity="0.15"></stop>'), [`fill="url(#${id}g)"`, `fill="url(#${id})"`]);
    case "glow":
      return { body, over: "", under: `<radialGradient id="${id}"><stop offset="0" stop-color="#FFF3B0" stop-opacity="0.75"></stop><stop offset="1" stop-color="#FFF3B0" stop-opacity="0"></stop></radialGradient><ellipse cx="0" cy="${f1(-r.h * 0.5)}" rx="${f1(r.h * 0.62)}" ry="${f1(r.h * 0.7)}" fill="url(#${id})"></ellipse>` };
    case "ruffled":
      // crimped edges
      return { over: "", under: "", body: `<filter id="${id}" x="-15%" y="-15%" width="130%" height="130%"><feTurbulence type="fractalNoise" baseFrequency="0.13" numOctaves="1" seed="8"></feTurbulence><feDisplacementMap in="SourceGraphic" scale="8" xChannelSelector="R" yChannelSelector="G"></feDisplacementMap></filter><g filter="url(#${id})">${body}</g>` };
    case "curled":
      return { over: "", under: "", body: `<filter id="${id}" x="-15%" y="-15%" width="130%" height="130%"><feTurbulence type="fractalNoise" baseFrequency="0.042" numOctaves="1" seed="5"></feTurbulence><feDisplacementMap in="SourceGraphic" scale="17" xChannelSelector="R" yChannelSelector="G"></feDisplacementMap></filter><g filter="url(#${id})">${body}</g>` };
  }
  return { under: "", over: "", body };
}

/** The paint filter: a hand-drawn wobble plus a little paper grain. */
export function paintFilter(id: string): string {
  return `<filter id="${id}" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="11" result="n"></feTurbulence><feDisplacementMap in="SourceGraphic" in2="n" scale="0.9" result="d"></feDisplacementMap><feTurbulence type="fractalNoise" baseFrequency="0.22" numOctaves="2" seed="4" result="g"></feTurbulence><feColorMatrix in="g" type="matrix" values="0 0 0 0 0.2  0 0 0 0 0.14  0 0 0 0 0.08  0.55 0 0 0 -0.27" result="gm"></feColorMatrix><feComposite in="gm" in2="d" operator="in" result="gi"></feComposite><feMerge><feMergeNode in="d"></feMergeNode><feMergeNode in="gi"></feMergeNode></feMerge></filter>`;
}
