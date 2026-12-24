// Talks to the Guard, the small Windows service that blocks sites and closes apps during a round.
// Every call goes through the app's core (the "guard" command), never straight from the page.

import { invoke } from "@tauri-apps/api/core";
import { buildRows, closedExes, type InstalledApp } from "../lib/apps";
import { blockedHosts, loadSites } from "../lib/sites";
import { lane } from "../lib/lane";

export type GuardStatus = {
  ok: boolean;
  version: string;
  blocking: boolean;
  hosts: string[];
  secondsLeft: number;
  attempts: { host: string; at: number }[]; // at: unix seconds
  closed?: { name: string; at: number }[];
  // from 0.7.0 on
  /** The block is really in place, not only asked for. */
  holding?: boolean;
  mode?: BlockMode;
  /** Whether the browser add-on has YouTube covered, and if not, what's in the way. */
  youtube?: YouTubeCover;
};
export type BlockMode = "normal" | "strong";
export type YouTubeCover = { why: null | "addon" | "private" | "browser"; browser?: string; browsers: string[] };

/** Does blocking hold right now? A round only counts as blocked while this is true. */
export const blockHolds = (s: Pick<GuardStatus, "blocking" | "holding">): boolean => s.blocking && s.holding !== false;

/** Which kind of blocking this PC has. A Guard from before there was a choice is always strong. */
export const modeOf = (s: Pick<GuardStatus, "mode">): BlockMode => s.mode ?? "strong";

const inTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

async function call<T>(req: object): Promise<T> {
  return (await invoke("guard", { req })) as T;
}

let asking: Promise<GuardStatus | null> | null = null;
/** How the Guard is doing. Anyone who asks while it's still answering shares that answer. */
export function guardStatus(): Promise<GuardStatus | null> {
  if (!inTauri) return Promise.resolve(null);
  return (asking ??= call<GuardStatus>({ cmd: "status" })
    .then((s) => (s && s.ok !== false ? s : null), () => null)
    .finally(() => { asking = null; }));
}

/** "1.2.3" is older than "1.2.10"? Anything that isn't a version counts as not older. */
export function olderVersion(a: string, b: string): boolean {
  const pa = a.split(".").map(Number), pb = b.split(".").map(Number);
  if (pa.length !== 3 || pb.length !== 3 || [...pa, ...pb].some((n) => !Number.isFinite(n))) return false;
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] < pb[i];
  return false;
}

/** The oldest Guard this app works fully with. The Guard lives in Program Files and only changes
 *  when Windows' admin prompt lets it, so app updates leave it behind. RAISE THIS to the release
 *  version whenever desktop/guard changes, and Home offers "Update blocking" once. */
export const MIN_GUARD = "0.12.0";

/** Is the Guard there, working, and new enough? */
export async function guardState(): Promise<"ok" | "missing" | "outdated"> {
  if (!inTauri) return "missing";
  try {
    const s = await call<Partial<GuardStatus> & { error?: string }>({ cmd: "status" });
    if (!s || typeof s.version !== "string") return "missing";
    if (olderVersion(s.version, MIN_GUARD)) return "outdated";
    return s.ok === false ? "missing" : "ok";
  } catch {
    return "missing";
  }
}

/** Sets blocking up, changes its mode or removes it. Windows asks for permission each time.
 *  "install" keeps the mode it has, or starts in normal. Returns null, or what went wrong. */
export async function guardSetup(action: "install" | BlockMode | "uninstall"): Promise<string | null> {
  if (!inTauri) return "Blocking only works in the Windows app.";
  try {
    await invoke("guard_setup", { action });
    return null;
  } catch (e) {
    return String(e);
  }
}

/** The programs to keep closed: the Guard's list of installed apps, with your switches applied. */
async function appsToClose(): Promise<string[]> {
  try {
    const r = await call<{ ok: boolean; apps?: InstalledApp[] }>({ cmd: "apps" });
    return closedExes(buildRows(r.ok && Array.isArray(r.apps) ? r.apps : []));
  } catch {
    return closedExes(buildRows([]));
  }
}

/** Blocks and unblocks reach the Guard in the order they were asked for, so an unblock always lands
 *  after the block it is meant to undo, and never on a later round's. */
const inOrder = lane();

/** Remembers on this PC that a block was asked for and not yet taken off, in case the app goes first. */
const LEFT_ON = "studyshrub.block.on";
function leftOn(on: boolean) { try { if (on) localStorage.setItem(LEFT_ON, "1"); else localStorage.removeItem(LEFT_ON); } catch { /* it ends by itself */ } }

/** Starts blocking for a round. Returns null when it worked, or what went wrong. `wanted` is asked
 *  just before the Guard is: a round that has ended by then isn't blocked at all. */
export async function guardBlock(minutes: number, wanted: () => boolean = () => true): Promise<string | null> {
  if (!inTauri) return "Blocking only works in the Windows app.";
  const hosts = blockedHosts(loadSites());
  if (!hosts.length) return "No sites are switched on in Settings.";
  return inOrder(async () => {
    const over = "The round is over.";
    if (!wanted()) return over;
    const apps = await appsToClose();
    if (!wanted()) return over;
    leftOn(true);
    try {
      const r = await call<{ ok: boolean; error?: string }>({ cmd: "block", hosts, minutes: Math.min(240, Math.max(1, Math.ceil(minutes))), apps });
      return r.ok ? null : r.error || "The Guard said no.";
    } catch (e) {
      return String(e).includes("not running") ? "The Guard isn't running." : String(e);
    }
  });
}

export async function guardUnblock(): Promise<void> {
  if (!inTauri) return;
  // if it can't be reached, it stops by itself when its time runs out
  await inOrder(async () => {
    const r = await call<{ ok: boolean }>({ cmd: "unblock" });
    if (r.ok) leftOn(false);
  }).catch(() => {});
}

let looked = false;
/** Once, as the app opens: no round can be going yet, so a block still on is from one that a crash (or
 *  a Guard too slow for the app closing) cut short. It goes before a new round can ask for its own. */
export function clearLeftBlock() {
  if (looked) return;
  looked = true;
  try { if (localStorage.getItem(LEFT_ON)) void guardUnblock(); } catch { /* it ends by itself */ }
}
