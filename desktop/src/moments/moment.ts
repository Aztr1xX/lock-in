// What plays between a round and its break. One celebration: the strike when there was a pest to hit, the
// full screen when something big happened (one at most, the biggest; everything else is a card on the
// break, see News.svelte), and the plain ending when there was neither.
import type { RoundOutcome } from "../game/types";
import type { Grade, Rarity } from "../game/tuning";

/** What the strike shows, worked out by AfterRound. */
export interface StrikeInfo {
  title: string; grade: Grade;
  tool: string; raider: string; beaten: boolean;
  before: number; after: number; max: number; name: string; the: string;
  /** The hit in words: "Clean hit". */ hit: string; /** What changed it: "twice as hard". */ extra: string; /** "About 3 more rounds to go" */ left: string;
  /** What it dropped. Empty when a pouch is opened next: that's where you find out. */
  loot: string;
  heroSvg: string; raiderSvg: string; shrubert: boolean;
}
/** What was in the pouch, and how it compares with what you have. */
export interface LootInfo {
  rarity: Rarity; /** Without its rarity, which has a tag of its own. */ name: string; from: string; slotName: string;
  heroSvg: string; svg: string; compareText: string;
  rows: { label: string; old: string; now: string; color: string }[];
  /** Two tools side by side: how strong each is, 0 to 100, the new one first. */ bars: { name: string; pct: number }[];
  /** It's on already. */ on: boolean; /** It's a tool, so it's in your hand rather than worn. */ held: boolean;
  dupe: boolean; dupeText: string; note: string;
}

export type Moment = "storm" | "region" | "firstWin" | "choice" | "gear" | "bloom";

/** Every moment a round has, biggest first. */
export function moments(o: RoundOutcome): Moment[] {
  const has: [Moment, boolean][] = [
    ["storm", o.exams.some((h) => h.beaten)],
    ["region", o.regionOpened !== null],
    ["firstWin", o.win?.boss.kind === "tutorial"],
    ["choice", o.choice !== undefined],
    ["gear", o.drop?.rarity === "rare" || o.drop?.rarity === "heirloom"],
    ["bloom", !!o.blooms?.length],
  ];
  return has.filter(([, yes]) => yes).map(([k]) => k);
}
/** The one that gets the screen. */
export const fullScreen = (o: RoundOutcome): Moment | null => moments(o)[0] ?? null;

export type Step = "strike" | "ending" | Moment;
/** Everything that plays after this round, in order. Nothing for a round too short to earn anything. */
export function steps(o: RoundOutcome): Step[] {
  const all = [o.damage ? "strike" as const : null, fullScreen(o)].filter((x) => x !== null);
  return all.length ? all : o.counted ? ["ending"] : [];
}
/** Whether a pouch is opened after the strike, so the strike mustn't say what's in it. */
export const pouchNext = (o: RoundOutcome): boolean => ["gear", "firstWin"].includes(fullScreen(o) ?? "");
