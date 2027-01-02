import { RARE_TRAITS } from "./content";

// The late game: what Nectar buys besides abilities (the shop) and what levels past 30 give (gifts).
// The Legacy perks were what Ascending gave before 0.6.0: nobody gets new ones, owners keep theirs.
// Numbers for all three live here and in tuning.

export type ShopKind = "ornament" | "shirt" | "seed" | YardPart;
/** The parts of the world you can repaint. */
export type YardPart = "fence" | "cottage" | "path" | "hedge";
export const YARD_PARTS: YardPart[] = ["fence", "cottage", "path", "hedge"];
export interface ShopItem {
  key: string;
  kind: ShopKind;
  name: string;
  price: number; // Nectar
  about: string;
  art: string; // decor key for ornaments, shirt key for shirts, ui/yard.ts key for the parts of the world
  repeat?: boolean; // seeds: bought again and again
}

// Ornaments stand in the garden where the paths cross and along the front lawn. Shirts join the
// six you choose from when you make your gardener. Seeds change the plant you are growing now. The fence,
// cottage, path and hedge come in colours you buy once and switch between as you like.
export const SHOP: ShopItem[] = [
  { key: "seed-golden", kind: "seed", name: "Golden seed", price: 200, about: "The plant you're growing now comes out golden.", art: "golden", repeat: true },
  { key: "seed-rare", kind: "seed", name: "Rare seed", price: 40, about: "Pick a rare look for the plant you're growing now.", art: "rare", repeat: true },
  { key: "orn-gnome", kind: "ornament", name: "Garden gnome", price: 60, about: "Keeps an eye on the beds.", art: "gnome" },
  { key: "orn-skep", kind: "ornament", name: "Straw beehive", price: 80, about: "A woven skep. The bees approve.", art: "skep" },
  { key: "orn-barrow", kind: "ornament", name: "Wheelbarrow", price: 100, about: "Full of fresh compost.", art: "barrow" },
  { key: "orn-sundial", kind: "ornament", name: "Stone sundial", price: 120, about: "Tells the time when the sun is out.", art: "sundial" },
  { key: "orn-rabbit", kind: "ornament", name: "Stone rabbit", price: 150, about: "Mossy, and very patient.", art: "rabbit" },
  { key: "orn-arch", kind: "ornament", name: "Rose arch", price: 200, about: "Climbing roses over the front path.", art: "arch" },
  { key: "orn-dovecote", kind: "ornament", name: "Dovecote", price: 250, about: "A little white house on a post.", art: "dovecote" },
  { key: "orn-fountain", kind: "ornament", name: "Fountain", price: 300, about: "Three tiers of trickling water.", art: "fountain" },
  { key: "shirt-teal", kind: "shirt", name: "Teal shirt", price: 40, about: "A new shirt for your gardener.", art: "teal" },
  { key: "shirt-rose", kind: "shirt", name: "Rose shirt", price: 40, about: "A new shirt for your gardener.", art: "rose" },
  { key: "shirt-navy", kind: "shirt", name: "Navy shirt", price: 60, about: "A new shirt for your gardener.", art: "navy" },
  { key: "shirt-berry", kind: "shirt", name: "Berry shirt", price: 60, about: "A new shirt for your gardener.", art: "berry" },
  { key: "fence-buttercup", kind: "fence", name: "Buttercup", price: 80, about: "A sunny yellow fence.", art: "buttercup" },
  { key: "fence-duckegg", kind: "fence", name: "Duck egg", price: 100, about: "A pale blue-green fence.", art: "duckegg" },
  { key: "fence-oak", kind: "fence", name: "Oak", price: 120, about: "Bare wood, oiled for the winter.", art: "oak" },
  { key: "fence-rose", kind: "fence", name: "Rose", price: 150, about: "A soft pink fence.", art: "rose" },
  { key: "fence-cornflower", kind: "fence", name: "Cornflower", price: 180, about: "A bright blue fence.", art: "cornflower" },
  { key: "cottage-honey", kind: "cottage", name: "Honey", price: 150, about: "Warm yellow walls and a brown roof.", art: "honey" },
  { key: "cottage-lilac", kind: "cottage", name: "Lilac", price: 180, about: "Lilac walls and a plum roof.", art: "lilac" },
  { key: "cottage-rose", kind: "cottage", name: "Rose", price: 220, about: "Pink walls and a slate roof.", art: "rose" },
  { key: "cottage-bluebell", kind: "cottage", name: "Bluebell", price: 260, about: "Blue all over, with a yellow door.", art: "bluebell" },
  { key: "cottage-winter", kind: "cottage", name: "Winter", price: 320, about: "White walls and a red door.", art: "winter" },
  { key: "path-gravel", kind: "path", name: "Gravel", price: 90, about: "Pale and crunchy.", art: "gravel" },
  { key: "path-brick", kind: "path", name: "Brick", price: 120, about: "Old red bricks, laid by hand.", art: "brick" },
  { key: "path-flagstone", kind: "path", name: "Flagstone", price: 150, about: "Big grey stones, worn smooth.", art: "flagstone" },
  { key: "path-blossom", kind: "path", name: "Blossom", price: 200, about: "Bare earth under fallen cherry petals.", art: "blossom" },
  { key: "hedge-yew", kind: "hedge", name: "Yew", price: 100, about: "Dark and very grand.", art: "yew" },
  { key: "hedge-lime", kind: "hedge", name: "Lime", price: 140, about: "Bright new leaves all year.", art: "lime" },
  { key: "hedge-copper", kind: "hedge", name: "Copper", price: 180, about: "A copper beech hedge, deep red.", art: "copper" },
];

// A gift every 5 levels from 35 on. These are only found this way. After the last one, each
// 5 levels gives Nectar instead (tuning: giftNectar).
export const GIFTS: ShopItem[] = [
  { key: "orn-topiary", kind: "ornament", name: "Topiary bird", price: 0, about: "A gift for reaching level 35.", art: "topiary" },
  { key: "shirt-moss", kind: "shirt", name: "Moss shirt", price: 0, about: "A gift for reaching level 40.", art: "moss" },
  { key: "orn-obelisk", kind: "ornament", name: "Ivy obelisk", price: 0, about: "A gift for reaching level 45.", art: "obelisk" },
  { key: "shirt-midnight", kind: "shirt", name: "Midnight shirt", price: 0, about: "A gift for reaching level 50.", art: "midnight" },
  { key: "orn-gazing", kind: "ornament", name: "Gazing ball", price: 0, about: "A gift for reaching level 55.", art: "gazing" },
  { key: "shirt-gold", kind: "shirt", name: "Gold shirt", price: 0, about: "A gift for reaching level 60.", art: "gold" },
];
// One small gift early on, so the levels before the first ability bring something too. It isn't one of the
// GIFTS, which are handed out by counting. Someone already past that level gets it with their next one.
export const FIRST_GIFT: ShopItem = { key: "orn-pinwheel", kind: "ornament", name: "Garden pinwheel", price: 0, about: "A gift for reaching level 5.", art: "pinwheel" };
export const ALL_GIFTS = [FIRST_GIFT, ...GIFTS];
export const BASE_SHIRTS = ["sage", "sky", "rust", "mustard", "plum", "oat"];
export const ALL_SHIRTS = [...BASE_SHIRTS, ...[...SHOP, ...GIFTS].filter((x) => x.kind === "shirt").map((x) => x.art)];
export const lookItem = (key: string) => SHOP.find((x) => x.key === key) ?? ALL_GIFTS.find((x) => x.key === key);

// ---------- Legacy perks ----------
// What Ascending gave before 0.6.0. Nobody gets a new one now (Ascending keeps a pair of abilities
// instead), but the ones people have still work.
export type LegacyKey = "nectar" | "headstart" | "growth" | "lucky" | "scholar" | "explorer" | "seedling" | "gilded" | "slayer" | "early" | "rarity" | "calm";
export interface LegacyPerk { key: LegacyKey; name: string; rank: (n: number) => string }
export const LEGACY: LegacyPerk[] = [
  { key: "nectar", name: "Nectar sense", rank: (n) => `+${10 * n}% Nectar from rounds` },
  { key: "headstart", name: "Head start", rank: (n) => `Pests arrive ${10 * n}% hurt` },
  { key: "growth", name: "Rich soil", rank: (n) => `Plants grow ${5 * n}% faster` },
  { key: "lucky", name: "Lucky streak", rank: (n) => `Pests drop gear ${4 * n}% more often` },
  { key: "scholar", name: "Scholar", rank: (n) => `+${10 * n}% XP` },
  { key: "explorer", name: "Explorer", rank: (n) => `Regions take ${5 * n}% fewer hours` },
  { key: "seedling", name: "Seed saver", rank: (n) => `Each new plant starts ${5 * n}% grown` },
  { key: "gilded", name: "Gilded", rank: (n) => `Golden plants come ${10 * n}% sooner` },
  { key: "slayer", name: "Giant slayer", rank: (n) => `Your gardener hits bosses ${5 * n}% harder` },
  { key: "early", name: "Early bird", rank: (n) => `+${n} Nectar on your first round each day` },
  { key: "rarity", name: "Collector", rank: (n) => `Rare looks ${n * 2}% more often` },
  { key: "calm", name: "Quiet garden", rank: (n) => `Pests come ${30 * n} minutes later` },
];
export const LEGACY_KEYS = LEGACY.map((p) => p.key);
export const RARE_TRAIT_KEYS = RARE_TRAITS.map((t) => t.key);
