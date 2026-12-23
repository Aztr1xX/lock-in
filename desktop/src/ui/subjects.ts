// What a list of subjects shows, and the rules for a new name. Used wherever you pick or add one.
import { hm, subjectColor } from "../game/view";
import { addDays, type Game } from "../game/engine";
import { MAX_SUBJECTS } from "../game/save";

export interface SubjectRow { name: string; color: string; /** "3 h this week", or nothing. */ aside: string }

/** From this many subjects on, the ones you studied last come first. A short list keeps its own order. */
const LONG = 9;
export function subjectRows(g: Pick<Game, "today" | "days" | "lastStudied">, subjects: string[]): SubjectRow[] {
  const at = (n: string) => g.lastStudied[n] ?? 0;
  const list = subjects.length < LONG ? subjects : [...subjects].sort((a, b) => at(b) - at(a));
  return list.map((name) => {
    let m = 0;
    for (let i = 0; i < 7; i++) m += g.days.get(addDays(g.today, -i))?.subjects[name] ?? 0;
    return { name, color: subjectColor(name, subjects), aside: m ? `${hm(m)} this week` : "" };
  });
}

/** A name someone typed, without anything that isn't part of a name. */
export const cleanSubject = (s: string) => s.replace(/[^\p{L}\p{N} &'().,+-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 40).trim();
export const subjectsFull = (n: number) => n >= MAX_SUBJECTS;
export const FULL_TEXT = `Your subject list is full (${MAX_SUBJECTS}). Remove one in Settings first.`;

/** Where typing `typed` goes from row `at`: a name that starts with it, else one with a word that does.
 *  The same letter again goes on to the next one. */
export function jump(names: string[], typed: string, at: number): number {
  const all = names.map((n) => n.toLowerCase()), again = [...typed].every((c) => c === typed[0]);
  const q = again ? typed[0] : typed, from = again ? at + 1 : at;
  const starts = (n: string) => n.startsWith(q), inside = (n: string) => n.split(/[^\p{L}\p{N}]+/u).some((w) => w.startsWith(q));
  for (const ok of [starts, inside]) for (let i = 0; i < all.length; i++) { const j = (from + i) % all.length; if (ok(all[j])) return j; }
  return at;
}
