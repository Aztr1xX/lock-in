// Where the save lives. In the app: files in Study Shrub's data folder, sealed and backed up by
// the Rust side (src-tauri/src/savefile.rs). In a plain browser, for testing: localStorage, with
// the same rules (an old save is never written over, and the last good one is kept).

import { invoke } from "@tauri-apps/api/core";
import { lane } from "../lib/lane";

export const inTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

/** An older save that can be opened: the one before the last write, a daily backup, the save as it
 *  was before the new format, or the one a restore replaced. */
export interface Copy { id: string; at: number; kind: "last" | "daily" | "original" | "replaced" }
/** damaged: it was changed or cut off. locked: Windows wouldn't let the app read it just now.
 *  key: this Windows account can't open it. missing: only backups are left. newer: see SaveError. */
export type Broken = "damaged" | "locked" | "key" | "missing" | "newer";
export type Read = { state: "none" } | { state: "ok"; data: string } | { state: "broken"; why: Broken };

export interface Disk {
  read(): Promise<Read>;
  write(text: string): Promise<void>;
  /** Copies that open, newest first. */
  copies(): Promise<Copy[]>;
  copy(id: string): Promise<string>;
  /** Keeps a copy of the save as it is now, before a restore or an update's new rules replace it. */
  keep(): Promise<void>;
  /** Moves a save that can't be opened out of the way (it is kept), so a new one can be written. */
  setAside(): Promise<void>;
  /** Saves a backup file locked with a password. The file's name, or null if they changed their mind. */
  exportBackup(password: string): Promise<string | null>;
  /** The save inside a backup file, or null if they changed their mind. */
  importBackup(password: string): Promise<string | null>;
}

// Writing happens off the app's main thread, where two writes could overtake each other, so each
// waits for the one before it: the newest save is always the one left on disk.
const inOrder = lane();
const app: Disk = {
  read: () => invoke("save_read"),
  write: (data) => inOrder(() => invoke("save_write", { data })),
  copies: () => invoke("save_copies"),
  copy: (id) => invoke("save_copy", { id }),
  keep: () => invoke("save_keep"),
  setAside: () => invoke("save_set_aside"),
  exportBackup: (password) => invoke("backup_export", { password }),
  importBackup: (password) => invoke("backup_import", { password }),
};

const V1 = "lockin.save.v1", V2 = "lockin.save.v2", LAST = "lockin.save.last", REPLACED = "lockin.save.replaced";
const opens = (text: string | null): text is string => {
  try { const x = JSON.parse(text ?? ""); return !!x && typeof x === "object"; } catch { return false; }
};
const at = (text: string) => { const s = JSON.parse(text); return Number(s.seen?.["clock.max"]) || 0; };

const browser: Disk = {
  async read() {
    const text = localStorage.getItem(V2) ?? localStorage.getItem(V1);
    if (text === null) return localStorage.getItem(LAST) ? { state: "broken", why: "missing" } : { state: "none" };
    return opens(text) ? { state: "ok", data: text } : { state: "broken", why: "damaged" };
  },
  async write(text) {
    const old = localStorage.getItem(V2);
    if (opens(old)) localStorage.setItem(LAST, old);
    localStorage.setItem(V2, text);
  },
  async copies() {
    const list: [string, Copy["kind"]][] = [[LAST, "last"], [REPLACED, "replaced"], [V1, "original"]];
    return list.flatMap(([id, kind]) => { const t = localStorage.getItem(id); return opens(t) ? [{ id, kind, at: at(t) }] : []; }).sort((a, b) => b.at - a.at);
  },
  async copy(id) { return localStorage.getItem(id) ?? ""; },
  async keep() { const t = localStorage.getItem(V2); if (opens(t)) localStorage.setItem(REPLACED, t); },
  async setAside() {
    for (const k of [V2, V1]) { const t = localStorage.getItem(k); if (t !== null && !opens(t)) { localStorage.setItem(`${k}.aside`, t); localStorage.removeItem(k); } }
  },
  // not encrypted: this is only for trying the screens out
  async exportBackup(password) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ test: true, password, data: localStorage.getItem(V2) })]));
    a.download = "Study Shrub backup.shrub";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    return a.download;
  },
  importBackup: (password) => new Promise((done, fail) => {
    const i = document.createElement("input");
    i.type = "file";
    i.accept = ".shrub";
    i.oncancel = () => done(null);
    i.onchange = async () => {
      try {
        const f = JSON.parse(await i.files![0].text());
        if (f.password !== password) return fail("That password doesn't open this backup.");
        done(f.data);
      } catch { fail("That isn't a Study Shrub backup, or it's damaged."); }
    };
    i.click();
  }),
};

export const disk: Disk = inTauri ? app : browser;
