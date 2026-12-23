// Simulated players. Each persona studies day by day for months through the real engine, making the
// choices a player would, and we record what the game did to them. The ledger is settled round by
// round, exactly as the app does it.
// Run: node tools/sim/run.mjs [persona ...]   (bundled with esbuild, results in tools/sim/out/)

import { settle, view, freshLedger, itemPower, MIN, DAY, HOUR, type Game, type Move } from "../../src/game/engine";
import { T } from "../../src/game/tuning";
import { PAIRS, type Side } from "../../src/game/content";
import { rng } from "../../src/game/rng";
import type { Choice, Deduction, Exam, RoundOutcome, RoundRecord } from "../../src/game/types";
import { SHOP } from "../../src/game/extras";

export interface Persona {
  key: string;
  about: string;
  days: number;
  /** the rounds of day d (0 is a Monday), as a list of lengths */
  plan: (d: number, r: () => number) => number[];
  /** how often a round has 0 or 1 flags, 2 to 4, and 5 or more */
  grades: { clean: number; good: number; rough: number };
  camera?: boolean;
  subjects?: string[];
  choose?: boolean; // chooses abilities and shops (default true)
  plant?: boolean; // picks a first plant (default true)
  ascend?: boolean; // Ascends whenever it can (default false)
  exams?: { inDays: number; subject: string; goalMin: number; kind: "test" | "exam" }[];
}

/** How someone plays: which tools are on, which side of each pair, and what they wear. */
export interface Way { name: string; camera: boolean; blocking: boolean; side: (pair: number) => Side; outfit?: string; charm?: string; seeds?: "never" | "random" }
export const WAYS: Way[] = [
  { name: "garden", camera: true, blocking: true, side: () => "a" },
  { name: "fight", camera: true, blocking: true, side: () => "b" },
  { name: "blocking", camera: false, blocking: true, side: (i) => (i % 2 ? "b" : "a"), seeds: "random" },
  { name: "timer", camera: false, blocking: false, side: () => "a" },
];
/** The same student in different clothes, to compare what gear is worth (run.mjs --gear). */
export const GEAR: Way[] = [
  { name: "apron", outfit: "apron" }, { name: "bee", outfit: "bee" }, { name: "cloak", outfit: "cloak" },
  { name: "acorn", charm: "acorn" }, { name: "stone", charm: "stone" }, { name: "sundial", charm: "sundial" },
].map((x) => ({ camera: true, blocking: true, side: () => "a", ...x }));

export interface Played { persona: Persona; way: Way; start: number; outcomes: RoundOutcome[]; end: Game; refused: string[] }

const START = new Date(2026, 0, 5, 8).getTime(); // a Monday

function flags(grade: "clean" | "good" | "rough", at: number, r: () => number): Deduction[] {
  const n = grade === "clean" ? (r() < 0.6 ? 0 : 1) : grade === "good" ? 2 + Math.floor(r() * 3) : 5 + Math.floor(r() * 3);
  return Array.from({ length: n }, (_, i) => ({ kind: (["site", "app", "phone"] as const)[Math.floor(r() * 3)], at: at + i * 1000 }));
}

/** Plays a persona's months one way. `seed` gives the same student a different year. */
export function simulate(p: Persona, way: Way = WAYS[0], seed = ""): Played {
  const r = rng(`persona:${p.key}${seed}`), pickSeed = rng(`seeds:${p.key}${seed}`);
  const exams: Exam[] = (p.exams ?? []).map((e, i) => {
    const d = new Date(START + e.inDays * DAY); d.setHours(0, 0, 0, 0);
    return { id: `ex${i}`, subject: e.subject, kind: e.kind, title: `${e.subject} ${e.kind}`, date: d.getTime(), goalMin: e.goalMin, created: START };
  });
  const subjects = p.subjects ?? ["Maths", "English", "Biology"];
  let ledger = freshLedger(START), id = 0;
  const outcomes: RoundOutcome[] = [], refused = new Set<string>();
  const play = (m: Move[]) => {
    const s = settle(ledger, m, exams);
    ledger = s.ledger;
    for (const x of s.rejected) refused.add(`${x.choice.kind}: ${x.why}`);
  };
  const choose = (at: number, c: Record<string, unknown>) => play([{ choice: { ...c, id: `c${id++}`, at } as unknown as Choice }]);
  if (p.plant ?? true) choose(START, { kind: "grow", species: "daisy" });
  for (let d = 0; d < p.days; d++) {
    let t = START + d * DAY + HOUR;
    const lens = p.plan(d, r), goal = Math.max(15, lens.reduce((a, b) => a + b, 0));
    lens.forEach((len, k) => {
      const x = r(), grade = x < p.grades.clean ? "clean" : x < p.grades.clean + p.grades.good ? "good" : "rough";
      const all = flags(grade, t, r);
      const round: RoundRecord = {
        id: `r${id++}`, start: t, end: t + len * MIN, planned: len, focused: len, subject: subjects[Math.floor(r() * subjects.length)], ended: "done", goal,
        camera: way.camera, guarded: way.blocking || undefined, onTime: k > 0 && r() < 0.6 ? true : undefined,
        deductions: all.filter((f) => (f.kind === "phone" ? way.camera : way.blocking)), // only what is on can flag you
      };
      play([{ round }]);
      const o = ledger.recent[ledger.recent.length - 1];
      outcomes.push(o);
      t = round.end + 1000;
      if (o.blooms?.length && way.seeds === "random" && ledger.seeds.length) {
        const sp = ledger.seeds[Math.floor(pickSeed() * ledger.seeds.length)];
        if (sp !== ledger.growing?.species) choose(t, { kind: "grow", species: sp });
      }
      if (p.choose ?? true) decide(p, way, view(ledger, exams, t), (c) => choose(t, c));
      t += Math.max(5, Math.round(len / 5)) * MIN;
    });
  }
  return { persona: p, way, start: START, outcomes, end: view(ledger, exams, START + p.days * DAY), refused: [...refused] };
}

function decide(p: Persona, way: Way, g: Game, choose: (c: Record<string, unknown>) => void) {
  let left = g.nectar;
  if (g.choice?.ready) { choose({ kind: "pick", pair: g.choice.pair, side: way.side(g.choice.pair) }); left -= g.choice.nectar; }
  // the best of each kind of gear they like
  for (const [slot, base] of [["outfit", way.outfit], ["charm", way.charm]] as const) {
    if (!base) continue;
    const best = g.items.filter((i) => i.base === base).pop();
    if (best && g.equipped[slot] !== best.id) choose({ kind: "equip", item: best.id });
  }
  const tool = g.items.filter((i) => i.slot === "tool").sort((a, b) => itemPower(b) - itemPower(a))[0];
  if (itemPower(tool) > itemPower(g.items.find((i) => i.id === g.equipped.tool)!)) refusedTool();
  // the shop: keep enough for the choices open within 5 levels, then looks, then golden seeds
  const keep = PAIRS.reduce((a, _, i) => a + (!g.picks[i] && !g.kept.includes(i) && T.abilityLevel[i] <= g.level + 5 ? T.abilityNectar[i] : 0), 0);
  const look = SHOP.filter((x) => !x.repeat && !g.owned.has(x.key)).sort((a, b) => a.price - b.price)[0];
  if (look && left - keep >= look.price) choose({ kind: "buy", item: look.key });
  else if (!look && g.growing && !g.growing.seedGolden && left - keep >= SHOP.find((x) => x.key === "seed-golden")!.price) choose({ kind: "buy", item: "seed-golden" });
  if (p.ascend && g.ascendReady && !g.pest) {
    const pair = [1, 4, 2, 0, 5, 3].find((i) => g.picks[i] && !g.kept.includes(i));
    if (pair !== undefined) choose({ kind: "ascend", pair });
  }
}
function refusedTool(): never { throw new Error("a stronger tool wasn't put to use"); }

// ---------- the personas ----------
const wk = (d: number) => d % 7; // 0 Monday .. 6 Sunday
export const PERSONAS: Persona[] = [
  { key: "steady", about: "Steady student: about 2 hours a day (4 rounds of 25 to 30 min), 6 days a week, mostly focused.", days: 365,
    plan: (d) => (wk(d) === 6 ? [] : [25, 30, 25, 30]), grades: { clean: 0.55, good: 0.35, rough: 0.1 } },
  { key: "ascender", about: "Steady student who Ascends whenever they can.", days: 365, ascend: true,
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
  { key: "noplant", about: "Never picks a plant: steady student who ignores the garden.", days: 120, plant: false,
    plan: (d) => (wk(d) === 6 ? [] : [25, 30, 25, 30]), grades: { clean: 0.55, good: 0.35, rough: 0.1 } },
  { key: "nolearn", about: "Never spends Nectar: steady student who ignores the Hero tab.", days: 365, choose: false,
    plan: (d) => (wk(d) === 6 ? [] : [25, 30, 25, 30]), grades: { clean: 0.55, good: 0.35, rough: 0.1 } },
  { key: "weekend", about: "Weekend only: 3 hours on Saturday and Sunday.", days: 365,
    plan: (d) => (wk(d) >= 5 ? [45, 45, 45, 45] : []), grades: { clean: 0.55, good: 0.35, rough: 0.1 } },
];
