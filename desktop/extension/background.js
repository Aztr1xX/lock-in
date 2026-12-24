// Keeps in touch with Study Shrub on this PC and tells YouTube pages whether a round is on.
// The only thing it talks to is Study Shrub's own helper, through the browser. It has no servers,
// keeps no history and sends nothing anywhere: it can't even see pages outside YouTube.
// Until the person agrees on the welcome page, it reads nothing and doesn't talk to the helper
// either, so in a round YouTube stays shut. All it stores is that yes.

import { isStudy, judgeSearch } from "./judge.js";

const HELPER = "app.studyshrub.guard";
const words = fetch(chrome.runtime.getURL("words.json")).then((r) => r.json());

const WELCOME = chrome.runtime.getURL("welcome.html");
const TRY_MINUTES = 5;

/** linked: the helper is answering. on: a round is blocking YouTube, until `until` (ms).
 *  agreed: the person said yes on the welcome page. tryUntil: trying it out without a round. */
let state = { agreed: false, linked: false, on: false, until: 0, mode: "", why: "", browser: "", privateOk: false, tryUntil: 0 };
const pages = new Set();
let helper = null;

/** What pages hear: a real round if there is one, otherwise a try-out. */
function now() {
  const round = state.on && state.until > Date.now(), trying = !round && state.tryUntil > Date.now();
  return { ...state, on: state.agreed && (round || trying), until: trying ? state.tryUntil : state.until, trying };
}
const say = (port) => { try { port.postMessage({ state: now() }); } catch { pages.delete(port); } };
function set(next) {
  state = { ...state, ...next };
  pages.forEach(say);
}

const ready = (async () => {
  const [{ agreed }, { tryUntil }] = await Promise.all([chrome.storage.local.get("agreed"), chrome.storage.session.get("tryUntil")]);
  state = { ...state, agreed: agreed === true, tryUntil: tryUntil ?? 0 };
})();

async function link() {
  await ready;
  if (helper || !state.agreed) return;
  const port = (helper = chrome.runtime.connectNative(HELPER));
  port.onMessage.addListener((m) => {
    set({
      linked: m.guard === true, on: m.on === true, until: m.on === true ? Date.now() + Number(m.secondsLeft || 0) * 1000 : 0,
      mode: String(m.mode ?? ""), why: String(m.why ?? ""), browser: String(m.browser ?? ""),
    });
  });
  port.onDisconnect.addListener(() => {
    void chrome.runtime.lastError; // no helper: Study Shrub isn't set up here
    if (helper === port) helper = null;
    // a round that was on stays on for pages until its time is up; the Guard shuts YouTube meanwhile
    set({ linked: false });
    setTimeout(link, 5000);
  });
  // This first word is what lets YouTube open, so it comes last: everything above is ready.
  await tellPrivate(true);
}

/** Tells the helper whether private windows are covered, at the start and when that changes. */
async function tellPrivate(always) {
  const privateOk = await chrome.extension.isAllowedIncognitoAccess();
  if (!always && privateOk === state.privateOk) return;
  set({ privateOk });
  try { helper?.postMessage({ private: privateOk }); } catch { /* it already went away */ }
}
// the browser doesn't say when the switch is flipped
setInterval(() => tellPrivate(false), 3000);

/** YouTube tabs that were open before the add-on was turned on or updated don't have it yet. */
async function reloadYouTube() {
  for (const t of await chrome.tabs.query({ url: chrome.runtime.getManifest().host_permissions })) chrome.tabs.reload(t.id);
}
async function agree() {
  await chrome.storage.local.set({ agreed: true });
  set({ agreed: true });
  link();
  reloadYouTube();
}
async function tryOut() {
  if (!state.agreed) return;
  const tryUntil = Date.now() + TRY_MINUTES * 60_000;
  await chrome.storage.session.set({ tryUntil });
  set({ tryUntil });
  setTimeout(() => set({}), TRY_MINUTES * 60_000); // so an open welcome page says it's over
  chrome.tabs.create({ url: "https://www.youtube.com/" });
}

// Pages: each one keeps a line open, hears every change and asks about its search or video.
chrome.runtime.onConnect.addListener(async (port) => {
  if (port.sender?.id !== chrome.runtime.id) return;
  const welcome = port.sender.url?.split(/[?#]/)[0] === WELCOME;
  pages.add(port);
  port.onDisconnect.addListener(() => pages.delete(port));
  port.onMessage.addListener(async (m) => {
    if (m?.do) return void (welcome && (m.do === "agree" ? agree() : m.do === "try" && tryOut()));
    await ready;
    if (!state.agreed) return;
    const w = await words;
    const ok = typeof m?.search === "string" ? judgeSearch(m.search, w) !== "fun" : isStudy(m?.video ?? {}, w);
    try { port.postMessage({ ask: m?.ask, ok }); } catch { /* the page was closed */ }
  });
  await ready;
  say(port);
});

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  await ready;
  if (reason === "install" && !state.agreed) chrome.tabs.create({ url: WELCOME });
  if (reason === "update" && state.agreed) reloadYouTube();
});
// The browser stops an add-on that is idle; this starts it again.
chrome.alarms.create("link", { periodInMinutes: 1 });
chrome.alarms.onAlarm.addListener(link);
chrome.runtime.onStartup.addListener(link);
link();
