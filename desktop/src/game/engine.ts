// The game engine. Everything earned is worked out by replaying the round log and the stored
// choices in time order (progression doc: "Everything earned is calculated from the session
// log. Only choices are stored separately"). Pure TypeScript, no UI, no storage.

import { T, RARITIES, type Grade, type Rarity } from "./tuning";
import { REGIONS, BASES, BRANCHES, MECHANICS, RAIDERS, RARE_TRAITS, RECIPES, SLOT_BASES, TRAITS, region as regionAt, nodeId, type Family, type Mechanic, type Slot } from "./content";
import { hash, pick, rng, shuffle } from "./rng";
import type { Boss, Choice, DamageReport, Exam, ExamHit, ExamState, Held, Item, LevelGain, Plant, RoundOutcome, RoundRecord, StreakInfo } from "./types";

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
  greenThumb: "grower-1", softSoil: "grower-2", fullBasket: "grower-3", seedPouch: "grower-4", deepRoots: "grower-5",
  compostHeap: "grower-6", morningDew: "grower-7", quickBloom: "grower-8", goldenTouch: "grower-9", greenhouse: "grower-10",
  sunLover: "grower-11", seedSwap: "grower-12", thickStems: "grower-13", patient: "grower-14", secondBloom: "grower-15",
  firmGrip: "warden-1", firstStrike: "warden-2", weakSpot: "warden-3", steadyHands: "warden-4", sharpEdges: "warden-5",
  longSwing: "warden-6", knowFoe: "warden-7", cleanCut: "warden-8", secondWind: "warden-9", guardiansBane: "warden-10",
  quickStudy: "warden-11", toolCare: "warden-12", pestWard: "warden-13", rally: "warden-14", lastStand: "warden-15",
  sharpEyes: "seeker-1", forager: "seeker-2", goodOdds: "seeker-3", keenEye: "seeker-4", treasureNose: "seeker-5",
  salvager: "seeker-6", fieldNotes: "seeker-7", wildSeeds: "seeker-8", doubleTake: "seeker-9", magpie: "seeker-10",
  rareRoots: "seeker-11", trailMaps: "seeker-12", luckyClover: "seeker-13", gemCutter: "seeker-14", heirloomEye: "seeker-15",
} as const;

export function nodeInfo(id: string) {
  const [b, n] = id.split("-");
  const branch = BRANCHES.find((x) => x.key === b)!;
  const i = Number(n) - 1;
  return { branch, index: i, node: branch.nodes[i], buds: T.budCost[i], nectar: T.nodeNectar[i + 1] ?? 0 };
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
  return T.basePower * Math.pow(T.regionPowerStep, it.region) * T.rarityPower[it.rarity] * (1 + T.upgradeStep * it.upgrade);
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
    if (b.key === "apron") return `${pct(T.apronBonus[it.rarity])} materials from harvests`;
    return `${pct(T.outfitBonus[it.rarity])} damage to ${b.family}`;
  }
  if (b.slot === "charm") {
    if (b.key === "acorn") {
      const n = T.acornEvery[it.rarity], k = T.acornSeeds[it.rarity];
      return n === 1 ? `+${k} seed${k > 1 ? "s" : ""} every Clean round` : `+1 seed every ${n} Clean rounds`;
    }
    if (b.key === "stone") {
      const d = T.stoneEveryDays[it.rarity], k = T.stoneNectar[it.rarity];
      return d === 7 ? "+1 Nectar on the first Clean round each week" : d === 1 ? `+${k} Nectar on the first Clean round each day` : `+1 Nectar on a Clean round every ${d} days`;
    }
    const n = T.sundialEvery[it.rarity], k = T.sundialNectar[it.rarity];
    return n === 1 ? `+${k} Nectar every round of 50+ minutes` : `+1 Nectar every ${n} rounds of 50+ minutes`;
  }
  return "Looks only";
}
export function upgradeCost(it: Item, toolCare: boolean): { material: string; amount: number; nectar: number } | null {
  const step = it.upgrade + 1;
  if (step > T.maxUpgrade) return null;
  const amount = Math.ceil(T.upgradeMaterial(step) * (toolCare ? 0.8 : 1));
  return { material: regionAt(it.region).material, amount, nectar: T.upgradeNectar[step] ?? 0 };
}

// ---------- plants ----------
export const ALL_SPECIES = REGIONS.flatMap((r, i) => r.species.map((s) => ({ ...s, region: i })));
export const speciesOf = (key: string) => ALL_SPECIES.find((s) => s.key === key)!;
/** 0 seed, 1 sprout, 2 leafy, 3 bud, 4 bloom */
export function plantStage(p: Plant): number {
  if (p.grown >= p.nextBloomAt) return 4;
  if (p.harvests > 0) return 3; // regrowing after a harvest
  const f = p.grown / speciesOf(p.species).bloomMin;
  return f < 0.05 ? 0 : f < 0.35 ? 1 : f < 0.7 ? 2 : 3;
}
export const plantBloomed = (p: Plant) => p.grown >= p.nextBloomAt;

// ---------- game ----------
export interface DeckState { order: boolean[]; pos: number; n: number }

export interface Game {
  now: number;
  today: string;
  totalMin: number;
  todayMin: number;
  level: number;
  xp: number; // into the current level
  xpCost: number;
  budsTotal: number;
  budsSpent: number;
  learned: Set<string>;
  paidNectar: Set<string>;
  nectar: number;
  seeds: { normal: number; golden: number };
  seedCarry: number;
  materials: Record<string, number>;
  plots: (Plant | null)[];
  plotCount: number;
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
  pity: number;
  decks: { normal: DeckState; golden: DeckState };
  exams: ExamState[];
  jars: ExamState[];
  streak: StreakInfo;
  days: Map<string, { min: number; rounds: number; subjects: Record<string, number> }>;
  subjects: Record<string, number>;
  lastStudied: Record<string, number>;
  outcomes: Map<string, RoundOutcome>;
  bossesBeaten: { boss: Boss; at: number; rounds: number }[];
  rejected: { choice: Choice; why: string }[];
  rareFound: Set<string>;
  // counters
  cleanRounds: number;
  goodRounds: number;
  longRounds: number;
  seedCount: number;
  lastStoneDay: string | null;
  swapWeek: string | null;
  giftDays: Set<string>;
  firstDropWeeks: Set<string>;
}

export interface ReplayInput {
  rounds: RoundRecord[];
  choices: Choice[];
  exams: Exam[];
  created?: number; // when the profile was made
}

const STARTERS: Item[] = [
  { id: "s-trowel", base: "trowel", slot: "tool", rarity: "common", region: 0, upgrade: 0, traits: [], from: "Your starter tool", got: 0 },
  { id: "s-apron", base: "apron", slot: "outfit", rarity: "common", region: 0, upgrade: 0, traits: [], from: "Your starter outfit", got: 0 },
  { id: "s-acorn", base: "acorn", slot: "charm", rarity: "common", region: 0, upgrade: 0, traits: [], from: "Your starter charm", got: 0 },
  { id: "s-straw", base: "straw", slot: "hat", rarity: "common", region: 0, upgrade: 0, traits: [], from: "Your starter hat", got: 0 },
];

function newDeck(kind: "normal" | "golden", n: number, extra: number): DeckState {
  const rare = T.rareCards[kind] + extra;
  const cards = Array.from({ length: T.deckSize }, (_, i) => i < rare);
  return { order: shuffle(rng(`deck:${kind}:${n}`), cards), pos: 0, n };
}

export function replay(input: ReplayInput, now: number): Game {
  const g: Game = {
    now, today: dayKey(now), totalMin: 0, todayMin: 0,
    level: 1, xp: 0, xpCost: T.levelCost(1), budsTotal: 0, budsSpent: 0, learned: new Set(), paidNectar: new Set(),
    nectar: 0, seeds: { normal: 0, golden: 0 }, seedCarry: 0, materials: {},
    plots: Array(T.startPlots).fill(null), plotCount: T.startPlots,
    items: STARTERS.map((x) => ({ ...x, traits: [...x.traits], got: input.created ?? 0 })),
    equipped: { tool: "s-trowel", outfit: "s-apron", charm: "s-acorn", hat: "s-straw" },
    region: 0, explored: 0, exploreNeed: T.regionHours(0) * 60, guardianReady: false, guardian: null,
    siege: null, held: { normal: 0, golden: 0, nectar: 0, growth: 0 }, siegeClock: 0, raiderEvery: T.raiderEveryMin,
    tutorialDone: false, raiderDue: false, raiderBlockedByExam: null, nextRaiderIn: T.tutorialAtMin, forceRaider: false,
    pity: 0, decks: { normal: newDeck("normal", 0, 0), golden: newDeck("golden", 0, 0) },
    exams: [], jars: [], streak: { current: 0, best: 0, freezes: 0, restUsedThisWeek: false, todayCounts: false, milestones: [], fullWeeks: 0 },
    days: new Map(), subjects: {}, lastStudied: {}, outcomes: new Map(), bossesBeaten: [], rejected: [], rareFound: new Set(),
    cleanRounds: 0, goodRounds: 0, longRounds: 0, seedCount: 0, lastStoneDay: null, swapWeek: null, giftDays: new Set(), firstDropWeeks: new Set(),
  };
  const sim = new Sim(g, input);
  sim.run();
  return g;
}

type Ev = { t: number; o: number; r?: RoundRecord; c?: Choice };

class Sim {
  examProg = new Map<string, { progress: number; beatenAt: number | null }>();
  constructor(public g: Game, public input: ReplayInput) {
    for (const e of input.exams) this.examProg.set(e.id, { progress: 0, beatenAt: null });
  }

  has(n: string) { return this.g.learned.has(n); }
  item(id: string) { return this.g.items.find((i) => i.id === id); }
  eq(slot: Slot) { return this.item(this.g.equipped[slot])!; }
  equippedItems() { return (["tool", "outfit", "charm", "hat"] as Slot[]).map((s) => this.eq(s)); }
  hasTrait(t: string) { return this.equippedItems().some((i) => i.traits.includes(t)); }
  mat() { return regionAt(this.g.region).material; }
  addMat(m: Record<string, number>, k: string, n: number) { m[k] = (m[k] ?? 0) + n; this.g.materials[k] = (this.g.materials[k] ?? 0) + n; }
  matHave(k: string) { return Math.floor((this.g.materials[k] ?? 0) + 1e-9); }

  run() {
    const evs: Ev[] = [
      ...this.input.rounds.map((r) => ({ t: r.end, o: 0, r })),
      ...this.input.choices.map((c) => ({ t: c.at, o: 1, c })),
    ].sort((a, b) => a.t - b.t || a.o - b.o);
    for (const e of evs) {
      if (e.t > this.g.now) break; // the Dev clock can move back; ignore the future
      if (e.r) this.round(e.r);
      else if (e.c) this.choice(e.c);
    }
    this.finish();
  }

  // ---------- rounds ----------
  examNear(at: number): Exam | null {
    const today = dayKey(at);
    for (const e of this.input.exams) {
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
    max = Math.round(max);
    return { kind, key, name, the, family, region: g.region, max, hp: max, mechanics, shieldUp: mechanics.includes("shielded"), startDay: dayKey(at), started: at, rounds: 0, secondWindUsed: false, firstRoundDone: false };
  }

  round(r: RoundRecord) {
    const g = this.g;
    const fm = wholeMin(r.focused);
    const day = dayKey(r.start);
    const score = focusScore(r);
    const grade = gradeOf(score);
    const counted = fm >= T.minRoundMin;
    const dayRec = g.days.get(day) ?? { min: 0, rounds: 0, subjects: {} };
    const todayBefore = dayRec.min;
    const out: RoundOutcome = {
      round: r, counted, score, grade, xp: 0, xpDoubled: 0, levelBefore: g.level, xpBefore: g.xp, levelAfter: g.level, xpAfter: g.xp, costAfter: g.xpCost,
      levels: [], nectar: 0, seeds: { normal: 0, golden: 0 }, held: false, arrived: null, damage: null, win: null, drop: null, gift: null,
      regionOpened: null, exams: [], todayMin: todayBefore, perks: [],
    };
    g.outcomes.set(r.id, out);
    // a short round earns nothing, but it is still time studied today
    if (!counted) return this.book(r, out, day, dayRec, fm);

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
    out.xp = fm + doubled;
    out.xpDoubled = doubled;
    this.addXp(out.xp, out.levels, r.end);
    out.levelAfter = g.level; out.xpAfter = g.xp; out.costAfter = g.xpCost;

    // Nectar
    let nectar = T.grades[grade].nectarPer25 * fm / 25;
    if (grade === "clean" && r.camera) nectar += T.cameraCleanBonusNectar;
    const charm = this.eq("charm");
    if (grade === "clean") g.cleanRounds++;
    if (grade === "good") g.goodRounds++;
    if (charm.base === "stone" && grade === "clean") {
      const every = T.stoneEveryDays[charm.rarity];
      const ok = every === 7 ? !g.lastStoneDay || weekKey(g.lastStoneDay) !== weekKey(day) : !g.lastStoneDay || daysBetween(g.lastStoneDay, day) >= every;
      if (ok) { g.lastStoneDay = day; nectar += T.stoneNectar[charm.rarity]; out.perks.push(`River stone: +${T.stoneNectar[charm.rarity]} Nectar`); }
    }
    if (fm >= T.longRoundMin) {
      g.longRounds++;
      if (charm.base === "sundial" && g.longRounds % T.sundialEvery[charm.rarity] === 0) {
        nectar += T.sundialNectar[charm.rarity]; out.perks.push(`Sundial: +${T.sundialNectar[charm.rarity]} Nectar`);
      }
    }
    out.nectar = nectar;

    // seeds: 1 per 25 focused minutes (22 with Seed Pouch), golden in a Clean round
    const every = this.has(N.seedPouch) ? 22 : T.seedEveryMin;
    g.seedCarry += fm;
    let n = 0;
    while (g.seedCarry >= every) { g.seedCarry -= every; n++; }
    let golden = 0, normal = 0;
    for (let i = 0; i < n; i++) {
      g.seedCount++;
      if (grade === "clean" || (this.has(N.wildSeeds) && g.seedCount % 10 === 0)) golden++;
      else normal++;
    }
    if (grade === "good" && this.has(N.goldenTouch) && g.goodRounds % 4 === 0 && normal > 0) { normal--; golden++; out.perks.push("Golden Touch: a golden seed"); }
    if (charm.base === "acorn" && grade === "clean" && g.cleanRounds % T.acornEvery[charm.rarity] === 0) {
      golden += T.acornSeeds[charm.rarity]; out.perks.push(`Acorn: +${T.acornSeeds[charm.rarity]} seed`);
    }
    out.seeds = { normal, golden };
    this.give(normal, golden, nectar);

    // growth (paused during a siege; paid back on a win)
    let grow = fm * this.growthMult(fm, firstToday, day);
    if (sieged) g.held.growth += grow;
    else this.grow(grow);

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

    // daily gift at 120 focused minutes
    if (todayBefore + fm >= T.dailyGiftMin && !g.giftDays.has(day)) {
      g.giftDays.add(day);
      const m: Record<string, number> = {};
      this.addMat(m, this.mat(), 2);
      this.addMat(m, "twine", 1);
      this.give(1, 0, 0);
      out.gift = { normal: 1, materials: m };
    }

    this.book(r, out, day, dayRec, fm);

    // the flower crown for a 30 day streak
    if (!g.items.some((i) => i.base === "crown")) {
      const s = this.streakAsOf(day);
      if (s.current >= 30) this.addItem({ base: "crown", rarity: "common", from: "A 30 day streak" }, `u-crown`, r.end);
    }
  }

  /** Time studied: the day, the subject and the total. */
  book(r: RoundRecord, out: RoundOutcome, day: string, dayRec: { min: number; rounds: number; subjects: Record<string, number> }, fm: number) {
    const g = this.g;
    dayRec.min += fm; dayRec.rounds++;
    const subj = r.subject || "General";
    dayRec.subjects[subj] = (dayRec.subjects[subj] ?? 0) + fm;
    g.days.set(day, dayRec);
    g.subjects[subj] = (g.subjects[subj] ?? 0) + fm;
    g.lastStudied[subj] = r.end;
    g.totalMin += fm;
    out.todayMin = dayRec.min;
  }

  give(normal: number, golden: number, nectar: number) {
    const g = this.g;
    if (g.siege) { g.held.normal += normal; g.held.golden += golden; g.held.nectar += nectar; }
    else { g.seeds.normal += normal; g.seeds.golden += golden; g.nectar += nectar; }
  }

  addXp(xp: number, gains: LevelGain[], at: number) {
    const g = this.g;
    g.xp += xp;
    while (g.xp >= g.xpCost) {
      g.xp -= g.xpCost;
      g.level++;
      g.xpCost = T.levelCost(g.level);
      const buds = T.budsForLevel(g.level);
      g.budsTotal += buds;
      const plot = g.level % 5 === 0;
      let unlock: string | null = null;
      if (g.level === 5) { unlock = "shears"; this.addItem({ base: "shears", rarity: "common", from: "Unlocked at level 5" }, "u-shears", at); }
      if (g.level === 10) { unlock = "hoe"; this.addItem({ base: "hoe", rarity: "common", from: "Unlocked at level 10" }, "u-hoe", at); this.addItem({ base: "beanie", rarity: "common", from: "Unlocked at level 10" }, "u-beanie", at); }
      if (g.level === 15) { unlock = "stone"; this.addItem({ base: "stone", rarity: "common", from: "Unlocked at level 15" }, "u-stone", at); }
      gains.push({ level: g.level, buds, unlock, plot });
      this.updatePlots();
    }
  }

  updatePlots() {
    const g = this.g;
    g.plotCount = T.startPlots + Math.floor(g.level / 5) * T.plotsPerFiveLevels + g.region * T.plotsPerRegion + (this.has(N.greenhouse) ? 1 : 0);
    while (g.plots.length < g.plotCount) g.plots.push(null);
  }

  growthMult(fm: number, firstToday: boolean, day: string): number {
    let m = 1;
    if (this.has(N.greenThumb)) m *= 1.03;
    if (this.has(N.deepRoots)) m *= 1.1;
    if (this.has(N.sunLover) && fm >= T.longRoundMin) m *= 1.05;
    if (this.has(N.morningDew) && firstToday) m *= 1.5;
    if (this.has(N.patient)) m *= 1 + Math.min(0.1, 0.02 * this.streakAsOf(day).current);
    return m;
  }

  grow(min: number) {
    for (const p of this.g.plots) if (p) p.grown += min;
  }

  // ---------- bosses ----------
  hit(boss: Boss, r: RoundRecord, fm: number, grade: Grade, firstToday: boolean): DamageReport {
    const tool = this.eq("tool");
    const outfit = this.eq("outfit");
    const tb = BASES[tool.base];
    const power = itemPower(tool);
    let mult = grade === "clean" ? (this.has(N.cleanCut) ? 2.2 : T.grades.clean.mult) : T.grades[grade].mult;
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
    if (this.has(N.quickStudy) && firstToday) bonuses.push({ label: "Quick Study", x: 1.1 });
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
      const bonus = h.nectar * T.heldNectarBonus;
      const m: Record<string, number> = {};
      this.addMat(m, this.mat(), T.raiderMaterials);
      if (this.has(N.magpie)) { this.addMat(m, this.mat(), 3); this.addMat(m, "twine", 1); }
      out.win = { boss: { ...boss }, nectar: h.nectar + bonus, normal: h.normal, golden: h.golden, growth: h.growth, materials: m };
      g.siege = null;
      g.nectar += h.nectar + bonus;
      g.seeds.normal += h.normal;
      g.seeds.golden += h.golden;
      this.grow(h.growth);
      g.held = { normal: 0, golden: 0, nectar: 0, growth: 0 };
      g.siegeClock = 0;
      g.tutorialDone = true;
      out.drop = this.drop(boss, r);
    } else {
      // a guardian: the next region opens
      g.guardian = null;
      g.guardianReady = false;
      out.drop = this.drop(boss, r);
      g.region++;
      g.explored = 0;
      g.exploreNeed = this.exploreNeed(g.region);
      out.regionOpened = g.region;
      this.updatePlots();
    }
  }

  exploreNeed(i: number) { return Math.round(T.regionHours(i) * 60 * (this.has(N.trailMaps) ? 0.95 : 1)); }

  drop(boss: Boss, r: RoundRecord): Item {
    const g = this.g;
    const key = `drop:${r.id}`;
    const rr = rng(key);
    let base: string;
    let rarity: Rarity;
    if (boss.kind === "tutorial") {
      return this.addItem({ base: "trowel", rarity: "uncommon", from: `Dropped by ${boss.the}`, region: 0 }, `d-${r.id}`, r.end);
    }
    // rarity
    const odds = { ...T.dropOdds };
    if (this.has(N.treasureNose)) { odds.rare += 0.05; odds.common -= 0.05; }
    if (this.hasTrait("Lucky find")) { odds.rare += 0.02; odds.common -= 0.02; }
    if (this.has(N.gemCutter)) { odds.heirloom += 0.01; odds.common -= 0.01; }
    const x = rr();
    let acc = 0;
    rarity = "common";
    for (const k of RARITIES) { acc += odds[k]; if (x < acc) { rarity = k; break; } }
    const rank = (k: Rarity) => RARITIES.indexOf(k);
    if (boss.kind === "guardian" && rank(rarity) < 1) rarity = "uncommon";
    if (boss.kind === "guardian" && this.has(N.heirloomEye)) rarity = "heirloom";
    const wk = weekKey(dayKey(r.end));
    if (this.has(N.luckyClover) && !g.firstDropWeeks.has(wk) && rank(rarity) < 1) rarity = "uncommon";
    g.firstDropWeeks.add(wk);
    const pityAt = this.has(N.goodOdds) ? 2 : T.pityAfter;
    if (g.pity >= pityAt && rank(rarity) < 2) rarity = "rare";
    g.pity = rank(rarity) >= 2 ? 0 : g.pity + 1;
    // base
    const owned = new Set(g.items.map((i) => i.base));
    const guardianIndex = g.bossesBeaten.filter((b) => b.boss.kind === "guardian").length - 1;
    if (boss.family === "swarms" && !owned.has("bee")) base = "bee";
    else if (boss.kind === "guardian" && guardianIndex === 1 && !owned.has("sundial")) base = "sundial";
    else {
      const pool = Object.keys(BASES).filter((b) => owned.has(b) && b !== "crown");
      const slotW: [Slot, number][] = [["tool", 0.4], ["outfit", 0.25], ["charm", 0.2], ["hat", 0.15]];
      let y = rr(), slot: Slot = "tool";
      for (const [s, w] of slotW) { if (y < w) { slot = s; break; } y -= w; }
      const inSlot = pool.filter((b) => BASES[b].slot === slot);
      base = pick(rr, inSlot.length ? inSlot : pool);
    }
    return this.addItem({ base, rarity, from: `Dropped by ${boss.the}` }, `d-${r.id}`, r.end, rr);
  }

  addItem(o: { base: string; rarity: Rarity; from: string; region?: number }, id: string, at: number, rr?: () => number): Item {
    const traits = TRAITS[o.rarity].map((t) => t.name);
    // a Rare item keeps Lucky find half the time
    if (o.rarity === "rare" && (rr ?? rng(`trait:${id}`))() < 0.5) traits.splice(traits.indexOf("Lucky find"), 1);
    const it: Item = { id, base: o.base, slot: BASES[o.base].slot, rarity: o.rarity, region: o.region ?? this.g.region, upgrade: 0, traits, from: o.from, got: at };
    this.g.items.push(it);
    return it;
  }

  // ---------- exams ----------
  examHits(r: RoundRecord, fm: number): ExamHit[] {
    const subj = (r.subject || "").toLowerCase();
    if (!subj || subj === "general") return [];
    const list = this.input.exams
      .filter((e) => e.subject.toLowerCase() === subj && e.created <= r.end && r.start < e.date + DAY && r.start >= e.date - T.examShowDays * DAY)
      .sort((a, b) => a.date - b.date);
    let left = fm;
    const hits: ExamHit[] = [];
    for (const e of list) {
      const p = this.examProg.get(e.id)!;
      if (left <= 0) break;
      if (p.progress >= e.goalMin) continue;
      const take = Math.min(left, e.goalMin - p.progress);
      const before = p.progress;
      p.progress += take;
      left -= take;
      const beaten = p.progress >= e.goalMin;
      let nectar = 0;
      if (beaten) {
        p.beatenAt = r.end;
        nectar = T.examNectarPerHour * e.goalMin / 60;
        this.g.nectar += nectar;
        // the rainbow: every plant grows one stage
        for (const pl of this.g.plots) if (pl) pl.grown += speciesOf(pl.species).bloomMin / 4;
      }
      hits.push({ exam: e, minutes: take, before, after: p.progress, beaten, nectar });
    }
    return hits;
  }

  // ---------- streak ----------
  streakAsOf(untilDay: string, includeToday = true): StreakInfo {
    const days = this.g.days;
    const keys = [...days.keys()].sort();
    const info: StreakInfo = { current: 0, best: 0, freezes: 0, restUsedThisWeek: false, todayCounts: false, milestones: [], fullWeeks: 0 };
    if (!keys.length) return info;
    let d = keys[0];
    let week = weekKey(d), weekDays = 0, restUsed = false;
    const counts = (k: string) => (days.get(k)?.min ?? 0) >= T.streakDayMin;
    while (daysBetween(d, untilDay) >= 0) {
      const wk = weekKey(d);
      if (wk !== week) {
        if (weekDays >= T.fullWeekDays) { info.fullWeeks++; info.freezes = Math.min(T.maxFreezes, info.freezes + 1); }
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
    return info;
  }

  // ---------- choices ----------
  reject(c: Choice, why: string) { this.g.rejected.push({ choice: c, why }); }

  choice(c: Choice) {
    const g = this.g;
    switch (c.kind) {
      case "plant": {
        if (c.plot < 0 || c.plot >= g.plotCount) return this.reject(c, "no such plot");
        if (g.plots[c.plot]) return this.reject(c, "plot in use");
        const sp = ALL_SPECIES.find((s) => s.key === c.species);
        if (!sp || sp.region > g.region) return this.reject(c, "species not found yet");
        if (c.golden ? g.seeds.golden < 1 : g.seeds.normal < 1) return this.reject(c, "no seed");
        if (c.golden) g.seeds.golden--; else g.seeds.normal--;
        const trait = this.drawTrait(c.golden ? "golden" : "normal", c.id);
        g.plots[c.plot] = { species: sp.key, region: sp.region, trait, golden: c.golden, planted: c.at, grown: this.has(N.softSoil) ? sp.bloomMin * 0.1 : 0, nextBloomAt: sp.bloomMin, harvests: 0, secondBloom: false };
        return;
      }
      case "harvest": {
        const p = g.plots[c.plot];
        if (!p || !plantBloomed(p)) return this.reject(c, "nothing to harvest");
        const sp = speciesOf(p.species);
        let base = 2 + (this.has(N.fullBasket) ? 1 : 0) + (this.has(N.forager) ? 1 : 0) + (p.trait ? 1 : 0);
        let mult = 1 + (this.has(N.thickStems) ? 0.1 : 0);
        const outfit = this.eq("outfit");
        if (outfit.base === "apron") mult += T.apronBonus[outfit.rarity];
        const m: Record<string, number> = {};
        this.addMat(m, regionAt(p.region).material, base * mult);
        this.addMat(m, "twine", 1);
        p.harvests++;
        if (p.trait && this.has(N.fieldNotes) && !g.rareFound.has(`${p.species}:${p.trait}`)) g.nectar += 2;
        if (p.trait) g.rareFound.add(`${p.species}:${p.trait}`);
        if (this.has(N.secondBloom) && !p.secondBloom) { p.secondBloom = true; p.nextBloomAt = p.grown; }
        else p.nextBloomAt = p.grown + sp.bloomMin * T.rebloomShare * (this.has(N.quickBloom) ? 0.8 : 1);
        return;
      }
      case "clear": {
        if (!g.plots[c.plot]) return this.reject(c, "empty");
        g.plots[c.plot] = null;
        return;
      }
      case "compost": {
        const need = this.has(N.compostHeap) ? 2 : T.compostSeeds;
        if (g.seeds.normal < need) return this.reject(c, "not enough seeds");
        g.seeds.normal -= need;
        this.addMat({}, this.mat(), 3);
        this.addMat({}, "twine", 1);
        return;
      }
      case "buyGolden": {
        if (g.nectar + 1e-9 < T.goldenSeedNectar) return this.reject(c, "not enough Nectar");
        g.nectar -= T.goldenSeedNectar;
        g.seeds.golden++;
        return;
      }
      case "swapSeeds": {
        const wk = weekKey(dayKey(c.at));
        if (!this.has(N.seedSwap) || g.swapWeek === wk || g.seeds.normal < 5) return this.reject(c, "can't swap");
        g.swapWeek = wk; g.seeds.normal -= 5; g.seeds.golden++;
        return;
      }
      case "equip": {
        const it = this.item(c.item);
        if (!it) return this.reject(c, "no item");
        g.equipped[it.slot] = it.id;
        return;
      }
      case "upgrade": {
        const it = this.item(c.item);
        if (!it) return this.reject(c, "no item");
        if (BASES[it.base].slot !== "tool") return this.reject(c, "only tools have power to upgrade");
        const cost = upgradeCost(it, this.has(N.toolCare));
        if (!cost) return this.reject(c, "maxed");
        if (this.matHave(cost.material) < cost.amount || g.nectar + 1e-9 < cost.nectar) return this.reject(c, "can't afford");
        g.materials[cost.material] -= cost.amount;
        g.nectar -= cost.nectar;
        it.upgrade++;
        return;
      }
      case "salvage": {
        const it = this.item(c.item);
        if (!it || Object.values(g.equipped).includes(it.id)) return this.reject(c, "can't salvage");
        g.items = g.items.filter((x) => x !== it);
        this.addMat({}, regionAt(it.region).material, T.salvage[it.rarity] * (this.has(N.salvager) ? 1.5 : 1));
        return;
      }
      case "craft": {
        let base: string, cost: Record<string, number>;
        if (c.recipe.startsWith("basic:")) {
          base = c.recipe.slice(6);
          if (BASES[base]?.slot !== "tool" || !g.items.some((i) => i.base === base)) return this.reject(c, "unknown tool");
          cost = { [this.mat()]: 10, twine: 2 };
        } else {
          const rec = RECIPES[c.recipe];
          if (!rec || g.region < rec.region) return this.reject(c, "recipe locked");
          base = rec.base; cost = rec.cost;
        }
        for (const [k, n] of Object.entries(cost)) if (this.matHave(k) < n) return this.reject(c, "can't afford");
        for (const [k, n] of Object.entries(cost)) g.materials[k] -= n;
        this.addItem({ base, rarity: "common", from: "Made in the shed" }, `c-${c.id}`, c.at);
        return;
      }
      case "learn": {
        const info = nodeInfo(c.node);
        if (!info.node) return this.reject(c, "no node");
        if (info.node.later) return this.reject(c, "coming in a later update");
        const inBranch = BRANCHES.find((b) => b.key === info.branch.key)!.nodes.filter((_, i) => g.learned.has(nodeId(info.branch.key, i))).length;
        if (inBranch !== info.index) return this.reject(c, "learn the one before first");
        if (g.budsTotal - g.budsSpent < info.buds) return this.reject(c, "not enough buds");
        const payN = info.nectar && !g.paidNectar.has(c.node) ? info.nectar : 0;
        if (g.nectar + 1e-9 < payN) return this.reject(c, "not enough Nectar");
        g.budsSpent += info.buds;
        g.nectar -= payN;
        if (payN) g.paidNectar.add(c.node);
        g.learned.add(c.node);
        if (c.node === N.greenhouse) this.updatePlots();
        if (c.node === N.pestWard) g.raiderEvery = 540;
        if (c.node === N.trailMaps) g.exploreNeed = this.exploreNeed(g.region);
        return;
      }
      case "resetTree": {
        g.learned.clear();
        g.budsSpent = 0;
        g.raiderEvery = T.raiderEveryMin;
        g.exploreNeed = this.exploreNeed(g.region);
        this.updatePlots();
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
      case "devRaider": {
        if (!g.siege) g.forceRaider = true;
        return;
      }
    }
  }

  drawTrait(kind: "normal" | "golden", id: string): string | null {
    const g = this.g;
    let d = g.decks[kind];
    if (d.pos >= d.order.length) d = g.decks[kind] = newDeck(kind, d.n + 1, this.has(N.keenEye) ? 1 : 0);
    let rare = d.order[d.pos++];
    const r = rng(`trait:${id}`);
    if (!rare && this.has(N.sharpEyes) && r() < 0.03) rare = true;
    return rare ? pick(r, RARE_TRAITS).key : null;
  }

  // ---------- after replay: things that depend on "now" ----------
  finish() {
    const g = this.g;
    g.todayMin = g.days.get(g.today)?.min ?? 0;
    g.streak = this.streakAsOf(g.today);
    g.raiderBlockedByExam = null;
    if (g.siege) { g.raiderDue = false; g.nextRaiderIn = 0; }
    else {
      const need = g.tutorialDone ? g.raiderEvery : T.tutorialAtMin;
      g.nextRaiderIn = g.forceRaider ? 0 : Math.max(0, need - g.siegeClock);
      g.raiderDue = g.nextRaiderIn === 0;
      if (g.raiderDue) { const e = this.examNear(g.now); if (e) { g.raiderDue = false; g.raiderBlockedByExam = e; } }
    }
    const all: ExamState[] = this.input.exams.map((e) => {
      const p = this.examProg.get(e.id)!;
      const daysLeft = daysBetween(g.today, dayKey(e.date + T.dayStartsHour * HOUR));
      return {
        exam: e, progress: p.progress, beaten: p.beatenAt !== null, beatenAt: p.beatenAt, passed: daysLeft < 0, daysLeft,
        size: e.goalMin < T.stormSizes.shower ? "shower" : e.goalMin <= T.stormSizes.storm ? "storm" : "big",
        visible: daysLeft >= 0 && daysLeft <= T.examShowDays,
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
