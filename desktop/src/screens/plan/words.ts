// How the calendar, the plan and Stats name an exam and say what a round of it is for. A project has a
// due date and no quizzes, so it never borrows an exam's words.
import { dayKeyOfDate } from "../../game/view";
import type { Game } from "../../game/engine";
import type { Exam } from "../../game/types";
import { SIZE_TEXT, type BlockKind, type Size } from "../../game/planner";

export const examName = (e: Pick<Exam, "title" | "subject">) => e.title || e.subject;
/** Its name with the subject in it ("English: Mock 2"): for beside a subject's colour, which never stands on its own. */
export const withSubject = (e: Pick<Exam, "title" | "subject">) => (examName(e).toLowerCase().includes(e.subject.toLowerCase()) ? examName(e) : `${e.subject}: ${examName(e)}`);
export const dayWord = (e: Pick<Exam, "kind">) => (e.kind === "project" ? "Due" : e.kind === "test" ? "Test day" : "Exam day");
/** What its day is called in a list of words: "Maths paper 1", "History essay due". */
export const onDay = (e: Pick<Exam, "title" | "subject" | "kind">) => (e.kind === "project" ? `${examName(e)} due` : examName(e));

/** Every exam by its day, since several can share one. */
export function examsByDay(exams: Exam[]): Map<string, Exam[]> {
  const out = new Map<string, Exam[]>();
  for (const e of exams) { const k = dayKeyOfDate(e.date); out.set(k, [...(out.get(k) ?? []), e]); }
  return out;
}
export const onHoliday = (g: Pick<Game, "away">, key: string) => g.away.some((h) => key >= h.from && key <= h.to);

/** What to do in a block: its topics, or what kind of round it is. `brief` is for Home's narrow panel. */
export function blockText(kind: BlockKind, topics: string[], brief = false): string {
  if (topics.length) return topics.join(", ");
  switch (kind) {
    case "work": return "Work on it";
    case "eve": return "Quick quiz, then an early night";
    case "mixed": return brief ? "Mixed questions" : "Mixed, like a past paper";
    case "fresh": return brief ? "Keep it fresh" : "A quick round to keep it fresh";
    case "learn": return "New material";
    default: return "Quiz yourself";
  }
}
export const roundsText = (n: number) => `${n} ${n === 1 ? "round" : "rounds"}`;

/** The size choices that suit it, and always the one it has. */
export function sizesFor(e: Pick<Exam, "kind" | "size">): { value: Size; label: string }[] {
  const all: Size[] = ["quiz", "small", "medium", "large", "huge"];
  const text = e.kind === "project" ? PROJECT_SIZE : SIZE_TEXT;
  return all.filter((s) => s !== "quiz" || e.kind === "test" || e.size === "quiz").map((value) => ({ value, label: text[value] }));
}
/** The same words as when it was added (AddExam). */
const PROJECT_SIZE: Record<Size, string> = { quiz: "A quick task", small: "A page or two", medium: "An essay or report", large: "A big project", huge: "A whole term's project" };
