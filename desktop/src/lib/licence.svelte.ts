// The free trial and the licence, as the screens see them. What's true is worked out by the app's core
// (src-tauri/src/licence.rs); this only asks for it, remembers the answer and says it in words.
//
// Only the version for sale has a trial. Every other build answers "own" and never asks for anything.
import { invoke } from "@tauri-apps/api/core";
import { inTauri, store } from "../game/store.svelte";
import SHOP from "../../shop.json";

export interface Licence {
  state: "own" | "licensed" | "trial" | "ended";
  /** Seconds left of the trial. */
  left: number;
  /** When the trial began (ms), once that is certain. */
  began: number | null;
  /** The number of the key that was put in. */
  key: string | null;
  given: boolean;
  /** That key was refunded or cancelled. */
  stopped: boolean;
  /** The real time has been known since the app opened, so the PC's clock isn't all there is to go on. */
  checked: boolean;
}
export type Page = "buy" | "privacy" | "terms" | "help";

export const OWN: Licence = { state: "own", left: 0, began: null, key: null, given: false, stopped: false, checked: false };
export const TRIAL_DAYS = SHOP.trialDays;
const URLS: Record<Page, string> = { buy: SHOP.buyUrl, privacy: SHOP.privacyUrl, terms: SHOP.termsUrl, help: SHOP.helpUrl };

export const licence = $state({
  s: OWN,
  /** The card about the trial being over is open. */
  asking: false,
  /** The open-source notices are open. */
  notices: false,
  /** The Dev panel is pretending: takes the place of the app's core. */
  fake: null as ((key: string) => Licence) | null,
});

const LOOK_EVERY_MS = 5 * 60_000, ONLINE_EVERY_MS = 6 * 3600_000, RETRY_MS = 15 * 60_000;
let askedAt = -Infinity;

/** Asks how things stand. `online` also fetches the list of ended licences, and with it the real time. */
export async function refresh(online = false) {
  if (!inTauri || licence.fake || !store.loaded) return;
  const saved = store.data.seen[TRIAL] ?? null;
  try {
    const s = await invoke<Licence | null>("licence_status", { saved, online });
    if (!s || licence.fake) return;
    if (online) askedAt = performance.now() - (s.checked ? 0 : ONLINE_EVERY_MS - RETRY_MS);
    if (s.state !== licence.s.state) licence.asking = false; // it was too soon after all
    set(s);
  } catch (e) { console.error("The licence couldn't be looked at:", e); }
}
/** The garden remembers when the trial began, so it goes along in a backup. */
const TRIAL = "trial";
function set(s: Licence) {
  licence.s = s;
  if (s.began !== null) store.noteTrial(TRIAL, s.began);
}

/** Looks now and then for as long as the app is open. Returns a stop function. */
export function startLicence(): () => void {
  if (!inTauri) return () => {};
  void refresh().then(() => refresh(true));
  const t = window.setInterval(() => void refresh(performance.now() - askedAt > ONLINE_EVERY_MS), LOOK_EVERY_MS);
  return () => clearInterval(t);
}

/** May a new round start? If not, the card that says why opens. */
export function mayStart(): boolean {
  if (licence.s.state !== "ended") return true;
  licence.asking = true;
  return false;
}

const WHY: Record<string, string> = {
  notakey: "That isn't a licence key. It starts with SHRUB and is in the email you got when you bought Study Shrub.",
  cut: "The end of that key is missing. Copy all of it, or paste the whole email.",
  wrong: "That key doesn't work. Copy it from the email again, all of it, and paste it here.",
  ended: "That licence has ended, because it was refunded or cancelled.",
  notready: "This version can't read licence keys yet.",
};
/** Puts a key in. Nothing if it worked, or else what was wrong with it. */
export async function useKey(text: string): Promise<string | null> {
  if (!text.trim()) return "Paste your key first.";
  try { set(licence.fake ? licence.fake(text) : await invoke<Licence>("licence_use", { text })); return null; }
  catch (e) { const why = String(e); return WHY[why] ?? why; }
}

export const online = (p: Page) => URLS[p] !== "";
/** Opens one of the shop's pages in the browser. What went wrong, if something did. */
export async function openPage(which: Page): Promise<string | null> {
  try { await invoke("open_page", { which }); return null; } catch (e) { return String(e); }
}

/** The one line a break says when the trial has about a day to go. Nothing at any other time. */
export function endsLine(s: Pick<Licence, "state" | "left">, now: number): string {
  if (s.state !== "trial") return "";
  const t = new Date(now), end = new Date(now + s.left * 1000).toDateString();
  const day = [0, 1].map((n) => new Date(t.getFullYear(), t.getMonth(), t.getDate() + n).toDateString()).indexOf(end);
  return day < 0 ? "" : `Your free trial ends ${["today", "tomorrow"][day]}. Everything you've grown stays yours.`;
}

/** How much of the trial is left, in words. */
export function leftWords(left: number): string {
  const days = Math.ceil(left / 86_400);
  return days > 1 ? `${days} days left` : left > 3600 ? "Last day" : "Last hour";
}
