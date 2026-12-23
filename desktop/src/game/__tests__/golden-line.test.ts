// What the app says about golden plants and about spending Nectar.
import { expect, test } from "vitest";
import { abilityWarning } from "../view";

const g = (nectar: number, level: number, picks: Record<number, string> = {}, kept: number[] = []) => ({ nectar, level, picks, kept }) as unknown as Parameters<typeof abilityWarning>[0];

test("a purchase that leaves too little for the next ability says so", () => {
  expect(abilityWarning(g(100, 10), 90)).toBe("Your next ability costs 20 Nectar. This would leave you with 10.");
  expect(abilityWarning(g(100, 7), 90)).toBe("Your next ability costs 20 Nectar at level 10. This would leave you with 10.");
});
test("a purchase that leaves enough says nothing", () => {
  expect(abilityWarning(g(100, 10), 80)).toBe("");
});
test("an ability that is still far off is no reason to warn", () => {
  expect(abilityWarning(g(100, 4), 100)).toBe("");
});
test("an ability you have or kept is passed over", () => {
  expect(abilityWarning(g(100, 14, { 0: "x" }), 75)).toMatch(/costs 30 Nectar/);
  expect(abilityWarning(g(100, 14, {}, [0]), 75)).toMatch(/costs 30 Nectar/);
});
