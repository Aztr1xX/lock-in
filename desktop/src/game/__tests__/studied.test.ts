import { expect, test } from "vitest";
import { sentence, week, year } from "../studied";

const g = (days: Record<string, Record<string, number>>, today = "2026-12-23") => {
  const m = new Map(Object.entries(days).map(([k, subjects]) => [k, { min: Object.values(subjects).reduce((a, b) => a + b, 0), rounds: 1, subjects }]));
  return { today, days: m, totalMin: [...m.values()].reduce((a, d) => a + d.min, 0) };
};

test("the week in one sentence", () => {
  expect(sentence(g({}))).toBe("Your first round shows up here.");
  expect(sentence(g({ "2026-12-21": { English: 100 }, "2026-12-22": { Maths: 75 } }))).toBe("You studied 2 h 55 min this week, most of it English.");
  expect(sentence(g({ "2026-12-22": { Maths: 25 } }))).toBe("You studied 25 min this week, all of it Maths.");
  expect(sentence(g({ "2026-12-22": { General: 25 } }))).toBe("You studied 25 min this week.");
  expect(sentence(g({ "2026-12-22": { Maths: 50, English: 40, History: 25 } }))).toBe("You studied 1 h 55 min this week, mostly Maths and English.");
  expect(sentence(g({ "2026-12-22": { A: 30, B: 30, C: 30 } }))).toBe("You studied 1 h 30 min this week.");
  expect(sentence(g({ "2026-12-20": { Maths: 60 } }))).toBe("A new week. You studied 1 h last week."); // Sunday was last week
  expect(sentence(g({ "2026-11-02": { Maths: 60 } }))).toBe("A new week. You've studied 1 h so far.");
});

test("weeks start on Monday, and the year ends today", () => {
  const x = g({ "2026-12-21": { Maths: 60 }, "2026-12-20": { Maths: 25 }, "2026-01-05": { Maths: 130 }, "2025-01-01": { Maths: 500 } });
  expect(week(x).min).toBe(60);
  expect(week(x, 1).min).toBe(25);
  const y = year(x), all = y.weeks.flat();
  expect(y.weeks).toHaveLength(53);
  expect(all.filter(Boolean).at(-1)!.key).toBe("2026-12-23");
  expect(all.slice(-4)).toEqual([null, null, null, null]); // Thursday to Sunday haven't happened
  expect([y.min, y.days]).toEqual([215, 3]); // the day two years back isn't in it
  expect(y.months.reduce((a, m) => a + m.min, 0)).toBe(215);
  expect(all.find((d) => d?.key === "2026-01-05")!.level).toBe(4);
});

test("earlier years carry on where the later one stops", () => {
  const x = g({ "2026-12-21": { Maths: 60 }, "2025-12-22": { Maths: 10 }, "2025-12-21": { Maths: 25 }, "2025-01-01": { Maths: 500 } });
  const now = year(x), was = year(x, 1), all = was.weeks.flat();
  expect(now.from).toBe("2025-12-22");
  expect([all[0]!.key, all.at(-1)!.key]).toEqual([was.from, "2025-12-21"]); // whole, up to the day before
  expect([now.min, was.min, was.days]).toEqual([70, 525, 2]);
  expect(year(x, 2).min).toBe(0);
});
