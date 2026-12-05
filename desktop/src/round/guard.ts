// Talks to the Guard, the small Windows service that blocks sites and closes apps during a round.
// Every call goes through the app's core (the "guard" command), never straight from the page.

import { invoke } from "@tauri-apps/api/core";
import { buildRows, closedExes, type InstalledApp } from "../lib/apps";
import { blockedHosts, loadSites } from "../lib/sites";

export type GuardStatus = {
  ok: boolean;
  version: string;
  blocking: boolean;
  hosts: string[];
  secondsLeft: number;
  attempts: { host: string; at: number }[]; // at: unix seconds
  closed?: { name: string; at: number }[];
};

const inTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

async function call<T>(req: object): Promise<T> {
  return (await invoke("guard", { req })) as T;
}

export async function guardStatus(): Promise<GuardStatus | null> {
  if (!inTauri) return null;
  try {
    const s = await call<GuardStatus>({ cmd: "status" });
    return s && s.ok !== false ? s : null;
  } catch {
    return null;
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

/** Starts blocking for a round. Returns null when it worked, or what went wrong. */
export async function guardBlock(minutes: number): Promise<string | null> {
  if (!inTauri) return "Blocking only works in the Windows app.";
  const hosts = blockedHosts(loadSites());
  if (!hosts.length) return "No sites are switched on in Settings.";
  try {
    const r = await call<{ ok: boolean; error?: string }>({ cmd: "block", hosts, minutes: Math.min(240, Math.max(1, Math.ceil(minutes))), apps: await appsToClose() });
    return r.ok ? null : r.error || "The Guard said no.";
  } catch (e) {
    return String(e).includes("connect") || String(e).includes("refused") ? "The Guard isn't running." : String(e);
  }
}

export async function guardUnblock(): Promise<void> {
  if (!inTauri) return;
  try {
    await call({ cmd: "unblock" });
  } catch {
    /* it stops by itself when its time runs out */
  }
}
