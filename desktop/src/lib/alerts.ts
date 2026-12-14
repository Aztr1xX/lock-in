// Letting you know a round or break has ended: a soft chime (made in the page, no sound files),
// and when the window isn't in front, a Windows notification plus a flashing taskbar button.
// Both can be turned off in Settings > Rounds.

import { store, inTauri } from "../game/store.svelte";

let ctx: AudioContext | null = null;

/** Two soft bell notes: rising when a round ends, falling when a break ends. */
export function playChime(kind: "round" | "break") {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    const t0 = ctx.currentTime + 0.02;
    const notes = kind === "round" ? [659.25, 987.77] : [783.99, 523.25]; // E5 B5, G5 C5
    notes.forEach((f, i) => {
      const at = t0 + i * 0.22;
      for (const [mult, vol] of [[1, 0.16], [2.01, 0.04]] as const) {
        const o = ctx!.createOscillator(), g = ctx!.createGain();
        o.type = "sine";
        o.frequency.value = f * mult;
        g.gain.setValueAtTime(0, at);
        g.gain.linearRampToValueAtTime(vol, at + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, at + 1.4);
        o.connect(g).connect(ctx!.destination);
        o.start(at);
        o.stop(at + 1.5);
      }
    });
  } catch {
    /* no sound available */
  }
}

async function outOfSight(): Promise<boolean> {
  if (!inTauri) return document.hidden;
  try {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    const w = getCurrentWindow();
    return !(await w.isFocused()) || (await w.isMinimized());
  } catch {
    return document.hidden;
  }
}

/** Says a round or break is over, in whatever ways Settings allows. */
export async function announce(kind: "round" | "break", body: string) {
  const st = store.data.settings;
  if (st.chime) playChime(kind);
  if (!st.alerts || !(await outOfSight())) return;
  const title = kind === "round" ? "Round done" : "Break's over";
  if (!inTauri) return;
  try {
    const { getCurrentWindow, UserAttentionType } = await import("@tauri-apps/api/window");
    await getCurrentWindow().requestUserAttention(UserAttentionType.Critical);
  } catch { /* the taskbar can't flash */ }
  try {
    const n = await import("@tauri-apps/plugin-notification");
    let ok = await n.isPermissionGranted();
    if (!ok) ok = (await n.requestPermission()) === "granted";
    if (ok) n.sendNotification({ title, body });
  } catch { /* notifications are off in Windows */ }
}
