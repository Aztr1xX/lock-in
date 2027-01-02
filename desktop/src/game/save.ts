// What a save looks like, and turning what is on disk into one. Rounds, exams, settings and the
// ledger (everything earned so far, see engine.ts) are saved. Small damage is dropped rather than
// trusted. A save whose ledger doesn't make sense isn't opened at all: readSave throws a SaveError
// and the recovery screen takes over, so a garden is never quietly replaced by an empty one.

import { arr, bool, num, obj, oneOf, plain, str, uniq, cleanName, CLOCK_TRUST, EARLIEST, ID, LATEST } from "./check";
import { DAY, MIN, RULES, ALL_SPECIES, freshLedger, upgradeLedger, type Move } from "./engine";
import { T, RARITIES } from "./tuning";
import { BASES, FAMILY_NAMES, MECHANIC_KEYS, PAIRS, type Slot } from "./content";
import { ALL_SHIRTS, LEGACY_KEYS, YARD_PARTS } from "./extras";
import { FIRST_YARD, YARD, type Yard } from "../ui/yard";
import { convertV1 } from "./v1/convert";
import type { Boss, Choice, Deduction, Exam, GameLedger, Growing, Ledger, Look, OldLedger, Paid, RoundRecord } from "./types";

export const DEV_TOOLS = typeof __DEV_TOOLS__ === "undefined" ? true : __DEV_TOOLS__;

export type Scene = "garden" | "sky" | "nook" | "greenhouse";
export type TimerStyle = "stem" | "blocks" | "disc" | "ring" | "sun" | "bar" | "numbers";

/** Subjects a save keeps. Anything that adds one says so when the list is full (store.addSubject). */
export const MAX_SUBJECTS = 40;

export interface Settings {
  roundMin: number;
  breakMin: number;
  goalMin: number;
  scene: Scene;
  timer: TimerStyle;
  numbers: boolean;
  shrubert: boolean;
  subjects: string[];
  subject: string;
  blocking: boolean;
  /** Off until you say yes, in the first run or later. */
  camera: boolean;
  /** Mirror the camera left to right / turn it upside down (a camera mounted that way). */
  flipH: boolean;
  flipV: boolean;
  /** Rounds count up from zero with no set length (Flowtime); the break is a fifth of the focus. */
  countUp: boolean;
  /** Sounds: a soft bell when a round or break ends, and a happy one for a bloom or a beaten pest. */
  chime: boolean;
  /** How loud they are, 0 to 100. */
  volume: number;
  /** A Windows notification and a flashing taskbar button when a round or break ends out of sight. */
  alerts: boolean;
  /** A longer break after every 4th round of the day. */
  longBreak: boolean;
  /** A small timer that stays on top of other windows while the app is behind them. */
  miniTimer: boolean;
  /** The exam planner: minutes you have each weekday (Monday first; null = your daily goal), and days off. */
  planWeek: (number | null)[];
  planOff: string[];
  /** The camera's card in a round is open. Folded, it's one line. */
  camOpen: boolean;
  /** The month is open on Home. Folded, the card shows today and what's next. */
  calendar: boolean;
  /** Plants you want on Home's step (their ids, at most three). The rest of it shows your newest. */
  homePlants: string[];
  /** Larger words everywhere. */
  bigText: boolean;
  /** From when the tabs were icons with optional names. Kept so an older save reads the same. */
  tabNames: boolean;
}

export interface SaveData {
  v: 2;
  profile: { name: string; look: Look; yard: Yard; onboarded: boolean; created: number };
  game: GameLedger; // everything earned and chosen so far
  rounds: RoundRecord[]; // your study history, each with what it paid
  exams: Exam[];
  settings: Settings;
  seen: Record<string, number>; // one-time moments and Shrubert lines: when they were shown
  /** The round going on now, written about once a minute, so a crash or a restart doesn't lose it. */
  running: RoundRecord | null;
  dev: Dev;
}
/** The Dev panel's clock, and the garden as it was before the first test round, with the real rounds
 *  and choices made since, so test rounds can be taken out again. */
export interface Dev { clock: number; speed: number; before?: GameLedger; since?: ({ round: string } | { choice: Choice })[] }

export const DEFAULT_LOOK: Look = { skin: "warm", hair: "short", hairColor: "brown", shirt: "sage", hat: true };
/** What a save from before the first run asked, with no list of its own, has been showing. */
const OLD_SUBJECTS = ["General", "Maths", "Physical Sciences", "Life Sciences", "English"];
export const DEFAULT_SETTINGS: Settings = {
  roundMin: 25, breakMin: 5, goalMin: 120, scene: "garden", timer: "stem", numbers: true, shrubert: true,
  subjects: ["General"], subject: "General", // the first run asks for your own
  blocking: true, camera: false, flipH: false, flipV: false, countUp: false,
  chime: true, volume: 60, alerts: true, longBreak: true, miniTimer: false,
  planWeek: [null, null, null, null, null, null, null], planOff: [], homePlants: [], camOpen: false, calendar: false, bigText: false, tabNames: false,
};

export function freshSave(now = Date.now()): SaveData {
  return {
    v: 2,
    profile: { name: "", look: { ...DEFAULT_LOOK }, yard: { ...FIRST_YARD }, onboarded: false, created: now },
    game: freshLedger(now), rounds: [], exams: [],
    settings: { ...DEFAULT_SETTINGS, subjects: [...DEFAULT_SETTINGS.subjects] },
    seen: {}, running: null, dev: { clock: 0, speed: 1 },
  };
}

/** Why a save couldn't be opened: it doesn't make sense, or a newer Study Shrub wrote it. */
export class SaveError extends Error {
  constructor(public why: "damaged" | "newer", detail = "") { super(detail || why); }
}

// ---------- rounds, choices and exams ----------
const MAX_ROUND = Math.max(180, T.maxRoundMin); // rounds already saved stay, even if the longest round gets shorter
const CLOCK_SLACK = MIN; // rounds can't overlap by more than this

/**
 * Where a round goes when the PC's clock has moved back since this save last saw it. A finished
 * round is always kept: real study is never thrown away over a clock.
 * - Back by up to CLOCK_TRUST: the round is stamped just after the latest time already seen. So
 *   turning the clock back a day can't fill in a day you missed, and nothing is lost.
 * - Back by more: the clock was wrong before (a flat battery, a mistyped year) and is right now,
 *   so the old reading is dropped.
 */
export function settleClock(r: RoundRecord, rounds: RoundRecord[], clockMax: number): { round: RoundRecord; clockWasWrong: boolean } {
  const near = (t: number) => t - r.end <= CLOCK_TRUST;
  let floor = 0;
  for (const x of rounds) if (near(x.end)) floor = Math.max(floor, x.end - CLOCK_SLACK);
  let shift = Math.max(0, floor - r.start);
  if (near(clockMax)) shift = Math.max(shift, clockMax - CLOCK_SLACK - r.end);
  const at = (t: number) => t + shift;
  const round = shift ? { ...r, start: at(r.start), end: at(r.end), deductions: r.deductions.map((d) => ({ ...d, at: at(d.at) })) } : r;
  return { round, clockWasWrong: clockMax > 0 && !near(clockMax) };
}

function cleanPaid(x: unknown): Paid {
  const p = obj(x);
  const exams = Object.fromEntries(Object.entries(obj(p.exams)).filter(([k, v]) => ID.test(k) && typeof v === "number").map(([k, v]) => [k, num(v, 0, 1e4, 0)]));
  return {
    score: num(p.score, 0, 100, 0), grade: oneOf(p.grade, ["clean", "good", "rough"] as const, "good"),
    xp: num(p.xp, 0, 1e6, 0), nectar: num(p.nectar, 0, 1e6, 0), growth: num(p.growth, 0, 1e6, 0),
    ...(p.held === true ? { held: true } : {}), ...(typeof p.drop === "string" ? { drop: str(p.drop, 80) } : {}), ...(Object.keys(exams).length ? { exams } : {}),
  };
}

export function cleanRound(x: unknown): RoundRecord | null {
  const r = obj(x);
  const id = str(r.id, 64);
  const start = num(r.start, 0, 8.64e15, NaN);
  const end = num(r.end, 0, 8.64e15, NaN);
  if (!ID.test(id) || !(start >= EARLIEST) || !(end > start)) return null;
  const span = (end - start) / MIN;
  if (span > MAX_ROUND * 4) return null; // a round can be paused, but not for hours on end
  const focused = num(r.focused, 0, Math.min(MAX_ROUND, span + 0.5), 0);
  const deductions: Deduction[] = arr(r.deductions, 200).flatMap((d) => {
    const o = obj(d);
    const kind = oneOf(o.kind, ["site", "app", "phone", "away"] as const, "site");
    if (!["site", "app", "phone", "away"].includes(o.kind as string)) return [];
    return [{ kind, at: num(o.at, start, end, start), what: str(o.what, 120) || undefined, undone: bool(o.undone, false) || undefined }];
  });
  return {
    id, start, end, focused, deductions,
    planned: num(r.planned, 1, MAX_ROUND, 25),
    subject: str(r.subject, 40, "General") || "General",
    camera: bool(r.camera, false),
    ended: oneOf(r.ended, ["done", "early"] as const, "done"),
    guarded: bool(r.guarded, false) || undefined,
    onTime: bool(r.onTime, false) || undefined,
    goal: r.goal === undefined ? undefined : num(r.goal, 15, 720, 120),
    test: bool(r.test, false) || undefined,
    topic: r.topic === undefined ? undefined : plain(r.topic, 40) || undefined,
    paid: r.paid === undefined ? undefined : cleanPaid(r.paid),
  };
}

/** A real day, as a key. */
const isDay = (k: string) => { const d = /^\d{4}-\d{2}-\d{2}$/.test(k) ? new Date(`${k}T12:00:00Z`) : null; return !!d && !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === k; };

const CHOICE_KINDS = ["grow", "rename", "move", "equip", "pick", "buy", "ascend", "devExplore", "devRaider", "planDay", "holiday", "holidayEnd"] as const;
export function cleanChoice(x: unknown): Choice | null {
  const c = obj(x);
  const id = str(c.id, 64);
  const at = num(c.at, EARLIEST, 8.64e15, NaN);
  const kind = c.kind as Choice["kind"];
  if (!ID.test(id) || !(at >= EARLIEST) || !(CHOICE_KINDS as readonly string[]).includes(kind)) return null;
  const base = { id, at };
  switch (kind) {
    case "grow": return { ...base, kind, species: str(c.species, 40) };
    case "rename": return { ...base, kind, plant: str(c.plant, 80), name: cleanName(c.name) };
    case "move": return { ...base, kind, plant: str(c.plant, 80), spot: num(c.spot, 0, 100_000, 0) | 0 };
    case "equip": return { ...base, kind, item: str(c.item, 80) };
    case "pick": return { ...base, kind, pair: num(c.pair, 0, PAIRS.length - 1, 0) | 0, side: oneOf(c.side, ["a", "b"] as const, "a") };
    case "buy": return { ...base, kind, item: str(c.item, 40), ...(c.trait === undefined ? {} : { trait: str(c.trait, 20) }) };
    case "ascend": return { ...base, kind, pair: num(c.pair, 0, PAIRS.length - 1, 0) | 0 };
    case "devExplore": return { ...base, kind, minutes: num(c.minutes, 0, 2000, 0) };
    case "holiday": case "holidayEnd": {
      const from = str(c.from, 10), to = str(c.to, 10);
      if (!isDay(from) || (kind === "holiday" && !isDay(to))) return null;
      return kind === "holiday" ? { ...base, kind, from, to } : { ...base, kind, from };
    }
    case "planDay": {
      const day = str(c.day, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
      const blocks = arr(c.blocks, 8).flatMap((b) => {
        const o = obj(b);
        const subject = str(o.subject, 40).trim();
        const rounds = num(o.rounds, 1, 12, 1) | 0;
        if (!subject) return [];
        return [{ examId: str(o.examId, 64), subject, rounds, min: num(o.min, 5, 720, 25) | 0,
          kind: oneOf(o.kind, ["learn", "review", "mixed", "eve", "fresh", "work"] as const, "review"),
          topics: arr(o.topics, 6).map((t) => plain(t, 40)).filter(Boolean) }];
      });
      if (!blocks.length) return null;
      return { ...base, kind, day, blocks };
    }
    default: return { ...base, kind } as Choice;
  }
}

/** Topic names are plain text (no markup characters), 40 at most, no repeats. */
export function cleanTopics(list: unknown[]): { name: string; conf: 0 | 1 | 2 | 3 }[] {
  const out: { name: string; conf: 0 | 1 | 2 | 3 }[] = [];
  for (const t of list.slice(0, 40)) {
    const o = obj(t);
    const name = plain(o.name, 40);
    if (!name || out.some((x) => x.name.toLowerCase() === name.toLowerCase())) continue;
    out.push({ name, conf: (num(o.conf, 0, 3, 0) | 0) as 0 | 1 | 2 | 3 });
  }
  return out;
}

export function cleanExam(x: unknown): Exam | null {
  const e = obj(x);
  const id = str(e.id, 64);
  const date = num(e.date, EARLIEST, 8.64e15, NaN);
  if (!ID.test(id) || !(date >= EARLIEST)) return null;
  return {
    id, date,
    subject: str(e.subject, 40, "General") || "General",
    kind: oneOf(e.kind, ["test", "exam", "project"] as const, "exam"),
    title: str(e.title, 60),
    goalMin: num(e.goalMin, 30, 6000, 600),
    created: num(e.created, EARLIEST, 8.64e15, date - 30 * DAY),
    test: bool(e.test, false) || undefined,
    how: e.how === undefined ? undefined : oneOf(e.how, ["Rough", "Okay", "Went well"] as const, "Okay"),
    mark: e.mark === undefined ? undefined : num(e.mark, 0, 100, 0) | 0,
    size: e.size === undefined ? undefined : oneOf(e.size, ["quiz", "small", "medium", "large", "huge"] as const, "medium"),
    hard: e.hard === undefined ? undefined : oneOf(e.hard, ["easy", "okay", "hard"] as const, "okay"),
    topics: Array.isArray(e.topics) ? cleanTopics(e.topics) : undefined,
    fullMin: e.fullMin === undefined ? undefined : num(e.fullMin, 30, 6000, 600),
    series: typeof e.series === "string" && ID.test(e.series) ? str(e.series, 64) : undefined,
  };
}

// ---------- the ledger ----------
const need = (ok: unknown, what: string): void => { if (!ok) throw new SaveError("damaged", what); };
// a hair under zero is only rounding, so it never counts as damage
const isNum = (x: unknown, lo = -0.01, hi = LATEST) => typeof x === "number" && Number.isFinite(x) && x >= lo && x <= hi;
const isStr = (x: unknown, max = 200) => typeof x === "string" && x.length <= max;
const strs = (x: unknown) => Array.isArray(x) && x.every((s) => isStr(s));
const nums = (x: unknown) => !!x && typeof x === "object" && !Array.isArray(x) && Object.values(x).every((n) => isNum(n));
const SPECIES = new Set(ALL_SPECIES.map((s) => s.key));

function checkBoss(b: Boss | null, what: string) {
  if (b === null) return;
  need(b && typeof b === "object" && isStr(b.key) && isStr(b.name) && isStr(b.the) && b.family in FAMILY_NAMES, what);
  need(["raider", "tutorial", "guardian"].includes(b.kind) && isNum(b.hp) && isNum(b.max, 1) && isNum(b.region) && isNum(b.rounds) && isNum(b.started) && isStr(b.startDay, 10), what);
  need(Array.isArray(b.mechanics) && b.mechanics.every((m) => MECHANIC_KEYS.includes(m)), what);
}

function checkGrowing(g: Growing | null, what: string) {
  need(g === null || (g && isStr(g.id) && SPECIES.has(g.species) && isNum(g.grown) && isNum(g.need, 1) && isNum(g.started) && isNum(g.rounds) && isNum(g.focusMin) && isNum(g.cleanMin) && nums(g.subjects)), what);
}

/** The parts only older ledgers have, until upgradeLedger moves them over. */
function checkOld(l: OldLedger) {
  for (const k of ["dropMisses", "exploreNeed", "siegeClock", "raiderEvery", "actAtAscend"] as const) need(isNum(l[k]), k);
  for (const k of ["guardianReady", "forceRaider"] as const) need(typeof l[k] === "boolean", k);
  for (const k of ["learned", "firstDropWeeks"] as const) need(strs(l[k]), k);
  need(nums(l.held) && isNum(l.held.nectar) && isNum(l.held.growth), "held");
  checkBoss(l.guardian, "guardian");
  checkBoss(l.siege, "siege");
}
function checkNew(l: GameLedger) {
  const side = (x: unknown) => x === "a" || x === "b";
  const pair = (x: unknown) => Number.isInteger(x) && isNum(x, 0, PAIRS.length - 1);
  for (const k of ["stop", "held", "offered", "packets"] as const) need(isNum(l[k]), k);
  for (const k of ["force", "dayCrown"] as const) need(typeof l[k] === "boolean", k);
  need(Array.isArray(l.picks) && l.picks.length === PAIRS.length && l.picks.every((c) => c === null || (c && side(c.side) && (c.was === undefined || (side(c.was) && isStr(c.from, 10))))), "picks");
  need(Array.isArray(l.kept) && l.kept.every(pair), "kept");
  need(strs(l.seeds) && l.seeds.every((k) => SPECIES.has(k)), "seeds");
  need(l.rain && isStr(l.rain.week, 10) && isNum(l.rain.used), "rain");
  need(l.goldenUntil === null || isStr(l.goldenUntil, 10), "golden");
  if (l.rules >= 3) need(l.golden && isNum(l.golden.min) && isNum(l.golden.owed) && typeof l.golden.first === "boolean", "golden");
  need(Array.isArray(l.opened) && l.opened.every((t) => ["stats", "shop", "hero", "map"].includes(t)), "tabs");
  need(l.moved === null || (l.moved && isNum(l.moved.nectar) && isNum(l.moved.abilities)), "moved");
  checkGrowing(l.bed2, "second bed");
  checkBoss(l.pest, "pest");
  need(l.away === undefined || (Array.isArray(l.away) && l.away.length <= 1000 && l.away.every((h) => h && isStr(h.from, 10) && isStr(h.to, 10) && isDay(h.from) && isDay(h.to) && h.from <= h.to)), "holidays");
}

/** Checks that a ledger makes sense and gives it back, or throws. It holds everything someone has
 *  earned, so nothing in it is quietly dropped or reset. */
export function checkLedger(x: unknown): Ledger {
  need(x && typeof x === "object", "no ledger");
  const l = x as Ledger;
  if (isNum(l.rules) && l.rules > RULES) throw new SaveError("newer");
  for (const k of ["rules", "totalMin", "xp", "nectar", "nectarCarry", "nectarSpent", "nectarShop", "bank", "pity", "region", "explored",
    "cleanRounds", "goodRounds", "longRounds", "ascensions", "peakLevel"] as const) need(isNum(l[k]), k);
  for (const k of ["level", "xpCost", "maxLevel"] as const) need(isNum(l[k], 1), k);
  for (const k of ["firstStarted", "tutorialDone"] as const) need(typeof l[k] === "boolean", k);
  for (const k of ["owned", "gifts", "kindsFinished"] as const) need(strs(l[k]), k);
  for (const k of ["lastDay", "lastStoneDay"] as const) need(l[k] === null || isStr(l[k], 10), k);
  for (const k of ["subjects", "lastStudied"] as const) need(nums(l[k]), k);
  need(nums(l.legacy) && Object.keys(l.legacy).every((k) => (LEGACY_KEYS as string[]).includes(k)), "legacy");
  if (l.rules >= 2) checkNew(l as GameLedger); else checkOld(l as OldLedger);
  checkGrowing(l.growing, "growing");
  need(Array.isArray(l.garden) && l.garden.every((p) => p && isStr(p.id) && SPECIES.has(p.species) && isNum(p.spot) && isNum(p.finished) && isNum(p.focusMin) && isNum(p.rounds) && nums(p.subjects) && isStr(p.nickname, 24) && cleanName(p.nickname) === p.nickname), "garden");
  need(Array.isArray(l.items) && l.items.every((i) => i && isStr(i.id) && i.base in BASES && BASES[i.base].slot === i.slot && RARITIES.includes(i.rarity) && isNum(i.region) && strs(i.traits) && isStr(i.from)), "items");
  need(l.equipped && (["tool", "outfit", "charm", "hat"] as Slot[]).every((s) => l.items.some((i) => i.id === l.equipped[s] && i.slot === s)), "equipped");
  need(Array.isArray(l.bossesBeaten), "bosses");
  for (const b of l.bossesBeaten) { need(b && isNum(b.at) && isNum(b.rounds), "bosses"); checkBoss(b.boss, "bosses"); }
  const day = /^\d{4}-\d{2}-\d{2}$/;
  need(l.days && Object.entries(l.days).every(([k, d]) => day.test(k) && d && isNum(d.min) && isNum(d.rounds) && nums(d.subjects)), "days");
  need(l.planDays && Object.entries(l.planDays).every(([k, d]) => day.test(k) && d && isNum(d.at) && Array.isArray(d.blocks) && d.blocks.every((b) => b && isStr(b.subject) && isNum(b.min) && isNum(b.rounds) && strs(b.topics))), "plans");
  need(l.exams && Object.values(l.exams).every((e) => e && isNum(e.progress) && (e.beatenAt === null || isNum(e.beatenAt)) && isNum(e.nectar)), "exams");
  need(Array.isArray(l.recent) && l.recent.every((o) => o && cleanRound(o.round) && isNum(o.score) && isNum(o.xp) && Array.isArray(o.levels) && Array.isArray(o.exams) && strs(o.perks)), "recent");
  return l;
}

// ---------- the whole save ----------
/** Opens a save of any version, or throws a SaveError. */
export function readSave(raw: unknown, now = Date.now()): SaveData {
  const s = obj(raw);
  if (typeof s.v === "number" && s.v > 2) throw new SaveError("newer");
  if (s.v !== 1 && s.v !== 2) throw new SaveError("damaged", "not a save");
  const p = obj(s.profile);
  const l = obj(p.look), yard = obj(p.yard);
  const st = obj(s.settings);
  const d = obj(s.dev);
  const subjects = arr(st.subjects, MAX_SUBJECTS).map((x) => str(x, 40)).filter(Boolean);
  const seen: Record<string, number> = {};
  for (const [k, v] of Object.entries(obj(s.seen)).slice(0, 50_000)) if (typeof v === "number" && k.length <= 80) seen[k] = v;
  // the Dev clock only exists in builds with the Dev panel
  const clock = DEV_TOOLS ? { clock: num(d.clock, 0, 3650 * DAY, 0), speed: num(d.speed, 1, 120, 1) } : { clock: 0, speed: 1 };
  const created = num(p.created, EARLIEST, LATEST, now);
  const base = {
    v: 2 as const,
    profile: {
      name: str(p.name, 24).trim(),
      onboarded: bool(p.onboarded, false),
      created,
      look: {
        skin: oneOf(l.skin, ["light", "warm", "tan", "deep", "darker"] as const, "warm"),
        hair: oneOf(l.hair, ["short", "crop", "bob", "curls", "pony", "long"] as const, "short"),
        hairColor: oneOf(l.hairColor, ["black", "brown", "light brown", "auburn", "ginger", "blonde", "grey"] as const, "brown"),
        shirt: oneOf(l.shirt, ALL_SHIRTS, "sage"),
        hat: bool(l.hat, true),
      },
      yard: Object.fromEntries(YARD_PARTS.map((k) => [k, oneOf(yard[k], ["", ...Object.keys(YARD[k])], "")])) as Yard,
    },
    settings: {
      roundMin: num(st.roundMin, T.minRoundMin, T.maxSetRoundMin, 25) | 0,
      breakMin: num(st.breakMin, 1, 30, 5) | 0,
      goalMin: num(st.goalMin, 15, 720, 120) | 0,
      scene: oneOf(st.scene, ["garden", "sky", "nook", "greenhouse"] as const, "garden"),
      timer: oneOf(st.timer, ["stem", "blocks", "disc", "ring", "sun", "bar", "numbers"] as const, "stem"),
      numbers: bool(st.numbers, true),
      shrubert: bool(st.shrubert, true),
      subjects: subjects.length ? [...new Set(subjects)] : [...OLD_SUBJECTS],
      subject: str(st.subject, 40, "General") || "General",
      blocking: bool(st.blocking, true),
      camera: bool(st.camera, true), // on for saves from before it was asked: it was on for them
      flipH: bool(st.flipH, false),
      flipV: bool(st.flipV, false),
      countUp: bool(st.countUp, false),
      chime: bool(st.chime, true), volume: num(st.volume, 0, 100, 60),
      alerts: bool(st.alerts, true),
      longBreak: bool(st.longBreak, true), miniTimer: bool(st.miniTimer, false),
      planWeek: Array.from({ length: 7 }, (_, i) => { const v = Array.isArray(st.planWeek) ? st.planWeek[i] : null; return v === null || v === undefined ? null : num(v, 0, 720, 120) | 0; }),
      planOff: [...new Set(arr(st.planOff, 120).filter((k): k is string => typeof k === "string" && /^\d{4}-\d{2}-\d{2}$/.test(k)))],
      camOpen: st.camOpen === true,
      calendar: st.calendar === true,
      bigText: st.bigText === true,
      tabNames: st.tabNames === true,
      homePlants: [...new Set(arr(st.homePlants, 3).filter((k): k is string => typeof k === "string" && k.length <= 60))],
    },
    seen,
  };
  if (s.v === 1) {
    const c = convertV1(s, created, now + clock.clock, clock);
    const { before, ...dev } = c.dev;
    return { ...base, ...c, game: upgradeLedger(c.game), dev: { ...dev, ...(before ? { before: upgradeLedger(before) } : {}) }, running: null };
  }
  const rounds = uniq(arr(s.rounds, 50_000).map(cleanRound)).sort((a, b) => a.start - b.start);
  const running = s.running ? cleanRound(s.running) : null;
  return {
    ...base, rounds,
    game: upgradeLedger(checkLedger(s.game)),
    exams: uniq(arr(s.exams, 500).map(cleanExam)),
    running: running && !rounds.some((r) => r.id === running.id) ? running : null,
    dev: { ...clock, ...(DEV_TOOLS && d.before ? cleanTestBase(d) : {}) },
  };
}

function cleanTestBase(d: Record<string, unknown>): Pick<Dev, "before" | "since"> {
  try {
    const since = arr(d.since, 100_000).flatMap((x): NonNullable<Dev["since"]> => {
      const o = obj(x);
      if (typeof o.round === "string") return [{ round: o.round }];
      const choice = cleanChoice(o.choice);
      return choice ? [{ choice }] : [];
    });
    return { before: upgradeLedger(checkLedger(d.before)), since };
  } catch { return {}; } // only the Dev panel's undo is lost
}

/** The rounds and choices to settle again on top of `before`. */
export const movesSince = (d: Dev, rounds: RoundRecord[]): Move[] => (d.since ?? []).flatMap((x): Move[] => {
  if ("choice" in x) return [{ choice: x.choice }];
  const round = rounds.find((r) => r.id === x.round);
  return round ? [{ round }] : [];
});
