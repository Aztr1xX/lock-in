// Simulated players. Each persona studies day by day for a year through the real engine
// (replay), making the choices a player would (pick plants, challenge guardians, learn
// abilities, wear better gear), and we record what the game did to them.
// Run: node tools/sim/run.mjs   (bundles this with esbuild, writes tools/sim/out/*.json)

import { replay, MIN, DAY, HOUR, unlockedSpecies, nodeInfo, itemPower, dayKey, type Game } from "../../src/game/engine";
import { T } from "../../src/game/tuning";
import { BRANCHES, nodeId, BASES } from "../../src/game/content";
import { rng } from "../../src/game/rng";
import type { Choice, Exam, RoundRecord, Deduction } from "../../src/game/types";
import { SHOP, LEGACY_KEYS, LEGACY_MAX } from "../../src/game/extras";

export interface Persona {
  key: string;
  about: string;
  days: number;
  /** minutes of rounds to do on day d (0 = rest), as a list of round lengths */
  plan: (d: number, r: () => number) => number[];
  /** chance of each grade */
  grades: { clean: number; good: number; rough: number };
  camera?: boolean;
  subjects?: string[];
  challenge?: boolean; // challenges guardians as soon as they're ready (default true)
  learn?: boolean; // buys abilities when it can (default true)
  equip?: boolean; // wears the strongest tool (default true)
  pick?: "cheap" | "dear" | "none" | "mix"; // which plants it grows
  ascend?: boolean; // Ascends whenever it can (default false)
  exams?: { inDays: number; subject: string; goalMin: number; kind: "test" | "exam" }[];
  start?: number;
}

const BASE = new Date(2026, 0, 5, 8).getTime(); // a Monday

function deductionsFor(grade: string, start: number, r: () => number): Deduction[] {
  // clean: 0 or 1 (score >= 90), good: 2 to 4 (60..89), rough: 5+ (under 60)
  const n = grade === "clean" ? (r() < 0.6 ? 0 : 1) : grade === "good" ? 2 + Math.floor(r() * 3) : 5 + Math.floor(r() * 3);
  return Array.from({ length: n }, (_, i) => ({ kind: (["site", "app", "phone", "away"] as const)[Math.floor(r() * 4)], at: start + i * MIN }));
}

export interface DaySnap {
  d: number; min: number; level: number; region: number; nectar: number; spent: number; learned: number;
  siege: string | null; siegeHp: number; guardian: string | null; explored: number; exploreNeed: number;
  growing: string | null; grownPct: number; garden: number; golden: number; bank: number;
  items: number; bestTool: number; streak: number; best: number; freezes: number; heldGrowth: number; asc: number; shop: number;
}

export function simulate(p: Persona) {
  const r = rng(`persona:${p.key}`);
  const rounds: RoundRecord[] = [];
  const choices: Choice[] = [];
  const exams: Exam[] = (p.exams ?? []).map((e, i) => {
    const d = new Date(BASE + e.inDays * DAY); d.setHours(0, 0, 0, 0);
    return { id: `ex${i}`, subject: e.subject, kind: e.kind, title: `${e.subject} ${e.kind}`, date: d.getTime(), goalMin: e.goalMin, created: BASE };
  });
  let cid = 0;
  const snaps: DaySnap[] = [];
  const choose = (c: Omit<Choice, "id">) => choices.push({ ...(c as any), id: `c${cid++}` });
  const subjects = p.subjects ?? ["General"];
  let g: Game = replay({ rounds, choices, exams, created: BASE }, BASE);
  let speciesTurn = 0;
  for (let d = 0; d < p.days; d++) {
    const day0 = BASE + d * DAY;
    let t = day0 + 60 * MIN; // first round at 9
    const lens = p.plan(d, r);
    // choices once a day before the first round, as a player would make them on the home
    // screen (minutes past a finished plant are saved for the next, so nothing is lost)
    if (lens.length) decide(p, g, t, choose, () => speciesTurn++);
    // a rough guess of growth left, so we only replay (which is slow) when a plant may have finished
    let left = g.growing ? g.growing.need - g.growing.grown : g.garden.length || p.pick === "none" ? Infinity : 0;
    if (lens.length && !g.growing && p.pick !== "none") left = 120;
    for (const len of lens) {
      if (left <= 0 && p.pick !== "none") {
        g = replay({ rounds, choices, exams, created: BASE }, t);
        decide(p, g, t, choose, () => speciesTurn++);
        g = replay({ rounds, choices, exams, created: BASE }, t + 1);
        left = g.growing ? g.growing.need - g.growing.grown : Infinity;
      }
      const x = r();
      const grade = x < p.grades.clean ? "clean" : x < p.grades.clean + p.grades.good ? "good" : "rough";
      const subj = subjects[Math.floor(r() * subjects.length)];
      rounds.push({ id: `r${rounds.length}`, start: t + 2, end: t + 2 + len * MIN, planned: len, focused: len, subject: subj, camera: !!p.camera, ended: "done", deductions: deductionsFor(grade, t + 2, r) });
      left -= len * (grade === "clean" ? 2 : grade === "good" ? 1.5 : 1) * 1.1;
      t += (len + Math.max(5, Math.round(len / 5))) * MIN;
    }
    g = replay({ rounds, choices, exams, created: BASE }, day0 + 15 * HOUR); // 11 PM
    const bestTool = Math.max(...g.items.filter((i) => i.slot === "tool").map(itemPower));
    snaps.push({
      d, min: g.todayMin, level: g.level, region: g.region, nectar: Math.round(g.nectar), spent: g.nectarSpent, learned: g.learned.size,
      siege: g.siege ? g.siege.key : null, siegeHp: g.siege ? g.siege.hp / g.siege.max : 0, guardian: g.guardian ? g.guardian.key : null,
      explored: g.explored, exploreNeed: g.exploreNeed, growing: g.growing?.species ?? null, grownPct: g.growing ? g.growing.grown / g.growing.need : 0,
      garden: g.garden.length, golden: g.garden.filter((x) => x.golden).length, bank: Math.round(g.bank), items: g.items.length, bestTool: Math.round(bestTool * 10) / 10,
      streak: g.streak.current, best: g.streak.best, freezes: g.streak.freezes, heldGrowth: Math.round(g.held.growth), asc: g.ascensions, shop: g.nectarShop,
    });
  }
  const end = replay({ rounds, choices, exams, created: BASE }, BASE + p.days * DAY);
  return { persona: p, snaps, end, rounds, choices, exams };
}

function decide(p: Persona, g: Game, t: number, choose: (c: any) => void, turn: () => number) {
  if (!g.growing && p.pick !== "none") {
    const list = unlockedSpecies(g);
    const sorted = [...list].sort((a, b) => a.bloomMin - b.bloomMin);
    let sp = sorted[0];
    if (p.pick === "dear") sp = sorted[sorted.length - 1];
    else if (p.pick === "mix" || !p.pick) sp = list[turn() % list.length];
    choose({ at: t, kind: "grow", species: sp.key });
  }
  if ((p.challenge ?? true) && g.guardianReady && !g.guardian) choose({ at: t, kind: "challenge" });
  if (p.equip ?? true) {
    // the strongest tool, a growth apron if no family outfit, and keep the acorn
    const tools = g.items.filter((i) => i.slot === "tool").sort((a, b) => itemPower(b) - itemPower(a));
    if (tools[0] && g.equipped.tool !== tools[0].id) choose({ at: t, kind: "equip", item: tools[0].id });
  }
  if (p.learn ?? true) {
    // buy the cheapest next ability across branches, Grower first on ties
    for (let guard = 0; guard < 5; guard++) {
      let best: { id: string; cost: number } | null = null;
      for (const b of BRANCHES) {
        const i = b.nodes.findIndex((_, k) => !g.learned.has(nodeId(b.key, k)));
        if (i < 0 || b.nodes[i].later) continue;
        const id = nodeId(b.key, i), info = nodeInfo(id);
        if (g.level < info.level || g.nectar + 1e-9 < info.nectar) continue;
        if (!best || info.nectar < best.cost) best = { id, cost: info.nectar };
      }
      if (!best) break;
      choose({ at: t, kind: "learn", node: best.id });
      g.learned.add(best.id); g.nectar -= best.cost; // so the loop moves on
    }
    // the shop: keep enough for abilities open now or within 5 levels, spend the rest on looks,
    // then golden seeds
    let reserve = 0;
    for (const b of BRANCHES) b.nodes.forEach((_, k) => { const id = nodeId(b.key, k), info = nodeInfo(id); if (!g.learned.has(id) && info.level <= g.level + 5) reserve += info.nectar; });
    for (let guard = 0; guard < 3; guard++) {
      const look = SHOP.filter((x) => !x.repeat && !g.owned.has(x.key)).sort((a, b) => a.price - b.price)[0];
      if (look && g.nectar - reserve >= look.price) { choose({ at: t, kind: "buy", item: look.key }); g.owned.add(look.key); g.nectar -= look.price; continue; }
      if (!look && g.growing && !g.growing.seedGolden && g.nectar - reserve >= 50 + 100) { choose({ at: t, kind: "buy", item: "seed-golden" }); g.growing.seedGolden = true; g.nectar -= 50; }
      break;
    }
  }
  if (p.ascend && g.ascendReady && !g.siege && !g.guardian) {
    const order = ["scholar", "nectar", "growth", "headstart", "explorer", "slayer", "lucky", "seedling", "gilded", "early", "rarity", "calm"];
    const perk = order.find((k) => (g.legacy[k as keyof typeof g.legacy] ?? 0) < LEGACY_MAX) ?? LEGACY_KEYS[0];
    choose({ at: t, kind: "ascend", perk });
    g.ascendReady = false;
  }
}

// ---------- the personas ----------
const wk = (d: number) => d % 7; // 0 Monday .. 6 Sunday
export const PERSONAS: Persona[] = [
  { key: "steady", about: "Steady student: about 2 hours a day (4 rounds of 25 to 30 min), 6 days a week, mostly focused.", days: 365,
    plan: (d) => (wk(d) === 6 ? [] : [25, 30, 25, 30]), grades: { clean: 0.55, good: 0.35, rough: 0.1 } },
  { key: "ascender", about: "Steady student who Ascends every time an act is finished.", days: 365, ascend: true,
    plan: (d) => (wk(d) === 6 ? [] : [25, 30, 25, 30]), grades: { clean: 0.55, good: 0.35, rough: 0.1 } },
  { key: "casual", about: "Casual: one or two 25 min rounds on 4 days a week.", days: 365,
    plan: (d, r) => ([0, 2, 3, 5].includes(wk(d)) ? (r() < 0.5 ? [25] : [25, 25]) : []), grades: { clean: 0.5, good: 0.35, rough: 0.15 } },
  { key: "hardcore", about: "Hardcore: 6 hours every day in 50 minute rounds, camera on, very focused. Ascends when it can.", days: 120, camera: true, ascend: true,
    plan: () => [50, 50, 50, 50, 50, 50, 50], grades: { clean: 0.85, good: 0.13, rough: 0.02 } },
  { key: "distracted", about: "Distracted: 3 rounds of 25 min on weekdays, but often on their phone.", days: 365,
    plan: (d) => (wk(d) < 5 ? [25, 25, 25] : []), grades: { clean: 0.15, good: 0.35, rough: 0.5 } },
  { key: "shortrounds", about: "Short rounds only: 4 rounds of 12 minutes a day.", days: 180,
    plan: () => [12, 12, 12, 12], grades: { clean: 0.6, good: 0.3, rough: 0.1 } },
  { key: "longhaul", about: "Count-up marathons: one 3 hour round a day, 5 days a week.", days: 180,
    plan: (d) => (wk(d) < 5 ? [180] : []), grades: { clean: 0.5, good: 0.4, rough: 0.1 } },
  { key: "onoff", about: "On and off: studies 2 weeks (2 h a day), then stops for 3 weeks, over and over.", days: 365,
    plan: (d) => (d % 35 < 14 ? [30, 30, 30, 30] : []), grades: { clean: 0.55, good: 0.35, rough: 0.1 } },
  { key: "crammer", about: "Crammer: barely studies until exams, then crams. Maths exam on day 40, Biology test on day 45.", days: 60,
    subjects: ["Maths", "Biology"], exams: [{ inDays: 40, subject: "Maths", goalMin: 600, kind: "exam" }, { inDays: 45, subject: "Biology", goalMin: 240, kind: "test" }],
    plan: (d) => (d < 26 ? (wk(d) === 2 ? [25] : []) : d <= 45 ? [50, 50, 50, 50, 50] : []), grades: { clean: 0.5, good: 0.4, rough: 0.1 } },
  { key: "noguardian", about: "Never challenges a guardian (doesn't notice the Map): steady student otherwise.", days: 180, challenge: false,
    plan: (d) => (wk(d) === 6 ? [] : [25, 30, 25, 30]), grades: { clean: 0.55, good: 0.35, rough: 0.1 } },
  { key: "noplant", about: "Never picks a plant: steady student who ignores the garden.", days: 120, pick: "none",
    plan: (d) => (wk(d) === 6 ? [] : [25, 30, 25, 30]), grades: { clean: 0.55, good: 0.35, rough: 0.1 } },
  { key: "nolearn", about: "Never spends Nectar or changes gear: steady student who ignores the Hero tab.", days: 365, learn: false, equip: false,
    plan: (d) => (wk(d) === 6 ? [] : [25, 30, 25, 30]), grades: { clean: 0.55, good: 0.35, rough: 0.1 } },
  { key: "weekend", about: "Weekend only: 3 hours on Saturday and Sunday.", days: 365,
    plan: (d) => (wk(d) >= 5 ? [45, 45, 45, 45] : []), grades: { clean: 0.55, good: 0.35, rough: 0.1 } },
];
