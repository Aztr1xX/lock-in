// Every plant in the garden: how it is drawn and the colours it can bloom in. Each region has 12,
// and each month has one that can only be planted then.
// A plant's colour is picked when it is planted, from its id: commons are the usual colours,
// uncommons turn up about 1 time in 5, and each species has a rare colour about 1 time in 16.

import { hashStr, type Colourway, type Recipe } from "./flora";

/** `month` (1 to 12) is set for the plants of the month, which belong to no region. */
export interface FloraSpecies { key: string; name: string; region: number; month?: number; recipe: Recipe; colours: Colourway[] }
/** Where the plants of the month stand in the list, after the eight regions. */
export const MONTHLY = 8;

const slug = (s: string) => s.toLowerCase().replace(/[^a-z]+/g, "");
// C(name, tier, petal, tip?, eye?, centre?)
const C = (name: string, tier: 0 | 1 | 2, p: string, t?: string, e?: string, c?: string): Colourway => ({ key: slug(name), name, tier, p, ...(t ? { t } : {}), ...(e ? { e } : {}), ...(c ? { c } : {}) });
// the same, for a colour that changes the leaves as well
const withLeaf = (leaf: string, c: Colourway): Colourway => ({ ...c, leaf });
const S = (key: string, name: string, region: number, recipe: Recipe, colours: Colourway[]): FloraSpecies => ({ key, name, region, recipe: { ...recipe, key }, colours });
const M = (month: number, key: string, name: string, recipe: Recipe, colours: Colourway[]): FloraSpecies => ({ ...S(key, name, MONTHLY, recipe, colours), month });

const BLUEGREEN = "#7FA88A", DARK = "#5E7E43", LIME = "#9DBB5A", SILVERG = "#A8B8A0", GREY = "#8FA3A0";

export const FLORA: FloraSpecies[] = [
  // ---------- Meadow ----------
  S("daisy", "Daisy", 0, { head: "daisy", habit: "spray", leaf: "lance", h: 58, heads: 4, s: 9, n: 16 }, [
    C("Snow", 0, "#FBF6EA", "#FFFFFF", "#E9DEC4"), C("Blush", 0, "#F6D5DC", "#FFF2F4", "#E8A8B6"), C("Butter", 1, "#F6E3A0", "#FFF6D6", "#E9C25A", "#D88A2E"), C("Rose tip", 1, "#FBF2EC", "#E46A8A", "#FFFFFF"), C("Lavender", 2, "#C9B2E8", "#ECE2FA", "#9C7CC8", "#F2C94C")]),
  S("poppy", "Poppy", 0, { head: "poppy", habit: "spray", leaf: "lobed", h: 62, heads: 3, s: 11, green: "#8FA86A" }, [
    C("Scarlet", 0, "#D8402F", "#EE6A4A", "#2A1A18"), C("Coral", 0, "#EE7A5A", "#F7A07A", "#9A2E28"), C("Apricot", 1, "#F2A86A", "#F8CFA0", "#C0603A"), C("Lilac mist", 1, "#C7A7D8", "#E8D8F0", "#6A3E7A"), C("Pale blue", 2, "#9EC4E8", "#D8ECFA", "#2E4E7A", "#E3C04A")]),
  S("clover", "Clover", 0, { head: "ball", habit: "mound", leaf: "trefoil", h: 26, heads: 4, s: 3.6, w: 12, green: "#6FA04A" }, [
    C("Pink", 0, "#E59AB6", "#F7D2E0", "#B8587E"), C("Cream", 0, "#F3EBD2", "#FFFFFF", "#CFC29A"), C("Crimson", 1, "#C8384E", "#E86A7E", "#7A1A2A"), C("Lucky four leaf", 2, "#F2C94C", "#FFF0B0", "#C08A2E")]),
  S("cornflower", "Cornflower", 0, { head: "cosmos", habit: "spray", leaf: "strap", h: 60, heads: 4, s: 8, n: 9, shape: "tooth" }, [
    C("Blue", 0, "#4F7BD8", "#86A8F0", "#2A3E8A", "#3A2E6A"), C("Pink", 0, "#E596B8", "#F7C8DA", "#B05A80", "#7A3A5A"), C("White", 1, "#F4F2EE", "#FFFFFF", "#C8C4D8", "#4A4A7A"), C("Black ball", 2, "#4A2A4E", "#7A4A7E", "#1E101E", "#120A12")]),
  S("grass", "Meadow grass", 0, { head: "plume", habit: "grass", leaf: "blade", h: 50, heads: 5, s: 5.2, green: "#93A855" }, [
    C("Wheat", 0, "#D8C27A", "#F0E2B0", "#A8904A"), C("Green", 0, "#B9C77A", "#DCE4A8", "#7E9A4A"), C("Pink cloud", 1, "#E8B4C0", "#F8DCE2", "#B87A88"), C("Purple", 2, "#9A7AB8", "#C8B0DC", "#5E4A7A")]),
  S("mint", "Mint", 0, { head: "whorls", habit: "herb", leaf: "lance", h: 44, heads: 8, s: 5, green: "#7FAE5A", own: "mint" }, [
    C("Lilac", 0, "#C9B6E0", "#E6DCF4", "#9C84C0"), C("White", 0, "#F2EFE6", "#FFFFFF", "#CFC9BC"), withLeaf("#6E7A4A", C("Chocolate", 1, "#B48ED0", "#D8C0E8", "#7A5A9A")), C("Pineapple", 2, "#F2EFC8", "#FFFFFF", "#C8C49A")]),
  S("buttercup", "Buttercup", 0, { head: "star", habit: "spray", leaf: "lobed", h: 46, heads: 5, s: 7, n: 5, shape: "round" }, [
    C("Yellow", 0, "#F4C430", "#FFE27A", "#D89A18", "#9AA84A"), C("Lemon", 0, "#F6E27A", "#FFF4B8", "#E3B341", "#9AA84A"), C("Copper", 1, "#E8913A", "#F6B870", "#B8601E", "#7A8A3A"), C("Ivory", 2, "#FBF4DC", "#FFFFFF", "#E8D8A0", "#9AA84A")]),
  S("cosmos", "Cosmos", 0, { head: "cosmos", habit: "spray", leaf: "blade", h: 66, heads: 4, s: 10, n: 8 }, [
    C("Pink", 0, "#E77FAE", "#F6B6D2", "#B84A7E", "#F2C94C"), C("Magenta", 0, "#C8357E", "#E46AA4", "#8A1E52", "#F2C94C"), C("White", 0, "#FBF8F2", "#FFFFFF", "#E8DCE4", "#F2C94C"), C("Candy stripe", 1, "#FBF0F4", "#FFFFFF", "#D8407E", "#F2C94C"), C("Chocolate", 2, "#6A2A2E", "#8E4448", "#3A1416", "#C08A3A")]),
  S("lupin", "Lupin", 0, { head: "pea", habit: "spike", leaf: "lobed", h: 70, heads: 2, s: 5.6, green: "#7FA06A" }, [
    C("Violet", 0, "#7E62C8", "#E8E0F8", "#4A3A8A"), C("Rose", 0, "#E06A9A", "#F8D8E6", "#A83A68"), C("Butter", 1, "#F2D45A", "#FFF8D8", "#C8A030"), C("Sunset", 1, "#E8803A", "#F8D8A0", "#B04A1E"), C("Blue chiffon", 2, "#7EA4E8", "#FFFFFF", "#3A5AA8")]),
  S("sweetpea", "Sweet pea", 0, { head: "pea", habit: "cane", leaf: "lance", h: 66, heads: 7, s: 6.6, own: "sweetpea" }, [
    C("Lavender", 0, "#B49AE0", "#E8DCF8", "#7A5AB8"), C("Rose", 0, "#EE8AAE", "#FBD6E2", "#C0507A"), C("Salmon", 1, "#F49A80", "#FCD4C4", "#C8604A"), C("Maroon", 1, "#8E2A4A", "#C0507A", "#5A1428"), C("Picotee", 2, "#FFFFFF", "#7A5AC8", "#E8E0F8")]),
  S("harebell", "Harebell", 0, { head: "bell", habit: "arch", leaf: "blade", h: 52, heads: 6, s: 7.5 }, [
    C("Sky", 0, "#8AA4E8", "#C4D4F8", "#5A6EC0"), C("Violet", 0, "#9A7AD8", "#D0C0F0", "#6A4AA8"), C("White", 1, "#F6F4F8", "#FFFFFF", "#D8D4E4"), C("Twilight", 2, "#4A4AA8", "#8A8AE0", "#2A2A6A")]),
  S("sunflower", "Sunflower", 0, { head: "sunflower", habit: "single", leaf: "heart", h: 80, heads: 3, s: 13 }, [
    C("Yellow", 0, "#F4B92E", "#FFD866", "#D8901A", "#5A3A22"), C("Lemon", 0, "#F6DA5A", "#FFF0A0", "#E3B341", "#4A3A22"), C("Teddy bear", 1, "#F2A622", "#FFC850", "#C87A10", "#8A6A2A"), C("Velvet red", 1, "#A8322E", "#D85A3A", "#6A1A18", "#3A2414"), C("Moonlight", 2, "#F6F0D2", "#FFFFFF", "#E8DCA0", "#3A3A22")]),

  // ---------- Orchard ----------
  S("apple", "Apple blossom", 1, { head: "blossom", habit: "bush", leaf: "lance", h: 58, heads: 9, s: 6.5, green: "#7FA052" }, [
    C("Blush", 0, "#F6D2DA", "#FFFFFF", "#E8A0B4", "#E3B341"), C("Snow", 0, "#FBF6F2", "#FFFFFF", "#F0D8DC", "#E3B341"), C("Deep pink", 1, "#E87A9E", "#F8C2D2", "#B84A6E", "#E3B341"), C("Ruby", 2, "#B8304E", "#E06A84", "#7A1A30", "#F2C94C")]),
  S("pear", "Pear blossom", 1, { head: "blossom", habit: "tree", leaf: "round", h: 90, heads: 16, s: 5.2, shape: "round", green: "#7E9E50", form: "upright", own: "orchard" }, [
    C("Cream", 0, "#F6EEDC", "#FFFFFF", "#E8DCC0", "#9C3A4A"), C("White", 0, "#FFFFFF", "#FFFFFF", "#EEEAE4", "#9C3A4A"), C("Green tint", 1, "#E4EED0", "#FFFFFF", "#C8D8A8", "#9C3A4A"), C("Copper", 2, "#E8B48A", "#F8DCC4", "#C07A50", "#7A2A3A")]),
  S("cherry", "Cherry blossom", 1, { head: "blossom", habit: "tree", leaf: "lance", h: 96, heads: 24, s: 5.3, green: "#8FB060", n: 5, shape: "notch", form: "wide", own: "orchard" }, [
    C("Sakura", 0, "#F4BFD0", "#FFE8EE", "#E07A9A", "#C2564F"), C("Snow", 0, "#FBF2F2", "#FFFFFF", "#F0D0D8", "#C2564F"), C("Deep rose", 1, "#E06A94", "#F4A8C2", "#A83A62", "#C2564F"), C("Pale lemon", 2, "#F6E2A0", "#FFF6D8", "#E3B341", "#C08A2E")]),
  S("quince", "Quince", 1, { head: "camellia", habit: "bush", leaf: "round", h: 54, heads: 7, s: 7, green: "#6E9A4A" }, [
    C("Coral", 0, "#EE7A5E", "#F8B8A0", "#C04A36", "#E3B341"), C("Peach", 0, "#F4B894", "#FCE0CC", "#D8805A", "#E3B341"), C("Scarlet", 1, "#D63A34", "#EE6A5A", "#8A1E1A", "#E3B341"), C("Pure white", 2, "#FCFAF6", "#FFFFFF", "#ECE4DC", "#E3B341")]),
  S("crabapple", "Crab apple tree", 1, { head: "fruit", habit: "tree", leaf: "lance", h: 96, heads: 10, s: 5.5, green: "#6E8F45", own: "orchard" }, [
    C("Red", 0, "#D8402F", "#F07A5A", "#8A1E1A"), C("Yellow", 0, "#E9B83A", "#F8DC80", "#B07A1A"), C("Rosy", 1, "#E87A6A", "#F8B8A0", "#B04A3A"), C("Plum", 2, "#7A2E5A", "#A8507E", "#4A1434")]),
  S("balm", "Lemon balm", 1, { head: "tiny", habit: "herb", leaf: "heart", h: 42, heads: 8, s: 4.2, green: "#9DBB5A", own: "balm" }, [
    C("White", 0, "#F6F4E4", "#FFFFFF", "#D8D4BC"), C("Lemon", 0, "#F2EFC8", "#FFFFFF", "#D8D09A"), withLeaf("#C9D94E", C("Lime leaf", 1, "#F6F4E4", "#FFFFFF", "#D8D4BC")), C("Lilac", 2, "#D8C4EC", "#F2EAF8", "#A890C8")]),
  S("tulip", "Tulip", 1, { head: "tulip", habit: "spray", leaf: "strap", h: 58, heads: 3, s: 8.5, green: "#7FA88A" }, [
    C("Red", 0, "#D63A3A", "#EE6A5A", "#8A1E22"), C("Yellow", 0, "#F4CC3A", "#FFE680", "#D8A01E"), C("Pink", 0, "#EE8AAE", "#FBC6D8", "#C0507A"), C("Flame", 1, "#F4C43A", "#E04A2E", "#D8901E"), C("Purple", 1, "#7A3E9A", "#A86AC8", "#4A1E6A"), C("Queen of night", 2, "#3A1A3A", "#5E2E5E", "#1A0A1A")]),
  S("daffodil", "Daffodil", 1, { head: "trumpet", habit: "spray", leaf: "strap", h: 56, heads: 3, s: 9, green: "#7FA88A" }, [
    C("Butter", 0, "#F6D23A", "#FFE680", "#D8A81E", undefined), C("Lemon and orange", 0, "#FBF0B0", "#F28A2E", "#E8D27A"), C("White and yellow", 1, "#FBF8EC", "#F4C43A", "#E8E0C4"), C("Pink cup", 2, "#FBF6EC", "#F2A0A8", "#E8E0D0")]),
  S("primrose", "Primrose", 1, { head: "primula", habit: "mound", leaf: "round", h: 34, heads: 6, s: 6.4, n: 5, shape: "notch", green: "#86A852", w: 14, own: "primrose" }, [
    C("Primrose", 0, "#F6E68A", "#FFF6C4", "#E8C24A", "#E8A01E"), C("Rose", 0, "#E8708E", "#F8B0C2", "#B83A5A", "#F2C94C"), C("Violet", 1, "#8A5AC8", "#B894E8", "#5A3A9A", "#F2C94C"), C("Lemon laced", 2, "#5A1E22", "#F2C94C", "#3A1012", "#F2C94C")]),
  S("magnolia", "Magnolia", 1, { head: "magnolia", habit: "tree", leaf: "lance", h: 92, heads: 9, s: 11, own: "magnolia" }, [
    C("Pink", 0, "#F2C2D2", "#FFF0F4", "#C8607E"), C("White", 0, "#FBF6F0", "#FFFFFF", "#E8D0D4"), C("Purple", 1, "#B04A8A", "#F0C8DC", "#6A1A4A"), C("Butter yellow", 2, "#F6E2A0", "#FFF6DC", "#D8B04A")]),
  S("lavender", "Lavender", 1, { head: "tiny", habit: "spike", leaf: "needle", h: 54, heads: 5, s: 3.2, green: SILVERG }, [
    C("Lavender", 0, "#8E78C8", "#B8A8E4", "#5E4A9A"), C("Deep violet", 0, "#5E44A8", "#8A70D0", "#3A2A70"), C("Pink", 1, "#E0A8C8", "#F4D4E4", "#B0708E"), C("White", 2, "#F2F0F6", "#FFFFFF", "#CCC8D8")]),
  S("peony", "Peony", 1, { head: "peony", habit: "spray", leaf: "lobed", h: 56, heads: 3, s: 12, green: "#6E9A4A" }, [
    C("Blush", 0, "#F6C4D0", "#FFE8EE", "#E08AA0"), C("Rose", 0, "#E8708E", "#F8B0C2", "#B83A5A"), C("Coral charm", 1, "#F28A6A", "#FBC4A8", "#C8503A"), C("Ruby", 1, "#B8243E", "#E05A6E", "#6A0E1E"), C("Lemon", 2, "#F6E48A", "#FFF8D0", "#E8B83A")]),

  // ---------- Pond ----------
  S("lily", "Water lily", 2, { head: "waterlily", habit: "pond", leaf: "pad", h: 26, heads: 2, s: 11, green: "#6E9A5A" }, [
    C("White", 0, "#FBF8F2", "#FFFFFF", "#F0E4D8", "#E3B341"), C("Pink", 0, "#F2A8C2", "#FCDCE6", "#D06E92", "#E3B341"), C("Yellow", 1, "#F6E07A", "#FFF4B8", "#E3B341", "#E8A01E"), C("Red", 1, "#D8484E", "#F07A7E", "#8A1E26", "#E3B341"), C("Blue", 2, "#8AA8E8", "#D0DEFA", "#4A6AC0", "#E3B341")]),
  S("iris", "Iris", 2, { head: "iris", habit: "spray", leaf: "strap", h: 62, heads: 2, s: 9, green: BLUEGREEN }, [
    C("Purple", 0, "#7A5AC0", "#A88AE0", "#4A2E8A", "#F2C94C"), C("Yellow flag", 0, "#F2CC3A", "#FFE680", "#B8901E", "#B86A1E"), C("Blue", 0, "#5A7AD0", "#8AA8F0", "#2E4AA0", "#F2C94C"), C("Apricot", 1, "#F4B07A", "#FCD8B8", "#C8703E", "#E8603A"), C("Black velvet", 2, "#2E1A3A", "#5A3A6A", "#160A1E", "#E8A040")]),
  S("marigold", "Marsh marigold", 2, { head: "star", habit: "mound", leaf: "heart", h: 38, heads: 6, s: 7.5, n: 5, shape: "round", w: 15, own: "kingcup" }, [
    C("Yellow", 0, "#F4C430", "#FFE27A", "#D89A18", "#E8A01E"), C("Butter", 0, "#F6E07A", "#FFF4B8", "#E3B341", "#E8A01E"), C("Double yellow", 1, "#F2B01E", "#FFD866", "#C8801A", "#C8801A"), C("White", 2, "#FBF8EC", "#FFFFFF", "#E8E0C4", "#E3B341")]),
  S("lotus", "Lotus", 2, { head: "lotus", habit: "pond", leaf: "pad", h: 62, heads: 1, s: 15, green: BLUEGREEN }, [
    C("Pink", 0, "#F4B4C8", "#E8508A", "#FBE4EC"), C("White", 0, "#FBF8F4", "#F4D8E0", "#FFFFFF"), C("Rose", 1, "#E8709A", "#C02E68", "#F8C4D6"), C("Sacred blue", 2, "#A8C0F0", "#5A78D0", "#E4ECFC")]),
  S("rush", "Sweet rush", 2, { head: "cattail", habit: "grass", leaf: "blade", h: 58, heads: 2, s: 3.2, green: "#8A9A55" }, [
    C("Tan", 0, "#B89A5A", "#D8C08A", "#8A6E3A"), C("Green", 0, "#9AAA5A", "#C4CE8A", "#6E7E3A"), C("Variegated", 1, "#D8D09A", "#F4F0D0", "#A8A06A"), C("Red", 2, "#A8503A", "#D07A5A", "#6A2A1A")]),
  S("watermint", "Water mint", 2, { head: "ball", habit: "herb", leaf: "round", h: 40, heads: 4, s: 4.2, green: "#6E9A5A" }, [
    C("Lilac", 0, "#C8B3DA", "#E8DCF0", "#9A80B8"), C("Pink", 0, "#E8B0CC", "#F8DCE8", "#B87A98"), C("White", 1, "#F4F2F0", "#FFFFFF", "#D4D0CC"), C("Purple", 2, "#8A5AB8", "#B48ADC", "#5A3A80")]),
  S("forgetmenot", "Forget-me-not", 2, { head: "blossom", habit: "mound", leaf: "lance", h: 34, heads: 11, s: 4.4, n: 5, shape: "round", w: 16 }, [
    C("Sky", 0, "#7EA8EC", "#B4CEF8", "#4A78C8", "#F6E27A"), C("Pink", 0, "#F0A8C4", "#FBD8E6", "#C8709A", "#F6E27A"), C("White", 1, "#F8F8F6", "#FFFFFF", "#DCDCE4", "#F6E27A"), C("Indigo", 2, "#3E52B8", "#6E84E0", "#1E2E80", "#F6E27A")]),
  S("loosestrife", "Loosestrife", 2, { head: "star", habit: "spike", leaf: "lance", h: 66, heads: 3, s: 3.8, n: 6, shape: "oval" }, [
    C("Magenta", 0, "#C8408A", "#E878B0", "#8A1E5A", "#F2C94C"), C("Rose", 0, "#E07AA8", "#F4B4D0", "#A84A78", "#F2C94C"), C("Lemon", 1, "#F2CC3A", "#FFE680", "#C8A01E", "#C8801A"), C("White", 2, "#FAF6F8", "#FFFFFF", "#E0D4DC", "#F2C94C")]),
  S("floweringrush", "Flowering rush", 2, { head: "umbel", habit: "spray", leaf: "strap", h: 64, heads: 2, s: 9, green: BLUEGREEN }, [
    C("Pink", 0, "#F0A8C0", "#FBD8E2", "#C8708E", "#9A3A5A"), C("Rose", 0, "#E07A9A", "#F4B4C6", "#A84A68", "#7A2A44"), C("White", 1, "#FAF6F4", "#FFFFFF", "#E4DCD8", "#9A3A5A"), C("Lilac", 2, "#B89AD8", "#E0D2F0", "#8A6AB0", "#5A3A7A")]),
  S("meadowsweet", "Meadowsweet", 2, { head: "umbel", habit: "spray", leaf: "lobed", h: 60, heads: 3, s: 8, green: "#6E9A4A" }, [
    C("Cream", 0, "#F6F0D8", "#FFFFFF", "#E0D6B0", "#C8B07A"), C("Pink", 0, "#F2C6D2", "#FFE8EE", "#D898AC", "#B87A8A"), C("Butter", 1, "#F6E8A8", "#FFF8DC", "#E0C870", "#C8A04A"), C("Ruby", 2, "#B8304E", "#E06A84", "#7A1A30", "#5A1424")]),
  S("waterhyacinth", "Water hyacinth", 2, { head: "orchid", habit: "spike", leaf: "round", h: 50, heads: 1, s: 6, green: "#6E9A5A" }, [
    C("Lilac", 0, "#B8A0E0", "#E0D6F6", "#6A4AB8", "#F2C94C"), C("Pink", 0, "#E8A8D0", "#F8DCEC", "#A8508A", "#F2C94C"), C("Blue", 1, "#8AA0E8", "#D0DAFA", "#3A50B0", "#F2C94C"), C("White", 2, "#FAF8FA", "#FFFFFF", "#9A80C8", "#F2C94C")]),
  S("cuckooflower", "Cuckoo flower", 2, { head: "blossom", habit: "spray", leaf: "small", h: 46, heads: 6, s: 6, n: 4, shape: "round" }, [
    C("Lilac", 0, "#D8C4EC", "#F4ECFA", "#A890C8", "#E8D27A"), C("Pink", 0, "#F2C4D8", "#FFEAF2", "#C890A8", "#E8D27A"), C("White", 1, "#FAF8FA", "#FFFFFF", "#E0DCE4", "#E8D27A"), C("Violet", 2, "#9A6AD0", "#C8A8EC", "#6A4AA0", "#E8D27A")]),

  // ---------- Bramble Wood ----------
  S("foxglove", "Foxglove", 3, { head: "tube", habit: "spike", leaf: "lance", h: 74, heads: 2, s: 5, green: "#7FA06A" }, [
    C("Purple", 0, "#B470A8", "#F4E0EE", "#5A1E4A"), C("White", 0, "#F6F2F2", "#FFFFFF", "#8A3A6A"), C("Apricot", 1, "#F4B894", "#FCE6D8", "#A04A3A"), C("Rose", 1, "#E87AA4", "#FCD8E6", "#7A1E4A"), C("Lemon", 2, "#F2E07A", "#FFF8D4", "#A87A1E")]),
  S("bluebell", "Bluebell", 3, { head: "bell", habit: "arch", leaf: "strap", h: 50, heads: 8, s: 5.6, green: "#6E9A5A" }, [
    C("Blue", 0, "#5E78D8", "#98AEF0", "#3A4EA8"), C("Violet", 0, "#7E62C8", "#B4A0EC", "#4E3A98"), C("Pink", 1, "#E8A8C8", "#F8D8E8", "#B8708E"), C("White", 2, "#F6F6F8", "#FFFFFF", "#D4D4E0")]),
  S("rose", "Wild rose", 3, { head: "rose", habit: "bush", leaf: "lance", h: 56, heads: 6, s: 7.5, green: "#5E8A44" }, [
    C("Pink", 0, "#EE8AA8", "#FBC8D6", "#C05A7A"), C("Red", 0, "#C8283A", "#E85A64", "#7A1220"), C("White", 0, "#FBF6F2", "#FFFFFF", "#E8D8D8"), C("Apricot", 1, "#F4B07A", "#FCDABA", "#C8743E"), C("Yellow", 1, "#F6D45A", "#FFF0A8", "#D8A02E"), C("Blue", 2, "#7E94E0", "#BCCAF6", "#4A5EB0")]),
  S("fern", "Fern", 3, { head: "tiny", habit: "fern", leaf: "fern", h: 56, heads: 0, s: 3, green: "#86A259", own: "fern" }, [
    C("Green", 0, "#86A259", undefined, "#4E6B34"), C("Lime", 0, "#B8C860", undefined, "#6E7E3A"), C("Painted silver", 1, "#C8C8D8", undefined, "#8A3A5A"), C("Autumn", 1, "#D8843A", undefined, "#7A4A24"), C("Ghost", 2, "#E4ECEC", undefined, "#7A8A8A")]),
  S("hazel", "Hazel tree", 3, { head: "plume", habit: "tree", leaf: "round", h: 96, heads: 10, s: 3.4, green: "#7E9A4A", own: "hazel" }, [
    C("Catkins", 0, "#E0C86A", "#F4E4A0", "#B89A3A"), C("Nuts", 0, "#B8864A", "#D8AA6A", "#7A5228"), withLeaf("#8A5268", C("Purple leaf", 1, "#E0C86A", "#F4E4A0", "#B89A3A")), C("Sunburst", 2, "#F2C94C", "#FFE89A", "#C08A2E")]),
  S("elder", "Elder bush", 3, { head: "umbel", habit: "bush", leaf: "lance", h: 58, heads: 6, s: 8.5, green: "#5E8A44" }, [
    C("Cream", 0, "#F6EEDC", "#FFFFFF", "#DCD0B0", "#C8B07A"), C("Berries", 0, "#4A2A4E", "#7A4A7E", "#2A1428", "#2A1428"), C("Pink lace", 1, "#F2C0D0", "#FFE6EE", "#C88AA0", "#9A5A70"), C("Black lace", 2, "#F4C8D8", "#FFE6EE", "#B07090", "#7A3A5A")]),
  S("woodanemone", "Wood anemone", 3, { head: "anemone", habit: "mound", leaf: "lobed", h: 36, heads: 6, s: 7, n: 6, shape: "oval", w: 15 }, [
    C("White", 0, "#FBF8F4", "#FFFFFF", "#E8D8E4", "#E8C24A"), C("Blush", 0, "#F6DCE6", "#FFF4F8", "#D8A4BC", "#E8C24A"), C("Blue", 1, "#A8BCF0", "#DCE6FA", "#6E86D0", "#E8C24A"), C("Lilac", 2, "#C8A8E8", "#ECE0F8", "#9070C0", "#E8C24A")]),
  S("bleedingheart", "Bleeding heart", 3, { head: "heart", habit: "arch", leaf: "lobed", h: 54, heads: 9, s: 5, green: "#7FA88A" }, [
    C("Pink", 0, "#EE7AA0", "#FFFFFF", "#C04A72"), C("White", 0, "#FBF6F6", "#FFFFFF", "#E8D8DC"), C("Red", 1, "#C8304A", "#FBE8EC", "#80142A"), withLeaf("#D8CC55", C("Sun heart", 2, "#EE7AA0", "#FFFFFF", "#C04A72"))]),
  S("honeysuckle", "Honeysuckle", 3, { head: "fuchsia", habit: "cane", leaf: "round", h: 66, heads: 7, s: 6.8 }, [
    C("Cream", 0, "#F6E8B8", "#F2C94C", "#E0C880"), C("Coral", 0, "#EE7A5A", "#F6D45A", "#C04A36"), C("Pink", 1, "#E87AA4", "#FBE8A0", "#B84A74"), C("Scarlet", 2, "#D02E3A", "#F6B03A", "#8A1420")]),
  S("hydrangea", "Hydrangea", 3, { head: "mophead", habit: "bush", leaf: "round", h: 58, heads: 5, s: 9, green: "#5E8A44" }, [
    C("Blue", 0, "#7E9CE0", "#B8CCF6", "#4A62B0"), C("Pink", 0, "#EE9ABC", "#FBD0E0", "#C0628A"), C("White", 0, "#F6F6F0", "#FFFFFF", "#D8DCCC"), C("Purple", 1, "#9A6AC8", "#C8A8E8", "#6A3E98"), C("Lime", 1, "#CFE08A", "#EEF6C4", "#9AB050"), C("Ruby", 2, "#B02E4E", "#D8607A", "#6A1028")]),
  S("columbine", "Columbine", 3, { head: "star", habit: "spray", leaf: "lobed", h: 56, heads: 4, s: 8, n: 5, shape: "point", green: "#8FA8A0" }, [
    C("Purple and white", 0, "#8A6AC8", "#F6F2FA", "#5A3E98", "#F2E07A"), C("Red and yellow", 0, "#D8403A", "#F6D45A", "#8A1E1A", "#F2E07A"), C("Pink", 1, "#EE8AB0", "#FBE8F0", "#B8507E", "#F2E07A"), C("Black barlow", 2, "#3A1E3E", "#6A3E6E", "#1A0A1E", "#E8C24A")]),
  S("violet", "Sweet violet", 3, { head: "pansy", habit: "mound", leaf: "heart", h: 32, heads: 6, s: 6, w: 15 }, [
    C("Violet", 0, "#6E4AB8", "#7E5AC8", "#3A1E70", "#F2C94C"), C("White", 0, "#FBF8FA", "#FBF8FA", "#7A5AB8", "#F2C94C"), C("Rose", 1, "#E07AAE", "#E890BE", "#8A2E62", "#F2C94C"), C("Apricot", 2, "#F4B07A", "#F8C89A", "#A04A2A", "#F2C94C")]),

  // ---------- Cliffside ----------
  S("thrift", "Sea thrift", 4, { head: "ball", habit: "mound", leaf: "blade", h: 38, heads: 6, s: 6, w: 15, green: "#8A9A55" }, [
    C("Pink", 0, "#EE9ABC", "#FBD0E0", "#C0628A"), C("Rose", 0, "#D8508A", "#EE88B0", "#982860"), C("White", 1, "#F8F6F4", "#FFFFFF", "#DCD8D4"), C("Ruby", 2, "#A8243E", "#D05A6E", "#600E1E")]),
  S("seaholly", "Sea holly", 4, { head: "seaholly", habit: "spray", leaf: "lobed", h: 60, heads: 4, s: 8, green: SILVERG }, [
    C("Steel blue", 0, "#7E98C8", "#B8CAE8", "#4A608A", "#8AA0D0"), C("Silver", 0, "#B8C4CC", "#E4EAEE", "#7E8A94", "#A8B4C0"), C("Violet", 1, "#8A78C8", "#C0B4E8", "#58489A", "#9A88D0"), C("Electric", 2, "#3A5AD8", "#7E9AF4", "#1E2E98", "#5A7AE8")]),
  S("gorse", "Gorse", 4, { head: "pea", habit: "bush", leaf: "needle", h: 54, heads: 16, s: 4.2, green: "#6A8A4A", form: "wide", own: "gorse" }, [
    C("Yellow", 0, "#F4C430", "#FFE27A", "#C8901A"), C("Butter", 0, "#F6DE6A", "#FFF4B8", "#D8B03A"), C("Orange", 1, "#F09A2E", "#F8C46A", "#B8601A"), C("Cream", 2, "#F6F0D2", "#FFFFFF", "#D8CC9A")]),
  S("samphire", "Samphire", 4, { head: "tiny", habit: "herb", leaf: "fleshy", h: 40, heads: 4, s: 2.6, green: "#8FB060", own: "samphire" }, [
    C("Green", 0, "#C8D88A", "#E8F0C0", "#90A858"), C("Ruby tip", 0, "#C8586A", "#E890A0", "#8A2A3A"), C("Lemon", 1, "#E8C860", "#F8E4A0", "#B8962E"), C("Purple", 2, "#8A5AA8", "#B48AD0", "#5A3A78")]),
  S("marram", "Marram grass", 4, { head: "plume", habit: "grass", leaf: "blade", h: 56, heads: 5, s: 4.4, green: "#A3B38C", form: "wide" }, [
    C("Sand", 0, "#D7CB8E", "#F0E8C0", "#A89A5A"), C("Silver", 0, "#C8CCC0", "#ECEEE6", "#9A9E90"), C("Rose", 1, "#D8A8A0", "#F0D4CE", "#A8706A"), C("Sunburst", 2, "#E8C050", "#F8E098", "#B08A20")]),
  S("stonecrop", "Stonecrop", 4, { head: "star", habit: "rosette", leaf: "fleshy", h: 46, heads: 3, s: 6.6, n: 5, shape: "point", green: "#94B86A" }, [
    C("Yellow", 0, "#F4C430", "#FFE27A", "#C8901A", "#C8801A"), C("Pink", 0, "#EE9ABC", "#FBD0E0", "#C0628A", "#A04A6A"), C("Ruby", 1, "#C8384E", "#E86A7E", "#7A1A2A", "#5A1020"), C("White", 2, "#F8F6F0", "#FFFFFF", "#DCD8CC", "#C8A04A")]),
  S("rockrose", "Rock rose", 4, { head: "anemone", habit: "bush", leaf: "lance", h: 50, heads: 6, s: 7.5, n: 5, shape: "frill", green: "#86A07A" }, [
    C("White blotch", 0, "#FBF8F2", "#FFFFFF", "#7A1E3A", "#F2C94C"), C("Pink", 0, "#EE9ABC", "#FBD0E0", "#C0628A", "#F2C94C"), C("Lemon", 1, "#F6E07A", "#FFF6C4", "#B8501E", "#F2C94C"), C("Magenta", 2, "#C8287E", "#E868A8", "#5A0A30", "#F2C94C")]),
  S("valerian", "Red valerian", 4, { head: "umbel", habit: "spray", leaf: "lance", h: 58, heads: 4, s: 7.5, green: "#7FA88A" }, [
    C("Coral red", 0, "#D8506A", "#EE8296", "#982A3E", "#7A1E30"), C("Pink", 0, "#EE9ABC", "#FBD0E0", "#C0628A", "#9A3A5A"), C("White", 1, "#F8F4F4", "#FFFFFF", "#DCD4D4", "#B88A8A"), C("Deep crimson", 2, "#8A1430", "#B83A54", "#4A0818", "#3A0610")]),
  S("redhotpoker", "Red hot poker", 4, { head: "tube", habit: "spike", leaf: "strap", h: 72, heads: 2, s: 4.4, green: BLUEGREEN }, [
    C("Fire", 0, "#E0402E", "#F6D45A", "#F2A03A"), C("Mango", 0, "#F2902E", "#FBE48A", "#F6C45A"), C("Lemon", 1, "#F2E07A", "#F8F4D0", "#D8C450"), C("Lime", 2, "#C8DC7A", "#F4F8DC", "#98B050")]),
  S("agapanthus", "Agapanthus", 4, { head: "ball", habit: "spray", leaf: "strap", h: 72, heads: 2, s: 10, green: "#6E9A5A" }, [
    C("Blue", 0, "#6E8CE0", "#A8BEF6", "#3A54B0"), C("White", 0, "#F6F6F8", "#FFFFFF", "#D8D8E4"), C("Violet", 1, "#7A5AC8", "#B098EC", "#4A3A98"), C("Midnight", 2, "#2E3A98", "#5A6AD0", "#141A60")]),
  S("seadaisy", "Sea daisy", 4, { head: "daisy", habit: "mound", leaf: "small", h: 34, heads: 8, s: 5.5, n: 22, shape: "strap", w: 16 }, [
    C("Pink and white", 0, "#F6D8E4", "#FFFFFF", "#E8A0BC", "#F2C94C"), C("Mauve", 0, "#D8B0DC", "#F2E2F4", "#A878B0", "#F2C94C"), C("White", 1, "#FBFAF6", "#FFFFFF", "#E8E4DC", "#F2C94C"), C("Coral", 2, "#F49A80", "#FCD4C4", "#C8604A", "#F2C94C")]),
  S("hornedpoppy", "Horned poppy", 4, { head: "poppy", habit: "spray", leaf: "lobed", h: 52, heads: 3, s: 9.5, green: SILVERG }, [
    C("Yellow", 0, "#F4CC3A", "#FFE680", "#D8A01E", "#9DB06A"), C("Orange", 0, "#F2902E", "#F8BE6A", "#C0601A", "#9DB06A"), C("Red", 1, "#D8402F", "#EE6A4A", "#8A1E1A", "#9DB06A"), C("Cream", 2, "#F8F2DC", "#FFFFFF", "#E0D4AC", "#9DB06A")]),

  // ---------- Marsh ----------
  S("pitcher", "Pitcher plant", 5, { head: "pitcher", habit: "tubes", leaf: "strap", h: 56, heads: 3, s: 11, green: "#8AA05A", own: "pitcher" }, [
    C("Red veined", 0, "#B8484E", "#E8C8A8", "#7FA052"), C("Green", 0, "#9AB85A", "#E0ECB0", "#6E8A3A"), C("White top", 1, "#C84A5A", "#FBF6F2", "#7FA052"), C("Black", 2, "#3A1E2A", "#8A4A5A", "#4A3A2A")]),
  S("bogcotton", "Bog cotton", 5, { head: "ball", habit: "grass", leaf: "blade", h: 54, heads: 4, s: 5, green: "#8A9A55" }, [
    C("White", 0, "#FBFAF6", "#FFFFFF", "#E4E0D8"), C("Cream", 0, "#F4EED8", "#FFFFFF", "#DCD2B0"), C("Rose", 1, "#F4D8DC", "#FFF4F4", "#D8A8B0"), C("Sunburst", 2, "#F6E4A0", "#FFF8DC", "#D8BC5A")]),
  S("cattail", "Cattail", 5, { head: "cattail", habit: "grass", leaf: "blade", h: 70, heads: 3, s: 4.4, green: "#7E8E4A" }, [
    C("Brown", 0, "#8A5A3A", "#A8784A", "#5E3E24"), C("Chocolate", 0, "#5E3E2A", "#7E5A3E", "#3A2414"), C("Honey", 1, "#C8964A", "#E0B870", "#8A6228"), C("Dwarf red", 2, "#8E3A2E", "#B85A44", "#5A1E16")]),
  S("sundew", "Sundew", 5, { head: "sundew", habit: "mound", leaf: "round", h: 32, heads: 6, s: 5, green: "#A8B85A", w: 14 }, [
    C("Ruby", 0, "#C9483F", "#C9D46A", "#8A1E1A"), C("Pink", 0, "#E8708E", "#D4E08A", "#A83A5A"), C("Green", 1, "#8AB04A", "#E0ECA0", "#5A7A2A"), C("Honeydew", 2, "#E8B830", "#F2E8A0", "#B08A1E")]),
  S("myrtle", "Bog myrtle", 5, { head: "plume", habit: "bush", leaf: "lance", h: 54, heads: 10, s: 3, green: "#7E9E5A", own: "myrtle" }, [
    C("Russet", 0, "#C9764E", "#E0A07A", "#8A4A2A"), C("Yellow", 0, "#D8AA4A", "#F0D080", "#A07A28"), C("Red", 1, "#B8443A", "#D8705E", "#7A2018"), withLeaf("#A9B8A6", C("Silver", 2, "#C8CCC8", "#ECEEEC", "#9A9E9A"))]),
  S("royalfern", "Royal fern", 5, { head: "tiny", habit: "fern", leaf: "fern", h: 72, heads: 0, s: 3, green: "#9DBB6A", form: "upright", own: "royalfern" }, [
    C("Green", 0, "#9DBB6A", undefined, "#4E6E3A"), C("Bronze", 0, "#C88A4A", undefined, "#7A4A24"), C("Purple stem", 1, "#9DBB6A", undefined, "#6A2E5A"), C("Crested lime", 2, "#E8C850", undefined, "#8A7020")]),
  S("marshorchid", "Marsh orchid", 5, { head: "orchid", habit: "spike", leaf: "strap", h: 56, heads: 1, s: 4.6, green: "#7FA06A" }, [
    C("Magenta", 0, "#C8509A", "#E890C4", "#7A1E5A", "#F6D8EA"), C("Lilac", 0, "#C4A0D8", "#E6D6F0", "#7A4A98", "#F4ECF8"), C("White", 1, "#FAF6FA", "#FFFFFF", "#C8A0C8", "#FFFFFF"), C("Deep purple", 2, "#6A2A8A", "#9A5AB8", "#3A0E50", "#E8D0F0")]),
  S("raggedrobin", "Ragged robin", 5, { head: "cosmos", habit: "spray", leaf: "blade", h: 54, heads: 6, s: 6.5, n: 5, shape: "frill" }, [
    C("Pink", 0, "#EE8AB0", "#FBC6DA", "#C0507E", "#C0507E"), C("Rose", 0, "#D8508A", "#EE88B0", "#982860", "#982860"), C("White", 1, "#FBF8F8", "#FFFFFF", "#E4D8DC", "#C8A0B0"), C("Lilac", 2, "#B89AD8", "#E0D2F0", "#8A6AB0", "#8A6AB0")]),
  S("bogbean", "Bogbean", 5, { head: "star", habit: "spike", leaf: "round", h: 46, heads: 1, s: 5.4, n: 5, shape: "frill", green: "#6E9A5A" }, [
    C("Pink and white", 0, "#FBF2F4", "#FFFFFF", "#E8A0B4", "#7A3A4A"), C("Pink", 0, "#F4BCCC", "#FCE4EC", "#D07A92", "#7A3A4A"), C("White", 1, "#FCFCFA", "#FFFFFF", "#E8E4E0", "#7A3A4A"), C("Lilac", 2, "#D4BCEC", "#F2EAF8", "#A88AC8", "#5A3A7A")]),
  S("marshmallow", "Marsh mallow", 5, { head: "hibiscus", habit: "spike", leaf: "heart", h: 70, heads: 1, s: 7.5, green: SILVERG }, [
    C("Blush", 0, "#F6D2DC", "#FFF0F4", "#D888A0", "#F6F0E0"), C("Pink", 0, "#EE9ABC", "#FBD0E0", "#B04A78", "#F6F0E0"), C("White", 1, "#FBF8F6", "#FFFFFF", "#D8A8B8", "#F6F0E0"), C("Black", 2, "#3A1A2E", "#6A3A54", "#14060E", "#F2E0C0")]),
  S("globeflower", "Globeflower", 5, { head: "peony", habit: "spray", leaf: "lobed", h: 52, heads: 3, s: 8, green: "#6E9A4A" }, [
    C("Butter", 0, "#F6D84A", "#FFF0A0", "#E3B341"), C("Orange", 0, "#F2A42E", "#F8CC6A", "#C8761A"), C("Lemon", 1, "#F6EC9A", "#FFFAD8", "#E8D060"), C("Cream", 2, "#F8F2DC", "#FFFFFF", "#E0D4AC")]),
  S("asphodel", "Bog asphodel", 5, { head: "star", habit: "spike", leaf: "strap", h: 50, heads: 3, s: 5.6, n: 6, shape: "point", green: "#8A9A55", own: "asphodel" }, [
    C("Yellow", 0, "#F4C430", "#FFE27A", "#C8901A", "#E8603A"), C("Amber", 0, "#F0A42E", "#F8C86A", "#B8701A", "#C8401E"), C("Lemon", 1, "#F6E68A", "#FFF8D0", "#D8C04A", "#E8603A"), C("Copper", 2, "#C8703A", "#E09A6A", "#8A4220", "#7A2A10")]),

  // ---------- Winter Hollow ----------
  S("snowdrop", "Snowdrop", 6, { head: "snowdrop", habit: "arch", leaf: "strap", h: 44, heads: 6, s: 5.5, green: BLUEGREEN }, [
    C("White", 0, "#FBFBF8", "#FFFFFF", "#E4E8E4"), C("Double", 0, "#F8F8F4", "#FFFFFF", "#DCE0D8"), C("Yellow mark", 1, "#FBFAF2", "#FFFFFF", "#F2D45A"), C("Pink blush", 2, "#F8E4EA", "#FFF6F8", "#E8A0B4")]),
  S("hellebore", "Hellebore", 6, { head: "hellebore", habit: "mound", leaf: "lobed", h: 40, heads: 5, s: 8.5, green: "#4E7A44", w: 15 }, [
    C("Plum", 0, "#9A4A78", "#C07A9E", "#5A1E44", "#C8D07A"), C("Cream", 0, "#F2EEDC", "#FFFFFF", "#C8C8A0", "#C8D07A"), C("Speckled pink", 1, "#F0C4D4", "#FBE4EC", "#A84A6E", "#C8D07A"), C("Green", 1, "#C8DC9A", "#E8F2CC", "#8AA85A", "#E8E8A0"), C("Slate black", 2, "#2E2232", "#584A5E", "#140E16", "#C8D07A")]),
  S("holly", "Holly", 6, { head: "berry", habit: "bush", leaf: "holly", h: 54, heads: 14, s: 4.4, green: "#3E6A40" }, [
    C("Red", 0, "#D02E2E", "#F06A5A", "#8A1414"), C("Scarlet", 0, "#E0442E", "#F47A5A", "#9A1E14"), C("Amber berry", 1, "#E8B830", "#F8DC7A", "#A87A14"), C("White", 2, "#F4F2EE", "#FFFFFF", "#C8C4BC")]),
  S("jasmine", "Winter jasmine", 6, { head: "star", habit: "arch", leaf: "small", h: 52, heads: 9, s: 5.5, n: 6, shape: "oval", green: "#5E8A44" }, [
    C("Yellow", 0, "#F4CC3A", "#FFE680", "#D8A01E", "#D8901A"), C("Lemon", 0, "#F6E27A", "#FFF4B8", "#E3B341", "#D8901A"), C("White", 1, "#FBF8F2", "#FFFFFF", "#E8E0D0", "#E8C24A"), C("Pink", 2, "#F4C0D4", "#FFE8F0", "#D888A8", "#E8C24A")]),
  S("birch", "Silver birch", 6, { head: "plume", habit: "tree", leaf: "lance", h: 96, heads: 9, s: 3.2, green: "#9DB45A", bark: "#EDE6D6", form: "upright", own: "birch" }, [
    C("Catkins", 0, "#D8C27A", "#F0E2B0", "#A8904A"), withLeaf("#D9BE4C", C("Yellow", 0, "#E8C050", "#F8E098", "#B08A20")), withLeaf("#DB9440", C("Autumn", 1, "#E8903A", "#F8C070", "#B0601A")), withLeaf("#DDE7DA", C("Snow", 2, "#F4F4F0", "#FFFFFF", "#C8C8C0"))]),
  S("juniper", "Juniper", 6, { head: "berry", habit: "bush", leaf: "needle", h: 62, heads: 12, s: 3.8, green: "#4E7A5E", form: "upright" }, [
    C("Blue berry", 0, "#6E8AB8", "#A8BCD8", "#3A4E7A"), C("Frosted", 0, "#9AB0C8", "#D0DCE8", "#5E7090"), withLeaf("#B9BE58", C("Sun tip", 1, "#6E8AB8", "#A8BCD8", "#3A4E7A")), C("Ruby", 2, "#A8304E", "#D05A74", "#600E24")]),
  S("camellia", "Camellia", 6, { head: "camellia", habit: "bush", leaf: "lance", h: 58, heads: 6, s: 8, green: "#2E5A34" }, [
    C("Red", 0, "#C8283A", "#E85A64", "#7A1220", "#F2C94C"), C("Pink", 0, "#EE8AA8", "#FBC8D6", "#C05A7A", "#F2C94C"), C("White", 0, "#FBF8F4", "#FFFFFF", "#E8E0DC", "#F2C94C"), C("Candy stripe", 1, "#FBEFF2", "#FFFFFF", "#D8305A", "#F2C94C"), C("Yellow", 2, "#F6E07A", "#FFF6C4", "#D8B83A", "#E8A01E")]),
  S("cyclamen", "Cyclamen", 6, { head: "cyclamen", habit: "mound", leaf: "heart", h: 38, heads: 6, s: 6.5, green: "#4E7A54", w: 14 }, [
    C("Magenta", 0, "#D0408A", "#E878B0", "#7A1A4E"), C("Pink", 0, "#F0A0C4", "#FBD4E4", "#B0507E"), C("White", 0, "#FBF8FA", "#FFFFFF", "#C83A6A"), C("Scarlet", 1, "#D82E3E", "#F06A6A", "#7A101A"), C("Purple", 2, "#7A3A9A", "#A86AC8", "#3E1450")]),
  S("crocus", "Crocus", 6, { head: "tulip", habit: "spray", leaf: "blade", h: 34, heads: 4, s: 6, green: "#6E9A5A" }, [
    C("Purple", 0, "#8A5AC8", "#B894E8", "#5A3A9A"), C("Yellow", 0, "#F4C430", "#FFE27A", "#C8901A"), C("White", 0, "#FBF8F6", "#FFFFFF", "#D8D0E0"), C("Striped", 1, "#E8E0F6", "#FFFFFF", "#7A5AB8"), C("Saffron", 2, "#B07AD8", "#D8B8F0", "#C83A1E")]),
  S("aconite", "Winter aconite", 6, { head: "globe", habit: "mound", leaf: "lobed", h: 30, heads: 6, s: 6, n: 6, shape: "round", w: 14, own: "aconite" }, [
    C("Yellow", 0, "#F4C430", "#FFE27A", "#D89A18", "#C8801A"), C("Lemon", 0, "#F6E07A", "#FFF4B8", "#E3B341", "#C8801A"), C("Orange", 1, "#F09A2E", "#F8C46A", "#B8601A", "#A0501A"), C("Cream", 2, "#F8F2DC", "#FFFFFF", "#E0D4AC", "#C8A04A")]),
  S("amaryllis", "Amaryllis", 6, { head: "lily", habit: "single", leaf: "strap", h: 70, heads: 2, s: 15, green: "#6E9A5A" }, [
    C("Red", 0, "#D02E3A", "#E85A5E", "#8A1420", "#F2E0A0"), C("Pink", 0, "#EE8AA8", "#FBC8D6", "#C05A7A", "#F2E0A0"), C("Candy cane", 1, "#FBF2F2", "#FFFFFF", "#D02E3A", "#F2E0A0"), C("Apple blossom", 1, "#F8DCE2", "#FFFFFF", "#E07A94", "#F2E0A0"), C("Green", 2, "#D4E49A", "#F2F8D8", "#8AA858", "#F2E0A0")]),
  S("heather", "Winter heath", 6, { head: "tiny", habit: "spike", leaf: "needle", h: 42, heads: 5, s: 3, green: "#4E7A44" }, [
    C("Pink", 0, "#E88AB0", "#F8C4DA", "#B85A80"), C("White", 0, "#F6F4F4", "#FFFFFF", "#D4D0D0"), C("Ruby", 1, "#B8305A", "#D86A8A", "#7A1434"), withLeaf("#A9C44E", C("Lime leaf", 2, "#E88AB0", "#F8C4DA", "#B85A80"))]),

  // ---------- Mountain Greenhouse ----------
  S("orchid", "Orchid", 7, { head: "orchid", habit: "arch", leaf: "round", h: 56, heads: 6, s: 8, green: "#4E7A44" }, [
    C("Pink", 0, "#EE9ABC", "#FBD0E0", "#B0306A", "#F2C94C"), C("White", 0, "#FCFAF8", "#FFFFFF", "#D84A7A", "#F2C94C"), C("Purple", 1, "#9A4AB0", "#C88AD8", "#5A1468", "#F2C94C"), C("Yellow", 1, "#F6D86A", "#FFF0B0", "#C8402E", "#C8402E"), C("Blue", 2, "#6E7EE0", "#A8B4F6", "#3A3EA8", "#F2C94C")]),
  S("edelweiss", "Edelweiss", 7, { head: "edelweiss", habit: "mound", leaf: "lance", h: 34, heads: 5, s: 7, green: "#A8B8A0", w: 14 }, [
    C("Felt white", 0, "#F2F2EA", "#FFFFFF", "#D8DCCC", "#E8DDB0"), C("Silver", 0, "#E0E4DC", "#F8F8F4", "#C0C8B8", "#D8D0A0"), C("Cream", 1, "#F4EED8", "#FFFFFF", "#DCD2B0", "#E8C870"), C("Starlight", 2, "#F6E4A0", "#FFF8DC", "#D8BC5A", "#E8A01E")]),
  S("aster", "Alpine aster", 7, { head: "daisy", habit: "mound", leaf: "lance", h: 38, heads: 6, s: 7, n: 24, shape: "strap", w: 15, layers: 2 }, [
    C("Violet", 0, "#8C76D0", "#B8A8EC", "#5E4AA0", "#F2C94C"), C("Pink", 0, "#E896C0", "#F8C8DE", "#B05A88", "#F2C94C"), C("White", 1, "#FBFAF8", "#FFFFFF", "#E0DCE4", "#F2C94C"), C("Deep blue", 2, "#4A5AC8", "#7E8AE8", "#2A3490", "#F2C94C")]),
  S("gentian", "Gentian", 7, { head: "gentian", habit: "mound", leaf: "lance", h: 36, heads: 4, s: 7.5, w: 14, green: "#5E8A44" }, [
    C("Royal blue", 0, "#3E5AD0", "#6E8AF0", "#1E2E90"), C("Sky", 0, "#6E9AE8", "#A8C4F8", "#3A5AB0"), C("White", 1, "#F6F8FA", "#FFFFFF", "#7A9AC8"), C("Sunburst", 2, "#F4C430", "#FFE27A", "#A07010")]),
  S("aloe", "Aloe", 7, { head: "tube", habit: "rosette", leaf: "fleshy", h: 62, heads: 2, s: 5, green: "#86B07A" }, [
    C("Coral", 0, "#E9925A", "#F6D45A", "#B05A2A"), C("Red", 0, "#D8402F", "#F4A03A", "#8A1E1A"), C("Yellow", 1, "#F4CC3A", "#FFF0A8", "#C8901A"), C("Pink", 2, "#EE8AA8", "#FBE0E8", "#B04A6A")]),
  S("pine", "Dwarf pine", 7, { head: "cone", habit: "pine", leaf: "needle", h: 58, heads: 5, s: 4, green: "#4E7A4A", own: "mugo" }, [
    C("Brown cones", 0, "#9C6A3A", "#C08A5A", "#6A4220"), withLeaf("#5E8C96", C("Blue", 0, "#9C6A3A", "#C08A5A", "#6A4220")), C("Lemon", 1, "#C8962E", "#E8BE5A", "#8A6214"), C("Snow tipped", 2, "#9C6A3A", "#C08A5A", "#6A4220")]),
  S("passion", "Passionflower", 7, { head: "passion", habit: "cane", leaf: "lobed", h: 66, heads: 3, s: 10, green: "#5E8A44" }, [
    C("Blue crown", 0, "#F4F2FA", "#FFFFFF", "#E0DCEC", "#E9C25A"), C("Purple", 0, "#B48ADC", "#D8C0F0", "#8A5AB8", "#E9C25A"), C("Red", 1, "#D02E3A", "#E85A5E", "#8A1420", "#E9C25A"), C("Midnight", 2, "#4A2A8A", "#7A5AB8", "#2A1458", "#E9C25A")]),
  S("birdofparadise", "Bird of paradise", 7, { head: "bird", habit: "spray", leaf: "lance", h: 66, heads: 2, s: 11, green: "#5E8A5A" }, [
    C("Orange", 0, "#F28A2E", "#4A6AC8"), C("Yellow", 0, "#F4C430", "#4A6AC8"), C("Fire", 1, "#E0402E", "#7A5AC8"), C("White", 2, "#F6F4EE", "#3A4A9A")]),
  S("protea", "Protea", 7, { head: "protea", habit: "single", leaf: "lance", h: 62, heads: 1, s: 20, green: "#7E9A7A" }, [
    C("Pink ice", 0, "#EE9ABC", "#FBD0E0", "#B0507E", "#F6EEDC"), C("Coral", 0, "#F28A6A", "#FBC4A8", "#C04A36", "#F6EEDC"), C("Ruby", 1, "#A8243E", "#D05A6E", "#600E1E", "#F2E4D0"), C("White", 2, "#F4F2EA", "#FFFFFF", "#C8C4B0", "#2A2418")]),
  S("fuchsia", "Fuchsia", 7, { head: "fuchsia", habit: "arch", leaf: "lance", h: 54, heads: 8, s: 6, green: "#4E7A44" }, [
    C("Red and purple", 0, "#D02E4E", "#7A3E9A"), C("Pink and white", 0, "#EE8AB0", "#FBF6F8"), C("Coral", 1, "#F28A6A", "#E05A4A"), C("White and violet", 1, "#FBF6F8", "#8A5AC8"), C("Black and red", 2, "#3A1A2E", "#D02E3A")]),
  S("hibiscus", "Hibiscus", 7, { head: "hibiscus", habit: "bush", leaf: "heart", h: 58, heads: 5, s: 9, green: "#3E6A3A" }, [
    C("Red", 0, "#D8283A", "#EE5A5E", "#7A0A1A", "#F6E07A"), C("Pink", 0, "#F0A0BE", "#FBD4E2", "#B0305E", "#F6E07A"), C("Sunset", 1, "#F6A04A", "#FBD07A", "#C8283A", "#F6E07A"), C("Yellow", 1, "#F6D84A", "#FFF0A0", "#C8401E", "#F6E07A"), C("Blue moon", 2, "#8A8AE0", "#C4C4F6", "#4A2A8A", "#F6E07A")]),
  S("bluepoppy", "Himalayan poppy", 7, { head: "poppy", habit: "spray", leaf: "lance", h: 58, heads: 3, s: 10.5, green: "#8A9A6A" }, [
    C("Sky blue", 0, "#7EA8EC", "#B8D0F8", "#4A6AC0", "#E8C24A"), C("Lilac", 0, "#B8A0E0", "#E0D6F6", "#7A5AB8", "#E8C24A"), C("White", 1, "#FAF8FA", "#FFFFFF", "#D8D4E4", "#E8C24A"), C("Deep blue", 2, "#3E52C0", "#6E84E8", "#1E2E80", "#E8C24A")]),

  // ---------- Plants of the month (region 8, not a place on the map): one for each month of the year ----------
  M(1, "hyacinth", "Hyacinth", { head: "star", habit: "spike", leaf: "strap", h: 48, heads: 2, s: 5.6, n: 6, shape: "point", green: "#6E9A5A" }, [
    C("Blue", 0, "#5E7CD8", "#A4B8F4", "#34489E", "#DCE4FA"), C("Pink", 0, "#EE8FB2", "#FBD0DE", "#B8507A", "#FBE4EC"), C("White", 1, "#FAF7F0", "#FFFFFF", "#DAD4C6", "#F2E7B8"), C("Apricot", 2, "#F5B184", "#FCDCC2", "#C8703E", "#FBEBD8")]),
  M(2, "ranunculus", "Ranunculus", { head: "camellia", habit: "spray", leaf: "lobed", h: 52, heads: 4, s: 10, green: "#86A85A" }, [
    C("Coral", 0, "#F0836A", "#F9B8A4", "#B8452F", "#7E9A4A"), C("Lemon", 0, "#F5DC6A", "#FFF2B0", "#CFA22E", "#7E9A4A"), C("Burgundy", 1, "#8A2442", "#B8506C", "#4E0E22", "#5E7A3A"), C("Picotee", 2, "#FCF4F2", "#E06A92", "#E8D2D6", "#7E9A4A")]),
  M(3, "freesia", "Freesia", { head: "lily", habit: "arch", leaf: "blade", h: 52, heads: 6, s: 7.5, green: "#86A85A" }, [
    C("Yellow", 0, "#F5CB3E", "#FFE88E", "#D0921E", "#F5A623"), C("Mauve", 0, "#A57FD0", "#D8C2F0", "#6C489C", "#F2DC7A"), C("Red", 1, "#D2433C", "#F08A72", "#861E1E", "#F6D45A"), C("Lagoon", 2, "#5E9CD6", "#C4E2F6", "#2E5E9E", "#F6E27A")]),
  M(4, "grapehyacinth", "Grape hyacinth", { head: "tiny", habit: "spike", leaf: "blade", h: 38, heads: 6, s: 4.2, green: "#7C9E52" }, [
    C("Cobalt", 0, "#4457C4", "#8496EC", "#26337E"), C("Sky", 0, "#8CB4EC", "#CCE0FA", "#4E78BC"), C("White", 1, "#F8F7F2", "#FFFFFF", "#CFD2CC"), C("Pink sunrise", 2, "#F2A9C0", "#FCDCE6", "#C0688A")]),
  M(5, "lilyofthevalley", "Lily of the valley", { head: "bell", habit: "arch", leaf: "lance", h: 46, heads: 12, s: 4.4, green: "#5E8F4A" }, [
    C("White", 0, "#FBFAF4", "#FFFFFF", "#D6DCCB"), C("Cream", 0, "#F6EDCB", "#FFFBEA", "#D8C78E"), C("Rosy", 1, "#F1B4C6", "#FBDFE7", "#C47792"), C("Striped leaf", 2, "#E9F2DF", "#FFFFFF", "#B4CA9C")]),
  M(6, "delphinium", "Delphinium", { head: "blossom", habit: "spike", leaf: "lobed", h: 84, heads: 3, s: 6, n: 5, shape: "round", green: "#7FA06A" }, [
    C("Deep blue", 0, "#3F57C8", "#7E96F0", "#22307E", "#FBF8F0"), C("Sky", 0, "#86B2EE", "#C8DEFA", "#4A76C0", "#FBF8F0"), C("White", 1, "#FAF9F6", "#FFFFFF", "#D8D8E0", "#3A2E36"), C("Black knight", 2, "#3B2A70", "#6C58B0", "#1C1240", "#F2E6CF")]),
  M(7, "dahlia", "Dahlia", { head: "zinnia", habit: "spray", leaf: "lance", h: 66, heads: 3, s: 13, green: "#5E8A44" }, [
    C("Crimson", 0, "#C42E42", "#EA6E74", "#741422", "#E9A93A"), C("Tangerine", 0, "#F08A3C", "#FBC088", "#B4521A", "#F2C94C"), C("Cafe au lait", 1, "#EBC9AE", "#FAE9DA", "#BE8E70", "#E3B341"), C("Plum tip", 2, "#6E2A5E", "#F6E6F0", "#3E1034", "#E3B341")]),
  M(8, "gladiolus", "Gladiolus", { head: "hibiscus", habit: "spike", leaf: "strap", h: 84, heads: 1, s: 9.5, green: "#7C9E52" }, [
    C("Salmon", 0, "#F2907A", "#FBC9BA", "#BE4A3C", "#F8E8B0"), C("Yellow", 0, "#F5D452", "#FFF0A4", "#CE9A22", "#F2A63A"), C("Violet", 1, "#7E55BE", "#B896E6", "#452878", "#F6EFD8"), C("Green star", 2, "#BFD76C", "#E8F2B8", "#7E9A32", "#F6EFD8")]),
  M(9, "chrysanthemum", "Chrysanthemum", { head: "pompom", habit: "mound", leaf: "lobed", h: 46, heads: 7, s: 9, w: 17, green: "#6A8A4A" }, [
    C("Bronze", 0, "#CF7A34", "#F0B270", "#86441A", "#9A5A22"), C("Yellow", 0, "#F2C436", "#FFE58A", "#C08A1C", "#D89A22"), C("Lilac", 1, "#C29ADA", "#E8D4F2", "#8460A2", "#D8B8E8"), C("Green button", 2, "#B4CF62", "#DDEB9E", "#748E2C", "#94AE42")]),
  M(10, "chineselantern", "Chinese lantern", { head: "lantern", habit: "arch", leaf: "heart", h: 60, heads: 7, s: 8, green: "#8FA24E" }, [
    C("Orange", 0, "#EE7A2E", "#FAB070", "#AE441A"), C("Amber", 0, "#F2AC3A", "#FCDC8C", "#B87218"), C("Scarlet", 1, "#D0382C", "#F07C60", "#7C1814"), C("Paper white", 2, "#F8F1DF", "#FFFFFF", "#D2C29C")]),
  M(11, "carnation", "Carnation", { head: "peony", habit: "spray", leaf: "strap", h: 58, heads: 5, s: 7.5, green: BLUEGREEN }, [
    C("Pink", 0, "#F08CB0", "#FBD0E0", "#B84E7A"), C("Red", 0, "#C92A3C", "#EC6A68", "#761220"), C("White", 1, "#FBF9F6", "#FFFFFF", "#DAD6D2"), C("Candy stripe", 2, "#FBEFF0", "#D83A5A", "#E6C6CC")]),
  M(12, "poinsettia", "Poinsettia", { head: "star", habit: "bush", leaf: "lance", h: 54, heads: 5, s: 13, n: 8, shape: "point", green: "#3F7040" }, [
    C("Red", 0, "#CE2C34", "#EE665C", "#7E1018", "#E9C23A"), C("Cream", 0, "#F7EFCF", "#FFFCEC", "#D2C48C", "#E3B341"), C("Pink", 1, "#F098AC", "#FBD2DA", "#B8566E", "#E9C23A"), C("Marble", 2, "#F4A6AE", "#FFF6EC", "#D4606E", "#E9C23A")]),
];

export const floraOf = (key: string) => FLORA.find((f) => f.key === key);

/** Chances of each colour tier when a plant is planted. */
export const TIER_ODDS = { rare: 1 / 16, uncommon: 0.2 };
export const TIER_NAMES = ["", "Uncommon colour", "Rare colour"] as const;

/** The colour a plant blooms in, fixed by its id (no id: the species' first colour). */
export function colourFor(f: FloraSpecies, id?: string | null): Colourway {
  if (!id) return f.colours[0];
  const roll = hashStr(`colour:${id}`) / 4294967296;
  let tier = roll < TIER_ODDS.rare ? 2 : roll < TIER_ODDS.rare + TIER_ODDS.uncommon ? 1 : 0;
  let pool = f.colours.filter((c) => c.tier === tier);
  while (!pool.length && tier > 0) pool = f.colours.filter((c) => c.tier === --tier);
  return pool[hashStr(`pick:${id}`) % pool.length];
}
