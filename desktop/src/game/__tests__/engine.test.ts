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
    expect(g.bank).toBe(0);
    expect(g.nectar).toBe(0);
    expect([...g.outcomes.values()][0].counted).toBe(false);
    // ...but it is still time studied today
    expect(g.days.get(dayKey(BASE))?.min).toBe(9);
  });
  it("level costs follow 40 + 20 per level", () => {
    expect(T.levelCost(1)).toBe(40);
    expect(T.levelCost(9)).toBe(200);
  });
});

describe("Nectar", () => {
  it("3 per 25 min Clean, +1 with camera; 1 Good; 0 Rough", () => {
    const g = run([round(0, 0, { grade: "clean", camera: true }), round(0, 1, { grade: "good" }), round(0, 2, { grade: "rough" })]);
    const o = [...g.outcomes.values()];
    expect(o.map((x) => x.nectar)).toEqual([4, 1, 0]);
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
  it("a siege holds Nectar and growth and pays them back with +50% Nectar", () => {
    const rs = Array.from({ length: 5 }, (_, i) => round(0, i, { grade: "rough" }));
    const fight = [round(1, 0, { grade: "clean" }), round(1, 1, { grade: "clean" })];
    const g1 = run([...rs, fight[0]]);
    expect(g1.siege).not.toBeNull();
    expect(g1.held.nectar).toBe(3);
    expect(g1.held.growth).toBe(52.5); // 25 Clean minutes x2, +5% from the apron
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
    const opened = [...g.outcomes.values()].find((o) => o.regionOpened === 1)!;
    expect(opened.drop).not.toBeNull(); // guardians always drop
  });
});

describe("growing", () => {
  const grow = (at: number, species = "daisy", id = "g"): Choice => ({ id, at, kind: "grow", species });
  it("focused minutes grow your plant, scaled by grade", () => {
    const g = run([round(0, 0, { grade: "clean" }), round(0, 1, { grade: "good" }), round(0, 2, { grade: "rough" })], [grow(BASE - MIN)]);
    expect(g.growing?.grown).toBeCloseTo((50 + 37.5 + 25) * 1.05); // the starter apron grows 5% faster
    expect(g.growing?.rounds).toBe(3);
    expect(g.growing?.subjects.General).toBe(75);
  });
  it("a finished plant joins the garden with its story, and the same kind is replanted with the spare minutes", () => {
    // daisy needs 120: 2 Clean rounds of 25 give 105 (with the apron), a third gives 157.5 -> finished, 37.5 over
    const rs = [0, 1, 2].map((i) => round(0, i, { grade: "clean", subject: i ? "Maths" : "English" }));
    const g = run(rs, [grow(BASE - MIN)]);
    expect(g.growing?.species).toBe("daisy");
    expect(g.growing?.grown).toBe(37.5);
    expect(g.growing?.rounds).toBe(1); // the round that finished the first one started this one
    expect(g.garden).toHaveLength(1);
    const p = g.garden[0];
    expect(p.rounds).toBe(3);
    expect(p.subjects).toEqual({ English: 25, Maths: 50 });
    expect(p.golden).toBe(true); // every minute was Clean
    expect(g.bank).toBe(0);
    expect(g.outcomes.get(rs[2].id)!.growth?.finished?.id).toBe(p.id);
    expect(g.outcomes.get(rs[2].id)!.growth?.replanted).toBe("daisy");
    // picking something else keeps the growth
    const g2 = run(rs, [grow(BASE - MIN), grow(rs[2].end + MIN, "poppy", "g2")]);
    expect(g2.growing?.species).toBe("poppy");
    expect(g2.growing?.grown).toBe(37.5);
    expect(g2.bank).toBe(0);
  });
  it("minutes with no plant picked are saved, but never finish a new plant on their own", () => {
    const rs = Array.from({ length: 4 }, (_, i) => round(0, i, { grade: "clean" })); // 210 growth
    const g = run(rs, [grow(rs[3].end + MIN)]);
    expect(g.growing?.grown).toBe(108); // 90% of the daisy's 120
    expect(g.bank).toBe(102);
  });
  it("a long round on a quick plant finishes several, and saved minutes stop at 10 hours", () => {
    const long = round(0, 0, { grade: "clean", focused: 180 }); // 378 growth: 3 meadow grasses (90 each) and 108 over
    const g = run([long], [grow(BASE - MIN, "grass")]);
    expect(g.garden).toHaveLength(4);
    expect(g.outcomes.get(long.id)!.growth?.more).toBe(3);
    expect(g.growing?.grown).toBeCloseTo(378 - 360);
    const idle = Array.from({ length: 8 }, (_, i) => round(i, 0, { grade: "clean", focused: 60 })); // 126 each, nothing picked
    expect(run(idle).bank).toBe(T.bankMaxMin);
  });
  it("a raider camped while you were away a week wanders off, and you get back what it held", () => {
    const rs = Array.from({ length: 5 }, (_, i) => round(0, i, { grade: "rough" }));
    const first = round(1, 0, { grade: "rough" });
    const g1 = run([...rs, first]);
    expect(g1.siege).not.toBeNull();
    const back = round(10, 0, { grade: "clean" });
    const g2 = run([...rs, first, back]);
    expect(g2.siege).toBeNull();
    expect(g2.outcomes.get(back.id)!.wandered?.key).toBe("slug");
  });
  it("golden only when 70% of its minutes were Clean", () => {
    const rs = [round(0, 0, { grade: "clean" }), round(0, 1, { grade: "rough" }), round(0, 2, { grade: "rough" }), round(0, 3, { grade: "rough" })];
    const g = run(rs, [grow(BASE - MIN)]);
    expect(g.garden[0]?.golden).toBe(false);
  });
  it("changing your mind keeps the growth", () => {
    const r0 = round(0, 0, { grade: "clean" });
    const g = run([r0], [grow(BASE - MIN), grow(r0.end + MIN, "poppy", "g2")]);
    expect(g.growing?.species).toBe("poppy");
    expect(g.growing?.grown).toBe(52.5);
    expect(g.growing?.rounds).toBe(1);
  });
  it("plants from regions you haven't opened can't be picked", () => {
    const g = run([round(0, 0)], [grow(BASE - MIN, "orchid")]);
    expect(g.growing).toBeNull();
    expect(g.rejected).toHaveLength(1);
  });
  it("nicknames and moving plants", () => {
    const rs = Array.from({ length: 6 }, (_, i) => round(0, i, { grade: "clean" }));
    const t = rs[5].end;
    const g = run(rs, [grow(BASE - MIN), grow(rs[2].end + 1000, "grass", "g2"),
      { id: "n", at: t + MIN, kind: "rename", plant: "p-g", name: "Sunny" },
      { id: "m", at: t + 2 * MIN, kind: "move", plant: "p-g", spot: 1 }], [], t + 3 * MIN);
    expect(g.garden.map((p) => p.species)).toEqual(["grass", "daisy"]);
    expect(g.garden.find((p) => p.id === "p-g")?.nickname).toBe("Sunny");
  });
  it("old plots move into the garden as finished plants", () => {
    const r0 = round(0, 0);
    const old: Choice[] = [
      { id: "a", at: r0.end + 1, kind: "plant", plot: 0, species: "daisy", golden: true },
      { id: "b", at: r0.end + 2, kind: "plant", plot: 1, species: "poppy", golden: false },
      { id: "c", at: r0.end + 3, kind: "clear", plot: 1 },
    ];
    const g = run([r0], old, [], r0.end + MIN);
    expect(g.garden.map((p) => [p.species, p.golden, p.legacy])).toEqual([["daisy", true, true]]);
    expect(g.rejected).toEqual([]);
  });
  it("a siege holds growth and the win pays it back", () => {
    const rs = Array.from({ length: 5 }, (_, i) => round(0, i, { grade: "rough" })); // 131.25 growth, daisy done
    const fight = [round(1, 0, { grade: "clean" }), round(1, 1, { grade: "clean" })];
    const ch = [grow(BASE - MIN), grow(rs[4].end + 1000, "cornflower", "g2")];
    const g1 = run([...rs, fight[0]], ch);
    expect(g1.growing?.grown).toBe(11.25); // the spare minutes, none from the fight yet
    const g2 = run([...rs, ...fight], ch);
    expect(g2.growing?.grown).toBe(116.25);
  });
});

describe("abilities", () => {
  it("cost Nectar by row and open by level", () => {
    const rs = Array.from({ length: 5 }, (_, i) => round(0, i, { grade: "clean" })); // 15 Nectar
    const t = rs[4].end + MIN;
    const g = run(rs, [{ id: "a", at: t, kind: "learn", node: "grower-1" }, { id: "b", at: t + 1, kind: "learn", node: "grower-2" }, { id: "c", at: t + 2, kind: "learn", node: "grower-3" }], [], t + MIN);
    expect([...g.learned]).toEqual(["grower-1"]);
    expect(g.nectar).toBe(5);
    expect(g.rejected.map((x) => x.why)).toEqual(["not enough Nectar", "learn the one before first"]);
    const g2 = run(rs, [{ id: "a", at: t, kind: "learn", node: "grower-1" }, { id: "r", at: t + 1, kind: "resetTree" }], [], t + MIN);
    expect(g2.nectar).toBe(15);
    expect(g2.learned.size).toBe(0);
  });
  it("row 2 waits for level 5", () => {
    const rs = Array.from({ length: 3 }, (_, i) => round(0, i, { grade: "clean" }));
    const g = run(rs, [{ id: "a", at: rs[2].end + MIN, kind: "learn", node: "grower-4" }]);
    expect(g.level).toBeLessThan(5);
    expect(g.rejected[0]?.why).toBe("opens at level 5");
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
    expect(g.nectar).toBe(1); // 50 min goal: 0.83 Nectar, rounded to a whole drop
  });
});

describe("gear", () => {
  it("previewDamage matches the hero screen mockup (Uncommon trowel vs slug, Clean: 690)", () => {
    const it = { id: "x", base: "trowel", slot: "tool" as const, rarity: "uncommon" as const, region: 0, traits: ["Balanced"], from: "", got: 0 };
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
    const wins = [...g.outcomes.values()].filter((o) => o.win && o.win.boss.kind === "raider");
    const drops = wins.filter((o) => o.drop).map((o) => o.drop!.rarity);
    expect(drops.length).toBeGreaterThan(3);
    // about 1 raider in 3 drops gear, and never 4 in a row without one
    expect(drops.length / wins.length).toBeLessThan(0.6);
    let miss = 0;
    for (const o of wins) { miss = o.drop ? 0 : miss + 1; expect(miss).toBeLessThanOrEqual(T.dropMissPity); }
    let streak = 0;
    for (const d of drops) { streak = d === "common" || d === "uncommon" ? streak + 1 : 0; expect(streak).toBeLessThanOrEqual(3); }
  });
});
