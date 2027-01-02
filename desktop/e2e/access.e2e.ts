// For everyone: every screen goes through axe (names, roles, landmarks, target sizes), what you'd otherwise
// have to see is said out loud, nothing needs a mouse or a held button, and it can all be zoomed in on.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import type { Page } from "@playwright/test";
import { app, expect, open, phase, startRound, student, test, toBreak } from "./app";

const axe = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const goTo = (page: Page, tab: string) => page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: new RegExp(`^${tab}\\b`) }).click();
const said = (page: Page) => page.locator(".aloud");

/** What axe finds on the screen as it is now. Two rules are left out: it can't read colours over a painting,
 *  and it runs the words of a button together ("Maths paper 1in 9 days") before comparing them with its name. */
async function check(page: Page, where: string) {
  await page.waitForTimeout(500); // whatever slides in has landed
  if (!(await page.evaluate(() => "axe" in window))) await page.evaluate(axe);
  const found = await page.evaluate(async () => {
    const r = await (window as any).axe.run({ exclude: [".dev-btn", ".dev"] }, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"], rules: { "color-contrast": { enabled: false }, "label-content-name-mismatch": { enabled: false }, "target-size": { enabled: true } } });
    return r.violations.flatMap((v: any) => v.nodes.map((n: any) => `${v.id}: ${n.html.slice(0, 140)}`));
  });
  expect(found, where).toEqual([]);
}

test("the first run passes axe", async ({ page }) => {
  await open(page);
  await check(page, "welcome");
  await page.getByRole("button", { name: "Hi, Shrubert" }).click();
  await check(page, "the maker");
  await page.getByRole("button", { name: "That's me" }).click();
  await check(page, "the camera question");
  await page.getByRole("button", { name: "No camera" }).click();
  await check(page, "the YouTube question");
  await page.getByRole("button", { name: "Yes, I do" }).click();
  await check(page, "what strong blocking does");
  await page.getByRole("button", { name: "Not now" }).click();
  await check(page, "the first round");
});

test("every tab passes axe", async ({ page }) => {
  await open(page, student(60, { exams: true }));
  for (const tab of ["Home", "Garden", "Gardener", "Map", "Stats"]) { await goTo(page, tab); await check(page, tab); await expect(page).toHaveTitle(`${tab} - Study Shrub`); await expect(page.getByRole("main")).toHaveCount(1); }
  await page.getByRole("radio", { name: "Year" }).click();
  await check(page, "the year");
  await goTo(page, "Settings");
  for (const part of ["Focus screen", "Rounds", "Blocking", "Camera", "Backup", "Updates", "About"]) { await page.getByRole("tab", { name: part }).click(); await check(page, part); }
});

test("what opens on top passes axe", async ({ page }) => {
  await open(page, student(60, { exams: true }));
  for (const [tab, button] of [["Home", /Add an exam or project/], ["Home", /^Full plan$/], ["Garden", /^Seed book/], ["Garden", /^Nectar shop/], ["Garden", /^Grow something else$/]] as const) {
    await goTo(page, tab);
    await page.getByRole("button", { name: button }).click();
    await check(page, String(button));
    await page.keyboard.press("Escape");
  }
});

test("the end of the trial and the open-source notices pass axe", async ({ page }) => {
  await open(page, student(12));
  await page.evaluate(async () => { const p = "/src/lib/licenceFake.ts"; (await import(p)).fakeLicence("Over, offline"); });
  await page.getByRole("button", { name: "Your free trial is over" }).click();
  await check(page, "the trial is over");
  await page.keyboard.press("Escape");
  await goTo(page, "Settings");
  await page.getByRole("tab", { name: "About" }).click();
  await page.getByRole("button", { name: "I have a key" }).click();
  await check(page, "a key in About");
  await page.getByRole("button", { name: "See who and their licences" }).click();
  await page.getByRole("button", { name: /^svelte 5/ }).click();
  await check(page, "the notices");
});

test("a round and its break pass axe and say what happens", async ({ page }) => {
  await open(page, student(3));
  await startRound(page);
  await expect(said(page)).toHaveText(/^Round started\. 25 min/);
  await check(page, "the round");
  await page.getByRole("button", { name: "Pause" }).click();
  await expect(said(page)).toHaveText("Paused.");
  await page.getByRole("button", { name: "Resume" }).click();
  await expect(said(page)).toHaveText("The clock is running again.");
  await app(page, ({ run }) => { run.toast = { kind: "phone", text: "Phone down?" }; });
  await expect(said(page)).toHaveText("Phone down?");
  await toBreak(page);
  await expect(said(page)).toHaveText(/^Break, 5 min/);
  await check(page, "the break");
  await app(page, ({ run }) => run.devSkipBreak());
  await expect(said(page)).toHaveText(/^Break's over/);
});

test("a round can be ended without holding anything down", async ({ page }) => {
  await open(page, student(3));
  await startRound(page);
  const end = page.locator(".hold");
  await end.dblclick(); // one slip, not two presses
  await expect(end).toHaveAccessibleName(/^Press again to end/);
  await page.waitForTimeout(700);
  expect(await phase(page)).toBe("focus");
  await expect(said(page)).toHaveText("Press again to end the round.");
  await end.focus();
  await page.keyboard.press("Enter");
  await expect.poll(() => phase(page)).not.toBe("focus");
});

test("a screen reader's click ends a round in two as well, and one alone wears off", async ({ page }) => {
  await open(page, student(3));
  await startRound(page);
  const end = page.locator(".hold"), click = () => end.evaluate((e) => (e as HTMLElement).click());
  await click();
  await expect(end).toHaveAccessibleName(/^Press again/);
  await expect(end).toHaveAccessibleName(/^Hold to end/);
  await click();
  await page.waitForTimeout(700);
  expect(await phase(page)).toBe("focus");
  await click();
  await expect.poll(() => phase(page)).not.toBe("focus");
});

test("the charts can be walked with the arrow keys", async ({ page }) => {
  await open(page, student(60));
  await goTo(page, "Stats");
  const today = page.getByRole("button", { name: /, today: / });
  await today.focus();
  await expect(page.locator(".plot .tip")).toContainText("(today)");
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator(".plot .tip")).not.toContainText("(today)");
  await page.getByRole("radio", { name: "Year" }).click();
  const now = page.locator(".year .now");
  expect(await page.locator(".year .d").evaluateAll((all) => all.filter((e) => (e as HTMLElement).tabIndex === 0).map((e) => e.className.includes("now")))).toEqual([true]);
  await now.focus();
  const before = await page.locator(".yr").innerText();
  await page.keyboard.press("ArrowLeft"); // a week back
  await expect.poll(() => page.locator(".yr").innerText()).not.toBe(before);
});

test("Ctrl and + zooms in, scrolls and is remembered", async ({ page }) => {
  await open(page, student(3));
  const start = page.locator(".sb .start"), wide = async () => (await start.boundingBox())!.width, was = await wide();
  for (let i = 0; i < 6; i++) await page.keyboard.press("Control+=");
  await expect.poll(async () => Math.round(((await wide()) / was) * 100)).toBe(200);
  await expect(said(page)).toHaveText("Zoom 200%");
  // everything can still be reached
  await page.getByRole("button", { name: "Settings", exact: true }).focus();
  await expect(page.getByRole("button", { name: "Settings", exact: true })).toBeInViewport();
  await page.reload();
  await page.waitForFunction(() => (window as any).__store?.loaded);
  await expect.poll(async () => Math.round(((await wide()) / was) * 100)).toBe(200);
  await page.keyboard.press("Control+0");
  await expect.poll(async () => Math.round(((await wide()) / was) * 100)).toBe(100);
});

test.describe("in a Windows contrast theme", () => {
  test.use({ contextOptions: { forcedColors: "active" } });
  test("what's picked and what's switched on can still be seen", async ({ page }) => {
    await open(page, student(3));
    await goTo(page, "Settings");
    const bg = (s: string) => page.locator(s).first().evaluate((e) => getComputedStyle(e).backgroundColor);
    expect(await bg('[role="tab"][aria-selected="true"]')).not.toBe(await bg('[role="tab"][aria-selected="false"]'));
    expect(await bg('[role="switch"][aria-checked="true"] > i')).not.toBe(await bg('[role="switch"][aria-checked="false"] > i'));
    const ink = (s: string) => page.locator(s).first().evaluate((e) => getComputedStyle(e).color);
    expect(await ink('[role="switch"][aria-checked="true"] b')).toBe(await ink('[role="switch"][aria-checked="false"] b'));
    expect(await bg('nav [aria-current="page"]')).not.toBe(await bg("nav .tab:not([aria-current])"));
  });
});

test("the bell passes axe", async ({ page }) => {
  await open(page, student(3));
  await startRound(page);
  await app(page, ({ run }) => { run.focusedSecs = run.plannedSecs - 40; });
  await page.getByRole("button", { name: /Keep going/ }).waitFor();
  await check(page, "the last minute");
  await app(page, ({ run }) => { run.focusedSecs = run.plannedSecs; });
  await page.getByRole("button", { name: "Take your break" }).waitFor();
  await check(page, "the bell");
  await page.getByRole("button", { name: "Keep going" }).click();
  await check(page, "still going");
});
