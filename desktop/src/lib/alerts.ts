// Letting you know a round or break has ended: a soft bell (made in the page, no sound files), and when
// the window isn't in front, a Windows notification plus a flashing taskbar button. A bloom or a beaten
// pest has one short happy sound of its own. All of it is set in Settings > Rounds.

import { store, inTauri } from "../game/store.svelte";

export type Sound = "round" | "break" | "happy";
// notes in Hz, the gap between them and how long each rings, in seconds
const SOUNDS: Record<Sound, { notes: number[]; gap: number; ring: number }> = {
  round: { notes: [659.25, 987.77], gap: 0.22, ring: 1.4 }, // E5 B5, rising
  break: { notes: [783.99, 523.25], gap: 0.22, ring: 1.4 }, // G5 C5, falling
  happy: { notes: [783.99, 1046.5, 1318.51], gap: 0.09, ring: 0.7 }, // G5 C6 E6, quick and bright
};
/** The volume the bell always had, before there was a slider. */
export const USUAL_VOLUME = 60;
/** How much louder than usual. Squared, because that's how loudness feels to the ear. */
export const gainOf = (volume: number) => (volume / USUAL_VOLUME) ** 2;

let ctx: AudioContext | null = null;
let last: GainNode | null = null;
/** When the bell that's ringing has nearly faded, on the audio clock. */
let bellEnd = 0;

function play(kind: Sound, preview = false) {
  const volume = store.data.settings.volume;
  if (volume <= 0) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    const now = ctx.currentTime, { notes, gap, ring } = SOUNDS[kind];
    // trying sounds out one after another: each quiets the one before
    if (preview && last) last.gain.setTargetAtTime(0, now, 0.02);
    // the happy sound never lands on top of the end bell
    const t0 = (kind === "happy" && !preview ? Math.max(now, bellEnd) : now) + 0.02;
    if (kind !== "happy") bellEnd = t0 + 1.1;
    const out = ctx.createGain();
    out.gain.value = gainOf(volume);
    out.connect(ctx.destination);
    last = out;
    notes.forEach((f, i) => {
      const at = t0 + i * gap;
      for (const [mult, vol] of [[1, 0.16], [2.01, 0.04]] as const) {
        const o = ctx!.createOscillator(), g = ctx!.createGain();
        o.type = "sine";
        o.frequency.value = f * mult;
        g.gain.setValueAtTime(0, at);
        g.gain.linearRampToValueAtTime(vol, at + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, at + ring);
        o.connect(g).connect(out);
        o.start(at);
        o.stop(at + ring + 0.1);
      }
    });
  } catch {
    /* no sound available */
  }
}
/** Something good happened: a plant bloomed or a pest is beaten. */
export function playHappy() { if (store.data.settings.chime) play("happy"); }
/** Settings lets you hear each sound. */
export const preview = (kind: Sound) => play(kind, true);

/** Whether the window is minimised or put away in the tray, so nobody can see it. A window that's only
 *  behind another one, or on a second screen, still counts as seen. */
export async function outOfView(): Promise<boolean> {
  if (!inTauri) return document.hidden;
  const ask = (async () => {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    const w = getCurrentWindow();
    return (await w.isMinimized()) === true || (await w.isVisible()) === false;
  })();
  // the round's end must never wait on Windows
  const late = new Promise<boolean>((r) => setTimeout(() => r(document.hidden), 500));
  return Promise.race([ask.catch(() => document.hidden), late]);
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
  if (st.chime) play(kind);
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
