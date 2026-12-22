import { describe, it, expect } from "vitest";
import { parseNotes } from "./notes";

describe("parseNotes", () => {
  it("turns a bulleted body into plain lines", () => {
    expect(parseNotes("- One\n* Two\n\n1. Three\n• Four")).toEqual(["One", "Two", "Three", "Four"]);
  });
  it("drops the old in-development boilerplate and anything that looks like markup", () => {
    expect(parseNotes("In development: an early test build")).toEqual([]);
    expect(parseNotes("<img src=x onerror=alert(1)>hi")).toEqual(["img src=x onerror=alert(1)hi"]);
  });
  it("caps the count and length", () => {
    const many = Array.from({ length: 20 }, (_, i) => `line ${i}`).join("\n");
    expect(parseNotes(many)).toHaveLength(8);
    expect(parseNotes("x".repeat(300))[0].length).toBeLessThanOrEqual(138);
  });
  it("handles nothing", () => {
    expect(parseNotes(undefined)).toEqual([]);
    expect(parseNotes("")).toEqual([]);
  });
});
