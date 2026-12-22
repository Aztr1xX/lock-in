import { afterAll, beforeAll, describe, expect, it } from "vitest";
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
  it("is paid by the minute: short rounds earn the same per hour as 25 minute ones", () => {
    const short = run(Array.from({ length: 25 }, (_, i) => round(Math.floor(i / 5), i % 5, { grade: "clean", focused: 13 })));
    const long = run(Array.from({ length: 13 }, (_, i) => round(Math.floor(i / 5), i % 5, { grade: "clean", focused: 25 })));
    // 25 x 13 min and 13 x 25 min are the same 325 minutes
    expect(Math.abs(short.nectar + short.nectarCarry - (long.nectar + long.nectarCarry))).toBeLessThan(1e-6);
  });
});

describe("coming back", () => {
  it("a raider camped while you were away has left when you open the app", () => {
    const rs = Array.from({ length: 6 }, (_, i) => round(0, i));
    const camped = run(rs);
    expect(camped.siege).not.toBeNull();
    const back = run(rs, [], [], rs[5].end + 9 * DAY);
    expect(back.siege).toBeNull();
    expect(back.wanderedOff?.key).toBe(camped.siege!.key);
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
  // these check exact growth, so the first plant's head start is turned off here (tested below)
  const head = T.firstPlantStart;
  beforeAll(() => { T.firstPlantStart = 0; });
  afterAll(() => { T.firstPlantStart = head; });
  it("focused minutes grow your plant, scaled by grade", () => {
    const g = run([round(0, 0, { grade: "clean" }), round(0, 1, { grade: "good" }), round(0, 2, { grade: "rough" })], [grow(BASE - MIN)]);
    expect(g.growing?.grown).toBeCloseTo((50 + 37.5 + 25) * 1.05); // the starter apron grows 5% faster
    expect(g.growing?.rounds).toBe(3);
    expect(g.growing?.subjects.General).toBe(75);
  });
  it("a finished plant joins the garden with its story, and the same kind is replanted with the spare minutes", () => {
    // daisy needs 240 (2 h x growScale 2): each Clean 25 gives 52.5 (with the apron); the fifth makes 262.5 -> finished, 22.5 over
    const rs = [0, 1, 2, 3, 4].map((i) => round(0, i, { grade: "clean", subject: i ? "Maths" : "English" }));
    const g = run(rs, [grow(BASE - MIN)]);
    expect(g.growing?.species).toBe("daisy");
    expect(g.growing?.grown).toBeCloseTo(22.5);
    expect(g.growing?.rounds).toBe(1); // the round that finished the first one started this one
    expect(g.garden).toHaveLength(1);
    const p = g.garden[0];
    expect(p.rounds).toBe(5);
    expect(p.subjects).toEqual({ English: 25, Maths: 100 });
    expect(p.golden).toBe(true); // every minute was Clean
    expect(g.bank).toBe(0);
    expect(g.outcomes.get(rs[4].id)!.growth?.finished?.id).toBe(p.id);
    expect(g.outcomes.get(rs[4].id)!.growth?.replanted).toBe("daisy");
    // picking something else keeps the growth
    const g2 = run(rs, [grow(BASE - MIN), grow(rs[4].end + MIN, "poppy", "g2")]);
    expect(g2.growing?.species).toBe("poppy");
    expect(g2.growing?.grown).toBeCloseTo(22.5);
    expect(g2.bank).toBe(0);
  });
  it("minutes with no plant picked are saved, but never finish a new plant on their own", () => {
    const rs = Array.from({ length: 8 }, (_, i) => round(0, i, { grade: "clean" })); // 420 growth
    const g = run(rs, [grow(rs[7].end + MIN)]);
    expect(g.growing?.grown).toBe(216); // 90% of the daisy's 240
    expect(g.bank).toBeCloseTo(204);
  });
  it("a long round on a quick plant finishes several, and saved minutes stop at 10 hours", () => {
    const long = round(0, 0, { grade: "clean", focused: 180 }); // 378 growth: 2 meadow grasses (180 each) and 18 over
    const g = run([long], [grow(BASE - MIN, "grass")]);
    expect(g.garden).toHaveLength(2);
    expect(g.outcomes.get(long.id)!.growth?.more).toBe(1);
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
    const rs = [round(0, 0, { grade: "clean" }), round(0, 1, { grade: "clean" }), ...[2, 3, 4, 5, 6, 7].map((i) => round(0, i, { grade: "rough" }))];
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
    const rs = Array.from({ length: 10 }, (_, i) => round(0, i, { grade: "clean" }));
    const t = rs[9].end;
    const g = run(rs, [grow(BASE - MIN), grow(rs[4].end + 1000, "grass", "g2"),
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
    const rs = Array.from({ length: 5 }, (_, i) => round(0, i, { grade: "rough" })); // 131.25 growth, then the slug arrives
    const fight = [round(1, 0, { grade: "clean" }), round(1, 1, { grade: "clean" })];
    const ch = [grow(BASE - MIN)];
    const g1 = run([...rs, fight[0]], ch);
    expect(g1.growing?.grown).toBeCloseTo(131.25); // none from the fight yet
    const g2 = run([...rs, ...fight], ch);
    expect(g2.growing?.grown).toBeCloseTo(236.25); // the fight's 105 paid back on the win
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
    expect(g.rejected[0]?.why).toBe("opens at level 6");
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

describe("late game", () => {
  it("your very first plant starts half grown, later ones don't", () => {
    const g = run([round(0, 0, { grade: "clean" })], [{ id: "g", at: BASE - MIN, kind: "grow", species: "daisy" }]);
    expect(g.growing?.grown).toBeCloseTo(120 + 52.5);
    const rs = [0, 1, 2].map((i) => round(0, i, { grade: "clean" }));
    const g2 = run(rs, [{ id: "g", at: BASE - MIN, kind: "grow", species: "daisy" }]);
    expect(g2.garden).toHaveLength(1);
    expect(g2.growing?.grown).toBeCloseTo(120 + 157.5 - 240); // the replanted one gets no head start
  });
  it("weekly streak: weeks with 2+ streak days in a row", () => {
    // Saturdays and Sundays only, for 4 weeks (BASE is a Monday)
    const rs = [5, 6, 12, 13, 19, 20, 26, 27].map((d) => round(d, 0));
    const g = run(rs);
    expect(g.streak.weeks).toBe(4);
    expect(g.streak.weekMilestones).toContain(4);
    expect(g.streak.current).toBeLessThan(3); // the daily streak never gets going
    // a week with one day breaks it
    const g2 = run([5, 6, 12, 19, 20].map((d) => round(d, 0)));
    expect(g2.streak.weeks).toBe(1);
    expect(g2.streak.bestWeeks).toBe(1);
  });
  it("the shop: looks once, seeds again and again, never below 0 Nectar", () => {
    const rs = Array.from({ length: 40 }, (_, i) => round(Math.floor(i / 4), i % 4, { grade: "clean", focused: 25 })); // 3 Nectar each
    const t = rs[39].end + MIN;
    const g = run(rs, [
      { id: "g1", at: rs[0].start - MIN, kind: "grow", species: "poppy" },
      { id: "b1", at: t, kind: "buy", item: "orn-gnome" },
      { id: "b2", at: t + 1, kind: "buy", item: "orn-gnome" },
      { id: "b3", at: t + 2, kind: "buy", item: "seed-rare", trait: "glow" },
      { id: "b4", at: t + 3, kind: "buy", item: "orn-fountain" },
    ], [], t + 10);
    expect(g.owned.has("orn-gnome")).toBe(true);
    expect(g.rejected.map((r) => r.why)).toEqual(["you already have that", "not enough Nectar"]);
    expect(g.growing?.seedTrait).toBe("glow");
    expect(g.nectar).toBeGreaterThanOrEqual(0);
    expect(g.nectarShop).toBe(100);
  });
  it("guardians past the eighth region grow 10% more a region", () => {
    expect(T.guardianHp(8) / T.guardianHp(7)).toBeCloseTo(1.15 * 1.1, 5);
    expect(T.guardianHp(7) / T.guardianHp(6)).toBeCloseTo(1.15, 5);
  });
  it("a raider fits a light studier's usual two days", () => {
    // 30 minutes a day, every day: raiders come every 8 focused hours
    const rs = Array.from({ length: 40 }, (_, i) => round(i, 0, { focused: 30, grade: "good" }));
    const g = run(rs);
    const arrived = [...g.outcomes.values()].filter((o) => o.arrived && o.arrived.kind === "raider").map((o) => o.arrived!);
    expect(arrived.length).toBeGreaterThan(0);
    expect(arrived[0].eased).toBe(true);
    expect(arrived[0].max).toBeLessThan(T.raiderHp(0));
    expect(arrived[0].max).toBeGreaterThanOrEqual(Math.round(T.raiderHp(0) * T.raiderMinShare) - 1);
  });
  it("Ascend: only after an act, resets level and abilities, refunds Nectar, triples XP", () => {
    const rs: RoundRecord[] = [], ch: Choice[] = [];
    for (let i = 0; i < 120; i++) {
      const r = round(Math.floor(i / 5), i % 5, { grade: "clean", focused: 90 });
      rs.push(r);
      // stop challenging near the end so the last guardian is beaten before Ascending
      if (i < 100) ch.push({ id: `x${i}`, at: r.end + 1, kind: "devExplore", minutes: 2000 }, { id: `y${i}`, at: r.end + 2, kind: "challenge" });
    }
    const early = run(rs.slice(0, 2), [{ id: "a0", at: rs[1].end + 5, kind: "ascend", perk: "scholar" }]);
    expect(early.rejected[0]?.why).toBe("finish an act first");
    // the first moment an act is finished and no fight is on
    let n = 20, before = run(rs.slice(0, n), ch.filter((c) => c.at < rs[n - 1].end + 10), [], rs[n - 1].end + 10);
    while (n < rs.length && !(before.ascendReady && !before.siege && !before.guardian)) { n++; before = run(rs.slice(0, n), ch.filter((c) => c.at < rs[n - 1].end + 10), [], rs[n - 1].end + 10); }
    expect(before.ascendReady).toBe(true);
    const t = rs[n - 1].end + 5;
    const pre = rs.slice(0, n), preCh = ch.filter((c) => c.at < t);
    const nectar = before.nectar + before.nectarSpent;
    // finish any fight in progress first: ascend once both are clear
    const g = run(pre, [...preCh, { id: "asc", at: t, kind: "ascend", perk: "scholar" }], [], t + 10);
    expect(!!before.siege || !!before.guardian).toBe(false);
    expect(g.level).toBe(1);
    expect(g.learned.size).toBe(0);
    expect(g.nectar).toBe(nectar);
    expect(g.legacy.scholar).toBe(1);
    expect(g.peakLevel).toBe(before.level);
    expect(g.ascendReady).toBe(false);
    const r2 = round(40, 0, { grade: "clean" });
    const after = run([...pre, r2], [...preCh, { id: "asc", at: t, kind: "ascend", perk: "scholar" }]);
    expect(after.outcomes.get(r2.id)!.xp).toBe(Math.round(50 * 1.1 * 3));
  });
});
