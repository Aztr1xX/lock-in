// The live camera check (camera plan, step 2). The app's core reads the camera and runs the
// models in the sandboxed worker; this file only talks to it and words what comes back.

import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { pageOnlyCameras } from "./pagecam";

export interface Camera {
  name: string;
  id: string;
  broadcast: boolean;
  /** Safe to open without asking (false for other cameras while NVIDIA Broadcast is present). */
  auto: boolean;
}

export type Presence = "here" | "away" | "unknown";
export type Slump = "sinking" | "leaning_in" | "neck" | "leaning_sideways";

export interface PostureState {
  /** Still learning how you normally sit. */
  learning: boolean;
  slumps: Slump[];
  /** Seconds slumped so far. */
  slumped_for: number;
}
export type Health = "ok" | "covered" | "frozen";

export interface State {
  presence: Presence;
  away_since: number | null;
  phone: boolean;
  phone_hits: number;
  /** Share of the last 4 seconds' checks that saw a phone at your hand. */
  phone_share: number;
  interrupted: boolean;
  health: Health;
  posture: PostureState | null;
}

export interface Stats {
  running_secs: number;
  checks: number;
  failed_checks: number;
  camera_frames: number;
  check_ms: number;
  longest_gap: number;
  hidden_secs: number;
  hidden_checks: number;
  rate: number;
  auto_rate: boolean;
  core_pct: number | null;
  worker_pct: number | null;
  app_pct: number | null;
  worker_restarts: number;
}

export interface Seen {
  people: number;
  person: number[] | null;
  phone: { score: number; box: number[]; near_wrist: boolean; long_side_shoulders: number | null } | null;
  drink: { score: number; box: number[]; near_wrist: boolean } | null;
  keypoints: [number, number, number][];
  hands_box: number[] | null;
  ms: { detect: number; pose: number; hands: number };
}

export type LiveEvent =
  | { kind: "away"; at: number }
  | { kind: "back"; at: number; away_secs: number }
  | { kind: "phone_start"; at: number }
  | { kind: "phone_end"; at: number; secs: number }
  | { kind: "interrupt_start"; at: number }
  | { kind: "interrupt_end"; at: number; secs: number }
  | { kind: "health"; at: number; health: Health }
  | { kind: "dark_tip"; at: number }
  | { kind: "sip"; at: number }
  | { kind: "slump"; at: number; slumps: Slump[] }
  | { kind: "posture_normal"; at: number; set: boolean };

// ---------- rounds (camera plan: honest timer, interruption guard) ----------

export type Hold = "away" | "paused";
export interface RoundState {
  planned_secs: number;
  focused_secs: number;
  hold: Hold | null;
  /** Session time the clock stopped (the same clock as `now` and event times). */
  hold_since: number | null;
  interrupted: boolean;
  camera_blind: boolean;
  done: boolean;
}
export interface RoundSummary {
  planned_secs: number;
  focused_secs: number;
  wall_secs: number;
  ended: "finished" | "stopped";
  stops: { focused_at: number; at: number; secs: number; why: Hold }[];
  away_secs: number;
  paused_secs: number;
  pickups: { focused_at: number; secs: number }[];
  phone_secs: number;
  interrupted_secs: number;
  camera_blind_secs: number;
  sips: number;
  slumps: number;
  dark_tip: boolean;
}
export interface TimeLapseInfo { pictures: number; width: number; height: number; frames: number; video_secs: number; skipped_people: number; blended: number }

export type Update =
  | { type: "round"; round: RoundState; now: number }
  | { type: "round_done"; summary: RoundSummary; timelapse?: TimeLapseInfo }
  | { type: "started"; camera: string; engine: string; check: string; sandbox: { on: boolean; error?: string }; width: number; height: number }
  | { type: "check"; state: State; stats: Stats; seen: Seen; brightness: number }
  | { type: "picture"; jpeg: string }
  | { type: "events"; events: LiveEvent[] }
  | { type: "problem"; message: string; fatal: boolean }
  | { type: "stopped"; stats: Stats };

export type Tile =
  | { type: "picture"; id: string; jpeg: string }
  | { type: "sees"; id: string; person: boolean }
  | { type: "problem"; id: string; message: string };

/**
 * Every camera: the ones Windows lists natively, plus the ones only the web view can see (like
 * NVIDIA Broadcast, see pagecam.ts). While a Broadcast camera is present, only Broadcast is safe to
 * open without asking, since opening the webcam under it knocks Broadcast off.
 */
export async function listCameras(): Promise<Camera[]> {
  const native = await invoke<Camera[]>("camera_list");
  const page = (await pageOnlyCameras(native.map((c) => c.name))).map((c) => ({ ...c, broadcast: isBroadcast(c.name), auto: true }));
  const all = [...native, ...page];
  const hasBroadcast = all.some((c) => c.broadcast);
  return all.map((c) => ({ ...c, auto: hasBroadcast ? c.broadcast : c.auto }));
}
const isBroadcast = (name: string) => name.toLowerCase().includes("nvidia broadcast");
export const listChecks = () => invoke<string[]>("camera_checks");

/**
 * Which part of the window started the camera ("live" or "round"). Both listen to the same
 * updates, so each ignores a session it didn't start.
 */
let owner = "";
export const liveOwner = () => owner;

export function startLive(
  o: { camera: Camera; check: string; gpu: boolean; phone: boolean; posture: boolean; roundMinutes?: number; timelapse?: boolean; smoothness?: number; checkRate?: number | null },
  who = "live",
) {
  owner = who;
  return invoke("camera_live_start", {
    opts: {
      camera_id: o.camera.id,
      camera_name: o.camera.name,
      check: o.check,
      gpu: o.gpu,
      phone: o.phone,
      posture: o.posture,
      round_minutes: o.roundMinutes ?? null,
      timelapse: o.timelapse ?? false,
      smoothness: o.smoothness ?? null,
      check_rate: o.checkRate ?? null,
    },
  });
}
export const pauseRound = (on: boolean) => invoke("camera_live_pause", { on });

/**
 * How often the camera check looks. Auto measures what each check costs on this PC (nothing
 * else about the PC) and runs as fast as it can while the models stay under about 8% of one core.
 * Faster checks catch a phone sooner and track you more closely; the rules work in seconds, so
 * the timings (phone after 2.5 s, away after 15 s) stay the same at any speed.
 */
export const CHECK_SPEEDS: { rate: number | null; name: string }[] = [
  { rate: null, name: "Auto (recommended)" },
  { rate: 2, name: "Light: 2 a second" },
  { rate: 5, name: "Balanced: 5 a second" },
  { rate: 10, name: "Fast: 10 a second" },
];
const SPEED_KEY = "lockin.camera.speed";
export function savedSpeed(): number | null {
  try {
    const v = localStorage.getItem(SPEED_KEY);
    return v && v !== "auto" ? Number(v) || null : null;
  } catch {
    return null;
  }
}
export function saveSpeed(rate: number | null) {
  try {
    localStorage.setItem(SPEED_KEY, rate == null ? "auto" : String(rate));
  } catch {
    /* it just won't be remembered */
  }
}
export const postureHere = () => invoke("camera_live_posture_here");

const SLUMP_WORDS: Record<Slump, string> = {
  sinking: "sinking in your chair",
  leaning_in: "leaning in close",
  neck: "head pushed forward",
  leaning_sideways: "leaning to one side",
};
/** "sinking in your chair and leaning in close" */
export const slumpWords = (s: Slump[]) => s.map((k) => SLUMP_WORDS[k]).join(" and ");
export const stopLive = () => invoke("camera_live_stop");
export const setPreview = (on: boolean) => invoke("camera_live_preview", { on }).catch(() => {});
export const onLive = (f: (u: Update) => void): Promise<UnlistenFn> => listen<Update>("camera-live", (e) => f(e.payload));

export const startPeek = (ids: string[], check: string | null) => invoke("camera_peek_start", { ids, check });
export const stopPeek = () => invoke("camera_peek_stop").catch(() => {});
export const onTile = (f: (t: Tile) => void): Promise<UnlistenFn> => listen<Tile>("camera-peek", (e) => f(e.payload));

/** Default camera: the one picked before, else NVIDIA Broadcast, else the first. */
export function preferred(cams: Camera[], saved: string): Camera | null {
  const bc = cams.find((c) => c.broadcast);
  // The first time a Broadcast camera shows up (before 0.2.2 it was never listed), switch to it
  // once, since the webcam can't be used while Broadcast is running anyway.
  if (bc && !seenBroadcast()) {
    markBroadcast();
    if (!cams.find((c) => c.id === saved)?.broadcast) return bc;
  }
  return cams.find((c) => c.id === saved) ?? bc ?? cams[0] ?? null;
}
const BC_KEY = "lockin.camera.broadcastSeen";
function seenBroadcast() { try { return localStorage.getItem(BC_KEY) === "1"; } catch { return true; } }
function markBroadcast() { try { localStorage.setItem(BC_KEY, "1"); } catch { /* ignore */ } }

/**
 * The detector the app uses unless you pick another: Lock In's own, NanoDet-Plus retrained on
 * phones, tablets and drinks (camera plan, step 4). NanoDet-Plus was the fastest Apache 2.0 model
 * that fits the time budget without a graphics chip, and stays as the fallback.
 */
export const DEFAULT_CHECK = "Lock In detector";

export const duration = (s: number) => {
  s = Math.round(s);
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ${s % 60 ? `${s % 60} s` : ""}`.trim();
  return `${Math.floor(m / 60)} h ${m % 60} min`;
};

/** One line for the event log. */
export function describe(e: LiveEvent): string {
  switch (e.kind) {
    case "away":
      return "You left";
    case "back":
      return `Back after ${duration(e.away_secs)}`;
    case "phone_start":
      return "Phone in hand";
    case "phone_end":
      return `Phone put down after ${duration(e.secs)}`;
    case "interrupt_start":
      return "Someone else is here (counts as interrupted, not unfocused)";
    case "interrupt_end":
      return `On your own again after ${duration(e.secs)}`;
    case "health":
      return e.health === "covered" ? "The camera looks covered" : e.health === "frozen" ? "The camera picture froze" : "The camera picture is back";
    case "dark_tip":
      return "The room has been dim for 10 minutes. More light helps the camera and your eyes.";
    case "sip":
      return "Took a sip (Shrubert will water a plant for this later)";
    case "slump":
      return `Slumped for 3 minutes: ${slumpWords(e.slumps)}`;
    case "posture_normal":
      return e.set ? "Saved how you sit now as your normal" : "Learned how you normally sit";
  }
}

// ---------- your own test clips (camera plan, step 3) ----------

export interface ClipSpec {
  id: string;
  title: string;
  how: string;
  secs: number;
  expect: Record<"phone" | "away" | "unclear" | "sip" | "interrupted" | "slump", boolean | null>;
}
export interface ClipMeta { id: string; camera: string; recorded_at: number; frames: number; width: number; height: number }
export interface ClipScore {
  id: string;
  passed: boolean;
  phone: boolean;
  away: boolean;
  unclear: boolean;
  sip: boolean;
  interrupted: boolean;
  slump: boolean | null;
  phone_frames: number;
  seen_frames: number;
  frames: number;
  misses: string[];
}
export interface CheckScore { check: string; engine: string; clips: ClipScore[]; check_ms: number }

export const listClips = () => invoke<{ folder: string; clips: { spec: ClipSpec; recorded: ClipMeta | null }[] }>("clips_list");
export const recordClip = (id: string, camera: Camera) => invoke<ClipMeta>("clip_record", { id, cameraId: camera.id, cameraName: camera.name });
export const stopClips = () => invoke("clips_stop").catch(() => {});
export const deleteClips = (id: string | null) => invoke("clips_delete", { id });
export const scoreClips = (checks: string[], gpu: boolean, phone: boolean) => invoke<CheckScore[]>("clips_score", { checks, gpu, phone });
export interface ClipProgress { id: string; done: number; total: number; count: number; preview: string | null }
export const onClipProgress = (f: (p: ClipProgress) => void) => listen<ClipProgress>("clip-progress", (e) => f(e.payload));
export const onScoreProgress = (f: (p: { check: string; clip: string; done: number; total: number }) => void) =>
  listen<{ check: string; clip: string; done: number; total: number }>("clip-score-progress", (e) => f(e.payload));

/** Frames with a phone at a hand: the share of phone-in-hand frames caught, and of other frames wrongly flagged. */
export function phoneRates(clips: ClipScore[], specs: ClipSpec[]) {
  const want = (c: ClipScore) => specs.find((s) => s.id === c.id)?.expect.phone;
  const rate = (cs: ClipScore[]) => {
    const n = cs.reduce((a, c) => a + c.frames, 0);
    return n ? cs.reduce((a, c) => a + c.phone_frames * c.frames, 0) / n : null;
  };
  return { caught: rate(clips.filter((c) => want(c) === true)), wrong: rate(clips.filter((c) => want(c) === false)) };
}
