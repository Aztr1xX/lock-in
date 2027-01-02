// The keyboard in everything that opens on top: focus goes in and stays in, Escape closes the top one,
// and closing puts focus back on what opened it. Also the app's own list and date box, and one Tab
// stop with arrow keys for a set of tabs or plants.
import type { Page } from "@playwright/test";
import { app, expect, open, student, test } from "./app";

const goTo = (page: Page, tab: string) => page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: new RegExp(`^${tab}\\b`) }).click();
const inside = (page: Page) => page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'));
const focused = (page: Page) => page.evaluate(() => { const el = document.activeElement as HTMLElement; return el.getAttribute("aria-label") || el.id || el.textContent!.trim(); });
const press = async (page: Page, ...keys: string[]) => { for (const k of keys) await page.keyboard.press(k); };

const POPUPS: [string, string, RegExp, RegExp][] = [
  ["the seed book", "Garden", /^Seed book/, /^Seed book$/],
  ["the Nectar shop", "Garden", /^Nectar shop/, /Nectar shop/],
  ["Grow something else", "Garden", /^Grow something else$/, /^(Grow something else|Pick)/],
  ["Add an exam", "Home", /Add an exam or project/, /^Add an exam, test or project$/],
];
for (const [what, tab, button, name] of POPUPS) {
  test(`${what} holds the keyboard, and gives it back`, async ({ page }) => {
    await open(page, student(42, { exams: true }));
    await goTo(page, tab);
    const opener = page.getByRole("button", { name: button });
    await opener.focus();
    await press(page, "Enter");
    const dialog = page.getByRole("dialog", { name });
    await expect(dialog).toBeVisible();
    expect(await inside(page)).toBe(true);
    // all the way round, forwards and back
    const stops: string[] = [];
    for (let i = 0; i < 16; i++) { await press(page, "Tab"); expect(await inside(page), `Tab ${i + 1}`).toBe(true); stops.push(await focused(page)); }
    expect(new Set(stops).size, "a full round comes back to where it began").toBeLessThan(16);
    for (let i = 0; i < 4; i++) { await press(page, "Shift+Tab"); expect(await inside(page)).toBe(true); }
    await press(page, "Escape");
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
  });
}

test("the plan keeps the tab bar in reach, and Escape closes one thing at a time", async ({ page }) => {
  await open(page, student(42, { exams: true }));
  const full = page.getByRole("button", { name: "Full plan" });
  await full.focus();
  await press(page, "Enter");
  const plan = page.getByRole("dialog", { name: /plan/i });
  await expect(plan).toBeVisible();
  // the tab bar is part of the round trip
  await press(page, "Shift+Tab");
  expect(await page.evaluate(() => !!document.activeElement!.closest("nav"))).toBe(true);
  await press(page, "Tab");
  expect(await inside(page)).toBe(true);
  // a list opens on the plan: the first Escape only closes the list
  const amount = plan.getByRole("combobox", { name: /Amount/ }).first();
  await amount.focus();
  await press(page, "Enter");
  await expect(page.getByRole("listbox")).toBeVisible();
  await press(page, "Escape");
  await expect(page.getByRole("listbox")).toBeHidden();
  await expect(plan).toBeVisible();
  await press(page, "Escape");
  await expect(plan).toBeHidden();
  await expect(full).toBeFocused();
  // and the tabs over it can be clicked
  await full.click();
  await expect(plan).toBeVisible();
  await goTo(page, "Garden");
  await expect(page.getByText("Your garden", { exact: true })).toBeVisible();
  await expect(plan).toBeHidden();
});

test("in the seed book, Escape goes back a page first, to the plant you came from", async ({ page }) => {
  await open(page, student(42));
  await goTo(page, "Garden");
  await page.getByRole("button", { name: /^Seed book/ }).click();
  const daisy = page.getByRole("button", { name: /^Daisy: / });
  await daisy.click();
  await expect(daisy).toBeHidden();
  await press(page, "Escape");
  await expect(daisy).toBeFocused();
  await press(page, "ArrowRight");
  expect(await focused(page)).toMatch(/: /);
  await press(page, "Escape");
  await expect(page.getByRole("dialog", { name: "Seed book" })).toBeHidden();
});

test("an exam can be added without the mouse, with the app's own list and date box", async ({ page }) => {
  await open(page, student(42));
  await page.getByRole("button", { name: /Add an exam or project/ }).focus();
  await press(page, "Enter");
  await page.keyboard.type("Physics test");
  await press(page, "Tab", "Enter");
  const picker = page.getByRole("dialog", { name: "Pick a date" });
  await expect(picker).toBeVisible();
  const first = await focused(page);
  await press(page, "ArrowDown", "ArrowRight");
  expect(await focused(page)).not.toBe(first);
  const day = await focused(page);
  await press(page, "Enter");
  await expect(picker).toBeHidden();
  const date = page.getByRole("button", { name: "Date" });
  await expect(date).toBeFocused();
  await press(page, "Tab");
  await expect(page.getByRole("combobox", { name: "Subject" })).toBeFocused();
  await press(page, "p");
  await expect(page.getByRole("listbox")).toBeVisible();
  await press(page, "Enter");
  await expect(page.getByRole("combobox", { name: "Subject" })).toContainText("Physical Sciences");
  await page.getByRole("button", { name: "Add to my plan" }).focus();
  await press(page, "Enter");
  await expect(page.getByRole("dialog")).toBeHidden();
  const exam = await app(page, ({ store }) => store.data.exams.at(-1));
  expect(exam).toMatchObject({ title: "Physics test", subject: "Physical Sciences" });
  expect(new Date(exam.date).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })).toBe(day.split(",").slice(0, 2).join(","));
});

test("a set of tabs is one Tab stop, and arrows go through it", async ({ page }) => {
  await open(page, student(42));
  await goTo(page, "Settings");
  const tab = (name: string) => page.getByRole("tab", { name });
  await tab("Focus screen").focus();
  // to a page of its own and back: the tabs are drawn again, and focus stays on them
  for (const name of ["Rounds", "Blocking", "Camera"]) { await press(page, "ArrowRight"); await expect(tab(name)).toBeFocused(); await expect(tab(name)).toHaveAttribute("aria-selected", "true"); }
  await press(page, "Home");
  await expect(tab("Focus screen")).toBeFocused();
  await press(page, "Tab");
  expect(await page.evaluate(() => document.activeElement!.getAttribute("role"))).not.toBe("tab");
});

test("the tabs and the sprig under them never cover the page", async ({ page }) => {
  await open(page, student(42));
  for (const [tab, panel] of [["Garden", "aside.side"], ["Gardener", ".panel"], ["Settings", ".frame"]]) {
    await goTo(page, tab);
    const sprig = page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: new RegExp(`^${tab}\\b`) }).locator("svg");
    await expect(sprig).toBeVisible();
    await page.waitForTimeout(400); // the page has slid in
    const tops = await page.locator(panel).evaluateAll((all) => all.map((x) => x.getBoundingClientRect().top).filter((y) => y > 60));
    const box = (await sprig.boundingBox())!;
    expect(box.y + box.height, tab).toBeLessThanOrEqual(Math.min(...tops));
  }
});
