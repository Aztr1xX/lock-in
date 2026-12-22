// The game engine. Each round and each choice is settled once, with the rules of the day it
// happened: it changes the ledger (the saved game), and the round keeps a receipt of what it paid.
// Nothing already earned is ever worked out again, so changing a number in tuning.ts only changes
// what new rounds earn. Pure TypeScript, no UI, no storage.
//
//   settle(ledger, events, exams)  the ledger after some rounds or choices
//   view(ledger, exams, now)       the game as the screens show it right now
//   replay(input, now)             both, from an empty ledger (tests and tools/sim)

import { T, RARITIES, type Grade, type Rarity } from "./tuning";
import { REGIONS, BASES, BRANCHES, MECHANICS, RAIDERS, RARE_TRAITS, SLOT_BASES, TRAITS, region as regionAt, nodeId, kindOf, type Family, type Mechanic, type Slot } from "./content";
import { hash, pick, rng } from "./rng";
import { SHOP, GIFTS, LEGACY_KEYS, LEGACY_MAX, ACT_REGIONS, RARE_TRAIT_KEYS, type LegacyKey } from "./extras";
import type { Boss, Choice, DamageReport, DayRec, Exam, ExamHit, ExamState, GardenPlant, Growing, GrowthReport, Held, Item, Ledger, LevelGain, Paid, PlanDayBlock, RoundOutcome, RoundRecord, StreakInfo } from "./types";

export const MIN = 60_000;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;
const FIRST_MIN = 25; // first-round-of-the-day bonuses cover this many focused minutes

// ---------- days ----------
/** The study day a moment belongs to. The day rolls over at 4 AM local time. */
export function dayKey(ts: number): string {
  const d = new Date(ts - T.dayStartsHour * HOUR);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function dayStart(key: string): number {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d, T.dayStartsHour).getTime();
}
export function addDays(key: string, n: number): string {
  const [y, m, d] = key.split("-").map(Number);
  const t = new Date(y, m - 1, d + n, 12);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
}
/** Monday of the week a study day is in. */
export function weekKey(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  const dow = (new Date(y, m - 1, d, 12).getDay() + 6) % 7; // Monday = 0
  return addDays(key, -dow);
}
export function daysBetween(a: string, b: string): number {
  const [y1, m1, d1] = a.split("-").map(Number);
  const [y2, m2, d2] = b.split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / DAY);
}

/** How many days before an exam its storm shows and counts rounds (and the plan starts): three
 *  weeks, or up to four for a goal that would need more than an hour a day in three. Worked out
 *  from the goal alone, so changing your settings never changes what past rounds counted for. */
export function examWindowDays(goalMin: number): number {
  return Math.min(T.examMaxDays, Math.max(T.examShowDays, Math.ceil(goalMin / 60) + 2));
}

// ---------- scoring ----------
export function focusScore(r: RoundRecord): number {
  let s = T.score.start;
  for (const d of r.deductions) if (!d.undone) s -= T.score[d.kind];
  return Math.max(0, s);
}
export function gradeOf(score: number): Grade {
  return score >= T.grades.clean.min ? "clean" : score >= T.grades.good.min ? "good" : "rough";
}
export const wholeMin = (focused: number) => Math.floor(focused + 1e-6);

// ---------- abilities ----------
export const N = {
  greenThumb: "grower-1", softSoil: "grower-2", morningDew: "grower-3", deepRoots: "grower-4", sunLover: "grower-5",
  sharpEyes: "grower-6", goldenHour: "grower-7", patient: "grower-8", steadyGrowth: "grower-9", rainBarrel: "grower-10",
  keenEye: "grower-11", stormRain: "grower-12", bumperCrop: "grower-13", heirloomSeeds: "grower-14", secondSpring: "grower-15",
  firmGrip: "warden-1", firstStrike: "warden-2", weakSpot: "warden-3", steadyHands: "warden-4", sharpEdges: "warden-5",
  longSwing: "warden-6", knowFoe: "warden-7", cleanCut: "warden-8", secondWind: "warden-9", guardiansBane: "warden-10",
  quickStudy: "warden-11", steadyPace: "warden-12", pestWard: "warden-13", rally: "warden-14", lastStand: "warden-15",
  sharpNose: "seeker-1", bounty: "seeker-2", goodOdds: "seeker-3", treasureNose: "seeker-4", luckyClover: "seeker-5",
  packRat: "seeker-6", fieldNotes: "seeker-7", trailMaps: "seeker-8", noEmptyHands: "seeker-9", honeyPot: "seeker-10",
  magpie: "seeker-11", gemCutter: "seeker-12", fortune: "seeker-13", wayfinder: "seeker-14", heirloomEye: "seeker-15",
} as const;

/** An ability: its branch, place, row, the Nectar it costs and the level its row opens at. */
export function nodeInfo(id: string) {
  const [b, n] = id.split("-");
  const branch = BRANCHES.find((x) => x.key === b);
  const i = Number(n) - 1;
  const row = Math.floor(i / 3);
  return { branch: branch!, index: i, node: branch?.nodes[i], row, nectar: T.abilityNectar[row] ?? 0, level: T.rowLevel[row] ?? 1 };
}

// ---------- items ----------
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const RARITY_NAMES: Record<Rarity, string> = { common: "Common", uncommon: "Uncommon", rare: "Rare", heirloom: "Heirloom" };
export const RARITY_COLORS: Record<Rarity, string> = { common: "#CFC6B0", uncommon: "#8DB86A", rare: "#7FB0D9", heirloom: "#E9C25A" };

export function itemName(it: Item): string {
  const b = BASES[it.base];
  const core = b.slot === "tool" ? `${regionAt(it.region).material} ${b.name}` : b.name;
  return it.rarity === "common" ? cap(core) : `${RARITY_NAMES[it.rarity]} ${core}`;
}
export function itemPower(it: Item): number {
  if (BASES[it.base].slot !== "tool") return 0;
  return T.basePower * Math.pow(T.regionPowerStep, it.region) * T.rarityPower[it.rarity];
}
/** Power as people read it: one decimal, no trailing .0 */
export const fmtPower = (p: number) => String(Math.round(p * 10) / 10);
export function itemPerk(it: Item): string {
  const b = BASES[it.base];
  const pct = (x: number) => `+${Math.round(x * 100)}%`;
  if (b.slot === "tool") {
    if (b.allRounder) return `${pct(T.allRounderBonus[it.rarity])} vs everything`;
    return `${pct(T.specialistBonus[it.rarity])} vs ${b.family}`;
  }
  if (b.slot === "outfit") {
    if (b.key === "apron") return `Plants grow ${Math.round(T.apronGrowth[it.rarity] * 100)}% faster`;
    return `${pct(T.outfitBonus[it.rarity])} damage to ${b.family}`;
  }
  if (b.slot === "charm") {
    if (b.key === "acorn") return `${pct(T.acornDrop[it.rarity])} chance a raider drops gear`;
    if (b.key === "stone") {
      const d = T.stoneEveryDays[it.rarity], k = T.stoneNectar[it.rarity];
      return d === 7 ? "+1 Nectar on the first Clean round each week" : d === 1 ? `+${k} Nectar on the first Clean round each day` : `+1 Nectar on a Clean round every ${d} days`;
    }
    const n = T.sundialEvery[it.rarity], k = T.sundialNectar[it.rarity];
    return n === 1 ? `+${k} Nectar every round of 50+ minutes` : `+1 Nectar every ${n} rounds of 50+ minutes`;
  }
  return "Looks only";
}
// ---------- plants ----------
export const ALL_SPECIES = REGIONS.flatMap((r, i) => r.species.map((sp) => ({ ...sp, region: i, kind: kindOf(sp.shape) })));
export const speciesOf = (key: string) => ALL_SPECIES.find((sp) => sp.key === key)!;
/** Plants you can pick: everything from the regions you have opened. */
export const unlockedSpecies = (g: Game) => ALL_SPECIES.filter((sp) => sp.region <= Math.min(g.region, REGIONS.length - 1));
/** 0 seed, 1 sprout, 2 leafy, 3 bud, 4 grown */
export function growStage(grown: number, need: number): number {
  const f = need > 0 ? grown / need : 0;
  return f >= 1 ? 4 : f < 0.05 ? 0 : f < 0.35 ? 1 : f < 0.7 ? 2 : 3;
}

// ---------- game ----------
export interface Game {
  now: number;
  today: string;
  totalMin: number;
  todayMin: number;
  level: number;
  xp: number; // into the current level
  xpCost: number;
  learned: Set<string>;
  nectar: number;
  nectarSpent: number; // on abilities (a reset gives it back)
  growing: Growing | null;
  garden: GardenPlant[]; // finished plants, by spot
  bank: number; // growth minutes saved while no plant is picked
  items: Item[];
  equipped: Record<Slot, string>;
  region: number; // index of the newest opened region
  explored: number; // focused minutes explored in the current region
  exploreNeed: number;
  guardianReady: boolean;
  guardian: Boss | null; // a guardian fight in progress (paused during a siege)
  siege: Boss | null;
  held: Held;
  siegeClock: number; // focused minutes outside sieges since the last one ended
  raiderEvery: number;
  tutorialDone: boolean;
  raiderDue: boolean; // a raider arrives at the start of the next round
  raiderBlockedByExam: Exam | null;
  nextRaiderIn: number; // focused minutes until one is due (0 when due)
  forceRaider: boolean;
  pity: number; // drops in a row below Rare
  dropMisses: number; // raiders in a row that dropped nothing
  exams: ExamState[];
  jars: ExamState[];
  streak: StreakInfo;
  days: Map<string, DayRec>;
  /** Each day's exam plan as it was fixed that morning, and whether you kept it. */
  planDays: Map<string, { blocks: PlanDayBlock[]; at: number; kept: boolean }>;
  subjects: Record<string, number>;
  lastStudied: Record<string, number>;
  outcomes: Map<string, RoundOutcome>;
  bossesBeaten: { boss: Boss; at: number; rounds: number }[];
  rejected: { choice: Choice; why: string }[];
  kindsFinished: Set<string>; // species you have finished at least once
  // counters
  cleanRounds: number;
  /** A raider that left while you were away, shown when you open the app (not saved). */
  wanderedOff: Boss | null;
  /** Part of a Nectar drop earned but not yet paid (carried to the next round). */
  nectarCarry: number;
  goodRounds: number;
  longRounds: number;
  lastStoneDay: string | null;
  firstDropWeeks: Set<string>;
  // the late game
  owned: Set<string>; // shop looks and level gifts you own
  nectarShop: number; // Nectar spent in the shop
  gifts: string[]; // level gifts received, in order ("nectar" after the last look)
  maxLevel: number; // the highest level you have ever reached
  ascensions: number;
  legacy: Partial<Record<LegacyKey, number>>; // Legacy perks and their ranks
  peakLevel: number; // XP is tripled while you are below this (the level you last Ascended from)
  actAtAscend: number; // acts finished when you last Ascended
  ascendReady: boolean; // an act is finished since then
}

export interface ReplayInput {
  rounds: RoundRecord[];
  choices: Choice[];
  exams: Exam[];
  created?: number; // when the profile was made
}

const STARTERS: Item[] = [
  { id: "s-trowel", base: "trowel", slot: "tool", rarity: "common", region: 0, traits: [], from: "Your starter tool", got: 0 },
  { id: "s-apron", base: "apron", slot: "outfit", rarity: "common", region: 0, traits: [], from: "Your starter outfit", got: 0 },
  { id: "s-acorn", base: "acorn", slot: "charm", rarity: "common", region: 0, traits: [], from: "Your starter charm", got: 0 },
  { id: "s-straw", base: "straw", slot: "hat", rarity: "common", region: 0, traits: [], from: "Your starter hat", got: 0 },
];

/** Bumped when a release changes what a saved ledger means, so it can be moved over (see upgradeLedger). */
export const RULES = 1;

function newGame(created: number): Game {
  const g: Game = {
    now: 0, today: "", totalMin: 0, todayMin: 0,
    level: 1, xp: 0, xpCost: T.levelCost(1), learned: new Set(), nectar: 0, nectarSpent: 0,
    growing: null, garden: [], bank: 0,
    items: STARTERS.map((x) => ({ ...x, traits: [...x.traits], got: created })),
    equipped: { tool: "s-trowel", outfit: "s-apron", charm: "s-acorn", hat: "s-straw" },
    region: 0, explored: 0, exploreNeed: T.regionHours(0) * 60, guardianReady: false, guardian: null,
    siege: null, held: { nectar: 0, growth: 0 }, siegeClock: 0, raiderEvery: T.raiderEveryMin,
    tutorialDone: false, raiderDue: false, raiderBlockedByExam: null, nextRaiderIn: T.tutorialAtMin, forceRaider: false,
    pity: 0, dropMisses: 0,
    exams: [], jars: [], streak: { current: 0, best: 0, freezes: 0, restUsedThisWeek: false, todayCounts: false, milestones: [], fullWeeks: 0, weeks: 0, bestWeeks: 0, weekDays: 0, weekMilestones: [] },
    days: new Map(), planDays: new Map(), subjects: {}, lastStudied: {}, outcomes: new Map(), bossesBeaten: [], rejected: [], kindsFinished: new Set(),
    cleanRounds: 0, goodRounds: 0, nectarCarry: 0, wanderedOff: null, longRounds: 0, lastStoneDay: null, firstDropWeeks: new Set(),
    owned: new Set(), nectarShop: 0, gifts: [], maxLevel: 1, ascensions: 0, legacy: {}, peakLevel: 0, actAtAscend: 0, ascendReady: false,
  };
  return g;
}

/** A game nobody has played yet. */
export const freshLedger = (created = 0): Ledger => freeze(new Sim(newGame(created), []));

/** Something to settle: a finished round, or a choice. */
export type Move = { round: RoundRecord } | { choice: Choice };

export interface Settled {
  ledger: Ledger;
  paid: Map<string, Paid>; // by round id
  rejected: { choice: Choice; why: string }[];
}

/** The ledger after these rounds and choices, in the order given. The ledger passed in isn't changed.
 *  They don't have to be in time order: a round dated by a wrong clock is paid like any other. */
export function settle(ledger: Ledger, moves: Move[], exams: Exam[]): Settled {
  const sim = thaw(ledger, exams);
  const paid = new Map<string, Paid>();
  for (const m of moves) {
    if ("round" in m) { sim.round(m.round); paid.set(m.round.id, receipt(sim.g.outcomes.get(m.round.id)!)); }
    else sim.choice(m.choice);
  }
  return { ledger: freeze(sim), paid, rejected: sim.g.rejected };
}

/** The game right now: the ledger, plus everything that depends on the date and the exam list. */
export function view(ledger: Ledger, exams: Exam[], now: number): Game {
  const sim = thaw(ledger, exams);
  sim.finish(now);
  return sim.g;
}

/** Settles a whole history in time order from nothing, and shows it at `now`. */
export function replay(input: ReplayInput, now: number): Game {
  const sim = new Sim(newGame(input.created ?? 0), input.exams);
  const evs = [
    ...input.rounds.map((r) => ({ t: r.end, o: 0, r, c: null })),
    ...input.choices.map((c) => ({ t: c.at, o: 1, r: null, c })),
  ].sort((a, b) => a.t - b.t || a.o - b.o);
  for (const e of evs) {
    if (e.t > now) break;
    if (e.r) sim.round(e.r); else sim.choice(e.c!);
  }
  sim.finish(now);
  return sim.g;
}

/** What a round paid, kept on the round for good. */
export function receipt(o: Omit<RoundOutcome, "round">): Paid {
  const exams: Record<string, number> = {};
  for (const h of o.exams) exams[h.exam.id] = h.minutes;
  return {
    score: o.score, grade: o.grade, xp: o.xp, nectar: o.nectar, growth: o.growth?.added ?? 0,
    ...(o.held ? { held: true } : {}), ...(o.drop ? { drop: o.drop.id } : {}), ...(o.exams.length ? { exams } : {}),
  };
}

/** After an exam's subject or date changed: which rounds count for it now. Minutes another exam
 *  already had stay there, and a goal is only ever reached by a new round. */
export function recountExam(ledger: Ledger, exam: Exam, rounds: RoundRecord[]): Ledger {
  const was = ledger.exams[exam.id];
  if (was?.beatenAt) return ledger;
  let min = 0;
  for (const r of rounds) {
    const fm = wholeMin(r.focused);
    if (fm < T.minRoundMin || !countsFor(exam, r)) continue;
    min += Math.max(0, fm - Object.entries(r.paid?.exams ?? {}).reduce((a, [id, m]) => a + (id === exam.id ? 0 : m), 0));
  }
  return { ...ledger, exams: { ...ledger.exams, [exam.id]: { progress: Math.min(min, exam.goalMin - 1), beatenAt: null, nectar: 0 } } };
}

/** Does a round count towards this exam: its subject, after it was added, and inside its weeks. */
function countsFor(e: Exam, r: RoundRecord): boolean {
  const subj = (r.subject || "").toLowerCase();
  return !!subj && subj !== "general" && e.subject.toLowerCase() === subj && e.created <= r.end && r.start < e.date + DAY && r.start >= e.date - examWindowDays(e.goalMin) * DAY;
}

// ---------- the ledger: a game as plain data ----------
const RECENT = 12; // outcomes kept for the screens (a raider's arrival still to be shown, today's plan)
const RECENT_MAX = 40;

function freeze(sim: Sim): Ledger {
  const g = sim.g;
  const all = [...g.outcomes.values()];
  const lastStart = all.length ? dayKey(all[all.length - 1].round.start) : "";
  const recent = all.slice(-RECENT_MAX).filter((o, i, a) => i >= a.length - RECENT || dayKey(o.round.start) === lastStart);
  return structuredClone({
    rules: RULES,
    totalMin: g.totalMin, level: g.level, xp: g.xp, xpCost: g.xpCost, maxLevel: g.maxLevel, peakLevel: g.peakLevel,
    nectar: g.nectar, nectarCarry: g.nectarCarry, nectarSpent: g.nectarSpent, nectarShop: g.nectarShop,
    learned: [...g.learned], owned: [...g.owned], gifts: g.gifts,
    growing: g.growing, garden: g.garden, bank: g.bank, kindsFinished: [...g.kindsFinished], firstStarted: sim.firstStarted,
    items: g.items, equipped: g.equipped, pity: g.pity, dropMisses: g.dropMisses, firstDropWeeks: [...g.firstDropWeeks],
    region: g.region, explored: g.explored, exploreNeed: g.exploreNeed, guardianReady: g.guardianReady, guardian: g.guardian,
    siege: g.siege, held: g.held, siegeClock: g.siegeClock, raiderEvery: g.raiderEvery, tutorialDone: g.tutorialDone, forceRaider: g.forceRaider,
    bossesBeaten: g.bossesBeaten,
    days: Object.fromEntries(g.days), planDays: Object.fromEntries(g.planDays), subjects: g.subjects, lastStudied: g.lastStudied, lastDay: sim.lastDay,
    cleanRounds: g.cleanRounds, goodRounds: g.goodRounds, longRounds: g.longRounds, lastStoneDay: g.lastStoneDay,
    ascensions: g.ascensions, legacy: g.legacy, actAtAscend: g.actAtAscend,
    exams: Object.fromEntries(sim.examProg), recent,
  } satisfies Ledger);
}

function thaw(ledger: Ledger, exams: Exam[]): Sim {
  const { rules: _, learned, owned, kindsFinished, firstStarted, firstDropWeeks, days, planDays, lastDay, exams: progress, recent, ...rest } = structuredClone(ledger);
  const g: Game = {
    ...newGame(0), ...rest,
    learned: new Set(learned), owned: new Set(owned), kindsFinished: new Set(kindsFinished), firstDropWeeks: new Set(firstDropWeeks),
    days: new Map(Object.entries(days)), planDays: new Map(Object.entries(planDays)),
    outcomes: new Map(recent.map((o) => [o.round.id, o])),
  };
  const sim = new Sim(g, exams);
  sim.firstStarted = firstStarted;
  sim.lastDay = lastDay;
  sim.examProg = new Map(Object.entries(progress));
  return sim;
}

/** Moves a ledger from an older release on to today's rules. Nothing to do yet: when a release
 *  changes what the ledger holds (abilities refunded, say), raise RULES and convert it here. */
export function upgradeLedger(ledger: Ledger): Ledger {
  return ledger;
}

class Sim {
  lastDay: string | null = null; // the study day of the last round
  autoEquipped: string | null = null;
  firstStarted = false; // the first plant you ever picked has started
  examProg = new Map<string, Ledger["exams"][string]>();
  constructor(public g: Game, public exams: Exam[]) {}
  prog(id: string) {
    let p = this.examProg.get(id);
    if (!p) this.examProg.set(id, (p = { progress: 0, beatenAt: null, nectar: 0 }));
    return p;
  }

  has(n: string) { return this.g.learned.has(n); }
  /** A Legacy perk's rank (0 when you don't have it). */
  lg(k: LegacyKey) { return this.g.legacy[k] ?? 0; }
  raiderEveryNow() { return (this.has(N.pestWard) ? 540 : T.raiderEveryMin) + 30 * this.lg("calm"); }
  item(id: string) { return this.g.items.find((i) => i.id === id); }
  eq(slot: Slot) { return this.item(this.g.equipped[slot])!; }
  equippedItems() { return (["tool", "outfit", "charm", "hat"] as Slot[]).map((s) => this.eq(s)); }
  hasTrait(t: string) { return this.equippedItems().some((i) => i.traits.includes(t)); }

  // ---------- rounds ----------
  examNear(at: number): Exam | null {
    const today = dayKey(at);
    for (const e of this.exams) {
      const d = daysBetween(today, dayKey(e.date + T.dayStartsHour * HOUR));
      if (d >= 0 && d <= T.noRaidersBeforeExamDays) return e;
    }
    return null;
  }
  due(): boolean {
    const g = this.g;
    if (g.siege) return false;
    if (g.forceRaider) return true;
    return g.tutorialDone ? g.siegeClock >= g.raiderEvery : g.siegeClock >= T.tutorialAtMin;
  }

  newBoss(kind: Boss["kind"], at: number): Boss {
    const g = this.g;
    const R = regionAt(g.region);
    const r = rng(`boss:${kind}:${g.bossesBeaten.length}:${g.region}`);
    let family: Family, key: string, name: string, the: string, mechanics: Mechanic[] = [], max: number;
    if (kind === "tutorial") {
      family = "rot"; key = "slug"; name = "Garden slug"; the = "the garden slug"; max = T.tutorialHp;
    } else if (kind === "guardian") {
      family = R.guardian.family; key = R.guardian.key; name = R.guardian.name; the = /^the /i.test(R.guardian.name) ? R.guardian.name : `the ${R.guardian.name}`; mechanics = [...R.guardian.mechanics];
      max = T.guardianHp(g.region) * (mechanics.length ? T.mechanicHpShare : 1);
    } else {
      family = pick(r, R.raiders);
      const d = RAIDERS[family];
      key = d.key; name = d.name; the = d.the;
      if (R.mechanics.length) mechanics = [pick(r, R.mechanics)];
      max = T.raiderHp(g.region) * (mechanics.length ? T.mechanicHpShare : 1);
      if (this.hasTrait("Old faithful")) max *= 0.9;
    }
    // Heroic (after Ascending): one extra rule the boss doesn't already have
    const heroic = kind !== "tutorial" && g.ascensions > 0;
    if (heroic) {
      const extra = (["shielded", "deep", "bark", "restless", "shifting", "splitting"] as Mechanic[]).filter((m) => !mechanics.includes(m));
      if (extra.length) mechanics = [...mechanics, pick(r, extra)];
    }
    // a raider fits your usual study days, so a light week doesn't mean a week under siege
    let eased = false;
    if (kind === "raider") {
      const usual = this.usualDayMin(dayKey(at));
      if (usual > 0) {
        const cap = T.raiderUsualDays * usual * itemPower(this.eq("tool")) * T.grades.good.mult;
        const fit = Math.max(max * T.raiderMinShare, Math.min(max, cap));
        if (fit < max - 1) { max = fit; eased = true; }
      }
    }
    max = Math.round(max);
    const hp = kind === "raider" && this.lg("headstart") ? Math.round(max * (1 - 0.1 * this.lg("headstart"))) : max;
    return { kind, key, name, the, family, region: g.region, max, hp, mechanics, shieldUp: mechanics.includes("shielded"), startDay: dayKey(at), started: at, rounds: 0, secondWindUsed: false, firstRoundDone: false, heroic, eased };
  }

  /** Your usual study day: the average focused minutes on the days you studied, over the last 4 weeks. */
  usualDayMin(today: string): number {
    let sum = 0, n = 0;
    for (const [k, d] of this.g.days) {
      const ago = daysBetween(k, today);
      if (ago < 0 || ago > T.usualLookbackDays || d.min < T.minRoundMin) continue;
      sum += d.min; n++;
    }
    return n ? sum / n : 0;
  }

  round(r: RoundRecord) {
    const g = this.g;
    const fm = wholeMin(r.focused);
    const day = dayKey(r.start);
    const score = focusScore(r);
    const grade = gradeOf(score);
    const counted = fm >= T.minRoundMin;
    const dayRec: DayRec = g.days.get(day) ?? { min: 0, rounds: 0, subjects: {} };
    const todayBefore = dayRec.min;
    const out: RoundOutcome = {
      round: r, counted, score, grade, xp: 0, xpDoubled: 0, levelBefore: g.level, xpBefore: g.xp, levelAfter: g.level, xpAfter: g.xp, costAfter: g.xpCost,
      levels: [], nectar: 0, growth: null, held: false, arrived: null, damage: null, win: null, drop: null, drop2: null,
      regionOpened: null, wandered: null, equippedDrop: false, exams: [], todayMin: todayBefore, perks: [],
    };
    g.outcomes.set(r.id, out);
    // a short round earns nothing, but it is still time studied today
    if (!counted) return this.book(r, out, day, dayRec, fm);

    // back after a week or more away: a camped raider got bored and wandered off. Nothing is lost:
    // what it held comes back (without the win bonus), so coming back never starts with a fight
    if (g.siege && this.lastDay && daysBetween(this.lastDay, day) > T.siegeLeavesAfterDays) {
      const boss = g.siege, h = g.held;
      g.siege = null;
      g.held = { nectar: 0, growth: 0 };
      g.nectar += h.nectar;
      if (h.growth > 0) this.grow(h.growth, r.start);
      g.siegeClock = 0;
      g.tutorialDone = true;
      out.wandered = { ...boss };
      out.perks.push(`${cap(boss.the)} wandered off while you were away. You got back what it held.`);
    }
    // a raider arrives at the start of the round, never in the middle
    if (this.due() && !this.examNear(r.start)) {
      g.siege = this.newBoss(g.tutorialDone ? "raider" : "tutorial", r.start);
      g.forceRaider = false;
      out.arrived = { ...g.siege };
    }
    const sieged = !!g.siege;
    out.held = sieged;
    const firstToday = dayRec.rounds === 0;

    // XP, doubled for the first 120 focused minutes of the day
    const doubled = Math.max(0, Math.min(fm, T.xpDoubleUntilMin - todayBefore));
    // Scholar adds 10% a rank; after Ascending, XP is tripled until you pass your old level
    const xpMult = (1 + 0.1 * this.lg("scholar")) * (g.level < g.peakLevel ? T.ascendXp : 1);
    out.xp = Math.round((fm + doubled) * xpMult);
    out.xpDoubled = Math.round(doubled * xpMult);
    this.addXp(out.xp, out.levels);
    out.levelAfter = g.level; out.xpAfter = g.xp; out.costAfter = g.xpCost;

    // Nectar
    // paid by the minute: parts of a drop carry over to the next round, so how you split your
    // study doesn't change what it earns. Whole drops only on the card, so it matches your total.
    let raw = T.grades[grade].nectarPer25 * fm / 25 + g.nectarCarry;
    if (grade === "clean" && r.camera) raw += T.cameraCleanBonusNectar * fm / 25;
    let nectar = Math.floor(raw + 1e-9);
    g.nectarCarry = Math.max(0, raw - nectar);
    const charm = this.eq("charm");
    if (grade === "clean") g.cleanRounds++;
    if (grade === "good") g.goodRounds++;
    if (charm.base === "stone" && grade === "clean") {
      const every = T.stoneEveryDays[charm.rarity];
      const ok = every === 7 ? !g.lastStoneDay || weekKey(g.lastStoneDay) !== weekKey(day) : !g.lastStoneDay || Math.abs(daysBetween(g.lastStoneDay, day)) >= every;
      if (ok) { g.lastStoneDay = day; nectar += T.stoneNectar[charm.rarity]; out.perks.push(`River stone: +${T.stoneNectar[charm.rarity]} Nectar`); }
    }
    if (fm >= T.longRoundMin) {
      g.longRounds++;
      if (charm.base === "sundial" && g.longRounds % T.sundialEvery[charm.rarity] === 0) {
        nectar += T.sundialNectar[charm.rarity]; out.perks.push(`Sundial: +${T.sundialNectar[charm.rarity]} Nectar`);
      }
    }
    if (this.lg("nectar")) nectar = Math.round(nectar * (1 + 0.1 * this.lg("nectar")));
    if (this.lg("early") && firstToday) { nectar += this.lg("early"); out.perks.push(`Early bird: +${this.lg("early")} Nectar`); }
    out.nectar = nectar;

    if (sieged) g.held.nectar += nectar;
    else g.nectar += nectar;

    // your plant: the round is part of its story, and its growth waits while a siege is on
    const grow = fm * this.growthMult(fm, grade, firstToday, day);
    this.remember(r, fm, score, grade);
    if (sieged) {
      g.held.growth += grow;
      const p = g.growing;
      out.growth = { species: p?.species ?? null, added: grow, held: true, before: p?.grown ?? 0, after: p?.grown ?? 0, need: p?.need ?? 0, finished: null, banked: 0, more: 0, replanted: null };
    } else out.growth = this.grow(grow, r.end, { r, fm, score, grade });

    // exploring and the raider clock only move outside sieges
    if (!sieged) {
      g.siegeClock += fm;
      if (!g.guardianReady) {
        g.explored = Math.min(g.exploreNeed, g.explored + fm);
        if (g.explored >= g.exploreNeed) g.guardianReady = true;
      }
    }

    // damage to the current target: the siege first, otherwise a guardian you challenged
    const target = g.siege ?? g.guardian;
    if (target) {
      out.damage = this.hit(target, r, fm, grade, firstToday);
      if (out.damage.beaten) this.beat(target, r, out);
    }

    // exam storms: 1 damage per focused minute on that subject, nearest exam first
    out.exams = this.examHits(r, fm);

    this.book(r, out, day, dayRec, fm);
    this.planCheck(day, dayRec, out, sieged);

    // the flower crown for a 30 day streak
    if (!g.items.some((i) => i.base === "crown")) {
      const s = this.streakAsOf(day);
      if (s.current >= 30) this.addItem({ base: "crown", rarity: "common", from: "A 30 day streak" }, `u-crown`, r.end);
      else if (s.weeks >= T.crownWeeks) this.addItem({ base: "crown", rarity: "common", from: `A ${T.crownWeeks} week streak` }, `u-crown`, r.end);
    }
  }

  /** Today's exam plan: once every block's subject has its minutes, the plan is kept and pays a
   *  little Nectar (held during a siege, like the rest). Once a day, and only for a real plan. */
  planCheck(day: string, dayRec: { subjects: Record<string, number> }, out: RoundOutcome, sieged: boolean) {
    const pd = this.g.planDays.get(day);
    if (!pd || pd.kept) return;
    const need: Record<string, number> = {};
    for (const b of pd.blocks) need[b.subject.toLowerCase()] = (need[b.subject.toLowerCase()] ?? 0) + b.min;
    const have: Record<string, number> = {};
    for (const [k, v] of Object.entries(dayRec.subjects)) have[k.toLowerCase()] = (have[k.toLowerCase()] ?? 0) + v;
    if (!Object.entries(need).every(([k, m]) => (have[k] ?? 0) >= m - 1)) return;
    pd.kept = true;
    const total = Object.values(need).reduce((a, b) => a + b, 0);
    if (total < T.planKeptMinMin) return;
    const nectar = T.planKeptNectar;
    if (sieged) this.g.held.nectar += nectar;
    else this.g.nectar += nectar;
    out.planKept = nectar;
    out.perks.push(`Today's plan done: +${nectar} Nectar`);
  }

  /** Time studied: the day, the subject and the total. */
  book(r: RoundRecord, out: RoundOutcome, day: string, dayRec: DayRec, fm: number) {
    const g = this.g;
    dayRec.min += fm; dayRec.rounds++;
    if (dayRec.min >= T.streakDayMin) dayRec.counts = true; // for good, whatever the number is later
    const subj = r.subject || "General";
    dayRec.subjects[subj] = (dayRec.subjects[subj] ?? 0) + fm;
    g.days.set(day, dayRec);
    g.subjects[subj] = (g.subjects[subj] ?? 0) + fm;
    g.lastStudied[subj] = r.end;
    g.totalMin += fm;
    out.todayMin = dayRec.min;
    this.lastDay = day;
  }

  addXp(xp: number, gains: LevelGain[]) {
    const g = this.g;
    g.xp += xp;
    while (g.xp >= g.xpCost) {
      g.xp -= g.xpCost;
      g.level++;
      g.xpCost = T.levelCost(g.level);
      const row = T.rowLevel.indexOf(g.level);
      // a gift every 5 levels from 35, once per level (not again after Ascending)
      let gift: string | null = null;
      if (g.level > g.maxLevel) {
        g.maxLevel = g.level;
        if (g.level >= T.giftFrom && (g.level - T.giftFrom) % T.giftEvery === 0) {
          const next = GIFTS[g.gifts.length];
          if (next) { gift = next.key; g.owned.add(next.key); } else { gift = "nectar"; g.nectar += T.giftNectar; }
          g.gifts.push(gift);
        }
      }
      gains.push({ level: g.level, row: row > 0 ? row : null, gift });
    }
  }

  growthMult(fm: number, grade: Grade, firstToday: boolean, day: string): number {
    let m = grade === "good" && this.has(N.steadyGrowth) ? T.goodGrowSteady : T.grades[grade].mult;
    if (this.has(N.greenThumb)) m *= 1.03;
    if (this.has(N.deepRoots)) m *= 1.08;
    if (this.has(N.bumperCrop)) m *= 1.12;
    if (this.has(N.sunLover) && fm >= T.longRoundMin) m *= 1.1;
    // Morning Dew: the first 25 focused minutes of the day, so one long round isn't worth more than several
    if (this.has(N.morningDew) && firstToday) m *= 1 + 0.5 * Math.min(fm, FIRST_MIN) / Math.max(fm, 1);
    if (this.has(N.patient)) m *= 1 + Math.min(0.1, 0.02 * this.streakAsOf(day).current);
    const outfit = this.eq("outfit");
    if (outfit.base === "apron") m *= 1 + T.apronGrowth[outfit.rarity];
    m *= 1 + 0.05 * this.lg("growth");
    return m;
  }

  /** Writes a round into the story of the plant you are growing. */
  remember(r: RoundRecord, fm: number, score: number, grade: Grade) {
    const p = this.g.growing;
    if (!p) return;
    const subj = r.subject || "General";
    p.rounds++;
    p.focusMin += fm;
    if (grade === "clean") p.cleanMin += fm;
    p.subjects[subj] = (p.subjects[subj] ?? 0) + fm;
    if (!p.best || score > p.best.score || (score === p.best.score && fm > p.best.minutes)) p.best = { score, minutes: fm, at: r.end, subject: subj };
  }

  /** Grows your plant. When it finishes, Shrubert plants another of the same kind with the minutes
   *  left over, so a long round never wastes growth (pick something else any time; growth carries
   *  over). Minutes with nothing picked are saved for the next plant, up to T.bankMaxMin. */
  grow(min: number, at: number, story?: { r: RoundRecord; fm: number; score: number; grade: Grade }): GrowthReport {
    const g = this.g;
    const p = g.growing;
    if (!p) {
      const before = g.bank;
      g.bank = Math.min(T.bankMaxMin, g.bank + min);
      return { species: null, added: min, held: false, before: 0, after: 0, need: 0, finished: null, banked: g.bank - before, more: 0, replanted: null };
    }
    const before = p.grown;
    p.grown += min;
    const rep: GrowthReport = { species: p.species, added: min, held: false, before, after: Math.min(p.grown, p.need), need: p.need, finished: null, banked: 0, more: 0, replanted: null };
    let cur = p;
    for (let k = 0; cur.grown >= cur.need && k < T.replantMax; k++) {
      const left = cur.grown - cur.need;
      const done = this.finishPlant(at);
      if (k === 0) rep.finished = done; else rep.more++;
      // the same kind again, from the minutes left over; this round starts its story
      this.startPlant(cur.species, `${cur.id.replace(/~\d+$/, "")}~${g.garden.length}`, at, true);
      const next = g.growing!;
      next.grown = left;
      if (story && min > 0) this.credit(next, story, Math.min(1, left / min));
      rep.replanted = cur.species;
      cur = next;
    }
    if (cur.grown >= cur.need) cur.grown = cur.need - 1; // past the cap, it finishes next round
    return rep;
  }

  /** A share of a round written into a plant's story (for a plant replanted mid-round). */
  credit(p: Growing, s: { r: RoundRecord; fm: number; score: number; grade: Grade }, share: number) {
    const m = s.fm * share, subj = s.r.subject || "General";
    p.rounds++;
    p.focusMin += m;
    if (s.grade === "clean") p.cleanMin += m;
    p.subjects[subj] = (p.subjects[subj] ?? 0) + m;
    p.best = { score: s.score, minutes: s.fm, at: s.r.end, subject: subj };
  }

  minRareLook() { return (this.has(N.keenEye) ? 1 / 10 : this.has(N.sharpEyes) ? 1 / 14 : T.rareLook) + 0.02 * this.lg("rarity"); }

  finishPlant(at: number): GardenPlant {
    const g = this.g;
    const p = g.growing!;
    const sp = speciesOf(p.species);
    const n = g.garden.length + 1;
    const share = (this.has(N.goldenHour) ? 0.65 : T.goldenShare) - 0.05 * this.lg("gilded");
    const golden = !!p.seedGolden || (p.focusMin > 0 && p.cleanMin / p.focusMin >= share - 1e-9) || (this.has(N.heirloomSeeds) && n % 8 === 0);
    const r = rng(`look:${p.id}`);
    const rolled = r() < this.minRareLook() ? pick(r, RARE_TRAITS).key : null;
    const trait = p.seedTrait ?? rolled;
    const done: GardenPlant = {
      id: p.id, species: p.species, region: sp.region, started: p.started, finished: at, rounds: p.rounds, focusMin: p.focusMin,
      subjects: { ...p.subjects }, best: p.best ? { ...p.best } : null, golden, trait, nickname: "", spot: this.nextSpot(),
    };
    g.garden.push(done);
    if (!g.kindsFinished.has(p.species)) {
      g.kindsFinished.add(p.species);
      if (this.has(N.fieldNotes)) g.nectar += 3;
    }
    g.growing = null;
    return done;
  }

  nextSpot() { return this.g.garden.reduce((m, x) => Math.max(m, x.spot + 1), 0); }

  /** Starts a plant: it takes saved minutes, up to 90% of its grow time. */
  startPlant(species: string, id: string, at: number, replant = false) {
    const g = this.g;
    const sp = speciesOf(species);
    if (replant) {
      g.growing = { id, species, started: at, grown: 0, need: sp.bloomMin, rounds: 0, focusMin: 0, cleanMin: 0, subjects: {}, best: null };
      return;
    }
    let start = 0;
    if (this.has(N.softSoil)) start += 0.05;
    if (this.has(N.secondSpring)) start += 0.1;
    start += 0.05 * this.lg("seedling");
    // your very first plant starts half grown, so the first one comes on your first day
    if (!g.garden.length && !this.firstStarted) start += T.firstPlantStart;
    this.firstStarted = true;
    const need = sp.bloomMin;
    const fromBank = Math.min(g.bank, need * T.bankStartMax - need * start);
    g.bank -= Math.max(0, fromBank);
    g.growing = { id, species, started: at, grown: need * start + Math.max(0, fromBank), need, rounds: 0, focusMin: 0, cleanMin: 0, subjects: {}, best: null };
  }

  // ---------- bosses ----------
  hit(boss: Boss, r: RoundRecord, fm: number, grade: Grade, firstToday: boolean): DamageReport {
    const tool = this.eq("tool");
    const outfit = this.eq("outfit");
    const tb = BASES[tool.base];
    const power = itemPower(tool);
    let mult = grade === "clean" ? (this.has(N.cleanCut) ? 2.2 : T.grades.clean.mult) : grade === "good" && this.has(N.steadyPace) ? 1.6 : T.grades[grade].mult;
    const bonuses: { label: string; x: number }[] = [];
    if (grade === "rough" && this.has(N.secondWind) && !boss.secondWindUsed) { boss.secondWindUsed = true; mult = T.grades.good.mult; bonuses.push({ label: "Second Wind", x: 1 }); }
    const weak = this.has(N.weakSpot) ? 1.05 : 1;
    if (tb.family === boss.family) bonuses.push({ label: `vs ${boss.family}`, x: 1 + T.specialistBonus[tool.rarity] * weak });
    if (tb.allRounder) bonuses.push({ label: "all-rounder", x: 1 + T.allRounderBonus[tool.rarity] * weak });
    const ob = BASES[outfit.base];
    if (ob.family && ob.family === boss.family) bonuses.push({ label: ob.name, x: 1 + T.outfitBonus[outfit.rarity] * weak });
    if (grade === "clean" && this.hasTrait("Balanced")) bonuses.push({ label: "Balanced", x: 1.03 });
    if (this.has(N.firmGrip)) bonuses.push({ label: "Firm Grip", x: 1.03 });
    if (this.has(N.sharpEdges)) bonuses.push({ label: "Sharp Edges", x: 1.1 });
    if (this.has(N.firstStrike) && !boss.firstRoundDone && boss.kind !== "guardian") bonuses.push({ label: "First Strike", x: 1.1 });
    if (this.has(N.longSwing) && fm >= T.longRoundMin) bonuses.push({ label: "Long Swing", x: 1.25 });
    if (this.has(N.guardiansBane) && boss.kind === "guardian") bonuses.push({ label: "Guardian's Bane", x: 1.15 });
    if (this.lg("slayer") && boss.kind === "guardian") bonuses.push({ label: "Giant slayer", x: 1 + 0.05 * this.lg("slayer") });
    if (this.has(N.quickStudy) && firstToday) bonuses.push({ label: "Quick Study", x: 1 + 0.1 * Math.min(fm, FIRST_MIN) / Math.max(fm, 1) });
    if (this.has(N.rally) && grade === "clean") bonuses.push({ label: "Rally", x: 1.05 });
    // mechanics
    const tries = r.deductions.filter((d) => !d.undone && (d.kind === "site" || d.kind === "app")).length;
    if (boss.mechanics.includes("shielded") && boss.shieldUp) {
      const breaks = tries === 0 || (this.has(N.steadyHands) && tries <= 1 && fm >= 20);
      if (breaks) { boss.shieldUp = false; bonuses.push({ label: "shield broken", x: 1 }); }
      else bonuses.push({ label: "shield", x: 0.5 });
    }
    if (boss.mechanics.includes("bark") && fm >= T.longRoundMin) bonuses.push({ label: "long round vs bark", x: 2 });
    if (boss.mechanics.includes("restless")) {
      const s = r.subject || "General";
      const last = this.g.lastStudied[s];
      if (s !== "General" && (last === undefined || r.start - last >= 7 * DAY)) bonuses.push({ label: `fresh subject`, x: 2 });
    }
    const wk = weakTool(boss, dayKey(r.start));
    if (wk && tool.base === wk) bonuses.push({ label: `weak to ${BASES[wk].name}`, x: 1.5 });

    let raw = fm * power * mult;
    for (const b of bonuses) raw *= b.x;
    const before = boss.hp;
    // Deep rooted: the last 30% only takes damage on a later study day
    const floor = boss.mechanics.includes("deep") && dayKey(r.start) === boss.startDay ? Math.round(boss.max * 0.3) : 0;
    // Last Stand: the last 20% takes double damage from Clean rounds
    const ls = this.has(N.lastStand) && grade === "clean" ? Math.round(boss.max * 0.2) : -1;
    let left = raw, hp = boss.hp;
    if (ls >= 0 && hp > ls) { const a = Math.min(left, hp - ls); hp -= a; left -= a; if (left > 0) { hp -= left * 2; left = 0; } }
    else if (ls >= 0) { hp -= left * 2; left = 0; }
    else { hp -= left; left = 0; }
    hp = Math.max(floor, Math.round(hp));
    boss.hp = Math.max(0, hp);
    boss.rounds++;
    boss.firstRoundDone = true;
    const dmg = before - boss.hp;
    return { boss: { ...boss, mechanics: [...boss.mechanics] }, before, after: boss.hp, dmg, minutes: fm, power, mult, bonuses, beaten: boss.hp <= 0, tool: { ...tool } };
  }

  beat(boss: Boss, r: RoundRecord, out: RoundOutcome) {
    const g = this.g;
    g.bossesBeaten.push({ boss: { ...boss }, at: r.end, rounds: boss.rounds });
    if (boss === g.siege) {
      const h = g.held;
      const nectar = Math.round(h.nectar * (1 + T.heldNectarBonus)) + (boss.kind === "raider" && this.has(N.bounty) ? 3 : 0);
      const growth = h.growth * (this.has(N.rainBarrel) ? 1.25 : 1);
      g.siege = null;
      g.held = { nectar: 0, growth: 0 };
      g.nectar += nectar;
      const grew = this.grow(growth, r.end);
      out.win = { boss: { ...boss }, nectar, growth, finished: grew.finished };
      if (out.growth) { out.growth.after = grew.after; out.growth.finished = grew.finished; out.growth.banked += grew.banked; }
      g.siegeClock = 0;
      g.tutorialDone = true;
      out.drop = this.drop(boss, r);
      out.equippedDrop = !!out.drop && this.autoEquipped === out.drop.id;
    } else {
      // a guardian: the next region opens
      g.guardian = null;
      g.guardianReady = false;
      out.drop = this.drop(boss, r);
      out.equippedDrop = !!out.drop && this.autoEquipped === out.drop.id;
      if (this.has(N.magpie)) out.drop2 = this.drop(boss, r, "2");
      g.region++;
      g.explored = 0;
      g.exploreNeed = this.exploreNeed(g.region);
      out.regionOpened = g.region;
    }
  }

  exploreNeed(i: number) { return Math.round(T.regionHours(i) * 60 * (this.has(N.trailMaps) ? 0.95 : 1) * (this.has(N.wayfinder) ? 0.95 : 1) * (1 - 0.05 * this.lg("explorer"))); }

  /** Gear only comes from bosses: guardians and the tutorial slug always drop, raiders about 1 time in 3. */
  drop(boss: Boss, r: RoundRecord, n = ""): Item | null {
    const g = this.g;
    const rr = rng(`drop:${r.id}${n}`);
    if (boss.kind === "tutorial") {
      return this.addItem({ base: "trowel", rarity: "uncommon", from: `Dropped by ${boss.the}`, region: 0 }, `d-${r.id}`, r.end);
    }
    if (boss.kind === "raider") {
      const charm = this.eq("charm");
      let chance = T.raiderDropChance + (charm.base === "acorn" ? T.acornDrop[charm.rarity] : 0);
      if (this.has(N.sharpNose)) chance += 0.03;
      if (this.has(N.packRat)) chance += 0.05;
      if (this.has(N.fortune)) chance += 0.08;
      if (this.hasTrait("Lucky find")) chance += 0.02;
      chance += 0.04 * this.lg("lucky");
      const pity = this.has(N.noEmptyHands) ? 2 : T.dropMissPity;
      const lucky = rr() < chance;
      if (!lucky && g.dropMisses < pity) { g.dropMisses++; return null; }
      g.dropMisses = 0;
    }
    // rarity
    const odds = { ...T.dropOdds };
    if (this.has(N.treasureNose)) { odds.rare += 0.05; odds.common -= 0.05; }
    if (this.has(N.gemCutter)) { odds.heirloom += 0.01; odds.common -= 0.01; }
    if (boss.heroic && boss.kind === "guardian") { odds.heirloom += T.heroicHeirloom; odds.common -= T.heroicHeirloom; }
    const x = rr();
    let acc = 0;
    let rarity: Rarity = "common";
    for (const k of RARITIES) { acc += odds[k]; if (x < acc) { rarity = k; break; } }
    const rank = (k: Rarity) => RARITIES.indexOf(k);
    if (boss.kind === "guardian" && rank(rarity) < 1) rarity = "uncommon";
    if (boss.kind === "guardian" && this.has(N.heirloomEye) && !n) rarity = "heirloom";
    const wk = weekKey(dayKey(r.end));
    if (this.has(N.luckyClover) && !g.firstDropWeeks.has(wk) && rank(rarity) < 1) rarity = "uncommon";
    g.firstDropWeeks.add(wk);
    const pityAt = this.has(N.goodOdds) ? 2 : T.pityAfter;
    if (g.pity >= pityAt && rank(rarity) < 2) rarity = "rare";
    g.pity = rank(rarity) >= 2 ? 0 : g.pity + 1;
    // which item: a slot by weight, then a kind that drops in this region, new kinds first
    const owned = new Set(g.items.map((i) => i.base));
    let base: string;
    if (boss.family === "swarms" && !owned.has("bee")) base = "bee";
    else {
      const slotW: [Slot, number][] = n ? [["charm", 0.5], ["hat", 0.5]] : [["tool", 0.4], ["outfit", 0.25], ["charm", 0.2], ["hat", 0.15]];
      let y = rr(), slot: Slot = slotW[0][0];
      for (const [sl, w] of slotW) { if (y < w) { slot = sl; break; } y -= w; }
      const inSlot = SLOT_BASES[slot].filter((b) => BASES[b].fromRegion <= g.region);
      const fresh = inSlot.filter((b) => !owned.has(b));
      base = pick(rr, fresh.length && rr() < 0.6 ? fresh : inSlot);
    }
    const it = this.addItem({ base, rarity, from: `Dropped by ${boss.the}` }, `d-${r.id}${n}`, r.end, rr);
    // a stronger tool goes straight into your hands (you can still pick another in Hero)
    if (it.slot === "tool" && itemPower(it) > itemPower(this.eq("tool")) + 1e-9) { g.equipped.tool = it.id; this.autoEquipped = it.id; }
    return it;
  }

  addItem(o: { base: string; rarity: Rarity; from: string; region?: number }, id: string, at: number, rr?: () => number): Item {
    const traits = TRAITS[o.rarity].map((t) => t.name);
    // a Rare item keeps Lucky find half the time
    if (o.rarity === "rare" && (rr ?? rng(`trait:${id}`))() < 0.5) traits.splice(traits.indexOf("Lucky find"), 1);
    const it: Item = { id, base: o.base, slot: BASES[o.base].slot, rarity: o.rarity, region: o.region ?? this.g.region, traits, from: o.from, got: at };
    this.g.items.push(it);
    return it;
  }

  // ---------- exams ----------
  examHits(r: RoundRecord, fm: number): ExamHit[] {
    const list = this.exams
      .filter((e) => countsFor(e, r))
      .sort((a, b) => a.date - b.date);
    let left = fm;
    const hits: ExamHit[] = [];
    for (const e of list) {
      const p = this.prog(e.id);
      if (left <= 0) break;
      if (p.progress >= e.goalMin) continue;
      const take = Math.min(left, e.goalMin - p.progress);
      const before = p.progress;
      p.progress += take;
      left -= take;
      const beaten = p.progress >= e.goalMin;
      let nectar = 0, grew = 0;
      if (beaten) {
        p.beatenAt = r.end;
        nectar = Math.round(T.examNectarPerHour * e.goalMin / 60 * (this.has(N.honeyPot) ? 1.5 : 1));
        p.nectar = nectar;
        this.g.nectar += nectar;
        // the rainbow: your plant grows a quarter of its grow time
        const twice = this.has(N.stormRain) ? 2 : 1;
        grew = (this.g.growing ? this.g.growing.need * T.stormGrowShare : T.stormBankMin) * twice;
        if (this.g.siege) this.g.held.growth += grew;
        else this.grow(grew, r.end);
      }
      hits.push({ exam: e, minutes: take, before, after: p.progress, beaten, nectar, grew });
    }
    return hits;
  }

  // ---------- streak ----------
  streakAsOf(untilDay: string, includeToday = true): StreakInfo {
    const days = this.g.days;
    const keys = [...days.keys()].sort();
    const info: StreakInfo = { current: 0, best: 0, freezes: 0, restUsedThisWeek: false, todayCounts: false, milestones: [], fullWeeks: 0, weeks: 0, bestWeeks: 0, weekDays: 0, weekMilestones: [] };
    if (!keys.length) return info;
    let d = keys[0];
    let week = weekKey(d), weekDays = 0, restUsed = false, weeksDone = 0;
    const counts = (k: string) => !!days.get(k)?.counts;
    while (daysBetween(d, untilDay) >= 0) {
      const wk = weekKey(d);
      if (wk !== week) {
        if (weekDays >= T.fullWeekDays) { info.fullWeeks++; info.freezes = Math.min(T.maxFreezes, info.freezes + 1); }
        // the weekly streak: a finished week with 2+ streak days keeps it going, any other ends it
        weeksDone = weekDays >= T.weekStreakDays ? weeksDone + 1 : 0;
        info.bestWeeks = Math.max(info.bestWeeks, weeksDone);
        for (const m of T.weekMilestones) if (weeksDone >= m && !info.weekMilestones.includes(m)) info.weekMilestones.push(m);
        week = wk; weekDays = 0; restUsed = false;
      }
      const isToday = d === untilDay;
      if (counts(d)) {
        weekDays++;
        info.current++;
        if (isToday) info.todayCounts = true;
      } else if (isToday && includeToday) {
        // today isn't over, so it can't break the streak yet
      } else if (info.current > 0) {
        if (!restUsed) restUsed = true;
        else if (info.freezes > 0) info.freezes--;
        else info.current = 0;
      }
      info.best = Math.max(info.best, info.current);
      for (const m of T.streakMilestones) if (info.current >= m && !info.milestones.includes(m)) info.milestones.push(m);
      d = addDays(d, 1);
    }
    info.restUsedThisWeek = restUsed;
    // this week joins the run once it has its 2 days; until then it can't break it
    info.weekDays = weekDays;
    info.weeks = weeksDone + (weekDays >= T.weekStreakDays ? 1 : 0);
    info.bestWeeks = Math.max(info.bestWeeks, info.weeks);
    for (const m of T.weekMilestones) if (info.weeks >= m && !info.weekMilestones.includes(m)) info.weekMilestones.push(m);
    return info;
  }

  // ---------- choices ----------
  reject(c: Choice, why: string) { this.g.rejected.push({ choice: c, why }); }

  choice(c: Choice) {
    const g = this.g;
    switch (c.kind) {
      case "grow": {
        const sp = ALL_SPECIES.find((x) => x.key === c.species);
        if (!sp || sp.region > g.region) return this.reject(c, "that plant isn't found yet");
        const p = g.growing;
        if (p) {
          if (p.species === sp.key) return this.reject(c, "you're already growing that");
          // changing your mind keeps the growth and the story; only the plant changes
          p.species = sp.key;
          p.need = sp.bloomMin;
          if (p.grown >= p.need) {
            g.bank = Math.min(T.bankMaxMin, g.bank + p.grown - p.need);
            p.grown = p.need;
            this.finishPlant(c.at);
          }
          return;
        }
        this.startPlant(sp.key, `p-${c.id}`, c.at);
        return;
      }
      case "rename": {
        const p = g.garden.find((x) => x.id === c.plant);
        if (!p) return this.reject(c, "no such plant");
        p.nickname = c.name;
        return;
      }
      case "move": {
        const p = g.garden.find((x) => x.id === c.plant);
        if (!p || c.spot < 0) return this.reject(c, "no such plant");
        const other = g.garden.find((x) => x.spot === c.spot);
        if (other) other.spot = p.spot;
        p.spot = c.spot;
        g.garden.sort((a, b) => a.spot - b.spot);
        return;
      }
      case "equip": {
        const it = this.item(c.item);
        if (!it) return this.reject(c, "no item");
        g.equipped[it.slot] = it.id;
        return;
      }
      case "learn": {
        const info = nodeInfo(c.node);
        if (!info.node) return this.reject(c, "no node");
        if (info.node.later) return this.reject(c, "coming in a later update");
        if (g.learned.has(c.node)) return this.reject(c, "already learned");
        if (g.level < info.level) return this.reject(c, `opens at level ${info.level}`);
        const inBranch = info.branch.nodes.filter((_, i) => g.learned.has(nodeId(info.branch.key, i))).length;
        if (inBranch !== info.index) return this.reject(c, "learn the one before first");
        if (g.nectar + 1e-9 < info.nectar) return this.reject(c, "not enough Nectar");
        g.nectar -= info.nectar;
        g.nectarSpent += info.nectar;
        g.learned.add(c.node);
        if (c.node === N.pestWard) g.raiderEvery = this.raiderEveryNow();
        if (c.node === N.trailMaps || c.node === N.wayfinder) g.exploreNeed = this.exploreNeed(g.region);
        return;
      }
      case "resetTree": {
        // every ability back, and every drop of Nectar spent on them
        g.learned.clear();
        g.nectar += g.nectarSpent;
        g.nectarSpent = 0;
        g.raiderEvery = this.raiderEveryNow();
        g.exploreNeed = this.exploreNeed(g.region);
        return;
      }
      case "buy": {
        const it = SHOP.find((x) => x.key === c.item);
        if (!it) return this.reject(c, "not in the shop");
        if (!it.repeat && g.owned.has(it.key)) return this.reject(c, "you already have that");
        if (g.nectar + 1e-9 < it.price) return this.reject(c, "not enough Nectar");
        if (it.kind === "seed") {
          const p = g.growing;
          if (!p) return this.reject(c, "pick a plant to grow first");
          if (it.key === "seed-golden") { if (p.seedGolden) return this.reject(c, "it's already golden"); p.seedGolden = true; }
          else {
            if (!c.trait || !RARE_TRAIT_KEYS.includes(c.trait)) return this.reject(c, "pick a look");
            if (p.seedTrait === c.trait) return this.reject(c, "it already has that look");
            p.seedTrait = c.trait;
          }
        } else g.owned.add(it.key);
        g.nectar -= it.price;
        g.nectarShop += it.price;
        return;
      }
      case "ascend": {
        if (!this.canAscend()) return this.reject(c, "finish an act first");
        if (g.siege || g.guardian) return this.reject(c, "finish the fight first");
        const perk = c.perk as LegacyKey;
        if (!LEGACY_KEYS.includes(perk)) return this.reject(c, "pick a Legacy perk");
        if ((g.legacy[perk] ?? 0) >= LEGACY_MAX) return this.reject(c, "that perk is at its top rank");
        g.legacy[perk] = (g.legacy[perk] ?? 0) + 1;
        g.ascensions++;
        g.peakLevel = Math.max(g.peakLevel, g.level);
        g.actAtAscend = Math.floor(g.region / ACT_REGIONS);
        // your level and abilities start again; the Nectar they cost comes back to spend as rows reopen
        g.level = 1; g.xp = 0; g.xpCost = T.levelCost(1);
        g.learned.clear();
        g.nectar += g.nectarSpent;
        g.nectarSpent = 0;
        g.raiderEvery = this.raiderEveryNow();
        g.exploreNeed = this.exploreNeed(g.region);
        return;
      }
      case "challenge": {
        if (!g.guardianReady || g.guardian) return this.reject(c, "no guardian waiting");
        g.guardian = this.newBoss("guardian", c.at);
        return;
      }
      case "devExplore": {
        if (g.guardianReady) return;
        g.explored = Math.min(g.exploreNeed, g.explored + c.minutes);
        if (g.explored >= g.exploreNeed) g.guardianReady = true;
        return;
      }
      case "planDay": {
        if (dayKey(c.at) !== c.day) return this.reject(c, "a plan is only for its own day");
        if (g.planDays.has(c.day)) return this.reject(c, "today's plan is already set");
        // every block has to belong to an exam you're revising for that day
        const ok = c.blocks.every((b) => this.exams.some((e) => {
          const examDay = dayKey(e.date + T.dayStartsHour * HOUR);
          return e.subject.toLowerCase() === b.subject.toLowerCase() && e.created <= c.at && examDay >= c.day && c.day >= addDays(examDay, -examWindowDays(e.goalMin));
        }));
        if (!ok) return this.reject(c, "that plan doesn't match your exams");
        g.planDays.set(c.day, { blocks: c.blocks, at: c.at, kept: false });
        // rounds already done today count (the plan is fixed from the start of the day)
        const rec = g.days.get(c.day);
        if (rec) {
          const pd = g.planDays.get(c.day)!, need: Record<string, number> = {};
          for (const b of pd.blocks) need[b.subject.toLowerCase()] = (need[b.subject.toLowerCase()] ?? 0) + b.min;
          const have: Record<string, number> = {};
          for (const [k, v] of Object.entries(rec.subjects)) have[k.toLowerCase()] = (have[k.toLowerCase()] ?? 0) + v;
          if (Object.entries(need).every(([k, m]) => (have[k] ?? 0) >= m - 1)) pd.kept = true; // already done: no reward for a plan set afterwards
        }
        return;
      }
      case "devRaider": {
        if (!g.siege) g.forceRaider = true;
        return;
      }
    }
  }

  // ---------- after replay: things that depend on "now" ----------
  canAscend() { return Math.floor(this.g.region / ACT_REGIONS) > this.g.actAtAscend; }

  finish(now: number) {
    const g = this.g;
    g.now = now;
    g.today = dayKey(now);
    g.ascendReady = this.canAscend();
    g.todayMin = g.days.get(g.today)?.min ?? 0;
    g.streak = this.streakAsOf(g.today);
    g.raiderBlockedByExam = null;
    // opening the app after a week or more away shows a calm garden: the raider has already
    // wandered off (the next round settles it the same way, so the replay stays the same)
    if (g.siege && this.lastDay && daysBetween(this.lastDay, g.today) > T.siegeLeavesAfterDays) {
      const h = g.held;
      g.wanderedOff = { ...g.siege };
      g.siege = null;
      g.held = { nectar: 0, growth: 0 };
      g.nectar += h.nectar;
      if (h.growth > 0) this.grow(h.growth, g.now);
      g.siegeClock = 0;
      g.tutorialDone = true;
    }
    if (g.siege) { g.raiderDue = false; g.nextRaiderIn = 0; }
    else {
      const need = g.tutorialDone ? g.raiderEvery : T.tutorialAtMin;
      g.nextRaiderIn = g.forceRaider ? 0 : Math.max(0, need - g.siegeClock);
      g.raiderDue = g.nextRaiderIn === 0;
      if (g.raiderDue) { const e = this.examNear(g.now); if (e) { g.raiderDue = false; g.raiderBlockedByExam = e; } }
    }
    const all: ExamState[] = this.exams.map((e) => {
      const p = this.prog(e.id);
      const daysLeft = daysBetween(g.today, dayKey(e.date + T.dayStartsHour * HOUR));
      return {
        exam: e, progress: p.progress, beaten: p.beatenAt !== null, beatenAt: p.beatenAt, nectar: p.nectar, passed: daysLeft < 0, daysLeft,
        size: e.goalMin < T.stormSizes.shower ? "shower" : e.goalMin <= T.stormSizes.storm ? "storm" : "big",
        visible: daysLeft >= 0 && daysLeft <= examWindowDays(e.goalMin),
      };
    });
    g.exams = all.filter((x) => !x.passed && !x.beaten).sort((a, b) => a.exam.date - b.exam.date);
    g.jars = all.filter((x) => x.passed || x.beaten).sort((a, b) => b.exam.date - a.exam.date);
  }
}

/** Which tool a Shifting or Splitting boss is weak to right now. */
export function weakTool(boss: Boss, day: string): string | null {
  if (boss.mechanics.includes("shifting")) return SLOT_BASES.tool[hash(boss.key + day) % SLOT_BASES.tool.length];
  if (boss.mechanics.includes("splitting")) {
    const part = Math.min(2, Math.floor((boss.max - boss.hp) / (boss.max / 3)));
    return ["shears", "trowel", "can"][part];
  }
  return null;
}

/** What a round would do to a boss with a given tool, for the gear compare line. */
export function previewDamage(boss: { family: Family }, tool: Item, grade: Grade, minutes = 25): number {
  const b = BASES[tool.base];
  let x = minutes * itemPower(tool) * T.grades[grade].mult;
  if (b.family === boss.family) x *= 1 + T.specialistBonus[tool.rarity];
  if (b.allRounder) x *= 1 + T.allRounderBonus[tool.rarity];
  if (grade === "clean" && tool.traits.includes("Balanced")) x *= 1.03;
  return Math.round(x);
}

export const MECHANIC_INFO = MECHANICS;
