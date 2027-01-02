// A garden is never lost: closing mid-round, a save that won't open, and backups.
import type { Page } from "@playwright/test";
import { app, expect, open, phase, startRound, student, test } from "./app";

const V2 = "lockin.save.v2";
const stored = (page: Page, key = V2) => page.evaluate((k) => localStorage.getItem(k), key);
const game = (page: Page) => app(page, ({ store }) => ({ level: store.game.level, nectar: store.game.nectar, plants: store.game.garden.length, min: store.game.totalMin, rounds: store.data.rounds.length }));

/** A round that has been going for 23 minutes, noted in the save, and then the app closes. */
async function closeMidRound(page: Page) {
  await startRound(page);
  await app(page, ({ run }) => { run.startAt -= 24 * 60_000; run.focusedSecs = 23 * 60; run.subject = "Maths"; });
  await expect.poll(() => app(page, ({ store }) => store.data.running?.focused ?? 0)).toBeGreaterThanOrEqual(23);
  await page.waitForTimeout(400); // the write waits a moment for more changes
  await page.reload();
  await page.waitForFunction(() => (window as any).__store?.loaded && (window as any).__run);
}

test("closing the app 23 minutes into a round doesn't lose them", async ({ page }) => {
  await open(page, student(3));
  const before = await game(page);
  await closeMidRound(page);
  await expect(page.getByRole("heading", { name: "You had 23 min of Maths going" })).toBeVisible();
  await page.getByRole("button", { name: "Keep it" }).click();
  await expect.poll(async () => (await game(page)).min).toBe(before.min + 23);
  const last = await app(page, ({ store }) => store.data.rounds.at(-1));
  expect(last).toMatchObject({ ended: "early", subject: "Maths" });
  expect(last.paid.xp).toBe(46);
  // once only
  await app(page, ({ store }) => store.flush());
  await page.reload();
  await page.waitForFunction(() => (window as any).__store?.loaded);
  await expect(page.getByRole("button", { name: "Keep it" })).toHaveCount(0);
  expect((await game(page)).rounds).toBe(before.rounds + 1);
});

test("a round left behind can be let go", async ({ page }) => {
  await open(page, student(3));
  const before = await game(page);
  await closeMidRound(page);
  await page.getByRole("button", { name: "Let it go" }).click();
  await expect(page.getByRole("button", { name: "Let it go" })).toHaveCount(0);
  expect(await game(page)).toEqual(before);
  await startRound(page);
  expect(await phase(page)).toBe("focus");
});

test("a round that ends normally leaves nothing behind", async ({ page }) => {
  await open(page, student(3));
  await startRound(page);
  await app(page, ({ run }) => { run.startAt -= 25 * 60_000; run.focusedSecs = 24 * 60 + 58; });
  await page.getByRole("button", { name: "Take your break" }).click();
  await expect.poll(() => phase(page), { timeout: 15_000 }).not.toBe("focus");
  expect(await app(page, ({ store }) => store.data.running)).toBeNull();
});

test("the old save stays as it was after the update", async ({ page }) => {
  const save = student(20);
  await open(page, save);
  await expect.poll(() => stored(page)).toContain('"v":2');
  expect(await stored(page, "lockin.save.v1")).toBe(JSON.stringify(save));
});

test("a damaged save says so and offers the last good one", async ({ page }) => {
  await open(page, student(20));
  await app(page, async ({ store }) => { store.setSettings({ breakMin: 6 }); await store.flush(); });
  const before = await game(page);
  // damaged while the app was closed
  await page.addInitScript((k) => { if (!sessionStorage.getItem("cut")) { sessionStorage.setItem("cut", "1"); localStorage.setItem(k, '{"v":2,"profile":{"na'); } }, V2);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Your saved garden didn't open" })).toBeVisible();
  expect(await stored(page)).toBe('{"v":2,"profile":{"na'); // nothing written until they choose
  await page.getByRole("button", { name: "Open this one" }).click();
  await page.waitForFunction(() => (window as any).__store?.loaded);
  expect(await game(page)).toEqual(before);
  expect(await stored(page, `${V2}.aside`)).toBe('{"v":2,"profile":{"na');
});

test("a damaged save with no backups never becomes an empty garden by itself", async ({ page }) => {
  await page.addInitScript(() => { if (!sessionStorage.getItem("bad")) { sessionStorage.setItem("bad", "1"); localStorage.setItem("lockin.save.v2", "???"); } });
  await open(page).catch(() => {});
  await expect(page.getByText("There are no backups on this PC that open.")).toBeVisible();
  await page.getByRole("button", { name: "Start a new garden" }).click();
  await expect(page.getByText("Start with an empty garden?")).toBeVisible();
  await page.getByRole("button", { name: "Start a new garden" }).click();
  await page.waitForFunction(() => (window as any).__store?.loaded);
  expect(await stored(page, `${V2}.aside`)).toBe("???");
});

test("a backup file opens the same garden on another PC", async ({ page, browser }) => {
  await open(page, student(20, { exams: true }));
  const mine = await game(page);
  const backupTab = async (p: Page) => { await p.getByRole("button", { name: "Settings" }).first().click(); await p.getByRole("tab", { name: "Backup" }).click(); };
  await backupTab(page);
  await page.getByLabel("Password", { exact: true }).fill("daisy chain");
  await page.getByLabel("Same again").fill("daisy chains");
  await page.getByRole("button", { name: "Save a backup" }).click();
  await expect(page.getByText("The two passwords aren't the same.")).toBeVisible();
  await page.getByLabel("Same again").fill("daisy chain");
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Save a backup" }).click()]);
  await expect(page.getByText(/^Saved as/).first()).toBeVisible();

  const other = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  await open(other, student(2));
  await backupTab(other);
  const choose = async (password: string) => {
    await other.getByLabel("Its password").fill(password);
    const [c] = await Promise.all([other.waitForEvent("filechooser"), other.getByRole("button", { name: "Choose the file" }).click()]);
    await c.setFiles(await file.path());
  };
  await choose("wrong one");
  await expect(other.getByText("That password doesn't open this backup.")).toBeVisible();
  await choose("daisy chain");
  await other.getByRole("button", { name: "Use this backup" }).click();
  await expect(other.getByText(/is open\. The one it replaced is kept/).first()).toBeVisible();
  expect(await game(other)).toEqual(mine);
  await other.getByRole("button", { name: "Show them" }).click();
  await expect(other.getByText(/Kept before an update or a restored backup/)).toBeVisible();
  await other.context().close();
});

test("deleting a beaten exam takes nothing back", async ({ page }) => {
  await open(page, student(3));
  await app(page, ({ store }) => { store.devAddExam(5); store.devRounds(Array.from({ length: 10 }, () => ({ grade: "good", minutes: 25, subject: "Maths" }))); });
  const before = await game(page);
  const id = await app(page, ({ store }) => store.game.jars.find((j: any) => j.beaten).exam.id as string);
  await page.evaluate((x) => (window as any).__store.removeExam(x), id);
  expect(await game(page)).toEqual(before);
  await app(page, ({ store }) => store.devRemoveTests());
  expect((await game(page)).rounds).toBe(before.rounds - 10);
});

test("a long save from 0.4 says it's being updated while it opens, and only then", async ({ page }) => {
  const save = student(700, { seen: { tips: 1 } });
  await page.addInitScript(() => {
    new MutationObserver(() => { if (document.querySelector(".updating")) (window as any).__told = true; }).observe(document, { childList: true, subtree: true });
  });
  await open(page, save);
  expect(save.rounds.length).toBeGreaterThan(300);
  expect(await page.evaluate(() => (window as any).__told)).toBe(true);
  await expect(page.locator(".updating")).toHaveCount(0);
  await expect.poll(() => stored(page)).not.toBeNull();
  await page.reload();
  await page.waitForFunction(() => (window as any).__store?.loaded);
  expect(await page.evaluate(() => (window as any).__told)).toBeUndefined();
});

test("a garden from the version before is copied just as it was before it's moved over", async ({ page, browser, baseURL }) => {
  await open(page, student(20));
  await app(page, ({ store }) => store.flush());
  const before = await game(page);
  // as 0.12.0 left it, with the same day's rounds in it
  const old = await page.evaluate((k) => { const s = JSON.parse(localStorage.getItem(k)!); s.game.rules = 3; return JSON.stringify(s); }, V2);
  const next = await (await browser.newContext({ baseURL })).newPage();
  await next.addInitScript(([k, text]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, text); }, [V2, old] as const);
  await open(next);
  expect(await game(next)).toEqual(before);
  expect(JSON.parse((await stored(next))!).game.rules).toBe(4);
  expect(await stored(next, "lockin.save.replaced")).toBe(old);
  // and not again on the next start
  await next.evaluate(() => localStorage.removeItem("lockin.save.replaced"));
  await next.reload();
  await next.waitForFunction(() => (window as any).__store?.loaded);
  expect(await stored(next, "lockin.save.replaced")).toBeNull();
  await next.context().close();
});
