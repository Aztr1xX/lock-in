// The free trial and the licence, with a stand-in for the app's core (which has its own tests in Rust).
import type { Page } from "@playwright/test";
import { app, expect, open, phase, startRound, student, test } from "./app";

const DAY = 86_400;
type S = { state: string; left?: number; began?: number | null; key?: string | null; stopped?: boolean; checked?: boolean };
const full = (s: S) => ({ left: 0, began: null, key: null, given: false, stopped: false, checked: true, ...s });

/** Opens the installed app with the core answering `s`. */
async function installed(page: Page, s: S, save: object = student(12)) {
  await page.addInitScript((s) => {
    const w = window as any, cbs = new Map<number, unknown>();
    let n = 0;
    w.__core = { s, asked: [] as unknown[], opened: [] as string[] };
    const commands: Record<string, (a: any) => unknown> = {
      save_read: () => { const data = localStorage.getItem("lockin.save.v1"); return { state: data ? "ok" : "none", data }; },
      save_write: () => null, save_copies: () => [], about: () => ({}), camera_list: () => [],
      licence_status: (a) => { w.__core.asked.push(a); return w.__core.s; },
      licence_use: ({ text }) => { if (!text.includes("SHRUB")) throw "notakey"; if (text.length < 40) throw "cut"; return (w.__core.s = { ...s, state: "licensed", key: "04HMASW9NF6YY", stopped: false }); },
      open_page: ({ which }) => { w.__core.opened.push(which); },
      "plugin:event|listen": () => ++n, "plugin:window|is_focused": () => true, "plugin:window|is_visible": () => true, "plugin:window|is_minimized": () => false, "plugin:window|is_maximized": () => false,
      guard: () => { throw "not running"; },
    };
    w.__TAURI_INTERNALS__ = {
      metadata: { currentWindow: { label: "main" }, currentWebview: { label: "main", windowLabel: "main" } },
      transformCallback: (f: unknown) => { cbs.set(++n, f); return n; }, unregisterCallback: () => {}, convertFileSrc: (x: string) => x,
      invoke: async (cmd: string, args: any) => (await commands[cmd]?.(args)) ?? null,
    };
    w.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener: () => {} };
  }, full(s));
  await open(page, save);
}
const card = (page: Page) => page.getByRole("dialog", { name: /trial is over|licence has ended|Thank you/ });
const start = (page: Page) => page.locator(".home").getByRole("button", { name: /^Start (focusing|round)/ });
const settings = async (page: Page, tab: string) => { await page.getByRole("button", { name: "Settings", exact: true }).click(); await page.getByRole("tab", { name: tab }).click(); };

test("a test build never mentions a trial", async ({ page }) => {
  await installed(page, { state: "own" });
  await expect(start(page)).toBeVisible();
  await expect(page.getByText(/trial/i)).toHaveCount(0);
  await settings(page, "About");
  await expect(page.getByText("Your own copy")).toBeVisible();
});

test("the trial says how long is left, and rounds work as ever", async ({ page }) => {
  const began = Date.now() - 2 * DAY * 1000;
  await installed(page, { state: "trial", left: 4.5 * DAY, began });
  const line = page.getByRole("button", { name: "Free trial: 5 days left" });
  await expect(line).toBeVisible();
  // the garden remembers when it began, and says so the next time
  await expect.poll(() => app(page, ({ store }) => store.data.seen.trial)).toBe(began);
  await line.click();
  await expect(page.getByRole("tab", { name: "About" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tabpanel").getByText("Free trial: 5 days left")).toBeVisible();
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await startRound(page);
});

test("after the trial, everything opens but a new round, until a key goes in", async ({ page }) => {
  await installed(page, { state: "ended" });
  await start(page).click();
  await expect(card(page)).toBeVisible({ timeout: 1500 }); // at once, not after 3, 2, 1
  expect(await phase(page)).toBe("idle");
  // it can be closed, and the garden and history are still there
  await page.keyboard.press("Escape");
  await expect(card(page)).toHaveCount(0);
  for (const tab of ["Garden", "Stats", "Home"]) await page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: tab, exact: true }).click();
  await page.getByRole("button", { name: "Your free trial is over" }).click();
  const key = page.getByLabel("Licence key"), use = page.getByRole("button", { name: "Use this key" });
  await use.click();
  await expect(card(page).getByRole("alert")).toHaveText("Paste your key first.");
  await key.fill("hello");
  await use.click();
  await expect(card(page).getByRole("alert")).toContainText("starts with SHRUB");
  await key.fill("SHRUB0400KX");
  await use.click();
  await expect(card(page).getByRole("alert")).toContainText("missing");
  await key.fill(`Thanks for buying Study Shrub! Your key: SHRUB${"0400KXG14D".repeat(12)}`);
  await use.click();
  await expect(card(page)).toContainText("Study Shrub is yours");
  await page.getByRole("button", { name: "Back to studying" }).click();
  await expect(page.getByText(/trial/i)).toHaveCount(0);
  await startRound(page);
});

test("after the trial, Home doesn't talk about a next round", async ({ page }) => {
  await installed(page, { state: "ended" }, { ...student(0), rounds: [], choices: [], seen: { tips: 1 } });
  // 2 hours last week, so the first pest is due, and Shrubert's tips are still to come
  await app(page, ({ store }) => {
    for (let i = 0; i < 5; i++) {
      const start = Date.now() - (8 - Math.floor(i / 3)) * 86_400_000 + (i % 3) * 40 * 60_000;
      store.addRound({ start, end: start + 25 * 60_000, planned: 25, focused: 25, subject: "Maths", camera: false, ended: "done", deductions: [] }, 0);
    }
  });
  expect(await app(page, ({ store }) => store.game.pestDue)).toBe(true);
  await expect(page.getByText("Your garden is still here.")).toBeVisible();
  await expect(page.getByText("studied in all")).toBeVisible();
  await expect(page.getByText(/next round|Ready when you are|to keep it|starts a streak/)).toHaveCount(0);
});

test("the card says what the week came to, before what it takes to go on", async ({ page }) => {
  await installed(page, { state: "ended" });
  await start(page).click();
  const [min, plants] = await app(page, ({ store }) => [Math.round(store.game.totalMin), store.game.garden.length]);
  await expect(card(page)).toContainText(`You've studied ${Math.floor(min / 60)} h`);
  await expect(card(page)).toContainText(`and grown ${plants} plant`);
});

test("a trial that never saw a round doesn't count up nothing", async ({ page }) => {
  await installed(page, { state: "ended" }, { ...student(0), rounds: [], choices: [] });
  await start(page).click();
  await expect(card(page)).toBeVisible();
  await expect(card(page).getByText("You've studied")).toHaveCount(0);
});

test("the trial's last day is said on one break, and not again", async ({ page }) => {
  await installed(page, { state: "trial", left: 3600 });
  const line = page.getByText(/^Your free trial ends (today|tomorrow)/);
  for (const times of [1, 0]) {
    await startRound(page);
    await expect(line).toHaveCount(0);
    await app(page, ({ run }) => { run.devFinish(); });
    await expect.poll(() => phase(page), { timeout: 15_000 }).toMatch(/after|break/);
    await app(page, ({ run }) => { if (run.phase === "after") run.startBreak(); });
    await expect(page.getByRole("button", { name: /^Start round/ })).toBeVisible();
    await expect(line).toHaveCount(times);
    await app(page, ({ run }) => { run.leave(); });
  }
});

test("a trial that ends during a break lets the round before it finish and stops the next", async ({ page }) => {
  await installed(page, { state: "trial", left: 60 });
  await startRound(page);
  await page.evaluate((s) => { (window as any).__core.s = s; }, full({ state: "ended" }));
  await page.evaluate(async () => { const p = "/src/lib/licence.svelte.ts"; await (await import(p)).refresh(); });
  expect(await phase(page)).toBe("focus");
  await app(page, ({ run }) => { run.finish("early"); });
  await expect.poll(() => phase(page)).toBe("ended");
  await app(page, ({ run }) => run.startBreak());
  await app(page, ({ run }) => void run.start());
  await expect(card(page)).toBeVisible();
  expect(await phase(page)).toBe("break");
});

test("a refunded licence says so, and an unchecked clock can be checked again", async ({ page }) => {
  await installed(page, { state: "ended", stopped: true, key: "04HMASW9NF6YY", checked: false });
  await page.getByRole("button", { name: "Your licence has ended" }).click();
  await expect(card(page)).toContainText("refunded or cancelled");
  await expect(card(page).getByText("You've studied")).toHaveCount(0);
  await page.evaluate((s) => { (window as any).__core.s = s; }, full({ state: "trial", left: 3 * DAY }));
  await page.getByRole("button", { name: "check again" }).click();
  await expect(card(page)).toHaveCount(0);
  await expect(page.getByText("Free trial: 3 days left")).toBeVisible();
});

test("the open-source notices open, and the keyboard gets in and out", async ({ page }) => {
  await open(page, student(12));
  await settings(page, "About");
  await page.getByRole("button", { name: "See who and their licences" }).click();
  const box = page.getByRole("dialog", { name: "Open-source software" });
  await box.getByRole("button", { name: /^svelte 5/ }).click();
  await expect(box.locator("pre")).toContainText("Permission is hereby granted");
  await page.keyboard.press("Escape");
  await expect(box).toHaveCount(0);
  await expect(page.getByRole("button", { name: "See who and their licences" })).toBeFocused();
});
