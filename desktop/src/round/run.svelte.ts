// One study round and the break after it. Owns the honest clock (focused time only), blocking
// through the Guard, the camera check, and what gets flagged. When the round ends it is saved
// as a RoundRecord and the game works out what it earned.

import { store, DEV_TOOLS, inTauri, MIN } from "../game/store.svelte";
import { T } from "../game/tuning";
import { dayKey, examDay } from "../game/engine";
import { topicFor } from "../game/planView";
import type { Deduction, RoundOutcome, RoundRecord } from "../game/types";
import { blockHolds, guardBlock, guardStatus, guardUnblock } from "./guard";
import { announce, outOfView } from "../lib/alerts";
import { fullScreen, steps, type Moment } from "../moments/moment";
import { startBeat, stopBeat } from "../lib/beat";
import { lane } from "../lib/lane";
import { mayStart } from "../lib/licence.svelte";
import {
  DEFAULT_CHECK, listCameras, liveOwner, onLive, pauseRound, preferred, savedSpeed, setPreview, startLive, stopLive,
  type RoundState, type RoundSummary, type State as CamState, type Update,
} from "../lib/live";

export const CAMERA_KEY = "lockin.mfcamera";
export function savedCamera(): string {
  try { return localStorage.getItem(CAMERA_KEY) ?? ""; } catch { return ""; }
}
export function saveCamera(id: string) {
  try { localStorage.setItem(CAMERA_KEY, id); } catch { /* not remembered */ }
}

const PIP_KEY = "lockin.pip.on";
function readPip() { try { return localStorage.getItem(PIP_KEY) === "1"; } catch { return false; } }

export type Phase = "idle" | "focus" | "ended" | "after" | "break";
/** Something flagged during the round, for the timeline and the result. */
export interface Flag { kind: Deduction["kind"]; at: number; secs: number; what: string; counted: boolean; undone?: boolean }

const SITE_GAP = 5 * 60; // one deduction per site every 5 minutes
const APP_GAP = 5 * 60;
const UNDOS_PER_DAY = 3;
const SLEEP_SECS = 90; // no tick for this long means the PC slept (hidden, the page's own timer can drop to once a minute)
const POLL_MS = 3000; // how often the Guard is asked how blocking is going
const CAM_LAG_SECS = 5; // the camera's clock is moved on by at most this between its updates
const GUARD_MISSES = 3; // checks in a row without blocking before it counts as stopped
const NOTE_SECS = 60; // how often the running round is noted in the save, in case the app closes
/** How long the first run's round is: the shortest that counts. */
export const TRY_MIN = T.minRoundMin;
/** How long the bell waits for "Keep going" before the break starts by itself. Sites stay shut meanwhile. */
export const BELL_SECS = 30;
const BLOCK_SPARE = 15; // minutes blocking is asked for past the round's end
const RENEW_MS = 3 * 60_000; // blocking about to run out in a round that's still going is asked for again
const GRACE_SECS = 60; // blocked sites and apps in a round's first minute don't count against you

function asleep(secs: number) {
  const m = Math.round(secs / 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`;
}

class Run {
  phase = $state<Phase>("idle");
  subject = $state("General");
  /** The exam topic today's plan gave this round, if any, and whether you've said how it felt. */
  topic = $state<string | undefined>(undefined);
  topicRated = $state(false);
  planned = $state(25); // minutes
  /** No set length: the clock counts up and you finish when you're ready (Flowtime). */
  countUp = $state(false);
  /** The set length is up: the bell has rung and you can keep going or take the break. */
  atBell = $state(false);
  bellLeft = $state(0);
  /** You kept going at the bell, and this is how long the round was meant to be (minutes). */
  keptFrom = $state(0);
  private over = 0; // seconds studied since the bell, added to the round if you keep going
  private timed = $state(false); // it waits at the bell (the very first round doesn't)
  private blockedTill = 0; // when the block that was last asked for runs out
  private lastCountUpMin = 0; // how long the last counted-up round was, for its break
  startAt = $state(0); // store.now when it started
  focusedSecs = $state(0);
  paused = $state(false);
  away = $state(false);
  flags = $state<Flag[]>([]);
  /** A friendly nudge on screen: phone spotted, site blocked, app closed. */
  toast = $state<{ kind: "phone" | "site" | "app"; text: string } | null>(null);
  // camera
  camOn = $state(false);
  camStatus = $state<"off" | "starting" | "on" | "problem">("off");
  camProblem = $state("");
  camState = $state<CamState | null>(null);
  picture = $state(""); // latest preview frame (jpeg, base64)
  viewOn = $state(true);
  /** The camera shows in a floating window instead of its card (remembered on this PC). */
  pip = $state(readPip());
  // blocking
  blockOn = $state(false);
  blockProblem = $state("");
  private guardMisses = 0;
  private blockedSecs = 0; // focused time during which sites were really blocked...
  private polledAt = 0; // ...measured from check to check (focused seconds at the last one)
  private onTime = false; // it started on time after a break
  // after
  record = $state<RoundRecord | null>(null);
  /** Why the round that just ended couldn't be saved, if it couldn't. */
  saveProblem = $state("");
  outcome = $state<RoundOutcome | null>(null);
  /** The full screen of a round that ended while the window was hidden. It waits until you're back. */
  waiting = $state<Moment | null>(null);
  // break
  breakStart = $state(0);
  breakSecs = $state(300);
  breakLeft = $state(300);
  extended = $state(false);
  nextSubject = $state("General");

  private ticker = 0;
  /** Which round this is. Turning blocking or the camera on takes a while, and the round can be over
   *  (and the next one going) by the time it's done, so everything that waits checks with isLive(). */
  private round = 0;
  private blockAsked = false; // blocking was asked for, whether or not it has answered yet
  private camAsked = false;
  private camLane = lane(); // camera starts, pauses and stops, in the order they were asked for
  private polling = false;
  private polledWall = 0; // performance.now() of the last check on the Guard
  private lastWall = 0; // performance.now() of the last tick
  private camRound: RoundState | null = null;
  private camGot = 0;
  private camSummary: RoundSummary | null = null;
  private unlisten: (() => void) | null = null;
  private siteSeen = new Map<string, number>();
  private appSeen = new Map<string, number>();
  private guardSince = 0; // unix seconds
  private graceUntil = 0; // unix seconds: blocked sites and apps before this don't count
  private phoneFrom = 0;
  private phoneForgiven = false;
  private interrupted = false;
  private toastTimer = 0;
  private finishing = false;
  private devFinished = false;
  private camStartAt = 0;
  private noted = 0; // focused seconds at the last note
  private warned = false; // the count-up cap warning was shown
  private breakAnnounced = false;
  /** This break is the longer one after every 4th round. */
  longBreak = $state(false);

  get speed() { return DEV_TOOLS ? Math.max(1, store.data.dev.speed) : 1; }
  get plannedSecs() { return this.planned * 60; }
  /** In the last minute you can already say you'll keep going, and then no bell interrupts you. */
  get mayKeep() { return this.phase === "focus" && this.timed && !this.atBell && !this.paused && this.remainSecs <= 60; }
  get remainSecs() { return Math.max(0, this.plannedSecs - this.focusedSecs); }
  /** Deductions so far, the same way the game counts them. */
  get deductions(): Deduction[] {
    return this.flags.filter((f) => f.counted).map((f) => ({ kind: f.kind, at: f.at, what: f.what }));
  }
  get scoreNow() {
    let s = T.score.start;
    for (const d of this.deductions) s -= T.score[d.kind];
    return Math.max(0, s);
  }

  /** Is this round still going? */
  private isLive(round: number) { return this.round === round && this.phase === "focus" && !this.finishing; }

  // ---------- focus ----------
  async start(subject?: string) { await this.begin(subject, false); }
  /** The very first round: short, and just the timer. The camera and blocking wait until you've been told
   *  about them (blocking also needs setting up first). */
  async tryOne() { await this.begin(undefined, true); }
  private async begin(subject: string | undefined, short: boolean) {
    if (this.phase === "focus" || store.leftover || !mayStart()) return;
    const round = ++this.round;
    store.refreshNow();
    const breakEnd = this.breakStart + this.breakSecs * 1000;
    this.onTime = this.phase === "break" && store.now <= breakEnd + T.onTimeSecs * 1000;
    this.stopBreak();
    const st = store.data.settings;
    this.subject = subject || st.subject || st.subjects[0] || "General";
    this.topic = topicFor(store.plan, this.subject);
    this.topicRated = false;
    this.countUp = st.countUp && !short;
    this.timed = !st.countUp && !short;
    this.atBell = false;
    this.keptFrom = 0;
    this.planned = short ? TRY_MIN : st.countUp ? T.maxRoundMin : st.roundMin;
    this.startAt = store.now;
    this.focusedSecs = 0;
    this.paused = false;
    this.away = false;
    this.flags = [];
    this.toast = null;
    this.record = null;
    this.saveProblem = "";
    this.outcome = null;
    this.waiting = null;
    this.camSummary = null;
    this.camRound = null;
    this.camState = null;
    this.picture = "";
    this.siteSeen.clear();
    this.phoneFrom = 0;
    this.phoneForgiven = false;
    this.interrupted = false;
    this.appSeen.clear();
    this.guardSince = Math.floor(Date.now() / 1000);
    this.graceUntil = this.guardSince + GRACE_SECS;
    this.finishing = false;
    this.devFinished = false;
    this.warned = false;
    this.noted = 0;
    this.phase = "focus";
    this.lastWall = performance.now();
    clearInterval(this.ticker);
    this.ticker = window.setInterval(() => this.tick(), 250);
    startBeat(() => this.tick());
    if (st.subject !== this.subject) store.setSettings({ subject: this.subject });

    this.blockOn = false;
    this.blockAsked = false;
    this.blockedSecs = 0;
    this.polledAt = 0;
    this.guardMisses = 0;
    this.blockProblem = "";
    this.camOn = false;
    this.camAsked = false;
    this.camStatus = "off";
    this.camProblem = "";
    if (!inTauri || short) return;
    // side by side, so a slow blocker doesn't hold up the camera's clock
    await Promise.all([st.blocking && this.startBlocking(round), st.camera && this.startCamera(round)]);
  }

  /** Asks for blocking until a while after the round's end. */
  private async askBlock(round: number) {
    const min = Math.ceil(this.remainSecs / 60) + BLOCK_SPARE;
    const err = await guardBlock(min, () => this.isLive(round));
    if (!err) this.blockedTill = Date.now() + min * MIN;
    return err;
  }

  /** Blocks a few minutes over the round, so pauses don't open the sites early. If the round ends
   *  first, finish() has already asked for it to be switched off again, right after this. */
  private async startBlocking(round: number) {
    this.blockAsked = true;
    const err = await this.askBlock(round);
    if (!this.isLive(round)) return;
    this.blockOn = !err;
    this.blockProblem = err ?? "";
    this.polledWall = performance.now();
    this.polledAt = this.focusedSecs;
    if (err) this.showToast("site", `Sites aren't blocked this round. ${err}`);
  }

  private async startCamera(round: number) {
    try {
      const cams = await listCameras();
      if (!this.isLive(round)) return;
      const cam = preferred(cams, savedCamera());
      if (!cam) throw "No camera found.";
      this.camOn = true;
      this.camAsked = true;
      this.camStatus = "starting";
      this.camStartAt = performance.now();
      await this.camLane(async () => {
        if (!this.isLive(round)) return;
        // only listens once the last round's camera has stopped, so that one's goodbye isn't taken for ours
        const off = await onLive((u) => { if (this.round === round) this.onCam(u); });
        if (!this.isLive(round)) { off(); return; }
        this.unlisten?.();
        this.unlisten = off;
        await startLive({ camera: cam, check: DEFAULT_CHECK, gpu: true, phone: true, posture: true, roundMinutes: this.timed ? T.maxRoundMin : this.planned, timelapse: false, checkRate: savedSpeed() }, "round");
        if (this.paused) await pauseRound(true).catch(() => {});
        if (this.viewOn) setPreview(true);
      });
    } catch (e) {
      if (!this.isLive(round)) return;
      this.camOn = false;
      this.camStatus = "problem";
      this.camProblem = String(e);
      this.showToast("app", "The camera couldn't start, so this round just uses the timer.");
    }
  }
  /** Lets the camera go, after any start that is still on its way. */
  private stopCamera() { return this.camLane(() => stopLive()).catch(() => {}); }

  private onCam(u: Update) {
    // a camera that was given up on (camOn is off) has no more say in the round
    if (liveOwner() !== "round" || this.phase !== "focus" || !this.camOn) return;
    switch (u.type) {
      case "started": this.camStatus = "on"; break;
      case "round":
        this.camRound = u.round;
        this.camGot = performance.now();
        this.away = u.round.hold === "away";
        break;
      case "check": this.camState = u.state; break;
      case "picture": this.picture = u.jpeg; break;
      case "events":
        for (const e of u.events) {
          if (e.kind === "interrupt_start") this.interrupted = true;
          if (e.kind === "interrupt_end") this.interrupted = false;
          // paused time is yours: nothing seen while paused is held against you
          // and a phone picked up once the bell has rung is your break beginning
          if (this.paused || this.atBell) { if (e.kind === "phone_start") this.phoneFrom = 0; continue; }
          if (e.kind === "phone_start") { this.phoneFrom = store.now; this.phoneForgiven = this.interrupted; this.showToast("phone", `Phone spotted. Back to ${this.subject}?`); }
          // someone else in the room: a phone then isn't held against you (it counts as interrupted)
          if (e.kind === "phone_end" && this.phoneFrom) {
            const forgiven = this.phoneForgiven || this.interrupted;
            this.addFlag("phone", this.phoneFrom, e.secs, forgiven ? "Phone while someone was here" : "Phone in your hand", !forgiven);
            this.phoneFrom = 0;
          }
          // the clock already stops while you're away, so being away costs nothing more
          if (e.kind === "back") this.addFlag("away", store.now - e.away_secs * 1000, e.away_secs, "Away from the desk (the clock waited)", false);
        }
        break;
      // "stopped" is the camera closing early, not the round being over
      case "round_done": this.camSummary = u.summary; if (this.speed === 1 && u.summary.ended === "finished") this.finish("done"); break;
      case "problem":
        if (!u.fatal) break;
        this.showToast("app", this.camRound ? "The camera stopped working, so the rest of this round just uses the timer." : "The camera couldn't start, so this round just uses the timer.");
        this.camStatus = "problem";
        this.camProblem = u.message;
        this.camOn = false;
        this.away = false;
        break;
      case "stopped": if (this.phase === "focus" && this.camStatus !== "problem") { this.camOn = false; this.camStatus = "off"; } break;
    }
  }

  private addFlag(kind: Flag["kind"], at: number, secs: number, what: string, counted: boolean) {
    this.flags = [...this.flags, { kind, at: Math.max(this.startAt, at), secs, what, counted }];
  }

  private showToast(kind: "phone" | "site" | "app", text: string) {
    this.toast = { kind, text };
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => (this.toast = null), 12_000);
  }
  dismissToast() { this.toast = null; }

  /** Blocking counts for the round when it held for most of the time you focused. */
  private get guarded() { return this.blockOn && this.focusedSecs > 0 && this.blockedSecs >= T.guardedShare * this.focusedSecs; }

  /** Asks the Guard how it's going. One question at a time: a slow answer never piles up more. */
  private async pollGuard() {
    if (this.polling) return;
    this.polling = true;
    this.polledWall = performance.now();
    try { await this.lookAtGuard(); } finally { this.polling = false; }
  }
  private async lookAtGuard() {
    const round = this.round;
    const s = await guardStatus();
    // finish() takes a last look, so this one still counts while the round is ending
    if (this.round !== round || this.phase !== "focus") return;
    const holds = !!s && blockHolds(s);
    if (holds && s.hosts?.length) this.blockedSecs += this.focusedSecs - this.polledAt;
    this.polledAt = this.focusedSecs;
    await this.checkGuard(holds);
    if (!s) return;
    for (const a of s.attempts ?? []) {
      if (a.at < this.guardSince) continue;
      const last = this.siteSeen.get(a.host) ?? -1e9;
      if (a.at - last < SITE_GAP) continue;
      this.siteSeen.set(a.host, a.at);
      // the first minute is tabs left open from before the round reconnecting, not you
      const settling = a.at < this.graceUntil || this.paused || this.atBell;
      this.addFlag("site", a.at * 1000 + store.data.dev.clock, 0, a.host.replace(/^www\./, ""), !settling);
      if (!settling) this.showToast("site", `${a.host.replace(/^www\./, "")} is blocked. Back to ${this.subject}?`);
    }
    for (const c of s.closed ?? []) {
      if (c.at < this.guardSince) continue;
      const last = this.appSeen.get(c.name) ?? -1e9;
      if (c.at - last < APP_GAP) continue;
      this.appSeen.set(c.name, c.at);
      const name = c.name.replace(/\.exe$/i, "");
      // apps already open when the round started (a launcher from Windows startup) are just tidied away
      const tidied = c.at < this.graceUntil || this.paused || this.atBell;
      this.addFlag("app", c.at * 1000 + store.data.dev.clock, 0, tidied ? `${name} (closed at the start)` : name, !tidied);
      this.showToast("app", tidied ? `${name} is closed until the round ends.` : `${name} was closed for the round.`);
    }
  }

  /** Notices when blocking stops partway through a round, and tries to turn it back on. */
  private async checkGuard(blocking: boolean) {
    // a long pause can outlast the block; it's renewed when you carry on
    if (this.paused || this.finishing) return;
    if (blocking) {
      if (this.guardMisses >= GUARD_MISSES) this.showToast("site", "Blocking is back on.");
      this.guardMisses = 0;
      this.blockProblem = "";
      return;
    }
    this.guardMisses++;
    if (this.guardMisses < GUARD_MISSES) return;
    // try again at once, then about once a minute
    if ((this.guardMisses - GUARD_MISSES) % 20 !== 0) return;
    const round = this.round;
    const err = await this.askBlock(round);
    if (!this.isLive(round)) return;
    if (!err) {
      this.guardMisses = 0;
      this.graceUntil = Math.floor(Date.now() / 1000) + GRACE_SECS;
      this.showToast("site", "Blocking had stopped, so it was turned back on.");
    } else if (!this.blockProblem) {
      this.blockProblem = err;
      this.showToast("site", "Blocking has stopped, so sites are open. It will keep trying to come back.");
    }
  }

  private tick() {
    const t = performance.now();
    let dt = (t - this.lastWall) / 1000;
    const wall = dt;
    this.lastWall = t;
    if (this.phase === "focus") {
      // the PC slept: that time isn't study, and the round carries on from where it was
      if (dt > SLEEP_SECS) {
        if (!this.paused) this.showToast("app", `Your PC was asleep for ${asleep(dt)}. That time wasn't counted.`);
        dt = 0;
      }
      // a camera that never gets going shouldn't hold up the round
      if (this.camOn && !this.camRound && t - this.camStartAt > 20_000) {
        this.camOn = false;
        this.camStatus = "problem";
        this.camProblem = "The camera took too long to start.";
        this.away = false;
        void this.stopCamera();
        this.showToast("app", "The camera couldn't start, so this round just uses the timer.");
      }
      if (this.camOn && this.camRound) {
        // the camera's honest clock, moving smoothly between its updates
        const r = this.camRound;
        const extra = r.hold ? 0 : Math.min(CAM_LAG_SECS, (t - this.camGot) / 1000);
        const camFocused = Math.min(r.planned_secs, r.focused_secs + extra);
        if (this.atBell) this.over = Math.max(this.over, camFocused * this.speed - this.plannedSecs);
        this.focusedSecs = Math.max(this.focusedSecs, Math.min(this.plannedSecs, camFocused * this.speed));
      } else if (!this.paused && !(this.camOn && this.camStatus === "starting")) {
        if (this.atBell) this.over += dt * this.speed;
        this.focusedSecs = Math.min(this.plannedSecs, this.focusedSecs + dt * this.speed);
      }
      // a counted-up round stops at its cap, so say so a few minutes before
      if (this.countUp && !this.warned && this.plannedSecs - this.focusedSecs <= T.countUpWarnMin * 60) {
        this.warned = true;
        this.showToast("app", `This round stops at ${Math.round(T.maxRoundMin / 60)} hours, in ${T.countUpWarnMin} minutes. Start another after the break to keep going.`);
      }
      if (this.focusedSecs >= this.plannedSecs - 1e-3) {
        this.focusedSecs = this.plannedSecs; // all of it: a hair under would be saved and paid as a minute less
        if (!this.timed) { this.finish("done"); return; }
        if (!this.atBell) this.ring();
        else this.bellLeft = Math.max(0, this.bellLeft - wall);
        if (this.bellLeft <= 0) { this.finish("done"); return; }
      }
      else if (this.focusedSecs - this.noted >= NOTE_SECS) this.note();
      if (this.blockOn && t - this.polledWall >= POLL_MS) void this.pollGuard();
      if (this.blockOn && !this.paused && !this.atBell && Date.now() > this.blockedTill - RENEW_MS) void this.renewBlock();
    } else if (this.phase === "break" || this.phase === "after") {
      if (this.phase === "break") {
        const was = this.breakLeft;
        this.breakLeft = Math.max(0, this.breakLeft - dt * this.speed);
        if (was > 0 && this.breakLeft === 0 && !this.breakAnnounced) {
          this.breakAnnounced = true;
          stopBeat();
          void announce("break", `Ready for round ${(store.game.days.get(store.game.today)?.rounds ?? 0) + 1}? ${this.nextSubject} is up next.`);
        }
      }
    }
  }

  /** The set length is up. The bell rings, and the round waits a moment in case you want to keep going. */
  private ring() {
    this.atBell = true;
    this.over = 0;
    this.bellLeft = BELL_SECS;
    this.toast = null;
    this.note();
    void announce("round", `${this.planned} minutes of ${this.subject} done. Take your break, or keep going.`);
  }
  /** At the bell, or in the round's last minute: the round carries on, sites still shut, and counts up until
   *  you finish it. What you studied while the bell waited counts too. */
  keepGoing() {
    if (this.phase !== "focus" || this.finishing || !this.timed) return;
    if (!this.atBell && !this.mayKeep) return;
    const over = this.atBell ? this.over : 0;
    this.atBell = false;
    this.timed = false;
    this.keptFrom = this.planned;
    this.countUp = true;
    this.planned = T.maxRoundMin;
    this.focusedSecs = Math.min(this.plannedSecs, this.focusedSecs + over);
  }
  /** At the bell: the break, now. */
  takeBreak() { if (this.atBell) this.finish("done"); }

  private renewing = false;
  /** Blocking is about to run out while you're still studying (you kept going, or were away for long). */
  private async renewBlock() {
    if (this.renewing) return;
    this.renewing = true;
    this.blockedTill = Date.now() + 2 * RENEW_MS; // if the Guard says no, it's asked again in a few minutes
    await this.askBlock(this.round);
    this.renewing = false;
  }

  /** Notes the round in the save as it stands, so it can be kept if the app closes before it ends. */
  note() {
    if (this.phase !== "focus" || this.finishing || this.speed > 1 || this.focusedSecs < 60) return;
    this.noted = this.focusedSecs;
    const end = Math.max(store.now, Date.now() + store.data.dev.clock, this.startAt + 1000);
    store.noteRunning(this.recordTo(end, "early", this.camOn && this.camStatus === "on" && !this.camRound?.camera_blind, this.guarded));
  }

  /** The app is closing: notes the round, saves, and opens the sites again, as ending it would. */
  async quit() {
    this.note();
    this.round++; // nothing still on its way may switch blocking back on
    this.blockOn = false;
    await store.flush();
    if (this.blockAsked) await guardUnblock();
  }

  /** The round as it is saved, ending at `end`. */
  private recordTo(end: number, ended: "done" | "early", camera: boolean, guarded: boolean): Omit<RoundRecord, "id"> {
    const focused = Math.min(this.planned, this.focusedSecs / 60);
    const start = Math.max(end - T.maxRoundMin * 4 * MIN + MIN, this.startAt);
    return {
      start, end, planned: this.countUp ? Math.max(1, Math.ceil(focused)) : this.planned, focused, subject: this.subject,
      camera, ended, topic: this.topic, guarded: guarded || undefined, onTime: this.onTime || undefined, goal: store.data.settings.goalMin,
      deductions: this.deductions.map((d) => ({ ...d, at: Math.min(end, Math.max(start, d.at)) })),
    };
  }

  async togglePause() {
    if (this.phase !== "focus" || this.finishing || this.atBell) return;
    const round = this.round, on = (this.paused = !this.paused);
    if (this.camOn) await this.camLane(() => pauseRound(on)).catch(() => {});
    // a long pause could outlast the block, so blocking is renewed for the rest of the round
    if (!on && this.isLive(round) && !this.paused && this.blockOn && inTauri) {
      this.graceUntil = Math.floor(Date.now() / 1000) + GRACE_SECS;
      const err = await this.askBlock(round);
      if (err && this.isLive(round)) this.showToast("site", `Sites couldn't be blocked again. ${err}`);
    }
  }
  setPip(on: boolean) {
    this.pip = on;
    try { localStorage.setItem(PIP_KEY, on ? "1" : "0"); } catch { /* not remembered */ }
    if (on && !this.viewOn) this.setView(true);
  }

  setView(on: boolean) {
    this.viewOn = on;
    if (this.camOn) setPreview(on);
    if (!on) this.picture = "";
  }

  /** Dev: the rest of the round, all focused. */
  devFinish() {
    if (!DEV_TOOLS || this.phase !== "focus") return;
    // a counted-up round has no end of its own, so the shortcut finishes it as a 25 minute round
    this.focusedSecs = this.countUp ? Math.max(this.focusedSecs, 25 * 60) : this.plannedSecs;
    this.devFinished = true;
    this.finish("done");
  }

  /** Ends the round: stops the camera and blocking, saves it and works out the outcome. */
  async finish(how: "done" | "early") {
    if (this.phase !== "focus" || this.finishing) return;
    this.finishing = true;
    const rung = this.atBell; // it has been announced
    this.atBell = false;
    this.toast = null;
    // whatever was asked for is let go, even if it hasn't answered yet. A camera that was counting
    // sends its summary as it stops, so that is worth waiting for; one still starting isn't.
    if (this.camAsked) {
      const stopped = this.stopCamera();
      if (this.camOn && this.camRound) await stopped;
    }
    this.unlisten?.();
    this.unlisten = null;
    this.camOn = false;
    if (this.blockOn) await this.lookAtGuard();
    const wasGuarded = this.guarded;
    if (this.blockAsked) void guardUnblock();
    this.blockOn = false;
    store.refreshNow(); // its clock can be a minute behind in a hidden window

    const focused = Math.min(this.planned, this.focusedSecs / 60);
    // with no set length, finishing whenever you like is the normal end of the round
    if (this.countUp && focused >= 1) how = "done";
    this.lastCountUpMin = this.countUp ? focused : 0;
    const now = Math.max(store.now, this.startAt + 1000);
    // fast Dev rounds take seconds, so log them as if they took their real time
    const devTime = this.speed > 1 || this.devFinished;
    const end = devTime ? Math.max(now, this.startAt + this.focusedSecs * 1000) : now;
    let rec: RoundRecord | null = null;
    if (focused >= 1) {
      try {
        rec = store.addRound({
          // a camera that couldn't see for most of the round is a timer round
          ...this.recordTo(end, how, (this.camStatus === "on" || !!this.camSummary) && (this.camSummary?.camera_blind_secs ?? 0) < focused * 30, wasGuarded),
          test: devTime || undefined,
        });
        if (devTime && end > store.now) store.devClock(end - store.now);
      } catch (e) {
        rec = null;
        this.saveProblem = e instanceof Error ? e.message : String(e);
      }
    } else store.clearRunning();
    this.record = rec;
    this.outcome = rec ? store.game.outcomes.get(rec.id) ?? null : null;
    this.camStatus = "off";
    this.paused = false;
    if (how === "early") {
      this.phase = "ended";
      stopBeat();
      return;
    }
    // nobody is looking at a hidden window, so the break starts at once and nothing is played to an empty room
    const unseen = await outOfView();
    const play = this.outcome ? steps(this.outcome) : [];
    this.phase = "after";
    if (!rung) void announce("round", rec ? `${Math.floor(focused)} minutes of ${this.subject} done. Time for a break.` : "Time for a break.");
    if (!unseen && play.length) return;
    this.waiting = unseen && this.outcome ? fullScreen(this.outcome) : null;
    this.startBreak();
  }

  /** "That wasn't me": takes back one flag from the round that just ended, so its grade and
   *  rewards are worked out again without it. A few a day, so it stays honest. */
  undoFlag(i: number): boolean {
    const rec = this.record, f = this.flags[i];
    if (!rec || !f || !f.counted || this.undosLeft <= 0) return false;
    // the saved list keeps the ones already taken back, so they still take up a place in it
    const di = this.flags.slice(0, i).filter((x) => x.counted || x.undone).length;
    if (!store.undoDeduction(rec.id, di)) return false;
    store.markSeen(`undo:${rec.id}:${di}`);
    this.flags = this.flags.map((x, j) => (j === i ? { ...x, counted: false, undone: true } : x));
    // the deductions list is index-matched to counted flags, so the record keeps its own copy
    this.record = store.data.rounds.find((r) => r.id === rec.id) ?? rec;
    this.outcome = store.game.outcomes.get(rec.id) ?? this.outcome;
    return true;
  }
  /** Undos left today (3 a day). */
  get undosLeft(): number {
    const day = dayKey(store.now);
    let used = 0;
    for (const [k, v] of Object.entries(store.data.seen)) if (k.startsWith("undo:") && dayKey(v) === day) used++;
    return Math.max(0, UNDOS_PER_DAY - used);
  }

  // ---------- break ----------
  startBreak() {
    store.refreshNow();
    const st = store.data.settings;
    const cu = T.countUpBreak;
    // after every 4th counted round of the day, a longer rest (if it's on in Settings)
    const roundsToday = store.game.days.get(store.game.today)?.rounds ?? 0;
    this.longBreak = st.longBreak && (this.lastCountUpMin === 0 || this.keptFrom > 0) && roundsToday > 0 && roundsToday % T.longBreakEvery === 0 && T.longBreakMin > st.breakMin;
    const set = this.longBreak ? T.longBreakMin : st.breakMin;
    const earned = this.lastCountUpMin > 0 ? Math.round(Math.min(cu.max, Math.max(cu.min, this.lastCountUpMin * cu.share))) : set;
    // after keeping going, the break is never shorter than the one you would have had
    this.breakSecs = (this.keptFrom > 0 ? Math.max(set, earned) : earned) * 60;
    this.breakAnnounced = false;
    this.breakLeft = this.breakSecs;
    this.breakStart = store.now;
    this.extended = false;
    // straight into the next round of today's plan, unless the plan is done
    this.nextSubject = store.plan?.next?.subject ?? this.subject;
    this.phase = "break";
    this.lastWall = performance.now();
  }
  /** "How did it feel?" after a round with a topic: Shaky, Okay or Solid. Shaky comes back sooner. */
  rateTopic(conf: 1 | 2 | 3) {
    const t = this.record?.topic;
    if (!t || this.topicRated) return;
    const subj = this.record!.subject.toLowerCase();
    // the next exam with that topic, as the plan takes them, not one from last term that shares it
    const today = store.game.today;
    const e = store.data.exams.filter((x) => x.subject.toLowerCase() === subj && examDay(x.date) > today && x.topics?.some((y) => y.name === t)).sort((a, b) => a.date - b.date)[0];
    if (e?.topics) store.updateExam(e.id, { topics: e.topics.map((y) => (y.name === t ? { ...y, conf } : y)) });
    this.topicRated = true;
  }
  extend() {
    if (this.extended) return;
    this.extended = true;
    this.breakSecs += 120;
    this.breakLeft += 120;
    // the two minutes get a bell of their own if the first had already rung
    this.breakAnnounced = false;
    startBeat(() => this.tick());
  }
  pickSubject(name: string) { if (store.data.settings.subjects.includes(name)) this.nextSubject = name; }
  devSkipBreak() { if (DEV_TOOLS && this.phase === "break") this.breakLeft = 0; }
  private stopBreak() { if (this.phase === "break") this.breakLeft = 0; }

  /** Back to the garden. */
  leave() {
    if (this.phase === "focus") return;
    clearInterval(this.ticker);
    stopBeat();
    this.phase = "idle";
  }
}

export const run = new Run();
