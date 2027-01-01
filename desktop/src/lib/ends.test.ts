import { describe, expect, it } from "vitest";
import { endsLine } from "./licence.svelte";

// the one line a break says when the free trial is nearly over
describe("the trial's last day", () => {
  const now = new Date(2027, 0, 6, 21, 0).getTime(), H = 3600;
  const on = (left: number) => endsLine({ state: "trial", left }, now);
  it("is named by the calendar, not by 24 hours", () => {
    expect(on(2 * H)).toContain("ends today");
    expect(on(4 * H)).toContain("ends tomorrow"); // 1 AM
    expect(on(26 * H)).toContain("ends tomorrow");
    expect(on(28 * H)).toBe("");
  });
  it("is never mentioned without a trial", () => {
    for (const state of ["own", "licensed", "ended"] as const) expect(endsLine({ state, left: H }, now)).toBe("");
  });
});
