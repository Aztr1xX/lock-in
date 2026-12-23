// The exam plan as the screens see it: built from the store's exams, what you've revised and
// your hours, with today's blocks ticked off by the rounds you've done today.
//
// Today's plan is fixed the first time it's shown (a "planDay" choice the engine checks), so what you
// see in the morning is what keeping the plan means. Changing your exams fixes it again (store.replan).
import { makePlan, type Plan, type Block, type PlanExam } from "./planner";
import { addDays, dayKey, dayStart, daysBetween, examDay, weekKey } from "./engine";
import { T } from "./tuning";
import type { Game } from "./engine";
import type { Exam, PlanDayBlock, RoundRecord } from "./types";

export interface TodayBlock extends Block { done: number; title: string }
export interface PlanNow {
  plan: Plan;
  today: TodayBlock[];
  next: TodayBlock | null;
  roundsToday: number;
  doneToday: number;
  /** Today's plan is fixed (saved) and kept. */
  fixed: boolean;
  kept: boolean;
  byExam: Map<string, Exam>;
}

interface Data { exams: Exam[]; rounds: RoundRecord[]; settings: { roundMin: number; goalMin: number; planWeek: (number | null)[]; planOff: string[] } }

/** Study days you've taken off: single days, and holidays. */
export function daysOff(g: Pick<Game, "away">, planOff: string[]): string[] {
  const out = new Set(planOff);
  for (const h of g.away) for (let k = h.from; k <= h.to; k = addDays(k, 1)) out.add(k);
  return [...out];
}

/** `fresh` leaves today's fixed plan aside and works it out again. */
export function planNow(g: Game, data: Data, fresh = false): PlanNow | null {
  const settings = data.settings;
  const live = [...g.exams, ...g.jars].filter((x) => !x.passed && x.daysLeft > 0);
  const off = daysOff(g, settings.planOff);
  const byExam = new Map(data.exams.map((x) => [x.id, x]));
  // an exam deleted since takes its rounds with it, and a day off has no plan
  const fixedBlocks = g.planDays.get(g.today)?.blocks.filter((b) => byExam.has(b.examId));
  const fixedDay = fresh || off.includes(g.today) || !fixedBlocks?.length ? undefined : { ...g.planDays.get(g.today)!, blocks: fixedBlocks };
  if (!live.length && !fixedDay) return null;
  // what each exam had when today began: its progress minus what today's rounds gave it
  const startOfToday = dayStart(g.today);
  const todayHits = new Map<string, number>();
  for (const o of g.outcomes.values()) {
    if (!o.round || o.round.start < startOfToday) continue;
    for (const h of o.exams ?? []) todayHits.set(h.exam.id, (todayHits.get(h.exam.id) ?? 0) + h.minutes);
  }
  // when each topic was last given a round, by subject
  const last: Record<string, Record<string, string>> = {};
  for (const r of data.rounds) {
    if (!r.topic || r.start >= startOfToday) continue;
    const s = r.subject.toLowerCase();
    (last[s] ??= {})[r.topic] = dayKey(r.start);
  }
  const pe: PlanExam[] = live.map((x) => ({
    id: x.exam.id, subject: x.exam.subject, title: x.exam.title || x.exam.subject,
    day: examDay(x.exam.date), goalMin: x.exam.goalMin, project: x.exam.kind === "project",
    done: Math.max(0, x.progress - (todayHits.get(x.exam.id) ?? 0)), topics: x.exam.topics,
    topicLast: last[x.exam.subject.toLowerCase()],
  }));
  const week = settings.planWeek.map((v) => (v === null || v === undefined ? settings.goalMin : v));
  const plan = makePlan({ today: g.today, roundMin: settings.roundMin, week, off, exams: pe });

  // today: the fixed plan if there is one, else the fresh one
  const blocks: Block[] = fixedDay
    ? fixedDay.blocks.map((b) => ({ examId: b.examId, subject: b.subject, rounds: b.rounds, kind: b.kind, topics: b.topics }))
    : plan.days.find((d) => d.key === g.today)?.blocks ?? [];
  const subjMin = { ...(g.days.get(g.today)?.subjects ?? {}) };
  const roundMinOf = (b: Block) => (fixedDay ? (fixedDay.blocks.find((x) => x.examId === b.examId && x.kind === b.kind)?.min ?? b.rounds * settings.roundMin) / b.rounds : settings.roundMin);
  const today: TodayBlock[] = blocks.map((b) => {
    const per = roundMinOf(b);
    const have = Math.floor((subjMin[b.subject] ?? 0) / per + 0.05);
    const done = Math.min(b.rounds, have);
    subjMin[b.subject] = Math.max(0, (subjMin[b.subject] ?? 0) - done * per);
    return { ...b, done, title: byExam.get(b.examId)?.title || b.subject };
  });
  const next = today.find((b) => b.done < b.rounds) ?? null;
  return {
    plan, today, next, byExam, fixed: !!fixedDay, kept: !!fixedDay?.kept,
    roundsToday: today.reduce((a, b) => a + b.rounds, 0), doneToday: today.reduce((a, b) => a + b.done, 0),
  };
}

/** The blocks to fix as today's plan (saved once, the first time today's plan is shown). */
export function blocksToFix(pn: PlanNow, roundMin: number): PlanDayBlock[] {
  return pn.today.map((b) => ({ examId: b.examId, subject: b.subject, rounds: b.rounds, min: b.rounds * roundMin, kind: b.kind, topics: b.topics.slice(0, 6) }));
}

/** The topic for the next round of a subject in today's plan, if it has one. */
export function topicFor(pn: PlanNow | null, subject: string): string | undefined {
  const b = pn?.today.find((x) => x.subject === subject && x.done < x.rounds);
  if (!b || !b.topics.length) return undefined;
  return b.topics[Math.min(b.done, b.topics.length - 1)];
}

/** What you've really studied on each weekday lately (Monday first, in minutes): the average over the last
 *  4 finished weeks, or as many as there are since you started. Weeks on holiday don't count. Null until
 *  there are 2 of them, because one week says little. */
export function usualWeek(g: Pick<Game, "today" | "days" | "away">): number[] | null {
  let first = g.today;
  for (const k of g.days.keys()) if (k < first) first = k;
  const sum = Array.from({ length: 7 }, () => 0);
  let weeks = 0;
  for (let w = addDays(weekKey(g.today), -7), n = 0; n < 12 && weeks < 4 && w >= first; w = addDays(w, -7), n++) {
    const days = Array.from({ length: 7 }, (_, i) => addDays(w, i));
    if (days.filter((k) => g.away.some((h) => k >= h.from && k <= h.to)).length >= T.holidayWeekDays) continue;
    days.forEach((k, i) => { sum[i] += g.days.get(k)?.min ?? 0; });
    weeks++;
  }
  return weeks >= 2 && sum.some((m) => m > 0) ? sum.map((m) => m / weeks) : null;
}
const total = (w: number[]) => w.reduce((a, b) => a + b, 0);

/** The hours to size a new goal by: your plan's, or what you usually manage and a bit more when that's less. */
export function realHours(g: Pick<Game, "today" | "days" | "away">, week: number[], roundMin: number): number[] {
  const usual = usualWeek(g), have = usual ? total(usual) * STRETCH : Infinity;
  if (have >= total(week)) return week;
  // whole rounds, so a little time a day doesn't get rounded up to a lot: each goes to the day furthest behind its share
  const want = week.map((m) => (m * have) / total(week)), out = week.map(() => 0);
  for (let n = Math.max(1, Math.round(have / roundMin)); n > 0; n--) {
    let best = 0;
    for (let i = 1; i < 7; i++) if (want[i] - out[i] > want[best] - out[best]) best = i;
    out[best] += roundMin;
  }
  return out;
}
const STRETCH = 1.2;

/** A week for the plan made from what you usually do, when the plan asks for a lot more than that. */
export function weekThatFits(g: Pick<Game, "today" | "days" | "away">, week: number[]): { week: number[]; usualMin: number; planMin: number } | null {
  const usual = usualWeek(g);
  if (!usual || total(week) < total(usual) * 1.5 || total(week) - total(usual) < 120) return null;
  // half hours, and at least one round's worth in the week
  const fit = usual.map((m) => Math.min(600, Math.round((m * STRETCH) / 30) * 30));
  return total(fit) > 0 ? { week: fit, usualMin: total(usual), planMin: total(week) } : null;
}

/** Everything a goal for one more exam depends on: how much of the full amount fits, next to the exams you
 *  already have. Whole hours, at least one (a quiz keeps its 45 minutes). */
export function goalThatFits(g: Game, data: Data, x: { subject: string; day: string; fullMin: number; project?: boolean }): { goalMin: number; fits: boolean } {
  const pn = planNow(g, data, true);
  const others: PlanExam[] = (pn?.plan.exams ?? []).map((p) => { const e = pn!.byExam.get(p.id)!; return { id: e.id, subject: e.subject, title: e.title, day: examDay(e.date), goalMin: e.goalMin, done: e.goalMin - p.needMin }; });
  const week = realHours(g, data.settings.planWeek.map((v) => v ?? data.settings.goalMin), data.settings.roundMin);
  if (daysBetween(g.today, x.day) <= 0) return { goalMin: x.fullMin, fits: true };
  const short = (goalMin: number) => makePlan({ today: g.today, roundMin: data.settings.roundMin, week, off: daysOff(g, data.settings.planOff), exams: [...others, { id: "new", subject: x.subject, title: "", day: x.day, goalMin, done: 0, project: x.project }] }).exams.find((p) => p.id === "new")!.shortMin;
  if (x.fullMin <= 60 || short(x.fullMin) <= 0) return { goalMin: x.fullMin, fits: true };
  let goal = x.fullMin;
  for (let s = short(goal); s > 0 && goal > 60; s = short(goal)) goal = Math.max(60, Math.floor((goal - s) / 60) * 60);
  return { goalMin: goal, fits: false };
}

/** Lower goals for the exams that don't fit the plan's hours. Never below what's done plus an hour. */
export function goalsThatFit(g: Game, data: Data): { id: string; goalMin: number }[] {
  const goals = new Map<string, number>();
  for (let i = 0; i < 6; i++) {
    const exams = data.exams.map((e) => (goals.has(e.id) ? { ...e, goalMin: goals.get(e.id)! } : e));
    const states = [...g.exams, ...g.jars].map((s) => ({ ...s, exam: exams.find((e) => e.id === s.exam.id) ?? s.exam }));
    const pn = planNow({ ...g, exams: states, jars: [] }, { ...data, exams }, true);
    const short = pn?.plan.exams.filter((p) => p.shortMin > 0) ?? [];
    let changed = false;
    for (const p of short) {
      const s = states.find((x) => x.exam.id === p.id)!;
      if (s.beaten) continue;
      const least = Math.min(s.exam.goalMin, Math.ceil((s.progress + 60) / 60) * 60);
      const goal = Math.max(least, Math.floor((s.exam.goalMin - p.shortMin) / 60) * 60);
      if (goal < s.exam.goalMin) { goals.set(p.id, goal); changed = true; }
    }
    if (!changed) break;
  }
  return [...goals].map(([id, goalMin]) => ({ id, goalMin }));
}
