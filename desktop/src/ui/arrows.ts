// One Tab stop for a set of buttons, and the arrow keys to move between them: tabs, "pick one" pills
// and grids of cards. A set of 96 plants takes one press of Tab to get past, not 96.

export interface ArrowOptions {
  /** Which children belong to the set. */
  items: string;
  /** Tabs and radios pick as you move, a grid of cards only moves. */
  pick?: boolean;
  /** Where Tab lands first, if not on the first of them. */
  from?: string;
}

const mid = (r: DOMRect) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });

/** Where an arrow key goes from item `at`, reading the items the way they're laid out: rows from the
 *  top, each from the left. In one row (or for things you pick) Up and Down work like Left and Right. */
export function step(key: string, at: number, boxes: DOMRect[], line = false): number | null {
  if (key === "Home") return line ? 0 : null;
  if (key === "End") return line ? boxes.length - 1 : null;
  const order = boxes.map((r, i) => ({ i, ...mid(r), h: r.height })).sort((a, b) => a.y - b.y);
  const rows: (typeof order)[] = [];
  for (const o of order) {
    const row = rows[rows.length - 1];
    if (row && Math.abs(o.y - row[0].y) < Math.max(4, row[0].h * 0.4)) row.push(o); else rows.push([o]);
  }
  for (const r of rows) r.sort((a, b) => a.x - b.x);
  const read = rows.flat(), here = read.findIndex((o) => o.i === at), n = read.length;
  if (key === "ArrowRight" || (line && key === "ArrowDown")) return line ? read[(here + 1) % n].i : read[Math.min(n - 1, here + 1)].i;
  if (key === "ArrowLeft" || (line && key === "ArrowUp")) return line ? read[(here - 1 + n) % n].i : read[Math.max(0, here - 1)].i;
  if (key !== "ArrowDown" && key !== "ArrowUp") return null;
  const row = rows.findIndex((r) => r.some((o) => o.i === at)), to = rows[row + (key === "ArrowDown" ? 1 : -1)];
  if (!to) return at;
  return to.reduce((a, b) => (Math.abs(b.x - read[here].x) < Math.abs(a.x - read[here].x) ? b : a)).i;
}

export function arrows(node: HTMLElement, options: ArrowOptions) {
  let o = options, last: HTMLElement | null = null;
  const items = () => [...node.querySelectorAll<HTMLElement>(o.items)].filter((el) => !el.matches(":disabled"));
  const chosen = (el: HTMLElement) => ["aria-checked", "aria-selected", "aria-pressed"].some((a) => el.getAttribute(a) === "true");
  function refresh() {
    const all = items();
    const stop = (o.pick ? all.find(chosen) : last && all.includes(last) ? last : all.find(chosen)) ?? all.find((el) => o.from && el.matches(o.from)) ?? all[0];
    for (const el of all) { const t = el === stop ? 0 : -1; if (el.tabIndex !== t) el.tabIndex = t; }
  }
  function onkeydown(e: KeyboardEvent) {
    if (e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
    const all = items(), at = all.indexOf(e.target as HTMLElement);
    if (at < 0) return;
    const to = step(e.key, at, all.map((el) => el.getBoundingClientRect()), !!o.pick);
    if (to === null) return;
    e.preventDefault();
    if (to === at) return;
    last = all[to];
    refresh();
    last.focus();
    if (o.pick) last.click();
  }
  const onfocusin = (e: FocusEvent) => { const el = e.target as HTMLElement; if (el !== last && items().includes(el)) { last = el; refresh(); } };
  refresh();
  const seen = new MutationObserver(refresh);
  seen.observe(node, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-checked", "aria-selected", "aria-pressed", "disabled"] });
  node.addEventListener("keydown", onkeydown);
  node.addEventListener("focusin", onfocusin);
  return {
    update(next: ArrowOptions) { o = next; refresh(); },
    destroy() { seen.disconnect(); node.removeEventListener("keydown", onkeydown); node.removeEventListener("focusin", onfocusin); },
  };
}
