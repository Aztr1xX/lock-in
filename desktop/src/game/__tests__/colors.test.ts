import { describe, expect, it } from "vitest";
import { colorGap, subjectColor } from "../content";

const own = ["Discrete Maths", "Java", "Networks", "Graphics", "Ethics", "Cloud", "Security", "Compilers", "AI", "Databases", "Algorithms", "Statistics"];

describe("subject colours", () => {
  it("can be told apart, however many subjects of your own you have", () => {
    const list = ["General", "Maths", "Physical Sciences", "Life Sciences", "English", ...own], c = list.map((s) => subjectColor(s, list));
    for (let i = 0; i < c.length; i++) for (let j = 0; j < i; j++) expect(colorGap(c[i], c[j]), `${list[i]} and ${list[j]}`).toBeGreaterThan(15);
  });
  it("stay the same when a subject is added", () => {
    const list = ["General", ...own.slice(0, 5)], more = [...list, "Welding", "Maths"];
    for (const s of list) expect(subjectColor(s, more)).toBe(subjectColor(s, list));
  });
  it("still give something for the longest list, and for a subject that's off it", () => {
    const list = Array.from({ length: 40 }, (_, i) => `Subject ${i}`);
    for (const s of [...list, "Gone"]) expect(subjectColor(s, list)).toMatch(/^#[0-9A-F]{6}$/);
  });
});
