// What a round brought besides its result, as short cards for the break. Whatever had the full
// screen is left out. Pure, so the tests and the screens agree on it.
import { REGIONS, landName } from "../game/content";
import { T } from "../game/tuning";
import { itemName, itemPower, speciesOf, fmtPower, type Game } from "../game/engine";
import { lookItem } from "../game/extras";
import { hm } from "../game/view";
import type { GardenPlant, Item, RoundOutcome, Tab } from "../game/types";
import { fullScreen, moments, type Moment } from "./moment";

/** Where a card's button goes: one of the round's own screens, or a tab. */
export type NewsAction = Moment | "abilities";
export interface NewsCard {
  key: string;
  title: string;
  text: string;
  pic: { kind: "level"; level: number } | { kind: "plant"; plant: GardenPlant } | { kind: "gear"; item: Item } | { kind: "pest"; key: string } | { kind: "packet" } | { kind: "nectar" } | { kind: "rain" } | { kind: "map" } | { kind: "tab"; tab: Tab };
  action?: { label: string; to: NewsAction };
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const TABS: Record<Tab, [string, string]> = {
  stats: ["Stats has opened", "Your time by day and by subject. It's in the bar at the top."],
  shop: ["The Nectar shop has opened", "Find it in your garden: seeds, shirts and ornaments."],
  hero: ["Gardener has opened", "Your gardener's gear and abilities live there."],
  map: ["The map has opened", "It shows the path you're on and where the boss waits."],
};

export function news(o: RoundOutcome, g: Game): NewsCard[] {
  const out: NewsCard[] = [];
  const shown = fullScreen(o);
  const also = new Set(moments(o).filter((m) => m !== shown));

  if (o.arrived && !o.win) out.push({
    key: "arrived", pic: { kind: "pest", key: "arrived" }, title: `${cap(o.arrived.the)} moved in`,
    text: "Your plant grows at half speed while it's here. The other half waits, and comes back when you win.",
  });
  if (o.win) {
    const back = o.win.growth >= 1 ? ` and ${hm(o.win.growth)} of growth back` : "";
    if (shown !== "firstWin") out.push({ key: "win", pic: { kind: "nectar" }, title: `You beat ${o.win.boss.the}`, text: `+${o.win.nectar} Nectar${back}.` });
    else if (back) out.push({ key: "win", pic: { kind: "nectar" }, title: "Your plant is at full speed again", text: `+${o.win.nectar} Nectar${back}.` });
    if (o.loot === "packet") out.push({ key: "packet", pic: { kind: "packet" }, title: "Seed packet", text: "Your next plant has a rare look." });
  }
  if (also.has("choice")) out.push({ key: "choice", pic: { kind: "level", level: g.level }, title: "A new ability is ready", text: `Pick one of two for ${g.choice?.nectar ?? T.abilityNectar[o.choice!]} Nectar.`, action: { label: "Choose", to: "choice" } });
  if (also.has("region")) out.push({ key: "region", pic: { kind: "map" }, title: `The way to ${landName(o.regionOpened!)} is open`, text: o.regionOpened! < REGIONS.length ? "New plants turn up in your seeds from now on." : "Its pests drop the gear you know, a little stronger.", action: { label: "See the map", to: "region" } });
  if (also.has("bloom")) {
    const b = o.blooms![o.blooms!.length - 1], more = o.blooms!.length - 1;
    out.push({ key: "bloom", pic: { kind: "plant", plant: b }, title: `Your ${speciesOf(b.species).name.toLowerCase()} bloomed`, text: more ? `And ${more} more. They're in your garden.` : "It's in your garden for good.", action: { label: "Choose what's next", to: "bloom" } });
  }
  if (o.drop && !["gear", "firstWin", "region"].includes(shown ?? "")) {
    const tool = o.drop.slot === "tool";
    out.push({ key: "drop", pic: { kind: "gear", item: o.drop }, title: itemName(o.drop), text: o.equippedDrop ? `Power ${fmtPower(itemPower(o.drop))}. You're already using it.` : tool ? `Power ${fmtPower(itemPower(o.drop))}. It's in your gear.` : "It's in your gear.", ...(o.equippedDrop ? {} : { action: { label: "Look at it", to: "gear" as const } }) });
  }
  if (o.wandered) out.push({ key: "wandered", pic: { kind: "pest", key: "wandered" }, title: `${cap(o.wandered.the)} left while you were away`, text: "What it held back went to your plant." });
  if (o.levels.length) {
    const lv = o.levels[o.levels.length - 1].level, gift = o.levels.map((l) => l.gift).filter(Boolean).pop();
    const pair = g.choice?.pair ?? T.abilityLevel.findIndex((l, i) => l > lv && !g.kept.includes(i));
    const look = gift && gift !== "nectar" ? lookItem(gift) : null;
    const text = gift === "nectar" ? `A gift: ${T.giftNectar} Nectar.`
      : look ? `A gift: ${look.name.toLowerCase()}. ${look.kind === "shirt" ? "Wear it from the shop in your garden." : "It's standing in your garden."}`
      : g.choice && !g.choice.ready ? `Your next ability needs ${g.choice.nectar} Nectar. You have ${Math.floor(g.nectar + 1e-9)}.`
      : g.choice?.ready ? "You have an ability to pick, under Gardener."
      : !g.opened.has("hero") && lv >= T.abilityLevel[0] ? "Your first ability is waiting. You can pick it once you've beaten your first pest."
      : pair >= 0 && T.abilityLevel[pair] > lv ? `Next ability at level ${T.abilityLevel[pair]}.` : "";
    out.push({ key: "level", pic: { kind: "level", level: lv }, title: `Level ${lv}`, text });
  }
  if (o.rain) out.push({ key: "rain", pic: { kind: "rain" }, title: "It rained while you rested", text: `Your plant grew ${hm(o.rain)}.` });
  for (const t of o.opened ?? []) if (!(t === "hero" && shown === "firstWin")) out.push({ key: `tab-${t}`, pic: { kind: "tab", tab: t }, title: TABS[t][0], text: TABS[t][1] });
  return out;
}
