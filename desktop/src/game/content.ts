// What exists in the game: regions, plants, raiders, guardians, gear and abilities.
// Names and numbers come from the approved boards (map, gear and families, hero screen).

import { T, type Rarity } from "./tuning";
import { FLORA } from "../art/floraData";

export type Family = "rot" | "brambles" | "swarms" | "weather" | "birds";
export const FAMILY_NAMES: Record<Family, string> = { rot: "rot", brambles: "brambles", swarms: "swarms", weather: "weather", birds: "birds" };

export type Mechanic = "shielded" | "deep" | "bark" | "restless" | "shifting" | "splitting";
export const MECHANICS: Record<Mechanic, { name: string; rule: string }> = {
  shielded: { name: "Shielded", rule: "Half damage until a round with no blocked-site tries, then the shield breaks for good." },
  deep: { name: "Deep rooted", rule: "The last 30% only takes damage on a second study day." },
  bark: { name: "Thick bark", rule: "Rounds of 50 minutes or more hit twice as hard." },
  restless: { name: "Restless", rule: "Double damage from a subject you haven't studied in 7 days." },
  shifting: { name: "Shifting", rule: "Its weak spot changes each study day. Shrubert tells you which tool." },
  splitting: { name: "Splitting", rule: "Three parts, each weak to a different tool." },
};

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
  tag: string;
  material: string;
  visitor: string;
  species: Species[];
  guardian: { key: string; name: string; family: Family; mechanics: Mechanic[] };
  raiders: Family[]; // raider families met here
  mechanics: Mechanic[]; // raiders here carry one of these (none in the Meadow)
}

// Hours of growth to bloom (before growScale). The first six of each region are the original plants.
const BLOOM_H: Record<string, number> = { daisy: 2, poppy: 3, clover: 2.5, cornflower: 4, grass: 1.5, mint: 2, apple: 6, pear: 7, cherry: 6.5, quince: 8, crabapple: 9, balm: 3, lily: 5, iris: 4, marigold: 4.5, lotus: 6, rush: 3, watermint: 3.5, foxglove: 5, bluebell: 4, rose: 6, fern: 5, hazel: 9, elder: 6, thrift: 5, seaholly: 6, gorse: 7, samphire: 5, marram: 4, stonecrop: 5, pitcher: 7, bogcotton: 5, cattail: 6, sundew: 6, myrtle: 6, royalfern: 6, snowdrop: 5, hellebore: 7, holly: 9, jasmine: 6, birch: 10, juniper: 8, orchid: 10, edelweiss: 8, aster: 6, gentian: 7, aloe: 7, pine: 12, buttercup: 2, cosmos: 3, lupin: 3.5, sweetpea: 3, harebell: 2.5, sunflower: 4, tulip: 4, daffodil: 4, primrose: 3, magnolia: 9, lavender: 5, peony: 7, forgetmenot: 3, loosestrife: 4.5, floweringrush: 5, meadowsweet: 4, waterhyacinth: 5.5, cuckooflower: 3.5, woodanemone: 4, bleedingheart: 6, honeysuckle: 6, hydrangea: 8, columbine: 5, violet: 4, rockrose: 6, valerian: 5, redhotpoker: 7, agapanthus: 6, seadaisy: 4, hornedpoppy: 5, marshorchid: 7, raggedrobin: 5, bogbean: 5, marshmallow: 6, globeflower: 6, asphodel: 5, camellia: 8, cyclamen: 6, crocus: 5, aconite: 5, amaryllis: 8, heather: 6, passion: 10, birdofparadise: 11, protea: 10, fuchsia: 8, hibiscus: 9, bluepoppy: 9 };
// The plants come from the flora list (art/floraData.ts): 12 per region, each with its own look and colours.
const SHAPE_OF: Partial<Record<string, Shape>> = { tree: "tree", pine: "tree", bush: "shrub", grass: "grass", fern: "fern", herb: "herb", rosette: "succulent" };
const fromFlora = (region: number): Species[] => FLORA.filter((f) => f.region === region).map((f) => ({
  key: f.key, name: f.name, bloomMin: Math.round((BLOOM_H[f.key] ?? 5) * 60 * T.growScale), petal: f.colours[0].p, centre: f.colours[0].c ?? "#E3B341", shape: SHAPE_OF[f.recipe.habit] ?? "daisy",
}));

export const REGIONS: Region[] = [
  {
    key: "meadow", name: "Meadow", tag: "Home", material: "copper", visitor: "Bees",
    species: fromFlora(0),
    guardian: { key: "thistle", name: "Great Thistle", family: "brambles", mechanics: [] },
    raiders: ["rot", "swarms", "brambles"], mechanics: [],
  },
  {
    key: "orchard", name: "Orchard", tag: "Act 1", material: "oak", visitor: "Robin",
    species: fromFlora(1),
    guardian: { key: "moth", name: "Codling Moth Queen", family: "swarms", mechanics: ["shielded"] },
    raiders: ["swarms", "rot", "birds"], mechanics: ["shielded"],
  },
  {
    key: "pond", name: "Pond", tag: "Act 1", material: "river stone", visitor: "Frog",
    species: fromFlora(2),
    guardian: { key: "blanketweed", name: "Blanketweed", family: "rot", mechanics: ["deep"] },
    raiders: ["rot", "weather", "brambles"], mechanics: ["shielded", "deep"],
  },
  {
    key: "bramble", name: "Bramble Wood", tag: "Act 1 finale", material: "bramble wood", visitor: "Hedgehog",
    species: fromFlora(3),
    guardian: { key: "briar", name: "Old Briar", family: "brambles", mechanics: ["bark", "deep"] },
    raiders: ["brambles", "birds", "rot"], mechanics: ["bark", "deep", "shielded"],
  },
  {
    key: "cliff", name: "Cliffside", tag: "Act 2", material: "slate", visitor: "Puffin",
    species: fromFlora(4),
    guardian: { key: "gale", name: "The Gale", family: "weather", mechanics: ["shifting"] },
    raiders: ["weather", "birds", "swarms"], mechanics: ["shifting", "bark"],
  },
  {
    key: "marsh", name: "Marsh", tag: "Act 2", material: "reed", visitor: "Heron",
    species: fromFlora(5),
    guardian: { key: "mist", name: "Marsh Mist", family: "weather", mechanics: ["restless"] },
    raiders: ["weather", "rot", "swarms"], mechanics: ["restless", "deep"],
  },
  {
    key: "winter", name: "Winter Hollow", tag: "Act 2", material: "frost glass", visitor: "Fox",
    species: fromFlora(6),
    guardian: { key: "frost", name: "Black Frost", family: "weather", mechanics: ["splitting"] },
    raiders: ["weather", "birds", "brambles"], mechanics: ["splitting", "shielded"],
  },
  {
    key: "mountain", name: "Mountain Greenhouse", tag: "Act 2 finale", material: "glass", visitor: "Moth",
    species: fromFlora(7),
    guardian: { key: "mould", name: "Grey Mould", family: "rot", mechanics: ["shielded", "bark"] },
    raiders: ["rot", "swarms", "weather"], mechanics: ["shielded", "bark", "restless"],
  },
];

// After the hand-made regions, the eighth repeats with a number so the game never stops.
// Each wild land brings back an earlier guardian with one extra rule on top, and that land's
// raiders and plants, so the fights keep changing instead of the same guardian every time.
const ALL_MECHANICS: Mechanic[] = ["shielded", "deep", "bark", "restless", "shifting", "splitting"];
export function region(i: number): Region {
  if (i < REGIONS.length) return REGIONS[i];
  const n = i - REGIONS.length;
  const src = REGIONS[n % REGIONS.length];
  const extra = ALL_MECHANICS.filter((m) => !src.guardian.mechanics.includes(m))[(n * 5 + 1) % (ALL_MECHANICS.length - src.guardian.mechanics.length)];
  return {
    ...REGIONS[REGIONS.length - 1], species: src.species, raiders: src.raiders,
    mechanics: src.mechanics.length ? src.mechanics : ["shielded"],
    guardian: { ...src.guardian, mechanics: [...src.guardian.mechanics, extra] },
    key: `wild${i}`, name: `Wild lands ${n + 1}`, tag: "New lands",
  };
}

// ---------- raiders ----------
export interface RaiderDef {
  key: "slug" | "aphids" | "bindweed" | "pigeon" | "frost";
  name: string;
  the: string; // "the garden slug"
  family: Family;
  loot?: string; // item base this raider favours
}
export const RAIDERS: Record<Family, RaiderDef> = {
  rot: { key: "slug", name: "Garden slug", the: "the garden slug", family: "rot" },
  swarms: { key: "aphids", name: "Greenfly gang", the: "the greenfly gang", family: "swarms", loot: "bee" },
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
  family?: Family; // specialist tool or outfit
  allRounder?: boolean;
  art: string; // art key: trowel, shears, hoe, can / apron, bee, cloak / acorn, stone, sundial / straw, beanie, crown
  how: string; // how you get it, shown while locked
  fromRegion: number; // bosses drop it from this region on (Infinity: never dropped)
}
export const BASES: Record<string, ItemBase> = {
  trowel: { key: "trowel", slot: "tool", name: "trowel", family: "rot", art: "trowel", how: "Your starter tool", fromRegion: 0 },
  shears: { key: "shears", slot: "tool", name: "shears", family: "brambles", art: "shears", how: "Dropped by bosses", fromRegion: 0 },
  hoe: { key: "hoe", slot: "tool", name: "hoe", allRounder: true, art: "hoe", how: "Dropped by bosses from the Orchard onwards", fromRegion: 1 },
  can: { key: "can", slot: "tool", name: "watering can", family: "weather", art: "can", how: "Dropped by bosses from the Orchard onwards", fromRegion: 1 },
  apron: { key: "apron", slot: "outfit", name: "work apron", art: "apron", how: "Your starter outfit", fromRegion: 0 },
  bee: { key: "bee", slot: "outfit", name: "beekeeper suit", family: "swarms", art: "bee", how: "Dropped by bosses, often by swarms", fromRegion: 0 },
  cloak: { key: "cloak", slot: "outfit", name: "rain cloak", family: "weather", art: "cloak", how: "Dropped by bosses from the Pond onwards", fromRegion: 2 },
  acorn: { key: "acorn", slot: "charm", name: "acorn", art: "acorn", how: "Your starter charm", fromRegion: 0 },
  stone: { key: "stone", slot: "charm", name: "river stone", art: "stone", how: "Dropped by bosses from the Orchard onwards", fromRegion: 1 },
  sundial: { key: "sundial", slot: "charm", name: "sundial", art: "sundial", how: "Dropped by bosses from the Pond onwards", fromRegion: 2 },
  straw: { key: "straw", slot: "hat", name: "straw hat", art: "straw", how: "Your starter hat", fromRegion: 0 },
  beanie: { key: "beanie", slot: "hat", name: "wool beanie", art: "beanie", how: "Dropped by bosses", fromRegion: 0 },
  crown: { key: "crown", slot: "hat", name: "flower crown", art: "crown", how: "A 30 day streak", fromRegion: Infinity },
};
export const SLOT_BASES: Record<Slot, string[]> = {
  tool: ["trowel", "shears", "hoe", "can"],
  outfit: ["apron", "bee", "cloak"],
  charm: ["acorn", "stone", "sundial"],
  hat: ["straw", "beanie", "crown"],
};
export const TRAITS: Record<Rarity, { name: string; rule: string }[]> = {
  common: [],
  uncommon: [{ name: "Balanced", rule: "+3% damage in Clean rounds" }],
  rare: [{ name: "Balanced", rule: "+3% damage in Clean rounds" }, { name: "Lucky find", rule: "+2% chance a raider drops gear" }],
  heirloom: [{ name: "Balanced", rule: "+3% damage in Clean rounds" }, { name: "Lucky find", rule: "+2% chance a raider drops gear" }, { name: "Old faithful", rule: "Raiders arrive 10% weaker" }],
};

// ---------- plants ----------
export const RARE_TRAITS = [
  { key: "glow", name: "Glow" }, { key: "frost", name: "Frost edges" }, { key: "twotone", name: "Two-tone" },
  { key: "giant", name: "Giant" }, { key: "striped", name: "Striped" }, { key: "night", name: "Night bloom" },
  { key: "speckled", name: "Speckled" }, { key: "ruffled", name: "Ruffled" }, { key: "double", name: "Double petals" },
  { key: "silver", name: "Silver leaf" }, { key: "tiny", name: "Tiny" }, { key: "curled", name: "Curled" },
];

// ---------- abilities ----------
// Each branch has 15 abilities in 5 rows of 3, learned in order. A row opens at a level and its
// abilities cost Nectar (tuning: abilityNectar, rowLevel).
export interface Branch { key: "grower" | "warden" | "seeker"; name: string; about: string; color: string; nodes: { name: string; rule: string; later?: boolean }[] }
export const BRANCHES: Branch[] = [
  { key: "grower", name: "Grower", about: "Faster growing, golden and rare plants", color: "#9DBB6A", nodes: [
    { name: "Green Thumb", rule: "+3% growth" }, { name: "Soft Soil", rule: "Each new plant starts 5% grown" }, { name: "Morning Dew", rule: "The first 25 minutes you study each day grow 50% more" },
    { name: "Deep Roots", rule: "+8% growth" }, { name: "Sun Lover", rule: "+10% growth in rounds of 50 minutes or more" }, { name: "Sharp Eyes", rule: "Rare looks 1 time in 14 instead of 1 in 20" },
    { name: "Golden Hour", rule: "A plant turns golden at 65% Clean minutes instead of 70%" }, { name: "Patient Gardener", rule: "+2% growth for each streak day, up to +10%" }, { name: "Steady Growth", rule: "Good rounds grow x1.75 instead of x1.5" },
    { name: "Rain Barrel", rule: "Growth held during a siege comes back 25% bigger" }, { name: "Keen Eye", rule: "Rare looks 1 time in 10" }, { name: "Storm Rain", rule: "Beating an exam storm grows your plant twice as much" },
    { name: "Bumper Crop", rule: "+12% growth" }, { name: "Heirloom Seeds", rule: "Every 8th plant you finish comes out golden" }, { name: "Second Spring", rule: "Each new plant starts another 10% grown" },
  ] },
  { key: "warden", name: "Warden", about: "Damage and boss fights", color: "#D9805A", nodes: [
    { name: "Firm Grip", rule: "+3% damage" }, { name: "First Strike", rule: "+10% damage in your first round against a new raider" }, { name: "Weak Spot", rule: "Family bonuses on your gear count 5% more" },
    { name: "Steady Hands", rule: "Shields drop after 20 clean minutes, even after one slip" }, { name: "Sharp Edges", rule: "+10% damage" }, { name: "Long Swing", rule: "+25% damage in rounds of 50 minutes or more" },
    { name: "Know Your Foe", rule: "See the next raider's family one round before it arrives" }, { name: "Clean Cut", rule: "Clean rounds hit x2.2 instead of x2" }, { name: "Second Wind", rule: "Once per raider, a Rough round hits like a Good one" },
    { name: "Guardian's Bane", rule: "+15% damage to guardians" }, { name: "Quick Study", rule: "+10% damage for the first 25 minutes you study each day" }, { name: "Steady Pace", rule: "Good rounds hit x1.6 instead of x1.5" },
    { name: "Pest Ward", rule: "Raiders come every 9 focused hours instead of 8" }, { name: "Rally", rule: "Shrubert's cheer adds 5% damage to Clean rounds" }, { name: "Last Stand", rule: "The last 20% of any boss takes double damage from Clean rounds" },
  ] },
  { key: "seeker", name: "Seeker", about: "Gear drops, rarity and Nectar", color: "#7FB0D9", nodes: [
    { name: "Sharp Nose", rule: "Raiders drop gear 3% more often" }, { name: "Bounty", rule: "+3 Nectar for each raider you beat" }, { name: "Good Odds", rule: "The Rare-or-better guarantee comes after 2 drops, not 3" },
    { name: "Treasure Nose", rule: "+5% chance of Rare drops" }, { name: "Lucky Clover", rule: "Your first drop each week is Uncommon or better" }, { name: "Pack Rat", rule: "Raiders drop gear 5% more often" },
    { name: "Field Notes", rule: "+3 Nectar the first time you finish each kind of plant" }, { name: "Trail Maps", rule: "Regions take 5% fewer hours to explore" }, { name: "No Empty Hands", rule: "A raider never fails to drop gear more than 2 times in a row" },
    { name: "Honey Pot", rule: "Exam storms give 50% more Nectar" }, { name: "Magpie", rule: "Guardians drop a second item" }, { name: "Gem Cutter", rule: "Heirloom drops 4% of the time instead of 3%" },
    { name: "Fortune", rule: "Raiders drop gear 8% more often" }, { name: "Wayfinder", rule: "Regions take another 5% fewer hours" }, { name: "Heirloom Eye", rule: "Every guardian drops one Heirloom item" },
  ] },
];
export const nodeId = (b: Branch["key"], i: number) => `${b}-${i + 1}`;

// ---------- subjects ----------
export const SUBJECT_COLORS: Record<string, string> = {
  General: "#A79C86", Maths: "#7FA9C9", "Physical Sciences": "#D98A5F", "Life Sciences": "#8DAA5B", English: "#C58BB0", Geography: "#9C8BD1",
  History: "#C9A27E", Physics: "#C58BB0", Chemistry: "#6FB5A8", Biology: "#8DAA5B",
};
const EXTRA_COLORS = ["#D9C27A", "#6FB5A8", "#C9A27E", "#B58FD1", "#D98AA0", "#8FB8A0"];
export function subjectColor(name: string, all: string[] = []): string {
  if (SUBJECT_COLORS[name]) return SUBJECT_COLORS[name];
  const i = Math.max(0, all.indexOf(name));
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return EXTRA_COLORS[(i || h) % EXTRA_COLORS.length];
}
