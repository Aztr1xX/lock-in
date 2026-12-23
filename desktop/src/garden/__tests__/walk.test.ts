import { expect, it } from "vitest";
import { walk } from "../walk";

// 14 plants, 6 on a terrace: 0-5 at the top, 6-11, and 12-13 at the front
const go = (key: string, at: number, ctrl = false) => walk(key, at, 6, 14, ctrl);

it("walks along a terrace and on to the next", () => {
  expect([go("ArrowRight", 5), go("ArrowLeft", 6), go("ArrowLeft", 0), go("ArrowRight", 13)]).toEqual([6, 5, 0, 13]);
});
it("goes up the hill and down it, to the last plant of a short terrace", () => {
  expect([go("ArrowUp", 13), go("ArrowUp", 3), go("ArrowDown", 1), go("ArrowDown", 10), go("ArrowDown", 12)]).toEqual([7, 3, 7, 13, 12]);
});
it("jumps to the ends of a terrace, of the garden, and three terraces at a time", () => {
  expect([go("Home", 9), go("End", 9), go("End", 12), go("Home", 9, true), go("End", 2, true)]).toEqual([6, 11, 13, 0, 13]);
  expect([walk("PageUp", 50, 6, 60), walk("PageUp", 8, 6, 60), walk("PageDown", 50, 6, 60)]).toEqual([32, 2, 59]);
});
it("leaves other keys alone", () => { expect(go("Enter", 3)).toBeNull(); expect(go("+", 3)).toBeNull(); });
