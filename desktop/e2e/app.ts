// Shared by the click tests: a made-up student's save, and opening the app with it.
import { readFileSync } from "node:fs";
import { expect, test as base, type Page } from "@playwright/test";

const MIN = 60_000, DAY = 86_400_000;
const unlocked = /const HASH = "([^"]+)"/.exec(readFileSync(new URL("../src/lib/gate.ts", import.meta.url), "utf8"))![1];

/** A student who has studied on most of the last `days` days. The same every time. */
export function student(days: number, o: { exams?: boolean; seen?: Record<string, number>; settings?: object } = {}) {
  const now = Date.now();
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const subjects = ["Maths", "English", "Physical Sciences", "Life Sciences"];
  const rounds: object[] = [];
  for (let d = days; d >= 1; d--) {
    if (rand() < 0.28) continue;
    const day = new Date(now - d * DAY);
    day.setHours(12, 0, 0, 0);
    let t = day.getTime();
    for (let i = 0, n = 2 + Math.floor(rand() * 4); i < n; i++) {
      const q = rand(), start = t, flags = q < 0.5 ? 0 : q < 0.85 ? 2 : 5;
      if (start + 25 * MIN > now - 10 * MIN) break;
      rounds.push({
        id: `r${d}_${i}`, start, end: start + 25 * MIN, planned: 25, focused: 25, subject: subjects[Math.floor(rand() * 4)], camera: false, ended: "done",
        deductions: Array.from({ length: flags }, (_, j) => ({ kind: j % 2 ? "phone" : "site", at: start + (j + 1) * 3 * MIN, what: "youtube.com" })),
      });
      t += 31 * MIN;
    }
  }
  const exam = (id: string, subject: string, title: string, inDays: number, goalMin: number) => {
    const date = new Date(now + inDays * DAY);
    date.setHours(0, 0, 0, 0);
    return { id, subject, kind: "exam", title, date: date.getTime(), goalMin, created: now - 20 * DAY };
  };
  return {
    v: 1,
    profile: { name: "Sam", look: { skin: "tan", hair: "curls", hairColor: "black", shirt: "sage", hat: true }, onboarded: true, created: now - (days + 1) * DAY },
    rounds,
    choices: [{ id: "g0", at: now - days * DAY - 150 * MIN, kind: "grow", species: "daisy" }],
    exams: o.exams ? [exam("e1", "Maths", "Maths paper 1", 9, 900), exam("e2", "English", "English essay", 14, 420)] : [],
    settings: o.settings ?? {}, seen: o.seen ?? {}, dev: { clock: 0, speed: 1 },
  };
}

/** Opens the app past the password screen, with this save (or as a brand new user). */
export async function open(page: Page, save?: object) {
  await page.addInitScript(([key, text]) => {
    localStorage.setItem("lockin.unlocked", key);
    if (text && !sessionStorage.getItem("seeded")) { sessionStorage.setItem("seeded", "1"); localStorage.setItem("lockin.save.v1", text); }
  }, [unlocked, save ? JSON.stringify(save) : ""] as const);
  await page.goto("/");
  await page.waitForFunction(() => (window as any).__store?.loaded && (window as any).__run);
}

/** Runs code in the page with the app's store and round. */
export const app = <R>(page: Page, f: (x: { store: any; run: any }) => R) =>
  page.evaluate(`(${f})({ store: window.__store, run: window.__run })`) as Promise<Awaited<R>>;

export const phase = (page: Page) => app(page, ({ run }) => run.phase as string);

/** Presses Start and waits out the 3, 2, 1. */
export async function startRound(page: Page) {
  // the one on Home: a break that's fading away has a Start button of its own
  await page.locator(".home").getByRole("button", { name: /^Start (focusing|round)/ }).click();
  await expect.poll(() => phase(page)).toBe("focus");
}

/** Ends the round and clicks through whatever plays after it, up to the break. */
export async function toBreak(page: Page) {
  await app(page, ({ run }) => run.devFinish());
  for (let i = 0; i < 40 && (await phase(page)) !== "break"; i++) {
    const go = page.locator(".moment").getByRole("button", { name: /^(Continue|Decide later|Let Shrubert choose|Open the.*|Carry on|Close)$/ }).first();
    if (await go.isVisible()) await go.click({ timeout: 1000 }).catch(() => {});
    else await page.keyboard.press("Space");
    await page.waitForTimeout(300);
  }
  expect(await phase(page)).toBe("break");
}

// every test also fails on an error in the page
export const test = base.extend<{ noErrors: void }>({
  noErrors: [async ({ page }, use) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await use();
    expect(errors).toEqual([]);
  }, { auto: true }],
});
export { expect };
