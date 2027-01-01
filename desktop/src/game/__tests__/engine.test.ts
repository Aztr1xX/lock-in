import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { replay, settle, view, freshLedger, dayKey, gradeOf, nectarRate, resultWord, itemPower, itemName, itemPerk, speciesOf, unlockedSpecies, HOUR, MIN, DAY } from "../engine";
import { T } from "../tuning";
import { PAIRS, REGIONS } from "../content";
import { FIRST_GIFT } from "../extras";
import { colourFor, floraOf } from "../../art/floraData";
import type { Choice, Deduction, Exam, RoundRecord } from "../types";

// 2026-12-07 is a Monday. Rounds start at 9 AM local time.
const BASE = new Date(2026, 11, 7, 9, 0).getTime();
let n = 0;
type Opts = Partial<RoundRecord> & { grade?: "clean" | "good" };
function round(day: number, slot: number, { grade = "good", ...o }: Opts = {}): RoundRecord {
  const start = BASE + day * DAY + slot * 30 * MIN, focused = o.focused ?? 25;
  return { id: `r${n++}`, start, end: start + focused * MIN, planned: 25, focused, subject: "General", camera: false, guarded: grade === "clean" || undefined, ended: "done", deductions: [], ...o };
}
const many = (count: number, o: Opts = {}, perDay = 5, from = 0) => Array.from({ length: count }, (_, i) => round(from + Math.floor(i / perDay), i % perDay, o));
const run = (rounds: RoundRecord[], choices: Choice[] = [], exams: Exam[] = [], now?: number) =>
  replay({ rounds, choices, exams }, now ?? (rounds.length ? rounds[rounds.length - 1].end + MIN : BASE));
const flags = (k: number, kind: Deduction["kind"] = "site"): Deduction[] => Array.from({ length: k }, (_, i) => ({ kind, at: BASE + i }));
const grow = (at: number, species = "daisy", id = "g"): Choice => ({ id, at, kind: "grow", species });
const after = (r: RoundRecord, ms = 1000) => r.end + ms;
/** Gets the first pest out of the way: 2 long days, too early for it, then the fight. */
const past = () => {
  const rs = [...many(28, {}, 14), ...many(3, { grade: "clean" }, 5, 7)];
  return { rs, day: 9, end: rs[rs.length - 1] };
};
/** A Dev step along the path, or a pest for the next round. */
const walk = (at: number, minutes: number, id = `x${n++}`): Choice => ({ id, at, kind: "devExplore", minutes });
const pest = (at: number): Choice => ({ id: `x${n++}`, at, kind: "devRaider" });

describe("scoring", () => {
  it("every counted round is Good, and Clean needs a tool on and at most one flag", () => {
    const g = (o: Partial<RoundRecord>) => gradeOf(round(0, 0, o));
    expect(g({})).toBe("good");
    expect(g({ deductions: flags(9) })).toBe("good");
    expect(g({ guarded: true })).toBe("clean");
    expect(g({ camera: true, deductions: flags(1, "phone") })).toBe("clean");
    expect(g({ camera: true, deductions: flags(2, "phone") })).toBe("good");
    expect(g({ camera: true, deductions: flags(2).map((d) => ({ ...d, undone: true })) })).toBe("clean");
  });
  it("turning a tool on never pays less than the timer alone, whatever gets flagged", () => {
    const plain = round(0, 0);
    const pay = (r: RoundRecord) => { const o = run([r], [grow(BASE - MIN)]).outcomes.get(r.id)!; return [T.grades[gradeOf(r)].mult, nectarRate(r), o.nectar, o.growth!.added, o.xp]; };
    const least = pay(plain);
    for (const [camera, guarded] of [[true, false], [false, true], [true, true]])
      for (let k = 0; k <= 12; k++)
        for (const kind of ["site", "app", "phone", "away"] as const)
          pay({ ...plain, camera, guarded, deductions: flags(k, kind) }).forEach((x, i) => expect(x).toBeGreaterThanOrEqual(least[i]));
  });
  it("says Round done instead of a grade when a lot was flagged", () => {
    expect(resultWord("clean", 1)).toBe("Clean");
    expect(resultWord("good", 4)).toBe("Good");
    expect(resultWord("good", 5)).toBe("Round done");
    expect(resultWord("rough", 5)).toBe("Round done"); // a round from before 0.6.0
  });
  it("pays 1 Nectar for Good, 3 for Clean and 4 with both tools on", () => {
    const g = run([round(0, 0), round(0, 1, { guarded: true }), round(0, 2, { guarded: true, camera: true })]);
    expect([...g.outcomes.values()].map((o) => o.nectar)).toEqual([1, 3, 4]);
  });
  it("pays Nectar by the minute: short rounds earn the same per hour as 25 minute ones", () => {
    const short = run(many(25, { grade: "clean", focused: 13 })), long = run(many(13, { grade: "clean" }));
    expect(short.nectar + short.nectarCarry).toBeCloseTo(long.nectar + long.nectarCarry); // both 325 minutes
  });
});

describe("XP and days", () => {
  it("the first round levels you up, and double XP stops at 120 minutes a day", () => {
    const g = run([round(0, 0)]);
    expect([g.level, g.xp]).toEqual([2, 10]);
    const all = run(many(6, {}, 6));
    expect([...all.outcomes.values()].reduce((a, o) => a + o.xp, 0)).toBe(150 + 120);
  });
  it("under 10 minutes earns nothing but is still time studied", () => {
    const g = run([round(0, 0, { focused: 9 })]);
    expect([g.level, g.bank, g.nectar]).toEqual([1, 0, 0]);
    expect(g.days.get(dayKey(BASE))?.min).toBe(9);
  });
  it("the day rolls over at 4 AM", () => {
    expect(dayKey(new Date(2026, 11, 8, 3, 59).getTime())).toBe("2026-12-07");
    expect(dayKey(new Date(2026, 11, 8, 4, 0).getTime())).toBe("2026-12-08");
  });
});

describe("growing", () => {
  const head = T.firstPlantStart; // exact growth is easier to follow without the head start
  beforeAll(() => { T.firstPlantStart = 0; });
  afterAll(() => { T.firstPlantStart = head; });
  it("focused minutes grow your plant, and Clean ones a third more", () => {
    const g = run([round(0, 0, { grade: "clean" }), round(0, 1)], [grow(BASE - MIN)]);
    expect(g.growing?.grown).toBeCloseTo((50 + 37.5) * 1.05); // the starter apron grows 5% faster
    expect(g.growing).toMatchObject({ rounds: 2, subjects: { General: 50 } });
  });
  it("a bloom joins the garden with its story, and the surprise seed goes in with the spare minutes", () => {
    const need = speciesOf("daisy").bloomMin; // 2 h x 1.5
    expect(need).toBe(180);
    const rs = many(4, { grade: "clean", subject: "Maths" }); // 52.5 each
    const g = run(rs, [grow(BASE - MIN)]);
    expect(g.garden).toHaveLength(1);
    expect(g.garden[0]).toMatchObject({ species: "daisy", rounds: 4, golden: false, subjects: { Maths: 100 } });
    expect(g.outcomes.get(rs[3].id)!.blooms!.map((p) => p.id)).toEqual([g.garden[0].id]);
    expect(g.seeds).toHaveLength(3);
    expect(new Set([...g.seeds, "daisy"]).size).toBe(4);
    expect(g.growing).toMatchObject({ species: g.seeds[2], rounds: 1 });
    expect(g.growing!.grown).toBeCloseTo(210 - 180);
    // a tap swaps it for another seed and keeps the growth
    const swapped = run(rs, [grow(BASE - MIN), grow(after(rs[3]), g.seeds[0], "g2")]);
    expect(swapped.growing!.species).toBe(g.seeds[0]);
    expect(swapped.growing!.grown).toBeCloseTo(30);
  });
  it("offers a quick seed first and a slow one second", () => {
    const g = run(many(4, { grade: "clean" }), [grow(BASE - MIN)]);
    const mins = unlockedSpecies(g).filter((s) => s.key !== "daisy").map((s) => s.bloomMin).sort((a, b) => a - b);
    const [quick, slow] = g.seeds.map((k) => speciesOf(k).bloomMin);
    expect(quick).toBeLessThanOrEqual(mins[Math.ceil(mins.length / 3)]);
    expect(slow).toBeGreaterThanOrEqual(mins[Math.floor((mins.length * 2) / 3) - 1]);
  });
  it("someone who never picks never sees a kind twice while another is still ungrown", () => {
    const g = run(many(300, { grade: "clean" }), [grow(BASE - MIN)]);
    expect(g.garden.length).toBeGreaterThan(20);
    const seen = new Set<string>();
    for (const p of g.garden) {
      const open = REGIONS.slice(0, p.region + 1).flatMap((r) => r.species).length;
      if (seen.has(p.species)) expect(seen.size).toBeGreaterThanOrEqual(open);
      seen.add(p.species);
    }
    expect(seen.size).toBeGreaterThanOrEqual(20);
  });
  it("a plant that was already growing keeps the grow time it had", () => {
    const g = run([round(0, 0)], [grow(BASE - MIN)]);
    expect(g.growing!.need).toBe(180);
  });
  it("minutes with no plant picked are saved, but never finish a new plant on their own", () => {
    const rs = many(8, { grade: "clean" });
    const g = run(rs, [grow(after(rs[7]))]);
    expect(g.growing?.grown).toBe(162); // 90% of the daisy's 180
    expect(g.bank).toBeCloseTo(8 * 52.5 - 162);
  });
  it("a long round on a quick plant finishes several", () => {
    const long = round(0, 0, { grade: "clean", focused: 180 });
    const g = run([long], [grow(BASE - MIN, "grass")]);
    expect(g.garden.length).toBeGreaterThanOrEqual(2);
    expect(g.outcomes.get(long.id)!.blooms).toHaveLength(g.garden.length);
    expect(new Set(g.garden.map((p) => p.id)).size).toBe(g.garden.length);
  });
  it("the first golden plant comes after 5 Clean hours, then one every 20", () => {
    const g = run(many(150, { grade: "clean" }), [grow(BASE - MIN)]); // 62.5 Clean hours
    const at = g.garden.filter((p) => p.golden).map((p) => [...g.outcomes.values()].filter((o) => o.round.end <= p.finished).reduce((a, o) => a + o.round.focused, 0) / 60);
    expect(at).toHaveLength(3);
    [5, 25, 45].forEach((h, i) => { expect(at[i]).toBeGreaterThanOrEqual(h); expect(at[i]).toBeLessThan(h + 10); }); // the first bloom from then on
    expect(g.golden).toMatchObject({ first: false, owed: 0, min: 150 * 25 - 300 - 2 * 1200 });
    expect(g.goldenNeed).toBe(1200);
  });
  it("only Clean rounds of 10 minutes or more count towards golden", () => {
    expect(run(many(150), [grow(BASE - MIN)]).garden.some((p) => p.golden)).toBe(false);
    expect(run([round(0, 0, { grade: "clean", focused: 9 }), round(0, 1, { grade: "clean" })]).golden.min).toBe(25);
  });
  it("Clean hours don't pile up without end while nothing is growing", () => {
    expect(run(many(200, { grade: "clean" })).golden.min).toBe(2 * T.goldenEveryMin);
  });
  it("a golden seed makes its plant golden and leaves your Clean hours alone", () => {
    const rs = many(100, { grade: "clean" }, 5), buy = (id: string, at: number): Choice => ({ id, at, kind: "buy", item: "seed-golden" });
    const plain = run(rs, [grow(BASE - MIN)]);
    const at = plain.garden[plain.garden.length - 1].finished + 1000;
    const g = run([...rs, ...many(12, { grade: "clean" }, 5, 21)], [grow(BASE - MIN), buy("b", at)]);
    const more = run([...rs, ...many(12, { grade: "clean" }, 5, 21)], [grow(BASE - MIN)]);
    expect(g.rejected).toEqual([]);
    expect(g.nectarShop).toBe(200);
    const seeded = g.garden[plain.garden.length];
    expect(seeded.golden).toBe(true);
    if (more.garden[plain.garden.length].golden) expect(g.golden.min).toBeGreaterThan(more.golden.min);
    else expect(g.golden.min).toBe(more.golden.min);
  });
  it("plants from regions you haven't opened can't be picked", () => {
    const g = run([round(0, 0)], [grow(BASE - MIN, "orchid")]);
    expect(g.growing).toBeNull();
    expect(g.rejected).toHaveLength(1);
  });
  it("nicknames and moving plants", () => {
    const rs = many(10, { grade: "clean" });
    const g = run(rs, [grow(BASE - MIN), { id: "n", at: after(rs[9]), kind: "rename", plant: "p-g", name: "Sunny" }, { id: "m", at: after(rs[9], 2000), kind: "move", plant: "p-g", spot: 1 }], [], after(rs[9], 3000));
    expect(g.garden[1]).toMatchObject({ id: "p-g", nickname: "Sunny", spot: 1 });
  });
});

it("your very first plant starts half grown, later ones don't", () => {
  const rs = many(2, { grade: "clean" });
  const g = run(rs, [grow(BASE - MIN)]);
  expect(g.garden).toHaveLength(1);
  expect(g.growing!.grown).toBeCloseTo(90 + 105 - 180);
});

describe("the first pest", () => {
  it("comes after 2 focused hours, from your third day", () => {
    const rs = many(5, {}, 3); // 2 h 5 min over 2 days
    expect(run(rs).pestDue).toBe(false);
    const third = round(2, 0);
    expect(run([...rs, third]).outcomes.get(third.id)!.arrived).toMatchObject({ kind: "tutorial", name: "Garden slug", max: 700 });
  });
  it("waits for the 2 hours on light days", () => {
    const rs = many(5, {}, 1); // 25 minutes a day
    expect(run(rs.slice(0, 4)).pestDue).toBe(false);
    expect(run(rs).pestDue).toBe(true);
  });
  it("comes before the third day only after 12 hours", () => {
    const rs = many(29, {}, 15); // 12 h 5 min over 2 days
    expect(run(rs.slice(0, 28)).pestDue).toBe(false);
    expect(run(rs).pestDue).toBe(true);
  });
  it("drops a stronger trowel that goes straight into your hands, and opens Hero", () => {
    const { rs, end } = past(), g = run(rs), o = g.outcomes.get(rs[29].id)!;
    expect(o.win).toMatchObject({ nectar: 5 });
    expect(itemName(o.drop!)).toBe("Uncommon copper trowel");
    expect(o.equippedDrop).toBe(true);
    expect(g.equipped.tool).toBe(o.drop!.id);
    expect(itemPower(o.drop!)).toBeCloseTo(11.5);
    expect(o.opened).toContain("hero");
    expect(g.tutorialDone).toBe(true);
    expect(end.end).toBeLessThan(g.now);
  });
});

describe("pests", () => {
  it("wait at the stops on the path: 6 hours to the Great Thistle, and beating it opens the Orchard", () => {
    const { rs, day, end } = past();
    const g0 = run(rs);
    expect(g0.stops).toEqual([360]);
    expect(g0.next).toEqual({ kind: "guardian", in: 360 - 25 }); // the round after the win already counts
    const fight = many(12, { grade: "clean" }, 4, day);
    const g = run([...rs, ...fight], [walk(after(end), 335)]);
    const outs = fight.map((r) => g.outcomes.get(r.id)!);
    expect(outs[0].arrived?.name).toBe("Great Thistle");
    expect(outs[0].opened).toEqual(["map"]);
    const won = outs.find((o) => o.regionOpened === 1)!;
    expect(won.win!.nectar).toBe(15);
    expect(won.drop).toMatchObject({ slot: "tool", region: 0 });
    expect(won.drop!.rarity).not.toBe("common");
    expect(g.region).toBe(1);
    expect(g.stops).toEqual([360, 720]);
  });
  it("slow your plant by half, never touch Nectar, and give the growth back on the win", () => {
    const { rs, day, end } = past();
    const at = after(end), first = round(day, 0, { grade: "clean" });
    const g = run([...rs, first], [grow(BASE - MIN), pest(at)]);
    const o = g.outcomes.get(first.id)!;
    expect(o.held).toBe(true);
    expect(o.nectar).toBe(3);
    expect(o.growth).toMatchObject({ added: 52.5, waiting: 26.25 });
    expect(o.growth!.after - o.growth!.before).toBeCloseTo(26.25);
    expect(g.held).toBeCloseTo(26.25);
    const more = many(6, { grade: "clean" }, 6, day + 1);
    const won = run([...rs, first, ...more], [grow(BASE - MIN), pest(at)]);
    const win = [...won.outcomes.values()].find((x) => x.win?.boss.kind === "raider")!;
    expect(win.win!.growth).toBeCloseTo(26.25 * win.win!.boss.rounds);
    expect(won.held).toBe(0);
  });
  it("the path stands still while one is here", () => {
    const { rs, day, end } = past();
    const before = run(rs).explored;
    const g = run([...rs, round(day, 0)], [pest(after(end))]);
    expect(g.pest).not.toBeNull();
    expect(g.explored).toBe(before);
  });
  it("fit your usual study days, but keep some of their size", () => {
    const { rs, end } = past();
    const light = many(20, { focused: 15 }, 1, 12); // 15 minutes a day
    const r = round(33, 0, { focused: 15 });
    const g = run([...rs, ...light, r], [pest(after(light[19]))]);
    const b = g.outcomes.get(r.id)!.arrived!;
    expect(b.max).toBeGreaterThanOrEqual(Math.round(T.pestHp(0) * T.minShare));
    expect(b.max).toBeLessThan(T.pestHp(0));
    expect(end).toBeDefined();
  });
  it("never arrive in the 3 days before an exam, and don't pile up behind it", () => {
    const { rs, day, end } = past();
    const exam: Exam = { id: "e1", subject: "Maths", kind: "test", title: "Maths test", date: new Date(2026, 11, 7 + day + 3).getTime(), goalMin: 240, created: BASE - DAY };
    const busy = many(8, {}, 4, day);
    const g = run([...rs, ...busy], [walk(after(end), 300)], [exam], after(busy[7]));
    expect(busy.some((r) => g.outcomes.get(r.id)!.arrived)).toBe(false);
    expect(g.explored).toBe(360);
    expect([g.pestDue, g.pestWaits?.id]).toEqual([false, "e1"]);
  });
  it("leave while you're away over a week, giving back the growth, and a guardian waits further on", () => {
    const { rs, day, end } = past();
    const r = round(day, 0);
    const ch = [grow(BASE - MIN), walk(after(end), 335)];
    const camped = run([...rs, r], ch);
    expect(camped.pest?.kind).toBe("guardian");
    const back = run([...rs, r], ch, [], r.end + 9 * DAY);
    expect(back.pest).toBeNull();
    expect(back.wanderedOff?.key).toBe("thistle");
    expect(back.held).toBe(0);
    expect(back.next).toEqual({ kind: "guardian", in: 60 });
    const again = round(day + 10, 0);
    const g = run([...rs, r, again], ch);
    expect(g.outcomes.get(again.id)!.wandered?.key).toBe("thistle");
  });
  it("small ones drop gear you can use, a seed packet or Nectar, about a third each", () => {
    const rs: RoundRecord[] = [], ch: Choice[] = [grow(BASE - MIN)];
    for (let i = 0; i < 120; i++) { const r = round(Math.floor(i / 6), i % 6, { grade: "clean", focused: 90 }); rs.push(r); ch.push(pest(after(r))); }
    const g = run(rs, ch), wins = [...g.outcomes.values()].filter((o) => o.win?.boss.kind === "raider");
    expect(wins.length).toBeGreaterThan(40);
    for (const k of ["packet", "nectar"]) expect(wins.filter((o) => o.loot === k).length / wins.length).toBeGreaterThan(0.25);
    expect(wins.slice(0, 12).filter((o) => o.loot === "gear").length).toBeGreaterThan(1); // it dries up once you have all a region drops
    const order = ["common", "uncommon", "rare", "heirloom"], best: Record<string, number> = { apron: 0, acorn: 0, straw: 0 };
    for (const o of wins) {
      if (o.loot === "nectar") expect(o.win!.nectar).toBe(5 + 8);
      if (!o.drop) continue;
      expect(o.drop.slot).not.toBe("tool"); // tools come from guardians
      const r = order.indexOf(o.drop.rarity);
      expect(r).toBeGreaterThan(best[o.drop.base] ?? -1); // never one you already have
      best[o.drop.base] = r;
    }
    expect(g.garden.some((p) => p.trait)).toBe(true);
  });
});

describe("special rules", () => {
  // the Orchard's pests are Shielded, the Pond's Restless, Bramble Wood's Thick bark
  const at = (region: number, fight: Opts[]) => {
    const { rs, day, end } = past(), ch: Choice[] = [walk(after(end), 5000)];
    let t = day;
    const all = [...rs];
    const until = (ok: (g: ReturnType<typeof run>) => boolean) => {
      for (let k = 0; k < 80; k++) {
        const g = run(all, ch);
        if (ok(g)) return g;
        const r = round(t++, 0, { grade: "clean", focused: 170 });
        all.push(r);
        if (!g.pest) ch.push(walk(after(r), 5000));
      }
      throw new Error("never got there");
    };
    until((g) => g.region === region && !g.pest);
    ch.push(pest(after(all[all.length - 1])));
    ch.sort((a, b) => a.at - b.at);
    const f = fight.map((o, i) => round(t, i, o));
    const g = run([...all, ...f], ch.filter((c) => c.kind !== "devExplore" || c.at < all[all.length - 1].end));
    return f.map((r) => g.outcomes.get(r.id)!.damage!);
  };
  it("a shield halves damage until a Clean round, or a second Good one", () => {
    const [a, b] = at(1, [{}, {}]);
    expect(a.boss.mechanics).toEqual(["shielded"]);
    expect(a.dmg).toBe(Math.round(25 * a.power * 1.5 * 0.5));
    expect(b.boss.shieldUp).toBe(false);
    expect(b.dmg).toBe(Math.round(a.after) - Math.max(0, Math.round(a.after - 25 * b.power * 1.5)));
    const [c] = at(1, [{ grade: "clean" }]);
    expect(c.dmg).toBe(Math.min(c.before, Math.round(25 * c.power * 2)));
  });
  it("Restless: a subject you haven't studied for a week hits twice as hard", () => {
    const [a] = at(2, [{ subject: "Art", focused: 12 }]);
    expect(a.bonuses).toContainEqual({ label: "fresh subject", x: 2 });
    expect(a.dmg).toBe(Math.min(a.before, Math.round(12 * a.power * 1.5 * 2)));
  });
  it("Thick bark: rounds of 50 minutes hit twice as hard", () => {
    const [a] = at(3, [{ focused: 50 }]);
    expect(a.bonuses).toContainEqual({ label: "long round vs bark", x: 2 });
  });
});

describe("abilities", () => {
  const learnt = (side: "a" | "b", pairs: number[], more: RoundRecord[] = [], extra: Choice[] = [], exams: Exam[] = []) => {
    // 34 levels and plenty of Nectar, on blocked rounds
    const rs = many(272, { grade: "clean", focused: 29 }, 8), t = after(rs[271]);
    const picks = pairs.map((pair, i): Choice => ({ id: `k${i}`, at: t + i, kind: "pick", pair, side }));
    return run([...rs, ...more], [grow(BASE - MIN), ...picks, ...extra], exams, more.length ? undefined : t + MIN);
  };
  const DAY_AFTER = 34;
  it("are six choices that open by level and cost Nectar", () => {
    expect(PAIRS).toHaveLength(6);
    const { rs, end } = past();
    const pickOne = (pair: number, id = "a"): Choice => ({ id, at: after(end), kind: "pick", pair, side: "a" });
    const early = run([round(0, 0)], [{ ...pickOne(0), at: BASE + HOUR }], [], BASE + 2 * HOUR);
    expect(early.rejected[0].why).toBe("beat your first pest first");
    const g = run(rs, [pickOne(0), pickOne(5, "b")], [], after(end, MIN));
    expect(g.level).toBeGreaterThanOrEqual(10);
    expect(g.rejected.map((x) => x.why)).toEqual(["opens at level 34"]);
    expect(g.picks[0]).toEqual({ side: "a" });
    expect(g.nectar).toBe(run(rs).nectar - 20);
    expect(g.nectarSpent).toBe(20);
  });
  it("each choice gets one moment, once you can pay for it", () => {
    const g = learnt("a", []);
    const first = [...g.outcomes.values()].filter((o) => o.choice !== undefined).map((o) => o.choice);
    expect(first).toEqual([0]); // it's never made, so the later ones wait
    expect(g.choice).toEqual({ pair: 0, nectar: 20, ready: true });
  });
  it("swapping is free and starts the next study day", () => {
    const rs = many(272, { grade: "clean", focused: 29 }, 8), t = after(rs[271]);
    const a: Choice[] = [grow(BASE - MIN), { id: "a", at: t, kind: "pick", pair: 1, side: "a" }, { id: "b", at: t + 1, kind: "pick", pair: 1, side: "b" }];
    const g = run(rs, a, [], t + MIN);
    expect(g.nectarSpent).toBe(30);
    expect(g.picks[1]).toMatchObject({ side: "b", was: "a" });
    const later = { ...round(DAY_AFTER, 0), start: rs[271].end + 5 * MIN, end: rs[271].end + 30 * MIN };
    expect(run([...rs, later], a).bed2).not.toBeNull(); // still the Second Bed today
    expect(run([...rs, round(DAY_AFTER + 2, 0)], a).bed2).toBeNull();
    // changing your mind back the same day puts it as it was
    expect(run(rs, [...a, { id: "c", at: t + 2, kind: "pick", pair: 1, side: "a" }], [], t + MIN).picks[1]).toEqual({ side: "a" });
  });
  it("Second Bed grows a second plant at a fifth of the speed", () => {
    const r = round(DAY_AFTER, 0, { grade: "clean" }), g = learnt("a", [1], [r]);
    const o = g.outcomes.get(r.id)!;
    expect(g.bed2!.grown).toBeCloseTo(o.growth!.added * 0.2 * (o.held ? 0.5 : 1));
    expect(g.bed2!.species).not.toBe(g.growing!.species);
  });
  it("Rain Barrel waters your plant on rest days, twice a week at most", () => {
    const r = round(DAY_AFTER + 5, 0), g = learnt("b", [1], [r]); // the last round is on day 33, a Saturday
    expect(g.outcomes.get(r.id)!.rain).toBe(3 * 37.5); // Sunday, then two days the next week
  });
  it("Busy Bee gives every 4th plant a rare look", () => {
    const g = learnt("a", [0], many(160, { grade: "clean" }, 8, DAY_AFTER)), from = [...g.garden.keys()].filter((i) => (i + 1) % 4 === 0 && g.garden[i].finished > BASE + DAY_AFTER * DAY);
    expect(from.length).toBeGreaterThan(2);
    expect(from.every((i) => g.garden[i].trait)).toBe(true);
  });
  it("Double Swing hits twice as hard after a day that met its goal", () => {
    const met = many(3, { goal: 60 }, 5, DAY_AFTER), next = round(DAY_AFTER + 1, 0, { focused: 10, goal: 60 });
    const hit = (goal: number) => learnt("b", [0], [...met.map((r) => ({ ...r, goal })), next], [pest(met[2].end + 1)]).outcomes.get(next.id)!.damage?.bonuses.map((b) => b.label) ?? [];
    expect(hit(60)).toContain("Double Swing");
    expect(hit(200)).not.toContain("Double Swing");
  });
  it("Compost Heap doubles the growth a win gives back, and Acorn Toss adds damage for starting on time", () => {
    const rs = many(20, { onTime: true }, 5, DAY_AFTER), force = [pest(BASE + DAY_AFTER * DAY - HOUR)];
    const a = learnt("a", [2], rs, force), b = learnt("b", [2], rs, force);
    const win = (g: typeof a) => rs.map((r) => g.outcomes.get(r.id)!).find((o) => o.win)!;
    const held = (g: typeof a, w: ReturnType<typeof win>) => [...g.outcomes.values()].slice(0, [...g.outcomes.values()].indexOf(w) + 1).slice(-w.win!.boss.rounds).reduce((x, o) => x + o.growth!.waiting!, 0);
    expect(win(a).win!.growth).toBeCloseTo(held(a, win(a)) * 2);
    expect(win(b).win!.growth).toBeCloseTo(held(b, win(b)));
    const o = rs.map((r) => b.outcomes.get(r.id)!).find((x) => x.damage)!;
    expect(o.damage!.bonuses.map((x) => x.label)).toContain("Shrubert's acorn");
  });
  it("Seed Swap offers five different seeds", () => {
    const g = learnt("a", [3], many(20, { grade: "clean" }, 5, DAY_AFTER));
    expect(new Set(g.seeds).size).toBe(5);
  });
  it("Cuttings bring a colour you haven't found when you regrow a kind", () => {
    const again = (i: number): Choice => grow(BASE + (DAY_AFTER - 0.3) * DAY + i, "daisy", `again${i}`);
    const g = learnt("b", [3], many(30, { grade: "clean" }, 8, DAY_AFTER), [again(1)]);
    const f = floraOf("daisy")!, all = [...g.garden.filter((p) => p.species === "daisy")].map((p) => p.cw ?? colourFor(f, p.id).key);
    expect(all.length).toBeGreaterThan(1);
    expect(all[all.length - 1]).not.toBe(all[0]);
  });
  it("Golden Hour and Mixed Border grow the right round half as much again", () => {
    const day = [round(DAY_AFTER, 0, { subject: "Maths" }), round(DAY_AFTER, 1, { subject: "Maths" }), round(DAY_AFTER, 2, { subject: "Art" }), round(DAY_AFTER, 3, { subject: "English" })];
    const added = (side: "a" | "b") => { const g = learnt(side, [4], day); const apron = g.items.find((i) => i.id === g.equipped.outfit)!; return day.map((r) => g.outcomes.get(r.id)!.growth!.added / (25 * 1.5 * (1 + T.apronGrowth[apron.rarity]))); };
    added("a").forEach((v, i) => expect(v).toBeCloseTo([1.5, 1, 1, 1][i]));
    added("b").forEach((v, i) => expect(v).toBeCloseTo([1, 1, 1.5, 1][i]));
  });
  it("Rainbow Bloom turns the next bloom golden after a beaten storm, and only that one", () => {
    const e: Exam = { id: "e", subject: "Maths", kind: "test", title: "", date: BASE + (DAY_AFTER + 5) * DAY, goalMin: 120, created: BASE };
    const rs = many(40, { subject: "Maths" }, 5, DAY_AFTER), g = learnt("a", [5], rs, [], [e]);
    const beaten = rs.find((r) => g.outcomes.get(r.id)!.exams.some((h) => h.beaten))!;
    // the storm's own rainbow can be what makes the plant bloom, in the round that beat it
    const later = g.garden.filter((p) => p.finished >= beaten.end);
    expect(later.length).toBeGreaterThan(1);
    expect(later.map((p) => p.golden)).toEqual(later.map((_, i) => i === 0));
    expect(g.golden.owed).toBe(0);
  });
});

describe("Ascending", () => {
  it("only after 8 regions: level and choices start again, the Nectar comes back, and a pair stays for good", () => {
    const rs: RoundRecord[] = [], ch: Choice[] = [grow(BASE - MIN)];
    const early = run([round(0, 0)], [{ id: "a0", at: BASE + HOUR, kind: "ascend", pair: 0 }], [], BASE + 2 * HOUR);
    expect(early.rejected[0]?.why).toBe("not yet");
    let g = run([]);
    for (let i = 0; i < 160 && !(g.region >= 8 && !g.pest); i++) {
      const r = round(Math.floor(i / 5), i % 5 * 6, { grade: "clean", focused: 170 });
      rs.push(r);
      g = run(rs, ch);
      if (!g.pest) ch.push(walk(after(r), 5000));
      if (g.choice?.ready) ch.push({ id: `k${i}`, at: after(r, 2000), kind: "pick", pair: g.choice.pair, side: "a" });
    }
    const last = rs[rs.length - 1];
    const calm = ch.filter((c) => c.at < last.end), t = after(last, 5000);
    const before = run(rs, calm, [], t);
    expect(before.ascendReady).toBe(true);
    const asc: Choice = { id: "asc", at: t, kind: "ascend", pair: 1 };
    const now = run(rs, [...calm, asc], [], t + 10);
    expect(now).toMatchObject({ level: 1, kept: [1], ascensions: 1, peakLevel: before.level, ascendReady: false, nectarSpent: 0 });
    expect(now.nectar).toBe(before.nectar + before.nectarSpent);
    expect(now.picks.every((p) => p === null)).toBe(true);
    const next = round(200, 0, { grade: "clean" }), went = run([...rs, next], [...calm, asc]);
    expect(went.outcomes.get(next.id)!.xp).toBe(50 * 3);
    expect(went.outcomes.get(next.id)!.rain).toBeGreaterThan(0); // both sides of the pair: Rain Barrel...
    expect(went.bed2).not.toBeNull(); // ...and the Second Bed
  });
});

describe("the small gift at level 5", () => {
  const given = (g: ReturnType<typeof run>) => [...g.outcomes.values()].flatMap((o) => o.levels.filter((l) => l.gift === FIRST_GIFT.key));
  it("comes once, with level 5, and is yours", () => {
    const g = run(many(40));
    expect(given(g).map((l) => l.level)).toEqual([5]);
    expect(g.owned.has(FIRST_GIFT.key)).toBe(true);
    expect(g.gifts).toEqual([]); // the gifts from level 35 on are counted on their own
  });
  it("comes with the next level for someone already past it", () => {
    const rs = many(20), l = settle(freshLedger(), rs.map((r) => ({ round: r })), []).ledger;
    const old = { ...l, owned: [] }; // as a version without the gift left it
    const next = many(8, {}, 4, 6), g = view(settle(old, next.map((r) => ({ round: r })), []).ledger, [], after(next[7]));
    expect(l.level).toBeGreaterThan(5);
    expect(given(g).map((x) => x.level)).toEqual([l.level + 1]);
  });
});

describe("tabs open as there is something in them", () => {
  it("nothing extra at first, Stats on the 4th day, the Shop at 40 Nectar", () => {
    expect([...run(many(3, {}, 1)).opened]).toEqual([]);
    expect([...run(many(4, {}, 1)).opened]).toEqual(["stats"]);
    const rich = many(14, { grade: "clean" }, 7);
    expect(run(rich).opened.has("shop")).toBe(true);
    // and it stays open when the Nectar is spent
    expect(run(rich, [{ id: "b", at: after(rich[13]), kind: "buy", item: "shirt-teal" }], [], after(rich[13], MIN)).opened.has("shop")).toBe(true);
  });
});

describe("the weekly streak", () => {
  it("counts weeks with 2 or more study days in a row", () => {
    const g = run([5, 6, 12, 13, 19, 20, 26, 27].map((d) => round(d, 0))); // weekends only
    expect(g.streak).toMatchObject({ weeks: 4, weekMilestones: [4] });
    const broken = run([5, 6, 12, 19, 20].map((d) => round(d, 0)));
    expect(broken.streak).toMatchObject({ weeks: 1, bestWeeks: 1 });
  });
  it("keeps the most study days in a row as a record, and a rest day ends a row", () => {
    // Mon, Tue, Thu, then nothing
    const days = [0, 1, 3].map((d) => round(d, 0));
    expect(run(days, [], [], BASE + 10 * DAY).streak).toMatchObject({ days: 0, bestDays: 2 });
    // the old daily run, which the day crown goes by, still forgives one rest day a week
    expect(run(days, [], [], BASE + 3 * DAY + 12 * HOUR).streak.days).toBe(3);
    // today counts as soon as it has a round, and doesn't end the row before that
    expect(run([0, 1, 2].map((d) => round(d, 0)), [], [], BASE + 2 * DAY + 12 * HOUR).streak.bestDays).toBe(3);
    expect(run([0, 1].map((d) => round(d, 0)), [], [], BASE + 2 * DAY + HOUR).streak).toMatchObject({ days: 2, bestDays: 2 });
  });
  it("gives the flower crown at 12 weeks, not for a 30 day run", () => {
    const daily = run(many(40, {}, 1)); // 6 weeks
    expect(daily.items.some((i) => i.base === "crown")).toBe(false);
    const weeks = run(Array.from({ length: 24 }, (_, i) => round(Math.floor(i / 2) * 7 + (i % 2), 0)));
    expect(weeks.items.some((i) => i.base === "crown")).toBe(true);
  });
});

describe("exams", () => {
  it("revision shrinks the nearest storm first, and beating it gives Nectar", () => {
    const e1: Exam = { id: "e1", subject: "Maths", kind: "test", title: "Test", date: BASE + 10 * DAY, goalMin: 50, created: BASE - DAY };
    const e2: Exam = { ...e1, id: "e2", kind: "exam", date: BASE + 20 * DAY, goalMin: 600 };
    const g = run(many(3, { subject: "Maths" }), [], [e1, e2]);
    expect(g.jars.map((j) => j.exam.id)).toEqual(["e1"]);
    expect(g.exams[0].progress).toBe(25);
    expect(g.nectar).toBe(3 + 1);
  });
});

describe("the shop and gear", () => {
  it("sells looks once, seeds again and again, never below 0 Nectar", () => {
    const rs = many(40, { grade: "clean" }, 4), t = after(rs[39]);
    const buy = (id: string, i: number, trait?: string): Choice => ({ id: `b${i}`, at: t + i, kind: "buy", item: id, ...(trait ? { trait } : {}) });
    const g = run(rs, [grow(BASE - MIN), buy("orn-gnome", 1), buy("orn-gnome", 2), buy("seed-rare", 3, "glow"), buy("orn-fountain", 4)], [], t + MIN);
    expect(g.owned.has("orn-gnome")).toBe(true);
    expect(g.rejected.map((r) => r.why)).toEqual(["you already have that", "not enough Nectar"]);
    expect(g.growing?.seedTrait).toBe("glow");
    expect(g.nectarShop).toBe(100);
  });
  it("tools only have power, and every other perk says what it does", () => {
    const it0 = { id: "x", slot: "outfit" as const, rarity: "rare" as const, region: 0, traits: [], from: "", got: 0 };
    expect(itemPerk({ ...it0, base: "hoe", slot: "tool" })).toBe("");
    for (const base of ["apron", "bee", "cloak", "acorn", "stone", "sundial"]) expect(itemPerk({ ...it0, base })).toMatch(/\d/);
  });
});
