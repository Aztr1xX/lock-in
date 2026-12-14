// The exam plan as the screens see it: built from the store's exams, what you've revised and
// your hours, with today's blocks ticked off by the rounds you've done today.
import { makePlan, type Plan, type Block, type PlanExam } from "./planner";
import { dayKey, dayStart, HOUR } from "./engine";
import { T } from "./tuning";
import type { Game } from "./engine";
import type { Exam } from "./types";

export interface TodayBlock extends Block { done: number; title: string }
export interface PlanNow {
  plan: Plan;
  today: TodayBlock[];
  next: TodayBlock | null;
  roundsToday: number;
  doneToday: number;
  byExam: Map<string, Exam>;
}

export function planNow(g: Game, exams: Exam[], settings: { roundMin: number; goalMin: number; planWeek: (number | null)[]; planOff: string[] }): PlanNow | null {
  const live = [...g.exams, ...g.jars].filter((x) => !x.passed && x.daysLeft > 0);
  if (!live.length) return null;
  // what each exam had when today began: its progress minus what today's rounds gave it
  const startOfToday = dayStart(g.today);
  const todayHits = new Map<string, number>();
  for (const o of g.outcomes.values()) {
    if (!o.round || o.round.start < startOfToday) continue;
    for (const h of o.exams ?? []) todayHits.set(h.exam.id, (todayHits.get(h.exam.id) ?? 0) + h.minutes);
  }
  const pe: PlanExam[] = live.map((x) => ({
    id: x.exam.id, subject: x.exam.subject, title: x.exam.title || x.exam.subject,
    day: dayKey(x.exam.date + T.dayStartsHour * HOUR), goalMin: x.exam.goalMin,
    done: Math.max(0, x.progress - (todayHits.get(x.exam.id) ?? 0)), topics: x.exam.topics,
  }));
  const week = settings.planWeek.map((v) => (v === null || v === undefined ? settings.goalMin : v));
  const plan = makePlan({ today: g.today, roundMin: settings.roundMin, week, off: settings.planOff, exams: pe });
  const byExam = new Map(live.map((x) => [x.exam.id, x.exam]));

  // tick today's blocks off with today's rounds of each subject, in order
  const day = plan.days.find((d) => d.key === g.today);
  const subjMin = { ...(g.days.get(g.today)?.subjects ?? {}) };
  const today: TodayBlock[] = (day?.blocks ?? []).map((b) => {
    const have = Math.floor((subjMin[b.subject] ?? 0) / settings.roundMin + 0.2);
    const done = Math.min(b.rounds, have);
    subjMin[b.subject] = Math.max(0, (subjMin[b.subject] ?? 0) - done * settings.roundMin);
    return { ...b, done, title: byExam.get(b.examId)?.title || b.subject };
  });
  const next = today.find((b) => b.done < b.rounds) ?? null;
  return { plan, today, next, byExam, roundsToday: today.reduce((a, b) => a + b.rounds, 0), doneToday: today.reduce((a, b) => a + b.done, 0) };
}
