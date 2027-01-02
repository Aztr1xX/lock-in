// The calendar on Home, the exam plan and Stats: several exams on a day, plans that follow every change,
// goals lowered to fit, holidays, and a round put under the right subject afterwards.
import type { Page } from "@playwright/test";
import { app, expect, open, student, test } from "./app";

const DAY = 86_400_000;
/** A moment in the study day `n` days from today (one starts at 4 in the morning). */
const on = (n: number) => new Date(Date.now() - 4 * 3600e3 + n * DAY);
interface Made { id: string; subject: string; title: string; days: number; hours?: number; kind?: string; topics?: { name: string; conf: number }[]; size?: string; fullMin?: number }
/** These exams and nothing else on the calendar, added the way the app adds them. */
async function exams(page: Page, list: Made[]) {
  await page.evaluate((list) => {
    const s = (window as any).__store;
    s.set({ ...s.data, exams: [], seen: { ...s.data.seen, moved: 1 } });
    for (const { days, hours = 10, id: _, ...e } of list) {
      const at = new Date(s.now - 4 * 3600e3 + days * 864e5);
      s.addExam({ kind: "exam", ...e, date: new Date(at.getFullYear(), at.getMonth(), at.getDate()).getTime(), goalMin: hours * 60 });
    }
    // the app asks how a past one went as soon as it can: not in these tests
    s.set({ ...s.data, seen: { ...s.data.seen, ...Object.fromEntries(s.data.exams.map((e: any) => [`after:${e.id}`, 1])) } });
  }, list);
}
const maths: Made = { id: "a", subject: "Maths", title: "Maths paper 1", days: 6 };
const openPlan = async (page: Page) => { await page.getByRole("button", { name: "Full plan" }).click(); return page.getByRole("dialog", { name: "Your exam plan" }); };
const stats = (page: Page) => page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: /^Stats/ }).click();
const today = (page: Page) => app(page, ({ store }) => store.plan.today.map((b: any) => b.subject) as string[]);
const key = (n: number) => { const d = on(n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
// a calendar day by its number of days from today, whichever month that is in
const dayName = (n: number) => on(n).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

test("exams that share a day are all there: calendar, picked day and plan", async ({ page }) => {
  await open(page, student(30));
  await exams(page, [maths, { id: "b", subject: "English", title: "Mock", days: 6 }, { id: "c", subject: "Life Sciences", title: "Lab report", days: 6, hours: 2, kind: "project" }]);
  await page.getByRole("button", { name: "Maths paper 1 and 2 more, in 6 days. Show that day" }).click();
  const month = page.getByRole("region", { name: "Your month" });
  await expect(month.getByRole("button", { name: new RegExp(`^${dayName(6)}.*Maths paper 1, Mock, Lab report due`) })).toHaveAttribute("aria-pressed", "true");
  for (const row of [/^Maths paper 1 Exam day/, /^English: Mock Exam day/, /^Life Sciences: Lab report Due/]) await expect(month.getByRole("button", { name: row })).toBeVisible();
  await month.getByRole("button", { name: /^English: Mock/ }).click();
  await expect(page.getByRole("dialog", { name: "Mock" })).toBeVisible();
  await page.keyboard.press("Escape");

  const plan = await openPlan(page);
  await expect(plan).toContainText("3 coming up");
  await plan.getByRole("button", { name: new RegExp(`^${dayName(6)}: .*Maths paper 1, Mock, Lab report due`) }).click();
  await expect(plan).toContainText("English: Mock is this day. Good luck!");
  await expect(plan).toContainText("Life Sciences: Lab report is due this day.");
  await expect(plan.getByText("+2 more")).toBeVisible();
});

test("today's plan follows a second and a third exam, a day off and the week's hours", async ({ page }) => {
  await open(page, student(30));
  await exams(page, [maths]);
  await expect.poll(() => app(page, ({ store }) => store.plan.fixed)).toBe(true); // fixed as soon as it's shown
  expect(await today(page)).toEqual(["Maths"]);
  const add = (e: Made) => page.evaluate((e) => { const s = (window as any).__store, d = new Date(s.now - 4 * 3600e3 + e.days * 864e5); s.addExam({ subject: e.subject, kind: "exam", title: e.title, date: new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(), goalMin: 600 }); }, e);
  await add({ id: "b", subject: "English", title: "Mock", days: 6 });
  expect((await today(page)).sort()).toEqual(["English", "Maths"]);
  await add({ id: "c", subject: "Physical Sciences", title: "Paper", days: 6 });
  expect(await today(page)).toContain("Physical Sciences");
  await expect(page.getByRole("region", { name: "Your month" }).getByText("Physical Sciences")).toBeVisible();

  const plan = await openPlan(page);
  await plan.getByRole("button", { name: "Take this day off" }).click();
  await expect(plan).toContainText("Day off.");
  expect(await today(page)).toEqual([]);
  await plan.getByRole("button", { name: "Study this day after all" }).click();
  expect((await today(page)).length).toBeGreaterThan(1);
  const rounds = () => app(page, ({ store }) => store.plan.roundsToday as number);
  const before = await rounds(), day = on(0).toLocaleDateString("en-GB", { weekday: "short" });
  for (let i = 0; i < 2; i++) await plan.getByRole("button", { name: `Less on ${day}` }).click();
  expect(await rounds()).toBeLessThan(before);
});

test("the months go back past the first study day and on to the last exam, and Today comes back", async ({ page }) => {
  await open(page, student(430, { settings: { calendar: true } }));
  await exams(page, [{ ...maths, days: 500 }]);
  const month = page.getByRole("region", { name: "Your month" }), title = month.getByRole("heading");
  const now = await title.textContent(), back = month.getByRole("button", { name: "Previous month" }), next = month.getByRole("button", { name: "Next month" });
  await expect(month.getByRole("button", { name: "Today", exact: true })).toHaveCount(0);
  while (await back.isEnabled()) await back.click();
  const first = await app(page, ({ store }) => [...store.game.days.keys()].sort()[0] as string);
  const name = (d: Date) => d.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  await expect(title).toHaveText(name(new Date(`${first}T12:00`)));
  while (await next.isEnabled()) await next.click();
  await expect(title).toHaveText(name(on(500)));
  // the keys stop there too
  await month.locator('.day[tabindex="0"]').focus();
  await page.keyboard.press("PageDown");
  await expect(title).toHaveText(name(on(500)));
  await month.getByRole("button", { name: "Today", exact: true }).click();
  await expect(title).toHaveText(now!);
  await expect(month.locator(".day.today")).toBeFocused();
});

test("goals that don't fit can be lowered in one go, and put back", async ({ page }) => {
  await open(page, student(30));
  await exams(page, [{ ...maths, hours: 20, topics: [{ name: "Algebra", conf: 3 }, { name: "Calculus", conf: 0 }] }, { id: "b", subject: "English", title: "Mock", days: 8, hours: 20 }]);
  const plan = await openPlan(page);
  await expect(plan).toContainText("1 of 2 topics solid");
  await plan.getByRole("button", { name: "Lower my goals to fit" }).click();
  await expect(plan).toContainText("goals are lower now");
  await expect(plan.getByText(/Full amount 20 h/)).toHaveCount(2);
  expect(await app(page, ({ store }) => store.plan.plan.shortMin)).toBe(0);
  await expect(plan.getByRole("button", { name: "Undo" })).toBeFocused();
  await page.keyboard.press("Enter");
  expect(await app(page, ({ store }) => store.data.exams.map((e: any) => [e.goalMin, e.fullMin]))).toEqual([[1200, undefined], [1200, undefined]]);
  await expect(plan.getByRole("button", { name: "Lower my goals to fit" })).toBeFocused();
  // a new amount is a goal of its own
  await plan.getByRole("button", { name: "Lower my goals to fit" }).click();
  await plan.getByRole("combobox", { name: /Amount/ }).first().click();
  await page.getByRole("option", { name: "A topic or two" }).click();
  expect(await app(page, ({ store }) => [store.data.exams[0].goalMin, store.data.exams[0].fullMin])).toEqual([180, undefined]);
});

test("your usual week is offered, and Not now puts it away for four weeks", async ({ page }) => {
  await open(page, student(60));
  await exams(page, [maths]);
  await app(page, ({ store }) => store.setPlanWeek([300, 300, 300, 300, 300, 300, 300]));
  const plan = await openPlan(page), offer = plan.getByText(/You usually study about/);
  await expect(offer).toContainText("This plan asks for 35 h.");
  await plan.getByRole("button", { name: "Not now" }).click();
  await expect(offer).toHaveCount(0);
  // four weeks later it may ask again
  await app(page, ({ store }) => store.set({ ...store.data, seen: Object.fromEntries(Object.entries(store.data.seen).map(([k, at]: any) => [k, k.startsWith("usualweek:") ? at - 29 * 864e5 : at])) }));
  await plan.getByRole("button", { name: "Use my usual week" }).click();
  await expect(offer).toHaveCount(0);
  expect(await app(page, ({ store }) => store.data.settings.planWeek.reduce((a: number, b: number) => a + b, 0))).toBeLessThan(1000);
});

test("a holiday from Stats, without an exam: added, refused, shown and cancelled", async ({ page }) => {
  await open(page, student(40, { settings: { calendar: true } }));
  await app(page, ({ store }) => store.markSeen("moved"));
  await stats(page);
  await page.getByRole("button", { name: "Going away?" }).click();
  const plan = page.getByRole("dialog", { name: "Your exam plan" });
  await expect(plan.getByLabel("First day")).toBeFocused();
  await plan.getByRole("button", { name: "Add holiday" }).click();
  await expect(plan.getByRole("alert")).toHaveText("Pick the first and the last day.");
  const add = async () => {
    await plan.getByLabel("First day").click();
    await page.keyboard.press("Enter"); // tomorrow, the first day there is
    await plan.getByLabel("Last day").click();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await plan.getByRole("button", { name: "Add holiday" }).click();
  };
  await add();
  await expect(plan.getByText("8 days")).toBeVisible();
  expect(await app(page, ({ store }) => store.game.away)).toEqual([{ from: key(1), to: key(8) }]);
  await expect(plan.getByRole("status").filter({ hasText: /^Holiday added\.$/ })).toBeVisible(); // a week, so the streak sleeps
  await add();
  await expect(plan.getByRole("alert")).toHaveText("You already have a holiday then.");
  await plan.getByRole("button", { name: "Back to Stats" }).click();
  await expect(page.getByRole("button", { name: "Going away?" })).toBeFocused();

  // away: the calendar says so, and you can come back early
  await app(page, ({ store }) => store.devClock(3 * 864e5));
  await page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: "Home" }).click();
  await expect(page.getByRole("button", { name: new RegExp(`^${dayName(3)}.*holiday`) })).toBeVisible();
  await stats(page);
  await page.getByRole("button", { name: "Going away?" }).click();
  await plan.getByRole("button", { name: "I'm back" }).click();
  await expect(plan.getByRole("status").filter({ hasText: "Welcome back." })).toBeVisible();
  expect(await app(page, ({ store }) => store.game.away)).toEqual([{ from: key(1), to: key(2) }]);
});

test("a round under the wrong subject is put right from its day", async ({ page }) => {
  await open(page, student(3, { settings: { calendar: true } }));
  await app(page, ({ store }) => { store.markSeen("moved"); store.devRounds([{ grade: "clean", minutes: 30, subject: "Maths" }]); });
  const before = await app(page, ({ store }) => ({ nectar: store.game.nectar, maths: store.game.subjects.Maths, english: store.game.subjects.English ?? 0 }));
  await expect(page.getByRole("button", { name: "Fix a subject" })).toHaveCount(0); // not until you pick the day
  await page.locator(".day.today").click();
  await page.getByRole("button", { name: "Fix a subject" }).click();
  const box = page.getByRole("dialog", { name: "Fix a subject" });
  await expect(box).toContainText("What a round earned stays the same.");
  await box.getByRole("combobox").click();
  await page.getByRole("option", { name: "English" }).click();
  await expect(box.getByRole("status")).toContainText("round is English now.");
  expect(await app(page, ({ store }) => ({ nectar: store.game.nectar, maths: store.game.subjects.Maths ?? 0, english: store.game.subjects.English }))).toEqual({ nectar: before.nectar, maths: before.maths - 30, english: before.english + 30 });
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Fix a subject" })).toBeFocused();
});

test("Home says when the goal is met but the plan isn't done", async ({ page }) => {
  await open(page, student(1));
  await exams(page, [maths]);
  await app(page, ({ store }) => { store.setPlanWeek([100, 100, 100, 100, 100, 100, 100]); store.setSettings({ goalMin: 25 }); });
  await expect.poll(() => app(page, ({ store }) => store.plan.fixed)).toBe(true);
  const left = await app(page, ({ store }) => { store.devRounds([{ grade: "clean", minutes: 25, subject: "Maths" }]); return store.plan.roundsToday - store.plan.doneToday; });
  expect(left).toBeGreaterThan(1);
  await expect(page.getByText(`Goal met. ${left} rounds left in today's plan.`)).toBeVisible();
});

test("Stats goes back through the years, and shows every subject", async ({ page }) => {
  const s = student(500), names = ["Art", "Drama", "French", "History", "Latin", "Law", "Music", "Spanish"];
  s.rounds.forEach((r, i) => ((r as { subject: string }).subject = names[i % names.length]));
  await open(page, s);
  await exams(page, [{ ...maths, days: -3 }, { id: "b", subject: "Art", title: "Portfolio", days: -4, kind: "project" }]);
  await stats(page);
  await page.getByRole("radio", { name: "Year" }).click();
  await expect(page.getByRole("button", { name: "A year later" })).toBeDisabled();
  await page.getByRole("button", { name: "A year earlier" }).click();
  await expect(page.getByRole("button", { name: "A year earlier" })).toBeDisabled();
  await expect(page.getByRole("heading", { name: /^\w+ \d{4} to \w+ \d{4}$/ })).toBeVisible();
  await page.getByRole("button", { name: "A year later" }).click();
  await expect(page.getByRole("heading", { name: "The last year" })).toBeVisible();

  const card = page.getByRole("region", { name: "Time by subject" });
  await card.getByRole("radio", { name: "All time" }).click();
  await expect(card.getByRole("listitem")).toHaveCount(6);
  const tall = (await card.boundingBox())!.height;
  await card.getByRole("button", { name: "Show all 8" }).click();
  await expect(card.getByRole("listitem")).toHaveCount(8);
  expect(Math.abs((await card.boundingBox())!.height - tall)).toBeLessThan(2); // it scrolls inside its card
  await card.getByRole("button", { name: "Show fewer" }).click();
  await expect(card.getByRole("listitem")).toHaveCount(6);

  await page.getByRole("button", { name: "Open the shed" }).click();
  const jar = page.getByRole("region", { name: "The jar you picked" });
  await expect(jar).toContainText("Exam over, 0 min of 10 h");
  await page.getByRole("button", { name: /^Portfolio/ }).click();
  await expect(jar).toContainText("Handed in, 0 min of 10 h");
});
