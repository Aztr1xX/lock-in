// The round screen and the keyboard: one screen in four scenes, and a break that stays calm.
import type { Page } from "@playwright/test";
import { app, expect, open, phase, startRound, student, test, toBreak } from "./app";

const SCENES = ["garden", "sky", "nook", "greenhouse"];
const TIMERS = ["stem", "blocks", "disc", "ring", "sun", "bar", "numbers"];
const box = (page: Page, selector: string) => page.locator(selector).first().evaluate((e) => { const r = e.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; });
const paused = (page: Page) => app(page, ({ run }) => run.paused as boolean);

for (const scene of SCENES) {
  test(`${scene}: a timer round has no camera controls, and its break is three things`, async ({ page }) => {
    await open(page, student(3, { settings: { scene } }));
    await startRound(page);
    await expect(page.getByRole("timer")).toBeVisible();
    await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
    for (const name of [/^View$/, /What it sees/, /Pop out/, /posture/i]) await expect(page.getByRole("button", { name }).or(page.getByRole("switch", { name }))).toHaveCount(0);

    await toBreak(page);
    await expect(page.getByRole("timer")).toBeVisible();
    await expect(page.getByRole("button", { name: "Details" })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Start round/ })).toBeVisible();
    await expect(page.locator(".rv .card:not(.news *)")).toHaveCount(1);
    await expect(page.locator("#round-details")).toHaveCount(0);

    await page.getByRole("button", { name: "Details" }).click();
    await expect(page.locator("#round-details")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("#round-details")).toHaveCount(0);
  });
}

for (const timer of TIMERS) {
  test(`the ${timer} timer shows its numbers`, async ({ page }) => {
    await open(page, student(3, { settings: { timer } }));
    await startRound(page);
    await expect(page.getByRole("timer")).toHaveText(/^2[45]:\d\d$/);
    const b = await page.getByRole("timer").boundingBox();
    expect(b!.height).toBeGreaterThan(40);
  });
}

test("open details never cover the break, even in the smallest window", async ({ page }) => {
  await page.setViewportSize({ width: 720, height: 560 });
  await open(page, student(3, { settings: { scene: "greenhouse" } }));
  await startRound(page);
  await toBreak(page);
  await page.getByRole("button", { name: "Details" }).click();
  const d = await box(page, "#round-details");
  for (const s of [".rv [role=timer]", ".rv .result", ".rv .next"]) expect((await box(page, s)).left).toBeGreaterThan(d.right);
});

test("Space pauses and resumes a round, but not from a button", async ({ page }) => {
  await open(page, student(3));
  await startRound(page);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press("Space");
  await expect.poll(() => paused(page)).toBe(true);
  await page.keyboard.press("Space");
  await expect.poll(() => paused(page)).toBe(false);
  await page.getByRole("switch", { name: "Shrubert" }).focus();
  await page.keyboard.press("Space");
  await expect(page.getByRole("switch", { name: "Shrubert" })).toHaveAttribute("aria-checked", "false");
  expect(await paused(page)).toBe(false);
});

test("Start is the first Tab stop on Home, and the calendar is one stop with arrow keys", async ({ page }) => {
  await open(page, student(20));
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: /^Start (focusing|round)/ })).toBeFocused();
  expect(await page.locator(".grid .day[tabindex='0']").count()).toBe(1);

  const today = page.locator(".grid .day.today");
  await today.focus();
  const focused = () => page.evaluate(() => document.activeElement!.getAttribute("aria-label")!.split(",").slice(0, 2).join());
  const label = (days: number) => page.evaluate((n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }).split(",").join(); }, days);
  for (const [key, days] of [["ArrowLeft", -1], ["ArrowUp", -8], ["ArrowDown", -1], ["ArrowRight", 0]] as const) {
    await page.keyboard.press(key);
    await expect.poll(async () => (await focused()).startsWith(await label(days))).toBe(true);
  }
  const month = await page.locator(".mhead h2").textContent();
  await page.keyboard.press("PageUp");
  await expect(page.locator(".mhead h2")).not.toHaveText(month!);
  await expect(page.locator(".grid .day:focus")).toHaveCount(1);
});

for (const [width, height] of [[1280, 800], [1920, 1080]]) {
  test(`Shrubert's speech bubble stays clear of the gardener at ${width} wide`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page, student(20, { exams: true }));
    const clear = async () => {
      await expect(page.locator(".home .bubble")).toBeVisible();
      for (let i = 0; i < 6; i++) { // while the scene plays
        const [b, hero, left] = [await box(page, ".home .bubble"), await box(page, ".home .sg-hero"), await box(page, ".home .left .panel")];
        expect(b.right).toBeLessThan(hero.left);
        expect(b.left).toBeGreaterThan(left.right);
        await page.waitForTimeout(300);
      }
    };
    await page.evaluate(() => (window as any).__dev.showMoment("arrival"));
    await expect.poll(() => app(page, ({ store }) => !!store.game.pest)).toBe(true);
    await clear(); // arriving
    await page.waitForTimeout(2500);
    await clear(); // camped
    await page.evaluate(() => {
      const s = (window as any).__store;
      for (let i = 0; i < 40 && s.game.pest; i++) s.devRounds([{ grade: "clean", minutes: 50 }]);
      (window as any).__dev.showMoment("win");
    });
    await clear(); // beaten
  });
}

test("the strike moves until it leaves, about 3 seconds in", async ({ page }) => {
  await open(page, student(20));
  await page.evaluate(() => (window as any).__dev.showMoment("arrival"));
  await expect.poll(() => app(page, ({ store }) => !!store.game.pest)).toBe(true);
  await startRound(page);
  await app(page, ({ run }) => run.devFinish());
  const strike = page.locator(".sk-root");
  await strike.waitFor();
  const from = Date.now();
  await page.waitForTimeout(2300);
  const still = () => strike.locator(".sk-rwrap").evaluate((e) => getComputedStyle(e).transform);
  const a = await still();
  await page.waitForTimeout(250);
  expect(await still()).not.toBe(a);
  await strike.waitFor({ state: "detached" });
  expect(Date.now() - from).toBeLessThan(4200);
  expect(await phase(page)).toBe("break");
});

for (const scene of ["greenhouse", "sky"]) {
  test(`${scene}: with a pest, what the camera sees still has room beside your plant`, async ({ page }) => {
    await open(page, student(20, { settings: { scene } }));
    await page.evaluate(() => (window as any).__dev.showMoment("arrival"));
    await expect.poll(() => app(page, ({ store }) => !!store.game.pest)).toBe(true);
    await startRound(page);
    await app(page, ({ run }) => { run.camOn = true; run.camStatus = "on"; });
    await expect(page.locator(".pest")).toBeVisible();
    await page.getByRole("switch", { name: "What it sees" }).click();
    await expect(page.locator(".pest")).toBeHidden();
    const panel = page.locator(".dock .info");
    expect(await panel.evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThan(2);
    const [a, b] = [await box(page, ".dock .info"), await box(page, ".dock .grow")];
    expect(a.top >= b.bottom || b.top >= a.bottom).toBe(true);
    await page.getByRole("switch", { name: "What it sees" }).click();
    await expect(page.locator(".pest")).toBeVisible();
  });
}
