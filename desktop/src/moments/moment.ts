// Which full screen a round gets. One at most, the biggest thing that happened; everything else is
// a card on the break (News.svelte). The strike plays on every round against a pest and isn't one
// of these.
import type { RoundOutcome } from "../game/types";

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
