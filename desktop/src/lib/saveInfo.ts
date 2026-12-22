// A save in a few words, so you can tell which garden is which before you pick one.
import { view, dayKey, daysBetween } from "../game/engine";
import { hm } from "../game/view";
import type { SaveData } from "../game/save";

export function saveInfo(d: SaveData, now = Date.now()): { name: string; what: string } {
  const g = view(d.game, d.exams, now);
  const n = g.garden.length;
  return {
    name: d.profile.name ? `${d.profile.name}'s garden` : "Your garden",
    what: `Level ${g.level}, ${n} ${n === 1 ? "plant" : "plants"}, ${hm(g.totalMin)} studied`,
  };
}

/** "Today at 14:05", "Yesterday at 09:30", "12 December at 18:20". */
export function when(ms: number, now = Date.now()): string {
  if (!ms) return "Date not known";
  const d = new Date(ms), ago = daysBetween(dayKey(ms), dayKey(now));
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const day = ago === 0 ? "Today" : ago === 1 ? "Yesterday" : d.toLocaleDateString("en-GB", { day: "numeric", month: "long", ...(d.getFullYear() === new Date(now).getFullYear() ? {} : { year: "numeric" }) });
  return `${day} at ${time}`;
}

export const said = (e: unknown) => (e instanceof Error ? e.message : String(e));
