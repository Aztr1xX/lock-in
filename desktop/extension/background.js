// Keeps in touch with Study Shrub on this PC and tells YouTube pages whether a round is on.
// The only thing it talks to is Study Shrub's own helper, through the browser. It has no servers,
// keeps no history and sends nothing anywhere: it can't even see pages outside YouTube.

import { isStudy, judgeSearch } from "./judge.js";

const HELPER = "app.studyshrub.guard";
const words = fetch(chrome.runtime.getURL("words.json")).then((r) => r.json());

/** linked: the helper is answering. on: a round is blocking YouTube, until `until` (ms). */
let state = { linked: false, on: false, until: 0, mode: "", why: "", browser: "", privateOk: false };
const pages = new Set();
let helper = null;

const say = (port) => { try { port.postMessage({ state }); } catch { pages.delete(port); } };
function set(next) {
  state = { ...state, ...next };
  pages.forEach(say);
}

async function link() {
  if (helper) return;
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

// Pages: each one keeps a line open, hears every change and asks about its search or video.
chrome.runtime.onConnect.addListener((port) => {
  if (port.sender?.id !== chrome.runtime.id) return;
  pages.add(port);
  port.onDisconnect.addListener(() => pages.delete(port));
  port.onMessage.addListener(async (m) => {
    const w = await words;
    const ok = typeof m?.search === "string" ? judgeSearch(m.search, w) !== "fun" : isStudy(m?.video ?? {}, w);
    try { port.postMessage({ ask: m?.ask, ok }); } catch { /* the page was closed */ }
  });
  say(port);
});

// YouTube tabs that were open before the add-on arrived don't have it yet.
chrome.runtime.onInstalled.addListener(async () => {
  for (const t of await chrome.tabs.query({ url: "https://*.youtube.com/*" })) chrome.tabs.reload(t.id);
});
// The browser stops an add-on that is idle; this starts it again.
chrome.alarms.create("link", { periodInMinutes: 1 });
chrome.alarms.onAlarm.addListener(link);
chrome.runtime.onStartup.addListener(link);
link();
