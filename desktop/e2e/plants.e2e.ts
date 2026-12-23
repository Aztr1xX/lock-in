// The garden by keyboard: one Tab stop for all the plants, and arrow keys to walk between them.
import type { Page } from "@playwright/test";
import { app, expect, open, student, test } from "./app";

const on = (page: Page) => page.evaluate(() => {
  const el = document.activeElement as HTMLElement, id = el?.dataset?.plant;
  return id ? (window as any).__store.game.garden.findIndex((p: any) => p.id === id) : -1;
});
test("the plants are one Tab stop, and arrow keys walk the hill", async ({ page }) => {
  await open(page, student(300));
  await page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: /^Garden\b/ }).click();
  await expect(page.locator(".tile").first()).toBeVisible();
  const count = await app(page, ({ store }) => store.game.garden.length as number);
  expect(count).toBeGreaterThan(60);
  expect(await page.locator('.tile[tabindex="0"]').count()).toBe(1);
  await page.locator('.tile[tabindex="0"]').focus();
  expect(await on(page)).toBe(count - 1);
  await page.keyboard.press("Tab");
  expect(await on(page)).toBe(-1);
  await page.keyboard.press("Shift+Tab");
  expect(await on(page)).toBe(count - 1);
  // up the hill, past what was drawn at first: focus is never lost and the plant is in view
  for (let i = 1; i <= 8; i++) {
    await page.keyboard.press("ArrowUp");
    expect(await on(page)).toBe(count - 1 - 6 * i);
  }
  await expect.poll(() => page.evaluate(() => {
    const a = document.activeElement!.getBoundingClientRect(), b = document.querySelector("#garden-scroll")!.getBoundingClientRect();
    return a.top >= b.top - 1 && a.bottom <= b.bottom + 1;
  })).toBe(true);
  await page.keyboard.press("Enter");
  await expect(page.locator(".story")).toBeVisible();
  // scrolling far away with the mouse doesn't lose the place
  const at = await on(page);
  await page.evaluate(() => { const s = document.querySelector("#garden-scroll")!; s.scrollTop = s.scrollHeight; });
  await page.waitForTimeout(300);
  expect(await on(page)).toBe(at);
  await page.keyboard.press("Control+Home");
  expect(await on(page)).toBe(0);
  await page.keyboard.press("-");
  await page.waitForTimeout(400);
  expect(await on(page)).toBe(0);
});

// A young garden falls back to bigger plants than the step you had, which once left it at the top.
for (const [w, h] of [[1280, 800], [1280, 900]]) test(`a young garden opens at its newest plants, ${w}x${h}`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h });
  await open(page, student(45));
  await page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: /^Garden\b/ }).click();
  const place = () => page.locator("#garden-scroll").evaluate((e) => ({ hidden: e.scrollHeight - e.clientHeight, below: e.scrollHeight - e.clientHeight - e.scrollTop }));
  await expect.poll(async () => (await place()).below).toBeLessThan(3);
  expect((await place()).hidden).toBeGreaterThan(20); // or there was nothing to scroll
  await expect(page.locator(".growing")).toBeInViewport();
});

test("the garden's lists pick out plants, and what you own stands on the lawn", async ({ page }) => {
  await open(page, student(300));
  await app(page, ({ store }) => { store.choose("buy", { item: "orn-gnome" }); store.choose("buy", { item: "orn-skep" }); });
  await page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: /^Garden\b/ }).click();
  const owned = await app(page, ({ store }) => [...store.game.owned].filter((k: any) => k.startsWith("orn-")).length);
  expect(owned).toBeGreaterThan(1);
  await expect(page.locator("svg.orn")).toHaveCount(owned);
  await page.getByRole("combobox", { name: "Subject" }).click();
  await page.getByRole("option", { name: "Maths" }).click();
  await expect(page.getByRole("combobox", { name: "Subject" })).toContainText("Maths");
  await page.getByRole("combobox", { name: "Subject" }).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Home");
  await page.keyboard.press("Enter");
  await page.getByRole("combobox", { name: "Month" }).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await expect.poll(() => page.locator("#garden-scroll").evaluate((e) => e.scrollTop / e.scrollHeight)).toBeLessThan(0.3);
});

test("the shed: jars waiting before the first exam, then every exam on a shelf", async ({ page }) => {
  const save = student(120) as any, DAY = 86_400_000;
  await open(page, save);
  const shed = async () => { await page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: /^Stats/ }).click(); await page.getByRole("button", { name: "Open the shed" }).click(); };
  await shed();
  await expect(page.getByText("These jars are waiting.")).toBeVisible();
  await page.getByRole("button", { name: /Back to your stats/ }).click();
  await expect(page.getByRole("button", { name: "Open the shed" })).toBeFocused();
  // eight exams in one month: the old shed only had room for six
  const exams = Array.from({ length: 8 }, (_, i) => ({ id: `p${i}`, subject: "Maths", kind: "test", title: `Test ${i + 1}`, date: Date.now() - (40 + i) * DAY, goalMin: 300, created: Date.now() - 80 * DAY }));
  await page.evaluate((x) => { const s = (window as any).__store; s.set({ ...s.data, exams: x, seen: { ...s.data.seen, ...Object.fromEntries(x.map((e) => [`after:${e.id}`, 1])) } }); }, exams);
  await page.getByRole("button", { name: "Open the shed" }).click();
  await expect(page.locator(".jar")).toHaveCount(8);
  await page.locator(".jar").first().focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("region", { name: "The jar you picked" })).toContainText("Test 6");
  await page.getByRole("button", { name: "Open this storm" }).click();
  await expect(page.locator(".shed")).toBeVisible();
});
