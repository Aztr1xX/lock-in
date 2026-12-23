// Where the arrow keys go in a set of buttons (the clicking and focusing is in e2e/keyboard.e2e.ts).
import { expect, it } from "vitest";
import { step } from "../arrows";

const box = (x: number, y: number, w = 100, h = 50) => ({ left: x, top: y, width: w, height: h }) as DOMRect;
// 3 across, and 2 in the last row
const grid = [box(0, 0), box(110, 0), box(220, 0), box(0, 60), box(110, 60)];

it("walks a grid the way it's laid out", () => {
  expect(step("ArrowRight", 0, grid)).toBe(1);
  expect(step("ArrowRight", 2, grid)).toBe(3); // on to the next row
  expect(step("ArrowDown", 1, grid)).toBe(4);
  expect(step("ArrowDown", 2, grid)).toBe(4); // the nearest one below
  expect(step("ArrowUp", 3, grid)).toBe(0);
});
it("stops at the edges of a grid, and leaves the other keys alone", () => {
  expect(step("ArrowLeft", 0, grid)).toBe(0);
  expect(step("ArrowRight", 4, grid)).toBe(4);
  expect(step("ArrowDown", 4, grid)).toBe(4);
  expect(step("Home", 3, grid)).toBeNull();
  expect(step("Enter", 3, grid)).toBeNull();
});
it("goes round in a row of tabs, with Up and Down too", () => {
  const row = grid.slice(0, 3);
  expect(step("ArrowRight", 2, row, true)).toBe(0);
  expect(step("ArrowUp", 0, row, true)).toBe(2);
  expect([step("Home", 1, row, true), step("End", 1, row, true)]).toEqual([0, 2]);
});
it("reads rows by where they stand, not by their order in the page", () => {
  const mixed = [box(110, 3), box(0, 0), box(0, 60)];
  expect(step("ArrowRight", 1, mixed)).toBe(0);
  expect(step("ArrowDown", 0, mixed)).toBe(2);
});
