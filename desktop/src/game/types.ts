// The saved data and the state worked out from it.

import type { Grade, Rarity } from "./tuning";
import type { Family, Mechanic, Slot } from "./content";

// ---------- saved ----------
export type DeductionKind = "site" | "app" | "phone" | "away";
export interface Deduction {
  kind: DeductionKind;
  at: number; // ms timestamp
  what?: string; // "youtube.com", "Steam"
  undone?: boolean; // "That wasn't me"
}

export interface RoundRecord {
  id: string;
  start: number; // ms
  end: number; // ms
  planned: number; // minutes
  focused: number; // focused minutes (may be fractional)
  subject: string;
  camera: boolean;
  ended: "done" | "early";
  deductions: Deduction[];
  test?: boolean; // added by a Dev shortcut
}

export type Choice =
  | { id: string; at: number; kind: "plant"; plot: number; species: string; golden: boolean }
  | { id: string; at: number; kind: "harvest"; plot: number }
  | { id: string; at: number; kind: "clear"; plot: number }
  | { id: string; at: number; kind: "compost" }
  | { id: string; at: number; kind: "buyGolden" }
  | { id: string; at: number; kind: "swapSeeds" }
  | { id: string; at: number; kind: "equip"; item: string }
  | { id: string; at: number; kind: "upgrade"; item: string }
  | { id: string; at: number; kind: "salvage"; item: string }
  | { id: string; at: number; kind: "craft"; recipe: string } // "can", "cloak", or "basic:<base>"
  | { id: string; at: number; kind: "learn"; node: string }
  | { id: string; at: number; kind: "resetTree" }
  | { id: string; at: number; kind: "challenge" }
  | { id: string; at: number; kind: "devExplore"; minutes: number } // Dev: fill region hours
  | { id: string; at: number; kind: "devRaider" }; // Dev: make the next raider due now

export interface Exam {
  id: string;
  subject: string;
  kind: "test" | "exam";
  title: string; // "Maths paper 1"
  date: number; // ms, the exam day (local midnight)
  goalMin: number;
  created: number;
  test?: boolean;
  how?: "Rough" | "Okay" | "Went well"; // asked after the exam
  mark?: number; // 0 to 100, optional
}

export interface Look {
  skin: string; // light, warm, tan, deep, darker
  hair: string;
  hairColor: string; // black, brown, light brown, auburn, ginger, blonde, grey
  shirt: string;
  hat: boolean;
}

// ---------- worked out ----------
export interface Item {
  id: string;
  base: string;
  slot: Slot;
  rarity: Rarity;
  region: number; // material region
  upgrade: number;
  traits: string[];
  from: string; // "Your starter tool", "Dropped by the garden slug"
  got: number; // ms
}

export interface Plant {
  species: string;
  region: number;
  trait: string | null;
  golden: boolean;
  planted: number;
  grown: number; // minutes of growth
  nextBloomAt: number; // grown value at which it blooms (again)
  harvests: number;
  secondBloom: boolean; // Second Bloom used
}

export interface Boss {
  kind: "tutorial" | "raider" | "guardian";
  key: string; // art key: slug, aphids, bindweed, pigeon, frost, or guardian key
  name: string;
  the: string;
  family: Family;
  region: number;
  max: number;
  hp: number;
  mechanics: Mechanic[];
  shieldUp: boolean;
  startDay: string;
  started: number;
  rounds: number;
  secondWindUsed: boolean;
  firstRoundDone: boolean;
}

export interface Held {
  normal: number;
  golden: number;
  nectar: number;
  growth: number; // focused growth minutes missed
}

export interface DamageReport {
  boss: Boss; // after the hit
  before: number;
  after: number;
  dmg: number;
  minutes: number;
  power: number;
  mult: number;
  bonuses: { label: string; x: number }[];
  beaten: boolean;
  tool: Item;
}

export interface LevelGain {
  level: number;
  buds: number;
  unlock: string | null; // "shears", "hoe", "stone"
  plot: boolean;
}

export interface ExamHit {
  exam: Exam;
  minutes: number;
  before: number;
  after: number;
  beaten: boolean;
  nectar: number;
}

export interface RoundOutcome {
  round: RoundRecord;
  counted: boolean; // false when under 10 focused minutes
  score: number;
  grade: Grade;
  xp: number;
  xpDoubled: number; // how much of xp was the daily double
  levelBefore: number;
  xpBefore: number;
  levelAfter: number;
  xpAfter: number;
  costAfter: number;
  levels: LevelGain[];
  nectar: number; // earned this round (may be held)
  seeds: { normal: number; golden: number };
  held: boolean; // a siege held this round's seeds and Nectar
  arrived: Boss | null; // a raider arrived at the start of this round
  damage: DamageReport | null;
  win: { boss: Boss; nectar: number; normal: number; golden: number; growth: number; materials: Record<string, number> } | null;
  drop: Item | null;
  gift: { normal: number; materials: Record<string, number> } | null;
  regionOpened: number | null;
  exams: ExamHit[];
  todayMin: number;
  perks: string[]; // short lines: "Acorn: +1 seed"
}

export interface StreakInfo {
  current: number;
  best: number;
  freezes: number;
  restUsedThisWeek: boolean;
  todayCounts: boolean;
  milestones: number[];
  fullWeeks: number;
}

export interface ExamState {
  exam: Exam;
  progress: number;
  beaten: boolean;
  beatenAt: number | null;
  passed: boolean; // the date has gone
  daysLeft: number;
  size: "shower" | "storm" | "big";
  visible: boolean; // within 3 weeks
}
