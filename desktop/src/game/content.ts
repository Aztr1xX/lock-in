// What exists in the game: regions, plants, pests, gear and abilities.
// Names and numbers come from the approved boards (map, gear and families, hero screen).

import { T } from "./tuning";
import { FLORA, MONTHLY } from "../art/floraData";

export type Family = "rot" | "brambles" | "swarms" | "weather" | "birds";
export const FAMILY_NAMES: Record<Family, string> = { rot: "rot", brambles: "brambles", swarms: "swarms", weather: "weather", birds: "birds" };

/** A pest's one special rule. The last three were met before 0.6.0 and only appear in old records. */
export type Mechanic = "shielded" | "bark" | "restless" | "deep" | "shifting" | "splitting";
export type PestRule = "shielded" | "bark" | "restless";
export const PEST_RULES: Record<PestRule, { name: string; rule: string }> = {
  shielded: { name: "Shielded", rule: "Your hits do half damage until a Clean round breaks the shield. Two Good rounds break it too." },
  bark: { name: "Thick bark", rule: "Rounds of 50 minutes or more hit twice as hard." },
  restless: { name: "Restless", rule: "A subject you haven't studied for 7 days hits twice as hard." },
};
export const MECHANIC_KEYS: Mechanic[] = ["shielded", "bark", "restless", "deep", "shifting", "splitting"];
export const isPestRule = (m: Mechanic): m is PestRule => m in PEST_RULES;

export interface Species {
  key: string;
  name: string;
  bloomMin: number; // growth minutes to grow it fully
  petal: string; // main flower colour
  centre: string;
  shape: Shape;
}
export type Shape = "daisy" | "cup" | "clover" | "star" | "bell" | "spike" | "blossom" | "fern" | "grass" | "herb" | "shrub" | "tree" | "succulent";
export type PlantKind = "flower" | "grass" | "herb" | "fern" | "shrub" | "tree" | "succulent";
export const PLANT_KINDS: PlantKind[] = ["flower", "grass", "herb", "fern", "shrub", "tree", "succulent"];
export const kindOf = (shape: Shape): PlantKind => (["fern", "grass", "herb", "shrub", "tree", "succulent"].includes(shape) ? (shape as PlantKind) : "flower");

export interface Region {
  key: string;
  name: string;
  material: string;
  visitor: string;
  species: Species[];
  guardian: { key: string; name: string; family: Family; rule: PestRule | null };
  raiders: Family[]; // smaller pests met here
  rule: PestRule | null; // their special rule (none in the Meadow)
}

// Hours of growth to bloom (before growScale). The first six of each region are the original plants.
const BLOOM_H: Record<string, number> = { daisy: 2, poppy: 3, clover: 2.5, cornflower: 4, grass: 1.5, mint: 2, apple: 6, pear: 7, cherry: 6.5, quince: 8, crabapple: 9, balm: 3, lily: 5, iris: 4, marigold: 4.5, lotus: 6, rush: 3, watermint: 3.5, foxglove: 5, bluebell: 4, rose: 6, fern: 5, hazel: 9, elder: 6, thrift: 5, seaholly: 6, gorse: 7, samphire: 5, marram: 4, stonecrop: 5, pitcher: 7, bogcotton: 5, cattail: 6, sundew: 6, myrtle: 6, royalfern: 6, snowdrop: 5, hellebore: 7, holly: 9, jasmine: 6, birch: 10, juniper: 8, orchid: 10, edelweiss: 8, aster: 6, gentian: 7, aloe: 7, pine: 12, buttercup: 2, cosmos: 3, lupin: 3.5, sweetpea: 3, harebell: 2.5, sunflower: 4, tulip: 4, daffodil: 4, primrose: 3, magnolia: 9, lavender: 5, peony: 7, forgetmenot: 3, loosestrife: 4.5, floweringrush: 5, meadowsweet: 4, waterhyacinth: 5.5, cuckooflower: 3.5, woodanemone: 4, bleedingheart: 6, honeysuckle: 6, hydrangea: 8, columbine: 5, violet: 4, rockrose: 6, valerian: 5, redhotpoker: 7, agapanthus: 6, seadaisy: 4, hornedpoppy: 5, marshorchid: 7, raggedrobin: 5, bogbean: 5, marshmallow: 6, globeflower: 6, asphodel: 5, camellia: 8, cyclamen: 6, crocus: 5, aconite: 5, amaryllis: 8, heather: 6, passion: 10, birdofparadise: 11, protea: 10, fuchsia: 8, hibiscus: 9, bluepoppy: 9 };
// The plants come from the flora list (art/floraData.ts): 12 per region, each with its own look and colours.
const SHAPE_OF: Partial<Record<string, Shape>> = { tree: "tree", pine: "tree", bush: "shrub", grass: "grass", fern: "fern", herb: "herb", rosette: "succulent" };
const fromFlora = (region: number): Species[] => FLORA.filter((f) => f.region === region).map((f) => ({
  key: f.key, name: f.name, bloomMin: Math.round((BLOOM_H[f.key] ?? 5) * 60 * T.growScale), petal: f.colours[0].p, centre: f.colours[0].c ?? "#E3B341", shape: SHAPE_OF[f.recipe.habit] ?? "daisy",
}));

/** One plant for each month of the year, January first: it can be planted in its month, and from then on
 *  whenever you like once you've grown it. They come back every year, so nothing is ever gone for good. */
export const MONTH_PLANTS: (Species & { month: number })[] = fromFlora(MONTHLY).map((sp, i) => ({ ...sp, month: i + 1 }));
export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export const REGIONS: Region[] = [
  {
    key: "meadow", name: "Meadow", material: "copper", visitor: "Bees",
    species: fromFlora(0),
    guardian: { key: "thistle", name: "Great Thistle", family: "brambles", rule: null },
    raiders: ["rot", "swarms", "brambles"], rule: null,
  },
  {
    key: "orchard", name: "Orchard", material: "oak", visitor: "Robin",
    species: fromFlora(1),
    guardian: { key: "moth", name: "Codling Moth Queen", family: "swarms", rule: "shielded" },
    raiders: ["swarms", "rot", "birds"], rule: "shielded",
  },
  {
    key: "pond", name: "Pond", material: "river stone", visitor: "Frog",
    species: fromFlora(2),
    guardian: { key: "blanketweed", name: "Blanketweed", family: "rot", rule: "restless" },
    raiders: ["rot", "weather", "brambles"], rule: "restless",
  },
  {
    key: "bramble", name: "Bramble Wood", material: "bramble wood", visitor: "Hedgehog",
    species: fromFlora(3),
    guardian: { key: "briar", name: "Old Briar", family: "brambles", rule: "bark" },
    raiders: ["brambles", "birds", "rot"], rule: "bark",
  },
  {
    key: "cliff", name: "Cliffside", material: "slate", visitor: "Puffin",
    species: fromFlora(4),
    guardian: { key: "gale", name: "The Gale", family: "weather", rule: "shielded" },
    raiders: ["weather", "birds", "swarms"], rule: "shielded",
  },
  {
    key: "marsh", name: "Marsh", material: "reed", visitor: "Heron",
    species: fromFlora(5),
    guardian: { key: "mist", name: "Marsh Mist", family: "weather", rule: "restless" },
    raiders: ["weather", "rot", "swarms"], rule: "restless",
  },
  {
    key: "winter", name: "Winter Hollow", material: "frost glass", visitor: "Fox",
    species: fromFlora(6),
    guardian: { key: "frost", name: "Black Frost", family: "weather", rule: "bark" },
    raiders: ["weather", "birds", "brambles"], rule: "bark",
  },
  {
    key: "mountain", name: "Mountain Greenhouse", material: "glass", visitor: "Moth",
    species: fromFlora(7),
    guardian: { key: "mould", name: "Grey Mould", family: "rot", rule: "shielded" },
    raiders: ["rot", "swarms", "weather"], rule: "shielded",
  },
];

// After the hand-made regions, the eighth repeats with a number so the game never stops. Each wild
// land brings back an earlier land's plants, pests and guardian with a rule that changes each time.
export function region(i: number): Region {
  if (i < REGIONS.length) return REGIONS[i];
  const n = i - REGIONS.length;
  const src = REGIONS[n % REGIONS.length];
  const rule = (["bark", "restless", "shielded"] as const)[n % 3];
  return {
    ...REGIONS[REGIONS.length - 1], species: src.species, raiders: src.raiders, rule, guardian: { ...src.guardian, rule },
    key: `wild${i}`, name: `Wild lands ${n + 1}`,
  };
}

// ---------- pests ----------
export interface RaiderDef {
  key: "slug" | "aphids" | "bindweed" | "pigeon" | "frost";
  name: string;
  the: string; // "the garden slug"
  family: Family;
}
export const RAIDERS: Record<Family, RaiderDef> = {
  rot: { key: "slug", name: "Garden slug", the: "the garden slug", family: "rot" },
  swarms: { key: "aphids", name: "Greenfly gang", the: "the greenfly gang", family: "swarms" },
  brambles: { key: "bindweed", name: "Bindweed", the: "the bindweed", family: "brambles" },
  birds: { key: "pigeon", name: "Wood pigeon", the: "the wood pigeon", family: "birds" },
  weather: { key: "frost", name: "Frost sprite", the: "the frost sprite", family: "weather" },
};

// ---------- gear ----------
export type Slot = "tool" | "outfit" | "charm" | "hat";
export interface ItemBase {
  key: string;
  slot: Slot;
  name: string; // "trowel"
  art: string; // art key: trowel, shears, hoe, can / apron, bee, cloak / acorn, stone, sundial / straw, beanie, crown
  how: string; // how you get it, shown while locked
  fromRegion: number; // bosses drop it from this region on (Infinity: never dropped)
}
export const BASES: Record<string, ItemBase> = {
  trowel: { key: "trowel", slot: "tool", name: "trowel", art: "trowel", how: "Your starter tool", fromRegion: 0 },
  shears: { key: "shears", slot: "tool", name: "shears", art: "shears", how: "Dropped by bosses", fromRegion: 0 },
  hoe: { key: "hoe", slot: "tool", name: "hoe", art: "hoe", how: "Dropped by bosses from the Orchard onwards", fromRegion: 1 },
  can: { key: "can", slot: "tool", name: "watering can", art: "can", how: "Dropped by bosses from the Orchard onwards", fromRegion: 1 },
  apron: { key: "apron", slot: "outfit", name: "work apron", art: "apron", how: "Your starter outfit", fromRegion: 0 },
  bee: { key: "bee", slot: "outfit", name: "beekeeper suit", art: "bee", how: "Dropped by pests", fromRegion: 0 },
  cloak: { key: "cloak", slot: "outfit", name: "rain cloak", art: "cloak", how: "Dropped by pests from the Pond onwards", fromRegion: 2 },
  acorn: { key: "acorn", slot: "charm", name: "acorn", art: "acorn", how: "Your starter charm", fromRegion: 0 },
  stone: { key: "stone", slot: "charm", name: "river stone", art: "stone", how: "Dropped by pests from the Orchard onwards", fromRegion: 1 },
  sundial: { key: "sundial", slot: "charm", name: "sundial", art: "sundial", how: "Dropped by pests from the Pond onwards", fromRegion: 2 },
  straw: { key: "straw", slot: "hat", name: "straw hat", art: "straw", how: "Your starter hat", fromRegion: 0 },
  beanie: { key: "beanie", slot: "hat", name: "wool beanie", art: "beanie", how: "Dropped by pests", fromRegion: 0 },
  crown: { key: "crown", slot: "hat", name: "flower crown", art: "crown", how: "Study 2 days a week for 12 weeks", fromRegion: Infinity },
};
export const SLOT_BASES: Record<Slot, string[]> = {
  tool: ["trowel", "shears", "hoe", "can"],
  outfit: ["apron", "bee", "cloak"],
  charm: ["acorn", "stone", "sundial"],
  hat: ["straw", "beanie", "crown"],
};
// ---------- plants ----------
export const RARE_TRAITS = [
  { key: "glow", name: "Glow" }, { key: "frost", name: "Frost edges" }, { key: "twotone", name: "Two-tone" },
  { key: "giant", name: "Giant" }, { key: "striped", name: "Striped" }, { key: "night", name: "Night bloom" },
  { key: "speckled", name: "Speckled" }, { key: "ruffled", name: "Ruffled" }, { key: "double", name: "Double petals" },
  { key: "silver", name: "Silver leaf" }, { key: "tiny", name: "Tiny" }, { key: "curled", name: "Curled" },
];

// ---------- abilities ----------
// Six choices of one from two. Each opens at a level and costs Nectar (tuning: abilityLevel,
// abilityNectar). Swapping sides is free and starts the next study day.
export type Side = "a" | "b";
export interface Ability { key: string; name: string; rule: string }
export interface Pair { ask: string; a: Ability; b: Ability }
export const PAIRS: Pair[] = [
  { ask: "Who helps out?",
    a: { key: "busyBee", name: "Busy Bee", rule: "Every 4th plant blooms with a rare look." },
    b: { key: "doubleSwing", name: "Double Swing", rule: "Meet your daily goal, and your next day's first round hits twice as hard." } },
  { ask: "How does it grow?",
    a: { key: "secondBed", name: "Second Bed", rule: "Grow a second plant beside the first, at a fifth of the speed." },
    b: { key: "rainBarrel", name: "Rain Barrel", rule: "It rains on rest days: a round's growth, up to twice a week." } },
  { ask: "What are pests good for?",
    a: { key: "compost", name: "Compost Heap", rule: "Beat a pest and the growth it held comes back doubled." },
    b: { key: "acornToss", name: "Acorn Toss", rule: "Start on time after a break and Shrubert throws an acorn at the pest." } },
  { ask: "New, or a favourite?",
    a: { key: "seedSwap", name: "Seed Swap", rule: "Choose from five seeds at every bloom, not three." },
    b: { key: "cuttings", name: "Cuttings", rule: "Regrow a favourite and get a colour you haven't found." } },
  { ask: "How do you study?",
    a: { key: "goldenHour", name: "Golden Hour", rule: "The day's first round grows half as much again." },
    b: { key: "mixedBorder", name: "Mixed Border", rule: "The first round of your second subject each day grows half as much again." } },
  { ask: "Your big finish",
    a: { key: "rainbowWeek", name: "Rainbow Bloom", rule: "Beat an exam storm of 2 hours or more and your next bloom turns golden." },
    b: { key: "oldRivals", name: "Old Rivals", rule: "Bosses you've beaten turn up and take a fifth off each new pest." } },
];

// ---------- subjects ----------
export const SUBJECT_COLORS: Record<string, string> = {
  General: "#A79C86", Maths: "#7FA9C9", "Physical Sciences": "#D98A5F", "Life Sciences": "#8DAA5B", English: "#C58BB0", Geography: "#9C8BD1",
  History: "#C9A27E", Physics: "#D9C27A", Chemistry: "#6FB5A8", Biology: "#8DAA5B",
};
const EXTRA_COLORS = ["#D9C27A", "#6FB5A8", "#C9A27E", "#B58FD1", "#D98AA0", "#8FB8A0", "#C4685A", "#BFD36A", "#6C86D6", "#E3A93C", "#5FB87A", "#A9D3E6", "#B0708C", "#F0B8A0", "#8A7355", "#CC6FA9", "#4F9FC4", "#C9C9DD", "#A277C4", "#7F9A8C"];
/** How far apart two colours look: 0 is the same, under about 15 is hard to tell apart in a small dot (CIE76). */
export function colorGap(a: string, b: string): number {
  const lab = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
    const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const x = f((0.4124 * r + 0.3576 * g + 0.1805 * bl) / 0.9505), y = f(0.2126 * r + 0.7152 * g + 0.0722 * bl), z = f((0.0193 * r + 0.1192 * g + 0.9505 * bl) / 1.089);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  };
  const p = lab(a), q = lab(b);
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}
let dealt: { list: string; colors: Map<string, string> } = { list: "", colors: new Map() };
/** Down your list, each subject of your own gets the colour that stands out most from the ones before it.
 *  So adding a subject never changes the colours of the others. */
function deal(all: string[]): Map<string, string> {
  const list = all.join("\n");
  if (dealt.list === list) return dealt.colors;
  const colors = new Map<string, string>(), used: string[] = [];
  for (const name of all) {
    let c = SUBJECT_COLORS[name];
    if (!c) {
      const free = EXTRA_COLORS.filter((x) => !used.includes(x)), gap = (x: string) => Math.min(...used.map((u) => colorGap(x, u)));
      c = free.length ? free.reduce((best, x) => (gap(x) > gap(best) ? x : best)) : EXTRA_COLORS[used.length % EXTRA_COLORS.length];
    }
    colors.set(name, c);
    used.push(c);
  }
  dealt = { list, colors };
  return colors;
}
export function subjectColor(name: string, all: string[] = []): string {
  const known = SUBJECT_COLORS[name] ?? deal(all).get(name);
  if (known) return known;
  let h = 0; // one that's off your list keeps a colour of its own
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return EXTRA_COLORS[h % EXTRA_COLORS.length];
}

/** A region's name in a sentence: "the Orchard", but "Wild lands 3". */
export const landName = (i: number) => (i >= REGIONS.length ? region(i).name : `the ${region(i).name}`);
