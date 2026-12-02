// What exists in the game: regions, plants, raiders, guardians, gear and abilities.
// Names and numbers come from the approved boards (map, gear and families, hero screen).

import type { Rarity } from "./tuning";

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
  bloomMin: number; // focused minutes from seed to first bloom
  petal: string; // main flower colour
  centre: string;
  shape: "daisy" | "cup" | "clover" | "star" | "bell" | "spike" | "blossom" | "fern";
}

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
  recipe?: string;
}

const sp = (key: string, name: string, h: number, petal: string, centre: string, shape: Species["shape"]): Species => ({ key, name, bloomMin: Math.round(h * 60), petal, centre, shape });

export const REGIONS: Region[] = [
  {
    key: "meadow", name: "Meadow", tag: "Home", material: "copper", visitor: "Bees",
    species: [sp("daisy", "Daisy", 2, "#F6EEDC", "#E3B341", "daisy"), sp("poppy", "Poppy", 3, "#C9483F", "#2A2418", "cup"), sp("clover", "Clover", 2.5, "#E8A0B4", "#F6EEDC", "clover"), sp("cornflower", "Cornflower", 4, "#6F8FD0", "#3A4E8A", "star")],
    guardian: { key: "thistle", name: "Great Thistle", family: "brambles", mechanics: [] },
    raiders: ["rot", "swarms", "brambles"], mechanics: [],
  },
  {
    key: "orchard", name: "Orchard", tag: "Act 1", material: "oak", visitor: "Robin", recipe: "can",
    species: [sp("apple", "Apple blossom", 6, "#F4D2DA", "#E3B341", "blossom"), sp("pear", "Pear", 7, "#F6EEDC", "#9C6A3A", "blossom"), sp("cherry", "Cherry", 6.5, "#E8A0B4", "#C2564F", "blossom"), sp("quince", "Quince", 8, "#F0C9A8", "#E3B341", "cup")],
    guardian: { key: "moth", name: "Codling Moth Queen", family: "swarms", mechanics: ["shielded"] },
    raiders: ["swarms", "rot", "birds"], mechanics: ["shielded"],
  },
  {
    key: "pond", name: "Pond", tag: "Act 1", material: "river stone", visitor: "Frog", recipe: "cloak",
    species: [sp("lily", "Water lily", 5, "#F6EEDC", "#E3B341", "cup"), sp("iris", "Iris", 4, "#8C76B8", "#E3B341", "spike"), sp("marigold", "Marsh marigold", 4.5, "#E9C25A", "#C08A2E", "daisy"), sp("lotus", "Lotus", 6, "#E8A0B4", "#E3B341", "cup")],
    guardian: { key: "blanketweed", name: "Blanketweed", family: "rot", mechanics: ["deep"] },
    raiders: ["rot", "weather", "brambles"], mechanics: ["shielded", "deep"],
  },
  {
    key: "bramble", name: "Bramble Wood", tag: "Act 1 finale", material: "bramble wood", visitor: "Hedgehog",
    species: [sp("foxglove", "Foxglove", 5, "#C58BB0", "#7A3E6A", "bell"), sp("bluebell", "Bluebell", 4, "#7F8FD8", "#4A5AA8", "bell"), sp("rose", "Wild rose", 6, "#E8A0B4", "#E3B341", "cup"), sp("fern", "Fern", 5, "#86A259", "#5E7E43", "fern")],
    guardian: { key: "briar", name: "Old Briar", family: "brambles", mechanics: ["bark", "deep"] },
    raiders: ["brambles", "birds", "rot"], mechanics: ["bark", "deep", "shielded"],
  },
  {
    key: "cliff", name: "Cliffside", tag: "Act 2", material: "slate", visitor: "Puffin",
    species: [sp("thrift", "Sea thrift", 5, "#E8A0B4", "#C2564F", "clover"), sp("seaholly", "Sea holly", 6, "#8FA8D0", "#5A6E9A", "star"), sp("gorse", "Gorse", 7, "#E9C25A", "#C08A2E", "spike"), sp("samphire", "Samphire", 5, "#9DBB6A", "#5E7E43", "fern")],
    guardian: { key: "gale", name: "The Gale", family: "weather", mechanics: ["shifting"] },
    raiders: ["weather", "birds", "swarms"], mechanics: ["shifting", "bark"],
  },
  {
    key: "marsh", name: "Marsh", tag: "Act 2", material: "reed", visitor: "Heron",
    species: [sp("pitcher", "Pitcher plant", 7, "#9A5A6A", "#5E7E43", "bell"), sp("bogcotton", "Bog cotton", 5, "#F6EEDC", "#CFC6B0", "daisy"), sp("cattail", "Cattail", 6, "#8A5A3A", "#5E3E24", "spike"), sp("sundew", "Sundew", 6, "#C9483F", "#E8A0B4", "star")],
    guardian: { key: "mist", name: "Marsh Mist", family: "weather", mechanics: ["restless"] },
    raiders: ["weather", "rot", "swarms"], mechanics: ["restless", "deep"],
  },
  {
    key: "winter", name: "Winter Hollow", tag: "Act 2", material: "frost glass", visitor: "Fox",
    species: [sp("snowdrop", "Snowdrop", 5, "#F6EEDC", "#9DBB6A", "bell"), sp("hellebore", "Hellebore", 7, "#C58BB0", "#E3B341", "cup"), sp("holly", "Holly", 9, "#C9483F", "#2E4A2A", "clover"), sp("jasmine", "Winter jasmine", 6, "#E9C25A", "#C08A2E", "star")],
    guardian: { key: "frost", name: "Black Frost", family: "weather", mechanics: ["splitting"] },
    raiders: ["weather", "birds", "brambles"], mechanics: ["splitting", "shielded"],
  },
  {
    key: "mountain", name: "Mountain Greenhouse", tag: "Act 2 finale", material: "glass", visitor: "Moth",
    species: [sp("orchid", "Orchid", 10, "#C58BB0", "#E3B341", "blossom"), sp("edelweiss", "Edelweiss", 8, "#F6EEDC", "#E3B341", "star"), sp("aster", "Alpine aster", 6, "#8C76B8", "#E3B341", "daisy"), sp("gentian", "Gentian", 7, "#4A6AC8", "#F6EEDC", "bell")],
    guardian: { key: "mould", name: "Grey Mould", family: "rot", mechanics: ["shielded", "bark"] },
    raiders: ["rot", "swarms", "weather"], mechanics: ["shielded", "bark", "restless"],
  },
];

// After the hand-made regions, the eighth repeats with a number so the game never stops.
export function region(i: number): Region {
  if (i < REGIONS.length) return REGIONS[i];
  const base = REGIONS[REGIONS.length - 1];
  return { ...base, key: `wild${i}`, name: `Wild lands ${i - REGIONS.length + 1}`, tag: "New lands", recipe: undefined };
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
}
export const BASES: Record<string, ItemBase> = {
  trowel: { key: "trowel", slot: "tool", name: "trowel", family: "rot", art: "trowel", how: "Your starter tool" },
  shears: { key: "shears", slot: "tool", name: "shears", family: "brambles", art: "shears", how: "Unlocks at level 5" },
  hoe: { key: "hoe", slot: "tool", name: "hoe", allRounder: true, art: "hoe", how: "Unlocks at level 10" },
  can: { key: "can", slot: "tool", name: "watering can", family: "weather", art: "can", how: "Orchard recipe" },
  apron: { key: "apron", slot: "outfit", name: "work apron", art: "apron", how: "Your starter outfit" },
  bee: { key: "bee", slot: "outfit", name: "beekeeper suit", family: "swarms", art: "bee", how: "Dropped by swarm raiders" },
  cloak: { key: "cloak", slot: "outfit", name: "rain cloak", family: "weather", art: "cloak", how: "Pond recipe" },
  acorn: { key: "acorn", slot: "charm", name: "acorn", art: "acorn", how: "Your starter charm" },
  stone: { key: "stone", slot: "charm", name: "river stone", art: "stone", how: "Unlocks at level 15" },
  sundial: { key: "sundial", slot: "charm", name: "sundial", art: "sundial", how: "Dropped by a guardian" },
  straw: { key: "straw", slot: "hat", name: "straw hat", art: "straw", how: "Your starter hat" },
  beanie: { key: "beanie", slot: "hat", name: "wool beanie", art: "beanie", how: "Unlocks at level 10" },
  crown: { key: "crown", slot: "hat", name: "flower crown", art: "crown", how: "A 30 day streak" },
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
  rare: [{ name: "Balanced", rule: "+3% damage in Clean rounds" }, { name: "Lucky find", rule: "+2% chance of a Rare drop" }],
  heirloom: [{ name: "Balanced", rule: "+3% damage in Clean rounds" }, { name: "Lucky find", rule: "+2% chance of a Rare drop" }, { name: "Old faithful", rule: "Raiders arrive 10% weaker" }],
};
export const RECIPES: Record<string, { base: string; region: number; cost: Record<string, number>; label: string }> = {
  can: { base: "can", region: 1, cost: { oak: 12, twine: 4 }, label: "Watering can" },
  cloak: { base: "cloak", region: 2, cost: { "river stone": 12, twine: 6 }, label: "Rain cloak" },
};

// ---------- plants ----------
export const RARE_TRAITS = [
  { key: "glow", name: "Glow" }, { key: "frost", name: "Frost edges" }, { key: "twotone", name: "Two-tone" },
  { key: "giant", name: "Giant" }, { key: "striped", name: "Striped" }, { key: "night", name: "Night bloom" },
  { key: "speckled", name: "Speckled" }, { key: "ruffled", name: "Ruffled" }, { key: "double", name: "Double petals" },
  { key: "silver", name: "Silver leaf" }, { key: "tiny", name: "Tiny" }, { key: "curled", name: "Curled" },
];

// ---------- abilities ----------
export interface Branch { key: "grower" | "warden" | "seeker"; name: string; about: string; color: string; nodes: { name: string; rule: string; later?: boolean }[] }
export const BRANCHES: Branch[] = [
  { key: "grower", name: "Grower", about: "Growth, seeds and harvests", color: "#9DBB6A", nodes: [
    { name: "Green Thumb", rule: "+3% growth" }, { name: "Soft Soil", rule: "New plants start 10% grown" }, { name: "Full Basket", rule: "+1 material from every harvest" },
    { name: "Seed Pouch", rule: "A seed every 22 focused minutes instead of 25" }, { name: "Deep Roots", rule: "+10% growth" }, { name: "Compost Heap", rule: "Compost 2 seeds into a bundle instead of 3" },
    { name: "Morning Dew", rule: "Your first round each day grows plants 50% more" }, { name: "Quick Bloom", rule: "Plants rebloom 20% sooner" }, { name: "Golden Touch", rule: "Good rounds give a golden seed 1 time in 4" },
    { name: "Greenhouse Glass", rule: "+1 plot" }, { name: "Sun Lover", rule: "+5% growth in rounds of 50 minutes or more" }, { name: "Seed Swap", rule: "Trade 5 seeds for a golden seed once a week" },
    { name: "Thick Stems", rule: "+10% materials from harvests" }, { name: "Patient Gardener", rule: "+2% growth for each streak day, up to +10%" }, { name: "Second Bloom", rule: "A harvested plant can rebloom once, straight away" },
  ] },
  { key: "warden", name: "Warden", about: "Damage and boss fights", color: "#D9805A", nodes: [
    { name: "Firm Grip", rule: "+3% damage" }, { name: "First Strike", rule: "+10% damage in your first round against a new raider" }, { name: "Weak Spot", rule: "Family bonuses on your gear count 5% more" },
    { name: "Steady Hands", rule: "Shields drop after 20 clean minutes, even after one slip" }, { name: "Sharp Edges", rule: "+10% damage" }, { name: "Long Swing", rule: "+25% damage in rounds of 50 minutes or more" },
    { name: "Know Your Foe", rule: "See the next raider's family one round before it arrives" }, { name: "Clean Cut", rule: "Clean rounds hit x2.2 instead of x2" }, { name: "Second Wind", rule: "Once per raider, a Rough round hits like a Good one" },
    { name: "Guardian's Bane", rule: "+15% damage to guardians" }, { name: "Quick Study", rule: "+10% damage in your first round each day" }, { name: "Tool Care", rule: "Upgrades cost 20% fewer materials" },
    { name: "Pest Ward", rule: "Raiders come every 9 focused hours instead of 8" }, { name: "Rally", rule: "Shrubert's cheer adds 5% damage to Clean rounds" }, { name: "Last Stand", rule: "The last 20% of any boss takes double damage from Clean rounds" },
  ] },
  { key: "seeker", name: "Seeker", about: "Rare finds, loot and materials", color: "#7FB0D9", nodes: [
    { name: "Sharp Eyes", rule: "+3% rare trait chance" }, { name: "Forager", rule: "+1 material per harvest" }, { name: "Good Odds", rule: "The Rare-or-better guarantee comes after 2 drops, not 3" },
    { name: "Keen Eye", rule: "One extra rare card in the trait deck" }, { name: "Treasure Nose", rule: "+5% chance of Rare drops" }, { name: "Salvager", rule: "Salvage gives 50% more materials" },
    { name: "Field Notes", rule: "Each new rare plant you grow gives 2 Nectar" }, { name: "Wild Seeds", rule: "1 seed in 10 is golden" }, { name: "Double Take", rule: "Redraw one plant's rare trait card a week", later: true },
    { name: "Magpie", rule: "Raider drops come with a bonus material bundle" }, { name: "Rare Roots", rule: "Bred seeds get one extra rare card", later: true }, { name: "Trail Maps", rule: "Regions take 5% fewer hours to explore" },
    { name: "Lucky Clover", rule: "Your first drop each week is Uncommon or better" }, { name: "Gem Cutter", rule: "Heirloom drops 4% of the time instead of 3%" }, { name: "Heirloom Eye", rule: "Every guardian drops one Heirloom item" },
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
