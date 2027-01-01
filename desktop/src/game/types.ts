// The saved data and the state worked out from it.

import type { Grade, Rarity } from "./tuning";
import type { Family, Mechanic, Side, Slot } from "./content";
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
  guarded?: boolean; // sites were blocked for most of the round (tuning: guardedShare)
  onTime?: boolean; // started on time after a break
  goal?: number; // the daily goal that day, in minutes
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
  held?: boolean; // a pest slowed it (before 0.6.0: a siege held its Nectar and growth)
  drop?: string; // the id of the gear it won
  exams?: Record<string, number>; // minutes that counted towards each exam
}

export type Choice =
  | { id: string; at: number; kind: "grow"; species: string } // pick (or change) the plant you grow
  | { id: string; at: number; kind: "rename"; plant: string; name: string } // nickname a finished plant ("" clears it)
  | { id: string; at: number; kind: "move"; plant: string; spot: number } // move a finished plant in the garden
  | { id: string; at: number; kind: "equip"; item: string }
  | { id: string; at: number; kind: "pick"; pair: number; side: Side } // choose an ability, or swap to the other side
  | { id: string; at: number; kind: "buy"; item: string; trait?: string } // the Nectar shop
  | { id: string; at: number; kind: "ascend"; pair: number } // start again at level 1 with both sides of a pair
  | { id: string; at: number; kind: "devExplore"; minutes: number } // Dev: walk further along the path
  | { id: string; at: number; kind: "devRaider" } // Dev: a pest arrives next round
  // today's exam plan, fixed when the day's first plan is shown: what keeping it means
  | { id: string; at: number; kind: "planDay"; day: string; blocks: PlanDayBlock[] }
  | { id: string; at: number; kind: "holiday"; from: string; to: string } // days away, marked ahead of time
  | { id: string; at: number; kind: "holidayEnd"; from: string }; // back early, or not going after all

export interface PlanDayBlock { examId: string; subject: string; min: number; rounds: number; kind: "learn" | "review" | "mixed" | "eve" | "fresh" | "work"; topics: string[] }

export interface DayRec {
  min: number;
  rounds: number;
  subjects: Record<string, number>;
  counts?: boolean; // enough study for the streak
  goalMet?: boolean; // the daily goal was met (Double Swing)
  mixed?: boolean; // Mixed Border has been used
}

/** What every saved game has held since the ledger began. */
interface LedgerCore {
  rules: number; // engine RULES when it was last settled
  totalMin: number;
  level: number; xp: number; xpCost: number; maxLevel: number; peakLevel: number;
  nectar: number; nectarCarry: number; nectarSpent: number; nectarShop: number;
  owned: string[]; gifts: string[];
  growing: Growing | null; garden: GardenPlant[]; bank: number; kindsFinished: string[]; firstStarted: boolean;
  items: Item[]; equipped: Record<Slot, string>; pity: number;
  region: number; explored: number; tutorialDone: boolean;
  bossesBeaten: { boss: Boss; at: number; rounds: number }[];
  days: Record<string, DayRec>;
  planDays: Record<string, { blocks: PlanDayBlock[]; at: number; kept: boolean }>;
  subjects: Record<string, number>; lastStudied: Record<string, number>; lastDay: string | null;
  cleanRounds: number; goodRounds: number; longRounds: number; lastStoneDay: string | null;
  ascensions: number; legacy: Partial<Record<LegacyKey, number>>;
  exams: Record<string, { progress: number; beatenAt: number | null; nectar: number }>;
  recent: RoundOutcome[]; // the latest rounds in full, for moments still to be shown
}

/** A saved game by the rules before 0.6.0 (rules 1). Only read, to be moved over (upgradeLedger). */
export interface OldLedger extends LedgerCore {
  learned: string[]; dropMisses: number; firstDropWeeks: string[];
  exploreNeed: number; guardianReady: boolean; guardian: Boss | null;
  siege: Boss | null; held: { nectar: number; growth: number }; siegeClock: number; raiderEvery: number; forceRaider: boolean;
  actAtAscend: number;
}

/** The parts of the game that came with rules 2. */
export interface NewParts {
  stop: number; // stops passed on this region's path
  pest: Boss | null;
  held: number; // growth minutes the pest is holding back
  force: boolean; // Dev: a pest arrives next round
  picks: (Chosen | null)[]; // the ability chosen in each pair
  kept: number[]; // pairs owned on both sides for good (Ascending)
  offered: number; // choices that have had their moment
  seeds: string[]; // the seeds the last bloom offered
  packets: number; // seed packets: the next plants with a rare look
  bed2: Growing | null; // the Second Bed's plant
  rain: { week: string; used: number }; // Rain Barrel
  goldenUntil: string | null; // the last study day of a rainbow week that began before 0.8.0
  golden: { min: number; owed: number; first: boolean }; // the way to the next golden plant (rules 3)
  opened: Tab[]; // tabs that have opened
  dayCrown: boolean; // was partway to the 30 day flower crown before 0.6.0
  moved: { nectar: number; abilities: number } | null; // what 0.6.0 gave back, to tell them once
  away?: { from: string; to: string }[]; // holidays (since 0.11.0; none in older saves)
}

/** The saved game: everything you have earned and chosen so far, as plain data. The engine's Game
 *  says what each part means. */
export type GameLedger = LedgerCore & NewParts;
/** A saved game by the rules of 0.6.0 and 0.7.0 (rules 2). Only read, to be moved over. */
export type Ledger2 = Omit<GameLedger, "golden">;
/** A ledger as it may be on disk. */
export type Ledger = OldLedger | Ledger2 | GameLedger;

/** The side of a pair you chose. After a swap, `was` still counts until the study day `from`. */
export interface Chosen { side: Side; was?: Side; from?: string }
/** The tabs that aren't there from the start. */
export type Tab = "stats" | "shop" | "hero" | "map";

export interface Exam {
  id: string;
  subject: string;
  kind: "test" | "exam" | "project"; // a project is an essay or assignment with a due date
  title: string; // "Maths paper 1"
  date: number; // ms, the exam day (local midnight)
  goalMin: number;
  created: number;
  test?: boolean;
  how?: "Rough" | "Okay" | "Went well"; // asked after the exam
  mark?: number; // 0 to 100, optional
  /** For the planner: how much is on it, how hard it is for you, and the topics (optional). */
  size?: "quiz" | "small" | "medium" | "large" | "huge";
  hard?: "easy" | "okay" | "hard";
  topics?: { name: string; conf: 0 | 1 | 2 | 3 }[];
  /** The full amount for its size, when the goal was set lower to fit your time. */
  fullMin?: number;
  /** Shared by the copies of a test that repeats every week. */
  series?: string;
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
  traits: string[]; // before 0.6.0; they do nothing now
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
  onCourse?: boolean; // was on its way to golden when 0.8.0 changed the rule, so it keeps the old one
  seedTrait?: string; // a rare look it will bloom with (a rare seed or a seed packet)
  cw?: string; // its colour, when Cuttings chose it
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
  cw?: string; // its colour, when Cuttings chose it
  nickname: string;
  spot: number; // its place in the garden (lower first)
  legacy?: boolean; // moved over from the old plots
}

/** A pest in the garden. The first is "tutorial", then "raider" for the small ones along the path
 *  and "guardian" for the big one at its end. */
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
  goods?: number; // Good rounds that have hit its shield
  startDay: string;
  started: number;
  rounds: number;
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
  gift: string | null; // a shop key (extras.ts ALL_GIFTS) or "nectar"
}

/** What a round did for the plant that was growing when it began. */
export interface GrowthReport {
  species: string | null; // null: none picked
  added: number; // growth minutes from this round
  waiting?: number; // ...of which a pest is holding back
  before: number;
  after: number;
  need: number;
  banked: number; // minutes saved for the next plant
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
  held: boolean; // a pest was here (before 0.6.0: it held the round's Nectar and growth)
  arrived: Boss | null; // a pest arrived at the start of this round
  damage: DamageReport | null;
  win: { boss: Boss; nectar: number; growth: number } | null; // growth: the held minutes it gave back
  drop: Item | null;
  loot?: "gear" | "packet" | "nectar"; // what the pest dropped
  blooms?: GardenPlant[]; // every plant that finished in this round
  regionOpened: number | null;
  wandered: Boss | null; // a pest that left while you were away a week or more
  equippedDrop: boolean; // the drop was stronger, so you're already using it
  choice?: number; // an ability choice you can make now, for the first time
  opened?: Tab[]; // tabs this round opened
  rain?: number; // growth minutes the Rain Barrel gave
  exams: ExamHit[];
  todayMin: number;
  perks: string[]; // short lines: "River stone: +1 Nectar"
  planKept?: number; // this round finished today's exam plan: the Nectar it gave
}

export interface StreakInfo {
  weeks: number; // weeks in a row with 2+ study days
  bestWeeks: number;
  weekDays: number; // study days so far this week
  weekMilestones: number[];
  todayCounts: boolean;
  asleep?: boolean; // a holiday week: it neither grows nor ends
  days: number; // the old daily run, forgiving rest days (only the day crown still uses it)
  bestDays: number; // the most study days in a row, none missed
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
