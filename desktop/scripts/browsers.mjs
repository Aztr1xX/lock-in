// Strong mode in real browsers, on a Windows machine with admin rights (.github/workflows/browsers.yml).
// Each browser is open before the round starts, as it would be on someone's PC, and stays open into a second
// round, which has a new certificate. In each round it should show our page on a blocked site, hold back a
// music video and open a lesson. Then the same for a browser that is opened during the round.
//   node scripts/browsers.mjs            the Guard must be installed in strong mode
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import net from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

const env = process.env, files = env.ProgramFiles, x86 = env["ProgramFiles(x86)"], local = env.LOCALAPPDATA;
const LIST = [
  ["Chrome", "chromium", [join(files, "Google/Chrome/Application/chrome.exe")]],
  ["Edge", "chromium", [join(x86, "Microsoft/Edge/Application/msedge.exe")]],
  ["Brave", "chromium", [join(files, "BraveSoftware/Brave-Browser/Application/brave.exe"), join(local, "BraveSoftware/Brave-Browser/Application/brave.exe")]],
  ["Opera", "chromium", [join(files, "Opera/opera.exe"), join(local, "Programs/Opera/opera.exe")]],
  ["Vivaldi", "chromium", [join(files, "Vivaldi/Application/vivaldi.exe"), join(local, "Vivaldi/Application/vivaldi.exe")]],
  ["Firefox", "firefox", [join(files, "Mozilla Firefox/firefox.exe")]],
  ["LibreWolf", "firefox", [join(files, "LibreWolf/librewolf.exe")]],
];
const LESSON = "https://www.youtube.com/watch?v=WUvTyaaNkzM", MUSIC = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function guard(req) {
  const key = readFileSync(join(files, "Lock In Guard/data/control.key"), "utf8").trim();
  return new Promise((ok, no) => {
    let got = "";
    const s = net.connect(47822, "127.0.0.1", () => s.write(JSON.stringify({ ...req, key }) + "\n"));
    s.setTimeout(45_000, () => s.destroy(new Error("the Guard took too long")));
    s.on("data", (d) => { got += d; if (got.includes("\n")) { s.end(); ok(JSON.parse(got)); } }).on("error", no);
  });
}

let port = 9300;
/** Opens a Chromium browser and drives its first tab. */
async function chromium(exe) {
  const at = port++;
  const p = spawn(exe, [`--remote-debugging-port=${at}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), "b-"))}`, "--no-first-run", "--no-default-browser-check", "about:blank"], { stdio: "ignore" });
  let tab;
  for (let i = 0; i < 60 && !tab; i++) {
    await sleep(500);
    tab = await fetch(`http://127.0.0.1:${at}/json/new?about:blank`, { method: "PUT" }).then((r) => r.json(), () => null);
  }
  if (!tab) { p.kill(); throw new Error("it never opened"); }
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  let n = 0;
  const waiting = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); waiting.get(d.id)?.(d.result ?? d); waiting.delete(d.id); };
  const send = (method, params = {}) => Promise.race([new Promise((ok) => { waiting.set(++n, ok); ws.send(JSON.stringify({ id: n, method, params })); }), sleep(30_000)]);
  return {
    go: async (url) => (await send("Page.navigate", { url }))?.errorText ?? "",
    html: async () => (await send("Runtime.evaluate", { expression: "document.documentElement.outerHTML", returnByValue: true }))?.result?.value ?? "",
    close: async () => { void send("Browser.close"); await sleep(1500); p.kill(); },
  };
}
/** The same for Firefox and its relatives, through geckodriver. */
async function firefox(exe) {
  const at = port++;
  const driver = spawn(join(env.GECKOWEBDRIVER ?? "C:/SeleniumWebDrivers/GeckoDriver", "geckodriver.exe"), ["--port", String(at)], { stdio: "ignore" });
  const ask = async (method, path, body) => (await fetch(`http://127.0.0.1:${at}${path}`, { method, headers: { "Content-Type": "application/json" }, body: body && JSON.stringify(body) })).json();
  await sleep(1500);
  // geckodriver switches this check off. People have it on.
  const s = await ask("POST", "/session", { capabilities: { alwaysMatch: { "moz:firefoxOptions": { binary: exe, prefs: { "security.certerrors.mitm.priming.enabled": true } }, timeouts: { pageLoad: 30_000 } } } });
  const id = s.value?.sessionId;
  if (!id) { driver.kill(); throw new Error(s.value?.message ?? "it never opened"); }
  return {
    go: async (url) => { const r = await ask("POST", `/session/${id}/url`, { url }); return r.value?.message?.split("\n")[0].slice(0, 160) ?? ""; },
    html: async () => { const r = await ask("GET", `/session/${id}/source`); return typeof r.value === "string" ? r.value : ""; },
    close: async () => { await ask("DELETE", `/session/${id}`); driver.kill(); },
  };
}

/** Goes to a page and says what it turned out to be. */
async function see(b, url) {
  const err = await b.go(url);
  let what = "nothing";
  for (let i = 0; i < 16; i++) {
    const h = await b.html();
    if (/This video can wait/.test(h)) return "video held back";
    if (/lockin-study/.test(h)) return "study YouTube";
    if (/This can wait\./.test(h)) return "our page";
    what = /<title>([^<]*)/.exec(h)?.[1] || "nothing";
    if (err || /^Privacy error/.test(what)) break;
    await sleep(250);
  }
  return `${what}${err ? ` (${err})` : ""}`;
}
const REDDIT = "https://www.reddit.com/";
const WANT = [[LESSON, "study YouTube", "a lesson"], [MUSIC, "video held back", "a music video"], [REDDIT, "our page", "a blocked site"]];
const block = () => guard({ cmd: "block", hosts: ["youtube.com", "reddit.com"], minutes: 10 });

let bad = 0;
/** Firefox reads Windows' certificates only as it opens, so one that was open before the round has never heard of
 *  this round's. LibreWolf doesn't read them at all. Both keep the sites shut, but show an error instead of our
 *  page or a lesson. If one of these starts to pass, change what Settings, setup and BLOCKING.md say. */
const known = (name, when) => (name === "Firefox" && when !== "opened during the round") || name === "LibreWolf";
/** Refreshes each page until it is what it should be. A browser that was open can need a refresh or two at the
 *  start of a round. More than `SOON` seconds of that is too long. */
const SOON = 15, GIVE_UP = 45;
async function look(b, name, when, since) {
  for (const [url, want, label] of WANT) {
    const t = Date.now(), first = await see(b, url);
    let got = first;
    while (got !== want && Date.now() - t < (known(name, when) ? 3 : GIVE_UP) * 1000) { await sleep(1000); got = await see(b, url); }
    const secs = Math.round((Date.now() - since) / 1000), ok = got === want && (got === first || secs <= SOON);
    if (!ok && !known(name, when)) bad++;
    console.log(`${ok ? "PASS" : known(name, when) ? "KNOWN" : got === want ? "SLOW" : "FAIL"}  ${name}, ${when}: ${label} -> ${got}, ${secs} s into the round${got === first ? "" : `; first it was ${first}`}`);
  }
}

const only = env.ONLY?.split(",");
for (const [name, kind, places] of LIST) {
  if (only && !only.includes(name)) continue;
  const exe = places.find(existsSync);
  if (!exe) { console.log(`SKIP  ${name} isn't on this machine`); continue; }
  const open = () => (kind === "firefox" ? firefox(exe) : chromium(exe));
  let b;
  try {
    b = await open();
    // a tab on YouTube from before the round, as people have
    console.log(`      ${name} before the round: ${await see(b, LESSON)}`);
    await block();
    await look(b, name, "open before the round", Date.now());
    await guard({ cmd: "unblock" });
    await sleep(3000);
    console.log(`      ${name} between rounds: ${await see(b, LESSON)}`);
    await block();
    const since = Date.now();
    await look(b, name, "still open in the next round", since);
    await b.close();
    b = await open();
    await look(b, name, "opened during the round", since);
  } catch (e) { bad++; console.log(`FAIL  ${name}: ${e.message}`); }
  await b?.close().catch(() => {});
  await guard({ cmd: "unblock" });
}
process.exit(bad ? 1 : 0);
