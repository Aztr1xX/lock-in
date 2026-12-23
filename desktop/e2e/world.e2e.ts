// The painted garden behind the app: where your own plants show up in it, and what a pest changes.
import { expect } from "@playwright/test";
import { app, open, startRound, student, test } from "./app";

const own = ".world image";

test("three of your plants stand on Home, none in a round, and only once on the Garden tab", async ({ page }) => {
  await open(page, student(60));
  await expect(page.locator(own)).toHaveCount(3);
  await page.getByRole("button", { name: "Garden", exact: true }).click();
  await expect(page.locator(own)).toHaveCount(0);
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await expect(page.locator(own)).toHaveCount(3);
  await startRound(page);
  await expect(page.locator(own)).toHaveCount(0);
});

test("the greeting stays a greeting while a pest is in the garden", async ({ page }) => {
  await open(page, student(3));
  await app(page, ({ store }) => { if (!store.game.pest) { store.devChoice("devRaider"); store.devRounds([{ grade: "good", minutes: 25 }]); } });
  const name = await app(page, ({ store }) => store.game.pest.name as string);
  await expect(page.locator(".sb .line")).not.toContainText(name);
  await expect(page.locator(".home .note")).toContainText(name);
});

test("a plant you want on Home stands there, and the switch in its story takes it away again", async ({ page }) => {
  await open(page, student(60));
  const tab = async (name: string) => { await page.getByRole("button", { name, exact: true }).click(); await page.waitForTimeout(600); }; // the last tab has faded out
  await tab("Garden");
  await page.locator(".tile").first().click();
  const keep = page.getByRole("switch", { name: "Always show on Home" });
  await expect(keep).toHaveAttribute("aria-checked", "false");
  await keep.click();
  await expect(keep).toHaveAttribute("aria-checked", "true");
  expect(await app(page, ({ store }) => store.data.settings.homePlants.length)).toBe(1);
  await tab("Home");
  await expect(page.locator(own)).toHaveCount(3);
  await tab("Garden");
  await page.locator(".tile").first().click();
  await keep.click();
  expect(await app(page, ({ store }) => store.data.settings.homePlants.length)).toBe(0);
});

test("no screen has a large bright area, by day", async ({ page }) => {
  await open(page, student(60, { exams: true }));
  const bright = () => page.evaluate(() => [...document.querySelectorAll<HTMLElement>("body *")].flatMap((e) => {
    if (e.closest("svg, .dev, .dev-btn")) return [];
    const c = getComputedStyle(e).backgroundColor.match(/[\d.]+/g)!.map(Number), r = e.getBoundingClientRect();
    const light = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    return (c[3] ?? 1) > 0.6 && light > 185 && Math.min(r.width, r.height) > 20 && r.width * r.height > 2500 ? [`${e.tagName}.${e.className}`] : [];
  }));
  for (const name of ["Home", "Garden", "Gardener", "Map", "Stats", "Settings"]) {
    await page.getByRole("navigation").getByRole("button", { name: new RegExp(`^${name}\\b`) }).first().click();
    await page.waitForTimeout(500);
    expect(await bright(), name).toEqual([]);
  }
});
