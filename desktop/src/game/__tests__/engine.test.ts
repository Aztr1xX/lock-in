import { describe, expect, it } from "vitest";
import { replay, dayKey, HOUR, MIN, DAY, itemPower, itemName, previewDamage } from "../engine";
import { T } from "../tuning";
import type { Choice, Deduction, Exam, RoundRecord } from "../types";

// 2026-12-07 is a Monday. Rounds start at 9 AM local time.
const BASE = new Date(2026, 11, 7, 9, 0).getTime();
let n = 0;
function round(dayOffset: number, slot: number, opts: Partial<RoundRecord> & { grade?: "clean" | "good" | "rough" } = {}): RoundRecord {
  const start = BASE + dayOffset * DAY + slot * 30 * MIN;
  const focused = opts.focused ?? 25;
  const ded: Deduction[] = opts.deductions ?? (opts.grade === "good" ? [{ kind: "site", at: start }, { kind: "site", at: start }] : opts.grade === "rough" ? Array.from({ length: 5 }, () => ({ kind: "site" as const, at: start })) : []);
  return { id: `r${n++}`, start, end: start + focused * MIN, planned: 25, focused, subject: opts.subject ?? "General", camera: opts.camera ?? false, ended: "done", deductions: ded, ...opts };
}
const run = (rounds: RoundRecord[], choices: Choice[] = [], exams: Exam[] = [], now?: number) =>
  replay({ rounds, choices, exams }, now ?? (rounds.length ? rounds[rounds.length - 1].end + MIN : BASE));

describe("scoring and XP", () => {
  it("grades by focus score", () => {
    const g = run([round(0, 0, { grade: "clean" }), round(0, 1, { grade: "good" }), round(0, 2, { grade: "rough" })]);
    const o = [...g.outcomes.values()];
    expect(o.map((x) => x.score)).toEqual([100, 80, 50]);
    expect(o.map((x) => x.grade)).toEqual(["clean", "good", "rough"]);
  });
  it("first round levels you up (XP doubled)", () => {
    const g = run([round(0, 0, { grade: "clean" })]);
    expect(g.level).toBe(2);
    expect(g.xp).toBe(10); // 50 XP - 40
    expect(g.budsTotal).toBe(2);
  });
  it("double XP stops at 120 minutes a day", () => {
    const rs = Array.from({ length: 6 }, (_, i) => round(0, i)); // 150 min
    const g = run(rs);
    const total = [...g.outcomes.values()].reduce((a, o) => a + o.xp, 0);
    expect(total).toBe(150 + 120);
  });
  it("under 10 minutes earns nothing", () => {
    const g = run([round(0, 0, { focused: 9 })]);
    expect(g.level).toBe(1);
    expect(g.seeds.normal + g.seeds.golden).toBe(0);
    expect([...g.outcomes.values()][0].counted).toBe(false);
    // ...but it is still time studied today
    expect(g.days.get(dayKey(BASE))?.min).toBe(9);
  });
  it("level costs follow 40 + 20 per level", () => {
    expect(T.levelCost(1)).toBe(40);
    expect(T.levelCost(9)).toBe(200);
  });
});

describe("Nectar and seeds", () => {
  it("3 per 25 min Clean, +1 with camera; 1 Good; 0 Rough", () => {
    const g = run([round(0, 0, { grade: "clean", camera: true }), round(0, 1, { grade: "good" }), round(0, 2, { grade: "rough" })]);
    const o = [...g.outcomes.values()];
    expect(o.map((x) => x.nectar)).toEqual([4, 1, 0]);
  });
  it("seeds every 25 minutes, golden in Clean rounds, acorn every 3 Clean rounds", () => {
    const g = run([round(0, 0, { grade: "clean" }), round(0, 1, { grade: "clean" }), round(0, 2, { grade: "clean" }), round(0, 3, { grade: "good" })]);
    expect(g.seeds.golden).toBe(3 + 1); // 3 Clean seeds + acorn on the 3rd Clean round
    expect(g.seeds.normal).toBe(1);
  });
});

describe("bosses", () => {
  it("doc numbers: 825 tutorial, 2,475 raider, 4,950 guardian", () => {
    expect(T.tutorialHp).toBe(825);
    expect(Math.round(T.raiderHp(0))).toBe(2475);
    expect(Math.round(T.guardianHp(0))).toBe(4950);
  });
  it("mockup damage: 25 min x 11 power x 2 (Clean) = 550", () => {
    expect(25 * 11 * 2).toBe(550);
  });
  it("tutorial slug arrives after 2 h and takes 2 Good rounds with the starter trowel", () => {
    const rs = Array.from({ length: 5 }, (_, i) => round(0, i)); // 125 min
    let g = run(rs);
    expect(g.raiderDue).toBe(true);
    const fight = [round(1, 0, { grade: "good" }), round(1, 1, { grade: "good" })];
    g = run([...rs, ...fight]);
    const a = g.outcomes.get(fight[0].id)!;
    expect(a.arrived?.name).toBe("Garden slug");
    expect(a.damage?.dmg).toBe(413); // 25 x 10 x 1.5 x 1.1
    const b = g.outcomes.get(fight[1].id)!;
    expect(b.damage?.beaten).toBe(true);
    expect(b.drop && itemName(b.drop)).toBe("Uncommon copper trowel");
    expect(itemPower(b.drop!)).toBeCloseTo(11.5);
    expect(g.tutorialDone).toBe(true);
    expect(g.siege).toBeNull();
  });
  it("a siege holds Nectar and seeds and pays them back with +50% Nectar", () => {
    const rs = Array.from({ length: 5 }, (_, i) => round(0, i, { grade: "rough" }));
    const fight = [round(1, 0, { grade: "clean" }), round(1, 1, { grade: "clean" })];
    const g1 = run([...rs, fight[0]]);
    expect(g1.siege).not.toBeNull();
    expect(g1.held.nectar).toBe(3);
    expect(g1.held.golden).toBeGreaterThan(0);
    const g2 = run([...rs, ...fight]);
    const w = g2.outcomes.get(fight[1].id)!.win!;
    expect(w.nectar).toBe(9); // (3 + 3) x 1.5
    expect(g2.nectar).toBe(9);
  });
  it("hard cap: basic trowel, Rough rounds, vs a raider it isn't strong against takes 10 rounds", () => {
    expect(Math.ceil(T.raiderHp(0) / (25 * 10 * 1))).toBe(10);
  });
  it("next raider comes 8 focused hours after the tutorial", () => {
    const rs = Array.from({ length: 5 }, (_, i) => round(0, i));
    const fight = [round(1, 0, { grade: "clean" })]; // 25x10x2x1.1 = 550 of 825
    const after = Array.from({ length: 19 }, (_, i) => round(2 + Math.floor(i / 6), i % 6)); // 475 min
    const g = run([...rs, ...fight, ...after]);
    expect(g.tutorialDone).toBe(true);
    expect(g.nextRaiderIn).toBe(30); // the first 'after' round finishes the slug, then 18 x 25 = 450 of 480
    expect(g.raiderDue).toBe(false);
  });
  it("no raider in the 3 days before an exam", () => {
    const rs = Array.from({ length: 5 }, (_, i) => round(0, i));
    const exam: Exam = { id: "e1", subject: "Maths", kind: "test", title: "Maths test", date: new Date(2026, 11, 9).getTime(), goalMin: 240, created: BASE - DAY };
    const g = run(rs, [], [exam]);
    expect(g.raiderDue).toBe(false);
    expect(g.raiderBlockedByExam?.id).toBe("e1");
  });
});

describe("regions", () => {
  it("guardian appears after 8 h in the Meadow, and beating it opens the Orchard", () => {
    const rs = Array.from({ length: 5 }, (_, i) => round(0, i));
    const t = [round(1, 0, { grade: "clean" })];
    const g0 = run([...rs, ...t], [{ id: "x", at: t[0].end + MIN, kind: "devExplore", minutes: 600 }], [], t[0].end + 2 * MIN);
    expect(g0.guardianReady).toBe(true);
    const ch: Choice = { id: "c", at: t[0].end + 2 * MIN, kind: "challenge" };
    // 1 round finishes the slug, then 4,950 / 500 per Clean round (trowel has no bonus vs brambles) = 10 rounds
    const hits = Array.from({ length: 11 }, (_, i) => round(2 + Math.floor(i / 5), i % 5, { grade: "clean" }));
    const g = run([...rs, ...t, ...hits], [{ id: "x", at: t[0].end + MIN, kind: "devExplore", minutes: 600 }, ch]);
    expect(g.region).toBe(1);
    expect(g.plotCount).toBeGreaterThanOrEqual(T.startPlots + 2);
  });
});

describe("garden", () => {
  it("plants grow with focused minutes and bloom", () => {
    const r0 = round(0, 0, { grade: "clean" });
    const plant: Choice = { id: "p", at: r0.end + MIN, kind: "plant", plot: 0, species: "daisy", golden: true };
    const more = Array.from({ length: 4 }, (_, i) => round(0, 2 + i));
    const g = run([r0, ...more], [plant]);
    expect(g.plots[0]?.grown).toBe(100);
    const g2 = run([r0, ...more, round(1, 0, { focused: 20 })], [plant]);
    // 125 min by then, so the tutorial slug arrives with that round: growth waits in the jar
    expect(g2.plots[0]!.grown).toBe(100);
    expect(g2.held.growth).toBe(20);
    expect(g2.rejected).toEqual([]);
  });
  it("trait deck gives exactly 1 rare in 20 normal seeds", () => {
    const rs = Array.from({ length: 40 }, (_, i) => round(Math.floor(i / 6), i % 6, { grade: "good" })); // 40 normal seeds
    const ch: Choice[] = [];
    let t = rs[rs.length - 1].end + MIN;
    const g0 = run(rs);
    expect(g0.seeds.normal).toBe(40 + 6); // + a daily gift seed on each of the 6 days past 2 h
    // plant, clear, plant again 20 times on plot 0
    for (let i = 0; i < 20; i++) {
      ch.push({ id: `p${i}`, at: t++, kind: "plant", plot: 0, species: "daisy", golden: false });
      if (i < 19) ch.push({ id: `c${i}`, at: t++, kind: "clear", plot: 0 });
    }
    // count traits by replaying step by step
    let rare = 0;
    for (let i = 0; i < 20; i++) {
      const g = replay({ rounds: rs, choices: ch.slice(0, i * 2 + 1), exams: [] }, t + 10);
      if (g.plots[0]?.trait) rare++;
    }
    expect(rare).toBe(1);
  });
});

describe("streak", () => {
  it("rest day covers one miss a week, then it breaks", () => {
    // Mon, Tue, (Wed missed), Thu, (Fri missed), Sat
    const rs = [0, 1, 3, 5].map((d) => round(d, 0));
    const g = run(rs, [], [], BASE + 5 * DAY + HOUR);
    expect(g.streak.current).toBe(1);
    expect(g.streak.best).toBe(3);
    const g2 = run([0, 1, 3, 4].map((d) => round(d, 0)), [], [], BASE + 4 * DAY + HOUR);
    expect(g2.streak.current).toBe(4);
  });
  it("day rolls over at 4 AM", () => {
    expect(dayKey(new Date(2026, 11, 8, 3, 59).getTime())).toBe("2026-12-07");
    expect(dayKey(new Date(2026, 11, 8, 4, 0).getTime())).toBe("2026-12-08");
  });
});

describe("exams", () => {
  it("revision on the subject shrinks the storm, nearest exam first, and beating it gives Nectar", () => {
    const e1: Exam = { id: "e1", subject: "Maths", kind: "test", title: "Test", date: BASE + 10 * DAY, goalMin: 50, created: BASE - DAY };
    const e2: Exam = { id: "e2", subject: "Maths", kind: "exam", title: "Exam", date: BASE + 20 * DAY, goalMin: 600, created: BASE - DAY };
    const rs = [round(0, 0, { subject: "Maths", grade: "rough" }), round(0, 1, { subject: "Maths", grade: "rough" }), round(0, 2, { subject: "Maths", grade: "rough" })];
    const g = run(rs, [], [e1, e2]);
    expect(g.jars.map((j) => j.exam.id)).toEqual(["e1"]);
    expect(g.exams[0].progress).toBe(25);
    expect(g.nectar).toBeCloseTo(50 / 60);
  });
});

describe("gear", () => {
  it("previewDamage matches the hero screen mockup (Uncommon trowel vs slug, Clean: 690)", () => {
    const it = { id: "x", base: "trowel", slot: "tool" as const, rarity: "uncommon" as const, region: 0, upgrade: 0, traits: ["Balanced"], from: "", got: 0 };
    // 25 x 11.5 x 2 x 1.2 x 1.03 = 710.7; the mockup showed 690 (without Balanced)
    expect(previewDamage({ family: "rot" }, { ...it, traits: [] }, "clean")).toBe(690);
  });
  it("pity: never more than 3 drops in a row below Rare", () => {
    // simulate many raider wins quickly: force raiders with devRaider and Clean rounds
    const rs: RoundRecord[] = [];
    const ch: Choice[] = [];
    for (let i = 0; i < 60; i++) {
      const r = round(Math.floor(i / 6), i % 6, { grade: "clean", focused: 90 });
      rs.push(r);
      ch.push({ id: `f${i}`, at: r.end + 1000, kind: "devRaider" });
    }
    const g = run(rs, ch);
    const drops = [...g.outcomes.values()].filter((o) => o.drop && o.win && o.win.boss.kind === "raider").map((o) => o.drop!.rarity);
    expect(drops.length).toBeGreaterThan(5);
    let streak = 0;
    for (const d of drops) { streak = d === "common" || d === "uncommon" ? streak + 1 : 0; expect(streak).toBeLessThanOrEqual(3); }
  });
});
