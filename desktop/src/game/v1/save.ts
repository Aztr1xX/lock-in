// FROZEN with the 0.4.19 rules (see engine.ts here). Never change.
//
// How a version 1 save's rounds, choices and exams were checked before the engine saw them.

import { num, str, bool, oneOf, arr, obj, uniq, cleanName, ID, EARLIEST } from "../check";
import { T } from "./tuning";
import type { Choice, Deduction, Exam, RoundRecord } from "./types";

const MIN = 60_000, DAY = 86_400_000;
const CLOCK_SLACK = MIN;
function noOverlap(rounds: RoundRecord[]): RoundRecord[] {
  const out: RoundRecord[] = [];
  for (const r of rounds) if (!out.length || r.start >= out[out.length - 1].end - CLOCK_SLACK) out.push(r);
  return out;
}

function cleanRound(x: unknown): RoundRecord | null {
  const r = obj(x);
  const id = str(r.id, 64);
  const start = num(r.start, 0, 8.64e15, NaN);
  const end = num(r.end, 0, 8.64e15, NaN);
  if (!ID.test(id) || !(start >= EARLIEST) || !(end > start)) return null;
  const span = (end - start) / MIN;
  if (span > T.maxRoundMin * 4) return null; // a round can be paused, but not for hours on end
  const focused = num(r.focused, 0, Math.min(T.maxRoundMin, span + 0.5), 0);
  const deductions: Deduction[] = arr(r.deductions, 200).flatMap((d) => {
    const o = obj(d);
    const kind = oneOf(o.kind, ["site", "app", "phone", "away"] as const, "site");
    if (!["site", "app", "phone", "away"].includes(o.kind as string)) return [];
    return [{ kind, at: num(o.at, start, end, start), what: str(o.what, 120) || undefined, undone: bool(o.undone, false) || undefined }];
  });
  return {
    id, start, end, focused, deductions,
    planned: num(r.planned, 1, T.maxRoundMin, 25),
    subject: str(r.subject, 40, "General") || "General",
    camera: bool(r.camera, false),
    ended: oneOf(r.ended, ["done", "early"] as const, "done"),
    guarded: bool(r.guarded, false) || undefined,
    test: bool(r.test, false) || undefined,
    topic: r.topic === undefined ? undefined : str(r.topic, 40).replace(/[<>{}\[\]`\\]/g, "").trim() || undefined,
  };
}

const CHOICE_KINDS = ["grow", "rename", "move", "plant", "clear", "equip", "learn", "resetTree", "challenge", "buy", "ascend", "devExplore", "devRaider", "planDay"] as const;
function cleanChoice(x: unknown): Choice | null {
  const c = obj(x);
  const id = str(c.id, 64);
  const at = num(c.at, EARLIEST, 8.64e15, NaN);
  const kind = c.kind as Choice["kind"];
  // choices from before 0.3 that no longer mean anything (harvests, crafting...) are dropped here
  if (!ID.test(id) || !(at >= EARLIEST) || !(CHOICE_KINDS as readonly string[]).includes(kind)) return null;
  const base = { id, at };
  switch (kind) {
    case "grow": return { ...base, kind, species: str(c.species, 40) };
    case "rename": return { ...base, kind, plant: str(c.plant, 80), name: cleanName(c.name) };
    case "move": return { ...base, kind, plant: str(c.plant, 80), spot: num(c.spot, 0, 100_000, 0) | 0 };
    case "plant": return { ...base, kind, plot: num(c.plot, 0, 99, 0) | 0, species: str(c.species, 40), golden: bool(c.golden, false) };
    case "clear": return { ...base, kind, plot: num(c.plot, 0, 99, 0) | 0 };
    case "equip": return { ...base, kind, item: str(c.item, 80) };
    case "learn": return { ...base, kind, node: str(c.node, 20) };
    case "buy": return { ...base, kind, item: str(c.item, 40), ...(c.trait === undefined ? {} : { trait: str(c.trait, 20) }) };
    case "ascend": return { ...base, kind, perk: str(c.perk, 20) };
    case "devExplore": return { ...base, kind, minutes: num(c.minutes, 0, 2000, 0) };
    case "planDay": {
      const day = str(c.day, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
      const blocks = arr(c.blocks, 8).flatMap((b) => {
        const o = obj(b);
        const subject = str(o.subject, 40).trim();
        const rounds = num(o.rounds, 1, 12, 1) | 0;
        if (!subject) return [];
        return [{ examId: str(o.examId, 64), subject, rounds, min: num(o.min, 5, 720, 25) | 0,
          kind: oneOf(o.kind, ["learn", "review", "mixed", "eve", "fresh"] as const, "review"),
          topics: arr(o.topics, 6).map((t) => str(t, 40).replace(/[<>{}\[\]`\\]/g, "").trim()).filter(Boolean) }];
      });
      if (!blocks.length) return null;
      return { ...base, kind, day, blocks };
    }
    default: return { ...base, kind } as Choice;
  }
}

/** Topic names are plain text (no markup characters), 40 at most, no repeats. */
function cleanTopics(list: unknown[]): { name: string; conf: 0 | 1 | 2 | 3 }[] {
  const out: { name: string; conf: 0 | 1 | 2 | 3 }[] = [];
  for (const t of list.slice(0, 40)) {
    const o = obj(t);
    const name = str(o.name, 40).replace(/[<>{}\[\]`\\]/g, "").trim();
    if (!name || out.some((x) => x.name.toLowerCase() === name.toLowerCase())) continue;
    out.push({ name, conf: (num(o.conf, 0, 3, 0) | 0) as 0 | 1 | 2 | 3 });
  }
  return out;
}

function cleanExam(x: unknown): Exam | null {
  const e = obj(x);
  const id = str(e.id, 64);
  const date = num(e.date, EARLIEST, 8.64e15, NaN);
  if (!ID.test(id) || !(date >= EARLIEST)) return null;
  return {
    id, date,
    subject: str(e.subject, 40, "General") || "General",
    kind: oneOf(e.kind, ["test", "exam"] as const, "exam"),
    title: str(e.title, 60),
    goalMin: num(e.goalMin, 30, 6000, 600),
    created: num(e.created, EARLIEST, 8.64e15, date - 30 * DAY),
    test: bool(e.test, false) || undefined,
    how: e.how === undefined ? undefined : oneOf(e.how, ["Rough", "Okay", "Went well"] as const, "Okay"),
    mark: e.mark === undefined ? undefined : num(e.mark, 0, 100, 0) | 0,
    size: e.size === undefined ? undefined : oneOf(e.size, ["small", "medium", "large", "huge"] as const, "medium"),
    hard: e.hard === undefined ? undefined : oneOf(e.hard, ["easy", "okay", "hard"] as const, "okay"),
    topics: Array.isArray(e.topics) ? cleanTopics(e.topics) : undefined,
  };
}


export const cleanV1 = (s: Record<string, unknown>) => ({
  rounds: noOverlap(uniq(arr(s.rounds, 50_000).map(cleanRound)).sort((a, b) => a.start - b.start)),
  choices: uniq(arr(s.choices, 100_000).map(cleanChoice)),
  exams: uniq(arr(s.exams, 500).map(cleanExam)),
});
