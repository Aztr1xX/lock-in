// The exam plan as the screens see it: built from the store's exams, what you've revised and
// your hours, with today's blocks ticked off by the rounds you've done today.
//
// Today's plan is fixed once a day (a "planDay" choice the engine checks), so what you see in the
// morning is what keeping the plan means, even if you add an exam or change your hours later.
import { makePlan, type Plan, type Block, type PlanExam } from "./planner";
import { dayKey, dayStart, HOUR } from "./engine";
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

export function planNow(g: Game, data: Data): PlanNow | null {
  const settings = data.settings;
  const live = [...g.exams, ...g.jars].filter((x) => !x.passed && x.daysLeft > 0);
  const fixedDay = g.planDays.get(g.today);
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
    day: dayKey(x.exam.date + T.dayStartsHour * HOUR), goalMin: x.exam.goalMin,
    done: Math.max(0, x.progress - (todayHits.get(x.exam.id) ?? 0)), topics: x.exam.topics,
    topicLast: last[x.exam.subject.toLowerCase()],
  }));
  const week = settings.planWeek.map((v) => (v === null || v === undefined ? settings.goalMin : v));
  const plan = makePlan({ today: g.today, roundMin: settings.roundMin, week, off: settings.planOff, exams: pe });
  const byExam = new Map(data.exams.map((x) => [x.id, x]));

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
