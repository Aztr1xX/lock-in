// When to say that the garden is only on this PC. The daily copies are on the same disk, so a lost or broken PC
// takes them along. It's counted in hours studied, not days, so it comes when there is something to lose.
import type { RoundRecord } from "../game/types";

const FIRST_H = 20, LATER_H = 50, AGAIN_H = 100; // never backed up; after "Later"; since the last backup

/** "never" or "old" when it's time to say so, or null. Times are 0 when it hasn't happened. */
export function backupDue(rounds: readonly Pick<RoundRecord, "end" | "focused" | "test">[], backedUpAt: number, laterAt: number): "never" | "old" | null {
  const since = Math.max(backedUpAt, laterAt);
  let min = 0;
  for (const r of rounds) if (!r.test && r.end > since) min += r.focused;
  const need = laterAt > backedUpAt ? LATER_H : backedUpAt ? AGAIN_H : FIRST_H;
  return min >= need * 60 ? (backedUpAt ? "old" : "never") : null;
}
