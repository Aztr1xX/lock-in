// The game engine. Each round and each choice is settled once, with the rules of the day it
// happened: it changes the ledger (the saved game), and the round keeps a receipt of what it paid.
// Nothing already earned is ever worked out again, so changing a number in tuning.ts only changes
// what new rounds earn. Pure TypeScript, no UI, no storage.
//
//   settle(ledger, events, exams)  the ledger after some rounds or choices
//   view(ledger, exams, now)       the game as the screens show it right now
//   replay(input, now)             both, from an empty ledger (tests)
//   upgradeLedger(ledger)          a ledger from older rules, moved on to today's

import { T, RARITIES, type Grade, type Rarity } from "./tuning";
import { REGIONS, MONTH_PLANTS, BASES, PAIRS, RAIDERS, RARE_TRAITS, SLOT_BASES, region as regionAt, isPestRule, kindOf, type Family, type Mechanic, type PlantKind, type Side, type Slot, type Species } from "./content";
import { pick, rng } from "./rng";
import { SHOP, GIFTS, FIRST_GIFT, RARE_TRAIT_KEYS, type LegacyKey } from "./extras";
import { colourFor, floraOf, MONTHLY } from "../art/floraData";
import { canWear } from "../art/looks";
import type { Boss, Chosen, Choice, DamageReport, DayRec, Exam, ExamHit, ExamState, GameLedger, GardenPlant, Growing, GrowthReport, Item, Ledger, Ledger2, LevelGain, OldLedger, Paid, PlanDayBlock, RoundOutcome, RoundRecord, StreakInfo, Tab } from "./types";

/** The rare looks a new plant of this kind can get: only ones you'd be able to see on it. */
export const looksFor = (species: string) => RARE_TRAITS.filter((t) => canWear(t.key, species));

export const MIN = 60_000;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;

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

/** The day an exam is on. It's saved as local midnight, so this looks at its midday: a flight of up to
 *  half the world, either way, never moves an exam to the day before or after. */
export const examDay = (date: number): string => { const d = new Date(date + 12 * HOUR); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

/** How many days before an exam its storm shows and counts every round (and the plan starts): three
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
/** What was flagged in a round and still counts. */
export const flagsOf = (r: RoundRecord) => r.deductions.filter((d) => !d.undone).length;
/** Good, or Clean: the camera or blocking was on and at most one thing was flagged. */
export function gradeOf(r: RoundRecord): "clean" | "good" {
  return (r.camera || r.guarded) && flagsOf(r) <= T.cleanMaxFlags ? "clean" : "good";
}
/** Nectar for 25 minutes of a round like this one. */
export function nectarRate(r: RoundRecord): number {
  return gradeOf(r) === "good" ? T.nectarPer25.good : r.camera && r.guarded ? T.nectarPer25.both : T.nectarPer25.clean;
}
/** How a round's result is worded. With a lot of flags it just says the round is done. */
export function resultWord(grade: Grade, flags: number): string {
  return grade === "clean" ? T.grades.clean.label : grade === "good" && flags < T.plainFlags ? T.grades.good.label : "Round done";
}
export const wholeMin = (focused: number) => Math.floor(focused + 1e-6);

// ---------- abilities ----------
/** Where each ability is: its pair and its side. */
const WHERE = Object.fromEntries(PAIRS.flatMap((p, i) => [[p.a.key, [i, "a"]], [p.b.key, [i, "b"]]])) as Record<string, [number, Side]>;
/** The side of a chosen pair that counts on a study day (a swap starts the day after). */
export const sideOn = (c: Chosen, day: string): Side => (c.was && c.from && day < c.from ? c.was : c.side);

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
/** What an item does, in a few words ("" for a tool: it only has its power). */
export function itemPerk(it: Item): string {
  const b = BASES[it.base], r = it.rarity;
  const pc = (x: number) => `${Math.round(x * 100)}%`;
  switch (b.key) {
    case "apron": return `Plants grow ${pc(T.apronGrowth[r])} faster`;
    case "bee": return `Hits pests ${pc(T.beeDamage[r])} harder`;
    case "cloak": return `${T.cloakSlow[r] ? `Pests slow your plants by ${pc(T.cloakSlow[r])}` : "Pests don't slow your plants"}, and a win still pays growth back`;
    case "acorn": return `Rare looks ${pc(T.acornLook[r])} more often`;
    case "stone": {
      const d = T.stoneEveryDays[r], k = T.stoneNectar[r];
      return d === 7 ? "+1 Nectar on the first Clean round each week" : d === 1 ? `+${k} Nectar on the first Clean round each day` : `+1 Nectar on a Clean round every ${d} days`;
    }
    case "sundial": {
      const n = T.sundialEvery[r], k = T.sundialNectar[r];
      return n === 1 ? `+${k} Nectar every round of 50+ minutes` : `+1 Nectar every ${n} rounds of 50+ minutes`;
    }
  }
  return b.slot === "hat" ? "Looks only" : "";
}
// ---------- plants ----------
export type GameSpecies = Species & { region: number; kind: PlantKind; /** 1 to 12, for a plant of the month. */ month?: number };
export const ALL_SPECIES: GameSpecies[] = [
  ...REGIONS.flatMap((r, i) => r.species.map((sp) => ({ ...sp, region: i, kind: kindOf(sp.shape) }))),
  ...MONTH_PLANTS.map((sp) => ({ ...sp, region: MONTHLY, kind: kindOf(sp.shape) })),
];
export const speciesOf = (key: string) => ALL_SPECIES.find((sp) => sp.key === key)!;
export const monthOf = (day: string) => Number(day.slice(5, 7));
/** Can this one be planted on this day? Plants from the regions you have opened, and this month's plant
 *  once you've grown your first. One you've grown before, or were offered when something bloomed, stays open. */
export const canPlant = (g: Game, sp: GameSpecies, day = g.today) => sp.month
  ? g.kindsFinished.has(sp.key) || g.seeds.includes(sp.key) || (g.garden.length > 0 && sp.month === monthOf(day))
  : sp.region <= Math.min(g.region, REGIONS.length - 1);
/** Plants you can pick. */
export const unlockedSpecies = (g: Game, day = g.today) => ALL_SPECIES.filter((sp) => canPlant(g, sp, day));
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
  picks: (Chosen | null)[]; // the ability chosen in each pair
  kept: number[]; // pairs owned on both sides for good
  choice: { pair: number; nectar: number; ready: boolean } | null; // the next choice open at your level; ready: you have the Nectar
  offered: number;
  nectar: number;
  nectarSpent: number; // on abilities (Ascending gives it back)
  growing: Growing | null;
  garden: GardenPlant[]; // finished plants, by spot
  bank: number; // growth minutes saved while no plant is picked
  seeds: string[]; // the seeds the last bloom offered (the third was planted)
  packets: number; // seed packets: your next plants with a rare look
  bed2: Growing | null; // the Second Bed's plant
  rain: { week: string; used: number };
  goldenUntil: string | null;
  /** The way to the next golden plant: Clean minutes so far, golden blooms a beaten storm still owes you,
   *  and whether your first is still to come (it comes sooner). */
  golden: { min: number; owed: number; first: boolean };
  goldenNeed: number; // the Clean minutes it takes
  items: Item[];
  equipped: Record<Slot, string>;
  region: number; // index of the newest opened region
  explored: number; // focused minutes along the region's path
  stops: number[]; // where pests wait on it, in minutes; the last is the guardian
  stop: number; // how many you have passed
  pest: Boss | null;
  held: number; // growth minutes the pest is holding back
  force: boolean;
  tutorialDone: boolean; // the first pest has been and gone
  next: { kind: Boss["kind"]; in: number }; // the next pest, and focused minutes until it's due
  pestDue: boolean; // it arrives at the start of the next round
  pestWaits: Exam | null; // it would, but this exam is close
  pity: number; // drops in a row below Rare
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
  /** A pest that left while you were away, shown when you open the app (not saved). */
  wanderedOff: Boss | null;
  /** Part of a Nectar drop earned but not yet paid (carried to the next round). */
  nectarCarry: number;
  goodRounds: number;
  longRounds: number;
  lastStoneDay: string | null;
  // the late game
  owned: Set<string>; // shop looks and level gifts you own
  nectarShop: number; // Nectar spent in the shop
  gifts: string[]; // level gifts received, in order ("nectar" after the last look)
  maxLevel: number; // the highest level you have ever reached
  ascensions: number;
  legacy: Partial<Record<LegacyKey, number>>; // Legacy perks from before 0.6.0, and their ranks
  peakLevel: number; // XP is tripled while you are below this (the level you last Ascended from)
  ascendReady: boolean;
  opened: Set<Tab>; // tabs that have opened
  dayCrown: boolean;
  moved: { nectar: number; abilities: number } | null; // what 0.6.0 gave back
  away: { from: string; to: string }[]; // holidays, marked ahead of time (first and last study day)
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

/** Bumped when a release changes what a saved ledger means, so it can be moved over (see upgradeLedger).
 *  2 (0.6.0): six ability choices, one kind of pest on one path, no Rough.
 *  3 (0.8.0): a golden plant for every so many Clean hours, not for each plant that is mostly Clean.
 *  4: plants of the month. Nothing to move, but an older version doesn't know them, and has to say so. */
export const RULES = 4;

function newGame(created: number): Game {
  const g: Game = {
    now: 0, today: "", totalMin: 0, todayMin: 0,
    level: 1, xp: 0, xpCost: T.levelCost(1), nectar: 0, nectarSpent: 0,
    picks: PAIRS.map(() => null), kept: [], choice: null, offered: 0,
    growing: null, garden: [], bank: 0, seeds: [], packets: 0, bed2: null, rain: { week: "", used: 0 }, goldenUntil: null,
    golden: { min: 0, owed: 0, first: true }, goldenNeed: T.goldenFirstMin,
    items: STARTERS.map((x) => ({ ...x, traits: [...x.traits], got: created })),
    equipped: { tool: "s-trowel", outfit: "s-apron", charm: "s-acorn", hat: "s-straw" },
    region: 0, explored: 0, stops: [], stop: 0, pest: null, held: 0, force: false, tutorialDone: false,
    next: { kind: "tutorial", in: 0 }, pestDue: false, pestWaits: null, pity: 0,
    exams: [], jars: [], streak: { weeks: 0, bestWeeks: 0, weekDays: 0, weekMilestones: [], todayCounts: false, days: 0, bestDays: 0 },
    days: new Map(), planDays: new Map(), subjects: {}, lastStudied: {}, outcomes: new Map(), bossesBeaten: [], rejected: [], kindsFinished: new Set(),
    cleanRounds: 0, goodRounds: 0, nectarCarry: 0, wanderedOff: null, longRounds: 0, lastStoneDay: null,
    owned: new Set(), nectarShop: 0, gifts: [], maxLevel: 1, ascensions: 0, legacy: {}, peakLevel: 0, ascendReady: false,
    opened: new Set(), dayCrown: false, moved: null, away: [],
  };
  return g;
}

/** A game nobody has played yet. */
export const freshLedger = (created = 0): GameLedger => freeze(new Sim(newGame(created), []));

/** Something to settle: a finished round, or a choice. */
export type Move = { round: RoundRecord } | { choice: Choice };

export interface Settled {
  ledger: GameLedger;
  paid: Map<string, Paid>; // by round id
  rejected: { choice: Choice; why: string }[];
}

/** The ledger after these rounds and choices, in the order given. The ledger passed in isn't changed.
 *  They don't have to be in time order: a round dated by a wrong clock is paid like any other. */
export function settle(ledger: GameLedger, moves: Move[], exams: Exam[]): Settled {
  const sim = thaw(ledger, exams);
  const paid = new Map<string, Paid>();
  for (const m of moves) {
    if ("round" in m) { sim.round(m.round); paid.set(m.round.id, receipt(sim.g.outcomes.get(m.round.id)!)); }
    else sim.choice(m.choice);
  }
  return { ledger: freeze(sim), paid, rejected: sim.g.rejected };
}

/** The game right now: the ledger, plus everything that depends on the date and the exam list. */
export function view(ledger: GameLedger, exams: Exam[], now: number): Game {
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
export function recountExam(ledger: GameLedger, exam: Exam, rounds: RoundRecord[]): GameLedger {
  const was = ledger.exams[exam.id];
  if (was?.beatenAt) return ledger;
  let min = 0, early = 0;
  for (const r of rounds) {
    const fm = wholeMin(r.focused);
    if (fm < T.minRoundMin || !countsFor(exam, r)) continue;
    const free = Math.max(0, fm - Object.entries(r.paid?.exams ?? {}).reduce((a, [id, m]) => a + (id === exam.id ? 0 : m), 0));
    if (inWindow(exam, r)) min += free; else early += free;
  }
  min += Math.min(early, headStart(exam));
  return { ...ledger, exams: { ...ledger.exams, [exam.id]: { progress: Math.min(min, exam.goalMin - 1), beatenAt: null, nectar: 0 } } };
}

/** Does a round count towards this exam: its subject, after it was added, and up to the day itself. */
function countsFor(e: Exam, r: RoundRecord): boolean {
  const subj = (r.subject || "").toLowerCase();
  return !!subj && subj !== "general" && e.subject.toLowerCase() === subj && e.created <= r.end && dayKey(r.start) <= examDay(e.date);
}
/** Is this round in the exam's last weeks, when every minute counts? */
const inWindow = (e: Exam, r: RoundRecord): boolean => dayKey(r.start) >= addDays(examDay(e.date), -examWindowDays(e.goalMin));
/** What study before those weeks can fill: half the goal. Starting early helps, and there is still
 *  something to revise when the exam comes close. */
export const headStart = (e: Pick<Exam, "goalMin">): number => Math.floor(e.goalMin * T.examHeadStart);

/** Puts a past round under another subject: the day, the totals and the exams still open follow it.
 *  What the round paid stays as it was, exams already weathered keep their minutes, and a goal is
 *  only ever reached by a new round. `rounds` is the whole history, with the round as it was. */
export function moveRound(ledger: GameLedger, id: string, subject: string, exams: Exam[], rounds: RoundRecord[]): { ledger: GameLedger; round: RoundRecord } | null {
  const r = rounds.find((x) => x.id === id);
  const from = r?.subject || "General";
  if (!r || !subject || from === subject) return null;
  const l = structuredClone(ledger), fm = wholeMin(r.focused), day = dayKey(r.start);
  const shift = (rec: Record<string, number> | undefined) => {
    if (!rec) return;
    const m = Math.min(fm, rec[from] ?? 0);
    if (m <= 0) return;
    rec[from] -= m;
    if (rec[from] < 1e-6) delete rec[from];
    rec[subject] = (rec[subject] ?? 0) + m;
  };
  shift(l.days[day]?.subjects);
  shift(l.subjects);
  const { topic: _, ...rest } = r; // a topic belongs to its subject
  const round: RoundRecord = { ...rest, subject };
  for (const s of [from, subject]) {
    const at = rounds.reduce((m, x) => ((x.id === id ? subject : x.subject || "General") === s ? Math.max(m, x.end) : m), 0);
    if (at) l.lastStudied[s] = at; else delete l.lastStudied[s];
  }
  if (r.paid) {
    // minutes go back from the exams still open, and on to the new subject's
    const hits: Record<string, number> = {};
    let left = fm;
    for (const [k, m] of Object.entries(r.paid.exams ?? {})) {
      const p = l.exams[k];
      if (p && !p.beatenAt && exams.some((e) => e.id === k)) p.progress = Math.max(0, p.progress - m);
      else { hits[k] = m; left -= m; }
    }
    if (fm >= T.minRoundMin) for (const e of openFor(exams, round)) {
      const p = (l.exams[e.id] ??= { progress: 0, beatenAt: null, nectar: 0 });
      if (p.beatenAt) continue;
      const take = Math.max(0, Math.min(left, (inWindow(e, round) ? e.goalMin - 1 : headStart(e)) - p.progress));
      if (take <= 0) continue;
      p.progress += take; left -= take; hits[e.id] = take;
    }
    const { exams: _e, ...paid } = r.paid;
    round.paid = { ...paid, ...(Object.keys(hits).length ? { exams: hits } : {}) };
    l.recent = l.recent.map((o) => (o.round.id !== id ? o : { ...o, round: { ...round, paid: undefined }, exams: Object.entries(hits).flatMap(([k, minutes]) => {
      const e = exams.find((x) => x.id === k), had = o.exams.find((h) => h.exam.id === k), now = l.exams[k]?.progress ?? 0;
      return had && hits[k] === had.minutes ? [had] : e ? [{ exam: e, minutes, before: now - minutes, after: now, beaten: false, nectar: 0, grew: 0 }] : [];
    }) }));
  }
  return { ledger: l, round };
}

/** The exams a round can count for: those in their last weeks first, then the nearest. */
function openFor(exams: Exam[], r: RoundRecord): Exam[] {
  return exams.filter((e) => countsFor(e, r)).sort((a, b) => Number(inWindow(b, r)) - Number(inWindow(a, r)) || a.date - b.date);
}

// ---------- the ledger: a game as plain data ----------
const RECENT = 12; // outcomes kept for the screens (a pest's arrival still to be shown, today's plan)
const RECENT_MAX = 40;

function freeze(sim: Sim): GameLedger {
  const g = sim.g;
  const all = [...g.outcomes.values()];
  const lastStart = all.length ? dayKey(all[all.length - 1].round.start) : "";
  const recent = all.slice(-RECENT_MAX).filter((o, i, a) => i >= a.length - RECENT || dayKey(o.round.start) === lastStart);
  return structuredClone({
    rules: RULES,
    totalMin: g.totalMin, level: g.level, xp: g.xp, xpCost: g.xpCost, maxLevel: g.maxLevel, peakLevel: g.peakLevel,
    nectar: g.nectar, nectarCarry: g.nectarCarry, nectarSpent: g.nectarSpent, nectarShop: g.nectarShop,
    picks: g.picks, kept: g.kept, offered: g.offered, owned: [...g.owned], gifts: g.gifts,
    growing: g.growing, garden: g.garden, bank: g.bank, kindsFinished: [...g.kindsFinished], firstStarted: sim.firstStarted,
    seeds: g.seeds, packets: g.packets, bed2: g.bed2, rain: g.rain, goldenUntil: g.goldenUntil, golden: g.golden,
    items: g.items, equipped: g.equipped, pity: g.pity,
    region: g.region, explored: g.explored, stop: g.stop, pest: g.pest, held: g.held, force: g.force, tutorialDone: g.tutorialDone,
    bossesBeaten: g.bossesBeaten,
    days: Object.fromEntries(g.days), planDays: Object.fromEntries(g.planDays), subjects: g.subjects, lastStudied: g.lastStudied, lastDay: sim.lastDay,
    cleanRounds: g.cleanRounds, goodRounds: g.goodRounds, longRounds: g.longRounds, lastStoneDay: g.lastStoneDay,
    ascensions: g.ascensions, legacy: g.legacy, opened: [...g.opened], dayCrown: g.dayCrown, moved: g.moved,
    exams: Object.fromEntries(sim.examProg), recent, away: g.away,
  } satisfies GameLedger);
}

function thaw(ledger: GameLedger, exams: Exam[]): Sim {
  const { rules: _, owned, opened, kindsFinished, firstStarted, days, planDays, lastDay, exams: progress, recent, ...rest } = structuredClone(ledger);
  const g: Game = {
    ...newGame(0), ...rest,
    owned: new Set(owned), opened: new Set(opened), kindsFinished: new Set(kindsFinished),
    days: new Map(Object.entries(days)), planDays: new Map(Object.entries(planDays)),
    outcomes: new Map(recent.map((o) => [o.round.id, o])),
  };
  const sim = new Sim(g, exams);
  sim.firstStarted = firstStarted;
  sim.lastDay = lastDay;
  sim.examProg = new Map(Object.entries(progress));
  return sim;
}

/** Moves a ledger from an older release on to today's rules. Nothing earned is lost: levels, gear,
 *  plants, looks and Legacy perks stay as they are. */
export function upgradeLedger(ledger: Ledger): GameLedger {
  if (ledger.rules >= RULES) return ledger as GameLedger;
  if (ledger.rules === 3) return { ...(ledger as GameLedger), rules: RULES };
  return ledger.rules >= 2 ? fromRules2(ledger as Ledger2) : fromRules1(ledger as OldLedger);
}

/** 0.8.0. Every golden plant stays golden. A plant still growing that was on its way to golden keeps the
 *  old rule. The Clean hours start now, and only someone with no golden plant yet has a first one to come. */
function fromRules2(old: Ledger2): GameLedger {
  const l = structuredClone(old);
  return { ...l, rules: RULES, growing: keepCourse(l.growing, l), bed2: keepCourse(l.bed2, l), golden: { min: 0, owed: 0, first: !l.garden.some((p) => p.golden) } };
}
/** The share of Clean minutes that made a plant golden before 0.8.0. */
const shareBefore = (gilded = 0) => T.goldenShareBefore - 0.05 * gilded - 1e-9;
const cleanShare = (p: Growing) => (p.focusMin > 0 ? p.cleanMin / p.focusMin : 0);
const keepCourse = <P extends Growing | null>(p: P, l: Pick<Ledger, "legacy">): P => (p && cleanShare(p) >= shareBefore(l.legacy.gilded) ? { ...p, onCourse: true } : p);

/** 0.6.0. The 45 abilities become six choices, so the Nectar they cost comes back. A raider or a
 *  guardian fight that was going on goes on as a pest, as hurt as it was, and everything a siege
 *  held is paid out with the win's bonus. The way through the region carries over by share. */
function fromRules1(old: OldLedger): GameLedger {
  const { learned, dropMisses: _a, firstDropWeeks: _b, exploreNeed, guardianReady, guardian, siege, held, siegeClock: _c, raiderEvery: _d, forceRaider: _e, actAtAscend: _f, ...core } = structuredClone(old);
  const fresh = freshLedger();
  const sim = thaw({ ...fresh, ...core, growing: keepCourse(core.growing, core), golden: { min: 0, owed: 0, first: !core.garden.some((p) => p.golden) }, rules: RULES }, []);
  const g = sim.g;
  const at = Math.max(0, ...core.recent.map((o) => o.round.end));
  sim.day = sim.lastDay ?? dayKey(at); // a fight moved over is sized from the study days before this one
  g.nectar += g.nectarSpent;
  g.nectarSpent = 0;
  const played = g.totalMin > 0;
  // every tab was there before, so they all stay
  if (played) for (const t of ["stats", "shop", "hero", "map"] as Tab[]) g.opened.add(t);
  g.dayCrown = !!sim.lastDay && sim.streakAsOf(sim.lastDay).days > 0;

  const stops = sim.stops(), gate = stops[stops.length - 1];
  const share = guardianReady ? 1 : exploreNeed > 0 ? Math.min(1, g.explored / exploreNeed) : 0;
  g.explored = share * gate;
  g.stop = stops.slice(0, -1).filter((m) => m <= g.explored + 1e-6).length;

  const fight = siege ?? guardian;
  if (fight) {
    const now = sim.newBoss(fight.kind, fight.started);
    const max = Math.min(now.max, fight.max);
    const mechanics = fight.mechanics.filter(isPestRule).slice(0, 1);
    g.pest = {
      kind: fight.kind, key: fight.key, name: fight.name, the: fight.the, family: fight.family, region: fight.region,
      max, hp: Math.max(1, Math.round(max * fight.hp / fight.max)), mechanics, shieldUp: fight.shieldUp && mechanics.includes("shielded"),
      startDay: fight.startDay, started: fight.started, rounds: fight.rounds,
    };
  }
  g.nectar += Math.round(held.nectar * 1.5);
  if (held.growth > 0) sim.grow(held.growth, at);
  if (played) g.moved = { nectar: g.nectar - core.nectar, abilities: learned.length };
  return freeze(sim);
}

/** What a round brings to the plants growing during it. */
interface Story { r: RoundRecord; fm: number; score: number; grade: Grade }

class Sim {
  day = ""; // the study day being settled
  lastDay: string | null = null; // the study day of the last round
  firstStarted = false; // the first plant you ever picked has started
  blooms: GardenPlant[] = []; // plants finished since the round began
  examProg = new Map<string, GameLedger["exams"][string]>();
  constructor(public g: Game, public exams: Exam[]) {}
  prog(id: string) {
    let p = this.examProg.get(id);
    if (!p) this.examProg.set(id, (p = { progress: 0, beatenAt: null, nectar: 0 }));
    return p;
  }

  /** Is this ability working today? */
  has(key: string): boolean {
    const [pair, side] = WHERE[key], c = this.g.picks[pair];
    return this.g.kept.includes(pair) || (!!c && sideOn(c, this.day) === side);
  }
  /** A Legacy perk's rank (0 when you don't have it). */
  lg(k: LegacyKey) { return this.g.legacy[k] ?? 0; }
  item(id: string) { return this.g.items.find((i) => i.id === id); }
  eq(slot: Slot) { return this.item(this.g.equipped[slot])!; }

  // ---------- the path and its pests ----------
  examNear(at: number): Exam | null {
    const today = dayKey(at);
    for (const e of this.exams) {
      if (e.goalMin < T.quietGoalMin) continue; // a weekly quiz doesn't stop the path
      const d = daysBetween(today, examDay(e.date));
      if (d >= 0 && d <= T.quietDaysBeforeExam) return e;
    }
    return null;
  }
  /** Where pests wait along this region, in focused minutes. The last stop is the guardian. */
  stops(): number[] {
    const m = T.pathStops(this.g.region).map((h) => h * 60 * (1 - 0.05 * this.lg("explorer")));
    const gate = m[m.length - 1];
    return m.map((x, i) => Math.round(i === m.length - 1 ? gate : Math.min(gate - 60, x + 30 * this.lg("calm"))));
  }
  /** The next pest, and the focused minutes until it is due. */
  next(day: string): Game["next"] {
    const g = this.g;
    if (!g.tutorialDone) {
      const f = T.firstPest;
      const first = [...g.days.keys()].reduce((a, b) => (b < a ? b : a), day);
      const need = (daysBetween(first, day) + 1 >= f.day ? f.hours : f.orHours) * 60;
      return { kind: "tutorial", in: g.force ? 0 : Math.max(0, need - g.totalMin) };
    }
    const stops = this.stops();
    const left = Math.max(0, stops[g.stop] - g.explored);
    if (g.force) return { kind: "raider", in: 0 };
    return { kind: g.stop >= stops.length - 1 ? "guardian" : "raider", in: left };
  }

  /** The health of a pest met today: more in later regions, but fitting your usual study days. */
  health(kind: Boss["kind"], shielded: boolean): number {
    const g = this.g;
    if (kind === "tutorial") return T.firstPestHp;
    const full = T.pestHp(g.region) * (kind === "guardian" ? T.guardianHp : 1);
    const cap = T.usualDays[kind] * this.usualDayMin() * itemPower(this.eq("tool")) * T.grades.good.mult;
    let hp = Math.max(full * T.minShare, Math.min(full, cap)) * (1 + T.ascendHp * g.ascensions);
    if (shielded) hp *= T.shieldHp;
    if (this.has("oldRivals") && g.bossesBeaten.some((b) => b.boss.kind === "guardian")) hp *= 1 - T.oldRivals;
    if (kind === "raider") hp *= 1 - 0.1 * this.lg("headstart");
    return Math.round(hp);
  }
  newBoss(kind: Boss["kind"], at: number): Boss {
    const g = this.g, R = regionAt(g.region);
    let family: Family = "rot", key = "slug", name = "Garden slug", the = "the garden slug", rule: Mechanic | null = null;
    if (kind === "guardian") {
      ({ family, key, name, rule } = R.guardian);
      the = /^the /i.test(name) ? name : `the ${name}`;
    } else if (kind === "raider") {
      family = pick(rng(`boss:raider:${g.bossesBeaten.length}:${g.region}`), R.raiders);
      ({ key, name, the } = RAIDERS[family]);
      rule = R.rule;
    }
    const shielded = rule === "shielded", max = this.health(kind, shielded);
    return { kind, key, name, the, family, region: g.region, max, hp: max, mechanics: rule ? [rule] : [], shieldUp: shielded, startDay: dayKey(at), started: at, rounds: 0 };
  }
  /** Your usual study day: the average focused minutes on the days you studied, over the last 4 weeks. */
  usualDayMin(): number {
    let sum = 0, n = 0;
    for (const [k, d] of this.g.days) {
      const ago = daysBetween(k, this.day);
      if (ago < 0 || ago > T.usualLookbackDays || d.min < T.minRoundMin) continue;
      sum += d.min; n++;
    }
    return n ? sum / n : T.usualMin;
  }
  /** Away for over a week: the pest got bored and left. The growth it held comes back, so coming
   *  back never starts with a fight. A guardian waits a little further along the path. */
  wander(day: string, at: number): Boss | null {
    const g = this.g, boss = g.pest;
    if (!boss || !this.lastDay || daysBetween(this.lastDay, day) <= T.pestLeavesAfterDays) return null;
    const held = g.held;
    g.pest = null;
    g.held = 0;
    g.tutorialDone = true;
    if (boss.kind === "guardian") g.explored = Math.max(0, this.stops()[g.stop] - T.pestLeavesPath);
    if (held > 0) this.grow(held, at);
    return boss;
  }

  // ---------- rounds ----------
  round(r: RoundRecord) {
    const g = this.g;
    const fm = wholeMin(r.focused);
    const day = dayKey(r.start);
    const score = focusScore(r);
    const grade = gradeOf(r);
    const counted = fm >= T.minRoundMin;
    const dayRec: DayRec = g.days.get(day) ?? { min: 0, rounds: 0, subjects: {} };
    const todayBefore = dayRec.min;
    const out: RoundOutcome = {
      round: r, counted, score, grade, xp: 0, xpDoubled: 0, levelBefore: g.level, xpBefore: g.xp, levelAfter: g.level, xpAfter: g.xp, costAfter: g.xpCost,
      levels: [], nectar: 0, growth: null, held: false, arrived: null, damage: null, win: null, drop: null, blooms: [],
      regionOpened: null, wandered: null, equippedDrop: false, exams: [], todayMin: todayBefore, perks: [],
    };
    g.outcomes.set(r.id, out);
    this.day = day;
    this.blooms = out.blooms!;
    // a short round earns nothing, but it is still time studied today
    if (!counted) { this.book(r, out, day, dayRec, fm); return; }
    const tabs = new Set(g.opened);

    this.rain(day, r.start, out);
    out.wandered = this.wander(day, r.start);
    if (out.wandered) out.perks.push(`${cap(out.wandered.the)} wandered off while you were away. Your plant got back what it held.`);
    // a pest arrives at the start of the round, never in the middle
    if (!g.pest) {
      const next = this.next(day);
      if (next.in <= 0 && !this.examNear(r.start)) {
        g.pest = this.newBoss(next.kind, r.start);
        if (next.kind === "raider" && !g.force) g.stop++;
        if (next.kind === "guardian") g.opened.add("map");
        g.force = false;
        out.arrived = { ...g.pest };
      }
    }
    const pest = g.pest;
    out.held = !!pest;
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
    const raw = nectarRate(r) * fm / 25 + g.nectarCarry;
    let nectar = Math.floor(raw + 1e-9);
    g.nectarCarry = Math.max(0, raw - nectar);
    const charm = this.eq("charm");
    if (grade === "clean") {
      g.cleanRounds++;
      g.golden.min = Math.min(g.golden.min + fm, T.goldenEveryMin * T.goldenAhead);
    } else g.goodRounds++;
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
    g.nectar += nectar;

    // your plants: a pest slows them, and what it holds back waits for the win (a rain cloak
    // softens the first without costing any of the second, or it would be worth nothing)
    const story: Story = { r, fm, score, grade };
    const min = fm * this.growthMult(grade, firstToday, r, dayRec, out);
    const second = this.has("secondBed") && g.growing ? min * T.secondBed : 0;
    const slow = pest ? this.slowdown() : 0;
    const waiting = pest ? (min + second) * T.pestSlow : 0;
    g.held += waiting;
    this.remember(g.growing, story, 1);
    out.growth = { ...this.grow(min * (1 - slow), r.end, story), added: min, ...(waiting ? { waiting } : {}) };
    if (second) {
      if (!g.bed2) this.plant("bed2", this.offer(`b-${r.id}`)[0], `b-${r.id}`, r.end);
      this.remember(g.bed2, story, 1);
      this.growBed("bed2", second * (1 - slow), r.end, story);
    }

    if (pest) {
      out.damage = this.hit(pest, r, fm, grade, firstToday);
      if (out.damage.beaten) this.beat(pest, r, out);
    } else if (g.tutorialDone) {
      // close to an exam the path waits at the next stop, so pests don't pile up behind it
      g.explored += fm;
      if (this.examNear(r.start)) g.explored = Math.min(g.explored, Math.max(g.explored - fm, this.stops()[g.stop]));
    }

    // exam storms: 1 damage per focused minute on that subject, nearest exam first
    out.exams = this.examHits(r, fm);

    this.book(r, out, day, dayRec, fm);
    this.planCheck(day, dayRec, out);

    // the flower crown for a 12 week streak
    if (!g.items.some((i) => i.base === "crown")) {
      const s = this.streakAsOf(day);
      if (s.weeks >= T.crownWeeks) this.addItem({ base: "crown", rarity: "common", from: `A ${T.crownWeeks} week streak` }, `u-crown`, r.end);
      else if (g.dayCrown && s.days >= T.crownDays) this.addItem({ base: "crown", rarity: "common", from: `A ${T.crownDays} day streak` }, `u-crown`, r.end);
    }

    this.openTabs(day);
    const opened = [...g.opened].filter((t) => !tabs.has(t));
    if (opened.length) out.opened = opened;
    const c = this.openChoice();
    if (c?.ready && c.pair >= g.offered) { out.choice = c.pair; g.offered = c.pair + 1; }
  }

  /** Rain Barrel: rest days since your last round each water your plant, up to 2 in a week. */
  rain(day: string, at: number, out: RoundOutcome) {
    if (!this.has("rainBarrel") || !this.lastDay) return;
    const g = this.g, gap = Math.min(60, daysBetween(this.lastDay, day));
    let n = 0;
    for (let k = gap - 1; k >= 1; k--) {
      const week = weekKey(addDays(day, -k));
      if (week !== g.rain.week) g.rain = { week, used: 0 };
      if (g.rain.used < T.rainPerWeek) { g.rain.used++; n++; }
    }
    if (!n) return;
    out.rain = n * T.rainMin * T.grades.good.mult;
    this.grow(out.rain, at);
    out.perks.push(`Rain Barrel: it rained ${n === 1 ? "on your rest day" : `on ${n} rest days`} and your plant grew`);
  }

  /** Today's exam plan: once every block's subject has its minutes, the plan is kept and pays a
   *  little Nectar. Once a day, and only for a real plan. */
  planCheck(day: string, dayRec: { subjects: Record<string, number> }, out: RoundOutcome) {
    const pd = this.g.planDays.get(day);
    if (!pd || pd.kept || !planDone(pd.blocks, dayRec.subjects)) return;
    pd.kept = true;
    if (pd.blocks.reduce((a, b) => a + b.min, 0) < T.planKeptMinMin) return;
    this.g.nectar += T.planKeptNectar;
    out.planKept = T.planKeptNectar;
    out.perks.push(`Today's plan done: +${T.planKeptNectar} Nectar`);
  }

  /** Time studied: the day, the subject and the total. */
  book(r: RoundRecord, out: RoundOutcome, day: string, dayRec: DayRec, fm: number) {
    const g = this.g;
    dayRec.min += fm; dayRec.rounds++;
    if (dayRec.min >= T.streakDayMin) dayRec.counts = true; // for good, whatever the number is later
    if (dayRec.min >= Math.max(T.swingGoalMin, r.goal ?? T.usualGoalMin)) dayRec.goalMet = true;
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
      // the small one from level 5: once, and never in place of another
      if (!gift && g.level >= T.firstGiftLevel && !g.owned.has(FIRST_GIFT.key)) { gift = FIRST_GIFT.key; g.owned.add(gift); }
      gains.push({ level: g.level, gift });
    }
  }

  // ---------- growing ----------
  growthMult(grade: "clean" | "good", firstToday: boolean, r: RoundRecord, dayRec: DayRec, out: RoundOutcome): number {
    let m: number = T.grades[grade].mult;
    if (this.has("goldenHour") && firstToday) { m *= 1 + T.goldenHour; out.perks.push("Golden Hour: your first round today grew half as much again"); }
    if (this.has("mixedBorder") && !dayRec.mixed && dayRec.rounds > 0 && !((r.subject || "General") in dayRec.subjects)) {
      dayRec.mixed = true;
      m *= 1 + T.mixedBorder;
      out.perks.push("Mixed Border: a second subject grew half as much again");
    }
    const outfit = this.eq("outfit");
    if (outfit.base === "apron") m *= 1 + T.apronGrowth[outfit.rarity];
    return m * (1 + 0.05 * this.lg("growth"));
  }
  /** How much a pest slows your plant. */
  slowdown() {
    const o = this.eq("outfit");
    return o.base === "cloak" ? T.cloakSlow[o.rarity] : T.pestSlow;
  }

  /** Writes a round (or the share of it a plant had) into the plant's story. */
  remember(p: Growing | null, s: Story, share: number) {
    if (!p || share <= 0) return;
    const m = s.fm * share, subj = s.r.subject || "General";
    p.rounds++;
    p.focusMin += m;
    if (s.grade === "clean") p.cleanMin += m;
    p.subjects[subj] = (p.subjects[subj] ?? 0) + m;
    if (!p.best || s.score > p.best.score || (s.score === p.best.score && s.fm > p.best.minutes)) p.best = { score: s.score, minutes: s.fm, at: s.r.end, subject: subj };
  }

  /** Grows your plant. When it blooms you are offered a few seeds and Shrubert plants one straight
   *  away with the minutes left over, so nothing is wasted while you choose. Minutes with nothing
   *  picked are saved for your first plant, up to T.bankMaxMin. */
  grow(min: number, at: number, story?: Story): GrowthReport {
    const g = this.g, p = g.growing;
    if (!p) {
      const before = g.bank;
      g.bank = Math.min(T.bankMaxMin, g.bank + min);
      return { species: null, added: min, before: 0, after: 0, need: 0, banked: g.bank - before };
    }
    const before = p.grown;
    this.growBed("growing", min, at, story);
    return { species: p.species, added: min, before, after: Math.min(before + min, p.need), need: p.need, banked: 0 };
  }
  growBed(bed: "growing" | "bed2", min: number, at: number, story?: Story) {
    const g = this.g;
    let p = g[bed]!;
    p.grown += min;
    for (let k = 0; p.grown >= p.need && k < T.replantMax; k++) {
      const left = p.grown - p.need;
      this.finishPlant(bed, at);
      const id = `${p.id.replace(/~\d+$/, "")}~${g.garden.length}`;
      const seeds = this.offer(id);
      if (bed === "growing") g.seeds = seeds;
      p = this.plant(bed, seeds[2] ?? seeds[0], id, at);
      p.grown += left;
      if (story && min > 0) this.remember(p, story, Math.min(1, left / min));
    }
    if (p.grown >= p.need) p.grown = p.need - 1; // past the cap, it finishes next round
  }

  /** The seeds a bloom offers: a quick one, a slow one and a surprise (the one that gets planted),
   *  from the kinds you've grown least. A kind only comes back once every open kind has had a turn. */
  offer(key: string): string[] {
    const g = this.g, r = rng(`seeds:${key}`);
    const count = new Map<string, number>();
    const add = (sp?: string) => { if (sp) count.set(sp, (count.get(sp) ?? 0) + 1); };
    for (const p of g.garden) add(p.species);
    // what's in the other bed counts as grown (a plant that just finished is already in the garden)
    for (const p of [g.growing, g.bed2]) if (p && p.grown < p.need) add(p.species);
    const open = unlockedSpecies(g, this.day).map((sp) => ({ sp, n: count.get(sp.key) ?? 0 })).sort((a, b) => a.n - b.n || a.sp.bloomMin - b.sp.bloomMin);
    const taken = new Set<string>();
    const take = (from: typeof open) => {
      const free = from.filter((x) => !taken.has(x.sp.key));
      if (!free.length) return null;
      const x = pick(r, free).sp.key;
      taken.add(x);
      return x;
    };
    // the least-grown kinds left, quickest first
    const least = () => { const free = open.filter((x) => !taken.has(x.sp.key)); return free.filter((x) => x.n === free[0].n); };
    const third = (xs: typeof open) => Math.max(1, Math.ceil(xs.length / 3));
    const surprise = take(least());
    const quick = open.length > 1 ? take(least().slice(0, third(least()))) : null;
    const slow = open.length > 2 ? take(least().slice(-third(least()))) : null;
    const more: (string | null)[] = [];
    for (let k = T.seedsOffered; this.has("seedSwap") && k < T.seedSwap && taken.size < open.length; k++) more.push(take(least()));
    return [quick, slow, surprise, ...more].filter((x): x is string => !!x);
  }

  rareLook() {
    const charm = this.eq("charm");
    return T.rareLook + (charm.base === "acorn" ? T.acornLook[charm.rarity] : 0) + 0.02 * this.lg("rarity");
  }

  finishPlant(bed: "growing" | "bed2", at: number) {
    const g = this.g, p = g[bed]!;
    const sp = speciesOf(p.species);
    const golden = this.golden(p, at);
    const r = rng(`look:${p.id}`);
    const bee = this.has("busyBee") && (g.garden.length + 1) % T.beeEvery === 0;
    const rolled = r() < this.rareLook() || bee ? pick(r, looksFor(p.species)).key : null;
    const done: GardenPlant = {
      id: p.id, species: p.species, region: sp.region, started: p.started, finished: at, rounds: p.rounds, focusMin: p.focusMin,
      subjects: { ...p.subjects }, best: p.best ? { ...p.best } : null, golden, trait: p.seedTrait ?? rolled, nickname: "", spot: this.nextSpot(), ...(p.cw ? { cw: p.cw } : {}),
    };
    g.garden.push(done);
    this.blooms.push(done);
    g.kindsFinished.add(p.species);
    g[bed] = null;
  }

  /** The Clean minutes the next golden plant takes. */
  goldenNeed() { return Math.round((this.g.golden.first ? T.goldenFirstMin : T.goldenEveryMin) * (1 - T.goldenGilded * this.lg("gilded"))); }
  /** Does this plant come out golden? A golden seed or a promise from before 0.8.0 costs nothing, then a
   *  beaten storm's golden bloom is used, then your Clean hours. */
  golden(p: Growing, at: number): boolean {
    const g = this.g;
    if (p.seedGolden || (p.onCourse && cleanShare(p) >= shareBefore(this.lg("gilded"))) || (g.goldenUntil && dayKey(at) <= g.goldenUntil)) return true;
    if (g.golden.owed > 0) { g.golden.owed--; return true; }
    const need = this.goldenNeed();
    if (g.golden.min < need) return false;
    g.golden.min -= need;
    g.golden.first = false;
    return true;
  }

  nextSpot() { return this.g.garden.reduce((m, x) => Math.max(m, x.spot + 1), 0); }

  /** Cuttings: a kind you've grown before comes back in a colour you haven't found. */
  colour(species: string, id: string): string | undefined {
    const f = floraOf(species);
    if (!f || !this.has("cuttings")) return undefined;
    const got = new Set(this.g.garden.filter((p) => p.species === species).map((p) => p.cw ?? colourFor(f, p.id).key));
    const fresh = f.colours.filter((c) => !got.has(c.key));
    return got.size && fresh.length ? pick(rng(`cutting:${id}`), fresh).key : undefined;
  }

  /** Starts a plant. It takes saved minutes, up to 90% of its grow time. */
  plant(bed: "growing" | "bed2", species: string, id: string, at: number): Growing {
    const g = this.g, need = speciesOf(species).bloomMin;
    let start = 0.05 * this.lg("seedling");
    let fromBank = 0;
    if (bed === "growing") {
      // your very first plant starts half grown, so the first one comes on your first day
      if (!g.garden.length && !this.firstStarted) start += T.firstPlantStart;
      this.firstStarted = true;
      fromBank = Math.max(0, Math.min(g.bank, need * (T.bankStartMax - start)));
      g.bank -= fromBank;
    }
    const cw = this.colour(species, id);
    const p: Growing = { id, species, started: at, grown: need * start + fromBank, need, rounds: 0, focusMin: 0, cleanMin: 0, subjects: {}, best: null, ...(cw ? { cw } : {}) };
    if (g.packets > 0) { g.packets--; p.seedTrait = pick(rng(`packet:${id}`), looksFor(species)).key; }
    g[bed] = p;
    return p;
  }

  // ---------- fighting a pest ----------
  hit(boss: Boss, r: RoundRecord, fm: number, grade: "clean" | "good", firstToday: boolean): DamageReport {
    const tool = this.eq("tool"), outfit = this.eq("outfit");
    const power = itemPower(tool), mult = T.grades[grade].mult;
    const bonuses: DamageReport["bonuses"] = [];
    if (outfit.base === "bee") bonuses.push({ label: "beekeeper suit", x: 1 + T.beeDamage[outfit.rarity] });
    if (this.lg("slayer") && boss.kind === "guardian") bonuses.push({ label: "Giant slayer", x: 1 + 0.05 * this.lg("slayer") });
    if (this.has("doubleSwing") && firstToday && this.lastDay && this.lastDay !== this.day && this.g.days.get(this.lastDay)?.goalMet) bonuses.push({ label: "Double Swing", x: T.swingMult });
    if (boss.mechanics.includes("shielded") && boss.shieldUp) {
      if (grade === "good") boss.goods = (boss.goods ?? 0) + 1;
      if (grade === "clean" || boss.goods! >= T.shieldGoods) { boss.shieldUp = false; bonuses.push({ label: "shield broken", x: 1 }); }
      else bonuses.push({ label: "shield", x: 0.5 });
    }
    if (boss.mechanics.includes("bark") && fm >= T.longRoundMin) bonuses.push({ label: "long round vs bark", x: 2 });
    if (boss.mechanics.includes("restless")) {
      const s = r.subject || "General", last = this.g.lastStudied[s];
      if (s !== "General" && (last === undefined || r.start - last >= 7 * DAY)) bonuses.push({ label: "fresh subject", x: 2 });
    }
    let raw = fm * power * mult;
    for (const b of bonuses) raw *= b.x;
    if (this.has("acornToss") && r.onTime) { bonuses.push({ label: "Shrubert's acorn", x: 1 }); raw += T.acornMin * power; }
    const before = boss.hp;
    boss.hp = Math.max(0, Math.round(before - raw));
    boss.rounds++;
    return { boss: { ...boss, mechanics: [...boss.mechanics] }, before, after: boss.hp, dmg: before - boss.hp, minutes: fm, power, mult, bonuses, beaten: boss.hp <= 0, tool: { ...tool } };
  }

  beat(boss: Boss, r: RoundRecord, out: RoundOutcome) {
    const g = this.g;
    g.bossesBeaten.push({ boss: { ...boss }, at: r.end, rounds: boss.rounds });
    g.pest = null;
    g.tutorialDone = true;
    g.opened.add("hero");
    const growth = g.held * (this.has("compost") ? T.compost : 1);
    g.held = 0;
    if (growth > 0) this.grow(growth, r.end);
    let nectar = boss.kind === "guardian" ? T.winNectar.guardian : T.winNectar.raider;
    if (boss.kind === "raider") nectar += this.loot(r, boss, out);
    else {
      out.loot = "gear";
      out.drop = boss.kind === "tutorial"
        ? this.addItem({ base: "trowel", rarity: "uncommon", from: `Dropped by ${boss.the}`, region: 0 }, `d-${r.id}`, r.end)
        : this.guardianTool(r, boss);
      out.equippedDrop = this.useIfBetter(out.drop);
    }
    g.nectar += nectar;
    out.win = { boss: { ...boss }, nectar, growth };
    if (boss.kind === "guardian") {
      g.region++;
      g.explored = 0;
      g.stop = 0;
      out.regionOpened = g.region;
    }
  }

  /** A small pest drops gear, a seed packet or a pouch of Nectar, a third of the time each. */
  loot(r: RoundRecord, boss: Boss, out: RoundOutcome): number {
    const g = this.g, rr = rng(`drop:${r.id}`), x = rr(), gear = 1 / 3 + 0.04 * this.lg("lucky");
    if (x < gear) {
      let rarity = roll(rr(), T.dropOdds);
      if (g.pity >= T.pityAfter && rank(rarity) < rank("rare")) rarity = "rare";
      // only something you don't have, or a better one than yours
      const best = (b: string) => Math.max(-1, ...g.items.filter((i) => i.base === b).map((i) => rank(i.rarity)));
      const can = [...SLOT_BASES.outfit, ...SLOT_BASES.charm, ...SLOT_BASES.hat].filter((b) => BASES[b].fromRegion <= g.region && (BASES[b].slot === "hat" ? best(b) < 0 : best(b) < rank(rarity)));
      const fresh = can.filter((b) => best(b) < 0);
      if (can.length) {
        g.pity = rank(rarity) >= rank("rare") ? 0 : g.pity + 1;
        const base = pick(rr, fresh.length && rr() < 0.6 ? fresh : can);
        out.loot = "gear";
        out.drop = this.addItem({ base, rarity: BASES[base].slot === "hat" ? "common" : rarity, from: `Dropped by ${boss.the}` }, `d-${r.id}`, r.end);
        out.equippedDrop = this.useIfBetter(out.drop);
        return 0;
      }
    }
    if (x < gear + (1 - gear) / 2) { out.loot = "packet"; g.packets++; return 0; }
    out.loot = "nectar";
    return T.pouchNectar;
  }

  /** A guardian always drops a tool made in its own region. */
  guardianTool(r: RoundRecord, boss: Boss): Item {
    const g = this.g, rr = rng(`drop:${r.id}`);
    const rarity = roll(rr(), T.guardianOdds);
    const can = SLOT_BASES.tool.filter((b) => BASES[b].fromRegion <= g.region);
    const fresh = can.filter((b) => !g.items.some((i) => i.base === b));
    return this.addItem({ base: pick(rr, fresh.length && rr() < 0.6 ? fresh : can), rarity, from: `Dropped by ${boss.the}` }, `d-${r.id}`, r.end);
  }

  /** A stronger tool, or a better one of what you're wearing, goes straight on. */
  useIfBetter(it: Item): boolean {
    const now = this.eq(it.slot);
    const better = it.slot === "tool" ? itemPower(it) > itemPower(now) + 1e-9 : it.base === now.base && rank(it.rarity) > rank(now.rarity);
    if (better) this.g.equipped[it.slot] = it.id;
    return better;
  }

  addItem(o: { base: string; rarity: Rarity; from: string; region?: number }, id: string, at: number): Item {
    const it: Item = { id, base: o.base, slot: BASES[o.base].slot, rarity: o.rarity, region: o.region ?? this.g.region, traits: [], from: o.from, got: at };
    this.g.items.push(it);
    return it;
  }

  // ---------- exams ----------
  examHits(r: RoundRecord, fm: number): ExamHit[] {
    const list = openFor(this.exams, r);
    let left = fm;
    const hits: ExamHit[] = [];
    for (const e of list) {
      const p = this.prog(e.id);
      if (left <= 0) break;
      const room = (inWindow(e, r) ? e.goalMin : headStart(e)) - p.progress;
      if (p.beatenAt !== null || room <= 0) continue;
      const take = Math.min(left, room);
      const before = p.progress;
      p.progress += take;
      left -= take;
      const beaten = p.progress >= e.goalMin;
      let nectar = 0, grew = 0;
      if (beaten) {
        p.beatenAt = r.end;
        nectar = Math.round(T.examNectarPerHour * e.goalMin / 60);
        p.nectar = nectar;
        this.g.nectar += nectar;
        // a short quiz gives a share of the rainbow, so a pile of them can't grow a garden by itself
        const share = Math.min(1, e.goalMin / T.stormFullMin);
        if (this.has("rainbowWeek") && share === 1) this.g.golden.owed++;
        // the rainbow: your plant grows a quarter of its grow time
        grew = (this.g.growing ? this.g.growing.need * T.stormGrowShare : T.stormBankMin) * share;
        this.grow(grew, r.end);
      }
      hits.push({ exam: e, minutes: take, before, after: p.progress, beaten, nectar, grew });
    }
    return hits;
  }

  // ---------- streak ----------
  /** The weekly streak. `days` is the old daily run, which the day crown still goes by: a rest day a week
   *  doesn't end it, nor does one spare day for each full week. `bestDays` is the record Stats shows,
   *  and that is plain: study days in a row, with none missed. */
  streakAsOf(untilDay: string): StreakInfo {
    const days = this.g.days, away = this.g.away;
    const info: StreakInfo = { weeks: 0, bestWeeks: 0, weekDays: 0, weekMilestones: [], todayCounts: false, days: 0, bestDays: 0 };
    const isAway = (k: string) => away.some((h) => k >= h.from && k <= h.to);
    const keys = [...days.keys()].sort();
    if (!keys.length) return info;
    let d = keys[0], week = weekKey(d), weekDays = 0, weeksDone = 0, awayDays = 0;
    let rested = false, spare = 0, inRow = 0;
    const reach = (weeks: number) => {
      info.bestWeeks = Math.max(info.bestWeeks, weeks);
      for (const m of T.weekMilestones) if (weeks >= m && !info.weekMilestones.includes(m)) info.weekMilestones.push(m);
    };
    while (daysBetween(d, untilDay) >= 0) {
      const wk = weekKey(d);
      if (wk !== week) {
        // a finished week with 2+ study days keeps the streak going, any other ends it, unless you were
        // on holiday for most of it: then the streak sleeps
        if (weekDays >= T.weekStreakDays) weeksDone++;
        else if (awayDays < T.holidayWeekDays) weeksDone = 0;
        reach(weeksDone);
        if (weekDays >= T.fullWeekDays) spare = Math.min(T.maxFreezes, spare + 1);
        week = wk; weekDays = 0; awayDays = 0; rested = false;
      }
      if (isAway(d)) awayDays++;
      if (days.get(d)?.counts) {
        weekDays++;
        info.days++;
        info.bestDays = Math.max(info.bestDays, ++inRow);
        if (d === untilDay) info.todayCounts = true;
      } else {
        inRow = 0;
        if (d !== untilDay && info.days > 0 && !isAway(d)) { // today isn't over, so it can't end the run yet
          if (!rested) rested = true;
          else if (spare > 0) spare--;
          else info.days = 0;
        }
      }
      d = addDays(d, 1);
    }
    // this week joins the streak once it has its 2 days; until then it can't break it
    info.weekDays = weekDays;
    let ahead = awayDays; // the whole of this week, also the days still to come
    for (let k = addDays(untilDay, 1); weekKey(k) === week; k = addDays(k, 1)) if (isAway(k)) ahead++;
    if (weekDays < T.weekStreakDays && ahead >= T.holidayWeekDays) info.asleep = true;
    info.weeks = weeksDone + (weekDays >= T.weekStreakDays ? 1 : 0);
    reach(info.weeks);
    return info;
  }

  // ---------- choices ----------
  reject(c: Choice, why: string) { this.g.rejected.push({ choice: c, why }); }

  /** The lowest ability choice your level has opened and you haven't made. */
  openChoice(): Game["choice"] {
    const g = this.g;
    if (!g.opened.has("hero")) return null;
    const pair = PAIRS.findIndex((_, i) => !g.picks[i] && !g.kept.includes(i));
    if (pair < 0 || g.level < T.abilityLevel[pair]) return null;
    const nectar = T.abilityNectar[pair];
    return { pair, nectar, ready: g.nectar + 1e-9 >= nectar };
  }

  choice(c: Choice) {
    const g = this.g;
    this.day = dayKey(c.at);
    this.blooms = [];
    this.make(c);
    this.openTabs(this.day);
  }

  make(c: Choice) {
    const g = this.g;
    switch (c.kind) {
      case "grow": {
        const sp = ALL_SPECIES.find((x) => x.key === c.species);
        if (!sp || !canPlant(g, sp, this.day)) return this.reject(c, sp?.month ? "that plant isn't in season" : "that plant isn't found yet");
        const p = g.growing;
        if (!p) { this.plant("growing", sp.key, `p-${c.id}`, c.at); return; }
        if (p.species === sp.key) return this.reject(c, "you're already growing that");
        // changing your mind keeps the growth and the story; only the plant changes
        p.species = sp.key;
        p.need = sp.bloomMin;
        const cw = this.colour(sp.key, p.id);
        if (cw) p.cw = cw; else delete p.cw;
        this.growBed("growing", 0, c.at); // it may already have enough to bloom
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
      case "pick": {
        if (!PAIRS[c.pair]) return this.reject(c, "no such choice");
        if (g.kept.includes(c.pair)) return this.reject(c, "you already have both");
        const had = g.picks[c.pair];
        if (had) {
          // swapping is free. It starts the next study day, so one round can't have both
          if (had.side === c.side) return this.reject(c, "you already chose that");
          const now = sideOn(had, this.day);
          g.picks[c.pair] = now === c.side ? { side: c.side } : { side: c.side, was: now, from: addDays(this.day, 1) };
          return;
        }
        if (!g.opened.has("hero")) return this.reject(c, "beat your first pest first");
        if (g.level < T.abilityLevel[c.pair]) return this.reject(c, `opens at level ${T.abilityLevel[c.pair]}`);
        const cost = T.abilityNectar[c.pair];
        if (g.nectar + 1e-9 < cost) return this.reject(c, "not enough Nectar");
        g.nectar -= cost;
        g.nectarSpent += cost;
        g.picks[c.pair] = { side: c.side };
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
            if (!canWear(c.trait, p.species)) return this.reject(c, "this plant can't show that look");
            if (p.seedTrait === c.trait) return this.reject(c, "it already has that look");
            p.seedTrait = c.trait;
          }
        } else g.owned.add(it.key);
        g.nectar -= it.price;
        g.nectarShop += it.price;
        return;
      }
      case "ascend": {
        if (!this.canAscend()) return this.reject(c, "not yet");
        if (g.pest) return this.reject(c, "beat the pest first");
        if (!g.picks[c.pair]) return this.reject(c, "keep a choice you've made");
        g.kept = [...g.kept, c.pair].sort();
        g.ascensions++;
        g.peakLevel = Math.max(g.peakLevel, g.level);
        // your level and choices start again; the Nectar they cost comes back to spend as they reopen
        g.level = 1; g.xp = 0; g.xpCost = T.levelCost(1);
        g.picks = PAIRS.map(() => null);
        g.offered = 0;
        g.nectar += g.nectarSpent;
        g.nectarSpent = 0;
        return;
      }
      case "holiday": {
        // only ahead of time: a holiday is planned, it never mends a week already missed
        const tomorrow = addDays(this.day, 1), days = daysBetween(c.from, c.to) + 1;
        if (c.from < tomorrow) return this.reject(c, "a holiday can start tomorrow at the earliest");
        if (days < 1 || c.from > addDays(this.day, 366)) return this.reject(c, "pick the first and the last day");
        if (g.away.some((h) => c.from <= h.to && c.to >= h.from)) return this.reject(c, "you already have a holiday then");
        for (const end of [c.to, ...g.away.map((h) => h.to)]) { // in any 12 months
          const start = addDays(end, -364);
          const n = [...g.away, c].reduce((a, h) => a + Math.max(0, daysBetween(h.from < start ? start : h.from, h.to > end ? end : h.to) + 1), 0);
          if (n > T.holidayDaysAYear) return this.reject(c, `holidays can be ${T.holidayDaysAYear / 7} weeks in a year at most`);
        }
        g.away = [...g.away, { from: c.from, to: c.to }].sort((a, b) => (a.from < b.from ? -1 : 1));
        return;
      }
      case "holidayEnd": {
        const h = g.away.find((x) => x.from === c.from);
        if (!h || h.to < this.day) return this.reject(c, "that holiday is over");
        // one that has begun ends yesterday, so the days that were away stay away
        g.away = h.from >= this.day ? g.away.filter((x) => x !== h) : g.away.map((x) => (x === h ? { ...h, to: addDays(this.day, -1) } : x));
        return;
      }
      case "devExplore": {
        if (!g.pest && g.tutorialDone) g.explored += c.minutes;
        const small = this.stops().slice(0, -1);
        if (c.minutes >= 600) g.stop = small.filter((m) => m <= g.explored).length; // straight to the guardian
        return;
      }
      case "devRaider": {
        if (!g.pest) g.force = true;
        return;
      }
      case "planDay": {
        if (dayKey(c.at) !== c.day) return this.reject(c, "a plan is only for its own day");
        // adding or moving an exam, or a change of hours, can change today's plan until it's done
        if (g.planDays.get(c.day)?.kept) return this.reject(c, "today's plan is already done");
        // every block has to belong to an exam you're revising for that day
        const ok = c.blocks.every((b) => this.exams.some((e) => {
          const on = examDay(e.date);
          return e.subject.toLowerCase() === b.subject.toLowerCase() && e.created <= c.at && on >= c.day && c.day >= addDays(on, -examWindowDays(e.goalMin));
        }));
        if (!ok) return this.reject(c, "that plan doesn't match your exams");
        // rounds already done today count (the plan is fixed from the start of the day), but a plan
        // set after its work was done gives no reward
        const rec = g.days.get(c.day);
        g.planDays.set(c.day, { blocks: c.blocks, at: c.at, kept: !!rec && planDone(c.blocks, rec.subjects) });
        return;
      }
    }
  }

  // ---------- things that depend on "now" ----------
  canAscend() { const n = this.g.kept.length; return n < T.ascendMax && this.g.region >= T.ascendRegions * (n + 1); }

  /** Tabs open one at a time as there is something in them, and stay open. */
  openTabs(day: string) {
    const g = this.g;
    if (g.nectar >= T.shopFromNectar) g.opened.add("shop");
    const first = [...g.days.keys()].reduce((a, b) => (b < a ? b : a), day);
    if (daysBetween(first, day) + 1 >= T.statsFromDay) g.opened.add("stats");
  }

  finish(now: number) {
    const g = this.g;
    g.now = now;
    g.today = this.day = dayKey(now);
    g.todayMin = g.days.get(g.today)?.min ?? 0;
    g.streak = this.streakAsOf(g.today);
    // opening the app after a week or more away shows a calm garden: the pest has already left
    // (the next round settles it the same way)
    g.wanderedOff = this.wander(g.today, now);
    this.openTabs(g.today);
    g.ascendReady = this.canAscend();
    g.goldenNeed = this.goldenNeed();
    g.choice = this.openChoice();
    g.stops = this.stops();
    g.next = this.next(g.today);
    const due = !g.pest && g.next.in <= 0;
    g.pestWaits = due ? this.examNear(now) : null;
    g.pestDue = due && !g.pestWaits;
    const all: ExamState[] = this.exams.map((e) => {
      const p = this.prog(e.id);
      const daysLeft = daysBetween(g.today, examDay(e.date));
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

const rank = (k: Rarity) => RARITIES.indexOf(k);
/** A rarity, from a number in 0 to 1 and the odds of each. */
function roll(x: number, odds: Partial<Record<Rarity, number>>): Rarity {
  let acc = 0, last: Rarity = "common";
  for (const k of RARITIES) { if (!odds[k]) continue; last = k; acc += odds[k]; if (x < acc) return k; }
  return last;
}
/** Has every subject in a day's plan had its minutes? */
function planDone(blocks: PlanDayBlock[], studied: Record<string, number>): boolean {
  const have: Record<string, number> = {}, need: Record<string, number> = {};
  for (const [k, v] of Object.entries(studied)) have[k.toLowerCase()] = (have[k.toLowerCase()] ?? 0) + v;
  for (const b of blocks) need[b.subject.toLowerCase()] = (need[b.subject.toLowerCase()] ?? 0) + b.min;
  return Object.entries(need).every(([k, m]) => (have[k] ?? 0) >= m - 1);
}

/** What a round does to a pest with a tool, before anything special. */
export const roundDamage = (tool: Item, grade: "clean" | "good", minutes = 25) => Math.round(minutes * itemPower(tool) * T.grades[grade].mult);
