// What the Stats page says and draws: the week in one sentence, and a year of days. Pure, so the
// tests can check the words.
import { addDays, weekKey, type Game } from "./engine";
import { hm } from "./view";

export interface Week { min: number; subjects: [string, number][]; days: number }
type Days = Pick<Game, "days" | "today" | "totalMin">;

export function week(g: Days, ago = 0): Week {
  const from = addDays(weekKey(g.today), -7 * ago), subjects: Record<string, number> = {};
  let min = 0, days = 0;
  for (let i = 0; i < 7; i++) {
    const d = g.days.get(addDays(from, i));
    if (!d || d.min <= 0) continue;
    min += d.min; days++;
    for (const [n, m] of Object.entries(d.subjects)) subjects[n] = (subjects[n] ?? 0) + m;
  }
  return { min, days, subjects: Object.entries(subjects).filter(([, m]) => m >= 1).sort((a, b) => b[1] - a[1]) };
}

/** "You studied 2 h 55 min this week, most of it English." */
export function sentence(g: Days): string {
  const w = week(g), last = week(g, 1);
  if (g.totalMin < 1) return "Your first round shows up here.";
  if (w.min < 1) return last.min >= 1 ? `A new week. You studied ${hm(last.min)} last week.` : `A new week. You've studied ${hm(g.totalMin)} so far.`;
  const [a, b, c] = w.subjects, named = (n?: string) => !!n && n !== "General";
  const about = !named(a?.[0]) ? ""
    : a[1] >= w.min - 1 ? `, all of it ${a[0]}`
    : a[1] > w.min / 2 ? `, most of it ${a[0]}`
    : named(b?.[0]) && b[1] > (c?.[1] ?? 0) && a[1] + b[1] > w.min * 0.6 ? `, mostly ${a[0]} and ${b[0]}` : "";
  return `You studied ${hm(w.min)} this week${about}.`;
}

export interface YearDay { key: string; min: number; /** 0 for none, then 1 to 4 */ level: number }
export interface Year { weeks: (YearDay | null)[][]; months: { name: string; at: number; min: number }[]; min: number; days: number; from: string }

/** The last 53 weeks, Monday first, ending today, or the 53 weeks before those (`back` times over, so every
 *  day is in exactly one of them). */
export function year(g: Days, back = 0): Year {
  const first = addDays(weekKey(g.today), -(52 + 53 * back) * 7), weeks: Year["weeks"] = [], months: Year["months"] = [];
  let min = 0, days = 0;
  for (let w = 0; w < 53; w++) {
    const col: (YearDay | null)[] = [];
    for (let i = 0; i < 7; i++) {
      const key = addDays(first, w * 7 + i);
      if (key > g.today) { col.push(null); continue; }
      const m = g.days.get(key)?.min ?? 0, month = key.slice(0, 7);
      if (months.at(-1)?.name !== month) months.push({ name: month, at: w, min: 0 });
      months.at(-1)!.min += m;
      min += m; if (m > 0) days++;
      col.push({ key, min: m, level: m <= 0 ? 0 : m < 30 ? 1 : m < 60 ? 2 : m < 120 ? 3 : 4 });
    }
    weeks.push(col);
  }
  return { weeks, months, min, days, from: first };
}
