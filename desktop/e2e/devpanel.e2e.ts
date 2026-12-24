// The Dev panel's shortcuts, used the way they are in testing: pressed fast.
import { expect } from "@playwright/test";
import { app, open, student, test } from "./app";

test("a burst of Skip 8 h presses goes in together, so none are left waiting to freeze the garden", async ({ page }) => {
  await open(page, student(60));
  await page.getByRole("button", { name: "Garden", exact: true }).click();
  await page.getByRole("button", { name: "Dev", exact: true }).click();
  const before = await app(page, ({ store }) => store.data.rounds.length as number);
  // presses that arrive while the garden is still being drawn, as fast clicking makes them
  const batches = await page.evaluate(async () => {
    const s = (window as any).__store, add = s.devRounds.bind(s);
    let n = 0;
    s.devRounds = (list: object[]) => (n++, add(list));
    const skip = [...document.querySelectorAll<HTMLElement>(".dev button")].find((b) => b.textContent!.startsWith("Skip 8 h"))!;
    for (let i = 0; i < 20; i++) skip.click();
    await new Promise((done) => requestAnimationFrame(() => setTimeout(() => requestAnimationFrame(() => setTimeout(done)))));
    return n;
  });
  expect(batches).toBe(2); // the first straight away, the other 19 as one
  expect(await app(page, ({ store }) => store.data.rounds.length as number)).toBe(before + 20 * 16);
  const plants = await app(page, ({ store }) => store.game.garden.length as number);
  await expect(page.locator(".side header p")).toContainText(`${plants} plants`);
  // and the garden still answers. The newest plant's spot differs each run and can be under the panel, so close it first
  await page.locator(".dev").getByRole("button", { name: "Close", exact: true }).click();
  await page.locator(".tile").last().click();
  await expect(page.locator(".story h2")).toBeVisible();
});
