// The YouTube add-on, loaded unpacked in a real Chromium. YouTube is a stand-in, so these run
// anywhere and never depend on what YouTube serves; scripts/addon-check.mjs tries the real one.
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, expect, test as base, type BrowserContext } from "@playwright/test";

const EXT = new URL("../extension", import.meta.url).pathname;
const ID = "bjbeikdmfcmgfdoopjdjoaoieebcjifo";
const VIDEOS: Record<string, { title: string; description: string; genre: string }> = {
  studyvideo1: { title: "Integration by parts", description: "A worked example, step by step", genre: "Education" },
  funnyvideo1: { title: "Fortnite funny moments", description: "lol", genre: "Gaming" },
};

/** A minute of silence, so there is something that really plays. */
function silence() {
  const n = 8000 * 60, b = Buffer.alloc(44 + n, 128);
  b.write("RIFF", 0); b.writeUInt32LE(36 + n, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write("data", 36); b.writeUInt32LE(n, 40);
  return b;
}

function page(url: URL) {
  const v = VIDEOS[url.searchParams.get("v") ?? url.pathname.split("/")[2] ?? ""];
  const head = v ? `<title>${v.title} - YouTube</title><meta name="title" content="${v.title}"><meta name="description" content="${v.description}"><meta itemprop="genre" content="${v.genre}">` : "<title>YouTube</title>";
  const player = v ? `<div id="movie_player"><video src="/silence.wav" autoplay loop></video></div>` : "";
  return `<!doctype html><html><head>${head}</head><body><p>YouTube page</p>${player}
    <ytd-browse page-subtype="home"><div id="primary"></div><ytd-rich-grid-renderer>the feed</ytd-rich-grid-renderer></ytd-browse></body></html>`;
}

type Rig = { ctx: BrowserContext; round: (minutes: number, more?: object) => void; heard: () => any };
const test = base.extend<{ rig: Rig }>({
  rig: async ({}, use) => {
    const dir = mkdtempSync(join(tmpdir(), "addon-")), profile = join(dir, "profile"), hosts = join(profile, "NativeMessagingHosts");
    mkdirSync(hosts, { recursive: true });
    const helper = join(dir, "helper.mjs");
    copyFileSync(new URL("addon/helper.mjs", import.meta.url), helper);
    chmodSync(helper, 0o755);
    writeFileSync(join(hosts, "app.studyshrub.guard.json"), JSON.stringify({ name: "app.studyshrub.guard", description: "test", type: "stdio", path: helper, allowed_origins: [`chrome-extension://${ID}/`] }));
    const round = (minutes: number, more = {}) => writeFileSync(join(dir, "state.json"), JSON.stringify({ guard: true, on: minutes > 0, secondsLeft: minutes * 60, mode: "normal", why: null, browser: null, ...more }));
    round(0);
    const ctx = await chromium.launchPersistentContext(profile, {
      channel: "chromium", args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, "--autoplay-policy=no-user-gesture-required"],
    });
    await ctx.route("https://*.youtube.com/**", (r) => {
      const url = new URL(r.request().url());
      return url.pathname === "/silence.wav" ? r.fulfill({ body: silence(), contentType: "audio/wav" }) : r.fulfill({ body: page(url), contentType: "text/html" });
    });
    await ctx.route("https://school.example/**", (r) => r.fulfill({ contentType: "text/html", body: `<iframe width="600" height="400" allow="autoplay" src="https://www.youtube.com/embed/funnyvideo1"></iframe>` }));
    const heard = () => { try { return JSON.parse(readFileSync(join(dir, "heard.json"), "utf8")); } catch { return null; } };
    // the add-on reloads open YouTube tabs once, as it arrives; let that pass before opening any
    await expect.poll(heard).toBeTruthy();
    await (await ctx.newPage()).waitForTimeout(500);
    await use({ ctx, round, heard });
    await ctx.close();
  },
});
const YT = "https://www.youtube.com";
const playing = (p: any) => p.evaluate(() => { const v = document.querySelector("video")!; return !v.paused && v.currentTime > 0; });
/** The card is in a closed box of its own, so tests see that it's there, not what it says. */
const covered = (p: any) => p.locator("#study-shrub");

test("outside a round YouTube is left alone", async ({ rig }) => {
  const p = await rig.ctx.newPage();
  await p.goto(`${YT}/watch?v=funnyvideo1`);
  await expect.poll(() => playing(p)).toBe(true);
  await expect(covered(p)).toHaveCount(0);
  await p.goto(YT);
  await expect(p.getByText("the feed")).toBeVisible();
  expect(rig.heard()).toEqual({ private: false });
});

test("in a round, lessons play and the rest waits", async ({ rig }) => {
  rig.round(25);
  const p = await rig.ctx.newPage();
  await p.goto(`${YT}/watch?v=studyvideo1`);
  await expect.poll(() => playing(p)).toBe(true);
  await expect(covered(p)).toHaveCount(0);

  await p.goto(`${YT}/watch?v=funnyvideo1`);
  await expect(covered(p)).toHaveCount(1);
  await expect.poll(() => playing(p)).toBe(false);
  // pressing play, or taking the card away, doesn't get round it
  await p.evaluate(() => { document.getElementById("study-shrub")!.remove(); document.querySelector("video")!.play().catch(() => {}); });
  await expect(covered(p)).toHaveCount(1);
  await expect.poll(() => playing(p)).toBe(false);

  await p.goto(YT);
  await expect(p.getByText("the feed")).toBeHidden();
  await p.goto(`${YT}/shorts/studyvideo1`);
  await expect(p).toHaveURL(`${YT}/watch?v=studyvideo1`);
  await p.goto(`${YT}/results?search_query=minecraft+hardcore`);
  await expect(covered(p)).toHaveCount(1);
  await p.goto(`${YT}/results?search_query=organic+chemistry`);
  await p.waitForTimeout(700);
  await expect(covered(p)).toHaveCount(0);
});

test("moving between videos inside YouTube checks each one", async ({ rig }) => {
  rig.round(25);
  const p = await rig.ctx.newPage();
  await p.goto(`${YT}/watch?v=studyvideo1`);
  await expect.poll(() => playing(p)).toBe(true);
  await p.evaluate(() => history.pushState({}, "", "/watch?v=funnyvideo1"));
  await expect(covered(p)).toHaveCount(1);
  await expect.poll(() => playing(p)).toBe(false);
  await p.evaluate(() => history.pushState({}, "", "/watch?v=studyvideo1"));
  await expect(covered(p)).toHaveCount(0);
  await expect.poll(() => playing(p)).toBe(true);
});

test("a round starting or ending changes open tabs straight away", async ({ rig }) => {
  const p = await rig.ctx.newPage();
  await p.goto(`${YT}/watch?v=funnyvideo1`);
  await expect.poll(() => playing(p)).toBe(true);
  rig.round(25);
  await expect(covered(p)).toHaveCount(1);
  await expect.poll(() => playing(p)).toBe(false);
  rig.round(0);
  await expect(covered(p)).toHaveCount(0);
});

test("videos inside other sites are checked too", async ({ rig }) => {
  rig.round(25);
  const p = await rig.ctx.newPage();
  await p.goto("https://school.example/lesson");
  const f = p.frameLocator("iframe");
  await expect(f.locator("#study-shrub")).toHaveCount(1);
  expect(await f.locator("video").evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
});

test("the button says what's going on", async ({ rig }) => {
  const p = await rig.ctx.newPage();
  await p.goto(`chrome-extension://${ID}/popup.html`);
  await expect(p.getByRole("heading")).toHaveText("One more switch");
  await expect(p.getByRole("button", { name: "Open the setting" })).toBeVisible();
  rig.round(25, { mode: "strong" });
  await expect(p.getByRole("heading")).toHaveText("Resting");
  rig.round(0, { guard: false });
  await expect(p.getByRole("heading")).toHaveText("Not connected");
});
