<script lang="ts">
  // The camera as a small floating window while you study: drag it anywhere, resize it from the
  // corner. Where you leave it is remembered on this PC.
  import { onMount } from "svelte";

  let { picture = "", note = "", onclose }: { picture?: string; note?: string; onclose?: () => void } = $props();

  const KEY = "lockin.pip";
  const MIN_W = 180, MAX_W = 560;
  let box = $state({ x: -1, y: 120, w: 280 });
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "null"); if (v && typeof v.x === "number" && typeof v.y === "number" && typeof v.w === "number") box = v; } catch { /* first time */ }

  let el: HTMLDivElement;
  let parentW = $state(1280), parentH = $state(800);
  const h = $derived(Math.round((box.w - 16) * 9 / 16) + 50);
  // keep it inside the screen whatever the window size
  const pos = $derived({
    x: Math.min(Math.max(8, box.x < 0 ? parentW - box.w - 32 : box.x), Math.max(8, parentW - box.w - 8)),
    y: Math.min(Math.max(8, box.y), Math.max(8, parentH - h - 8)),
  });

  function measure() { const p = el?.offsetParent as HTMLElement | null; if (p) { parentW = p.clientWidth; parentH = p.clientHeight; } }
  // the screen is scaled to fit the window, so pointer movement is divided by that scale
  const scale = () => { const r = el.getBoundingClientRect(); return r.width / el.offsetWidth || 1; };
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ x: pos.x, y: pos.y, w: box.w })); } catch { /* not remembered */ } }

  function drag(e: PointerEvent, mode: "move" | "size") {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const s = scale(), sx = e.clientX, sy = e.clientY, start = { ...pos, w: box.w };
    const target = e.currentTarget as HTMLElement;
    target.setPointerCapture(e.pointerId);
    const move = (m: PointerEvent) => {
      const dx = (m.clientX - sx) / s, dy = (m.clientY - sy) / s;
      if (mode === "move") box = { ...box, x: start.x + dx, y: start.y + dy };
      else box = { x: start.x, y: start.y, w: Math.round(Math.min(MAX_W, Math.max(MIN_W, start.w + Math.max(dx, dy * 16 / 9)))) };
    };
    const up = () => { target.removeEventListener("pointermove", move); target.removeEventListener("pointerup", up); save(); };
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerup", up);
  }
  function key(e: KeyboardEvent) {
    const step = e.shiftKey ? 40 : 10;
    const d: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (d[e.key]) { e.preventDefault(); box = { ...box, x: pos.x + d[e.key][0], y: pos.y + d[e.key][1] }; save(); }
    if (e.key === "+" || e.key === "=") { box = { ...box, x: pos.x, y: pos.y, w: Math.min(MAX_W, box.w + 20) }; save(); }
    if (e.key === "-") { box = { ...box, x: pos.x, y: pos.y, w: Math.max(MIN_W, box.w - 20) }; save(); }
  }
  onMount(() => { measure(); const ro = new ResizeObserver(measure); const p = el.offsetParent; if (p) ro.observe(p); return () => ro.disconnect(); });
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div bind:this={el} class="pip" role="group" aria-label="Floating camera. Drag to move, arrow keys move it, plus and minus resize it." tabindex="0"
  style="left: {pos.x}px; top: {pos.y}px; width: {box.w}px" onpointerdown={(e) => drag(e, "move")} onkeydown={key} data-no-drag>
  <div class="bar">
    <span>Camera</span>
    <button type="button" aria-label="Put the camera back in its card" title="Put back" onpointerdown={(e) => e.stopPropagation()} onclick={() => onclose?.()}>
      <svg aria-hidden="true" viewBox="0 0 16 16"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7" /></svg></button>
  </div>
  {#if picture}<img src={picture} alt="What the camera sees" draggable="false" />{:else}<div class="empty">{note}</div>{/if}
  <div class="grip" role="presentation" onpointerdown={(e) => drag(e, "size")}>
    <svg aria-hidden="true" viewBox="0 0 12 12"><path d="M11 4 4 11M11 8 8 11" /></svg></div>
</div>

<style>
  .pip { position: absolute; z-index: 30; padding: 8px; border-radius: 18px; background: var(--paper-panel); backdrop-filter: var(--glass-blur); -webkit-backdrop-filter: var(--glass-blur); border: 1px solid var(--glass-line); box-shadow: 0 12px 32px rgba(0, 0, 0, 0.28); cursor: grab; touch-action: none; user-select: none; animation: pop 260ms var(--ease-spring); }
  .pip:active { cursor: grabbing; }
  .pip:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
  img, .empty { display: block; width: 100%; aspect-ratio: 16 / 9; object-fit: cover; border-radius: 12px; background: #221d17; pointer-events: none; }
  .empty { display: grid; place-items: center; font-size: var(--fs-small); color: var(--ink-soft); text-align: center; padding: 0 12px; }
  .bar { display: flex; align-items: center; justify-content: space-between; height: 28px; padding: 0 0 6px 6px; font-size: var(--fs-small); font-weight: 600; color: var(--ink-soft); }
  .bar button { width: 26px; height: 26px; display: grid; place-items: center; border: 0; border-radius: 999px; background: transparent; color: var(--cream); cursor: pointer; }
  .bar button:hover { background: rgba(241, 231, 210, 0.16); }
  .bar button:focus-visible { outline: 3px solid var(--focus); }
  .bar svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; }
  .grip { position: absolute; right: 12px; bottom: 12px; width: 24px; height: 24px; display: grid; place-items: center; border-radius: 8px; background: rgba(20, 17, 12, 0.55); cursor: nwse-resize; color: var(--cream); }
  .grip svg { width: 12px; height: 12px; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; }
  @keyframes pop { from { opacity: 0; transform: scale(0.92); } }
  @media (prefers-reduced-motion: reduce) { .pip { animation: none; } }
</style>
