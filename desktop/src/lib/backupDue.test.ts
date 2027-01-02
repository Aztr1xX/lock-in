import { describe, expect, it } from "vitest";
import { backupDue } from "./backupDue";

const hours = (n: number, from = 1) => Array.from({ length: n }, (_, i) => ({ end: from + i, focused: 60 }));
describe("when the garden asks for a copy", () => {
  it("first after 20 hours", () => { expect(backupDue(hours(19), 0, 0)).toBe(null); expect(backupDue(hours(20), 0, 0)).toBe("never"); });
  it("50 hours after Later", () => { expect(backupDue(hours(69), 0, 20)).toBe(null); expect(backupDue(hours(70), 0, 20)).toBe("never"); });
  it("100 hours after a backup, whatever was said before it", () => { expect(backupDue(hours(119), 20, 5)).toBe(null); expect(backupDue(hours(120), 20, 5)).toBe("old"); });
  it("made-up test rounds don't count", () => expect(backupDue(hours(30).map((r) => ({ ...r, test: true })), 0, 0)).toBe(null));
});
