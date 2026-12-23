// From Home into a round, and from a round into its break: what plays in between, what skips it, and a
// timer that never moves.
import type { Page } from "@playwright/test";
import { app, expect, open, phase, startRound, student, test } from "./app";

const end = (page: Page) => app(page, ({ run }) => run.devFinish());
const ending = (page: Page) => page.locator(".rv .end");
const timer = (page: Page) => page.getByRole("timer").evaluate((e) => { const r = e.getBoundingClientRect(); return { x: (r.left + r.right) / 2, left: r.left, top: r.top }; });
/** Adds good test rounds until a pest is in the garden. */
const withPest = async (page: Page) => { await page.evaluate(() => (window as any).__dev.showMoment("arrival")); await expect.poll(() => app(page, ({ store }) => !!store.game.pest)).toBe(true); };

test("a normal round ends in about four seconds of its own, then the break starts whole", async ({ page }) => {
  await open(page, student(3));
  await startRound(page);
  await end(page);
  await expect(ending(page)).toContainText("minutes, all yours.");
  expect(await phase(page)).toBe("after");
  const from = Date.now();
  await expect(page.locator(".petals svg")).toHaveCount(30);
  await expect(page.locator(".moment")).toHaveCount(0);
  await expect.poll(() => phase(page)).toBe("break");
  expect(Date.now() - from).toBeGreaterThan(3000);
  expect(Date.now() - from).toBeLessThan(5500);
  expect(await app(page, ({ run }) => run.breakSecs - run.breakLeft)).toBeLessThan(2);
  await expect(ending(page)).toHaveCount(0);
});

test("the very first round gets an ending too", async ({ page }) => {
  await open(page, { ...student(0), rounds: [] });
  await startRound(page);
  await end(page);
  await expect(page.getByText("Your first round, done.").or(page.locator(".moment"))).toBeVisible();
});

for (const how of ["a key", "a click"]) {
  test(`${how} skips the ending`, async ({ page }) => {
    await open(page, student(3));
    await startRound(page);
    await end(page);
    await ending(page).waitFor();
    if (how === "a key") { await page.keyboard.press("Shift"); expect(await phase(page)).toBe("after"); await page.keyboard.press("k"); }
    else await page.mouse.click(300, 600);
    expect(await phase(page)).toBe("break");
  });
}

test("a round under ten minutes goes straight to its break", async ({ page }) => {
  await open(page, student(3, { settings: { roundMin: 5 } }));
  await startRound(page);
  await end(page);
  await expect.poll(() => phase(page)).toBe("break");
  await expect(page.locator(".petals, .moment")).toHaveCount(0);
});

test("with a pest the strike is the ending, and any key skips it", async ({ page }) => {
  await open(page, student(20));
  await withPest(page);
  await startRound(page);
  await end(page);
  await expect(page.getByRole("dialog", { name: /^Your gardener strikes/ })).toBeFocused();
  await expect(ending(page)).toHaveCount(0);
  await page.keyboard.press("j");
  await expect(page.locator(".sk-skipped")).toBeVisible();
  await page.keyboard.press("j");
  await expect.poll(() => phase(page)).not.toBe("after");
});

test("ending early is quiet", async ({ page }) => {
  await open(page, student(3));
  await startRound(page);
  const b = (await page.getByRole("button", { name: /^Hold to end/ }).boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await expect.poll(() => phase(page)).toBe("ended");
  await page.mouse.up();
  await expect(page.locator(".petals, .petal, .flash, .moment")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Round ended early" })).toBeVisible();
  // Enter that was still held doesn't leave the screen for you
  await page.keyboard.press("Enter");
  expect(await phase(page)).toBe("ended");
});

for (const scene of ["garden", "sky", "nook", "greenhouse"]) {
  test(`${scene}: every timer stays where it was when the break starts, with the details open too`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 1180, height: 800 });
    await open(page, student(3, { settings: { scene } }));
    for (const kind of ["stem", "blocks", "disc", "ring", "sun", "bar", "numbers"]) {
      await page.evaluate((timer) => { (window as any).__store.setSettings({ timer }); (window as any).__run.start(); }, kind);
      await page.waitForTimeout(500);
      const a = await timer(page);
      await end(page);
      await expect.poll(async () => { if ((await phase(page)) !== "break") await page.keyboard.press("Escape"); return phase(page); }).toBe("break");
      const still = async () => {
        const b = await timer(page);
        expect(Math.abs(b.top - a.top)).toBeLessThan(1.5);
        // the calm scenes write from the left, so there it's the left edge that stays
        if (scene === "sky" || scene === "nook") expect(Math.abs(b.left - a.left)).toBeLessThan(4);
        else expect(Math.abs(b.x - a.x)).toBeLessThan(1.5);
      };
      await expect(page.locator(".moment")).toHaveCount(0);
      await still();
      await page.getByRole("button", { name: "Details" }).click();
      await still();
      await page.evaluate(() => (window as any).__run.leave());
      await expect(page.locator(".rv")).toHaveCount(0);
    }
  });
}

test("Home fades into the round, Shrubert hops over and the gardener has walked off", async ({ page }) => {
  await open(page, student(3));
  await page.getByRole("button", { name: /^Start (focusing|round)/ }).click();
  await expect(page.locator(".walk.off")).toHaveCount(1);
  await page.waitForTimeout(700);
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.locator(".walk.back")).toHaveCount(1);
  await expect(page.locator(".walk")).toHaveCount(0);
  await startRound(page);
  await expect(page.locator(".spot.hop")).toHaveCount(1);
  await expect(page.locator(".home")).toHaveCount(0); // gone once the round has faded in
  // and Space belongs to the round now, not to the Start button that was fading out
  await expect(page.getByRole("timer")).toBeVisible();
});

test("the loot pouch works with Enter alone, and says the rarity once", async ({ page }) => {
  await open(page, student(20));
  await page.evaluate(() => (window as any).__dev.showMoment("loot"));
  await expect(page.getByRole("button", { name: "Open the loot pouch" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator(".loot .go")).toBeFocused();
  expect((await page.locator(".loot .gear, .loot h2").allTextContents()).join(" ").match(/Rare/g)).toHaveLength(1);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Carry on" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator(".moment")).toHaveCount(0);
});

test("Enter never spends Nectar on an ability by itself", async ({ page }) => {
  await open(page, student(20));
  await page.evaluate(() => (window as any).__dev.showMoment("choice"));
  await expect(page.getByRole("dialog")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".moment")).toHaveCount(0);
});

test("the volume is a slider, and turning sounds off puts it away", async ({ page }) => {
  await open(page, student(3));
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("tab", { name: "Rounds" }).or(page.getByRole("button", { name: "Rounds", exact: true })).first().click();
  const slider = page.getByRole("slider", { name: "Volume" });
  await expect(slider).toHaveValue("60");
  await slider.focus();
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => app(page, ({ store }) => store.data.settings.volume)).toBe(65);
  for (const name of ["Round ends", "Break ends", "Bloom or beaten pest"]) await page.getByRole("button", { name }).click();
  await page.getByRole("switch", { name: "Play soft sounds" }).click();
  await expect(slider).toHaveCount(0);
});
