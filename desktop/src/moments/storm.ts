// What the full screen exam storm (Storm.svelte) shows and does.
import { QUIZ_MIN } from "../game/planner";
import type { Exam, ExamState } from "../game/types";

export interface StormFacts {
  name: string; subject: string; color: string;
  kind: Exam["kind"];
  dateText: string; examDay: string; // "Mon 4 Jan", and "Monday" when it's within the week
  goalMin: number; done: number; // revised so far, in minutes
  daysLeft: number; passed: boolean; beaten: boolean; size: ExamState["size"];
  daysEarly: number; nectar: number; // once it's weathered
  log: number[]; logDays: string[]; // the subject's minutes on each of the last 14 days, and their letters
  roundMin: number;
  how: Exam["how"] | null; mark: number | null;
  heroSvg: string;
  fullMin: number | null; // the full amount, when the goal was set lower
  /** Its topics: how many feel solid, and the ones that don't yet. */
  topics: { solid: number; all: number; weak: string[] } | null;
  /** Before its last weeks: how much of the goal study can fill this early, in minutes. */
  early: number | null;
  /** The exam plan's pace for this storm, when there is a plan. */
  plan: { per: number; by: string; tight: boolean; short: number; today: string } | null;
  /** What that plan has to say about it, if anything. */
  note: { text: string; behind: boolean } | null;
}
/** What each kind is called on its storm. A project has a due date and nothing to revise. */
export const WORDS: Record<Exam["kind"], { tag: string; the: string; today: string; over: string; did: string; now: string }> = {
  exam: { tag: "Exam ·", the: "exam", today: "Exam day", over: "Exam over", did: "revised", now: "Revise" },
  test: { tag: "Test ·", the: "test", today: "Test day", over: "Test over", did: "revised", now: "Revise" },
  project: { tag: "Due", the: "project", today: "Due today", over: "Handed in", did: "done", now: "Work on" },
};

/** The next goal up or down: 45 minutes for a quick quiz, then whole hours. Never down to what's already
 *  done. Null when there is none. */
export function goalStep(goal: number, done: number, dir: 1 | -1): number | null {
  if (dir > 0) return goal < QUIZ_MIN ? QUIZ_MIN : goal >= 6000 ? null : (Math.floor(goal / 60) + 1) * 60;
  const to = goal > 60 ? (Math.ceil(goal / 60) - 1) * 60 : QUIZ_MIN;
  return to < goal && to > done ? to : null;
}

export interface StormActions {
  setGoal(min: number): void;
  pick(subject: string): void;
  setHow(how: NonNullable<Exam["how"]>): void;
  setMark(mark: number | null): void;
  close(): void;
}
