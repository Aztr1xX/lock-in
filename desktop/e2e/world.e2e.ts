// The painted garden behind the app: where your own plants show up in it, and what a pest changes.
import { expect } from "@playwright/test";
import { app, open, startRound, student, test } from "./app";

const own = ".world image";

test("your plants stand along the path on Home, fewer in a round, and only once on the Garden tab", async ({ page }) => {
  await open(page, student(60));
  await expect(page.locator(own)).toHaveCount(12);
  await page.getByRole("button", { name: "Garden", exact: true }).click();
  await expect(page.locator(own)).toHaveCount(0);
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await expect(page.locator(own)).toHaveCount(12);
  await startRound(page);
  await expect(page.locator(own)).toHaveCount(5);
});

test("the greeting stays a greeting while a pest is in the garden", async ({ page }) => {
  await open(page, student(3));
  await app(page, ({ store }) => { if (!store.game.pest) { store.devChoice("devRaider"); store.devRounds([{ grade: "good", minutes: 25 }]); } });
  const name = await app(page, ({ store }) => store.game.pest.name as string);
  await expect(page.locator(".sb .line")).not.toContainText(name);
  await expect(page.locator(".right")).toContainText(name);
});
