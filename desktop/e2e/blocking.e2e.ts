// Blocking as the installed app sees it, with a stand-in for the Windows side: a pretend Guard the
// tests can change. The real Guard is tested on Windows (scripts/smoke*.ps1).
import type { Page } from "@playwright/test";
import { app, expect, open, startRound, student, test } from "./app";

type Fake = { version: string; mode?: string | null; blocking: boolean; holding?: boolean; youtube?: object | null; setup: string[]; refuse?: string };
const fake = (page: Page, change: Partial<Fake> = {}) =>
  page.evaluate((c) => Object.assign((window as any).__guard, c), change) as Promise<Fake>;

async function openInstalled(page: Page, first: Partial<Fake> | null) {
  await page.addInitScript((g) => {
    const w = window as any;
    w.__guard = { version: "9.0.0", mode: "normal", blocking: false, holding: false, youtube: { why: "addon", browsers: [] }, setup: [], ...g, missing: g === null };
    const saveText = () => localStorage.getItem("lockin.save.v1");
    let n = 0;
    const commands: Record<string, (a: any) => unknown> = {
      save_read: () => ({ state: saveText() ? "ok" : "none", data: saveText() }),
      save_copies: () => [], camera_list: () => [], about: () => ({}),
      guard_setup: ({ action }) => {
        const g = w.__guard;
        g.setup.push(action);
        if (g.refuse) throw g.refuse;
        g.mode = action === "install" ? (g.missing ? "normal" : g.mode ?? "strong") : action; // as mode.rs chooses
        g.missing = action === "uninstall";
        g.version = "9.0.0";
      },
      guard: ({ req }) => {
        const g = w.__guard;
        if (g.missing) throw "not running";
        if (req.cmd === "status") return { ok: true, hosts: g.blocking ? ["reddit.com"] : [], secondsLeft: 900, attempts: [], closed: [], ...g };
        if (req.cmd === "block") { g.blocking = g.holding = true; g.asked = (g.asked ?? 0) + 1; return { ok: true }; }
        if (req.cmd === "unblock") g.blocking = g.holding = false;
        return { ok: true, apps: [] };
      },
    };
    w.__TAURI_INTERNALS__ = {
      metadata: { currentWindow: { label: "main" }, currentWebview: { label: "main", windowLabel: "main" } },
      transformCallback: () => ++n, unregisterCallback: () => {}, convertFileSrc: (s: string) => s,
      invoke: async (cmd: string, args: any) => commands[cmd]?.(args) ?? null,
    };
    w.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener: () => {} };
  }, first);
  await open(page, student(3, { settings: { camera: false } }));
}
async function blockingPage(page: Page) {
  await page.getByRole("button", { name: "Settings" }).or(page.getByRole("tab", { name: "Settings" })).first().click();
  await page.getByRole("tab", { name: "Blocking" }).click();
  // Home has the same buttons, and is still sliding away
  await expect(page.locator(".opt.warn")).toHaveCount(0);
}

test("someone new gets normal blocking, and strong only by asking", async ({ page }) => {
  await openInstalled(page, null);
  await blockingPage(page);
  await page.getByRole("button", { name: "Set up blocking" }).click();
  await expect(page.getByText("Blocking is ready.").first()).toBeVisible();
  expect((await fake(page)).setup).toEqual(["install"]);
  await expect(page.getByText("YouTube is shut in rounds")).toBeVisible();

  await page.getByRole("button", { name: "Read about strong" }).click();
  await expect(page.getByText("A network driver called WinDivert.")).toBeVisible();
  await fake(page, { refuse: "The admin prompt was cancelled." });
  await page.getByRole("button", { name: "Turn on strong mode" }).click();
  await expect(page.getByText("The admin prompt was cancelled.").first()).toBeVisible();
  await fake(page, { refuse: "" });
  await page.getByRole("button", { name: "Turn on strong mode" }).click();
  await expect(page.getByText("Strong mode is on.").first()).toBeVisible();
  await page.getByRole("button", { name: "Switch to normal" }).click();
  await expect(page.getByText("You're on normal blocking.").first()).toBeVisible();
  expect((await fake(page)).setup).toEqual(["install", "strong", "strong", "normal"]);

  await page.getByRole("button", { name: "Remove blocking from this PC" }).click();
  await page.getByRole("button", { name: "Remove blocking", exact: true }).click();
  await expect(page.getByText("Blocking is off this PC.").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Set up blocking" })).toBeVisible();
});

test("a Guard from before there was a choice is strong, and updating keeps it", async ({ page }) => {
  await openInstalled(page, { version: "0.6.0", mode: null, youtube: null });
  await blockingPage(page);
  await expect(page.getByRole("button", { name: "What it installs" })).toBeVisible();
  await expect(page.getByText("YouTube is shut in rounds")).toBeHidden();
  await page.getByRole("button", { name: "Update blocking" }).click();
  await expect(page.getByText("Blocking is up to date.").first()).toBeVisible();
  expect((await fake(page)).setup).toEqual(["install"]);
  expect((await fake(page)).mode).toBe("strong");
});

test("the page says how YouTube stands", async ({ page }) => {
  await openInstalled(page, { youtube: { why: "private", browser: "Chrome", browsers: ["Chrome"] } });
  await blockingPage(page);
  await expect(page.getByText("One more switch for YouTube")).toBeVisible();
  await fake(page, { youtube: { why: "browser", browser: "Opera", browsers: ["Chrome"] } });
  await expect(page.getByText("Opera is open without the add-on")).toBeVisible();
  await fake(page, { youtube: { why: null, browsers: ["Chrome"] } });
  await expect(page.getByText("YouTube is open for studying")).toBeVisible();
});

for (const holds of [true, false]) {
  test(`normal blocking that ${holds ? "holds makes a round Clean" : "doesn't hold leaves it Good"}`, async ({ page }) => {
    await openInstalled(page, {});
    await startRound(page);
    await expect.poll(async () => (await fake(page)).blocking).toBe(true);
    if (!holds) await fake(page, { holding: false });
    // the clock runs 60 times faster until 5 minutes are in, checked every 3 seconds as in real life
    await app(page, ({ store }) => store.setSettings ? (store.data.dev.speed = 60) : 0);
    await expect.poll(() => app(page, ({ run }) => run.focusedSecs), { timeout: 20_000 }).toBeGreaterThan(420);
    await app(page, ({ run }) => run.finish("early"));
    await expect.poll(() => app(page, ({ run }) => run.outcome?.grade)).toBe(holds ? "clean" : "good");
    expect(await app(page, ({ run }) => !!run.record.guarded)).toBe(holds);
  });
}
