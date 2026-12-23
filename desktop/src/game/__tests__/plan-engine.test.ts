import { describe, expect, it } from "vitest";
import { replay, dayKey, MIN, DAY, examWindowDays } from "../engine";
import { T } from "../tuning";
import type { Choice, Exam, RoundRecord } from "../types";

const BASE = new Date(2026, 11, 7, 9, 0).getTime(); // a Monday, 9 AM
let n = 0;
const round = (day: number, slot: number, subject: string, extra: Partial<RoundRecord> = {}): RoundRecord => {
  const start = BASE + day * DAY + slot * 30 * MIN;
  return { id: `r${n++}`, start, end: start + 25 * MIN, planned: 25, focused: 25, subject, camera: false, ended: "done", deductions: [], ...extra };
};
const exam = (id: string, subject: string, inDays: number, goalMin: number): Exam =>
  ({ id, subject, kind: "exam", title: subject, date: new Date(2026, 11, 7 + inDays).getTime(), goalMin, created: BASE - 40 * DAY });
const planDay = (day: number, blocks: { subject: string; rounds: number }[], at = BASE + day * DAY - 60 * MIN): Choice =>
  ({ id: `c${n++}`, at, kind: "planDay", day: dayKey(at), blocks: blocks.map((b) => ({ examId: "x", subject: b.subject, rounds: b.rounds, min: b.rounds * 25, kind: "review" as const, topics: [] })) });

describe("storm window", () => {
  it("is 3 weeks, up to 4 for a big goal", () => {
    expect(examWindowDays(600)).toBe(21);
    expect(examWindowDays(1500)).toBe(27);
    expect(examWindowDays(3000)).toBe(28);
  });
  it("counts every round in the last weeks, and earlier ones up to half the goal", () => {
    const big = exam("b", "Maths", 27, 1800), small = exam("s", "English", 27, 300);
    const g = replay({ rounds: [round(0, 0, "Maths"), round(0, 1, "English")], choices: [], exams: [big, small] }, BASE + DAY);
    expect(g.exams.find((x) => x.exam.id === "b")!.progress).toBe(25);
    expect(g.exams.find((x) => x.exam.id === "s")!.progress).toBe(25);
    const early = Array.from({ length: 16 }, (_, i) => round(0, i, "English"));
    const h = replay({ rounds: early, choices: [], exams: [small] }, BASE + 2 * DAY);
    expect(h.exams[0].progress).toBe(150);
  });
});

describe("keeping today's plan", () => {
  const exams = [exam("m", "Maths", 10, 900), exam("p", "Physics", 12, 600)];
  it("pays a little Nectar once, when every planned subject is done", () => {
    const rs = [round(0, 0, "Maths"), round(0, 1, "Maths"), round(0, 2, "Physics"), round(0, 3, "Physics")];
    const g = replay({ rounds: rs, choices: [planDay(0, [{ subject: "Maths", rounds: 2 }, { subject: "Physics", rounds: 1 }])], exams }, BASE + DAY / 2);
    const outs = rs.map((r) => g.outcomes.get(r.id)!);
    expect(outs.map((o) => o.planKept ?? 0)).toEqual([0, 0, T.planKeptNectar, 0]);
    expect(g.planDays.get(dayKey(BASE))!.kept).toBe(true);
  });
  it("gives nothing for a tiny plan or a plan set after the work", () => {
    const rs = [round(0, 0, "Maths")];
    const g = replay({ rounds: rs, choices: [planDay(0, [{ subject: "Maths", rounds: 1 }])], exams }, BASE + DAY / 2);
    expect(g.outcomes.get(rs[0].id)!.planKept).toBeUndefined();
    const rs2 = [round(1, 0, "Maths"), round(1, 1, "Maths")];
    const late = planDay(1, [{ subject: "Maths", rounds: 2 }], rs2[1].end + MIN);
    const g2 = replay({ rounds: rs2, choices: [late], exams }, BASE + DAY * 1.5);
    expect(g2.planDays.get(dayKey(BASE + DAY))!.kept).toBe(true);
    expect(rs2.some((r) => g2.outcomes.get(r.id)!.planKept)).toBe(false);
  });
  it("refuses a plan for a subject with no exam or another day, and takes a new one until it's done", () => {
    const a = planDay(0, [{ subject: "Art", rounds: 3 }]);
    const b = planDay(0, [{ subject: "Maths", rounds: 2 }]);
    const c = planDay(0, [{ subject: "Maths", rounds: 1 }]);
    const d: Choice = { ...planDay(0, [{ subject: "Maths", rounds: 2 }]), day: dayKey(BASE + 3 * DAY) } as Choice;
    const g = replay({ rounds: [], choices: [a, b, c, d], exams }, BASE + DAY / 2);
    expect(g.rejected.map((r) => r.why)).toEqual(["that plan doesn't match your exams", "a plan is only for its own day"]);
    expect(g.planDays.get(dayKey(BASE))!.blocks[0].rounds).toBe(1);
    const done = [round(0, 0, "Maths"), round(0, 1, "Maths")], late = planDay(0, [{ subject: "Physics", rounds: 2 }], done[1].end + MIN);
    const h = replay({ rounds: done, choices: [b, late], exams }, BASE + DAY / 2);
    expect(h.rejected.map((r) => r.why)).toEqual(["today's plan is already done"]);
  });
});
