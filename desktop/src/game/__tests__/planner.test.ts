import { describe, it, expect } from "vitest";
import { makePlan, estimateGoalMin, type PlanExam } from "../planner";
import { addDays } from "../engine";

const T0 = "2026-12-14"; // a Monday
const wk = (m: number) => [m, m, m, m, m, m, m];
const ex = (id: string, subject: string, inDays: number, goalH: number, done = 0, topics?: PlanExam["topics"]): PlanExam =>
  ({ id, subject, title: subject, day: addDays(T0, inDays), goalMin: goalH * 60, done, topics });
const total = (p: ReturnType<typeof makePlan>, id: string) => p.days.flatMap((d) => d.blocks).filter((b) => b.examId === id).reduce((a, b) => a + b.rounds, 0);
const show = (p: ReturnType<typeof makePlan>) => p.days.map((d) => `${d.key} cap${d.capRounds} ` + d.blocks.map((b) => `${b.subject}x${b.rounds}${b.kind[0]}${b.topics.length ? "[" + b.topics.join(",") + "]" : ""}`).join(" ")).join("\n");

describe("planner", () => {
  it("estimates goals", () => {
    expect(estimateGoalMin("medium", "okay")).toBe(360);
    expect(estimateGoalMin("large", "hard")).toBe(1080);
    expect(estimateGoalMin("small", "easy")).toBe(120);
    expect(estimateGoalMin("small", "okay", 8)).toBe(480);
  });

  it("spreads one exam over the days and keeps the eve light", () => {
    const p = makePlan({ today: T0, roundMin: 25, week: wk(120), off: [], exams: [ex("m", "Maths", 14, 10)] });
    console.log(show(p));
    expect(p.shortMin).toBe(0);
    expect(total(p, "m")).toBeGreaterThanOrEqual(24);
    const eve = p.days.find((d) => d.key === addDays(T0, 13))!;
    expect(eve.blocks).toEqual([expect.objectContaining({ kind: "eve", rounds: 1 })]);
    // no cramming: no study day has more than 3 rounds of it
    expect(Math.max(...p.days.map((d) => d.blocks.reduce((a, b) => a + b.rounds, 0)))).toBeLessThanOrEqual(3);
    // goal done by two days before
    const by = p.days.filter((d) => d.key <= addDays(T0, 12)).flatMap((d) => d.blocks).filter((b) => b.kind !== "eve").reduce((a, b) => a + b.rounds, 0);
    expect(by * 25).toBeGreaterThanOrEqual(600);
  });

  it("mixes subjects in an exam season and never goes over your time", () => {
    const p = makePlan({ today: T0, roundMin: 25, week: [120, 120, 120, 120, 60, 180, 0], off: [addDays(T0, 3)], exams: [ex("e", "English", 5, 4), ex("m", "Maths", 9, 15, 120), ex("p", "Physics", 13, 10)] });
    console.log(show(p));
    console.log(p.exams);
    for (const d of p.days) {
      expect(d.blocks.reduce((a, b) => a + b.rounds, 0)).toBeLessThanOrEqual(d.capRounds);
      expect(new Set(d.blocks.map((b) => b.subject)).size).toBeLessThanOrEqual(3);
    }
    expect(p.days.find((d) => d.key === addDays(T0, 3))!.blocks).toHaveLength(0);
    expect(p.days.find((d) => d.key === addDays(T0, 6))!.blocks).toHaveLength(0); // Sunday off
  });

  it("says honestly when it doesn't fit", () => {
    const p = makePlan({ today: T0, roundMin: 25, week: wk(120), off: [], exams: [ex("a", "Maths", 6, 15), ex("b", "Physics", 7, 15), ex("c", "Chemistry", 8, 15)] });
    console.log(show(p));
    console.log(p.shortMin, p.extraPerDayMin);
    expect(p.shortMin).toBeGreaterThan(0);
    expect(p.extraPerDayMin).toBeGreaterThan(0);
  });

  it("rotates topics, new ones first, shaky ones back sooner", () => {
    const topics = [{ name: "Algebra", conf: 3 as const }, { name: "Trig", conf: 1 as const }, { name: "Calculus", conf: 0 as const }, { name: "Stats", conf: 0 as const }];
    const p = makePlan({ today: T0, roundMin: 25, week: wk(120), off: [], exams: [ex("m", "Maths", 12, 6, 0, topics)] });
    console.log(show(p));
    const firsts = p.days.flatMap((d) => d.blocks).flatMap((b) => b.topics);
    expect(firsts.slice(0, 2)).toEqual(["Calculus", "Stats"]);
    expect(firsts.filter((t) => t === "Trig").length).toBeGreaterThan(firsts.filter((t) => t === "Algebra").length);
  });
});

describe("planner, a season that fits", () => {
  it("mixes 2 or 3 subjects most days", () => {
    const p = makePlan({ today: T0, roundMin: 25, week: [120, 120, 120, 120, 120, 150, 60], off: [], exams: [ex("e", "English", 10, 6), ex("m", "Maths", 16, 12), ex("p", "Physics", 20, 10), ex("c", "Chemistry", 24, 8)] });
    console.log(show(p));
    console.log(p.shortMin);
    expect(p.shortMin).toBe(0);
    const study = p.days.filter((d) => d.blocks.length);
    const mixed = study.filter((d) => new Set(d.blocks.map((b) => b.subject)).size >= 2).length;
    expect(mixed / study.length).toBeGreaterThan(0.6);
  });
});
