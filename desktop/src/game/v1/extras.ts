// FROZEN with the 0.4.19 rules (see engine.ts here). Never change.

import { RARE_TRAITS } from "./content";

// The late game: what Nectar buys once abilities are owned (the shop), what levels past 30 give
// (gifts), and what Ascending gives (Legacy perks). Numbers for all three live here and in tuning.

export type ShopKind = "ornament" | "shirt" | "seed";
export interface ShopItem {
  key: string;
  kind: ShopKind;
  name: string;
  price: number; // Nectar
  about: string;
  art: string; // decor key for ornaments, shirt key for shirts
  repeat?: boolean; // seeds: bought again and again
}

// Ornaments stand in the garden where the paths cross and along the front lawn. Shirts join the
// six you choose from when you make your gardener. Seeds change the plant you are growing now.
export const SHOP: ShopItem[] = [
  { key: "seed-golden", kind: "seed", name: "Golden seed", price: 50, about: "The plant you're growing now comes out golden.", art: "golden", repeat: true },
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
export const BASE_SHIRTS = ["sage", "sky", "rust", "mustard", "plum", "oat"];
export const ALL_SHIRTS = [...BASE_SHIRTS, ...[...SHOP, ...GIFTS].filter((x) => x.kind === "shirt").map((x) => x.art)];
export const lookItem = (key: string) => SHOP.find((x) => x.key === key) ?? GIFTS.find((x) => x.key === key);

// ---------- Ascending ----------
// After an act's last guardian you can Ascend: your level and abilities start again (the Nectar
// they cost comes back), XP is tripled until you pass your old level, bosses turn Heroic, and you
// keep one Legacy perk for good. Each perk can be taken up to 3 times.
export type LegacyKey = "nectar" | "headstart" | "growth" | "lucky" | "scholar" | "explorer" | "seedling" | "gilded" | "slayer" | "early" | "rarity" | "calm";
export interface LegacyPerk { key: LegacyKey; name: string; rank: (n: number) => string }
export const LEGACY: LegacyPerk[] = [
  { key: "nectar", name: "Nectar sense", rank: (n) => `+${10 * n}% Nectar from rounds` },
  { key: "headstart", name: "Head start", rank: (n) => `Raiders arrive ${10 * n}% hurt` },
  { key: "growth", name: "Rich soil", rank: (n) => `Plants grow ${5 * n}% faster` },
  { key: "lucky", name: "Lucky streak", rank: (n) => `Raiders drop gear ${4 * n}% more often` },
  { key: "scholar", name: "Scholar", rank: (n) => `+${10 * n}% XP` },
  { key: "explorer", name: "Explorer", rank: (n) => `Regions take ${5 * n}% fewer hours` },
  { key: "seedling", name: "Seed saver", rank: (n) => `Each new plant starts ${5 * n}% grown` },
  { key: "gilded", name: "Gilded", rank: (n) => `Golden at ${70 - 5 * n}% Clean minutes` },
  { key: "slayer", name: "Giant slayer", rank: (n) => `+${5 * n}% damage to guardians` },
  { key: "early", name: "Early bird", rank: (n) => `+${n} Nectar on your first round each day` },
  { key: "rarity", name: "Collector", rank: (n) => `Rare looks ${n * 2}% more often` },
  { key: "calm", name: "Quiet garden", rank: (n) => `Raiders come ${30 * n} minutes later` },
];
export const LEGACY_KEYS = LEGACY.map((p) => p.key);
export const LEGACY_MAX = 3;
export const ACT_REGIONS = 4; // an act is 4 regions; its last guardian ends it
export const RARE_TRAIT_KEYS = RARE_TRAITS.map((t) => t.key);
