// The promises the app makes: what it shows is what happened, and study is never lost.
import type { Page } from "@playwright/test";
import { app, expect, open, phase, startRound, student, test } from "./app";

const DAY = 86_400_000;

const flagRound = (page: Page) => app(page, ({ run, store }) => {
  run.addFlag("site", store.now, 0, "youtube.com", true);
  run.addFlag("phone", store.now, 70, "Phone in your hand", true);
  run.addFlag("site", store.now, 0, "reddit.com", true);
  run.addFlag("app", store.now, 0, "Discord", true);
});
/** Clicks through whatever plays after a round, up to the break. */
async function toBreak(page: Page) {
  for (let i = 0; i < 40 && (await phase(page)) !== "break"; i++) {
    const go = page.locator(".moment").getByRole("button", { name: "Continue", exact: true });
    if (await go.isVisible()) await go.click({ timeout: 1000 }).catch(() => {});
    else await page.keyboard.press("Space");
    await page.waitForTimeout(300);
  }
  expect(await phase(page)).toBe("break");
}
/** Makes the page's clocks jump ahead, as they do when a PC wakes up. */
const sleepFor = (page: Page, min: number) => page.evaluate((ms) => {
  const perf = performance.now.bind(performance), date = Date.now.bind(Date);
  performance.now = () => perf() + ms;
  Date.now = () => date() + ms;
}, min * 60_000);

test("See abilities opens Hero over the break, and goes back to it", async ({ page }) => {
  await open(page, student(0)); // the first round is always worth a level
  await startRound(page);
  await app(page, ({ run }) => run.devFinish());
  await page.getByRole("button", { name: "See abilities" }).click();
  await expect(page.getByText("Grower", { exact: true })).toBeVisible();
  expect(await phase(page)).toBe("break");
  await page.getByRole("button", { name: /Back to your break/ }).click();
  await expect(page.getByRole("button", { name: /^Start round/ })).toBeVisible();
});

test("every \"That wasn't me\" gives its points back", async ({ page }) => {
  await open(page, student(3));
  await startRound(page);
  await flagRound(page);
  await app(page, ({ run }) => run.devFinish());
  await toBreak(page);
  const score = () => app(page, ({ run }) => run.outcome.score as number);
  let last = await score();
  for (const left of [2, 1, 0]) {
    await page.getByRole("button", { name: "That wasn't me" }).first().click();
    await expect.poll(() => app(page, ({ run }) => run.undosLeft)).toBe(left);
    expect(await score()).toBeGreaterThan(last);
    last = await score();
  }
  expect(await app(page, ({ run }) => run.record.deductions.filter((d: any) => !d.undone).length)).toBe(1);
});

test("a clock that was once a month ahead doesn't stop rounds saving", async ({ page }) => {
  await open(page, student(3, { seen: { "clock.max": Date.now() + 30 * DAY } }));
  const n = await app(page, ({ store }) => store.data.rounds.length);
  await startRound(page);
  await app(page, ({ run }) => run.devFinish());
  await expect.poll(() => app(page, ({ store }) => store.data.rounds.length)).toBe(n + 1);
  expect(await app(page, ({ run }) => run.outcome.xp)).toBeGreaterThan(0);
  expect(await app(page, ({ store }) => store.data.seen["clock.max"] - store.now)).toBeLessThan(3_600_000);
});

test("a clock set back a day still saves the round, on the later day", async ({ page }) => {
  const ahead = Date.now() + DAY;
  await open(page, student(3, { seen: { "clock.max": ahead } }));
  await startRound(page);
  await app(page, ({ run }) => run.devFinish());
  await expect.poll(() => app(page, ({ run }) => run.outcome?.xp ?? 0)).toBeGreaterThan(0);
  expect(await app(page, ({ run }) => run.record.end)).toBeGreaterThan(ahead - 120_000);
});

for (const countUp of [false, true]) {
  test(`sleep isn't counted as study (${countUp ? "counting up" : "25 minutes"})`, async ({ page }) => {
    await open(page, student(3));
    await app(page, new Function("x", `x.store.setSettings({ countUp: ${countUp} })`) as any);
    await startRound(page);
    await sleepFor(page, 170);
    await expect(page.getByText("Your PC was asleep for 2 h 50 min. That time wasn't counted.")).toBeVisible();
    expect(await phase(page)).toBe("focus");
    expect(await app(page, ({ run }) => run.focusedSecs)).toBeLessThan(30);
  });
}

for (const [w, h] of [[720, 560], [1180, 800], [1280, 800], [1366, 768], [1440, 900], [1920, 1080]]) {
  test(`Home fits at ${w} x ${h}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await open(page, student(42, { exams: true }));
    await expect(page.getByText("Coming up", { exact: true })).toBeVisible();
    await page.waitForTimeout(600);
    const m = await page.evaluate(() => {
      const box = (s: string) => document.querySelector(s)!.getBoundingClientRect();
      const [l, r, set] = [box(".cols > *"), box(".cols .right"), box(".sb .setup")];
      return { left: l.left, right: innerWidth - r.right, clearL: set.left - l.right, clearR: r.left - set.right, cut: [...document.querySelectorAll(".sb .setup .opt")].some((e) => e.scrollWidth > e.clientWidth + 1) };
    });
    expect(Math.abs(m.left - m.right)).toBeLessThan(2);
    expect(m.clearL).toBeGreaterThan(4);
    expect(m.clearR).toBeGreaterThan(4);
    expect(m.cut).toBe(false);
  });
}
