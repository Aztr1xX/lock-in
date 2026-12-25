import type { Page } from "@playwright/test";
import { app, expect, open, phase, startRound, student, test } from "./app";

test("from first open to a running round takes five clicks", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Hi, Shrubert" }).click();
  await page.getByRole("button", { name: "That's me" }).click();
  await page.getByRole("button", { name: "No camera" }).click();
  await page.getByRole("button", { name: "No, keep it closed" }).click();
  await page.getByRole("button", { name: "Try a 10 minute round" }).click();
  expect(await phase(page)).toBe("focus");
  expect(await app(page, ({ run, store }) => [run.planned, store.game.growing?.species, store.data.settings.roundMin])).toEqual([10, "daisy", 25]);
});

test("the first run keeps your look, your subject and your exam", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Hi, Shrubert" }).click();
  await page.getByLabel("What should Shrubert call you?").fill("Sam");
  await page.getByRole("button", { name: "Curls", exact: true }).click();
  await page.getByRole("button", { name: "That's me" }).click();
  await page.getByRole("button", { name: "No camera" }).click();
  await page.getByRole("button", { name: "No, keep it closed" }).click();
  await page.getByRole("button", { name: /Add an exam/ }).click();
  await page.getByRole("textbox", { name: "Next exam, test or project" }).fill("History test");
  await page.getByRole("button", { name: "Look around first" }).click();
  await expect(page.getByRole("alert")).toContainText("a name and a date"); // half an exam isn't thrown away
  await page.getByLabel("Date", { exact: true }).click(); // opens on tomorrow
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "History", exact: true }).click();
  await page.getByRole("button", { name: "Look around first" }).click();
  await expect(page.getByRole("button", { name: /^Start focusing/ })).toBeVisible();
  expect(await app(page, ({ store }) => { const d = store.data; return [d.profile.name, d.profile.look.hair, d.settings.subject, d.settings.subjects.includes("History"), d.exams.map((e: any) => [e.title, e.subject, e.kind, Math.round((e.date - new Date(store.now).setHours(0, 0, 0, 0)) / 86_400_000)])]; }))
    .toEqual(["Sam", "curls", "History", true, [["History test", "History", "test", 8]]]);
});

test("the camera stays off unless you say yes, and people who had it on keep it", async ({ page, browser, baseURL }) => {
  await open(page);
  const camera = (p: Page) => app(p, ({ store }) => store.data.settings.camera);
  expect(await camera(page)).toBe(false);
  await page.getByRole("button", { name: "Hi, Shrubert" }).click();
  await page.getByRole("button", { name: "That's me" }).click();
  await page.keyboard.press("Enter"); // a second Enter by accident answers nothing
  await expect(page.getByRole("heading", { name: "Use your camera in rounds?" })).toBeVisible();
  await page.getByRole("button", { name: "Use my camera" }).click();
  await page.getByRole("button", { name: "No, keep it closed" }).click();
  await expect(page.getByRole("heading", { name: "Your first round" })).toBeVisible();
  expect(await camera(page)).toBe(true);
  for (const [settings, on] of [[{ camera: true }, true], [{ camera: false }, false], [{}, true]] as const) {
    const old = await (await browser.newContext({ baseURL })).newPage();
    await open(old, student(3, { settings }));
    expect(await camera(old)).toBe(on);
    await old.context().close();
  }
});

test("each tab gives a new gardener one tip, once", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Hi, Shrubert" }).click();
  await page.getByRole("button", { name: "That's me" }).click();
  await page.getByRole("button", { name: "No camera" }).click();
  await page.getByRole("button", { name: "No, keep it closed" }).click();
  await page.getByRole("button", { name: "Look around first" }).click();
  const tip = page.getByRole("region", { name: "A tip from Shrubert" }), tab = (n: string) => page.getByRole("navigation").getByRole("button", { name: new RegExp(`^${n}\\b`) }).click();
  await expect(tip).toContainText("This starts a round");
  await tab("Garden");
  await expect(tip).toContainText("Your garden");
  await tip.getByRole("button", { name: "Got it" }).click();
  await expect(tip).toHaveCount(0);
  await tab("Home");
  await page.waitForTimeout(500);
  await expect(tip).toHaveCount(0);
  await tab("Settings");
  await page.getByRole("tab", { name: "Rounds" }).click();
  await page.getByRole("button", { name: "Show them again" }).click();
  await expect(tip).toContainText("This starts a round");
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

// The app's look: its own two fonts and five text sizes on every tab. Pictures (svg), the round's
// timer and the Dev panel have their own.
const FONTS = ["Figtree", "Fraunces"], SIZES = ["13px", "15px", "18px", "22px", "34px"];
const oddText = (page: Page) => page.evaluate(([fonts, sizes]) => {
  const odd = new Set<string>();
  for (const el of document.querySelectorAll<HTMLElement>("#app *")) {
    const words = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()), control = el.matches("button, input, select, textarea");
    if ((!words && !control) || el.closest(".dev, .dev-btn, svg, [role=timer], .show .stage")) continue;
    const c = getComputedStyle(el), font = c.fontFamily.split(",")[0].replace(/"/g, "");
    if (!fonts.includes(font) || !sizes.includes(c.fontSize)) odd.add(`${font} ${c.fontSize}: ${(el.textContent || el.className).trim().slice(0, 30)}`);
  }
  return [...odd];
}, [FONTS, SIZES]);

test("every tab opens, in the app's own fonts and five text sizes", async ({ page }) => {
  // the shop is no news to this one, so there's no tip about it
  await open(page, student(42, { exams: true, seen: { "tip:nectar": 1 } }));
  for (const [tab, text] of [["Garden", "Your garden"], ["Gardener", "Tools"], ["Map", "Your map"], ["Stats", "Your stats"], ["Settings", "Settings"], ["Home", "+ Add an exam or project"]]) {
    await page.getByRole("navigation").getByRole("button", { name: new RegExp(`^${tab}\\b`) }).click();
    await expect(page.getByText(text, { exact: true }).first()).toBeVisible();
    await page.waitForTimeout(350); // the old tab has slid out
    expect(await oddText(page), tab).toEqual([]);
    await expect(page.getByRole("region", { name: "A tip from Shrubert" }), "nobody is told what they know").toHaveCount(0);
    if (tab === "Gardener") {
      await page.getByRole("button", { name: "Change looks" }).click();
      expect(await oddText(page), "looks").toEqual([]);
      await page.getByRole("tab", { name: /^Abilities/ }).click();
      expect(await oddText(page), "abilities").toEqual([]);
    }
    if (tab === "Settings") for (const part of ["Rounds", "Blocking", "Camera", "Backup", "Updates", "About"]) {
      await page.getByRole("tab", { name: part }).click();
      expect(await oddText(page), part).toEqual([]);
    }
  }
});

test("looks can be changed in Gardener, and Stats says the week and shows a year", async ({ page }) => {
  await open(page, student(42));
  const tab = (n: string) => page.getByRole("navigation").getByRole("button", { name: new RegExp(`^${n}\\b`) }).click();
  await tab("Gardener");
  await page.getByRole("button", { name: "Change looks" }).click();
  await page.getByRole("button", { name: "Bob", exact: true }).click();
  await page.getByLabel("Name").fill("Alex");
  await page.getByLabel("Name").blur();
  expect(await app(page, ({ store }) => [store.data.profile.look.hair, store.data.profile.name])).toEqual(["bob", "Alex"]);
  await tab("Stats");
  await expect(page.getByRole("radio", { name: "2 weeks" })).toBeChecked();
  await expect(page.getByText(/^(You studied .* this week|A new week\.)/)).toBeVisible();
  await page.getByRole("radio", { name: "Year" }).click();
  await expect(page.getByRole("group", { name: /Best month/ })).toBeVisible();
});

test("Stats opens on the year for someone back after a break", async ({ page }) => {
  const save = student(60), cut = Date.now() - 20 * 86_400_000;
  await open(page, { ...save, rounds: save.rounds.filter((r: any) => r.end < cut) });
  await page.getByRole("navigation").getByRole("button", { name: /^Stats/ }).click();
  await expect(page.getByRole("radio", { name: "Year" })).toBeChecked();
  await page.getByRole("radio", { name: "2 weeks" }).click();
  await expect(page.getByRole("group", { name: /The last two weeks, day by day/ })).toBeVisible();
});
