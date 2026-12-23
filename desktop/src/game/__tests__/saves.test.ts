// Old saves stay whole. saves/*.json.gz are five made-up students' version 1 saves (new, 3 weeks with
// a raider camped, 1 year, 3 years, after Ascending 6 times). expected.json is what 0.4.19 showed
// for each, worked out by its own code. They are first turned into a ledger by those rules, which has
// to match it exactly, and then moved on to today's rules, where only what 0.6.0 meant to change may.
//  If one of these fails, an update would change a garden
// somebody has already grown: fix the code, never expected.json.
import { afterEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import expected from "./saves/expected.json";
import { summary, oldSummary, OLD_ONLY } from "./summary";
import { readSave, checkLedger, SaveError, freshSave } from "../save";
import { settle, view, recountExam, upgradeLedger, DAY, MIN } from "../engine";
import { convertV1 } from "../v1/convert";
import { T } from "../tuning";
import type { Exam, GameLedger, Growing, Ledger, OldLedger, RoundRecord } from "../types";

process.env.TZ = "UTC"; // study days are local days, and the saves were made in UTC
const load = (k: string) => JSON.parse(gunzipSync(readFileSync(new URL(`./saves/${k}.json.gz`, import.meta.url))).toString());
const KEYS = Object.keys(expected) as (keyof typeof expected)[];
const now = (k: keyof typeof expected) => expected[k].now;
const shown = (k: keyof typeof expected) => { const { now: _, ...rest } = expected[k]; return rest; };
const round = (start: number, o: Partial<RoundRecord> = {}): RoundRecord =>
  ({ id: `n${start}`, start, end: start + 25 * MIN, planned: 25, focused: 25, subject: "Maths", camera: false, ended: "done", deductions: [], ...o });

/** The save as a ledger of its own rules, before today's. */
const olds = new Map(KEYS.map((k) => { const c = convertV1(load(k), load(k).profile.created, now(k), { clock: 0, speed: 1 }); return [k, { ...c, game: c.game as OldLedger }]; }));
const old = (k: keyof typeof expected) => olds.get(k)!;
const without = <T extends object>(o: T, keys: readonly string[]) => Object.fromEntries(Object.entries(o).filter(([key]) => !keys.includes(key)));
const opened = new Map(KEYS.map((k) => [k, readSave(load(k), now(k))]));

describe.each(KEYS)("a save from 0.4.19: %s", (k) => {
  const d = opened.get(k)!;
  const was = old(k);
  it("is worked out exactly as 0.4.19 showed it", () => {
    expect(oldSummary(was.game)).toEqual(without(shown(k), OLD_ONLY.view));
  });
  it("keeps its level, plants, gear, looks and storms on today's rules", () => {
    const g = summary(view(d.game, d.exams, now(k))), before = without(shown(k), ["raiderIn", ...OLD_ONLY.moved]);
    // a plant can only have grown: a siege gives back what it held
    const grew = was.game.held.growth > 0 ? ["garden", "plants", "golden", "growing", "bank"] : [];
    expect(without(g, [...OLD_ONLY.moved, ...grew])).toEqual(without(before, grew));
    expect(d.game.garden.slice(0, was.game.garden.length)).toEqual(was.game.garden);
    const [weeks, best, longest] = [shown(k).streak[2], shown(k).streak[3], shown(k).streak[1]];
    const { streak, days } = view(d.game, d.exams, now(k));
    expect(streak).toMatchObject({ weeks, bestWeeks: best });
    // Changed on purpose in 0.8.0: 0.4.19 counted its longest daily run through rest days and freezes, so
    // it could say 40 days to someone who never studied 10 in a row. It's now what it says it is.
    let row = 0, most = 0, last = 0;
    for (const day of [...days].filter(([, r]) => r.counts).map(([key]) => Date.parse(key) / DAY).sort((a, b) => a - b)) {
      row = day === last + 1 ? row + 1 : 1; last = day; most = Math.max(most, row);
    }
    expect(streak.bestDays).toBe(most);
    expect(most).toBeLessThanOrEqual(longest as number);
  });
  it("gets back the Nectar its abilities cost and all a siege held", () => {
    const l = was.game, back = l.nectarSpent + Math.round(l.held.nectar * 1.5);
    expect(d.game.nectar).toBeCloseTo(l.nectar + back);
    expect(d.game.nectarSpent).toBe(0);
    expect(d.game.moved).toEqual(l.totalMin ? { nectar: expect.closeTo(back), abilities: l.learned.length } : null);
    expect(d.game.picks.every((p) => p === null)).toBe(true);
    if (l.growing && l.held.growth) {
      const plants = d.game.garden.length - l.garden.length;
      expect(plants > 0 || Math.abs(d.game.growing!.grown - l.growing.grown - l.held.growth) < 1e-6).toBe(true);
    }
    if (l.growing && d.game.growing!.id === l.growing.id) expect(d.game.growing!.need).toBe(l.growing.need);
  });
  it("goes on with a fight as a pest, no harder than it was, and keeps every tab", () => {
    const fight = was.game.siege ?? was.game.guardian, p = d.game.pest;
    expect(!!p).toBe(!!fight);
    if (fight) {
      expect(p).toMatchObject({ key: fight.key, kind: fight.kind });
      expect(p!.hp).toBeLessThanOrEqual(fight.hp);
      expect(p!.hp / p!.max).toBeCloseTo(fight.hp / fight.max, 2);
    }
    expect([...d.game.opened].sort()).toEqual(was.game.totalMin ? ["hero", "map", "shop", "stats"] : []);
  });
  it("keeps on every round what it was paid", () => {
    expect(d.rounds).toHaveLength(load(k).rounds.length);
    expect(d.rounds.every((r) => r.paid)).toBe(true);
    if (!shown(k).ascensions) return; // the rest is easiest to add up in the Ascend save's XP
    expect(d.rounds.reduce((a, r) => a + r.paid!.xp, 0)).toBeGreaterThan(d.game.totalMin);
  });
  it("is the same after being saved and opened again", () => {
    const again = readSave(JSON.parse(JSON.stringify(d)), now(k));
    expect(again).toEqual(JSON.parse(JSON.stringify(d)));
  });
});

describe("a siege that was running", () => {
  it("is sized from your last four weeks of study, not from days long before them", () => {
    const l = structuredClone(old("3-weeks").game), last = Date.parse(`${l.lastDay}T12:00:00Z`);
    l.siege = { ...l.siege!, max: 1e6, hp: 5e5 }; // so today's rules decide its size
    const size = (days: OldLedger["days"]) => upgradeLedger({ ...structuredClone(l), days }).pest!.max;
    const recent = (min: number) => Object.fromEntries(Object.entries(l.days).map(([k, d]) => [k, { ...d, min }]));
    const day = Object.values(l.days)[0], usual = size(recent(30));
    const long = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [new Date(last - (90 - i) * DAY).toISOString().slice(0, 10), { ...day, min: 600 }]));
    expect(size({ ...long, ...recent(30) })).toBe(usual);
    // recent days do count
    expect(size(recent(600))).toBeGreaterThan(usual);
  });
});

describe("changing the rules", () => {
  const was = structuredClone(Object.fromEntries(Object.entries(T).filter(([, v]) => typeof v !== "function"))), fns = { ...T };
  afterEach(() => Object.assign(T, fns, structuredClone(was)));
  it("changes nothing that was already earned", () => {
    const change = (o: any) => { for (const k of Object.keys(o)) { if (typeof o[k] === "number") o[k] = o[k] * 3 + 1; else if (o[k] && typeof o[k] === "object") change(o[k]); } };
    const keep = { dayStartsHour: T.dayStartsHour };
    for (const k of KEYS) {
      const d = opened.get(k)!, before = summary(view(d.game, d.exams, now(k)));
      const { streak: _a, ...a } = before;
      change(T); T.levelCost = (l) => 7 * l; Object.assign(T, keep);
      const { streak, ...b } = summary(view(readSave(JSON.parse(JSON.stringify(d)), now(k)).game, d.exams, now(k)));
      expect(b).toEqual(a);
      Object.assign(T, fns, structuredClone(was));
      expect(streak).toBeDefined();
    }
  });
  it("only changes what new rounds earn", () => {
    const d = opened.get("1-year")!;
    const r = round(now("1-year") + MIN);
    const before = settle(d.game, [{ round: r }], d.exams).paid.get(r.id)!;
    T.nectarPer25.good = 30;
    const after = settle(d.game, [{ round: r }], d.exams);
    expect(after.paid.get(r.id)!.nectar).toBeGreaterThan(before.nectar);
    expect(after.ledger.level).toBeGreaterThanOrEqual(d.game.level);
  });
});

describe("settling", () => {
  const start = new Date(2026, 11, 7, 9).getTime();
  const fresh = (): GameLedger => freshSave(start).game;
  it("never changes the ledger it was given", () => {
    const l = fresh(), copy = structuredClone(l);
    settle(l, [{ choice: { id: "g", at: start, kind: "grow", species: "daisy" } }, { round: round(start) }], []);
    expect(l).toEqual(copy);
  });
  it("pays rounds that aren't in time order, and never takes a wrong clock's round back", () => {
    const l = settle(fresh(), [{ choice: { id: "g", at: start, kind: "grow", species: "daisy" } }, { round: round(start + 30 * DAY) }, { round: round(start) }, { round: round(start + 40 * MIN) }], []).ledger;
    const g = view(l, [], start + 2 * 60 * MIN);
    expect(g.totalMin).toBe(75);
    expect(g.nectar).toBe(3);
    expect(g.todayMin).toBe(50);
    expect(g.streak.weekDays).toBe(1);
  });
  it("keeps what a beaten exam gave when the exam is deleted", () => {
    const e: Exam = { id: "e", subject: "Maths", kind: "test", title: "", date: start + 5 * DAY, goalMin: 50, created: start - DAY };
    const l = settle(fresh(), [{ round: round(start) }, { round: round(start + 40 * MIN) }], [e]).ledger;
    expect(view(l, [e], start + DAY).jars[0]).toMatchObject({ beaten: true, nectar: 1 });
    expect(view(l, [], start + DAY).nectar).toBe(view(l, [e], start + DAY).nectar);
  });
  it("counts rounds again when an exam's subject is corrected, without paying for it", () => {
    const e: Exam = { id: "e", subject: "English", kind: "test", title: "", date: start + 5 * DAY, goalMin: 60, created: start - DAY };
    const rounds = [0, 40, 80].map((m) => round(start + m * MIN));
    const s = settle(fresh(), rounds.map((r) => ({ round: r })), [e]);
    const fixed = { ...e, subject: "Maths" };
    const l = recountExam(s.ledger, fixed, rounds.map((r) => ({ ...r, paid: s.paid.get(r.id) })));
    expect(l.exams.e).toEqual({ progress: 59, beatenAt: null, nectar: 0 });
    expect(l.nectar).toBe(s.ledger.nectar);
  });
});

describe("golden plants after 0.8.0 changed their rule", () => {
  const growing = (o: Partial<Growing> = {}): Growing => ({ id: "g1", species: "daisy", started: 1, grown: 170, need: 180, rounds: 4, focusMin: 100, cleanMin: 60, subjects: {}, best: null, ...o });
  /** A 0.7.0 ledger: today's without the parts rules 3 brought. */
  const from2 = (o: Partial<GameLedger> = {}) => { const { golden: _, ...l } = structuredClone(opened.get("3-weeks")!.game); return { ...l, garden: l.garden.map((p) => ({ ...p })), rules: 2, pest: null, held: 0, goldenUntil: null, ...o } as Ledger; };
  const open = (l: Ledger) => readSave(JSON.parse(JSON.stringify({ ...opened.get("3-weeks")!, game: l })), now("3-weeks")).game;
  const next = (l: GameLedger, o: Partial<RoundRecord> = {}) => { const r = round(now("3-weeks") + MIN, o), s = settle(l, [{ round: r }], []).ledger; return { ledger: s, bloom: s.garden[l.garden.length] }; };
  it("leaves every golden plant golden", () => {
    const l = from2();
    l.garden.forEach((p, i) => (p.golden = i % 2 === 0));
    expect(open(l).garden).toEqual(JSON.parse(JSON.stringify(l.garden)));
    expect(open(l)).toMatchObject({ rules: 3, golden: { min: 0, owed: 0, first: false } });
  });
  it("lets a plant that was on course finish by the old rule, and only that one", () => {
    const l = open(from2({ growing: growing() }));
    expect(l.growing!.onCourse).toBe(true);
    expect(next(l, { guarded: true }).bloom.golden).toBe(true);
    expect(next(l, { guarded: true }).ledger.golden.min).toBe(25); // none of the new Clean hours were used
    expect(next(l, { guarded: true }).ledger.growing!.onCourse).toBeUndefined();
    expect(next(l).bloom.golden).toBe(false); // 60 of 125 minutes: it fell under 60% after all
    expect(open(from2({ growing: growing({ cleanMin: 59 }) })).growing!.onCourse).toBeUndefined();
    expect(open(from2({ growing: growing({ focusMin: 0, cleanMin: 0 }) })).growing!.onCourse).toBeUndefined();
  });
  it("goes by the lower share for owners of Gilded, and for the second bed too", () => {
    expect(open(from2({ growing: growing({ cleanMin: 50 }), legacy: { gilded: 2 } })).growing!.onCourse).toBe(true);
    expect(open(from2({ bed2: growing() })).bed2!.onCourse).toBe(true);
  });
  it("keeps a golden seed that was already used, and a rainbow week that had begun", () => {
    expect(next(open(from2({ growing: growing({ cleanMin: 0, seedGolden: true }) }))).bloom.golden).toBe(true);
    expect(next(open(from2({ growing: growing({ cleanMin: 0 }), goldenUntil: "2999-01-01" }))).bloom.golden).toBe(true);
    expect(next(open(from2({ growing: growing({ cleanMin: 0 }) }))).bloom.golden).toBe(false);
  });
  it("keeps the promise for a save from before 0.6.0 as well", () => {
    for (const k of KEYS) {
      const p = old(k).game.growing, q = opened.get(k)!.game.growing;
      if (p && q?.id === p.id) expect(!!q.onCourse).toBe(p.focusMin > 0 && p.cleanMin / p.focusMin >= 0.6 - 0.05 * (old(k).game.legacy.gilded ?? 0) - 1e-9);
      expect(opened.get(k)!.game.golden.first).toBe(!old(k).game.garden.some((x) => x.golden));
    }
  });
  it("is moved over once, and damage to it is noticed", () => {
    const l = open(from2());
    expect(upgradeLedger(l)).toBe(l);
    for (const golden of [undefined, {}, { min: -5, owed: 0, first: true }, { min: 0, owed: 0, first: 1 }]) expect(() => checkLedger({ ...l, golden })).toThrow(SaveError);
  });
});

describe("saves that can't be opened", () => {
  const why = (x: unknown) => { try { readSave(x); return "opened"; } catch (e) { return e instanceof SaveError ? e.why : "crashed"; } };
  it("never turn into an empty garden", () => {
    expect(why(null)).toBe("damaged");
    expect(why({})).toBe("damaged");
    expect(why({ ...freshSave(), v: 3 })).toBe("newer");
    const good = JSON.parse(JSON.stringify(opened.get("3-weeks")!));
    expect(why(good)).toBe("opened");
    expect(why({ ...good, game: undefined })).toBe("damaged");
    expect(why({ ...good, game: { ...good.game, nectar: null } })).toBe("damaged");
    expect(why({ ...good, game: { ...good.game, garden: "gone" } })).toBe("damaged");
    expect(why({ ...good, game: { ...good.game, equipped: {} } })).toBe("damaged");
    expect(why({ ...good, game: { ...good.game, rules: 99 } })).toBe("newer");
    for (const bad of [{ picks: [] }, { picks: [{ side: "c" }, null, null, null, null, null] }, { kept: [9] }, { pest: {} }, { seeds: ["triffid"] }, { opened: ["vault"] }, { bed2: {} }, { held: null }])
      expect(why({ ...good, game: { ...good.game, ...bad } })).toBe("damaged");
  });
});

describe("a version 1 save and a wrong clock", () => {
  const v1 = () => load("3-weeks"), at = now("3-weeks");
  it("pays a round logged a month ahead instead of losing it", () => {
    const s = v1();
    s.rounds.push(round(at + 30 * DAY));
    const d = readSave(s, at);
    expect(d.game.totalMin).toBe(shown("3-weeks").total + 25);
  });
  it("loses nothing when the clock is years behind on the day of the update", () => {
    const d = readSave(v1(), Date.UTC(2020, 0, 1));
    expect(d.game).toEqual(opened.get("3-weeks")!.game);
  });
  it("lets test rounds be taken out again", () => {
    const s = v1(), n = s.rounds.length;
    s.rounds.push(round(at + MIN, { test: true }));
    const d = readSave(s, at + DAY);
    expect(d.rounds).toHaveLength(n + 1);
    expect(d.dev.before!.totalMin).toBe(shown("3-weeks").total);
  });
});

describe("a save from 0.4.20 to 0.5.0, whose ledger has the old rules", () => {
  it("opens the same way as the version 1 save it came from", () => {
    for (const k of KEYS) {
      const { game, rounds, exams } = old(k), d = opened.get(k)!;
      const saved = JSON.parse(JSON.stringify({ ...d, game, rounds, exams }));
      expect(readSave(saved, now(k)).game).toEqual(JSON.parse(JSON.stringify(d.game)));
    }
  });
  it("is only moved over once", () => {
    const l = opened.get("1-year")!.game;
    expect(upgradeLedger(l)).toBe(l);
    expect(checkLedger(JSON.parse(JSON.stringify(l)))).toBeTruthy();
  });
  it("isn't opened when its own parts are damaged", () => {
    const { game, rounds, exams } = old("3-weeks"), d = opened.get("3-weeks")!;
    for (const bad of [{ learned: null }, { held: {} }, { siege: {} }, { exploreNeed: "8" }])
      expect(() => readSave({ ...d, game: { ...game, ...bad }, rounds, exams }, now("3-weeks"))).toThrow(SaveError);
  });
});

describe("how loud the sounds are", () => {
  const settings = (o: object) => { const s = freshSave(); return readSave({ ...s, settings: { ...s.settings, ...o } }).settings; };
  it("starts at the loudness the bell always had, and leaves on or off as it was", () => {
    const { volume, ...before } = settings({ chime: false });
    expect(volume).toBe(60);
    expect(readSave({ ...freshSave(), settings: before }).settings).toMatchObject({ chime: false, volume: 60 });
  });
  it("stays between silent and full", () => {
    expect([25, 0, 100].map((volume) => settings({ volume }).volume)).toEqual([25, 0, 100]);
    for (const volume of [-5, 400, "loud", null, NaN]) { const v = settings({ volume }).volume; expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(100); }
  });
});

describe("the plants you keep on Home", () => {
  it("are at most three different ones, whatever the file says", () => {
    const read = (homePlants: unknown, camOpen?: unknown) => { const s = freshSave(); return readSave({ ...s, settings: { ...s.settings, homePlants, camOpen } }).settings; };
    expect(freshSave().settings.homePlants).toEqual([]);
    expect(read(["a", "a", 7, "b", "c", "d"]).homePlants.length).toBeLessThanOrEqual(3);
    expect(read(["a", "x".repeat(200)]).homePlants).toEqual(["a"]);
    expect(read("nonsense", "yes")).toMatchObject({ homePlants: [], camOpen: false });
  });
});
