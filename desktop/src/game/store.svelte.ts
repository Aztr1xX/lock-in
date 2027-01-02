// The one place the app's data lives. A save holds your rounds, exams, settings and gardener, and
// the ledger: everything earned so far. The engine settles each round and choice into the ledger
// once; the screens see the ledger through its view of it (levels, the garden, bosses, storms).
//
// In the app the save is a file in Study Shrub's data folder (written by the Rust side, with
// backups). In a plain browser, used for testing, it is kept in localStorage (see disk.ts).

import { settle, view, recountExam, moveRound, MIN, HOUR, DAY, type Game, type Move } from "./engine";
import { T } from "./tuning";
import type { Choice, Exam, GameLedger, Look, RoundRecord } from "./types";
import { BASE_SHIRTS, SHOP, GIFTS } from "./extras";
import { ownedYard, type Yard } from "../ui/yard";
import { planNow, blocksToFix, goalsThatFit, type PlanNow } from "./planView";
import { estimateGoalMin } from "./planner";
import { CLOCK_TRUST } from "./check";
import { MAX_SUBJECTS, cleanChoice, cleanExam, cleanRound, freshSave, movesSince, readSave, settleClock, DEV_TOOLS, SaveError, type Dev, type SaveData, type Settings } from "./save";
import { disk, inTauri, type Broken, type Copy, type Read } from "./disk";

export { inTauri, DEV_TOOLS, settleClock };
export { cleanTopics } from "./save";
export { MAX_SUBJECTS } from "./save";
export type { SaveData, Settings, Scene, TimerStyle } from "./save";

// ---------- the store ----------
const CLOCK_MAX = "clock.max";
const BACKED_UP = "backup.at", BACKUP_LATER = "backup.later";
const uid = () => (crypto.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32);
/** Saves from 0.4 (version 1) are worked out again from every round, which takes seconds for a year or more. */
const slowToOpen = (raw: unknown) => { const s = raw as { v?: number; rounds?: unknown[] } | null; return s?.v === 1 && (s.rounds?.length ?? 0) > 300; };
const frame = () => new Promise<void>((done) => requestAnimationFrame(() => setTimeout(done)));
/** Once what was just set is on the screen, words and all (they stay unseen until their font is in). A hidden
 *  window never paints, so it doesn't wait for long. */
const painted = () => Promise.race([new Promise<void>((done) => setTimeout(done, 1000)), frame().then(() => document.fonts.ready).then(frame).then(frame)]);

class Store {
  data = $state.raw<SaveData>(freshSave());
  loaded = $state(false);
  /** A long save from 0.4 is being worked out again, once: a few seconds in which nothing else can move. */
  updating = $state(false);
  saveError = $state("");
  tick = $state(Date.now());
  now = $derived(this.tick + this.data.dev.clock);
  game: Game = $derived(view(this.data.game, this.data.exams, Math.max(this.now, this.lastEnd())));
  /** The save couldn't be opened. Nothing is written until the person has chosen what to do. */
  broken = $state<Broken | null>(null);
  /** A round that was going when the app closed, until it's kept or let go. */
  leftover = $state.raw<RoundRecord | null>(null);
  /** The garden just before the last round, and the choices made since, so a flag can be taken back. */
  private last: { id: string; before: GameLedger; after: Choice[] } | null = null;
  /** The exam plan (worked out, never saved, except today's, which is fixed once a day). */
  plan: PlanNow | null = $derived(planNow(this.game, this.data));
  /** Fix today's plan the first time it's shown, so keeping it means what you saw. */
  fixTodayPlan() {
    const p = this.plan;
    if (!p || p.fixed || !p.today.length) return;
    this.choose("planDay", { day: this.game.today, blocks: blocksToFix(p, this.data.settings.roundMin) });
  }
  /** Works today's plan out again after your exams or hours changed. A plan that's done stays done. */
  replan() {
    const day = this.game.planDays.get(this.game.today);
    if (!day || day.kept) return;
    const p = planNow(this.game, this.data, true);
    if (!p?.today.length) return;
    const blocks = blocksToFix(p, this.data.settings.roundMin);
    if (JSON.stringify(blocks) !== JSON.stringify(day.blocks)) this.choose("planDay", { day: this.game.today, blocks });
  }
  /** Your gardener as drawn: a shirt you don't own (a hand-edited save) shows as the sage one. */
  look: Look = $derived.by(() => {
    const l = this.data.profile.look;
    if (BASE_SHIRTS.includes(l.shirt)) return l;
    const it = [...SHOP, ...GIFTS].find((x) => x.kind === "shirt" && x.art === l.shirt);
    return it && this.game.owned.has(it.key) ? l : { ...l, shirt: "sage" };
  });
  /** The fence, cottage, path and hedge as they're drawn. */
  yard: Yard = $derived(ownedYard(this.data.profile.yard, this.game.owned));
  private timer = 0;
  private ticker = 0;

  async load() {
    this.broken = null;
    let r: Read;
    try { r = await disk.read(); }
    catch (e) { console.error("The save couldn't be read:", e); this.broken = "locked"; return; }
    try {
      if (r.state === "broken") { this.broken = r.why; return; }
      if (r.state === "none") this.open(freshSave());
      else {
        const raw: unknown = JSON.parse(r.data);
        if (slowToOpen(raw)) { this.updating = true; await painted(); }
        this.open(readSave(raw));
        // moved over to a new format or new rules: written straight away (a copy of the one before is kept)
        const was = raw as { v?: number; game?: { rules?: number } };
        if (was.v !== this.data.v || was.game?.rules !== this.data.game.rules) {
          await disk.keep().catch(() => {}); // a 0.4 save has no newer file to copy, and is never written over
          await this.flush();
        }
      }
    } catch (e) {
      console.error("The save couldn't be opened:", e);
      this.broken = e instanceof SaveError ? e.why : "damaged";
    } finally { this.updating = false; }
  }
  private open(d: SaveData) {
    this.data = d;
    this.last = null;
    this.leftover = d.running;
    this.broken = null;
    this.tick = Date.now();
    this.loaded = true;
    clearInterval(this.ticker);
    this.ticker = window.setInterval(() => (this.tick = Date.now()), 15_000);
  }

  // ---------- backups and recovery ----------
  /** Older saves that open, each with what's in it, newest first. */
  async copies(): Promise<(Copy & { save: SaveData })[]> {
    const out: (Copy & { save: SaveData })[] = [];
    for (const c of (await disk.copies()).slice(0, 12)) {
      try { out.push({ ...c, save: readSave(JSON.parse(await disk.copy(c.id))) }); } catch { /* that one doesn't open */ }
    }
    return out;
  }
  /** Carries on from another save. The one it replaces is kept. */
  async restore(d: SaveData) {
    if (this.loaded) { await this.flush(); await disk.keep(); d = { ...d, running: null }; }
    else await disk.setAside();
    this.open(d);
    await this.flush();
    if (this.saveError) throw new Error(this.saveError);
  }
  startOver() { return this.restore(freshSave()); }
  async exportBackup(password: string): Promise<string | null> {
    await this.flush();
    if (this.saveError) throw new Error(this.saveError);
    const name = await disk.exportBackup(password);
    if (name) this.set({ ...this.data, seen: { ...this.data.seen, [BACKED_UP]: Date.now() } });
    return name;
  }
  async importBackup(password: string): Promise<SaveData | null> {
    const text = await disk.importBackup(password);
    if (text === null) return null;
    try { return readSave(JSON.parse(text)); }
    catch (e) { throw e instanceof SaveError && e.why === "newer" ? "A newer Study Shrub made that backup. Update this one first." : "That backup is damaged, so it can't be opened."; }
  }
  get backedUpAt(): number { return this.data.seen[BACKED_UP] ?? 0; }
  /** When you last said "Later" to making one. */
  get backupLaterAt(): number { return this.data.seen[BACKUP_LATER] ?? 0; }
  backupLater() { this.set({ ...this.data, seen: { ...this.data.seen, [BACKUP_LATER]: Date.now() } }); }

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
    if (!this.loaded) return; // never write over a save that hasn't been opened
    try {
      await disk.write(JSON.stringify(this.data));
      this.saveError = "";
    } catch (e) {
      this.saveError = e instanceof Error ? e.message : String(e);
    }
  }

  /** Settles rounds and choices into the ledger, and writes on each round what it paid. */
  private play(moves: Move[], d: SaveData = this.data): { data: SaveData; rejected: { choice: Choice; why: string }[] } {
    const { ledger, paid, rejected } = settle(d.game, moves, d.exams);
    const rounds = paid.size ? d.rounds.map((r) => (paid.has(r.id) ? { ...r, paid: paid.get(r.id) } : r)) : d.rounds;
    return { data: { ...d, game: ledger, rounds }, rejected };
  }
  /** Real rounds and choices made while test rounds are in, so they stay when the tests go. */
  private since(d: SaveData, x: { round: string } | { choice: Choice }): Dev {
    return d.dev.before ? { ...d.dev, since: [...(d.dev.since ?? []), x] } : d.dev;
  }
  private addRounds(d: SaveData, add: RoundRecord[]): SaveData {
    const next = { ...d, rounds: [...d.rounds, ...add].sort((a, b) => a.start - b.start) };
    return this.play(add.map((round) => ({ round })), next).data;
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
  setYard(y: Partial<Yard>) { this.setProfile({ yard: { ...this.data.profile.yard, ...y } }); }
  setSettings(s: Partial<Settings>) { this.set({ ...this.data, settings: { ...this.data.settings, ...s } }); }
  /** Adds a subject to your list. False when the list is full or the name is empty. */
  addSubject(name: string): boolean {
    const n = name.trim().slice(0, 40), list = this.data.settings.subjects;
    if (!n) return false;
    if (list.some((s) => s.toLowerCase() === n.toLowerCase())) return true;
    if (list.length >= MAX_SUBJECTS) return false;
    this.setSettings({ subjects: [...list, n] });
    return true;
  }
  /** A day off, or back on. Today's plan follows. */
  toggleDayOff(key: string) {
    const off = this.data.settings.planOff;
    this.setSettings({ planOff: off.includes(key) ? off.filter((k) => k !== key) : [...off.filter((k) => k >= this.game.today), key] });
    this.replan();
  }
  /** Sets the plan's hours for each weekday (null: your daily goal). */
  setPlanWeek(planWeek: (number | null)[]) { this.setSettings({ planWeek }); this.replan(); }
  markSeen(key: string) { if (!this.data.seen[key]) this.set({ ...this.data, seen: { ...this.data.seen, [key]: this.now } }); }

  /** When the free trial began, so it stays with your garden (lib/licence.svelte.ts). The earliest counts. */
  noteTrial(key: string, at: number) {
    if (!(this.data.seen[key] <= at)) this.set({ ...this.data, seen: { ...this.data.seen, [key]: at } });
  }

  /** Shrubert's tips, one a tab: on for a new gardener, and again from Settings. */
  startTips() {
    const seen = Object.fromEntries(Object.entries(this.data.seen).filter(([k]) => !k.startsWith("tip:")));
    this.set({ ...this.data, seen: { ...seen, tips: this.now } });
  }

  // ---------- rounds ----------
  addRound(r: Omit<RoundRecord, "id"> & { id?: string }, seenAt = this.data.seen[CLOCK_MAX] ?? 0): RoundRecord {
    const clean = cleanRound({ ...r, id: r.id ?? uid(), paid: undefined });
    if (!clean) throw new Error("That round doesn't add up.");
    if (this.data.rounds.some((x) => x.id === clean.id)) throw new Error("That round is already saved.");
    const { round, clockWasWrong } = settleClock(clean, this.data.rounds, seenAt);
    const seen = { ...this.data.seen };
    if (clockWasWrong) delete seen[CLOCK_MAX]; // set() starts it again from the right time
    const d = round.test ? this.testBase() : this.data;
    this.last = { id: round.id, before: d.game, after: [] };
    this.set(this.addRounds({ ...d, seen, running: null, dev: round.test ? d.dev : this.since(d, { round: round.id }) }, [round]));
    return this.data.rounds.find((x) => x.id === round.id)!;
  }
  /** "That wasn't me": undo one deduction of the round that just ended, and pay it again without. */
  undoDeduction(roundId: string, index: number): boolean {
    const last = this.last;
    if (last?.id !== roundId) return false;
    const rounds = this.data.rounds.map((r) => (r.id !== roundId ? r : { ...r, deductions: r.deductions.map((d, i) => (i === index ? { ...d, undone: true } : d)) }));
    const round = rounds.find((r) => r.id === roundId);
    if (!round) return false;
    this.set(this.play([{ round }, ...last.after.map((choice) => ({ choice }))], { ...this.data, game: last.before, rounds }).data);
    return true;
  }

  /** Puts a past round under another subject. What it earned stays the same. */
  setRoundSubject(id: string, subject: string): boolean {
    const moved = moveRound(this.data.game, id, subject.trim().slice(0, 40), this.data.exams, this.data.rounds);
    if (!moved) return false;
    // a flag of the round just done can still be taken back: that round is paid again from before it,
    // with its new subject, so only an older round has to be moved there too
    if (this.last && this.last.id !== id) this.last.before = moveRound(this.last.before, id, subject.trim().slice(0, 40), this.data.exams, this.data.rounds)?.ledger ?? this.last.before;
    this.set({ ...this.data, game: moved.ledger, rounds: this.data.rounds.map((r) => (r.id === id ? moved.round : r)) });
    return true;
  }

  // ---------- the round going on now ----------
  /** Notes how far the round has got (about once a minute), so closing the app doesn't lose it. */
  noteRunning(r: Omit<RoundRecord, "id">) {
    const running = cleanRound({ ...r, id: this.data.running?.id ?? uid() });
    if (running) this.set({ ...this.data, running });
  }
  clearRunning() { if (this.data.running) this.set({ ...this.data, running: null }); }
  /** Saves the round that was going when the app closed, as it was at the last note. */
  keepLeftover(): RoundRecord | null {
    const r = this.leftover;
    this.leftover = null;
    // the clock had reached the round's own end when it was noted, so it stays on its own day
    return r ? this.addRound(r, r.end) : null;
  }
  dropLeftover() { this.leftover = null; this.clearRunning(); }

  // ---------- choices ----------
  choose<K extends Choice["kind"]>(kind: K, fields: Omit<Extract<Choice, { kind: K }>, "id" | "at" | "kind">): string | null {
    const c = cleanChoice({ ...fields, kind, id: uid(), at: Math.max(this.now, this.lastEnd() + 1) });
    if (!c) return "That didn't work.";
    // the engine says no by leaving everything as it was
    const { data, rejected } = this.play([{ choice: c }]);
    if (rejected.length) return rejected[0].why;
    this.last?.after.push(c);
    this.set({ ...data, dev: this.since(data, { choice: c }) });
    return null;
  }

  // ---------- exams ----------
  addExam(e: Omit<Exam, "id" | "created">) {
    const clean = cleanExam({ ...e, id: uid(), created: this.now });
    if (!clean) return;
    this.set({ ...this.data, exams: [...this.data.exams, clean] });
    this.replan();
  }
  /** The same test every week from its date, `times` in all. */
  addWeekly(e: Omit<Exam, "id" | "created" | "series">, times: number) {
    const series = uid(), first = new Date(e.date);
    const add = Array.from({ length: Math.max(1, Math.min(20, times | 0)) }, (_, i) =>
      cleanExam({ ...e, id: uid(), created: this.now, series, date: new Date(first.getFullYear(), first.getMonth(), first.getDate() + 7 * i).getTime() })).filter((x): x is Exam => !!x);
    this.set({ ...this.data, exams: [...this.data.exams, ...add] });
    this.replan();
  }
  /** Lowers the goals that don't fit your hours. The full amount is remembered. */
  fitGoals() {
    const goals = new Map(goalsThatFit(this.game, this.data).map((x) => [x.id, x.goalMin]));
    if (!goals.size) return;
    this.set({ ...this.data, exams: this.data.exams.map((e) => (goals.has(e.id) ? { ...e, fullMin: Math.max(e.fullMin ?? 0, e.goalMin), goalMin: goals.get(e.id)! } : e)) });
    this.replan();
  }
  /** Change an exam's goal (whole hours, never below what is already revised plus one minute), or
   *  how it went and the mark afterwards. */
  updateExam(id: string, patch: { goalMin?: number; fullMin?: number | null; how?: Exam["how"]; mark?: number | null; subject?: string; title?: string; date?: number; size?: Exam["size"]; hard?: Exam["hard"]; topics?: Exam["topics"] }) {
    const e = this.data.exams.find((x) => x.id === id);
    if (!e) return;
    const next: Record<string, unknown> = { ...e };
    if (patch.goalMin !== undefined) {
      const live = this.game.exams.find((x) => x.exam.id === id);
      if (!live) return; // weathered or past: the goal is settled
      const done = live.progress;
      next.goalMin = patch.goalMin > done ? patch.goalMin : Math.ceil((done + 1) / 60) * 60;
    }
    if (patch.fullMin !== undefined) { if (patch.fullMin === null) delete next.fullMin; else next.fullMin = patch.fullMin; }
    if (patch.subject !== undefined && patch.subject.trim() && patch.subject.trim().toLowerCase() !== "general") next.subject = patch.subject.trim().slice(0, 40);
    if (patch.title !== undefined && patch.title.trim()) next.title = patch.title.trim().slice(0, 60);
    if (patch.date !== undefined && Number.isFinite(patch.date)) next.date = patch.date;
    if (patch.how !== undefined) next.how = patch.how;
    if (patch.size !== undefined) next.size = patch.size;
    if (patch.hard !== undefined) next.hard = patch.hard;
    if (patch.topics !== undefined) next.topics = patch.topics;
    if (patch.mark !== undefined) { if (patch.mark === null) delete next.mark; else next.mark = patch.mark; }
    const clean = cleanExam(next);
    if (!clean) return;
    let game = this.data.game;
    if (clean.subject !== e.subject || clean.date !== e.date) {
      game = recountExam(game, clean, this.data.rounds);
      this.last = null;
    }
    this.set({ ...this.data, game, exams: this.data.exams.map((x) => (x.id === id ? clean : x)) });
    if (clean.subject !== e.subject || clean.date !== e.date || clean.goalMin !== e.goalMin) this.replan();
  }
  /** Takes an exam off the list. What it already gave you stays yours. */
  removeExam(id: string) { this.removeExams((e) => e.id === id); }
  /** Takes this test and the later ones of its weekly run off the list. */
  removeSeries(id: string) {
    const from = this.data.exams.find((e) => e.id === id);
    if (from) this.removeExams((e) => e.id === id || (!!from.series && e.series === from.series && e.date >= from.date));
  }
  private removeExams(gone: (e: Exam) => boolean) {
    this.set({ ...this.data, exams: this.data.exams.filter((e) => !gone(e)) });
    this.replan();
  }

  // ---------- Dev shortcuts ----------
  devClock(ms: number) { if (DEV_TOOLS) this.set({ ...this.data, dev: { ...this.data.dev, clock: Math.max(0, this.data.dev.clock + ms) } }); }
  devSpeed(speed: number) { if (DEV_TOOLS) this.set({ ...this.data, dev: { ...this.data.dev, speed } }); }
  /** Remembers the garden as it is before the first test round goes in. */
  private testBase(): SaveData {
    const d = this.data;
    return d.dev.before ? d : { ...d, dev: { ...d.dev, before: d.game, since: [] } };
  }
  /** Logs finished test rounds back to back from now, moving the Dev clock past them. */
  devRounds(list: { grade: "clean" | "good"; minutes: number; subject?: string }[]): RoundRecord[] {
    if (!DEV_TOOLS) return [];
    let t = Math.max(this.now, this.lastEnd() + 1000);
    const added: RoundRecord[] = [];
    for (const x of list) {
      const start = t;
      const end = start + x.minutes * MIN;
      const r = cleanRound({
        id: uid(), start, end, planned: x.minutes, focused: x.minutes, subject: x.subject ?? this.data.settings.subject, camera: false, guarded: x.grade === "clean", goal: this.data.settings.goalMin, ended: "done", test: true,
        deductions: Array.from({ length: x.grade === "good" ? 2 : 0 }, (_, i) => ({ kind: "site", at: start + (i + 1) * MIN, what: "youtube.com" })),
      });
      if (r) added.push(r);
      t = end + 1000;
    }
    const clock = this.data.dev.clock + Math.max(0, t - this.now);
    const d = this.testBase();
    this.last = null;
    this.set(this.addRounds({ ...d, dev: { ...d.dev, clock } }, added));
    this.tick = Date.now();
    return added;
  }
  devChoice(kind: "devExplore" | "devRaider", minutes = 0) {
    if (!DEV_TOOLS) return;
    const c = cleanChoice({ id: uid(), at: Math.max(this.now, this.lastEnd() + 1), kind, minutes });
    this.last = null;
    if (c) this.set(this.play([{ choice: c }], this.testBase()).data);
  }
  devRemoveTests() {
    const d = this.data, rounds = d.rounds.filter((r) => !r.test), exams = d.exams.filter((e) => !e.test);
    const next: SaveData = { ...d, rounds, exams, dev: { clock: 0, speed: 1 } };
    this.last = null;
    this.set(d.dev.before ? this.play(movesSince(d.dev, rounds), { ...next, game: d.dev.before }).data : next);
  }
  devRestartOnboarding() { this.setProfile({ onboarded: false }); }
  devReset() { this.last = null; this.set(freshSave()); }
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
    const subjects = [...new Set([...this.data.settings.subjects, ...add.map((e) => e.subject)])].slice(0, MAX_SUBJECTS);
    const d = this.testBase();
    this.set({ ...d, exams: [...d.exams, ...add], settings: { ...d.settings, subjects } });
  }
  devAddExam(daysAhead: number) {
    if (!DEV_TOOLS) return;
    const d = new Date(this.now + daysAhead * DAY);
    d.setHours(0, 0, 0, 0);
    const clean = cleanExam({ id: uid(), subject: "Maths", kind: "test", title: "Maths test", date: d.getTime(), goalMin: T.defaultGoalMin.test, created: this.now, test: true });
    const base = this.testBase();
    if (clean) this.set({ ...base, exams: [...base.exams, clean] });
  }
}

export const store = new Store();
export { HOUR, MIN, DAY };
