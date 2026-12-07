import { GIFTS } from "../game/extras";
// Dev only: made-up outcomes so each after-round moment can be looked at on its own.
import type { Boss, Item, RoundOutcome } from "../game/types";
import type { Game } from "../game/engine";
import { T } from "../game/tuning";

export function sampleOutcome(kind: string, g: Game, now: number): RoundOutcome | null {
  const tool = g.items.find((i) => i.id === g.equipped.tool)!;
  const boss: Boss = g.siege ?? g.guardian ?? {
    kind: "raider", key: "aphids", name: "Greenfly gang", the: "the greenfly gang", family: "swarms", region: g.region, max: 900, hp: 520,
    mechanics: [], shieldUp: false, startDay: g.today, started: now, rounds: 1, secondWindUsed: false, firstRoundDone: true,
  };
  const base: RoundOutcome = {
    round: { id: "sample", start: now - 25 * 60_000, end: now, planned: 25, focused: 25, subject: "General", camera: false, ended: "done", deductions: [] },
    counted: true, score: 100, grade: "clean", xp: 50, xpDoubled: 25, levelBefore: g.level, xpBefore: g.xp, levelAfter: g.level, xpAfter: g.xp, costAfter: g.xpCost,
    levels: [], nectar: 3, growth: null, held: false, arrived: null, damage: null, win: null, drop: null, drop2: null,
    regionOpened: null, wandered: null, equippedDrop: false, exams: [], todayMin: 25, perks: [],
  };
  if (kind === "strike") {
    const dmg = Math.min(boss.hp, Math.round(25 * 10 * T.grades.clean.mult));
    return { ...base, damage: { boss: { ...boss, hp: boss.hp - dmg }, before: boss.hp, after: boss.hp - dmg, dmg, minutes: 25, power: 10, mult: 2, bonuses: [], beaten: dmg >= boss.hp, tool } };
  }
  if (kind === "levelup") {
    const lv = g.level + 1;
    return { ...base, levelAfter: lv, xpAfter: 10, costAfter: T.levelCost(lv), levels: [{ level: lv, row: T.rowLevel.indexOf(lv) > 0 ? T.rowLevel.indexOf(lv) : null, gift: lv >= T.giftFrom && (lv - T.giftFrom) % T.giftEvery === 0 ? GIFTS[(lv - T.giftFrom) / T.giftEvery]?.key ?? "nectar" : null }] };
  }
  if (kind === "loot") {
    const drop: Item = { ...tool, id: "sample-drop", rarity: "rare", traits: ["Balanced", "Lucky find"], from: "Dropped by the greenfly gang" };
    return { ...base, drop };
  }
  return null;
}
