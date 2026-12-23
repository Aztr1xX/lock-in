// The exam planner. From your exams (date, subject, how much is on it, how hard it is for you),
// what you've already revised and how much time you have each day, it works out what to study
// each day, in rounds, until your last exam.
//
// It is a pure function of saved data: nothing about the plan is stored, so it can't be edited
// to look ahead of plan, and a missed day simply gets spread over the days that are left (no
// backlog to catch up on). Today's plan is worked out from where you were when the day began,
// so rounds you do today tick it off instead of reshuffling it.
//
// Evidence it follows (see the plan doc): spread study over days rather than cramming (Cepeda
// et al. 2008: best gap is roughly 10 to 20% of the time to the test), mix 2 or 3 subjects a day
// (interleaving, Brunmair & Richter 2019), finish a day early because plans run late (Buehler
// et al. 1994), and keep the last evening light: a short self-quiz, then sleep.

import { addDays, daysBetween, examWindowDays } from "./engine";

export type Size = "quiz" | "small" | "medium" | "large" | "huge";
export type Hard = "easy" | "okay" | "hard";

/** Starting estimates in hours, before difficulty. Shown to you, and you can change the goal. */
export const SIZE_HOURS: Record<Size, number> = { quiz: 0.75, small: 3, medium: 6, large: 12, huge: 20 };
export const SIZE_TEXT: Record<Size, string> = { quiz: "A quick quiz", small: "A topic or two", medium: "A unit or a few chapters", large: "A term's work", huge: "The whole course" };
export const HARD_MULT: Record<Hard, number> = { easy: 0.75, okay: 1, hard: 1.5 };
export const HARD_TEXT: Record<Hard, string> = { easy: "Easy for me", okay: "Okay", hard: "Hard for me" };

/** The goal for a quick quiz. */
export const QUIZ_MIN = 45;

/** A revision goal in whole hours (45 minutes for a quick quiz) from how much is on it and how hard it is for you. */
export function estimateGoalMin(size: Size, hard: Hard, topics = 0): number {
  let h = SIZE_HOURS[size] * HARD_MULT[hard];
  // a long topic list says more than the size picker does
  if (topics > 0) h = Math.max(h, topics * HARD_MULT[hard]);
  if (h < 1) return QUIZ_MIN;
  return Math.max(1, Math.round(h)) * 60;
}

/** A size from a topic count, used to pre-pick the size when you list topics. */
export function sizeFromTopics(n: number): Size {
  return n <= 2 ? "small" : n <= 5 ? "medium" : n <= 11 ? "large" : "huge";
}

export interface PlanTopic { name: string; conf: 0 | 1 | 2 | 3 } // 0 not started, 1 shaky, 2 okay, 3 solid

export interface PlanExam {
  id: string;
  subject: string;
  title: string;
  day: string; // the exam's study day key
  goalMin: number;
  done: number; // revised for it when today began
  topics?: PlanTopic[];
  /** When each topic was last studied (study day key), from rounds tagged with a topic. */
  topicLast?: Record<string, string>;
  /** An essay or assignment: worked on up to the day before, with nothing to quiz yourself on. */
  project?: boolean;
}

export interface PlanInput {
  today: string;
  roundMin: number;
  /** Minutes you have each weekday, Monday first. */
  week: number[];
  /** Days you've taken off (keys). */
  off: string[];
  exams: PlanExam[];
}

export type BlockKind = "learn" | "review" | "mixed" | "eve" | "fresh" | "work";
export interface Block { examId: string; subject: string; rounds: number; kind: BlockKind; topics: string[] }
export interface PlanDay { key: string; capRounds: number; blocks: Block[]; off: boolean }
export interface ExamPlan {
  id: string;
  start: string; // the day the plan starts for it
  finish: string; // the day the goal should be done by
  needMin: number; // still to revise when today began
  plannedMin: number; // fitted into the plan
  shortMin: number; // couldn't be fitted at your current hours
  perDayMin: number; // average a study day, for the pace line
}
export interface Plan { days: PlanDay[]; exams: ExamPlan[]; shortMin: number; extraPerDayMin: number }

const MAX_SUBJECTS_A_DAY = 3;

const weekday = (key: string) => { const [y, m, d] = key.split("-").map(Number); return (new Date(y, m - 1, d, 12).getDay() + 6) % 7; };

export function makePlan(input: PlanInput): Plan {
  const R = Math.max(5, input.roundMin);
  const off = new Set(input.off);
  const capOf = (key: string) => (off.has(key) ? 0 : Math.round((input.week[weekday(key)] ?? 0) / R));

  const ex = input.exams
    .filter((e) => e.day > input.today)
    .map((e) => {
      const start = addDays(e.day, -examWindowDays(e.goalMin));
      // the goal is due two days early: the day before is a light quiz, and plans run late
      const finish = addDays(e.day, -2);
      return { e, start, finish, need: Math.max(0, e.goalMin - e.done), left: Math.max(0, e.goalMin - e.done) / R, carry: 0, last: "" as string, topicLast: { ...(e.topicLast ?? {}) } };
    })
    .sort((a, b) => (a.e.day < b.e.day ? -1 : 1));

  const end = ex.reduce((m, x) => (x.e.day > m ? x.e.day : m), input.today);
  const days: PlanDay[] = [];

  for (let key = input.today; key < end; key = addDays(key, 1)) {
    const cap = capOf(key);
    const day: PlanDay = { key, capRounds: cap, blocks: [], off: off.has(key) };
    days.push(day);
    let free = cap;

    // 1. the evening before an exam: one round of quizzing yourself, then an early night
    for (const x of ex) {
      if (addDays(x.e.day, -1) === key && free > 0 && !(x.e.project && x.left < 0.5)) {
        day.blocks.push({ examId: x.e.id, subject: x.e.subject, rounds: 1, kind: x.e.project ? "work" : "eve", topics: [] });
        x.left = Math.max(0, x.left - 1);
        free--;
      }
    }

    // 2. each exam's share of today: what's left, spread over the study time left before it's due
    // Nearer exams come first: what they still need is taken out of the time a later exam can count on.
    const want: { x: (typeof ex)[number]; n: number; pressure: number; nice: boolean }[] = [];
    let reserved = 0;
    // how full the days ahead are: only when it's tight do the nearer exams claim time first
    let load = 0;
    for (const x of ex) {
      if (key < x.start || key > x.finish || x.left < 0.5 || cap === 0) continue;
      let c = 0;
      for (let k = key; k <= x.finish; k = addDays(k, 1)) c += capOf(k);
      load += x.left / Math.max(1, c);
    }
    const tight = load > 0.85;
    for (const x of ex) {
      if (key < x.start || key > x.finish || x.left < 0.5 || cap === 0) continue;
      let capLeft = 0;
      for (let k = key; k <= x.finish; k = addDays(k, 1)) capLeft += capOf(k);
      if (tight) { capLeft = Math.max(1, capLeft - reserved); reserved += x.left; }
      const share = capLeft > 0 ? (x.left * cap) / capLeft : x.left;
      x.carry += share;
      // whole rounds only; a small share builds up over a few days, which spaces the subject out
      let n = Math.floor(x.carry + 1e-9);
      // spacing guard: don't let a subject go untouched for longer than ~15% of the time to its
      // exam. It only gets a round if there's room once the shares are in.
      const gap = Math.max(2, Math.min(5, Math.round(0.15 * daysBetween(key, x.e.day))));
      let nice = false;
      if (n === 0 && x.left >= 1 && (x.last === "" || daysBetween(x.last, key) >= gap)) { n = 1; nice = true; }
      n = Math.min(n, Math.ceil(x.left));
      if (n > 0) want.push({ x, n, pressure: x.left / Math.max(1, capLeft), nice });
    }

    // 3. fit them in: nearest exam first, at most 3 subjects, no one subject taking the whole day
    want.sort((a, b) => Number(a.nice) - Number(b.nice) || (tight ? (a.x.finish < b.x.finish ? -1 : a.x.finish > b.x.finish ? 1 : 0) : 0) || b.pressure - a.pressure);
    // when the day is already over-asked, the nice-to-have spacing rounds wait
    const asked = want.filter((w) => !w.nice).reduce((a, w) => a + w.n, 0);
    const chosen = want.filter((w) => !w.nice || asked < free).slice(0, MAX_SUBJECTS_A_DAY);
    const maxOne = chosen.length > 1 ? Math.max(2, Math.ceil(free * 0.6)) : free;
    const give = new Map<(typeof ex)[number], number>();
    for (const w of chosen) give.set(w.x, 0);
    // each gets its share in turn, nearest exam first (so when time is short, the nearest wins)
    for (const w of chosen) {
      const n = Math.min(w.n, maxOne, free);
      give.set(w.x, n);
      free -= n;
    }
    // a subject that can't finish in time otherwise may use what's left of the day
    for (const w of chosen) {
      while (free > 0 && w.pressure > 0.95 && give.get(w.x)! < Math.ceil(w.x.left)) { give.set(w.x, give.get(w.x)! + 1); free--; }
    }

    for (const w of chosen) {
      const n = give.get(w.x)!;
      if (n <= 0) continue;
      w.x.carry = Math.max(0, w.x.carry - n);
      w.x.left = Math.max(0, w.x.left - n);
      w.x.last = key;
      const daysToExam = daysBetween(key, w.x.e.day);
      const topics = pickTopics(w.x.e.topics ?? [], w.x.topicLast, n, key);
      const kind: BlockKind = w.x.e.project ? "work" : daysToExam <= 4 ? "mixed" : topics.length && w.x.e.topics!.some((t) => t.name === topics[0] && t.conf === 0 && !w.x.topicLast[t.name]) ? "learn" : "review";
      for (const t of topics) w.x.topicLast[t] = key;
      day.blocks.push({ examId: w.x.e.id, subject: w.x.e.subject, rounds: n, kind, topics });
    }

    // 4. a goal that's already reached: one round every few days keeps it fresh until the exam
    for (const x of ex) {
      if (free <= 0) break;
      if (!x.e.project && x.left < 0.5 && key >= x.start && key < addDays(x.e.day, -1) && daysBetween(key, x.e.day) % 2 === 0 && !day.blocks.some((b) => b.examId === x.e.id)) {
        day.blocks.push({ examId: x.e.id, subject: x.e.subject, rounds: 1, kind: "fresh", topics: [] });
        free--;
      }
    }
    // keep the day in exam order so the nearest comes first
    day.blocks.sort((a, b) => order(a.kind) - order(b.kind));
  }

  const exams: ExamPlan[] = ex.map((x) => {
    const needMin = x.need;
    // under a round short is rounding, not a real gap
    const shortMin = x.left < 1 ? 0 : Math.round(x.left * R);
    let studyDays = 0;
    for (const d of days) if (d.key >= x.start && d.key <= x.finish && d.capRounds > 0) studyDays++;
    return { id: x.e.id, start: x.start, finish: x.finish, needMin, plannedMin: needMin - shortMin, shortMin, perDayMin: studyDays ? Math.round(needMin / studyDays) : needMin };
  });
  const shortMin = exams.reduce((a, b) => a + b.shortMin, 0);
  // how much more a study day would fit it all: short time spread over the study days before the last finish
  const studyDays = days.filter((d) => d.capRounds > 0).length;
  const extraPerDayMin = shortMin > 0 ? Math.ceil(shortMin / Math.max(1, studyDays) / 15) * 15 : 0;
  return { days, exams, shortMin, extraPerDayMin };
}

const order = (k: BlockKind) => ({ eve: 0, mixed: 1, work: 2, learn: 2, review: 2, fresh: 3 })[k];

/** The topics for a block of n rounds: ones you haven't started first, in your order, then the
 *  ones due a review (shaky ones come back sooner). One topic a round, at most. */
function pickTopics(topics: PlanTopic[], last: Record<string, string>, n: number, today: string): string[] {
  if (!topics.length) return [];
  const fresh = topics.filter((t) => t.conf === 0 && !last[t.name]);
  const out: string[] = fresh.slice(0, n).map((t) => t.name);
  if (out.length < n) {
    const due = topics
      .filter((t) => !out.includes(t.name))
      .map((t) => {
        const since = last[t.name] ? daysBetween(last[t.name], today) : 30;
        const weight = t.conf <= 1 ? 3 : t.conf === 2 ? 2 : 1;
        return { t, score: since * weight };
      })
      .filter((x) => x.score >= 2)
      .sort((a, b) => b.score - a.score);
    for (const d of due.slice(0, n - out.length)) out.push(d.t.name);
  }
  return out;
}
