// One study round and the break after it. Owns the honest clock (focused time only), blocking
// through the Guard, the camera check, and what gets flagged. When the round ends it is saved
// as a RoundRecord and the game works out what it earned.

import { store, DEV_TOOLS, inTauri, MIN } from "../game/store.svelte";
import { T } from "../game/tuning";
import type { Deduction, RoundOutcome, RoundRecord } from "../game/types";
import { guardBlock, guardStatus, guardUnblock } from "./guard";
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
export interface Flag { kind: Deduction["kind"]; at: number; secs: number; what: string; counted: boolean }

const SITE_GAP = 5 * 60; // one deduction per site every 5 minutes
const APP_GAP = 5 * 60;

class Run {
  phase = $state<Phase>("idle");
  subject = $state("General");
  planned = $state(25); // minutes
  /** No set length: the clock counts up and you finish when you're ready (Flowtime). */
  countUp = $state(false);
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
  // after
  record = $state<RoundRecord | null>(null);
  outcome = $state<RoundOutcome | null>(null);
  // break
  breakStart = $state(0);
  breakSecs = $state(300);
  breakLeft = $state(300);
  extended = $state(false);
  nextSubject = $state("General");

  private ticker = 0;
  private guardTimer = 0;
  private lastWall = 0; // performance.now() of the last tick
  private camRound: RoundState | null = null;
  private camGot = 0;
  private camSummary: RoundSummary | null = null;
  private unlisten: (() => void) | null = null;
  private siteSeen = new Map<string, number>();
  private appSeen = new Map<string, number>();
  private guardSince = 0; // unix seconds
  private phoneFrom = 0;
  private toastTimer = 0;
  private finishing = false;
  private devFinished = false;
  private camStartAt = 0;

  get speed() { return DEV_TOOLS ? Math.max(1, store.data.dev.speed) : 1; }
  get plannedSecs() { return this.planned * 60; }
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

  // ---------- focus ----------
  async start(subject?: string) {
    if (this.phase === "focus") return;
    this.stopBreak();
    const st = store.data.settings;
    this.subject = subject || st.subject || st.subjects[0] || "General";
    this.countUp = st.countUp;
    this.planned = st.countUp ? T.maxRoundMin : st.roundMin;
    this.startAt = store.now;
    this.focusedSecs = 0;
    this.paused = false;
    this.away = false;
    this.flags = [];
    this.toast = null;
    this.record = null;
    this.outcome = null;
    this.camSummary = null;
    this.camRound = null;
    this.camState = null;
    this.picture = "";
    this.siteSeen.clear();
    this.appSeen.clear();
    this.guardSince = Math.floor(Date.now() / 1000);
    this.finishing = false;
    this.devFinished = false;
    this.phase = "focus";
    this.lastWall = performance.now();
    clearInterval(this.ticker);
    this.ticker = window.setInterval(() => this.tick(), 250);
    if (st.subject !== this.subject) store.setSettings({ subject: this.subject });

    // blocking: a few minutes over the round, so pauses don't open the sites early
    this.blockOn = false;
    this.blockProblem = "";
    if (st.blocking && inTauri) {
      const err = await guardBlock(this.planned + 15);
      this.blockOn = !err;
      this.blockProblem = err ?? "";
      if (err) this.showToast("site", `Sites aren't blocked this round. ${err}`);
      clearInterval(this.guardTimer);
      if (this.blockOn) this.guardTimer = window.setInterval(() => this.pollGuard(), 3000);
    }

    // camera
    this.camOn = false;
    this.camStatus = "off";
    this.camProblem = "";
    if (st.camera && inTauri) {
      await this.startCamera();
      if ((this.camStatus as string) === "problem") this.showToast("app", "The camera couldn't start, so this round just uses the timer.");
    }
  }

  private async startCamera() {
    try {
      const cams = await listCameras();
      const cam = preferred(cams, savedCamera());
      if (!cam) { this.camStatus = "problem"; this.camProblem = "No camera found."; return; }
      this.camOn = true;
      this.camStatus = "starting";
      this.camStartAt = performance.now();
      this.unlisten?.();
      this.unlisten = await onLive((u) => this.onCam(u));
      await startLive({ camera: cam, check: DEFAULT_CHECK, gpu: true, phone: true, posture: true, roundMinutes: this.planned, timelapse: false, checkRate: savedSpeed() }, "round");
      if (this.viewOn) setPreview(true);
    } catch (e) {
      this.camOn = false;
      this.camStatus = "problem";
      this.camProblem = String(e);
    }
  }

  private onCam(u: Update) {
    if (liveOwner() !== "round" || this.phase !== "focus") return;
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
          if (e.kind === "phone_start") { this.phoneFrom = store.now; this.showToast("phone", `Phone spotted. Back to ${this.subject}?`); }
          if (e.kind === "phone_end") this.addFlag("phone", this.phoneFrom || store.now, e.secs, "Phone in your hand", true);
          if (e.kind === "back") this.addFlag("away", store.now - e.away_secs * 1000, e.away_secs, "Away from the desk", e.away_secs >= T.score.awayMinMin * 60);
        }
        break;
      case "round_done": this.camSummary = u.summary; if (this.speed === 1) this.finish("done"); break;
      case "problem": if (u.fatal) { this.camStatus = "problem"; this.camProblem = u.message; this.camOn = false; } break;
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

  private async pollGuard() {
    if (this.phase !== "focus") return;
    const s = await guardStatus();
    if (!s) return;
    for (const a of s.attempts ?? []) {
      if (a.at < this.guardSince) continue;
      const last = this.siteSeen.get(a.host) ?? -1e9;
      if (a.at - last < SITE_GAP) continue;
      this.siteSeen.set(a.host, a.at);
      this.addFlag("site", a.at * 1000 + store.data.dev.clock, 0, a.host.replace(/^www\./, ""), true);
      this.showToast("site", `${a.host.replace(/^www\./, "")} is blocked. Back to ${this.subject}?`);
    }
    for (const c of s.closed ?? []) {
      if (c.at < this.guardSince) continue;
      const last = this.appSeen.get(c.name) ?? -1e9;
      if (c.at - last < APP_GAP) continue;
      this.appSeen.set(c.name, c.at);
      const name = c.name.replace(/\.exe$/i, "");
      this.addFlag("app", c.at * 1000 + store.data.dev.clock, 0, name, true);
      this.showToast("app", `${name} was closed for the round.`);
    }
  }

  private tick() {
    const t = performance.now();
    const dt = (t - this.lastWall) / 1000;
    this.lastWall = t;
    if (this.phase === "focus") {
      // a camera that never gets going shouldn't hold up the round
      if (this.camOn && !this.camRound && t - this.camStartAt > 20_000) {
        this.camOn = false;
        this.camStatus = "problem";
        this.camProblem = "The camera took too long to start.";
        stopLive().catch(() => {});
        this.showToast("app", "The camera couldn't start, so this round just uses the timer.");
      }
      if (this.camOn && this.camRound) {
        // the camera's honest clock, moving smoothly between its updates
        const r = this.camRound;
        const extra = r.hold ? 0 : (t - this.camGot) / 1000;
        const camFocused = Math.min(r.planned_secs, r.focused_secs + extra);
        this.focusedSecs = Math.max(this.focusedSecs, Math.min(this.plannedSecs, camFocused * this.speed));
      } else if (!this.paused && !(this.camOn && this.camStatus === "starting")) {
        this.focusedSecs = Math.min(this.plannedSecs, this.focusedSecs + dt * this.speed);
      }
      if (this.focusedSecs >= this.plannedSecs - 1e-3) this.finish("done");
    } else if (this.phase === "break" || this.phase === "after") {
      if (this.phase === "break") this.breakLeft = Math.max(0, this.breakLeft - dt * this.speed);
    }
  }

  async togglePause() {
    if (this.phase !== "focus") return;
    this.paused = !this.paused;
    if (this.camOn) await pauseRound(this.paused).catch(() => {});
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
    if (this.phase !== "focus") return;
    // a counted-up round has no end of its own, so the shortcut finishes it as a 25 minute round
    this.focusedSecs = this.countUp ? Math.max(this.focusedSecs, 25 * 60) : this.plannedSecs;
    this.devFinished = true;
    this.finish("done");
  }

  /** Ends the round: stops the camera and blocking, saves it and works out the outcome. */
  async finish(how: "done" | "early") {
    if (this.phase !== "focus" || this.finishing) return;
    this.finishing = true;
    clearInterval(this.guardTimer);
    this.toast = null;
    if (this.camOn) {
      await stopLive().catch(() => {});
      setPreview(false);
    }
    this.unlisten?.();
    this.unlisten = null;
    this.camOn = false;
    if (this.blockOn) { await this.pollGuard(); guardUnblock(); this.blockOn = false; }

    const focused = Math.min(this.planned, this.focusedSecs / 60);
    // with no set length, finishing whenever you like is the normal end of the round
    if (this.countUp && focused >= 1) how = "done";
    this.lastCountUpMin = this.countUp ? focused : 0;
    const now = Math.max(store.now, this.startAt + 1000);
    // fast Dev rounds take seconds, so log them as if they took their real time
    const devTime = this.speed > 1 || this.devFinished;
    const end = devTime ? Math.max(now, this.startAt + this.focusedSecs * 1000) : now;
    const start = Math.max(end - T.maxRoundMin * 4 * MIN + MIN, this.startAt);
    let rec: RoundRecord | null = null;
    if (focused >= 1) {
      try {
        rec = store.addRound({
          start, end, planned: this.countUp ? Math.max(1, Math.ceil(focused)) : this.planned, focused, subject: this.subject, camera: this.camStatus === "on" || !!this.camSummary,
          ended: how, deductions: this.deductions.map((d) => ({ ...d, at: Math.min(end, Math.max(start, d.at)) })),
          test: devTime || undefined,
        });
        if (devTime && end > store.now) store.devClock(end - store.now);
      } catch {
        rec = null;
      }
    }
    this.record = rec;
    this.outcome = rec ? store.game.outcomes.get(rec.id) ?? null : null;
    this.camStatus = "off";
    this.paused = false;
    if (how === "early") {
      this.phase = "ended";
      return;
    }
    this.phase = "after";
  }

  // ---------- break ----------
  startBreak() {
    const st = store.data.settings;
    const cu = T.countUpBreak;
    this.breakSecs = this.lastCountUpMin > 0
      ? Math.round(Math.min(cu.max, Math.max(cu.min, this.lastCountUpMin * cu.share))) * 60
      : st.breakMin * 60;
    this.breakLeft = this.breakSecs;
    this.breakStart = store.now;
    this.extended = false;
    this.nextSubject = this.subject;
    this.phase = "break";
    this.lastWall = performance.now();
  }
  extend() {
    if (this.extended) return;
    this.extended = true;
    this.breakSecs += 120;
    this.breakLeft += 120;
  }
  cycleSubject() {
    const list = store.data.settings.subjects.length ? store.data.settings.subjects : ["General"];
    const i = list.indexOf(this.nextSubject);
    this.nextSubject = list[(i + 1) % list.length];
  }
  devSkipBreak() { if (this.phase === "break") this.breakLeft = 0; }
  private stopBreak() { if (this.phase === "break") this.breakLeft = 0; }

  /** Back to the garden. */
  leave() {
    if (this.phase === "focus") return;
    clearInterval(this.ticker);
    this.phase = "idle";
  }
}

export const run = new Run();
