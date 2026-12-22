import { app, expect, open, phase, startRound, student, test } from "./app";

test("a new user can make a gardener, reach Home and has a plant growing", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: /Hi, Shrubert/ }).click();
  await page.getByRole("button", { name: "Curls", exact: true }).click();
  await page.getByRole("button", { name: "That's me" }).click();
  await page.getByRole("button", { name: "Show me around" }).click();
  await page.getByRole("button", { name: /skip the tour/i }).click();
  await expect(page.getByRole("button", { name: /^Start focusing/ })).toBeVisible();
  expect(await app(page, ({ store }) => [store.data.profile.look.hair, store.game.growing?.species])).toEqual(["curls", "daisy"]);
});

test("Start can be cancelled during the countdown", async ({ page }) => {
  await open(page, student(3));
  await page.getByRole("button", { name: /^Start focusing/ }).click();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("button", { name: /^Start focusing/ })).toBeVisible();
  expect(await phase(page)).toBe("idle");
});

test("a finished round is saved, pays XP and is still there after a restart", async ({ page }) => {
  await open(page, student(20));
  const before = await app(page, ({ store }) => store.data.rounds.length);
  await startRound(page);
  await app(page, ({ run }) => run.devFinish());
  await expect.poll(() => app(page, ({ store }) => store.data.rounds.length)).toBe(before + 1);
  expect(await app(page, ({ run }) => run.outcome.xp)).toBeGreaterThan(0);
  await page.waitForTimeout(500); // the save is written a moment later
  await page.reload();
  await page.waitForFunction(() => (window as any).__store?.loaded);
  expect(await app(page, ({ store }) => store.data.rounds.length)).toBe(before + 1);
});

test("a round can be paused and resumed", async ({ page }) => {
  await open(page, student(3));
  await startRound(page);
  await page.getByRole("button", { name: /^Pause/ }).click();
  const at = await app(page, ({ run }) => run.focusedSecs);
  await page.waitForTimeout(800);
  expect(await app(page, ({ run }) => run.focusedSecs)).toBe(at);
  await page.getByRole("button", { name: /^(Resume|Keep going|Continue)/ }).click();
  await expect.poll(() => app(page, ({ run }) => run.focusedSecs)).toBeGreaterThan(at);
});

test("every tab opens", async ({ page }) => {
  await open(page, student(42, { exams: true }));
  for (const [tab, text] of [["Garden", "Your garden"], ["Hero", "Tools"], ["Map", "Your map"], ["Stats", "Your stats"], ["Settings", "Settings"], ["Home", "Coming up"]]) {
    await page.getByRole("navigation").getByRole("button", { name: new RegExp(`^${tab}`) }).click();
    await expect(page.getByText(text, { exact: true }).first()).toBeVisible();
  }
});
