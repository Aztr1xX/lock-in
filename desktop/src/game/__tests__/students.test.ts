// What the update from the simulated students' feedback added (0.11.0): exams that fit your time, study
// before the last weeks, holidays marked ahead, corrected rounds, and dates that survive a flight.
import { afterEach, describe, expect, it } from "vitest";
import { DAY, MIN, addDays, dayKey, examDay, moveRound, replay, settle, freshLedger, recountExam, view } from "../engine";
import { daysOff, goalThatFits, goalsThatFit, planNow, usualWeek, weekThatFits } from "../planView";
import { estimateGoalMin, makePlan } from "../planner";
import { checkLedger, cleanChoice, cleanExam, freshSave, readSave } from "../save";
import { T } from "../tuning";
import type { Choice, Exam, RoundRecord } from "../types";

const BASE = new Date(2026, 11, 7, 9, 0).getTime(); // a Monday, 9 AM
let n = 0;
const round = (day: number, slot: number, subject: string, extra: Partial<RoundRecord> = {}): RoundRecord => {
  const d = new Date(BASE); d.setDate(d.getDate() + day);
  const start = d.getTime() + slot * 30 * MIN;
  return { id: `r${n++}`, start, end: start + 25 * MIN, planned: 25, focused: 25, subject, camera: false, ended: "done", deductions: [], ...extra };
};
const exam = (id: string, subject: string, inDays: number, goalMin: number, extra: Partial<Exam> = {}): Exam =>
  ({ id, subject, kind: "exam", title: subject, date: new Date(2026, 11, 7 + inDays).getTime(), goalMin, created: BASE - 200 * DAY, ...extra });
const holiday = (at: number, from: number, to: number): Choice => ({ id: `h${n++}`, at: BASE + at * DAY, kind: "holiday", from: dayKey(BASE + from * DAY), to: dayKey(BASE + to * DAY) });
/** Two study days in each of these weeks. */
const weeks = (...ws: number[]) => ws.flatMap((w) => [round(w * 7, 0, "Maths"), round(w * 7 + 2, 0, "Maths")]);
const at = (day: number) => BASE + day * DAY + 12 * 60 * MIN;

describe("an exam's day", () => {
  const zone = process.env.TZ;
  afterEach(() => { process.env.TZ = zone; });
  it("stays the same after a flight west or east", () => {
    process.env.TZ = "Africa/Johannesburg";
    const date = new Date(2027, 1, 10).getTime();
    for (const tz of ["Africa/Johannesburg", "America/Los_Angeles", "Pacific/Honolulu", "Asia/Tokyo", "Australia/Sydney", "Europe/London"]) {
      process.env.TZ = tz;
      expect(examDay(date), tz).toBe("2027-02-10");
    }
  });
});

describe("a holiday marked ahead", () => {
  it("lets the streak sleep, and it goes on afterwards", () => {
    const rounds = weeks(0, 1, 2, 5);
    const without = replay({ rounds, choices: [], exams: [] }, at(37));
    const g = replay({ rounds, choices: [holiday(16, 21, 34)], exams: [] }, at(37));
    expect(without.streak.weeks).toBe(1);
    expect(g.streak.weeks).toBe(4);
    const during = replay({ rounds, choices: [holiday(16, 21, 34)], exams: [] }, at(24));
    expect([during.streak.weeks, during.streak.asleep]).toEqual([3, true]);
  });
  it("doesn't cover a week you were mostly home, and studying on holiday still counts", () => {
    const g = replay({ rounds: weeks(0, 1, 3), choices: [holiday(9, 14, 16)], exams: [] }, at(24));
    expect(g.streak.weeks).toBe(1);
    const h = replay({ rounds: weeks(0, 1, 2, 3), choices: [holiday(9, 14, 20)], exams: [] }, at(24));
    expect(h.streak.weeks).toBe(4);
  });
  it("is never for today or the past, never overlaps, and is limited in a year", () => {
    const no = (cs: Choice[]) => replay({ rounds: weeks(0), choices: cs, exams: [] }, at(30)).rejected.length;
    expect(no([holiday(5, 5, 9)])).toBe(1);
    expect(no([holiday(5, 1, 9)])).toBe(1);
    expect(no([holiday(5, 9, 7)])).toBe(1);
    expect(no([holiday(5, 6, 9), holiday(5, 9, 12)])).toBe(1);
    expect(no([holiday(5, 6, 5 + T.holidayDaysAYear)])).toBe(0);
    expect(no([holiday(5, 6, 6 + T.holidayDaysAYear)])).toBe(1);
    expect(no([holiday(5, 6, 45), holiday(5, 60, 110)])).toBe(1);
  });
  it("can end early without giving back the days that were away", () => {
    const end: Choice = { id: "e", at: BASE + 27 * DAY, kind: "holidayEnd", from: dayKey(BASE + 21 * DAY) };
    const g = replay({ rounds: weeks(0, 1, 2), choices: [holiday(16, 21, 40), end], exams: [] }, at(28));
    expect(g.away).toEqual([{ from: dayKey(BASE + 21 * DAY), to: dayKey(BASE + 26 * DAY) }]);
    const cancel: Choice = { ...end, id: "e2", at: BASE + 18 * DAY };
    expect(replay({ rounds: weeks(0), choices: [holiday(16, 21, 40), cancel], exams: [] }, at(19)).away).toEqual([]);
  });
  it("keeps the plan off those days", () => {
    const e = exam("m", "Maths", 14, 600), g = replay({ rounds: [], choices: [holiday(0, 3, 6)], exams: [e] }, at(1));
    const pn = planNow(g, { exams: [e], rounds: [], settings: { roundMin: 25, goalMin: 120, planWeek: Array(7).fill(null), planOff: [] } })!;
    for (const d of [3, 4, 5, 6]) expect(pn.plan.days.find((x) => x.key === dayKey(BASE + d * DAY))!.blocks).toEqual([]);
    expect(daysOff(g, ["2027-01-01"])).toHaveLength(5);
  });
  it("is saved, checked, and missing from older saves without harm", () => {
    const g = settle(freshLedger(), [{ choice: holiday(0, 3, 6) }], []).ledger;
    expect(checkLedger(JSON.parse(JSON.stringify(g))).rules).toBe(3);
    expect(() => checkLedger({ ...g, away: [{ from: "2026-13-40", to: "x" }] })).toThrow();
    const { away: _, ...old } = g;
    expect(view(checkLedger(JSON.parse(JSON.stringify(old))) as typeof g, [], BASE).away).toEqual([]);
    expect(cleanChoice({ id: "a", at: BASE, kind: "holiday", from: "2026-02-31", to: "2026-03-02" })).toBeNull();
  });
});

describe("study before an exam's last weeks", () => {
  it("fills up to half the goal, and exams close by come first", () => {
    const far = exam("far", "Maths", 60, 600), near = exam("near", "Maths", 10, 60);
    const rs = Array.from({ length: 16 }, (_, i) => round(0, i, "Maths"));
    const g = replay({ rounds: rs, choices: [], exams: [far, near] }, at(1));
    const of = (id: string) => [...g.exams, ...g.jars].find((x) => x.exam.id === id)!.progress;
    expect(of("near")).toBe(60);
    expect(of("far")).toBe(300);
    expect(g.jars.map((x) => x.exam.id)).toEqual(["near"]);
  });
  it("is counted the same way when an exam moves", () => {
    const e = exam("e", "Maths", 60, 600), rs = Array.from({ length: 16 }, (_, i) => ({ ...round(0, i, "Maths"), paid: undefined }));
    expect(recountExam(freshLedger(), e, rs).exams.e.progress).toBe(300);
    expect(recountExam(freshLedger(), { ...e, date: e.date - 45 * DAY }, rs).exams.e.progress).toBe(400);
  });
  it("doesn't count before the exam was added", () => {
    const g = replay({ rounds: [round(0, 0, "Maths")], choices: [], exams: [exam("e", "Maths", 60, 600, { created: BASE + DAY })] }, at(1));
    expect(g.exams[0].progress).toBe(0);
  });
});

describe("quick quizzes", () => {
  it("have a goal of 45 minutes, however hard, up to an hour", () => {
    expect([estimateGoalMin("quiz", "easy"), estimateGoalMin("quiz", "okay"), estimateGoalMin("quiz", "hard")]).toEqual([45, 45, 60]);
  });
  it("give a share of a storm's rainbow, and don't hold up the path", () => {
    const grew = (goalMin: number) => { const rs = Array.from({ length: 6 }, (_, i) => round(0, i, "Maths")); const g = replay({ rounds: rs, choices: [], exams: [exam("q", "Maths", 2, goalMin)] }, at(1)); return rs.flatMap((r) => g.outcomes.get(r.id)!.exams).find((h) => h.beaten)!.grew; };
    expect(grew(45) / grew(120)).toBeCloseTo(45 / 120);
  });
});

describe("putting a round under another subject", () => {
  const exams = [exam("m", "Maths", 10, 600), exam("p", "Physics", 10, 60)];
  const play = (rs: RoundRecord[]) => { const s = settle(freshLedger(), rs.map((round) => ({ round })), exams); return { ledger: s.ledger, rounds: rs.map((r) => ({ ...r, paid: s.paid.get(r.id) })) }; };
  it("moves its minutes and nothing it earned", () => {
    const { ledger, rounds } = play([round(0, 0, "Maths"), round(0, 1, "Maths")]);
    const m = moveRound(ledger, rounds[1].id, "Physics", exams, rounds)!;
    expect(m.ledger.subjects).toEqual({ Maths: 25, Physics: 25 });
    expect(m.ledger.days[dayKey(BASE)]).toMatchObject({ min: 50, rounds: 2, subjects: { Maths: 25, Physics: 25 } });
    expect([m.ledger.exams.m.progress, m.ledger.exams.p.progress]).toEqual([25, 25]);
    expect(m.round.paid!.exams).toEqual({ p: 25 });
    for (const k of ["xp", "nectar", "totalMin", "level", "bank"] as const) expect(m.ledger[k]).toBe(ledger[k]);
    expect(ledger.subjects).toEqual({ Maths: 50 }); // the one given isn't changed
    checkLedger(JSON.parse(JSON.stringify(m.ledger)));
    // and back again
    const back = moveRound(m.ledger, rounds[1].id, "Maths", exams, [rounds[0], m.round])!;
    expect(back.ledger.subjects).toEqual({ Maths: 50 });
    expect(back.ledger.exams.m.progress).toBe(50);
    expect(back.ledger.lastStudied).toEqual(ledger.lastStudied);
  });
  it("never beats a storm by itself, and leaves one already beaten alone", () => {
    const { ledger, rounds } = play([round(0, 0, "Physics"), round(0, 1, "Physics"), round(0, 2, "Maths")]);
    const m = moveRound(ledger, rounds[2].id, "Physics", exams, rounds)!;
    expect(m.ledger.exams.p).toMatchObject({ progress: 59, beatenAt: null });
    const won = play([round(0, 0, "Physics"), round(0, 1, "Physics"), round(0, 2, "Physics")]);
    const w = moveRound(won.ledger, won.rounds[0].id, "Maths", exams, won.rounds)!;
    expect(w.ledger.exams.p).toEqual(won.ledger.exams.p);
    expect(w.ledger.nectar).toBe(won.ledger.nectar);
  });
  it("says no to a round that isn't there or is already in that subject", () => {
    const { ledger, rounds } = play([round(0, 0, "Maths")]);
    expect(moveRound(ledger, "nope", "Art", exams, rounds)).toBeNull();
    expect(moveRound(ledger, rounds[0].id, "Maths", exams, rounds)).toBeNull();
  });
});

describe("goals that fit your time", () => {
  const settings = { roundMin: 25, goalMin: 120, planWeek: Array(7).fill(null), planOff: [] };
  const light = [0, 1, 2, 3].flatMap((w) => [round(w * 7, 0, "Maths"), round(w * 7 + 2, 0, "Maths"), round(w * 7 + 2, 1, "Maths")]); // 75 min a week
  it("knows what you usually study, from finished weeks", () => {
    const g = replay({ rounds: light, choices: [], exams: [] }, at(28));
    expect(usualWeek(g)).toEqual([25, 0, 50, 0, 0, 0, 0]);
    expect(usualWeek(replay({ rounds: light.slice(0, 3), choices: [], exams: [] }, at(8)))).toBeNull();
    const fit = weekThatFits(g, Array(7).fill(120))!;
    expect(fit).toMatchObject({ week: [30, 0, 60, 0, 0, 0, 0], usualMin: 75 });
    expect(weekThatFits(g, [30, 0, 60, 0, 0, 0, 0])).toBeNull();
  });
  it("asks less of someone with little time, and the full amount of someone with enough", () => {
    const g = replay({ rounds: light, choices: [], exams: [] }, at(28)), data = { exams: [], rounds: light, settings };
    const small = goalThatFits(g, data, { subject: "Maths", day: addDays(g.today, 20), fullMin: 720 });
    expect(small.fits).toBe(false);
    expect(small.goalMin).toBeGreaterThanOrEqual(60);
    expect(small.goalMin).toBeLessThanOrEqual(300);
    const fresh = replay({ rounds: [], choices: [], exams: [] }, at(28));
    expect(goalThatFits(fresh, { ...data, rounds: [] }, { subject: "Maths", day: addDays(fresh.today, 20), fullMin: 720 })).toEqual({ goalMin: 720, fits: true });
  });
  it("lowers only the goals that don't fit, until they do", () => {
    const exams = [exam("a", "Maths", 8, 1200), exam("b", "Art", 12, 1200), exam("c", "Physics", 18, 120)];
    const g = replay({ rounds: [], choices: [], exams }, at(0)), data = { exams, rounds: [], settings: { ...settings, goalMin: 60 } };
    const lower = goalsThatFit(g, data);
    expect(lower.length).toBeGreaterThan(0);
    const next = exams.map((e) => ({ ...e, goalMin: lower.find((x) => x.id === e.id)?.goalMin ?? e.goalMin }));
    const pn = planNow(replay({ rounds: [], choices: [], exams: next }, at(0)), { ...data, exams: next })!;
    expect(pn.plan.shortMin).toBeLessThanOrEqual(60);
    for (const e of next) expect(e.goalMin).toBeGreaterThanOrEqual(60);
  });
});

describe("essays and projects", () => {
  it("are planned as work up to the day before, with no quizzes", () => {
    const p = makePlan({ today: "2026-12-07", roundMin: 25, week: Array(7).fill(60), off: [], exams: [{ id: "e", subject: "English", title: "Essay", day: "2026-12-14", goalMin: 200, done: 0, project: true }] });
    const kinds = new Set(p.days.flatMap((d) => d.blocks.map((b) => b.kind)));
    expect([...kinds]).toEqual(["work"]);
  });
  it("and everything new on an exam survives being saved", () => {
    const e = cleanExam({ ...exam("e", "Maths", 9, 60), kind: "project", size: "quiz", fullMin: 720, series: "abc" })!;
    expect(e).toMatchObject({ kind: "project", size: "quiz", fullMin: 720, series: "abc" });
    const s = freshSave(BASE);
    const back = readSave(JSON.parse(JSON.stringify({ ...s, exams: [e], settings: { ...s.settings, bigText: true, subjects: Array.from({ length: 30 }, (_, i) => `S${i}`) } })));
    expect(back.exams[0]).toEqual(e);
    expect(back.settings.bigText).toBe(true);
    expect(back.settings.subjects).toHaveLength(30);
  });
});

describe("today's plan", () => {
  it("drops the rounds of an exam you delete, and is empty on a day off", () => {
    const exams = [exam("m", "Maths", 10, 900), exam("p", "Physics", 12, 600)];
    const plan: Choice = { id: "pd", at: BASE - 60 * MIN, kind: "planDay", day: dayKey(BASE), blocks: exams.map((e) => ({ examId: e.id, subject: e.subject, rounds: 2, min: 50, kind: "review", topics: [] })) };
    const g = replay({ rounds: [], choices: [plan], exams }, BASE), settings = { roundMin: 25, goalMin: 120, planWeek: Array(7).fill(null), planOff: [] as string[] };
    expect(planNow(g, { exams, rounds: [], settings })!.today).toHaveLength(2);
    const less = replay({ rounds: [], choices: [plan], exams }, BASE);
    expect(planNow({ ...less, exams: less.exams.filter((x) => x.exam.id === "m") }, { exams: [exams[0]], rounds: [], settings })!.today.map((b) => b.subject)).toEqual(["Maths"]);
    expect(planNow(g, { exams, rounds: [], settings: { ...settings, planOff: [g.today] } })!.today).toEqual([]);
  });
});
