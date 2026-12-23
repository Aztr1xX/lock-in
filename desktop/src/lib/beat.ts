// The app's heartbeat for a round. Windows' web view slows a page's own timers to as little as once a
// minute once its window has been hidden for 5 minutes, so the end of a round could be noticed late.
// While a round or break runs, the Rust side sends a beat every second instead. The page stays the
// only clock: a beat just makes it look at the time, so pauses, breaks and sleep need nothing extra,
// and nothing can be announced twice.

import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { inTauri } from "../game/disk";

let onBeat: () => void = () => {};
let listening = false;

export function startBeat(f: () => void) {
  if (!inTauri) return;
  onBeat = f;
  if (!listening) {
    listening = true;
    listen("round-beat", () => onBeat()).catch(() => { listening = false; });
  }
  invoke("round_beat", { on: true }).catch(() => { /* the page's own timer still runs */ });
}
export function stopBeat() {
  if (inTauri) invoke("round_beat", { on: false }).catch(() => {});
}
