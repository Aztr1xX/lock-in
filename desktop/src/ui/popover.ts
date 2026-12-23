/** Svelte action for a list or calendar that drops down from its box (absolutely placed in a
 *  position: relative parent): opens upwards when there's only room there, and scrolls into view. */
export function dropdown(node: HTMLElement) {
  let clip: HTMLElement | null = node.parentElement;
  while (clip && !/(auto|scroll|hidden)/.test(getComputedStyle(clip).overflowY)) clip = clip.parentElement;
  const view = (clip ?? document.documentElement).getBoundingClientRect(), me = node.getBoundingClientRect(), box = node.parentElement!.getBoundingClientRect();
  if (me.bottom > view.bottom - 4 && box.top - me.height > view.top + 4) node.dataset.up = "";
  if (me.right > view.right - 4) node.dataset.end = "";
  node.scrollIntoView({ block: "nearest" });
}
