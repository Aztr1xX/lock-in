// The saved data and the state worked out from it.

import type { Grade, Rarity } from "./tuning";
import type { Family, Mechanic, Slot } from "./content";
import type { LegacyKey } from "./extras";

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
  guarded?: boolean; // sites were blocked for the whole round
  test?: boolean; // added by a Dev shortcut
  topic?: string; // the exam topic the plan gave this round
  paid?: Paid; // what it earned, written once when it was settled
}

/** What a round paid, by the rules of the day it was done. */
export interface Paid {
  score: number;
  grade: Grade;
  xp: number;
  nectar: number;
  growth: number; // growth minutes
  held?: boolean; // a siege held its Nectar and growth
  drop?: string; // the id of the gear it won
  exams?: Record<string, number>; // minutes that counted towards each exam
}

export type Choice =
  | { id: string; at: number; kind: "grow"; species: string } // pick (or change) the plant you grow
  | { id: string; at: number; kind: "rename"; plant: string; name: string } // nickname a finished plant ("" clears it)
  | { id: string; at: number; kind: "move"; plant: string; spot: number } // move a finished plant in the garden
  | { id: string; at: number; kind: "equip"; item: string }
  | { id: string; at: number; kind: "learn"; node: string }
  | { id: string; at: number; kind: "resetTree" }
  | { id: string; at: number; kind: "challenge" }
  | { id: string; at: number; kind: "buy"; item: string; trait?: string } // the Nectar shop
  | { id: string; at: number; kind: "ascend"; perk: string } // start again at level 1 with a Legacy perk
  | { id: string; at: number; kind: "devExplore"; minutes: number } // Dev: fill region hours
  | { id: string; at: number; kind: "devRaider" } // Dev: make the next raider due now
  // today's exam plan, fixed when the day's first plan is shown: what keeping it means
  | { id: string; at: number; kind: "planDay"; day: string; blocks: PlanDayBlock[] };

export interface PlanDayBlock { examId: string; subject: string; min: number; rounds: number; kind: "learn" | "review" | "mixed" | "eve" | "fresh"; topics: string[] }

export interface DayRec {
  min: number;
  rounds: number;
  subjects: Record<string, number>;
  counts?: boolean; // enough study for the streak
}

/** The saved game: everything you have earned and chosen so far, as plain data. The engine's Game
 *  says what each part means. */
export interface Ledger {
  rules: number; // engine RULES when it was last settled
  totalMin: number;
  level: number; xp: number; xpCost: number; maxLevel: number; peakLevel: number;
  nectar: number; nectarCarry: number; nectarSpent: number; nectarShop: number;
  learned: string[]; owned: string[]; gifts: string[];
  growing: Growing | null; garden: GardenPlant[]; bank: number; kindsFinished: string[]; firstStarted: boolean;
  items: Item[]; equipped: Record<Slot, string>; pity: number; dropMisses: number; firstDropWeeks: string[];
  region: number; explored: number; exploreNeed: number; guardianReady: boolean; guardian: Boss | null;
  siege: Boss | null; held: Held; siegeClock: number; raiderEvery: number; tutorialDone: boolean; forceRaider: boolean;
  bossesBeaten: { boss: Boss; at: number; rounds: number }[];
  days: Record<string, DayRec>;
  planDays: Record<string, { blocks: PlanDayBlock[]; at: number; kept: boolean }>;
  subjects: Record<string, number>; lastStudied: Record<string, number>; lastDay: string | null;
  cleanRounds: number; goodRounds: number; longRounds: number; lastStoneDay: string | null;
  ascensions: number; legacy: Partial<Record<LegacyKey, number>>; actAtAscend: number;
  exams: Record<string, { progress: number; beatenAt: number | null; nectar: number }>;
  recent: RoundOutcome[]; // the latest rounds in full, for moments still to be shown
}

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
  /** For the planner: how much is on it, how hard it is for you, and the topics (optional). */
  size?: "small" | "medium" | "large" | "huge";
  hard?: "easy" | "okay" | "hard";
  topics?: { name: string; conf: 0 | 1 | 2 | 3 }[];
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
  region: number; // the region it dropped in (sets its power)
  traits: string[];
  from: string; // "Your starter tool", "Dropped by the garden slug"
  got: number; // ms
}

/** A round as a plant remembers it: its best round. */
export interface BestRound { score: number; minutes: number; at: number; subject: string }

/** The plant you are growing now. */
export interface Growing {
  id: string; // the garden id it gets when it finishes
  species: string;
  started: number; // ms, when you picked it
  grown: number; // growth minutes so far
  need: number; // growth minutes to finish
  rounds: number; // rounds that grew it
  focusMin: number; // focused minutes in those rounds
  cleanMin: number; // ...of which in Clean rounds
  subjects: Record<string, number>; // focused minutes by subject
  best: BestRound | null;
  seedGolden?: boolean; // a golden seed from the shop
  seedTrait?: string; // a rare seed from the shop
}

/** A finished plant, in the garden for good. */
export interface GardenPlant {
  id: string;
  species: string;
  region: number;
  started: number;
  finished: number;
  rounds: number;
  focusMin: number;
  subjects: Record<string, number>;
  best: BestRound | null;
  golden: boolean;
  trait: string | null; // a rare look
  nickname: string;
  spot: number; // its place in the garden (lower first)
  legacy?: boolean; // moved over from the old plots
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
  heroic?: boolean; // after Ascending: one extra rule
  eased?: boolean; // made smaller to fit your usual study days
}

export interface Held {
  nectar: number;
  growth: number; // growth minutes missed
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
  row: number | null; // the ability row this level opens (0-based), if any
  gift: string | null; // a shop key (extras.ts GIFTS) or "nectar"
}

/** What a round did for your plant. */
export interface GrowthReport {
  species: string | null; // the plant growing when the round ended (null: none picked)
  added: number; // growth minutes from this round
  held: boolean; // a siege held them back
  before: number;
  after: number;
  need: number;
  finished: GardenPlant | null;
  banked: number; // minutes saved for the next plant
  more: number; // extra plants this round finished after the first (a long round on a quick plant)
  replanted: string | null; // the species Shrubert planted again when it finished
}

export interface ExamHit {
  exam: Exam;
  minutes: number;
  before: number;
  after: number;
  beaten: boolean;
  nectar: number;
  grew: number; // growth minutes the storm's rainbow gave your plant (or saved)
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
  growth: GrowthReport | null;
  held: boolean; // a siege held this round's Nectar and growth
  arrived: Boss | null; // a raider arrived at the start of this round
  damage: DamageReport | null;
  win: { boss: Boss; nectar: number; growth: number; finished: GardenPlant | null } | null;
  drop: Item | null;
  drop2: Item | null; // Magpie: a guardian's second item
  regionOpened: number | null;
  wandered: Boss | null; // a raider that left while you were away a week or more
  equippedDrop: boolean; // the dropped tool was stronger, so it went straight into your hands
  exams: ExamHit[];
  todayMin: number;
  perks: string[]; // short lines: "River stone: +1 Nectar"
  planKept?: number; // this round finished today's exam plan: the Nectar it gave
}

export interface StreakInfo {
  current: number;
  best: number;
  freezes: number;
  restUsedThisWeek: boolean;
  todayCounts: boolean;
  milestones: number[];
  fullWeeks: number;
  weeks: number; // weekly streak: weeks in a row with 2+ streak days
  bestWeeks: number;
  weekDays: number; // streak days so far this week
  weekMilestones: number[];
}

export interface ExamState {
  exam: Exam;
  progress: number;
  beaten: boolean;
  beatenAt: number | null;
  nectar: number; // what beating it gave
  passed: boolean; // the date has gone
  daysLeft: number;
  size: "shower" | "storm" | "big";
  visible: boolean; // within 3 weeks
}
