// Colours for the garden in the Nectar shop: try one on, buy it, switch, and see it everywhere.
import type { Page } from "@playwright/test";
import { app, expect, open, student, test } from "./app";

const toColours = async (page: Page) => {
  await page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: /^Garden\b/ }).click();
  await page.getByRole("button", { name: /^Nectar shop/ }).click();
  await page.getByRole("radio", { name: "Colours" }).click();
};
const up = (page: Page) => app(page, ({ store }) => [store.yard.fence, store.game.nectar] as [string, number]);

test("trying a colour on spends nothing, buying asks once, and switching back is free", async ({ page }) => {
  await open(page, student(45));
  await toColours(page);
  const [, before] = await up(page);
  await page.getByRole("radio", { name: "Buttercup, 80 Nectar" }).click();
  expect(await up(page)).toEqual(["", before]);
  await page.getByRole("button", { name: "80 Nectar" }).click();
  expect(await up(page)).toEqual(["", before]);
  await page.getByRole("button", { name: "Buy for 80?" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Your buttercup fence is up" })).toBeVisible();
  const [fence, after] = await up(page);
  expect([fence, Math.round(before - after)]).toEqual(["buttercup", 80]);
  await page.getByRole("radio", { name: "Cream, yours" }).click();
  expect(await up(page)).toEqual(["", after]);
  await page.getByRole("radio", { name: "Buttercup, yours" }).click();
  expect(await up(page)).toEqual(["buttercup", after]);
  // the garden behind the shop and Home are painted with it, and still are after a restart
  await page.keyboard.press("Escape");
  await expect(page.getByText("Nectar shop", { exact: true }).and(page.getByRole("heading"))).toBeHidden();
  await page.waitForTimeout(1000);
  await page.reload();
  await page.waitForFunction(() => (window as any).__store?.loaded);
  expect((await up(page))[0]).toBe("buttercup");
  const drawn = () => page.locator(".world").first().innerHTML();
  await expect(page.locator(".world").first()).toBeVisible();
  const yellow = await drawn();
  await app(page, ({ store }) => store.setYard({ fence: "" }));
  await expect.poll(async () => (await drawn()) !== yellow).toBe(true);
});

test("a colour you can't afford yet shows in the picture and says how much is missing", async ({ page }) => {
  await open(page, student(30));
  await toColours(page);
  await page.getByRole("radio", { name: "Winter, 320 Nectar" }).click();
  await expect(page.getByRole("img", { name: /Winter, as it would look/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^320 Nectar, \d+ to go$/ })).toBeDisabled();
});

test("arrow keys try the colours on, one Tab stop a row", async ({ page }) => {
  await open(page, student(45));
  await toColours(page);
  const cream = page.getByRole("radio", { name: "Cream, yours" });
  await cream.focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "Buttercup, 80 Nectar" })).toBeFocused();
  await expect(page.getByRole("img", { name: /^Fence: Buttercup/ })).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("radio", { name: "Terracotta, yours" })).toBeFocused();
});
