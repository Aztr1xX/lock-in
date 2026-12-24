// Normal mode, for real: the running Guard, the add-on unpacked in Chromium, and (on GitHub's
// Windows machine) YouTube itself. Run by smoke-normal.ps1 after it installs the Guard.
//
//   node scripts/addon-check.mjs            the installed Guard on Windows
//   node scripts/addon-check.mjs --local    a Guard started with "run" and test folders (any system);
//                                           needs LOCKIN_GUARD_DIR, LOCKIN_HOSTS and LOCKIN_GUARD_BIN
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createConnection } from "node:net";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium } from "@playwright/test";

const local = process.argv.includes("--local");
const data = local ? process.env.LOCKIN_GUARD_DIR : join(process.env.ProgramFiles, "Lock In Guard", "data");
const hostsFile = local ? process.env.LOCKIN_HOSTS : join(process.env.SystemRoot, "System32", "drivers", "etc", "hosts");
const ext = resolve(import.meta.dirname, "../extension");
const shots = resolve(import.meta.dirname, "../target/addon-shots"); // the real YouTube, filtered, to look at
const ID = "bjbeikdmfcmgfdoopjdjoaoieebcjifo";

let failed = false;
const check = (ok, what) => { console.log(`${ok ? "PASS" : "FAIL"}  ${what}`); if (!ok) failed = true; };
const guard = (req) => new Promise((done, fail) => {
  const s = createConnection(47822, "127.0.0.1");
  let text = "";
  s.setTimeout(20_000, () => s.destroy(new Error("the Guard took too long")));
  s.on("error", fail).on("data", (d) => (text += d)).on("end", () => done(JSON.parse(text)));
  s.write(JSON.stringify({ ...req, key: readFileSync(join(data, "control.key"), "utf8").trim() }) + "\n");
});
const shut = (name) => new RegExp(`^127\\.0\\.0\\.1 ${name.replaceAll(".", "\\.")}\\s*$`, "m").test(readFileSync(hostsFile, "utf8"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(f, secs = 15) {
  for (const end = Date.now() + secs * 1000; Date.now() < end; await sleep(300)) if (await f()) return true;
  return false;
}

const r = await guard({ cmd: "block", hosts: ["youtube.com", "example.com"], minutes: 6 });
let s = await guard({ cmd: "status" });
check(r.ok && s.mode === "normal" && s.holding, "a normal block starts and holds");
check(shut("www.youtube.com") && shut("example.com") && s.youtube.why === "addon", "without the add-on, YouTube is shut like any other site");

writeFileSync(hostsFile, readFileSync(hostsFile, "utf8").replace("127.0.0.1 example.com", "# gone"));
check(await until(() => shut("example.com"), 6), "a line taken out of the hosts file is put back");
check((await guard({ cmd: "status" })).holding, "and the block still counts as holding");

const dir = mkdtempSync(join(tmpdir(), "addon-")), profile = join(dir, "profile");
if (local) {
  mkdirSync(join(profile, "NativeMessagingHosts"), { recursive: true });
  const run = join(dir, "helper.sh");
  writeFileSync(run, `#!/bin/sh\nexport LOCKIN_GUARD_DIR='${data}'\nexec '${resolve(process.env.LOCKIN_GUARD_BIN)}' "$@"\n`);
  chmodSync(run, 0o755);
  writeFileSync(join(profile, "NativeMessagingHosts", "app.studyshrub.guard.json"), JSON.stringify({ name: "app.studyshrub.guard", description: "test", type: "stdio", path: run, allowed_origins: [`chrome-extension://${ID}/`] }));
}
const launch = () => chromium.launchPersistentContext(profile, { channel: "chromium", args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`, "--autoplay-policy=no-user-gesture-required", "--mute-audio"] });
let ctx = await launch();
check(!(await until(async () => (await guard({ cmd: "status" })).youtube.why !== "addon", 4)), "until the person agrees, the add-on doesn't reach the Guard");
const welcome = await ctx.newPage();
await welcome.goto(`chrome-extension://${ID}/welcome.html`);
await welcome.setViewportSize({ width: 1280, height: 800 });
mkdirSync(shots, { recursive: true });
await welcome.screenshot({ path: join(shots, "welcome.png") });
await welcome.getByRole("button", { name: "Agree and turn it on" }).click();
check(await until(async () => (await guard({ cmd: "status" })).youtube.why === "private"), "the add-on reaches the Guard, and YouTube waits for the private windows switch");
check(shut("www.youtube.com"), "YouTube is still shut until then");

const settings = await ctx.newPage();
await settings.goto(`chrome://extensions/?id=${ID}`);
await settings.evaluate((id) => chrome.developerPrivate.updateExtensionConfiguration({ extensionId: id, incognitoAccess: true }), ID);
// flipping the switch restarts the add-on, which Chromium won't do for one loaded this way, so start again
await ctx.close();
ctx = await launch();
check(await until(() => !shut("www.youtube.com") && !shut("youtu.be")), "with the switch on, YouTube opens");
check(shut("music.youtube.com") && shut("example.com"), "YouTube Music and the other sites stay shut");
check((await guard({ cmd: "status" })).holding, "the block still counts as holding");

if (!local) {
  const p = await ctx.newPage();
  const open = async (path) => {
    // Chromium may remember the blocked address for a moment
    for (let i = 0; i < 8; i++) {
      try { await p.goto(`https://www.youtube.com${path}`, { waitUntil: "domcontentloaded", timeout: 30_000 }); return true; } catch { await sleep(3000); }
    }
    return false;
  };
  const cover = () => p.locator("#study-shrub").count();
  check(await open("/") && await until(() => p.evaluate(() => document.documentElement.hasAttribute("data-study-shrub"))), "the real YouTube opens, filtered");
  await sleep(3000);
  await p.setViewportSize({ width: 1280, height: 800 });
  await p.screenshot({ path: join(shots, "youtube-home.png") });
  await open("/watch?v=dQw4w9WgXcQ");
  await sleep(6000);
  check((await cover()) === 1 && await p.evaluate(() => [...document.querySelectorAll("video")].every((v) => v.paused)), "a music video is held back, and not playing");
  const said = () => p.evaluate(async () => {
    const pick = (h) => ["title", "genre"].map((n) => (new RegExp(`<meta (?:name|itemprop)="${n}" content="([^"]*)"`).exec(h) ?? [])[1] ?? null);
    const h = await fetch(location.href).then((r) => r.text()).catch(String);
    return JSON.stringify({ here: pick(document.head.outerHTML), fetched: pick(h), size: h.length, tab: document.title });
  });
  console.log(`      YouTube says: ${await said()}`);
  await open("/watch?v=WUvTyaaNkzM"); // 3Blue1Brown, The essence of calculus
  check(await until(async () => (await cover()) === 0, 20), `a lesson isn't held back (${await p.title()})`);
  console.log(`      YouTube says: ${await said()}`);
  // the card and the welcome page as the store shows them: on Windows, large, and with a made-up video
  await p.route(/v=madeupvideo/, (r) => r.fulfill({ contentType: "text/html", body: `<meta name="title" content="Funniest cat fails of the year"><meta itemprop="genre" content="Comedy">` }));
  await p.goto("https://www.youtube.com/watch?v=madeupvideo");
  check(await until(async () => (await cover()) === 1), "a video that doesn't teach anything is held back");
  await sleep(1500);

  await p.evaluate(() => (document.documentElement.style.zoom = 1.5));
  await p.screenshot({ path: join(shots, "card.png") });
  await open("/results?search_query=minecraft+hardcore");
  check(await until(async () => (await cover()) === 1), "a search for fun is held back");
  await open("/results?search_query=organic+chemistry+lesson");
  await sleep(4000);
  check((await cover()) === 0, "a search for a lesson isn't");
  await p.screenshot({ path: join(shots, "youtube-search.png") });
  const other = await ctx.newPage();
  check(!(await other.goto("https://example.com/", { timeout: 15_000 }).then(() => true, () => false)), "a blocked site doesn't open");

  // a second browser with no add-on shuts YouTube
  const edge = join(process.env["ProgramFiles(x86)"], "Microsoft", "Edge", "Application", "msedge.exe");
  const e = spawn(edge, ["--no-first-run", `--user-data-dir=${join(dir, "edge")}`, "about:blank"], { stdio: "ignore" });
  check(await until(() => shut("www.youtube.com"), 25), "opening Edge without the add-on shuts YouTube");
  s = await guard({ cmd: "status" });
  check(s.youtube.browser === "Edge", `and the app is told why (${JSON.stringify(s.youtube)})`);
  spawn("taskkill", ["/F", "/T", "/PID", String(e.pid)], { stdio: "ignore" });
  check(await until(() => !shut("www.youtube.com"), 25), "closing Edge opens it again");
}

await ctx.close();
check(await until(() => shut("www.youtube.com"), 15), "closing the browser with the add-on shuts YouTube again");

// someone who doesn't block YouTube: the add-on coming and going changes nothing
await guard({ cmd: "block", hosts: ["example.com"], minutes: 6 });
const written = statSync(hostsFile).mtimeMs;
const why = async () => (await guard({ cmd: "status" })).youtube.why;
ctx = await launch();
const came = await until(async () => (await why()) === null);
await ctx.close();
const went = await until(async () => (await why()) === "addon");
await sleep(2000);
check(came && went && statSync(hostsFile).mtimeMs === written, "without YouTube on the list, the add-on coming and going changes nothing");
await guard({ cmd: "unblock" });

if (!local) {
  // sites already open when a round starts, in a browser that remembers where they live
  const sites = { "example.com": "/", "www.reddit.com": "/robots.txt", "www.youtube.com": "/generate_204" };
  ctx = await chromium.launchPersistentContext(join(dir, "plain"), { channel: "chromium" });
  const pages = {};
  for (const [site, path] of Object.entries(sites)) {
    pages[site] = await ctx.newPage();
    for (let i = 0; i < 10; i++) {
      if (await pages[site].goto(`https://${site}${path === "/generate_204" ? "/robots.txt" : path}`, { timeout: 20_000 }).then(() => true, () => false)) break;
      await sleep(3000);
    }
  }
  const answers = (site) => pages[site].evaluate((u) => fetch(u, { cache: "no-store", signal: AbortSignal.timeout(4000) }).then(() => true, () => false), `${sites[site]}?${Date.now()}`);
  const before = await Promise.all(Object.keys(sites).map(answers));
  check(before.every(Boolean), `the open sites answer before the round (${Object.keys(sites).map((s, i) => `${s} ${before[i]}`).join(", ")})`);
  const t0 = Date.now();
  await guard({ cmd: "block", hosts: ["example.com", "reddit.com", "youtube.com"], minutes: 6 });
  console.log(`      the round started in ${Date.now() - t0} ms`);
  const last = Object.fromEntries(Object.keys(sites).map((s) => [s, 0]));
  for (const start = Date.now(); Date.now() - start < 100_000; await sleep(1000))
    await Promise.all(Object.keys(sites).map(async (site) => { if (await answers(site)) last[site] = Math.ceil((Date.now() - start) / 1000); }));
  console.log(`      last answer, in seconds after the round started: ${JSON.stringify(last)}`);
  check(Object.values(last).every((t) => t <= 75), "a site that was already open is shut within 75 seconds");
  await ctx.close();
  await guard({ cmd: "unblock" });
}
check(!readFileSync(hostsFile, "utf8").includes("Lock In"), "after the round the hosts file is clean");
process.exit(failed ? 1 : 0);
