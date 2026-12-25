// Your subjects: the list on Home and on a break, the most a list holds, the first run, and the two
// settings for how the whole app looks.
import type { Page } from "@playwright/test";
import { app, expect, open, phase, startRound, student, test, toBreak } from "./app";

const MANY = ["General", "Maths", "English", "Physical Sciences", "Life Sciences", "History", "Physics", "Philosophy", "Geography", "Art", "Music", "Drama", "Law", "Latin", "French"];
const FULL = [...MANY, ...Array.from({ length: 40 - MANY.length }, (_, i) => `Module ${i + 1}`)];
const opener = (page: Page) => page.getByRole("group", { name: "This round" }).getByRole("button").first();
const list = (page: Page, name = "Subject") => page.getByRole("listbox", { name });
const subject = (page: Page) => app(page, ({ store }) => store.data.settings.subject);
const tab = (page: Page, n: string) => page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: new RegExp(`^${n}\\b`) }).click();

for (const [width, height] of [[1280, 800], [1040, 640]]) {
  test(`40 subjects fit the window at ${width} x ${height}, on the one you have`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page, student(20, { settings: { subjects: FULL, subject: "Module 20" } }));
    await opener(page).click();
    const box = (await page.getByRole("dialog", { name: "Subject" }).boundingBox())!;
    expect(box.y + box.height).toBeLessThan(height);
    expect(box.x + box.width).toBeLessThan(width);
    const picked = list(page).getByRole("option", { selected: true });
    await expect(picked).toContainText("Module 20");
    await expect(picked).toBeInViewport({ ratio: 0.99 });
    await expect(page.getByText("Your subject list is full (40).")).toBeVisible();
    await expect(page.getByRole("button", { name: "+ Add a subject" })).toHaveCount(0);
    // what was studied last is at the top
    await expect(list(page).getByRole("option").first()).toHaveText(/^(Maths|English|Physical Sciences|Life Sciences)/);
  });
}

test("the subject list works from the keyboard, and gives focus back", async ({ page }) => {
  await open(page, student(20, { settings: { subjects: MANY } }));
  await opener(page).focus();
  await page.keyboard.press("Enter");
  await expect(list(page)).toBeFocused();
  await page.keyboard.type("phi");
  await page.keyboard.press("Enter");
  expect(await subject(page)).toBe("Philosophy");
  await expect(list(page)).toHaveCount(0);
  await expect(opener(page)).toBeFocused();
  expect(await phase(page)).toBe("idle");
  // Escape changes nothing
  await page.keyboard.press("Enter");
  await page.keyboard.press("End");
  await page.keyboard.press("Escape");
  await expect(opener(page)).toBeFocused();
  expect(await subject(page)).toBe("Philosophy");
  // a new one: Escape first leaves the box, then the list
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("New subject")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(list(page)).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await page.keyboard.type("astronomy");
  await page.keyboard.press("Enter");
  expect(await subject(page)).toBe("astronomy");
  // one that's there already is picked, not added twice
  await opener(page).click();
  await page.getByRole("button", { name: "+ Add a subject" }).click();
  await page.getByLabel("New subject").fill("MATHS");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  expect(await subject(page)).toBe("Maths");
  expect(await app(page, ({ store }) => store.data.settings.subjects.length)).toBe(16);
  // a click elsewhere closes it
  await opener(page).click();
  await page.mouse.click(900, 250);
  await expect(list(page)).toHaveCount(0);
});

test("on a break, the next subject comes from the same list", async ({ page }) => {
  await open(page, student(20, { settings: { subjects: MANY, subject: "Maths" } }));
  await startRound(page);
  await toBreak(page);
  const next = page.getByRole("button", { name: /^Next: / });
  await next.focus();
  await page.keyboard.press("Enter");
  await expect(list(page, "Next subject")).toBeFocused();
  const timer = (await page.getByRole("timer").boundingBox())!, box = (await page.getByRole("dialog", { name: "Next subject" }).boundingBox())!;
  expect(box.y).toBeGreaterThan(timer.y + timer.height);
  expect(box.y + box.height).toBeLessThan(800);
  await page.keyboard.type("hist");
  await page.keyboard.press("Enter");
  await expect(next).toBeFocused();
  await expect(next).toContainText("Next: History");
  // Escape closes the list before the details beside it
  await page.getByRole("button", { name: /^Details/ }).click();
  await next.click();
  await page.keyboard.press("Escape");
  await expect(list(page, "Next subject")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Details/ })).toHaveAttribute("aria-expanded", "true");
  await page.getByRole("button", { name: "Start round 2" }).click();
  await expect.poll(() => phase(page)).toBe("focus");
  expect(await app(page, ({ run }) => run.subject)).toBe("History");
});

test("Settings holds 40 subjects and says when that's it", async ({ page }) => {
  await open(page, student(20, { settings: { subjects: FULL.slice(0, 39), subject: "Maths" } }));
  await tab(page, "Settings");
  await page.getByRole("tab", { name: "Rounds" }).click();
  await page.getByLabel("New subject").fill("Welding");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "full (40)" })).toBeVisible();
  await page.getByLabel("New subject").fill("One more");
  await page.keyboard.press("Enter");
  expect(await app(page, ({ store }) => store.data.settings.subjects.length)).toBe(40);
  // taking them away with the keyboard goes on to the next
  await page.getByRole("button", { name: "Remove Maths" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Remove English" })).toBeFocused();
  await expect(page.getByText("full (40)")).toHaveCount(0);
  expect(await subject(page)).toBe("General");
});

test("the first run takes your own subjects, and an essay is a project", async ({ page }) => {
  await open(page);
  expect(await app(page, ({ store }) => store.data.settings.subjects)).toEqual(["General"]);
  await page.getByRole("button", { name: "Hi, Shrubert" }).click();
  await page.getByRole("button", { name: "That's me" }).click();
  await page.getByRole("button", { name: "No camera" }).click();
  await page.getByRole("button", { name: "No, keep it closed" }).click();
  for (const s of ["Physics", "Maths", "Maths", "English"]) await page.getByRole("button", { name: s, exact: true }).click(); // Maths on and off again
  await page.getByLabel("Another subject").fill("Welding");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Welding" })).toHaveAttribute("aria-pressed", "true");
  await page.getByLabel("Another subject").fill("maths"); // typed but never added: it still counts
  await page.getByRole("button", { name: /Add an exam/ }).click();
  await page.getByRole("textbox", { name: /^Next exam/ }).fill("History essay");
  await expect(page.getByRole("combobox", { name: "Subject", exact: true })).toContainText("History");
  await page.getByLabel("Due").click();
  await page.keyboard.press("Enter");
  await page.getByRole("combobox", { name: "Start with" }).click();
  await page.getByRole("option", { name: "Welding" }).click();
  await page.getByRole("button", { name: "Try a 10 minute round" }).click();
  await expect.poll(() => phase(page)).toBe("focus");
  expect(await app(page, ({ run, store }) => [run.subject, store.data.settings.subjects, store.data.exams.map((e: any) => [e.title, e.subject, e.kind, e.size])]))
    .toEqual(["Welding", ["General", "Physics", "English", "Welding", "Maths", "History"], [["History essay", "History", "project", "medium"]]]);
});

test("bigger text and tab names stay on after a restart", async ({ page }) => {
  await open(page, student(20));
  await tab(page, "Settings");
  await expect(page.locator(".picks h1")).toBeVisible();
  const size = () => page.evaluate(() => getComputedStyle(document.querySelector(".picks h1")!).fontSize);
  expect(await size()).toBe("34px");
  await page.getByRole("switch", { name: /^Bigger text/ }).click();
  await page.getByRole("switch", { name: /^Names under the tabs/ }).click();
  expect(await size()).toBe("39px");
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav.getByText("Garden", { exact: true })).toBeVisible();
  await page.waitForTimeout(500); // the save is written a moment later
  await page.reload();
  await expect(nav.getByText("Garden", { exact: true })).toBeVisible();
  await expect(page.locator("html[data-big-text]")).toHaveCount(1);
  await tab(page, "Settings");
  await page.getByRole("switch", { name: /^Bigger text/ }).click();
  expect(await size()).toBe("34px");
});

test("unspent Nectar gets one tip in the Garden, for someone who has never bought anything", async ({ page }) => {
  await open(page, student(42));
  const tip = page.getByRole("region", { name: "A tip from Shrubert" });
  await expect(tip).toHaveCount(0); // not on Home
  await tab(page, "Garden");
  await expect(tip).toContainText("You have Nectar to spend");
  await page.getByRole("button", { name: /^Nectar shop/ }).click();
  await expect(tip).toHaveCount(0); // it doesn't lie over the shop
  await page.keyboard.press("Escape");
  await tab(page, "Home");
  await tab(page, "Garden");
  await page.waitForTimeout(600);
  await expect(tip).toHaveCount(0);
});
