// What exists in the game: regions, plants, raiders, guardians, gear and abilities.
// Names and numbers come from the approved boards (map, gear and families, hero screen).

import { T, type Rarity } from "./tuning";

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

const sp = (key: string, name: string, h: number, petal: string, centre: string, shape: Species["shape"]): Species => ({ key, name, bloomMin: Math.round(h * 60 * T.growScale), petal, centre, shape });

export const REGIONS: Region[] = [
  {
    key: "meadow", name: "Meadow", tag: "Home", material: "copper", visitor: "Bees",
    species: [sp("daisy", "Daisy", 2, "#F6EEDC", "#E3B341", "daisy"), sp("poppy", "Poppy", 3, "#C9483F", "#2A2418", "cup"), sp("clover", "Clover", 2.5, "#E8A0B4", "#F6EEDC", "clover"), sp("cornflower", "Cornflower", 4, "#6F8FD0", "#3A4E8A", "star"), sp("grass", "Meadow grass", 1.5, "#B9C77A", "#7E9A4A", "grass"), sp("mint", "Mint", 2, "#C9B6E0", "#6E9A55", "herb")],
    guardian: { key: "thistle", name: "Great Thistle", family: "brambles", mechanics: [] },
    raiders: ["rot", "swarms", "brambles"], mechanics: [],
  },
  {
    key: "orchard", name: "Orchard", tag: "Act 1", material: "oak", visitor: "Robin",
    species: [sp("apple", "Apple blossom", 6, "#F4D2DA", "#E3B341", "blossom"), sp("pear", "Pear", 7, "#F6EEDC", "#9C6A3A", "blossom"), sp("cherry", "Cherry", 6.5, "#E8A0B4", "#C2564F", "blossom"), sp("quince", "Quince", 8, "#F0C9A8", "#E3B341", "cup"), sp("crabapple", "Crab apple tree", 9, "#F4D2DA", "#6E8F45", "tree"), sp("balm", "Lemon balm", 3, "#F2EFC8", "#7FA453", "herb")],
    guardian: { key: "moth", name: "Codling Moth Queen", family: "swarms", mechanics: ["shielded"] },
    raiders: ["swarms", "rot", "birds"], mechanics: ["shielded"],
  },
  {
    key: "pond", name: "Pond", tag: "Act 1", material: "river stone", visitor: "Frog",
    species: [sp("lily", "Water lily", 5, "#F6EEDC", "#E3B341", "cup"), sp("iris", "Iris", 4, "#8C76B8", "#E3B341", "spike"), sp("marigold", "Marsh marigold", 4.5, "#E9C25A", "#C08A2E", "daisy"), sp("lotus", "Lotus", 6, "#E8A0B4", "#E3B341", "cup"), sp("rush", "Sweet rush", 3, "#C9C27A", "#6E8A44", "grass"), sp("watermint", "Water mint", 3.5, "#C8B3DA", "#5E8F5A", "herb")],
    guardian: { key: "blanketweed", name: "Blanketweed", family: "rot", mechanics: ["deep"] },
    raiders: ["rot", "weather", "brambles"], mechanics: ["shielded", "deep"],
  },
  {
    key: "bramble", name: "Bramble Wood", tag: "Act 1 finale", material: "bramble wood", visitor: "Hedgehog",
    species: [sp("foxglove", "Foxglove", 5, "#C58BB0", "#7A3E6A", "bell"), sp("bluebell", "Bluebell", 4, "#7F8FD8", "#4A5AA8", "bell"), sp("rose", "Wild rose", 6, "#E8A0B4", "#E3B341", "cup"), sp("fern", "Fern", 5, "#86A259", "#5E7E43", "fern"), sp("hazel", "Hazel tree", 9, "#D8C27A", "#5E7E43", "tree"), sp("elder", "Elder bush", 6, "#F6EEDC", "#557A3E", "shrub")],
    guardian: { key: "briar", name: "Old Briar", family: "brambles", mechanics: ["bark", "deep"] },
    raiders: ["brambles", "birds", "rot"], mechanics: ["bark", "deep", "shielded"],
  },
  {
    key: "cliff", name: "Cliffside", tag: "Act 2", material: "slate", visitor: "Puffin",
    species: [sp("thrift", "Sea thrift", 5, "#E8A0B4", "#C2564F", "clover"), sp("seaholly", "Sea holly", 6, "#8FA8D0", "#5A6E9A", "star"), sp("gorse", "Gorse", 7, "#E9C25A", "#C08A2E", "spike"), sp("samphire", "Samphire", 5, "#9DBB6A", "#5E7E43", "fern"), sp("marram", "Marram grass", 4, "#D7CB8E", "#8A9A55", "grass"), sp("stonecrop", "Stonecrop", 5, "#E9C25A", "#8FAE6A", "succulent")],
    guardian: { key: "gale", name: "The Gale", family: "weather", mechanics: ["shifting"] },
    raiders: ["weather", "birds", "swarms"], mechanics: ["shifting", "bark"],
  },
  {
    key: "marsh", name: "Marsh", tag: "Act 2", material: "reed", visitor: "Heron",
    species: [sp("pitcher", "Pitcher plant", 7, "#9A5A6A", "#5E7E43", "bell"), sp("bogcotton", "Bog cotton", 5, "#F6EEDC", "#CFC6B0", "daisy"), sp("cattail", "Cattail", 6, "#8A5A3A", "#5E3E24", "spike"), sp("sundew", "Sundew", 6, "#C9483F", "#E8A0B4", "star"), sp("myrtle", "Bog myrtle", 6, "#C9A27E", "#5A7A48", "shrub"), sp("royalfern", "Royal fern", 6, "#9DBB6A", "#4E6E3A", "fern")],
    guardian: { key: "mist", name: "Marsh Mist", family: "weather", mechanics: ["restless"] },
    raiders: ["weather", "rot", "swarms"], mechanics: ["restless", "deep"],
  },
  {
    key: "winter", name: "Winter Hollow", tag: "Act 2", material: "frost glass", visitor: "Fox",
    species: [sp("snowdrop", "Snowdrop", 5, "#F6EEDC", "#9DBB6A", "bell"), sp("hellebore", "Hellebore", 7, "#C58BB0", "#E3B341", "cup"), sp("holly", "Holly", 9, "#C9483F", "#2E4A2A", "clover"), sp("jasmine", "Winter jasmine", 6, "#E9C25A", "#C08A2E", "star"), sp("birch", "Silver birch", 10, "#E6DDC4", "#7E9A55", "tree"), sp("juniper", "Juniper", 8, "#7FA0B8", "#4A6A4E", "shrub")],
    guardian: { key: "frost", name: "Black Frost", family: "weather", mechanics: ["splitting"] },
    raiders: ["weather", "birds", "brambles"], mechanics: ["splitting", "shielded"],
  },
  {
    key: "mountain", name: "Mountain Greenhouse", tag: "Act 2 finale", material: "glass", visitor: "Moth",
    species: [sp("orchid", "Orchid", 10, "#C58BB0", "#E3B341", "blossom"), sp("edelweiss", "Edelweiss", 8, "#F6EEDC", "#E3B341", "star"), sp("aster", "Alpine aster", 6, "#8C76B8", "#E3B341", "daisy"), sp("gentian", "Gentian", 7, "#4A6AC8", "#F6EEDC", "bell"), sp("aloe", "Aloe", 7, "#E9925A", "#7FA88A", "succulent"), sp("pine", "Dwarf pine", 12, "#9C6A3A", "#4E7A4A", "tree")],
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
  hoe: { key: "hoe", slot: "tool", name: "hoe", allRounder: true, art: "hoe", how: "Dropped by bosses from the Orchard on", fromRegion: 1 },
  can: { key: "can", slot: "tool", name: "watering can", family: "weather", art: "can", how: "Dropped by bosses from the Orchard on", fromRegion: 1 },
  apron: { key: "apron", slot: "outfit", name: "work apron", art: "apron", how: "Your starter outfit", fromRegion: 0 },
  bee: { key: "bee", slot: "outfit", name: "beekeeper suit", family: "swarms", art: "bee", how: "Dropped by bosses, often by swarms", fromRegion: 0 },
  cloak: { key: "cloak", slot: "outfit", name: "rain cloak", family: "weather", art: "cloak", how: "Dropped by bosses from the Pond on", fromRegion: 2 },
  acorn: { key: "acorn", slot: "charm", name: "acorn", art: "acorn", how: "Your starter charm", fromRegion: 0 },
  stone: { key: "stone", slot: "charm", name: "river stone", art: "stone", how: "Dropped by bosses from the Orchard on", fromRegion: 1 },
  sundial: { key: "sundial", slot: "charm", name: "sundial", art: "sundial", how: "Dropped by bosses from the Pond on", fromRegion: 2 },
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
    { name: "Green Thumb", rule: "+3% growth" }, { name: "Soft Soil", rule: "Each new plant starts 5% grown" }, { name: "Morning Dew", rule: "Your first round each day grows 50% more" },
    { name: "Deep Roots", rule: "+8% growth" }, { name: "Sun Lover", rule: "+10% growth in rounds of 50 minutes or more" }, { name: "Sharp Eyes", rule: "Rare looks 1 time in 14 instead of 1 in 20" },
    { name: "Golden Hour", rule: "A plant turns golden at 65% Clean minutes instead of 70%" }, { name: "Patient Gardener", rule: "+2% growth for each streak day, up to +10%" }, { name: "Steady Growth", rule: "Good rounds grow x1.75 instead of x1.5" },
    { name: "Rain Barrel", rule: "Growth held during a siege comes back 25% bigger" }, { name: "Keen Eye", rule: "Rare looks 1 time in 10" }, { name: "Storm Rain", rule: "Beating an exam storm grows your plant twice as much" },
    { name: "Bumper Crop", rule: "+12% growth" }, { name: "Heirloom Seeds", rule: "Every 8th plant you finish comes out golden" }, { name: "Second Spring", rule: "Each new plant starts another 10% grown" },
  ] },
  { key: "warden", name: "Warden", about: "Damage and boss fights", color: "#D9805A", nodes: [
    { name: "Firm Grip", rule: "+3% damage" }, { name: "First Strike", rule: "+10% damage in your first round against a new raider" }, { name: "Weak Spot", rule: "Family bonuses on your gear count 5% more" },
    { name: "Steady Hands", rule: "Shields drop after 20 clean minutes, even after one slip" }, { name: "Sharp Edges", rule: "+10% damage" }, { name: "Long Swing", rule: "+25% damage in rounds of 50 minutes or more" },
    { name: "Know Your Foe", rule: "See the next raider's family one round before it arrives" }, { name: "Clean Cut", rule: "Clean rounds hit x2.2 instead of x2" }, { name: "Second Wind", rule: "Once per raider, a Rough round hits like a Good one" },
    { name: "Guardian's Bane", rule: "+15% damage to guardians" }, { name: "Quick Study", rule: "+10% damage in your first round each day" }, { name: "Steady Pace", rule: "Good rounds hit x1.6 instead of x1.5" },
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
