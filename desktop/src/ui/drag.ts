// Moving the window: with the Windows title bar hidden, pressing on any empty spot in the top band
// of the app drags the window, and a double-click there maximises or restores it, as a title bar would.
import { inTauri } from "../game/store.svelte";

const INTERACTIVE = "button, a, input, select, textarea, label, summary, [role=button], [role=slider], [role=tab], [contenteditable], [data-no-drag]";

/** Svelte action. `band()` gives the height of the drag band in window pixels. */
export function windowDrag(node: HTMLElement, band: () => number) {
  if (!inTauri) return {};
  let win: { startDragging(): Promise<void>; toggleMaximize(): Promise<void> } | null = null;
  import("@tauri-apps/api/window").then(({ getCurrentWindow }) => (win = getCurrentWindow()));
  const down = (e: MouseEvent) => {
    if (e.button !== 0 || !win) return;
    const t = e.target as Element | null;
    if (!t || t.closest(INTERACTIVE)) return;
    if (e.clientY - node.getBoundingClientRect().top > band()) return;
    e.preventDefault();
    if (e.detail === 2) win.toggleMaximize();
    else win.startDragging();
  };
  node.addEventListener("mousedown", down);
  return { destroy: () => node.removeEventListener("mousedown", down) };
}
