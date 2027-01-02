// Rounds that end while something slow is still going on, rounds in a hidden window, and closing the
// window. The Windows side is a stand-in that takes as long as each test wants it to.
import type { Page } from "@playwright/test";
import { app, expect, open, phase, startRound, student, test } from "./app";

type Slow = Partial<Record<string, number>>;
type Win = { log: string[]; slow: Slow; blocking: boolean; minutes: number; camera: number | null; saves: string[]; alerts: number; asking: number; most: number; beat: boolean; hidden: boolean; cameraFails: boolean; quits: number; told: any[] };
const win = (page: Page, change: Partial<Win> = {}) => page.evaluate((c) => { const { slow, ...rest } = c; const w = (window as any).__win; Object.assign(w, rest); Object.assign(w.slow, slow); return { ...w }; }, change) as Promise<Win>;
const emit = (page: Page, event: string) => page.evaluate((e) => (window as any).__emit(e), event);

async function installed(page: Page, slow: Slow = {}, settings: object = {}) {
  await page.addInitScript((slow) => {
    const w = window as any;
    const win = (w.__win = { log: [] as string[], slow, blocking: false, minutes: 0, camera: null as number | null, saves: [] as string[], alerts: 0, asking: 0, most: 0, beat: false, hidden: false, cameraFails: false, quits: 0, told: [] as object[] });
    let n = 0, cams = 0;
    const cbs = new Map<number, (e: unknown) => void>(), ears = new Map<number, { event: string; f: number }>();
    const send = (w.__emit = (event: string, payload: unknown = null) => { for (const [id, x] of [...ears]) if (x.event === event) cbs.get(x.f)?.({ event, id, payload }); });
    const wait = (what: string) => new Promise((r) => w.__later(r, win.slow[what as keyof typeof win.slow] ?? 0));
    w.__later = window.setTimeout.bind(window); // the Windows side keeps time when the page is slowed down
    const cam = (u: object) => send("camera-live", u);
    const clock = (focused: number, done = false) => ({ planned_secs: 1500, focused_secs: focused, hold: null, hold_since: null, interrupted: false, camera_blind: false, done });
    const over = (ended: string) => ({ type: "round_done", summary: { planned_secs: 1500, focused_secs: 1, wall_secs: 1, ended, stops: [], camera_blind_secs: 0 } });
    const stopCam = () => { if (win.camera === null) return; win.camera = null; cam(over("stopped")); cam({ type: "stopped" }); };
    const commands: Record<string, (a: any) => unknown> = {
      save_read: () => { const data = localStorage.getItem("lockin.save.v1"); return { state: data ? "ok" : "none", data }; },
      save_copies: () => [], about: () => ({}),
      save_write: async ({ data }) => { const i = win.saves.length; await wait("save" + i); win.saves.push(data); },
      camera_list: async () => { await wait("list"); win.log.push("list"); return [{ name: "Webcam", id: "c1", broadcast: false, auto: true }]; },
      camera_live_start: async () => {
        await wait("start"); stopCam(); win.log.push("camera on"); win.camera = ++cams;
        if (win.cameraFails) { cam({ type: "problem", message: "In use", fatal: true }); win.camera = null; cam(over("stopped")); cam({ type: "stopped" }); return; }
        cam({ type: "started" }); cam({ type: "round", round: clock(0), now: 0 });
      },
      camera_live_stop: async () => { await wait("stop"); win.log.push("camera off"); stopCam(); },
      round_beat: ({ on }) => { win.beat = on; },
      mini_timer: ({ on }) => { win.log.push(`mini ${on}`); if (on) w.__later(() => send("mini-hello"), 50); },
      "plugin:event|emit_to": (a) => { win.told.push(a); },
      hide_window: () => { win.hidden = true; },
      explain_close: ({ on }) => { win.log.push(`explain ${on}`); },
      quit: () => { win.quits++; win.log.push(`quit after ${win.saves.length} saves`); },
      "plugin:window|is_focused": () => !win.hidden, "plugin:window|is_minimized": () => false, "plugin:window|is_visible": () => !win.hidden, "plugin:window|is_maximized": () => false,
      "plugin:window|request_user_attention": () => { win.alerts++; },
      "plugin:event|listen": ({ event, handler }) => { ears.set(++n, { event, f: handler }); return n; },
      "plugin:event|unlisten": ({ eventId }) => { ears.delete(eventId); },
      guard: async ({ req }) => {
        if (req.cmd === "status") {
          win.most = Math.max(win.most, ++win.asking);
          await wait("status");
          win.asking--;
          return { ok: true, version: "9.0.0", mode: "normal", blocking: win.blocking, holding: win.blocking, hosts: win.blocking ? ["reddit.com"] : [], secondsLeft: 900, attempts: [], closed: [] };
        }
        if (req.cmd === "apps") return { ok: true, apps: [] };
        await wait(req.cmd);
        win.log.push(req.cmd);
        win.blocking = req.cmd === "block";
        win.minutes = req.minutes ?? 0;
        return { ok: true };
      },
    };
    w.__TAURI_INTERNALS__ = {
      metadata: { currentWindow: { label: "main" }, currentWebview: { label: "main", windowLabel: "main" } },
      transformCallback: (f: (e: unknown) => void) => { cbs.set(++n, f); return n; }, unregisterCallback: (id: number) => cbs.delete(id), convertFileSrc: (s: string) => s,
      invoke: async (cmd: string, args: any) => (await commands[cmd]?.(args)) ?? null,
    };
    w.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener: (_: string, id: number) => ears.delete(id) };
  }, slow);
  await open(page, student(3, { settings: { camera: false, blocking: true, ...settings } }));
}
const begin = (page: Page) => app(page, ({ run }) => void run.start());
const finish = (page: Page) => app(page, ({ run }) => run.finish("early"));
const settled = (page: Page, log: string[]) => expect.poll(async () => (await win(page)).log.filter((x) => x !== "list" && !x.startsWith("explain"))).toEqual(log);

test("a round that ends while blocking is still switching on leaves nothing blocked", async ({ page }) => {
  await installed(page, { block: 800 });
  await begin(page);
  await page.waitForTimeout(100);
  await finish(page);
  expect(await phase(page)).toBe("ended"); // and doesn't wait for it
  expect((await win(page)).log).not.toContain("block");
  await settled(page, ["block", "unblock"]);
  expect((await win(page)).blocking).toBe(false);
});

test("the next round, started at once, keeps its own blocking", async ({ page }) => {
  await installed(page, { block: 500, unblock: 200 });
  await begin(page);
  await page.waitForTimeout(100);
  await finish(page);
  await begin(page);
  await settled(page, ["block", "unblock", "block"]);
  await expect.poll(() => app(page, ({ run }) => run.blockOn)).toBe(true);
  expect((await win(page)).blocking).toBe(true);
  await page.waitForTimeout(400);
  expect((await win(page)).blocking).toBe(true);
});

test("rounds started and ended before the Guard gets to them are never blocked", async ({ page }) => {
  await installed(page, { block: 500 });
  await begin(page);
  await page.waitForTimeout(100);
  await finish(page);
  await begin(page);
  await finish(page);
  await settled(page, ["block", "unblock", "unblock"]);
});

test("resuming and then ending leaves nothing blocked", async ({ page }) => {
  await installed(page);
  await startRound(page);
  await expect.poll(() => app(page, ({ run }) => run.blockOn)).toBe(true);
  await app(page, ({ run }) => run.togglePause());
  await win(page, { slow: { block: 600 } });
  await app(page, ({ run }) => void run.togglePause());
  await page.waitForTimeout(100);
  await finish(page);
  await settled(page, ["block", "block", "unblock"]);
  expect((await win(page)).blocking).toBe(false);
});

test("the camera doesn't start after the round has ended", async ({ page }) => {
  await installed(page, { list: 500 }, { camera: true, blocking: false });
  await page.waitForTimeout(2800); // Home looks for cameras too, twice
  await begin(page);
  await page.waitForTimeout(100);
  await finish(page);
  await page.waitForTimeout(900);
  await settled(page, []);
});

test("a camera that was still starting is let go, and the next round gets its own", async ({ page }) => {
  await installed(page, {}, { camera: true, blocking: false });
  await win(page, { slow: { start: 600 } });
  await begin(page);
  await page.waitForTimeout(100);
  expect(await app(page, ({ run }) => run.camStatus)).toBe("starting");
  await finish(page);
  expect(await phase(page)).toBe("ended");
  await begin(page);
  await settled(page, ["camera on", "camera off", "camera on"]);
  await expect.poll(() => app(page, ({ run }) => run.camStatus)).toBe("on");
  expect(await phase(page)).toBe("focus"); // the first camera's goodbye isn't this round's end
  await finish(page);
  await settled(page, ["camera on", "camera off", "camera on", "camera off"]);
});

test("a camera that can't be opened leaves a timer round, not a finished one", async ({ page }) => {
  await installed(page, {}, { camera: true, blocking: false });
  await win(page, { cameraFails: true });
  await startRound(page);
  await expect(page.getByText("The camera couldn't start, so this round just uses the timer.").first()).toBeVisible();
  const at = await app(page, ({ run }) => run.focusedSecs);
  await expect.poll(() => app(page, ({ run }) => run.focusedSecs)).toBeGreaterThan(at + 0.5);
  expect(await phase(page)).toBe("focus");
});

test("a slow Guard is asked one thing at a time", async ({ page }) => {
  await installed(page, { status: 0 });
  await startRound(page);
  await expect.poll(() => app(page, ({ run }) => run.blockOn)).toBe(true);
  await win(page, { slow: { status: 5000 }, most: 0 });
  await page.waitForTimeout(8000);
  expect((await win(page)).most).toBe(1);
});

test("a hidden window ends the round and the break on time, and says so once each", async ({ page }) => {
  await installed(page, {}, { blocking: false, breakMin: 5 });
  await startRound(page);
  // Windows has slowed the page's own timers to a stop; only the app's beat gets through
  await page.evaluate(() => { for (let i = window.setInterval(() => {}, 1e6); i > 0; i--) window.clearInterval(i); });
  await win(page, { hidden: true });
  expect((await win(page)).beat).toBe(true);
  const nearly = (secs: number) => app(page, `({ run }) => { run.phase === "focus" ? (run.focusedSecs = run.plannedSecs - ${secs}) : (run.breakLeft = ${secs}); }` as any);
  await nearly(0.5);
  await page.waitForTimeout(700);
  expect(await phase(page)).toBe("focus");
  await emit(page, "round-beat");
  await emit(page, "round-beat");
  // the bell says it, once, and waits a moment for "Keep going"
  await expect.poll(async () => (await win(page)).alerts).toBe(1);
  expect(await app(page, ({ run }) => run.atBell)).toBe(true);
  await app(page, ({ run }) => void (run.bellLeft = 0.1));
  await page.waitForTimeout(300);
  await emit(page, "round-beat");
  await expect.poll(() => phase(page)).not.toBe("focus");
  await page.waitForTimeout(200);
  expect((await win(page)).alerts).toBe(1);

  await app(page, ({ run }) => { if (run.phase === "after") run.startBreak(); });
  await nearly(0.2);
  await page.waitForTimeout(400);
  await emit(page, "round-beat");
  await emit(page, "round-beat");
  await expect.poll(async () => (await win(page)).alerts).toBe(2);
  expect((await win(page)).beat).toBe(false); // nothing left to time

  await app(page, ({ run }) => run.extend());
  expect((await win(page)).beat).toBe(true);
  await nearly(0.2);
  await page.waitForTimeout(400);
  await emit(page, "round-beat");
  await expect.poll(async () => (await win(page)).alerts).toBe(3);
});

test("the first X explains itself, and later ones don't", async ({ page }) => {
  await installed(page);
  await expect.poll(async () => (await win(page)).log).toContain("explain true");
  await page.locator(".wc .close").focus();
  await emit(page, "lockin://closing");
  const card = page.getByRole("dialog", { name: "Study Shrub stays open" });
  await expect(card).toBeVisible();
  await expect(card.getByRole("button", { name: "Hide the window" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();
  await expect(page.locator(".wc .close")).toBeFocused();
  await emit(page, "lockin://closing");
  await card.getByRole("button", { name: "Hide the window" }).click();
  expect((await win(page)).hidden).toBe(true);
  await page.reload();
  await page.waitForFunction(() => (window as any).__store?.loaded);
  await page.waitForTimeout(500);
  expect((await win(page)).log).not.toContain("explain true");
});

test("in a round the card says it carries on, and doesn't offer to quit", async ({ page }) => {
  await installed(page);
  await startRound(page);
  await emit(page, "lockin://closing");
  const card = page.getByRole("dialog", { name: "Your round keeps going" });
  await expect(card).toBeVisible();
  await expect(card.getByRole("button", { name: "Quit instead" })).toHaveCount(0);
  await page.keyboard.press("Enter");
  expect((await win(page)).hidden).toBe(true);
  expect(await app(page, ({ run }) => run.paused)).toBe(false);
});

test("quitting saves what was going on first, and saves land in order", async ({ page }) => {
  await installed(page, { block: 0 });
  await startRound(page);
  await app(page, ({ run }) => { run.focusedSecs = 300; run.startAt -= 300_000; });
  await page.waitForTimeout(400);
  const before = (await win(page)).saves.length;
  // the first of these takes longest
  await win(page, { slow: { [`save${before}`]: 600 } });
  await app(page, ({ store }) => { store.setProfile({ name: "First" }); void store.flush(); store.setProfile({ name: "Second" }); });
  await emit(page, "lockin://quit");
  await expect.poll(async () => (await win(page)).quits).toBe(1);
  const w = await win(page), last = JSON.parse(w.saves.at(-1)!);
  expect(w.saves.slice(before).map((s) => JSON.parse(s).profile.name)).toEqual(["First", "Second"]);
  expect(last.running.focused).toBeCloseTo(5, 0);
});

test("quitting in a round opens the sites again, after saving", async ({ page }) => {
  await installed(page);
  await begin(page);
  await expect.poll(() => app(page, ({ run }) => run.blockOn)).toBe(true);
  await app(page, ({ run }) => { run.focusedSecs = 300; run.startAt -= 300_000; });
  await emit(page, "lockin://quit");
  await expect.poll(async () => (await win(page)).quits).toBe(1);
  const w = await win(page);
  expect(w.log.filter((x) => /block|quit/.test(x))).toEqual(["block", "unblock", expect.stringMatching(/^quit after [1-9]/)]);
  expect(JSON.parse(w.saves.at(-1)!).running.focused).toBeCloseTo(5, 0);
  expect(w.blocking).toBe(false);
});

test("quitting while blocking is still switching on leaves nothing blocked", async ({ page }) => {
  await installed(page, { block: 500 });
  await begin(page);
  await page.waitForTimeout(100);
  await emit(page, "lockin://quit");
  await expect.poll(async () => (await win(page)).quits).toBe(1);
  expect((await win(page)).blocking).toBe(false);
});

test("after a crash in a round, opening the app opens the sites, once", async ({ page }) => {
  await installed(page);
  await begin(page);
  await expect.poll(() => app(page, ({ run }) => run.blockOn)).toBe(true);
  for (const log of [["unblock"], []]) { // the page goes without a goodbye, in the round's first minute
    await page.reload();
    await page.waitForFunction(() => (window as any).__store?.loaded && (window as any).__run);
    await page.waitForTimeout(500);
    await settled(page, log);
  }
  await begin(page);
  await settled(page, ["block"]);
});

test("a round that ends in a hidden window starts its break at once, and plays its big moment when you're back", async ({ page }) => {
  await installed(page, {}, { blocking: false });
  // a plant one good round from blooming
  await page.evaluate(() => { const s = (window as any).__store; for (let i = 0; i < 60 && s.game.growing && s.game.growing.need - s.game.growing.grown > 30; i++) s.devRounds([{ grade: "good", minutes: 10 }]); });
  await startRound(page);
  await win(page, { hidden: true });
  await app(page, ({ run }) => run.devFinish());
  await expect.poll(() => phase(page)).toBe("break");
  await expect(page.locator(".moment, .petals")).toHaveCount(0);
  const waiting = await app(page, ({ run }) => run.waiting);
  await win(page, { hidden: false });
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  if (waiting) { await expect(page.locator(".moment")).toBeVisible(); expect(await phase(page)).toBe("break"); }
  expect(waiting).toBe("bloom");
});

test("a round that ends a hair before its last second still counts as all of it", async ({ page }) => {
  await open(page, student(3));
  await startRound(page);
  await app(page, ({ run }) => {
    run.startAt -= 25 * 60_000; // the clock on the wall agrees
    run.focusedSecs = run.plannedSecs - 0.0008;
    run.lastWall = performance.now();
    run.tick();
    run.takeBreak();
  });
  await expect.poll(() => app(page, ({ run }) => run.record?.focused)).toBe(25);
});

test("keeping going keeps the sites shut, and asks again before the block runs out", async ({ page }) => {
  await installed(page);
  await startRound(page);
  await settled(page, ["block"]);
  expect((await win(page)).minutes).toBe(40); // 25, and 15 spare
  await app(page, ({ run }) => { run.focusedSecs = run.plannedSecs; });
  await page.getByRole("button", { name: "Keep going" }).click();
  await page.waitForTimeout(600);
  await settled(page, ["block"]); // the one it has lasts a while yet, and asking cuts connections
  await app(page, ({ run }) => { run.blockedTill = Date.now() + 60_000; });
  await settled(page, ["block", "block"]);
  expect((await win(page)).minutes).toBeGreaterThan(60);
  await finish(page);
  await settled(page, ["block", "block", "unblock"]);
});

test("the small timer is there only while the app is behind something, and can say keep going", async ({ page }) => {
  await installed(page, {}, { blocking: false, miniTimer: true });
  const behind = (on: boolean) => page.evaluate((e) => void window.dispatchEvent(new Event(e)), on ? "blur" : "focus");
  const minis = async () => (await win(page)).log.filter((x) => x.startsWith("mini"));
  const shows = async () => (await win(page)).told.at(-1)?.payload;
  await behind(true);
  await page.waitForTimeout(200);
  expect(await minis()).toEqual([]); // nothing to time on Home
  await behind(false);
  await startRound(page);
  expect(await minis()).toEqual([]);
  await behind(true);
  await expect.poll(minis).toEqual(["mini true"]);
  await expect.poll(shows).toMatchObject({ tone: "focus", time: expect.stringMatching(/^2[45]:\d\d$/) });
  expect((await win(page)).told.at(-1).target).toMatchObject({ label: "mini" });
  await app(page, ({ run }) => { run.focusedSecs = run.plannedSecs; });
  await expect.poll(shows).toMatchObject({ line: "Time's up", tone: "bell" });
  await emit(page, "mini-keep");
  await expect.poll(() => app(page, ({ run }) => run.keptFrom)).toBe(25);
  await expect.poll(shows).toMatchObject({ tone: "focus" });
  await behind(false);
  await expect.poll(minis).toEqual(["mini true", "mini false"]);
});

test("the small timer's own page shows what it's told and asks the app to keep going", async ({ page }) => {
  await page.setViewportSize({ width: 268, height: 60 });
  await page.addInitScript(() => {
    const w = window as any, cbs = new Map<number, (e: unknown) => void>(), ears: { event: string; f: number }[] = [];
    let n = 0;
    w.__calls = [];
    w.__emit = (event: string, payload: unknown) => ears.filter((x) => x.event === event).forEach((x) => cbs.get(x.f)?.({ event, id: 1, payload }));
    w.__TAURI_INTERNALS__ = {
      metadata: { currentWindow: { label: "mini" }, currentWebview: { label: "mini", windowLabel: "mini" } },
      transformCallback: (f: (e: unknown) => void) => { cbs.set(++n, f); return n; }, unregisterCallback: () => {},
      invoke: async (cmd: string, a: any) => { if (cmd === "plugin:event|listen") { ears.push({ event: a.event, f: a.handler }); return ++n; } w.__calls.push(cmd === "plugin:event|emit_to" ? a.event : cmd); return null; },
    };
  });
  await page.goto("/mini.html");
  const calls = () => page.evaluate(() => (window as any).__calls as string[]);
  await expect.poll(calls).toEqual(["mini-hello"]);
  const tell = (f: object) => page.evaluate((f) => (window as any).__emit("mini-face", f), f);
  await tell({ time: "24:10", line: "Physical Sciences", tone: "focus" });
  await expect(page.getByRole("timer")).toHaveText("24:10");
  const keep = page.getByRole("button", { name: "Keep going" });
  await expect(keep).toBeHidden();
  await tell({ time: "0:00", line: "Time's up", tone: "bell" });
  await keep.click();
  await page.getByRole("button", { name: "Open Study Shrub" }).click();
  await page.mouse.click(30, 30);
  await expect.poll(calls).toEqual(["mini-hello", "mini-keep", "mini_open", "plugin:window|start_dragging"]);
});

test("before the first blocked round there's a word about uploads and online tests, once", async ({ page }) => {
  await installed(page);
  const word = page.getByText("Before your first round with blocking:");
  await expect(word).toBeVisible();
  await page.screenshot({ path: "test-results/uploads.png" });
  await startRound(page);
  await finish(page);
  await app(page, ({ run }) => run.leave());
  await expect(page.locator(".home").getByRole("button", { name: /^Start (focusing|round)/ })).toBeVisible();
  await expect(word).toHaveCount(0);
});
