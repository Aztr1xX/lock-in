// What the full screen exam storm (Storm.svelte) shows and does.
import type { Exam, ExamState } from "../game/types";

export interface StormFacts {
  name: string; subject: string; color: string;
  kind: string; // "Exam" or "Test"
  dateText: string; examDay: string; // "Mon 4 Jan", "Monday"
  goalMin: number; done: number; // revised so far, in minutes
  daysLeft: number; passed: boolean; beaten: boolean; size: ExamState["size"];
  daysEarly: number; nectar: number; // once it's weathered
  log: number[]; logDays: string[]; // the subject's minutes on each of the last 14 days, and their letters
  roundMin: number;
  how: Exam["how"] | null; mark: number | null;
  heroSvg: string;
  /** The exam plan's pace for this storm, when there is a plan. */
  plan: { per: number; by: string; tight: boolean; short: number; today: string } | null;
  /** What that plan has to say about it, if anything. */
  note: { text: string; behind: boolean } | null;
}
export interface StormActions {
  setGoal(min: number): void;
  pick(subject: string): void;
  setHow(how: NonNullable<Exam["how"]>): void;
  setMark(mark: number | null): void;
  close(): void;
}
