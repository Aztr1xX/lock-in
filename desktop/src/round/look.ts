// What the round screen shows, as plain values, and how each scene lays it out. The live round
// (RoundScreen) and the preview in Settings both fill in a RoundFace, so they can't drift apart.
import type { Scene, TimerStyle } from "../game/store.svelte";
import type { State as CamState } from "../lib/live";
import type { SubjectRow } from "../ui/subjects";
import type { Flag } from "./run.svelte";

export type SceneKey = Scene;
export type TimerKey = TimerStyle;
export type Mood = "focus" | "idle" | "nudge" | "cheer" | "break";

export interface SceneLook {
  name: string;
  /** Timer in the middle of the sky, or down one side. */
  align: "center" | "left";
  /** How big the timer is drawn next to the garden's. */
  size: number;
  /** Out in the grass, so Shrubert can hop over from Home. */
  meadow?: boolean;
  /** The timer is written straight on the sky, so its ink follows the daylight. */
  onSky?: boolean;
  /** Where Shrubert stands in the 1280 x 800 scene. */
  shrub: { x: number; y: number; s: number };
  /** Where the plant you're growing stands beside him, in the grass. Indoors it has one of the room's own
   *  pots, drawn with the room: `inRoom` says where that one stands. */
  pot?: { x: number; y: number };
  inRoom?: { x: number; y: number };
}
/** The plant you're growing, as far as you can see it: its kind and its stage. */
export interface Sprout { species: string; stage: number }

/** The four scenes only choose a background and a layout. Everything else is shared. */
export const SCENES: Record<SceneKey, SceneLook> = {
  garden: { name: "Garden", align: "center", size: 1, onSky: true, meadow: true, shrub: { x: 300, y: 556, s: 0.9 }, pot: { x: 492, y: 714 } },
  sky: { name: "Quiet sky", align: "left", size: 1.07, onSky: true, meadow: true, shrub: { x: 214, y: 572, s: 0.82 }, pot: { x: 392, y: 716 } },
  nook: { name: "Study nook", align: "left", size: 0.9, shrub: { x: 410, y: 370, s: 0.82 }, inRoom: { x: 604, y: 502 } },
  greenhouse: { name: "Greenhouse", align: "center", size: 0.875, onSky: true, shrub: { x: 840, y: 508, s: 0.85 }, inRoom: { x: 1016, y: 648 } },
};

export const TIMERS: Record<TimerKey, { name: string; note: string }> = {
  stem: { name: "Growing stem", note: "A stem grows toward a bud, and flowers when the round ends." },
  blocks: { name: "Five blocks", note: "The round in five equal blocks. The last block gives you a push." },
  disc: { name: "Shrinking disc", note: "The coloured slice is the time left. Easy to read from across the room." },
  ring: { name: "Ring", note: "A ring around the numbers that empties as time runs down." },
  sun: { name: "Sun path", note: "A sun crosses a small arc to the flag. Calm, and it matches the sky." },
  bar: { name: "Draining bar", note: "A bar that drains. The most exact, the least cozy." },
  numbers: { name: "Numbers only", note: "Just the numbers." },
};

/** The round as it stands, worked out by whoever shows the screen. */
export interface RoundFace {
  phase: "focus" | "ended" | "after" | "break";
  /** Now, for the clock on screen. */
  now: number;
  timer: TimerKey;
  numbers: boolean;
  shrubert: boolean;
  subject: string;
  subjectColor: string;
  // the focus half
  /** Seconds on the clock: left in the round, or focused so far when counting up. */
  secs: number;
  /** How much of the shape is left, 1 to 0. */
  left: number;
  countUp: boolean;
  /** The bell has rung: the seconds left to choose between the break and keeping going. */
  bell: number | null;
  /** You kept going: how long the round was meant to be, in minutes. */
  keptFrom: number;
  /** The round's last minute, when you can already say you'll keep going. */
  mayKeep: boolean;
  paused: boolean;
  away: boolean;
  toast: { kind: "phone" | "site" | "app"; text: string } | null;
  endedLine: string;
  camera: CameraFace | null;
  /** The camera was asked for but isn't running, so this is a timer round. */
  cameraFailed: boolean;
  // the break half
  breakPassed: number;
  extended: boolean;
  /** "Break until 3:55 pm" */
  breakLabel: string;
  nextRound: number;
  nextSubject: string;
  nextColor: string;
  /** What the next round can be instead. */
  subjects: SubjectRow[];
  result: Result;
  /** The few seconds between a normal round and its break, while they last. */
  ending: Ending | null;
}

/** What the end of a round says: the minutes, how it went, and your plant growing from here to there. */
export interface Ending {
  title: string;
  parts: string[];
  plant: { species: string; from: number; to: number; stageFrom: number; stageTo: number } | null;
  /** "Daisy is 39 min closer" */
  grew: string;
}

export interface CameraFace {
  status: "starting" | "on";
  state: CamState | null;
  /** The latest frame, as an image address. Empty when there isn't one or it isn't wanted. */
  picture: string;
  view: boolean;
  floating: boolean;
  postureDone: boolean;
  flags: Flag[];
  startAt: number;
  now: number;
  focusedSecs: number;
  plannedSecs: number;
}

export interface Mark { pos: number; w: number; color: string }
export interface Result {
  grade: string;
  color: string;
  /** What the round gave, in a few short parts: "+50 XP", "Daisy is 39 min closer". */
  parts: string[];
  /** Counted against the round and not taken back. */
  flagged: number;
}

export interface RoundActions {
  togglePause(): void;
  keepGoing(): void;
  takeBreak(): void;
  endEarly(): void;
  dismissToast(): void;
  setView(on: boolean): void;
  setFloating(on: boolean): void;
  resetPosture(): void;
  startNext(): void;
  extend(): void;
  pickSubject(name: string): void;
  leave(): void;
  /** The ending has played, or was skipped. */
  endingDone(): void;
}

export const FLAG_COLOR: Record<Flag["kind"], string> = { phone: "#E3B341", away: "#D9C27A", site: "#D98A5F", app: "#D98A5F" };

export const clock = (ms: number) => new Date(ms).toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", hour12: true });
/** Seconds as 24:59, or 1:04:09 past an hour. */
export function mmss(secs: number): string {
  const x = Math.max(0, Math.ceil(secs - 1e-6));
  const h = Math.floor(x / 3600), m = Math.floor(x / 60) % 60, s = String(x % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}
/** Seconds said out loud: "24 minutes 59 seconds". */
export function spoken(secs: number): string {
  const x = Math.max(0, Math.ceil(secs - 1e-6));
  const n = (v: number, w: string) => (v ? `${v} ${w}${v === 1 ? "" : "s"}` : "");
  return [n(Math.floor(x / 3600), "hour"), n(Math.floor(x / 60) % 60, "minute"), n(x % 60, "second")].filter(Boolean).join(" ") || "0 seconds";
}
export const minutes = (m: number) => { m = Math.floor(m); return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}` : `${m} min`; };
