<script lang="ts" module>
  import type { Tab } from "./Nav.svelte";
  export interface TipText { key: string; target: string; title: string; text: string }
  /** What Shrubert says the first time you open a tab. Home has two: one before your first round,
   *  one after it. */
  export function tipFor(tab: Tab, rounds: number, plants: number): TipText | null {
    switch (tab) {
      case "home": return rounds === 0
        ? { key: "tip:start", target: ".sb .start", title: "This starts a round", text: "25 minutes of focus, then a 5 minute break. Your plant only grows while a round runs." }
        : { key: "tip:setup", target: ".sb .setup", title: "Set up your next round", text: "Click a part to change it. The camera, if you turn it on, notices your phone and when you step away. Blocking closes distracting sites. With either on, a round can be Clean, which pays best." };
      case "garden": return { key: "tip:garden", target: ".bed", title: "Your garden", text: plants ? "Everything you finish growing stays here for good, newest at the front. Click a plant to see its story." : "Every plant you finish growing moves in here for good. When one blooms, you pick what grows next." };
      case "hero": return { key: "tip:hero", target: ".me", title: "Your gardener", text: "Beating a pest can drop better gear, and a stronger tool hits harder. Nectar buys abilities, one of two at a time." };
      case "map": return { key: "tip:map", target: ".nav .tab.on", title: "Your path", text: "Studying walks you along it. A boss waits at the end of each region, and beating it opens new plants." };
      case "stats": return { key: "tip:stats", target: ".nav .tab.on", title: "Your study time", text: "Every round you've done, by day and by subject. Switch to Year to see the long run." };
      default: return null;
    }
  }
  /** One more, for anyone, tour or not: Nectar has piled up in the Garden and the shop has never sold you a thing. */
  export const nectarTip = (tab: Tab, g: { nectar: number; nectarShop: number; opened: Set<string> }): TipText | null =>
    tab === "garden" && g.nectar > 100 && !g.nectarShop && g.opened.has("shop")
      ? { key: "tip:nectar", target: ".head-btns .shop-btn:last-child", title: "You have Nectar to spend", text: "The shop has seeds and looks." } : null;
</script>

<script lang="ts">
  // A ring round one thing and Shrubert's bubble beside it. It covers nothing you need: the tab works
  // underneath, and moving on closes it. The stage is scaled, so rects are mapped back into it.
  import "../screens/Onboard.css";
  import { shrubert } from "../art/shrubert";
  import { onMount } from "svelte";
  import { dialog } from "./dialog";

  let { tip, scale, stageW, stageH, onclose }: { tip: TipText; scale: number; stageW: number; stageH: number; onclose: () => void } = $props();
  let box = $state<{ x: number; y: number; w: number; h: number } | null>(null);
  let root: HTMLElement;

  // the target can move while its tab slides in, so keep measuring while the tip is up
  function measure() {
    const stage = root?.parentElement, el = stage?.querySelector(tip.target);
    if (!stage || !el) { box = null; return; }
    const s = stage.getBoundingClientRect(), r = el.getBoundingClientRect(), pad = 8;
    box = r.width ? { x: (r.left - s.left) / scale - pad, y: (r.top - s.top) / scale - pad, w: r.width / scale + pad * 2, h: r.height / scale + pad * 2 } : null;
  }
  /** Doing what it points at closes it too, so it never lies over what that opens. */
  function pressed(e: MouseEvent) { if (root?.parentElement?.querySelector(tip.target)?.contains(e.target as Node)) onclose(); }
  onMount(() => { measure(); const t = setInterval(measure, 150); return () => clearInterval(t); });

  // under the target when there's room; beside a tall one; inside one that fills the screen
  const W = 440, H = 210;
  const place = $derived.by(() => {
    if (!box) return null;
    const inX = (x: number) => Math.round(Math.min(stageW - W - 24, Math.max(24, x)));
    if (box.y + box.h + 16 + H < stageH - 16) return { left: inX(box.x + box.w / 2 - W / 2), top: Math.round(box.y + box.h + 16) };
    if (box.x + box.w + 16 + W < stageW - 24) return { left: Math.round(box.x + box.w + 16), top: Math.round(stageH - H - 60) };
    return { left: inX(box.x + box.w / 2 - W / 2), top: Math.round(Math.max(24, box.y + box.h - H - 90)) };
  });
</script>

<svelte:window onclick={pressed} />
<div class="tip-layer" bind:this={root} use:dialog={{ onescape: onclose, beside: true, back: () => root?.parentElement?.querySelector<HTMLElement>(tip.target) }}>
  {#if box && place}
    <div class="ring" style="left: {box.x}px; top: {box.y}px; width: {box.w}px; height: {box.h}px" aria-hidden="true"></div>
    <section class="say" style="left: {place.left}px; top: {place.top}px; width: {W}px" aria-label="A tip from Shrubert" aria-live="polite">
      <div class="shr onboard" aria-hidden="true">{@html shrubert()}</div>
      <div class="bubble"><h2>{tip.title}</h2><p>{tip.text}</p><button type="button" onclick={onclose}>Got it</button></div>
    </section>
  {/if}
</div>

<style>
  .tip-layer { position: absolute; inset: 0; z-index: 22; pointer-events: none; }
  .ring { position: absolute; border: 2.5px dashed var(--leaf); border-radius: 26px; animation: in 320ms var(--ease-out) both; }
  .say { position: absolute; display: flex; align-items: flex-end; gap: 8px; pointer-events: auto; animation: in 320ms 120ms var(--ease-out) both; }
  @keyframes in { from { opacity: 0; translate: 0 8px; } }
  .shr { flex: none; width: 96px; height: 117px; }
  .bubble { position: relative; flex: 1; padding: 14px 18px 16px; border: 1px solid var(--bubble-edge); border-radius: 20px; background: var(--bubble); color: var(--ink-on-panel); }
  .bubble::before { content: ""; position: absolute; left: -10px; bottom: 28px; width: 18px; height: 18px; background: inherit; border: solid var(--bubble-edge); border-width: 0 0 1px 1px; transform: rotate(45deg); }
  h2 { margin: 0 0 4px; font: 600 var(--fs-title) / 1.2 var(--font-display); font-variation-settings: "SOFT" 100; }
  p { margin: 0; line-height: 1.45; }
  button { height: 38px; margin-top: 10px; padding: 0 20px; border: 0; border-radius: 999px; background: var(--cta); color: #fbf4e4; font-weight: 600; cursor: pointer; }
  button:hover { background: var(--cta-hi); }
  button:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
  @media (prefers-reduced-motion: reduce) { .ring, .say { animation: none; } }
</style>
