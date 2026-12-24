// Zooming in with Ctrl and +, as in a browser, for anyone who needs everything larger than "Bigger text"
// makes it. Nothing on screen offers it but a line in Settings. Kept on this PC, not in the save.
const KEY = "studyshrub.zoom";
export const ZOOMS = [1, 1.25, 1.5, 1.75, 2];

export function savedZoom(): number {
  try { const z = Number(localStorage.getItem(KEY)); return ZOOMS.includes(z) ? z : 1; } catch { return 1; }
}
export function saveZoom(z: number) { try { localStorage.setItem(KEY, String(z)); } catch { /* it lasts until the app closes */ } }

/** The zoom a key press asks for, or null if it isn't one of ours. */
export function zoomKey(e: Pick<KeyboardEvent, "key" | "ctrlKey" | "altKey" | "metaKey">, now: number): number | null {
  if (!e.ctrlKey || e.altKey || e.metaKey) return null;
  const at = Math.max(0, ZOOMS.indexOf(now));
  if (e.key === "+" || e.key === "=") return ZOOMS[Math.min(ZOOMS.length - 1, at + 1)];
  if (e.key === "-" || e.key === "_") return ZOOMS[Math.max(0, at - 1)];
  return e.key === "0" ? 1 : null;
}
