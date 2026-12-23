// The full screen exam storm: everything on it can be reached without scrolling, and it says what you did.
import type { Page } from "@playwright/test";
import { app, expect, open, student, test } from "./app";

/** One Maths exam, `days` from now, with this many 25 minute rounds already on it. */
async function exam(page: Page, days: number, rounds: number, goalMin = 600) {
  await page.evaluate(([days, rounds, goalMin]) => {
    const s = (window as any).__store, at = new Date(s.now);
    at.setHours(0, 0, 0, 0); // as the app saves a day
    at.setDate(at.getDate() + days);
    s.set({ ...s.data, exams: [{ id: "x1", subject: "Maths", kind: "exam", title: "Paper 2", date: at.getTime(), goalMin, created: s.now - 20 * 864e5 }], seen: { ...s.data.seen, "after:x1": 1 } });
    if (rounds) s.devRounds(Array.from({ length: rounds }, () => ({ grade: "good", minutes: 25, subject: "Maths" })));
  }, [days, rounds, goalMin]);
}
const fromHome = (page: Page) => page.getByRole("button", { name: /^Paper 2.*Open its storm/ }).click();
async function fromShed(page: Page) {
  await page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: /^Stats/ }).click();
  await page.getByRole("button", { name: "Open the shed" }).click();
  await page.getByRole("button", { name: "Open this storm" }).click();
}

test("a coming storm: change its goal, subject and date from one screen", async ({ page }) => {
  await open(page, student(45));
  await exam(page, 9, 2);
  await fromHome(page);
  const storm = page.getByRole("dialog", { name: "Paper 2" });
  await expect(storm).toContainText("9 h 10 min left");
  await expect(storm.getByRole("button", { name: "Delete exam" })).toBeInViewport({ ratio: 1 });
  await storm.getByRole("button", { name: "Change goal" }).click();
  await storm.getByRole("button", { name: "Lower goal" }).click();
  await expect(storm).toContainText("8 h 10 min left");
  await storm.getByRole("button", { name: "Revise Maths now" }).click();
  await expect(storm.getByRole("status")).toHaveText("Maths is picked for your next round.");
  expect(await app(page, ({ store }) => store.data.settings.subject)).toBe("Maths");
  // the list opens where it can be seen
  await storm.getByLabel("Subject").click();
  await expect(page.getByRole("option").first()).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Escape");
  await expect(storm).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(storm).toBeHidden();
});

test("a weathered storm says so, and a past one takes how it went and the mark", async ({ page }) => {
  await open(page, student(45));
  await exam(page, 5, 12, 300);
  await fromShed(page);
  const storm = page.getByRole("dialog", { name: "Paper 2" });
  await expect(storm).toContainText("Weathered 5 days early");
  await storm.getByRole("button", { name: "Close" }).click();

  await exam(page, -2, 0);
  await page.getByRole("button", { name: "Open this storm" }).click();
  await expect(storm).toContainText("You put in 5 h of your 10 h");
  await storm.getByRole("radio", { name: "Okay" }).click();
  await expect(storm).toContainText("Okay is good! On to the next one.");
  await storm.getByLabel(/Got your mark back/).fill("7x4");
  await expect(storm.getByLabel(/Got your mark back/)).toHaveValue("74");
  expect(await app(page, ({ store }) => [store.data.exams[0].how, store.data.exams[0].mark])).toEqual(["Okay", 74]);
});
