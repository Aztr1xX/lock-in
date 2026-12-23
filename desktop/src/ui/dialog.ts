// Everything that opens on top uses this, so the keyboard works the same everywhere (the ARIA dialog
// pattern): focus moves in, Tab goes round inside, Escape closes only the top one, and closing puts
// focus back where it was. Put role="dialog" and a name on the same element, and aria-modal unless
// something behind it stays in use (`also`).
import { tick } from "svelte";

export interface DialogOptions {
  /** Escape was pressed. Leave it out for a window that has to be answered. */
  onescape?: () => void;
  /** A selector for something outside that stays usable, like the tab bar over the exam plan. Tab goes on to it. */
  also?: string;
  /** A small card beside the page, like a tip: Escape works, but focus isn't moved in or kept in. */
  beside?: boolean;
  /** Where focus goes afterwards if what opened it was never focused. */
  back?: () => HTMLElement | null | undefined;
}
interface Entry { node: HTMLElement; o: DialogOptions }

const stack: Entry[] = [];
const FOCUSABLE = "a[href], button, input, select, textarea, [tabindex]";

/** What Tab stops at inside `root`, in order. */
export function tabStops(root: ParentNode): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => {
    if (el.tabIndex < 0 || el.matches(":disabled") || el.closest("[inert]") || !el.checkVisibility({ visibilityProperty: true })) return false;
    // a set of radio inputs is one stop: the picked one, or any of them when none is
    if (el instanceof HTMLInputElement && el.type === "radio" && !el.checked) return !root.querySelector(`input[type="radio"][name="${CSS.escape(el.name)}"]:checked`);
    return true;
  });
}

function onTab(e: KeyboardEvent, { node, o }: Entry) {
  const other = o.also ? document.querySelector<HTMLElement>(o.also) : null;
  const inside = tabStops(node), all = other ? [...inside, ...tabStops(other)] : inside;
  const at = document.activeElement as HTMLElement | null, i = at ? all.indexOf(at) : -1;
  // between two stops of the same part the browser does it best (it knows where you clicked)
  const part = at && node.contains(at) && at !== node ? inside : other && at && other.contains(at) ? all.slice(inside.length) : null;
  if (part) {
    const j = part.indexOf(at!);
    if (j < 0 || (e.shiftKey ? j > 0 : j < part.length - 1)) return;
  }
  e.preventDefault();
  if (!all.length) node.focus();
  else if (i < 0) all[e.shiftKey ? all.length - 1 : 0].focus();
  else all[(i + (e.shiftKey ? -1 : 1) + all.length) % all.length].focus();
}

function onkeydown(e: KeyboardEvent) {
  if (e.defaultPrevented || !stack.length) return;
  if (e.key === "Escape") {
    const top = stack[stack.length - 1];
    if (!top.o.onescape) return;
    e.preventDefault();
    top.o.onescape();
  } else if (e.key === "Tab" && !e.ctrlKey && !e.altKey && !e.metaKey) {
    const top = [...stack].reverse().find((x) => !x.o.beside);
    if (top) onTab(e, top);
  }
}

/** Focus back to `to`, or if that has gone, to the nearest thing around where it was. */
function restore(to: HTMLElement | null, around: HTMLElement[]) {
  if (to?.isConnected && to !== document.body && !to.matches(":disabled")) { to.focus(); return; }
  for (const el of around) {
    if (!el.isConnected || el === document.body) continue;
    const stop = tabStops(el).find((x) => !x.closest(".wc-slot")); // never the window's own buttons
    if (stop) { stop.focus(); return; }
  }
}

/** Svelte action for the dialog's own element. Focus goes to whatever has `data-autofocus`, or else to the
 *  dialog itself, so a screen reader reads its name and the first Tab lands on its first button. */
export function dialog(node: HTMLElement, options: DialogOptions = {}) {
  const from = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const around: HTMLElement[] = [];
  for (let el = from?.parentElement; el; el = el.parentElement) around.push(el);
  const me: Entry = { node, o: options };
  if (!stack.length) window.addEventListener("keydown", onkeydown);
  stack.push(me);
  if (!options.beside) {
    if (!node.hasAttribute("tabindex")) node.tabIndex = -1;
    node.style.outline = "none"; // the window itself isn't a control; what's in it shows its own ring
    (node.querySelector<HTMLElement>("[data-autofocus]") ?? node).focus({ preventScroll: true });
  }
  return {
    update(o: DialogOptions) { me.o = o; },
    destroy() {
      stack.splice(stack.indexOf(me), 1);
      if (!stack.length) window.removeEventListener("keydown", onkeydown);
      const had = node.contains(document.activeElement);
      // once the page has settled: what opened it may be going away in the same step
      tick().then(() => {
        const at = document.activeElement;
        const lost = !at || at === document.body || !at.isConnected || (had && node.contains(at));
        if (!lost || (me.o.beside && !had)) return;
        const back = me.o.back?.();
        restore(from && from !== document.body ? from : back ?? null, around);
      });
    },
  };
}
