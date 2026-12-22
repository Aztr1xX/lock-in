// The one place the app's data lives. Rounds, choices, exams, settings and your gardener are
// saved; everything else (levels, Nectar, the garden, bosses) is worked out from them by the
// engine every time they change.
//
// In the app the save is a file in Lock In's data folder (written by the Rust side, with a
// backup). In a plain browser, used for testing, it falls back to localStorage.

import { invoke } from "@tauri-apps/api/core";
import { replay, MIN, HOUR, DAY, type Game } from "./engine";
import { T } from "./tuning";
import type { Choice, Deduction, Exam, Look, RoundRecord } from "./types";
import { ALL_SHIRTS, BASE_SHIRTS, SHOP, GIFTS } from "./extras";
import { planNow, blocksToFix, type PlanNow } from "./planView";
import { estimateGoalMin } from "./planner";

export const inTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
export const DEV_TOOLS = typeof __DEV_TOOLS__ === "undefined" ? true : __DEV_TOOLS__;

export type Scene = "garden" | "sky" | "nook" | "greenhouse";
export type TimerStyle = "stem" | "blocks" | "disc" | "ring" | "sun" | "bar" | "numbers";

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
  camera: boolean;
  /** Mirror the camera left to right / turn it upside down (a camera mounted that way). */
  flipH: boolean;
  flipV: boolean;
  /** Rounds count up from zero with no set length (Flowtime); the break is a fifth of the focus. */
  countUp: boolean;
  /** A soft chime when a round or break ends. */
  chime: boolean;
  /** A Windows notification and a flashing taskbar button when a round or break ends out of sight. */
  alerts: boolean;
  /** A longer break after every 4th round of the day. */
  longBreak: boolean;
  /** The exam planner: minutes you have each weekday (Monday first; null = your daily goal), and days off. */
  planWeek: (number | null)[];
  planOff: string[];
}

export interface SaveData {
  v: 1;
  profile: { name: string; look: Look; onboarded: boolean; created: number };
  rounds: RoundRecord[];
  choices: Choice[];
  exams: Exam[];
  settings: Settings;
  seen: Record<string, number>; // one-time moments and Shrubert lines: when they were shown
  dev: { clock: number; speed: number };
}

export const DEFAULT_LOOK: Look = { skin: "warm", hair: "short", hairColor: "brown", shirt: "sage", hat: true };
export const DEFAULT_SETTINGS: Settings = {
  roundMin: 25, breakMin: 5, goalMin: 120, scene: "garden", timer: "stem", numbers: true, shrubert: true,
  subjects: ["General", "Maths", "Physical Sciences", "Life Sciences", "English"], subject: "General",
  blocking: true, camera: true, flipH: false, flipV: false, countUp: false,
  chime: true, alerts: true, longBreak: true,
  planWeek: [null, null, null, null, null, null, null], planOff: [],
};

export function freshSave(now = Date.now()): SaveData {
  return {
    v: 1,
    profile: { name: "", look: { ...DEFAULT_LOOK }, onboarded: false, created: now },
    rounds: [], choices: [], exams: [],
    settings: { ...DEFAULT_SETTINGS, subjects: [...DEFAULT_SETTINGS.subjects] },
    seen: {}, dev: { clock: 0, speed: 1 },
  };
}

// ---------- checking a save ----------
// Whatever is on disk is treated as untrusted: anything malformed is dropped rather than
// trusted, so a damaged or hand-edited file can't crash the app or create impossible rounds.
const num = (x: unknown, lo: number, hi: number, d: number) => (typeof x === "number" && Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d);
const str = (x: unknown, max: number, d = "") => (typeof x === "string" ? x.slice(0, max) : d);
const bool = (x: unknown, d: boolean) => (typeof x === "boolean" ? x : d);
const oneOf = <K extends string>(x: unknown, list: readonly K[], d: K): K => (list.includes(x as K) ? (x as K) : d);
const arr = (x: unknown, max: number): unknown[] => (Array.isArray(x) ? x.slice(-max) : []);
const obj = (x: unknown): Record<string, unknown> => (x && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, unknown>) : {});
const ID = /^[A-Za-z0-9_-]{1,64}$/;
const EARLIEST = Date.UTC(2025, 0, 1);

/** Rounds can't overlap: two rounds at once means the PC clock was moved back to log time twice. */
const CLOCK_SLACK = MIN;
const CLOCK_TRUST = 36 * HOUR; // see settleClock
function noOverlap(rounds: RoundRecord[]): RoundRecord[] {
  const out: RoundRecord[] = [];
  for (const r of rounds) if (!out.length || r.start >= out[out.length - 1].end - CLOCK_SLACK) out.push(r);
  return out;
}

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

function cleanRound(x: unknown): RoundRecord | null {
  const r = obj(x);
  const id = str(r.id, 64);
  const start = num(r.start, 0, 8.64e15, NaN);
  const end = num(r.end, 0, 8.64e15, NaN);
  if (!ID.test(id) || !(start >= EARLIEST) || !(end > start)) return null;
  const span = (end - start) / MIN;
  if (span > T.maxRoundMin * 4) return null; // a round can be paused, but not for hours on end
  const focused = num(r.focused, 0, Math.min(T.maxRoundMin, span + 0.5), 0);
  const deductions: Deduction[] = arr(r.deductions, 200).flatMap((d) => {
    const o = obj(d);
    const kind = oneOf(o.kind, ["site", "app", "phone", "away"] as const, "site");
    if (!["site", "app", "phone", "away"].includes(o.kind as string)) return [];
    return [{ kind, at: num(o.at, start, end, start), what: str(o.what, 120) || undefined, undone: bool(o.undone, false) || undefined }];
  });
  return {
    id, start, end, focused, deductions,
    planned: num(r.planned, 1, T.maxRoundMin, 25),
    subject: str(r.subject, 40, "General") || "General",
    camera: bool(r.camera, false),
    ended: oneOf(r.ended, ["done", "early"] as const, "done"),
    guarded: bool(r.guarded, false) || undefined,
    test: bool(r.test, false) || undefined,
    topic: r.topic === undefined ? undefined : str(r.topic, 40).replace(/[<>{}\[\]`\\]/g, "").trim() || undefined,
  };
}

const CHOICE_KINDS = ["grow", "rename", "move", "plant", "clear", "equip", "learn", "resetTree", "challenge", "buy", "ascend", "devExplore", "devRaider", "planDay"] as const;
/** A nickname: letters, numbers, spaces and simple punctuation, nothing that could be markup. */
const cleanName = (x: unknown) => str(x, 24).replace(/[^\p{L}\p{N} .,'!?&-]/gu, "").replace(/\s+/g, " ").trim();
function cleanChoice(x: unknown): Choice | null {
  const c = obj(x);
  const id = str(c.id, 64);
  const at = num(c.at, EARLIEST, 8.64e15, NaN);
  const kind = c.kind as Choice["kind"];
  // choices from before 0.3 that no longer mean anything (harvests, crafting...) are dropped here
  if (!ID.test(id) || !(at >= EARLIEST) || !(CHOICE_KINDS as readonly string[]).includes(kind)) return null;
  const base = { id, at };
  switch (kind) {
    case "grow": return { ...base, kind, species: str(c.species, 40) };
    case "rename": return { ...base, kind, plant: str(c.plant, 80), name: cleanName(c.name) };
    case "move": return { ...base, kind, plant: str(c.plant, 80), spot: num(c.spot, 0, 100_000, 0) | 0 };
    case "plant": return { ...base, kind, plot: num(c.plot, 0, 99, 0) | 0, species: str(c.species, 40), golden: bool(c.golden, false) };
    case "clear": return { ...base, kind, plot: num(c.plot, 0, 99, 0) | 0 };
    case "equip": return { ...base, kind, item: str(c.item, 80) };
    case "learn": return { ...base, kind, node: str(c.node, 20) };
    case "buy": return { ...base, kind, item: str(c.item, 40), ...(c.trait === undefined ? {} : { trait: str(c.trait, 20) }) };
    case "ascend": return { ...base, kind, perk: str(c.perk, 20) };
    case "devExplore": return { ...base, kind, minutes: num(c.minutes, 0, 2000, 0) };
    case "planDay": {
      const day = str(c.day, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
      const blocks = arr(c.blocks, 8).flatMap((b) => {
        const o = obj(b);
        const subject = str(o.subject, 40).trim();
        const rounds = num(o.rounds, 1, 12, 1) | 0;
        if (!subject) return [];
        return [{ examId: str(o.examId, 64), subject, rounds, min: num(o.min, 5, 720, 25) | 0,
          kind: oneOf(o.kind, ["learn", "review", "mixed", "eve", "fresh"] as const, "review"),
          topics: arr(o.topics, 6).map((t) => str(t, 40).replace(/[<>{}\[\]`\\]/g, "").trim()).filter(Boolean) }];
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
    const name = str(o.name, 40).replace(/[<>{}\[\]`\\]/g, "").trim();
    if (!name || out.some((x) => x.name.toLowerCase() === name.toLowerCase())) continue;
    out.push({ name, conf: (num(o.conf, 0, 3, 0) | 0) as 0 | 1 | 2 | 3 });
  }
  return out;
}

function cleanExam(x: unknown): Exam | null {
  const e = obj(x);
  const id = str(e.id, 64);
  const date = num(e.date, EARLIEST, 8.64e15, NaN);
  if (!ID.test(id) || !(date >= EARLIEST)) return null;
  return {
    id, date,
    subject: str(e.subject, 40, "General") || "General",
    kind: oneOf(e.kind, ["test", "exam"] as const, "exam"),
    title: str(e.title, 60),
    goalMin: num(e.goalMin, 30, 6000, 600),
    created: num(e.created, EARLIEST, 8.64e15, date - 30 * DAY),
    test: bool(e.test, false) || undefined,
    how: e.how === undefined ? undefined : oneOf(e.how, ["Rough", "Okay", "Went well"] as const, "Okay"),
    mark: e.mark === undefined ? undefined : num(e.mark, 0, 100, 0) | 0,
    size: e.size === undefined ? undefined : oneOf(e.size, ["small", "medium", "large", "huge"] as const, "medium"),
    hard: e.hard === undefined ? undefined : oneOf(e.hard, ["easy", "okay", "hard"] as const, "okay"),
    topics: Array.isArray(e.topics) ? cleanTopics(e.topics) : undefined,
  };
}

export function cleanSave(raw: unknown, now = Date.now()): SaveData {
  const s = obj(raw);
  const f = freshSave(now);
  if (s.v !== 1) return f;
  const p = obj(s.profile);
  const l = obj(p.look);
  const st = obj(s.settings);
  const d = obj(s.dev);
  const subjects = arr(st.subjects, 20).map((x) => str(x, 40)).filter(Boolean);
  const seen: Record<string, number> = {};
  for (const [k, v] of Object.entries(obj(s.seen)).slice(0, 2000)) if (typeof v === "number" && k.length <= 80) seen[k] = v;
  const uniq = <X extends { id: string }>(xs: (X | null)[]) => { const ids = new Set<string>(); return xs.filter((x): x is X => !!x && !ids.has(x.id) && !!ids.add(x.id)); };
  return {
    v: 1,
    profile: {
      name: str(p.name, 24).trim(),
      onboarded: bool(p.onboarded, false),
      created: num(p.created, EARLIEST, 8.64e15, now),
      look: {
        skin: oneOf(l.skin, ["light", "warm", "tan", "deep", "darker"] as const, "warm"),
        hair: oneOf(l.hair, ["short", "crop", "bob", "curls", "pony", "long"] as const, "short"),
        hairColor: oneOf(l.hairColor, ["black", "brown", "light brown", "auburn", "ginger", "blonde", "grey"] as const, "brown"),
        shirt: oneOf(l.shirt, ALL_SHIRTS, "sage"),
        hat: bool(l.hat, true),
      },
    },
    rounds: noOverlap(uniq(arr(s.rounds, 50_000).map(cleanRound)).sort((a, b) => a.start - b.start)),
    choices: uniq(arr(s.choices, 100_000).map(cleanChoice)),
    exams: uniq(arr(s.exams, 500).map(cleanExam)),
    settings: {
      roundMin: num(st.roundMin, T.minRoundMin, T.maxSetRoundMin, 25) | 0,
      breakMin: num(st.breakMin, 1, 30, 5) | 0,
      goalMin: num(st.goalMin, 15, 720, 120) | 0,
      scene: oneOf(st.scene, ["garden", "sky", "nook", "greenhouse"] as const, "garden"),
      timer: oneOf(st.timer, ["stem", "blocks", "disc", "ring", "sun", "bar", "numbers"] as const, "stem"),
      numbers: bool(st.numbers, true),
      shrubert: bool(st.shrubert, true),
      subjects: subjects.length ? [...new Set(subjects)] : [...DEFAULT_SETTINGS.subjects],
      subject: str(st.subject, 40, "General") || "General",
      blocking: bool(st.blocking, true),
      camera: bool(st.camera, true),
      flipH: bool(st.flipH, false),
      flipV: bool(st.flipV, false),
      countUp: bool(st.countUp, false),
      chime: bool(st.chime, true),
      alerts: bool(st.alerts, true),
      longBreak: bool(st.longBreak, true),
      planWeek: Array.from({ length: 7 }, (_, i) => { const v = Array.isArray(st.planWeek) ? st.planWeek[i] : null; return v === null || v === undefined ? null : num(v, 0, 720, 120) | 0; }),
      planOff: [...new Set(arr(st.planOff, 120).filter((k): k is string => typeof k === "string" && /^\d{4}-\d{2}-\d{2}$/.test(k)))],
    },
    seen,
    // the Dev clock only exists in builds with the Dev panel
    dev: DEV_TOOLS ? { clock: num(d.clock, 0, 3650 * DAY, 0), speed: num(d.speed, 1, 120, 1) } : { clock: 0, speed: 1 },
  };
}

// ---------- the store ----------
const LS_KEY = "lockin.save.v1";
const CLOCK_MAX = "clock.max";
const uid = () => (crypto.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32);

class Store {
  data = $state.raw<SaveData>(freshSave());
  loaded = $state(false);
  saveError = $state("");
  tick = $state(Date.now());
  now = $derived(this.tick + this.data.dev.clock);
  game: Game = $derived(replay({ rounds: this.data.rounds, choices: this.data.choices, exams: this.data.exams, created: this.data.profile.created }, Math.max(this.now, this.lastEnd())));
  /** The exam plan (worked out, never saved, except today's, which is fixed once a day). */
  plan: PlanNow | null = $derived(planNow(this.game, this.data));
  /** Fix today's plan the first time it's shown, so keeping it means what you saw. */
  fixTodayPlan() {
    const p = this.plan;
    if (!p || p.fixed || !p.today.length) return;
    this.choose("planDay", { day: this.game.today, blocks: blocksToFix(p, this.data.settings.roundMin) });
  }
  /** Your gardener as drawn: a shirt you don't own (a hand-edited save) shows as the sage one. */
  look: Look = $derived.by(() => {
    const l = this.data.profile.look;
    if (BASE_SHIRTS.includes(l.shirt)) return l;
    const it = [...SHOP, ...GIFTS].find((x) => x.kind === "shirt" && x.art === l.shirt);
    return it && this.game.owned.has(it.key) ? l : { ...l, shirt: "sage" };
  });
  private timer = 0;
  private ticker = 0;

  async load() {
    let raw: unknown = null;
    try {
      const text = inTauri ? ((await invoke("save_read")) as string | null) : localStorage.getItem(LS_KEY);
      if (text) raw = JSON.parse(text);
    } catch {
      raw = null;
    }
    this.data = raw ? cleanSave(raw) : freshSave();
    this.loaded = true;
    clearInterval(this.ticker);
    this.ticker = window.setInterval(() => (this.tick = Date.now()), 15_000);
  }

  private set(next: SaveData) {
    // remember the latest time this save has seen, so a clock moved back can't log rounds in the past
    const real = this.tick + next.dev.clock;
    if (!(next.seen[CLOCK_MAX] >= real)) next = { ...next, seen: { ...next.seen, [CLOCK_MAX]: real } };
    this.data = next;
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.flush(), 250);
  }

  async flush() {
    clearTimeout(this.timer);
    const text = JSON.stringify(this.data);
    try {
      if (inTauri) await invoke("save_write", { data: text });
      else localStorage.setItem(LS_KEY, text);
      this.saveError = "";
    } catch (e) {
      this.saveError = String(e);
    }
  }

  /** When the newest round ended. After the clock moved back this can be a little ahead of now, and the
   *  game carries on from there. Rounds dated much later came from a wrong clock and wait their turn. */
  private lastEnd(): number {
    return this.data.rounds.reduce((m, r) => (r.end - this.now <= CLOCK_TRUST ? Math.max(m, r.end) : m), 0);
  }

  refreshNow() { this.tick = Date.now(); }

  // ---------- profile and settings ----------
  setProfile(p: Partial<SaveData["profile"]>) { this.set({ ...this.data, profile: { ...this.data.profile, ...p } }); }
  setLook(l: Partial<Look>) { this.setProfile({ look: { ...this.data.profile.look, ...l } }); }
  setSettings(s: Partial<Settings>) { this.set({ ...this.data, settings: { ...this.data.settings, ...s } }); }
  markSeen(key: string) { if (!this.data.seen[key]) this.set({ ...this.data, seen: { ...this.data.seen, [key]: this.now } }); }

  // ---------- rounds ----------
  addRound(r: Omit<RoundRecord, "id"> & { id?: string }): RoundRecord {
    const clean = cleanRound({ ...r, id: r.id ?? uid() });
    if (!clean) throw new Error("That round doesn't add up.");
    const { round, clockWasWrong } = settleClock(clean, this.data.rounds, this.data.seen[CLOCK_MAX] ?? 0);
    const seen = { ...this.data.seen };
    if (clockWasWrong) delete seen[CLOCK_MAX]; // set() starts it again from the right time
    this.set({ ...this.data, seen, rounds: [...this.data.rounds, round].sort((a, b) => a.start - b.start) });
    return round;
  }
  /** "That wasn't me": undo one deduction. */
  undoDeduction(roundId: string, index: number, undone = true) {
    this.set({
      ...this.data,
      rounds: this.data.rounds.map((r) => (r.id !== roundId ? r : { ...r, deductions: r.deductions.map((d, i) => (i === index ? { ...d, undone: undone || undefined } : d)) })),
    });
  }

  // ---------- choices ----------
  choose<K extends Choice["kind"]>(kind: K, fields: Omit<Extract<Choice, { kind: K }>, "id" | "at" | "kind">): string | null {
    const c = cleanChoice({ ...fields, kind, id: uid(), at: Math.max(this.now, this.lastEnd() + 1) });
    if (!c) return "That didn't work.";
    const before = this.game.rejected.length;
    this.set({ ...this.data, choices: [...this.data.choices, c] });
    const after = this.game.rejected;
    if (after.length > before) {
      // the engine said no: take it back out so the log stays clean
      const why = after[after.length - 1].why;
      this.set({ ...this.data, choices: this.data.choices.filter((x) => x.id !== c.id) });
      return why;
    }
    return null;
  }

  // ---------- exams ----------
  addExam(e: Omit<Exam, "id" | "created">) {
    const clean = cleanExam({ ...e, id: uid(), created: this.now });
    if (clean) this.set({ ...this.data, exams: [...this.data.exams, clean] });
  }
  /** Change an exam's goal (whole hours, never below what is already revised plus one minute), or
   *  how it went and the mark afterwards. */
  updateExam(id: string, patch: { goalMin?: number; how?: Exam["how"]; mark?: number | null; subject?: string; title?: string; date?: number; size?: Exam["size"]; hard?: Exam["hard"]; topics?: Exam["topics"] }) {
    const e = this.data.exams.find((x) => x.id === id);
    if (!e) return;
    const next: Record<string, unknown> = { ...e };
    if (patch.goalMin !== undefined) {
      const live = this.game.exams.find((x) => x.exam.id === id);
      if (!live) return; // weathered or past: the goal is settled
      const done = live.progress;
      next.goalMin = Math.max(patch.goalMin, Math.ceil((done + 1) / 60) * 60);
    }
    if (patch.subject !== undefined && patch.subject.trim() && patch.subject.trim().toLowerCase() !== "general") next.subject = patch.subject.trim().slice(0, 40);
    if (patch.title !== undefined && patch.title.trim()) next.title = patch.title.trim().slice(0, 60);
    if (patch.date !== undefined && Number.isFinite(patch.date)) next.date = patch.date;
    if (patch.how !== undefined) next.how = patch.how;
    if (patch.size !== undefined) next.size = patch.size;
    if (patch.hard !== undefined) next.hard = patch.hard;
    if (patch.topics !== undefined) next.topics = patch.topics;
    if (patch.mark !== undefined) { if (patch.mark === null) delete next.mark; else next.mark = patch.mark; }
    const clean = cleanExam(next);
    if (clean) this.set({ ...this.data, exams: this.data.exams.map((x) => (x.id === id ? clean : x)) });
  }
  removeExam(id: string) { this.set({ ...this.data, exams: this.data.exams.filter((e) => e.id !== id) }); }

  // ---------- Dev shortcuts ----------
  devClock(ms: number) { if (DEV_TOOLS) this.set({ ...this.data, dev: { ...this.data.dev, clock: Math.max(0, this.data.dev.clock + ms) } }); }
  devSpeed(speed: number) { if (DEV_TOOLS) this.set({ ...this.data, dev: { ...this.data.dev, speed } }); }
  /** Logs finished test rounds back to back from now, moving the Dev clock past them. */
  devRounds(list: { grade: "clean" | "good" | "rough"; minutes: number; subject?: string }[]): RoundRecord[] {
    if (!DEV_TOOLS) return [];
    let t = Math.max(this.now, this.lastEnd() + 1000);
    const added: RoundRecord[] = [];
    for (const x of list) {
      const start = t;
      const end = start + x.minutes * MIN;
      const n = x.grade === "good" ? 2 : x.grade === "rough" ? 5 : 0;
      const r = cleanRound({
        id: uid(), start, end, planned: x.minutes, focused: x.minutes, subject: x.subject ?? this.data.settings.subject, camera: false, ended: "done", test: true,
        deductions: Array.from({ length: n }, (_, i) => ({ kind: "site", at: start + (i + 1) * MIN, what: "youtube.com" })),
      });
      if (r) added.push(r);
      t = end + 1000;
    }
    const clock = this.data.dev.clock + Math.max(0, t - this.now);
    this.set({ ...this.data, rounds: [...this.data.rounds, ...added], dev: { ...this.data.dev, clock } });
    this.tick = Date.now();
    return added;
  }
  devChoice(kind: "devExplore" | "devRaider", minutes = 0) {
    if (!DEV_TOOLS) return;
    const c = cleanChoice({ id: uid(), at: Math.max(this.now, this.lastEnd() + 1), kind, minutes });
    if (c) this.set({ ...this.data, choices: [...this.data.choices, c] });
  }
  devRemoveTests() {
    this.set({ ...this.data, rounds: this.data.rounds.filter((r) => !r.test), exams: this.data.exams.filter((e) => !e.test), choices: this.data.choices.filter((c) => c.kind !== "devExplore" && c.kind !== "devRaider"), dev: { clock: 0, speed: 1 } });
  }
  devRestartOnboarding() { this.setProfile({ onboarded: false }); }
  devReset() { this.set(freshSave()); }
  /** Four test exams over the next 3 weeks, one with topics, to try the planner. */
  devExamSeason() {
    if (!DEV_TOOLS) return;
    const at = (n: number) => { const d = new Date(this.now + n * DAY); d.setHours(0, 0, 0, 0); return d.getTime(); };
    const subj = (n: string) => (this.data.settings.subjects.includes(n) ? n : null);
    const list = [
      { s: subj("English") ?? "English", title: "English essay test", kind: "test", days: 6, size: "medium", hard: "okay" },
      { s: subj("Maths") ?? "Maths", title: "Maths paper 1", kind: "exam", days: 10, size: "large", hard: "okay", topics: ["Algebra", "Functions", "Trigonometry", "Calculus", "Probability", "Sequences"] },
      { s: subj("Physical Sciences") ?? "Physical Sciences", title: "Physics paper", kind: "exam", days: 15, size: "medium", hard: "hard" },
      { s: subj("Life Sciences") ?? "Life Sciences", title: "Life Sciences paper", kind: "exam", days: 19, size: "medium", hard: "okay" },
    ] as const;
    const add = list.flatMap((x) => {
      const goal = estimateGoalMin(x.size, x.hard, "topics" in x ? x.topics.length : 0);
      const c = cleanExam({ id: uid(), subject: x.s, kind: x.kind, title: x.title, date: at(x.days), goalMin: goal, created: this.now, test: true, size: x.size, hard: x.hard, topics: "topics" in x ? x.topics.map((name) => ({ name, conf: 0 })) : undefined });
      return c ? [c] : [];
    });
    const subjects = [...new Set([...this.data.settings.subjects, ...add.map((e) => e.subject)])].slice(0, 20);
    this.set({ ...this.data, exams: [...this.data.exams, ...add], settings: { ...this.data.settings, subjects } });
  }
  devAddExam(daysAhead: number) {
    if (!DEV_TOOLS) return;
    const d = new Date(this.now + daysAhead * DAY);
    d.setHours(0, 0, 0, 0);
    const clean = cleanExam({ id: uid(), subject: "Maths", kind: "test", title: "Maths test", date: d.getTime(), goalMin: T.defaultGoalMin.test, created: this.now, test: true });
    if (clean) this.set({ ...this.data, exams: [...this.data.exams, clean] });
  }
}

export const store = new Store();
export { HOUR, MIN, DAY };
