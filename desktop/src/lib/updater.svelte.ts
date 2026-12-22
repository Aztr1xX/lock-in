// What the whole app knows about updates, in one place, so Home, the tab bar and Settings all
// show the same thing: the version you're on, whether a newer one is on its way or ready, when
// the app last looked, and (once, after an update) what changed.
//
// Security: the download is only installed if its signature matches the public key built into
// the app (tauri.conf.json > plugins.updater.pubkey); the Tauri updater refuses anything else.
// The release notes come from latest.json, which isn't signed, so they are only ever shown as
// plain text, cut to a few short lines, and never treated as HTML or links.

import { inTauri, store } from "../game/store.svelte";
import { CHECK_EVERY_MS, RECHECK_ON_SHOW_MS, RETRY_AFTER_ERROR_MS, checkAndDownload, installNow, lastCheck, type UpdateState } from "./updates";

import WHATS_NEW from "../../whats-new.txt?raw";
import { parseNotes } from "./notes";
export { parseNotes };

const SEEN_KEY = "studyshrub.update.seen"; // the version whose "what's new" was already shown

export const updater = $state({
  s: { kind: "idle" } as UpdateState,
  /** The version running now ("" until Tauri answers, or in a browser). */
  current: "",
  /** The folder this copy runs from (shown in Settings, so a second, older copy is easy to spot). */
  dir: "",
  /** When the last look finished, 0 = not yet. */
  checkedAt: 0,
  /** The ready version the person said "Later" to; the Home card stays away until the next one. */
  later: "",
  /** Set while the installer runs, or when it failed. */
  installing: null as null | { version: string; error?: string },
  /** Just updated: the new version's notes, shown once on Home. */
  fresh: null as null | { version: string; notes: string[] },
});

/** What this build changed, from desktop/whats-new.txt (baked in at build time). */
export const THIS_VERSION_NOTES = parseNotes(WHATS_NEW);

/** Called once the save has loaded. The first open of a new version shows what changed, once.
 *  A brand-new gardener has nothing to compare with, so they don't see it. */
export async function announceIfUpdated(existingUser: boolean) {
  await versionP;
  const v = updater.current;
  if (!v) return;
  let seen = "";
  try { seen = localStorage.getItem(SEEN_KEY) ?? ""; } catch { /* ignore */ }
  if (seen === v) return;
  if (!existingUser) { write(SEEN_KEY, v); return; }
  updater.fresh = { version: v, notes: THIS_VERSION_NOTES };
}
function write(key: string, v: string) {
  try { localStorage.setItem(key, v); } catch { /* storage blocked: the notes just won't show */ }
}

let started = false;
let versionP: Promise<void> = Promise.resolve();
let timer = 0;
let retry = 0;

function look() {
  clearTimeout(retry);
  checkAndDownload((s) => {
    updater.s = s;
    if (s.kind === "none" || s.kind === "ready" || s.kind === "error") updater.checkedAt = lastCheck || Date.now();
    if (s.kind === "error") retry = window.setTimeout(look, RETRY_AFTER_ERROR_MS);
  });
}

/** Starts the background checks (once). Returns a stop function. */
export function startUpdater(): () => void {
  if (started || !inTauri) return () => {};
  started = true;
  import("@tauri-apps/api/core").then(({ invoke }) => invoke("about")).then((a: any) => { if (typeof a?.dir === "string") updater.dir = a.dir; }).catch(() => {});
  versionP = import("@tauri-apps/api/app").then((m) => m.getVersion()).then((v) => { updater.current = v; }).catch(() => {});
  look();
  timer = window.setInterval(look, CHECK_EVERY_MS);
  const onShow = () => {
    if (document.visibilityState === "visible" && (updater.s.kind === "error" || Date.now() - lastCheck > RECHECK_ON_SHOW_MS)) look();
  };
  document.addEventListener("visibilitychange", onShow);
  let offShown: (() => void) | null = null;
  // the window coming back from the tray (Rust tells us)
  import("@tauri-apps/api/event").then(({ listen }) => listen("lockin://shown", onShow)).then((off) => (offShown = off)).catch(() => {});
  return () => {
    started = false;
    clearInterval(timer); clearTimeout(retry); offShown?.();
    document.removeEventListener("visibilitychange", onShow);
  };
}

/** "Check for updates": looks straight away unless one is already downloading or ready. */
export function checkNow() {
  if (!inTauri) return;
  const k = updater.s.kind;
  if (k === "checking" || k === "downloading" || k === "ready") return;
  look();
}

/** Closes Study Shrub, runs the signed installer and opens the new version. */
export async function installUpdate() {
  const s = updater.s;
  if (s.kind !== "ready" || s.fake) return;
  updater.installing = { version: s.version };
  // The installer closes the app at once (no goodbye), so save now and let the camera go, so
  // nothing is lost and no file the installer replaces is still in use.
  try { await store.flush(); } catch { /* saved 250 ms after every change anyway */ }
  try { const { invoke } = await import("@tauri-apps/api/core"); await Promise.allSettled([invoke("camera_live_stop"), invoke("camera_peek_stop")]); } catch { /* not running */ }
  try { await installNow(); } catch (e) { updater.installing = { version: s.version, error: String(e) }; }
}

/** The "what's new" card on Home was read. */
export function dismissFresh() {
  if (updater.fresh) write(SEEN_KEY, updater.fresh.version);
  updater.fresh = null;
}

/** "Plain words for how long ago": just now, 5 min ago, 2 h ago, yesterday… */
export function ago(t: number, now = Date.now()): string {
  const m = Math.round((now - t) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? "yesterday" : `${d} days ago`;
}

/** Test shortcut (Dev panel): shows each update state without a real release. Install stays
 *  disabled for the fake one, because nothing real was downloaded. */
export function devFake(kind: "downloading" | "ready" | "none" | "error" | "fresh" | "idle") {
  const notes = ["Pick which subject an exam is for, right on the storm page", "A short chime and a Windows alert when a round ends", "A longer break after every fourth round"];
  if (!updater.current) updater.current = "0.4.16";
  if (kind === "fresh") { updater.fresh = { version: updater.current, notes }; return; }
  updater.later = "";
  updater.checkedAt = Date.now();
  updater.s = kind === "downloading" ? { kind, version: "0.4.99", pct: 0.42, notes }
    : kind === "ready" ? { kind, version: "0.4.99", notes, fake: true }
    : kind === "error" ? { kind, message: "test" } : { kind };
}
