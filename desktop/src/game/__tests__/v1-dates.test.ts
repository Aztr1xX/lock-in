// The frozen 0.4 rules remember their date sums (v1/engine.ts). These are the sums as they were, worked out
// fresh each time: the remembered ones have to agree on every day, the first time and when asked again.
import { describe, expect, it } from "vitest";
import { addDays, daysBetween, weekKey } from "../v1/engine";

const key = (t: Date) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
const parts = (k: string) => k.split("-").map(Number);
const plainAdd = (k: string, n: number) => { const [y, m, d] = parts(k); return key(new Date(y, m - 1, d + n, 12)); };
const plainWeek = (k: string) => { const [y, m, d] = parts(k); return plainAdd(k, -((new Date(y, m - 1, d, 12).getDay() + 6) % 7)); };
const plainBetween = (a: string, b: string) => { const [y1, m1, d1] = parts(a), [y2, m2, d2] = parts(b); return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000); };

// 2023 to 2029: two leap years, six year ends
const DAYS = Array.from({ length: 2400 }, (_, i) => key(new Date(2023, 0, 1 + i, 12)));
const STEPS = [-400, -31, -7, -1, 0, 1, 6, 30, 366];

describe("the date sums the 0.4 rules remember", () => {
  it("are the plain sums, asked twice, over more days than are remembered at once", () => {
    const wrong: string[] = [];
    for (let again = 0; again < 2; again++) for (const d of DAYS) {
      if (weekKey(d) !== plainWeek(d) || weekKey(d) !== plainWeek(d)) wrong.push(`week of ${d}`);
      for (const n of STEPS) {
        const to = plainAdd(d, n);
        if (addDays(d, n) !== to || addDays(d, n) !== to) wrong.push(`${d} + ${n}`);
        if (daysBetween(d, to) !== plainBetween(d, to) || daysBetween(d, to) !== n || daysBetween(to, d) !== plainBetween(to, d)) wrong.push(`${d} to ${to}`);
      }
    }
    expect(wrong).toEqual([]);
  });
  it("get leap days and year ends right", () => {
    expect([addDays("2024-02-28", 1), addDays("2024-03-01", -1), addDays("2025-02-28", 1), addDays("2027-12-31", 1), addDays("2028-01-01", -1)]).toEqual(["2024-02-29", "2024-02-29", "2025-03-01", "2028-01-01", "2027-12-31"]);
    expect([weekKey("2024-02-29"), weekKey("2027-01-01"), weekKey("2026-12-21")]).toEqual(["2024-02-26", "2026-12-28", "2026-12-21"]);
    expect([daysBetween("2024-02-28", "2024-03-01"), daysBetween("2024-03-01", "2024-02-28"), daysBetween("2026-12-23", "2026-12-23")]).toEqual([2, -2, 0]);
  });
});
