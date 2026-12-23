// Adding an exam, a test or a project, and changing one afterwards: also once it's beaten or over.
import type { Page } from "@playwright/test";
import { app, expect, open, student, test } from "./app";

const DAY = 86_400_000;
/** The day `n` days from now. */
const inDays = (n: number) => { const d = new Date(Date.now() - 4 * 3600e3); d.setHours(12); d.setDate(d.getDate() + n); return d; };
const adder = (page: Page) => page.getByRole("dialog", { name: "Add an exam, test or project" });
async function openAdder(page: Page) { await page.getByRole("button", { name: /Add an exam/ }).click(); await expect(adder(page)).toBeVisible(); }
/** Turns the open date box, from tomorrow's month, to the month of a day. */
async function turnTo(page: Page, n: number) {
  const to = inDays(n), from = inDays(1);
  for (let m = (to.getFullYear() - from.getFullYear()) * 12 + to.getMonth() - from.getMonth(); m > 0; m--) await page.getByRole("button", { name: "Next month" }).last().click();
  return to;
}
async function pickDate(page: Page, n: number, label: "Date" | "Due" = "Date") {
  await adder(page).getByRole("button", { name: label, exact: true }).click();
  const to = await turnTo(page, n);
  await page.getByRole("dialog", { name: "Pick a date" }).getByRole("button", { name: new RegExp(`^${to.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}`) }).click();
}
const exams = (page: Page) => app(page, ({ store }) => store.data.exams as any[]);
/** Exams put straight into the save, `days` from now. */
const put = (page: Page, list: { days: number; title: string; [k: string]: unknown }[]) => page.evaluate((list) => {
  const s = (window as any).__store;
  const id = (e: any) => String(e.title).replace(/\W/g, "");
  s.set({ ...s.data, exams: list.map(({ days, ...e }) => {
    const [y, m, d] = s.game.today.split("-").map(Number), at = new Date(y, m - 1, d + days); // the study day: it can be past midnight
    return { id: id(e), subject: "Maths", kind: "exam", date: at.getTime(), goalMin: 600, created: s.now - 40 * 864e5, ...e };
  }), seen: { ...s.data.seen, ...Object.fromEntries(list.map((e) => [`after:${id(e)}`, 1])) } });
}, list);
const rounds = (page: Page, n: number, subject = "Maths") => page.evaluate(([n, subject]) => { (window as any).__store.devRounds(Array.from({ length: n as number }, () => ({ grade: "good", minutes: 25, subject }))); }, [n, subject] as const);
const storm = (page: Page, name: string) => page.getByRole("dialog", { name });
const fromHome = (page: Page, name: string) => page.getByRole("button", { name: new RegExp(`^${name}.*Open its storm`) }).click();
async function fromShed(page: Page) {
  await page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: /^Stats/ }).click();
  await page.getByRole("button", { name: "Open the shed" }).click();
  await page.getByRole("button", { name: "Open this storm" }).click();
}

test("the kind follows the name until you pick one, and brings its own words", async ({ page }) => {
  await open(page, student(45));
  await openAdder(page);
  const d = adder(page), name = d.getByLabel("Name"), kind = (n: string) => d.getByRole("radio", { name: n, exact: true });
  await expect(kind("Exam")).toBeChecked();
  await expect(d.getByRole("radio", { name: "A quick quiz" })).toBeHidden();
  await name.fill("Maths quiz");
  await expect(kind("Test or quiz")).toBeChecked();
  await expect(d.getByRole("radio", { name: "A quick quiz" })).toBeChecked();
  await expect(d).toContainText("About 45 min");
  await name.fill("The latest thing"); // "latest" isn't a test
  await expect(kind("Exam")).toBeChecked();
  await name.fill("English essay");
  await expect(kind("Essay or project")).toBeChecked();
  await expect(d.getByRole("group", { name: "How big is it?" })).toBeVisible();
  await expect(d.getByRole("button", { name: /List the topics/ })).toBeHidden();
  await pickDate(page, 12, "Due");
  await d.getByRole("button", { name: "Add to my plan" }).click();
  await expect(d).toBeHidden();
  expect((await exams(page))[0]).toMatchObject({ title: "English essay", kind: "project", subject: "English", size: "medium", goalMin: 360 });
  // picked by hand, it stays
  await openAdder(page);
  await d.getByText("Exam", { exact: true }).click();
  await name.fill("Maths quiz");
  await expect(kind("Exam")).toBeChecked();
});

test("a goal that fits is offered, and both choices save what they say", async ({ page }) => {
  await open(page, student(45, { settings: { goalMin: 60 } }));
  await openAdder(page);
  const d = adder(page);
  await d.getByLabel("Name").fill("Maths final");
  await pickDate(page, 7);
  const low = d.getByRole("radio", { name: /^About .*, fits/ }), all = d.getByRole("radio", { name: "About 12 h, the full amount" });
  await expect(low).toBeChecked();
  await expect(d).not.toContainText("Tight");
  await expect(d).toContainText("Fits.");
  await all.check({ force: true });
  await expect(d).toContainText("Tight.");
  await low.check({ force: true });
  await d.getByRole("button", { name: "Save and add another" }).click();
  const [a] = await exams(page);
  expect(a.fullMin).toBe(720);
  expect(a.goalMin).toBeLessThan(720);
  // the other one: the full amount, with nothing to remember
  await d.getByLabel("Name").fill("English final");
  await pickDate(page, 8);
  await all.check({ force: true });
  await d.getByRole("button", { name: "Add to my plan" }).click();
  const b = (await exams(page))[1];
  expect([b.goalMin, b.fullMin]).toEqual([720, undefined]);
  // its storm says what the full amount was
  await fromHome(page, "Maths final");
  await expect(storm(page, "Maths final")).toContainText("The full amount would be 12 h.");
});

test("several in a row, two on the same day", async ({ page }) => {
  await open(page, student(45));
  await openAdder(page);
  const d = adder(page), name = d.getByLabel("Name"), more = d.getByRole("button", { name: "Save and add another" });
  await more.click();
  await expect(d.getByRole("alert")).toHaveText("Give it a name and a date after today.");
  await name.fill("Maths paper 1");
  await pickDate(page, 10);
  await more.click();
  await expect(d.getByRole("status")).toHaveText("Maths paper 1 added.");
  await expect(d.getByRole("alert")).toBeHidden();
  await expect(name).toBeFocused();
  await expect(name).toHaveValue("");
  await expect(d.getByRole("button", { name: "Date", exact: true })).toContainText("Pick a date");
  await name.fill("English paper 1");
  await expect(d.getByRole("combobox", { name: "Subject" })).toContainText("English");
  await pickDate(page, 10);
  await more.click();
  await d.getByRole("button", { name: "Date", exact: true }).click();
  await turnTo(page, 10);
  await expect(page.getByRole("dialog", { name: "Pick a date" }).getByRole("button", { name: /Maths paper 1, English paper 1$/ })).toBeAttached();
  await page.keyboard.press("Escape");
  await d.getByRole("button", { name: "Close" }).click();
  const list = await exams(page);
  expect(list.map((e) => [e.title, e.subject])).toEqual([["Maths paper 1", "Maths"], ["English paper 1", "English"]]);
  expect(list[0].date).toBe(list[1].date);
});

test("a weekly test, and taking the later ones off again", async ({ page }) => {
  await open(page, student(45));
  await openAdder(page);
  const d = adder(page);
  await expect(d.getByLabel("Repeats every week")).toBeHidden();
  await d.getByLabel("Name").fill("Maths quiz");
  await d.getByLabel("Repeats every week").check();
  await pickDate(page, 3);
  await d.getByRole("button", { name: "One week less" }).click();
  const last = inDays(3 + 6 * 7).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  await expect(d).toContainText(`The last one is on ${last}.`);
  await d.getByRole("button", { name: "Add to my plan" }).click();
  let list = await exams(page);
  expect(list).toHaveLength(7);
  expect(new Set(list.map((e) => e.series)).size).toBe(1);
  expect(Math.round((list[6].date - list[0].date) / DAY)).toBe(42);
  await fromHome(page, "Maths quiz");
  const s = storm(page, "Maths quiz");
  await s.getByRole("button", { name: "Delete test" }).click();
  await expect(s.getByRole("button", { name: "Keep it" })).toBeFocused();
  await s.getByRole("button", { name: "Just this one" }).click();
  await expect(s).toBeHidden();
  expect(await exams(page)).toHaveLength(6);
  await fromHome(page, "Maths quiz");
  await s.getByRole("button", { name: "Delete test" }).click();
  await s.getByRole("button", { name: "This and the later ones" }).click();
  expect(await exams(page)).toHaveLength(0);
});

test("a subject that isn't on the list yet, and a full list", async ({ page }) => {
  await open(page, student(45));
  await openAdder(page);
  const d = adder(page);
  const other = async () => { await d.getByRole("combobox", { name: "Subject" }).click(); await page.getByRole("option", { name: "Another subject..." }).click(); };
  await other();
  await expect(d.getByRole("textbox", { name: "Subject" })).toBeFocused();
  await d.getByRole("button", { name: "Back to your subjects" }).click();
  await expect(d.getByRole("combobox", { name: "Subject" })).toBeFocused();
  await other();
  await page.keyboard.type("Latin");
  await d.getByLabel("Name").fill("Latin exam");
  await pickDate(page, 9);
  await d.getByRole("button", { name: "Save and add another" }).click();
  expect((await exams(page))[0].subject).toBe("Latin");
  expect(await app(page, ({ store }) => store.data.settings.subjects.includes("Latin"))).toBe(true);
  await app(page, ({ store }) => store.setSettings({ subjects: Array.from({ length: 40 }, (_, i) => `Subject ${i}`) }));
  await other();
  await page.keyboard.type("Greek");
  await d.getByLabel("Name").fill("Greek exam");
  await pickDate(page, 9);
  await d.getByRole("button", { name: "Add to my plan" }).click();
  await expect(d.getByRole("alert")).toHaveText("Your subject list is full (40). Remove one in Settings first.");
  expect(await exams(page)).toHaveLength(1);
});

test("an exam that's over can be moved, and a beaten one keeps its subject", async ({ page }) => {
  await open(page, student(45));
  await put(page, [{ days: -2, title: "Paper 2" }]);
  await fromShed(page);
  const s = storm(page, "Paper 2");
  await expect(s).toContainText("Exam over");
  await s.getByRole("button", { name: "Date", exact: true }).click();
  await page.getByRole("dialog", { name: "Pick a date" }).getByRole("button", { name: "Next month" }).click();
  await page.keyboard.press("Tab");
  await page.getByRole("dialog", { name: "Pick a date" }).locator('.day[tabindex="0"]').click();
  await expect(s).toContainText("left");
  await expect(s.getByRole("button", { name: "Change goal" })).toBeVisible();
  await page.keyboard.press("Escape");

  await put(page, [{ days: 5, title: "Paper 3", goalMin: 120, fullMin: 360 }]);
  await rounds(page, 6);
  await page.getByRole("button", { name: "Open this storm" }).click();
  const won = storm(page, "Paper 3");
  await expect(won).toContainText("You reached your goal. 4 h more would be the full amount.");
  await expect(won.getByRole("combobox", { name: "Subject" })).toBeHidden();
  await expect(won.getByRole("button", { name: "Date", exact: true })).toBeVisible();
  await won.getByRole("button", { name: "Delete exam" }).click();
  await expect(won).toContainText("Its jar goes too.");
  await won.getByRole("button", { name: "Delete it" }).click();
  expect(await exams(page)).toHaveLength(0);
});

test("readiness, a head start, and a project's own words", async ({ page }) => {
  await open(page, student(45));
  const t = (name: string, conf: number) => ({ name, conf });
  await put(page, [{ days: 30, title: "Finals", topics: [t("Algebra", 3), t("Vectors", 0), t("Graphs", 2), t("Limits", 1)] }]);
  await rounds(page, 4);
  await fromHome(page, "Finals");
  const s = storm(page, "Finals");
  await expect(s).toContainText("1 of 4 topics feels solid");
  await expect(s).toContainText("Shaky or not started: Vectors, Limits");
  await expect(s).toContainText("Head start: 1 h 40 min of the 5 h that can count this early.");
  await page.keyboard.press("Escape");
  for (const [days, words] of [[4, "Work on Maths now"], [0, "Due today"], [-1, "Handed in"]] as const) {
    await put(page, [{ days, title: "Lab report", kind: "project" }]);
    if (days < 0) await fromShed(page); else await fromHome(page, "Lab report");
    const p = storm(page, "Lab report");
    await expect(p).toContainText(words);
    await expect(p).not.toContainText(/exam|revis/i);
    await expect(p.getByRole("button", { name: "Delete project" })).toBeVisible();
    await page.keyboard.press("Escape");
  }
});

test("the goal steps from a 45 minute quiz and back, and stops at what's done", async ({ page }) => {
  await open(page, student(45));
  await put(page, [{ days: 4, title: "Quiz", kind: "test", goalMin: 45 }]);
  await fromHome(page, "Quiz");
  const s = storm(page, "Quiz"), up = s.getByRole("button", { name: "Higher goal" }), down = s.getByRole("button", { name: "Lower goal" });
  const goal = () => app(page, ({ store }) => store.data.exams[0].goalMin);
  await s.getByRole("button", { name: "Change goal" }).click();
  await expect(down).toHaveAttribute("aria-disabled", "true");
  for (const m of [60, 120]) { await up.click(); expect(await goal()).toBe(m); }
  for (const m of [60, 45]) { await down.click(); expect(await goal()).toBe(m); }
  await up.click();
  await page.keyboard.press("Escape");
  await rounds(page, 2);
  await fromHome(page, "Quiz");
  await s.getByRole("button", { name: "Change goal" }).click();
  await expect(down).toHaveAttribute("aria-disabled", "true");
});

test("a jar's label can't be read as a mark", async ({ page }) => {
  await open(page, student(45));
  await put(page, [{ days: -2, title: "Marked", mark: 74 }, { days: -3, title: "Unmarked" }]);
  await page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: /^Stats/ }).click();
  await page.getByRole("button", { name: "Open the shed" }).click();
  await expect(page.getByRole("button", { name: /^Marked/ })).toContainText("Mark 74%");
  await expect(page.getByRole("button", { name: /^Unmarked/ })).toContainText("0% of your goal");
});
