// What keeps a round calm and a garden safe: the bell that waits, scenery that holds still, a word about
// uploads before the first blocked round, a word about backups, and the plant of the month.
import type { Page } from "@playwright/test";
import { app, expect, open, phase, startRound, student, test } from "./app";

const toBell = (page: Page) => app(page, ({ run }) => { run.focusedSecs = run.plannedSecs; });
const moving = (page: Page) => page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && a.effect?.getTiming().iterations === Infinity).length);

test("the bell waits, and the break starts by itself if nothing is pressed", async ({ page }) => {
  await open(page, student(3));
  await startRound(page);
  await toBell(page);
  await expect(page.getByRole("button", { name: "Take your break" })).toBeVisible();
  await expect(page.getByText(/Your break starts in \d+ s/)).toBeVisible();
  expect(await phase(page)).toBe("focus");
  await app(page, ({ run }) => { run.startAt -= 25 * 60_000; run.bellLeft = 0.2; });
  await expect.poll(() => phase(page)).not.toBe("focus");
  expect(await app(page, ({ run }) => [run.record.focused, run.record.ended])).toEqual([25, "done"]);
});

test("keep going counts on, with the time at the bell, and earns a break at least as long", async ({ page }) => {
  await open(page, student(3));
  await startRound(page);
  const at = await page.getByRole("timer").boundingBox();
  await toBell(page);
  await page.getByRole("button", { name: "Take your break" }).waitFor();
  await app(page, ({ run }) => { run.over = 20; });
  await page.getByRole("button", { name: "Keep going" }).click();
  expect(await app(page, ({ run }) => run.focusedSecs)).toBeGreaterThanOrEqual(25 * 60 + 20);
  await expect(page.getByText("25 min done, still going")).toBeVisible();
  expect(Math.abs((await page.getByRole("timer").boundingBox())!.y - at!.y)).toBeLessThan(2);
  await app(page, ({ run }) => { run.startAt -= 41 * 60_000; run.focusedSecs = 40 * 60; return run.finish("early"); });
  await app(page, ({ run }) => { if (run.phase === "after") run.startBreak(); });
  expect(await app(page, ({ run }) => [Math.floor(run.record.focused), run.record.ended, run.breakSecs / 60])).toEqual([40, "done", 8]);
});

test("in the last minute you can say so ahead, and no bell rings", async ({ page }) => {
  await open(page, student(3));
  await startRound(page);
  await expect(page.getByRole("button", { name: /Keep going/ })).toHaveCount(0);
  await app(page, ({ run }) => { run.focusedSecs = run.plannedSecs - 40; });
  await page.getByRole("button", { name: /Keep going/ }).click();
  await toBell(page).then(() => page.waitForTimeout(0));
  expect(await app(page, ({ run }) => [run.keptFrom, run.atBell])).toEqual([25, false]);
});

test("scenery holds still a minute into a round and behind other windows, and carries on after", async ({ page }) => {
  await open(page, student(20));
  await expect.poll(() => moving(page)).toBeGreaterThan(5);
  await page.evaluate(() => void window.dispatchEvent(new Event("blur")));
  await expect.poll(() => moving(page), { timeout: 15_000 }).toBe(0);
  await page.evaluate(() => void window.dispatchEvent(new Event("focus")));
  await expect.poll(() => moving(page)).toBeGreaterThan(5);
  await startRound(page);
  await expect.poll(() => moving(page)).toBeGreaterThan(3);
  await app(page, ({ run }) => { run.focusedSecs = 61; });
  await expect.poll(() => moving(page), { timeout: 15_000 }).toBe(0);
  await app(page, ({ run }) => run.devFinish());
  await app(page, ({ run }) => { if (run.phase === "after") run.startBreak(); });
  await expect.poll(() => moving(page)).toBeGreaterThan(3);
});

test("a big garden without a copy gets one quiet line, and Later puts it away", async ({ page }) => {
  await open(page, student(40));
  const line = page.getByRole("region", { name: "Backup" });
  await expect(page.getByText("The garden got simpler")).toBeVisible();
  await expect(line).toHaveCount(0); // one piece of news at a time
  await page.getByRole("button", { name: "Close", exact: true }).first().click();
  await expect(line).toContainText("Your garden is only on this PC");
  await line.getByRole("button", { name: "Back it up" }).click();
  await expect(page.getByRole("tab", { name: "Backup" })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: /^Home/ }).click();
  await line.getByRole("button", { name: "Later" }).click();
  await expect(line).toHaveCount(0);
});
test("a small garden isn't told about backups", async ({ page }) => {
  await open(page, student(4));
  await page.waitForTimeout(500);
  await expect(page.getByRole("region", { name: "Backup" })).toHaveCount(0);
});

test("the plant of the month comes first, can be planted, and has a page in the seed book", async ({ page }) => {
  await open(page, student(5));
  const month = new Date().toLocaleDateString("en-GB", { month: "long" });
  await expect(page.locator(".bubble")).toContainText(`${month}'s plant is here!`);
  await page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: /^Garden\b/ }).click();
  await page.getByRole("button", { name: /^Seed book/ }).click();
  await page.getByRole("tab", { name: "Months" }).click();
  await expect(page.getByRole("heading", { name: "Plants of the month" })).toBeVisible();
  await expect(page.locator("button.spec")).toHaveCount(12);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: /^Grow something else$/ }).click();
  const first = page.locator(".card").first();
  await expect(first).toContainText(month);
  await expect(page.locator(".card", { hasText: "Back in" })).toHaveCount(11);
  await first.click();
  const key = await app(page, ({ store }) => store.game.growing.species);
  expect(key).toMatch(/hyacinth|ranunculus|freesia|lilyofthevalley|delphinium|dahlia|gladiolus|chrysanthemum|chineselantern|carnation|poinsettia/);
});
