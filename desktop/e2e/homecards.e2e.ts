import type { Page } from "@playwright/test";
import { expect, open, student, test } from "./app";

// Home never scrolls as a whole, so nothing in its side columns may end up out of reach.

const LONG = Array.from({ length: 8 }, (_, i) => `Change ${i + 1} ${"with a lot to say about it ".repeat(6)}`.slice(0, 140));

/** Shows Home's update card, with the longest notes a release can have. */
const showCard = (page: Page, kind: "fresh" | "ready") => page.evaluate(async ([kind, notes]) => {
  const path = "/src/lib/updater.svelte.ts", { updater } = await import(path);
  if (kind === "fresh") updater.fresh = { version: "0.8.0", notes };
  else updater.s = { kind: "ready", version: "0.8.0", notes };
}, [kind, LONG] as const);

/** Clicks where the button is drawn. A normal click() would scroll it into view first, which a person can't do. */
async function clickWhereItIs(page: Page, name: string) {
  const box = (await page.locator(".right").getByRole("button", { name, exact: true }).boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

for (const [width, height] of [[1280, 800], [720, 560], [1920, 700]])
  for (const [kind, close, title] of [["fresh", "Got it", "You're on Study Shrub 0.8.0"], ["ready", "Later", "Study Shrub 0.8.0"]] as const)
    test(`the update card (${kind}) can be closed at ${width} x ${height}, with other cards on Home too`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await open(page, student(12));
      await expect(page.locator(".right .ev")).toBeVisible();
      await showCard(page, kind);
      const card = page.getByRole("region", { name: title, exact: true });
      await expect(card).toBeVisible();
      await page.waitForTimeout(400); // it rises into place
      await clickWhereItIs(page, close);
      await expect(card).toHaveCount(0);
    });

test("cards that don't fit can be scrolled to their ends", async ({ page }) => {
  await open(page, student(12, { exams: true }));
  // how tall the month is depends on the date (up to six weeks, up to three subjects in a day), so make it tall
  await page.addStyleTag({ content: ".left .day { height: 60px !important; }" });
  await showCard(page, "ready");
  for (const [column, last] of [[".left .cards", page.getByRole("button", { name: "+ Add an exam or test" })], [".right .cards", page.locator(".right .ev > :last-child")]] as const) {
    await expect(last).not.toBeInViewport({ ratio: 1 }); // or this checks nothing
    const box = (await page.locator(column).boundingBox())!;
    await page.mouse.move(box.x + 100, box.y + 100);
    await page.mouse.wheel(0, 2000);
    await expect(last).toBeInViewport({ ratio: 1 });
  }
});
