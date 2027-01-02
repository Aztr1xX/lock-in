// The small timer that stays on top of your other windows, this side of it: when it's there, and what it
// shows. It's a window of its own (src/mini.ts) that knows nothing but what it's told from here. Off until
// it's turned on in Settings, and it only appears while the app itself is behind something.
import { invoke } from "@tauri-apps/api/core";
import { inTauri } from "../game/disk";
import { lane } from "../lib/lane";
import { mmss } from "./look";
import type { run as Run } from "./run.svelte";

/** What the small timer shows. */
export interface MiniFace { time: string; line: string; tone: "focus" | "held" | "break" | "bell" }

type Round = Pick<typeof Run, "phase" | "atBell" | "paused" | "away" | "countUp" | "focusedSecs" | "remainSecs" | "breakLeft" | "subject">;
/** Null when there's nothing to time. */
export function miniFace(r: Round): MiniFace | null {
  if (r.phase === "focus") {
    if (r.atBell) return { time: "0:00", line: "Time's up", tone: "bell" };
    const time = mmss(r.countUp ? r.focusedSecs : r.remainSecs);
    return r.paused || r.away ? { time, line: r.paused ? "Paused" : "Away", tone: "held" } : { time, line: r.subject, tone: "focus" };
  }
  // once the break is over, the bell and the taskbar have said so: nothing stays on top after that
  if (r.phase === "break" && r.breakLeft > 0) return { time: mmss(r.breakLeft), line: "Break", tone: "break" };
  return null;
}

const turns = lane(); // opened and closed in the order that was asked
let shown = false;
/** Opens or closes the small timer. */
export function showMini(on: boolean) {
  if (!inTauri || on === shown) return;
  shown = on;
  void turns(() => invoke("mini_timer", { on })).catch(() => { shown = false; });
}
export async function tellMini(face: MiniFace) {
  if (!inTauri || !shown) return;
  const { emitTo } = await import("@tauri-apps/api/event");
  await emitTo("mini", "mini-face", face).catch(() => {});
}
/** It has just opened and asks what to show, or "Keep going" was pressed on it. */
export function hearMini(hello: () => void, keep: () => void): () => void {
  if (!inTauri) return () => {};
  const off = import("@tauri-apps/api/event").then(({ listen }) => Promise.all([listen("mini-hello", hello), listen("mini-keep", keep)])).catch(() => []);
  return () => void off.then((fs) => fs.forEach((f) => f()));
}
