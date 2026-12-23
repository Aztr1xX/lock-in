import { describe, expect, test } from "vitest";
import { cleanSubject, jump, subjectRows } from "../subjects";

const g = (last: Record<string, number>) => ({ today: "2026-12-23", days: new Map([["2026-12-22", { min: 50, rounds: 2, subjects: { Art: 50 } }]]), lastStudied: last }) as any;
const names = ["Maths", "Physics", "Philosophy", "Physical Sciences", "Life Sciences"];

describe("the list of subjects", () => {
  test("typing jumps to the first match, and the same letter goes on to the next", () => {
    expect(jump(names, "ph", 0)).toBe(1);
    expect(jump(names, "phi", 1)).toBe(2);
    expect(jump(names, "p", 1)).toBe(2);
    expect(jump(names, "pp", 3)).toBe(1);
    expect(jump(names, "sc", 0)).toBe(3); // a word inside the name
    expect(jump(names, "zz", 2)).toBe(2);
  });
  test("a long list starts with what you studied last, a short one keeps its order", () => {
    const long = ["General", "A", "B", "C", "D", "E", "F", "G", "Art"];
    expect(subjectRows(g({ Art: 5, C: 9 }), long).map((r) => r.name).slice(0, 4)).toEqual(["C", "Art", "General", "A"]);
    expect(subjectRows(g({ Art: 5 }), long)[0].aside).toBe("50 min this week");
    expect(subjectRows(g({ C: 9 }), long.slice(0, 8)).map((r) => r.name)).toEqual(long.slice(0, 8));
  });
  test("a new name keeps letters of any language, and nothing that isn't part of a name", () => {
    expect(cleanSubject("  <b>Français</b>   & Art ")).toBe("bFrançaisb & Art");
    expect(cleanSubject("!!!")).toBe("");
    expect(cleanSubject("x".repeat(60))).toHaveLength(40);
  });
});
