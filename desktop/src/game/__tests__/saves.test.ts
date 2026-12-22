// Old saves stay whole. saves/*.json.gz are five made-up students' version 1 saves (new, 3 weeks with
// a raider camped, 1 year, 3 years, after Ascending 6 times). expected.json is what 0.4.19 showed
// for each, worked out by its own code. If one of these fails, an update would change a garden
// somebody has already grown: fix the code, never expected.json.
import { afterEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import expected from "./saves/expected.json";
import { summary } from "./summary";
import { readSave, SaveError, freshSave } from "../save";
import { settle, view, recountExam, DAY, MIN } from "../engine";
import { T } from "../tuning";
import type { Exam, Ledger, RoundRecord } from "../types";

process.env.TZ = "UTC"; // study days are local days, and the saves were made in UTC
const load = (k: string) => JSON.parse(gunzipSync(readFileSync(new URL(`./saves/${k}.json.gz`, import.meta.url))).toString());
const KEYS = Object.keys(expected) as (keyof typeof expected)[];
const now = (k: keyof typeof expected) => expected[k].now;
const shown = (k: keyof typeof expected) => { const { now: _, ...rest } = expected[k]; return rest; };
const round = (start: number, o: Partial<RoundRecord> = {}): RoundRecord =>
  ({ id: `n${start}`, start, end: start + 25 * MIN, planned: 25, focused: 25, subject: "Maths", camera: false, ended: "done", deductions: [], ...o });

const opened = new Map(KEYS.map((k) => [k, readSave(load(k), now(k))]));

describe.each(KEYS)("a save from 0.4.19: %s", (k) => {
  const d = opened.get(k)!;
  it("looks exactly the same after the update", () => {
    expect(summary(view(d.game, d.exams, now(k)))).toEqual(shown(k));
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

describe("changing the rules", () => {
  const was = structuredClone(Object.fromEntries(Object.entries(T).filter(([, v]) => typeof v !== "function"))), fns = { ...T };
  afterEach(() => Object.assign(T, fns, structuredClone(was)));
  it("changes nothing that was already earned", () => {
    const change = (o: any) => { for (const k of Object.keys(o)) { if (typeof o[k] === "number") o[k] = o[k] * 3 + 1; else if (o[k] && typeof o[k] === "object") change(o[k]); } };
    const keep = { dayStartsHour: T.dayStartsHour };
    for (const k of KEYS) {
      const d = opened.get(k)!, before = summary(view(d.game, d.exams, now(k)));
      const { streak: _a, raiderIn: _b, ...a } = before;
      change(T); T.levelCost = (l) => 7 * l; Object.assign(T, keep);
      const { streak, raiderIn: _d, ...b } = summary(view(readSave(JSON.parse(JSON.stringify(d)), now(k)).game, d.exams, now(k)));
      expect(b).toEqual(a);
      Object.assign(T, fns, structuredClone(was));
      expect(streak).toBeDefined();
    }
  });
  it("only changes what new rounds earn", () => {
    const d = opened.get("1-year")!;
    const r = round(now("1-year") + MIN);
    const before = settle(d.game, [{ round: r }], d.exams).paid.get(r.id)!;
    T.grades.clean.nectarPer25 = 30;
    const after = settle(d.game, [{ round: r }], d.exams);
    expect(after.paid.get(r.id)!.nectar).toBeGreaterThan(before.nectar);
    expect(after.ledger.level).toBeGreaterThanOrEqual(d.game.level);
  });
});

describe("settling", () => {
  const start = new Date(2026, 11, 7, 9).getTime();
  const fresh = (): Ledger => freshSave(start).game;
  it("never changes the ledger it was given", () => {
    const l = fresh(), copy = structuredClone(l);
    settle(l, [{ choice: { id: "g", at: start, kind: "grow", species: "daisy" } }, { round: round(start) }], []);
    expect(l).toEqual(copy);
  });
  it("pays rounds that aren't in time order, and never takes a wrong clock's round back", () => {
    const l = settle(fresh(), [{ choice: { id: "g", at: start, kind: "grow", species: "daisy" } }, { round: round(start + 30 * DAY) }, { round: round(start) }, { round: round(start + 40 * MIN) }], []).ledger;
    const g = view(l, [], start + 2 * 60 * MIN);
    expect(g.totalMin).toBe(75);
    expect(g.nectar).toBe(9);
    expect(g.todayMin).toBe(50);
    expect(g.streak.current).toBe(1);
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
    expect(summary(view(d.game, d.exams, at))).toEqual(shown("3-weeks"));
  });
  it("lets test rounds be taken out again", () => {
    const s = v1(), n = s.rounds.length;
    s.rounds.push(round(at + MIN, { test: true }));
    const d = readSave(s, at + DAY);
    expect(d.rounds).toHaveLength(n + 1);
    expect(d.dev.before!.totalMin).toBe(shown("3-weeks").total);
  });
});
