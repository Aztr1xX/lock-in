// The light of the day. Every screen sits in the same paper garden, and its colours follow the
// real clock: a set of hand-picked palettes at key times, blended minute by minute in between,
// so the world slowly turns from dawn to midday to dusk to night while you study.
// (The "swap the whole palette" approach from Dorfromantik's night mode, done continuously.)

export interface Light {
  /** sky, top to horizon */
  sky0: string; sky1: string; sky2: string;
  /** the sun by day, the moon by night */
  orb: string; halo: string;
  cloud: string; cloudShade: string;
  /** hills from far to near, then the ground you stand on */
  far: string; far2: string; mid: string; near: string; ground: string; path: string;
  tree: string; treeHi: string; trunk: string;
  /** small flower specks and the grass along the bottom */
  speck: string; tuft: string;
  /** 0 to 1: stars and fireflies, lit windows */
  stars: number; lamp: number;
  /** the sun (or moon) position, 0 to 1 across and down the scene */
  ox: number; oy: number; moon: boolean;
  /** the sky is light enough that words on it are written in dark ink: in the middle (the greeting, the timer),
   *  at the top (the tabs), lower down (the line under Start) and over the hills (a round's buttons). At dusk they differ. */
  paleSky: boolean;
  /** the boards and the words on them */
  panel: string; panelEdge: string; ink: string; inkSoft: string;
  /** "dawn" | "day" | "golden" | "dusk" | "night": for wording and small details */
  phase: "dawn" | "day" | "golden" | "dusk" | "night";
}

type Key = Omit<Light, "paleSky" | "ox" | "oy" | "moon" | "panel" | "panelEdge" | "ink" | "inkSoft" | "phase">;

// hour of the day -> palette. Values were checked in greyscale first so the near layers always
// read darker than the far ones (atmospheric depth), then tuned for mood. The daytime ones are kept a little
// muted, so the garden stays behind what you came to do and nothing in it is bright white.
const KEYS: [number, Key][] = [
  [0, { sky0: "#11162a", sky1: "#1a2238", sky2: "#28324a", orb: "#f1e8c8", halo: "#3a4560", cloud: "#2a3349", cloudShade: "#202840", far: "#2a3448", far2: "#26313c", mid: "#222e2c", near: "#1d2a25", ground: "#1a261f", path: "#353829", tree: "#16211b", treeHi: "#24332a", trunk: "#2a241c", speck: "#c9c4e4", tuft: "#111a14", stars: 1, lamp: 1 }],
  [4.5, { sky0: "#141a30", sky1: "#222a44", sky2: "#363a58", orb: "#efe6c8", halo: "#3e4766", cloud: "#30384f", cloudShade: "#262d44", far: "#323a50", far2: "#2d3742", mid: "#283430", near: "#223029", ground: "#1e2b22", path: "#3c3d2e", tree: "#1a2620", treeHi: "#29382e", trunk: "#2e271e", speck: "#cdc2e0", tuft: "#141e17", stars: 0.9, lamp: 0.9 }],
  [5.6, { sky0: "#2a2c4a", sky1: "#5a4566", sky2: "#a8687a", orb: "#f7c98a", halo: "#7a5872", cloud: "#6c4e66", cloudShade: "#563e58", far: "#5a4c64", far2: "#4c4c58", mid: "#3e4a44", near: "#34443a", ground: "#2f3e33", path: "#5a5040", tree: "#28362c", treeHi: "#3c4c3e", trunk: "#3a2e24", speck: "#e6b4c4", tuft: "#1e2a20", stars: 0.35, lamp: 0.7 }],
  [6.8, { sky0: "#6b77a1", sky1: "#cda3a8", sky2: "#f2c79c", orb: "#f8d68e", halo: "#f0b89a", cloud: "#f4d8c6", cloudShade: "#d9b0a8", far: "#a39cb0", far2: "#8f9690", mid: "#7c8e70", near: "#6a8456", ground: "#5f7b4a", path: "#b99c7a", tree: "#4e6840", treeHi: "#6d8a52", trunk: "#5a4432", speck: "#f4c4c0", tuft: "#3e5430", stars: 0, lamp: 0.25 }],
  [9, { sky0: "#90aebe", sky1: "#c4d2cc", sky2: "#e8ddc2", orb: "#f1e0ac", halo: "#e2e5cf", cloud: "#eeeadf", cloudShade: "#d9dcd2", far: "#a8baae", far2: "#99b098", mid: "#89a47a", near: "#7a9c64", ground: "#719459", path: "#ceb995", tree: "#60824e", treeHi: "#7ea064", trunk: "#685340", speck: "#ead07b", tuft: "#506e40", stars: 0, lamp: 0 }],
  [13, { sky0: "#89aec0", sky1: "#bcd2cf", sky2: "#e6e0c8", orb: "#f6ebc3", halo: "#dde7d5", cloud: "#f0ece1", cloudShade: "#dce0d8", far: "#afc1aa", far2: "#9db496", mid: "#8ea97b", near: "#80a264", ground: "#779c5b", path: "#d4c09b", tree: "#62874f", treeHi: "#82a666", trunk: "#6a5540", speck: "#e7c761", tuft: "#527141", stars: 0, lamp: 0 }],
  [16.2, { sky0: "#9fadbd", sky1: "#d4c4a8", sky2: "#ead3a7", orb: "#edcb86", halo: "#e8d7b3", cloud: "#f1e4cc", cloudShade: "#ddc8ab", far: "#b7b1a1", far2: "#a5a78a", mid: "#99a172", near: "#88995f", ground: "#809257", path: "#d5bb8f", tree: "#687b4a", treeHi: "#87995d", trunk: "#68523d", speck: "#e6b275", tuft: "#566339", stars: 0, lamp: 0 }],
  [17.8, { sky0: "#8a86a7", sky1: "#e0af8b", sky2: "#efc083", orb: "#eea45c", halo: "#e9b784", cloud: "#f0cdaa", cloudShade: "#d3a587", far: "#ad9a96", far2: "#999078", mid: "#89895e", near: "#77834f", ground: "#6f7c49", path: "#cda578", tree: "#58683d", treeHi: "#77874d", trunk: "#5e4634", speck: "#ec9e71", tuft: "#48532f", stars: 0, lamp: 0.15 }],
  [19, { sky0: "#3a3a64", sky1: "#8a5878", sky2: "#e0866a", orb: "#f08658", halo: "#b0687a", cloud: "#c27a82", cloudShade: "#9a5e72", far: "#6c5a74", far2: "#5c5662", mid: "#565c56", near: "#485842", ground: "#42523b", path: "#866c56", tree: "#33432e", treeHi: "#4a5a40", trunk: "#46342a", speck: "#eaa0b4", tuft: "#2c3a26", stars: 0.3, lamp: 0.75 }],
  [20.4, { sky0: "#1a1e36", sky1: "#2c2c4c", sky2: "#4a3e5c", orb: "#f1e8c8", halo: "#45466a", cloud: "#3a3a56", cloudShade: "#2e2e48", far: "#353a52", far2: "#2e3742", mid: "#283330", near: "#212e28", ground: "#1d2a22", path: "#3a3a2c", tree: "#18241e", treeHi: "#27362c", trunk: "#2c251c", speck: "#ccc2e2", tuft: "#131c16", stars: 0.85, lamp: 1 }],
  [24, { sky0: "#11162a", sky1: "#1a2238", sky2: "#28324a", orb: "#f1e8c8", halo: "#3a4560", cloud: "#2a3349", cloudShade: "#202840", far: "#2a3448", far2: "#26313c", mid: "#222e2c", near: "#1d2a25", ground: "#1a261f", path: "#353829", tree: "#16211b", treeHi: "#24332a", trunk: "#2a241c", speck: "#c9c4e4", tuft: "#111a14", stars: 1, lamp: 1 }],
];

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const toHex = (c: number[]) => "#" + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
export function mix(a: string, b: string, t: number): string {
  const x = hex(a), y = hex(b);
  return toHex(x.map((v, i) => v + (y[i] - v) * t));
}
const luminance = (h: string) => { const [r, g, b] = hex(h).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
/** Which of the two inks can be read best on a colour: true for the dark one. */
const pale = (bg: string) => luminance(bg) > 0.18;
/** The ink for words on this colour. Around sunrise and sunset the sky is halfway between light and dark, where
 *  neither ink stands out much, so the halo behind the letters gets stronger then (--halo-k, 0 to 1). */
function words(bg: string, at = ""): string {
  const dark = pale(bg), l = luminance(bg) + 0.05, best = dark ? l / 0.057 : 0.965 / l;
  return `--sky-ink${at}: ${dark ? "#17130d" : "#fbf4e4"}; --halo${at}: ${dark ? "246 238 220" : "24 18 12"}; --halo-k${at}: ${Math.max(0, Math.min(1, (6 - best) / 1.5)).toFixed(2)}`;
}
const MIDDLE = (k: { sky0: string; sky1: string }) => mix(k.sky0, k.sky1, 0.55);
const rgba = (h: string, a: number) => { const [r, g, b] = hex(h); return `rgba(${r}, ${g}, ${b}, ${a})`; };
// smooth in-and-out between keys, so a change never looks like a jump
const ease = (t: number) => t * t * (3 - 2 * t);

/** The light at a moment. `hourOverride` (0 to 24) is for the Dev panel and previews. */
export function lightAt(ms: number, hourOverride?: number): Light {
  const d = new Date(ms);
  const h = hourOverride ?? d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1][0] <= h) i++;
  const [h0, a] = KEYS[i], [h1, b] = KEYS[i + 1];
  const t = ease(Math.max(0, Math.min(1, (h - h0) / (h1 - h0))));
  const out = {} as Record<string, string | number>;
  for (const k of Object.keys(a) as (keyof Key)[]) {
    const va = a[k], vb = b[k];
    out[k] = typeof va === "number" ? va + ((vb as number) - va) * t : mix(va, vb as string, t);
  }
  const k = out as unknown as Key;

  // the sun crosses from 6:00 to 19:00; the moon from 19:30 to 5:30 the next morning
  const moon = h >= 19.4 || h < 5.6;
  const arc = moon ? ((h >= 19.4 ? h - 19.4 : h + 24 - 19.4) / 10.2) : (h - 5.6) / 13.8;
  const p = Math.max(0, Math.min(1, arc));
  const ox = 0.1 + 0.8 * p;
  const oy = 0.6 - Math.sin(Math.PI * p) * (moon ? 0.44 : 0.48);

  // the boards: the hour's leaves and sky, warmed with wood and deepened. Mossy by day, brown and lamplit
  // after dark. Solid, so small text keeps 4.5 to 1 whatever is behind them.
  const base = mix(mix(mix(k.sky0, k.tree, 0.6), "#7a6240", 0.38), "#1a1712", 0.57);
  const phase: Light["phase"] = h < 5.4 || h >= 20.2 ? "night" : h < 8 ? "dawn" : h < 16 ? "day" : h < 18.6 ? "golden" : "dusk";
  return {
    ...k, ox, oy, moon, phase, paleSky: pale(MIDDLE(k)),
    panel: base, panelEdge: rgba(mix(k.sky2, "#f1e7d2", 0.5), 0.14),
    ink: "#f4ecda", inkSoft: mix("#f4ecda", base, 0.12),
  };
}

/** CSS variables for the shared look, set on the app frame so every panel and button uses them. */
export function lightVars(L: Light): string {
  return [
    `--paper-panel: ${L.panel}`, `--bubble: ${mix(L.panel, "#14110c", 0.22)}`, `--pop: ${mix(L.panel, "#14110c", 0.3)}`,
    `--paper-edge: ${L.panelEdge}`,
    `--ink-on-panel: ${L.ink}`,
    `--ink-soft: ${L.inkSoft}`,
    `--hover-on-panel: rgba(244, 236, 218, 0.13)`,
    // words written straight on the sky (.rd-ink): dark by day, cream by night, with a halo to match
    words(MIDDLE(L)), words(mix(L.sky0, L.sky1, 0.08), "-top"), words(mix(L.sky1, L.sky2, 0.1), "-low"), words(mix(L.sky1, L.sky2, 0.4), "-base"),
    // the keyboard's ring on something that stands on the scenery: gold can't be seen on a pale sky or on grass
    `--focus-sky: ${luminance(mix(L.sky0, L.sky1, 0.5)) > 0.13 ? "#1e1a14" : "#e3b341"}`,
    `--sky0: ${L.sky0}`, `--sky2: ${L.sky2}`, `--world-ground: ${L.ground}`, `--world-tuft: ${L.tuft}`,
  ].join("; ");
}
