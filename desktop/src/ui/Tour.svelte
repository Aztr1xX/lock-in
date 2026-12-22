<script lang="ts" module>
  export type TourScreen = "home" | "garden" | "hero" | "map" | "stats" | "settings";
  export interface TourStep { screen: TourScreen; target: string; title: string; text: string }
  // Shrubert's walk round the app. Each step opens its screen and lights up one thing on it.
  const STEPS: TourStep[] = [
    { screen: "home", target: ".sb .start", title: "This is Start", text: "One press starts a round: 25 minutes of focus, then a 5 minute break. While it runs, distracting sites stay closed." },
    { screen: "home", target: ".sb .setup", title: "Set up the round", text: "Pick what you're studying, how long the round is, and your camera. The camera looks for your phone and checks you're still there." },
    { screen: "home", target: ".right .grow", title: "Your first plant", text: "A daisy is already in, so your first round grows something. Every focused minute grows it, and Clean rounds grow it fastest. When it blooms you pick what comes next." },
    { screen: "garden", target: ".bed", title: "Your garden", text: "Fully grown plants move in here for good, the newest at the front. Scroll up to walk back in time, pick how many plants you see at once, and click one to see its story." },
    { screen: "hero", target: ".nav .tab.on", title: "Your gardener", text: "A pest turns up now and then and slows your plant to half speed. Every round you study hits it. Beat one and it drops something useful. Nectar buys abilities, one of two at a time." },
    { screen: "map", target: ".nav .tab.on", title: "The map", text: "Studying walks you along the path. The guardian at its end lets you through to the next region, with new plants to grow." },
    { screen: "stats", target: ".nav .tab.on", title: "Your stats", text: "Every round you've done, by day and by subject. Add an exam from Home and it gathers as a storm that your studying breaks up." },
    { screen: "settings", target: ".nav .tab.on", title: "Settings", text: "Blocking, your camera, round lengths and how the focus screen looks. You can take this tour again from here." },
    { screen: "home", target: ".sb .start", title: "That's everything", text: "Only study in a round grows your garden, so press Start each time you sit down to study. I'll be right here." },
  ];
  /** The steps for the tabs you have: Hero, Map and Stats join once they've opened. */
  export const tourSteps = (opened: Set<string>) => STEPS.filter((s) => !["hero", "map", "stats"].includes(s.screen) || opened.has(s.screen));
</script>

<script lang="ts">
  // The tour's overlay: dims the app, cuts a soft hole round the step's target, and puts
  // Shrubert's speech bubble next to it. The stage is scaled, so rects are mapped back into it.
  import "../screens/Onboard.css";
  import { SHRUBERT_IDLE } from "../art/shrubert";
  import { onMount } from "svelte";

  let { steps, at, scale, stageW, stageH, onnext, onback, onclose, onstart }:
    { steps: TourStep[]; at: number; scale: number; stageW: number; stageH: number; onnext: () => void; onback: () => void; onclose: () => void; onstart: () => void } = $props();

  const step = $derived(steps[at]);
  const last = $derived(at === steps.length - 1);
  let box = $state<{ x: number; y: number; w: number; h: number } | null>(null);
  let root: HTMLDivElement;

  // the target can move while its screen slides in, so keep measuring while the step is up
  function measure() {
    const stage = root?.parentElement;
    const el = stage?.querySelector(step.target) as HTMLElement | null;
    if (!stage || !el) { box = null; return; }
    const s = stage.getBoundingClientRect(), r = el.getBoundingClientRect();
    if (!r.width) { box = null; return; }
    const pad = 8;
    box = { x: (r.left - s.left) / scale - pad, y: (r.top - s.top) / scale - pad, w: r.width / scale + pad * 2, h: r.height / scale + pad * 2 };
  }
  onMount(() => {
    const t = setInterval(measure, 120);
    return () => clearInterval(t);
  });
  $effect(() => { void at; box = null; measure(); });

  // the bubble sits under the target when there's room, otherwise above it; Shrubert stands beside it
  const BW = 400, BH = 190;
  const place = $derived.by(() => {
    if (!box) return { left: Math.round((stageW - BW) / 2), top: Math.round(stageH - BH - 60), flip: false };
    // a target that fills most of the screen (the garden bed) gets the bubble inside it, at the bottom
    if (box.h > stageH * 0.55) return { left: Math.round(Math.max(24, box.x + box.w / 2 - (BW + 120) / 2)), top: Math.round(box.y + box.h - BH - 28), flip: false };
    const below = box.y + box.h + 16;
    const top = below + BH < stageH - 16 ? below : Math.max(16, box.y - BH - 16);
    const left = Math.min(stageW - BW - 130, Math.max(24, box.x + box.w / 2 - BW / 2));
    return { left: Math.round(left), top: Math.round(top), flip: top < box.y };
  });

  function key(e: KeyboardEvent) {
    if (e.key === "Escape") onclose();
    else if (e.key === "ArrowRight" || e.key === "Enter") { e.preventDefault(); last ? onclose() : onnext(); }
    else if (e.key === "ArrowLeft" && at > 0) onback();
  }
</script>

<svelte:window onkeydown={key} />

<div class="tour" bind:this={root} role="dialog" aria-modal="true" aria-labelledby="tour-title" aria-describedby="tour-text">
  <svg class="dim" width={stageW} height={stageH} aria-hidden="true">
    <defs>
      <mask id="tour-hole">
        <rect width={stageW} height={stageH} fill="white"></rect>
        {#if box}<rect class="hole" x={box.x} y={box.y} width={box.w} height={box.h} rx="22" fill="black"></rect>{/if}
      </mask>
    </defs>
    <rect width={stageW} height={stageH} fill="rgba(14, 12, 9, 0.62)" mask="url(#tour-hole)"></rect>
    {#if box}<rect class="ring" x={box.x} y={box.y} width={box.w} height={box.h} rx="22"></rect>{/if}
  </svg>

  {#key at}
  <div class="say" style="left: {place.left}px; top: {place.top}px; width: {BW + 120}px">
    <div class="shr dc-Onboard" aria-hidden="true">{@html SHRUBERT_IDLE}</div>
    <div class="bubble">
      <span class="count">{at + 1} of {steps.length}</span>
      <h2 id="tour-title">{step.title}</h2>
      <p id="tour-text">{step.text}</p>
      <div class="row">
        {#if last}
          <button type="button" class="btn" onclick={onstart}>Start my first round</button>
          <button type="button" class="ghost" onclick={onclose}>Look around first</button>
        {:else}
          <button type="button" class="btn" onclick={onnext}>Next</button>
          {#if at > 0}<button type="button" class="ghost" onclick={onback}>Back</button>{/if}
          <button type="button" class="skip" onclick={onclose}>Skip the tour</button>
        {/if}
      </div>
    </div>
  </div>
  {/key}
</div>

<style>
  .tour { position: absolute; inset: 0; z-index: 60; }
  .dim { position: absolute; inset: 0; }
  .hole, .ring { transition: x 380ms var(--ease-out), y 380ms var(--ease-out), width 380ms var(--ease-out), height 380ms var(--ease-out); }
  .ring { fill: none; stroke: #f2d98a; stroke-width: 2.5; stroke-dasharray: 6 6; animation: tour-ring 1.6s linear infinite; }
  @keyframes tour-ring { to { stroke-dashoffset: -24; } }
  .say { position: absolute; display: flex; align-items: flex-end; gap: 6px; animation: tour-in 320ms var(--ease-out) both; }
  @keyframes tour-in { from { opacity: 0; transform: translateY(10px); } }
  .shr { flex: none; width: 104px; height: 126px; margin-bottom: -6px; }
  .bubble { position: relative; flex: 1; display: flex; flex-direction: column; gap: 6px; padding: 16px 20px 16px; border-radius: 20px; background: #f6eedc; color: #2a2418; border: 2px solid #2a2418; box-shadow: 0 4px 0 rgba(20, 17, 12, 0.25); }
  .bubble::before { content: ""; position: absolute; left: -12px; bottom: 26px; width: 20px; height: 20px; background: #f6eedc; border-left: 2px solid #2a2418; border-bottom: 2px solid #2a2418; transform: rotate(45deg); }
  .count { font-size: var(--fs-small); font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: #7a6a4c; }
  h2 { margin: 0; font: 600 22px/1.2 Fraunces, Georgia, serif; font-variation-settings: "SOFT" 100; }
  p { margin: 0; font-size: var(--fs-body); line-height: 1.45; }
  .row { display: flex; gap: 8px; align-items: center; margin-top: 8px; }
  .btn { height: 40px; padding: 0 20px; border-radius: 999px; border: 0; background: #4f6b3a; color: #f6eedc; font: 600 var(--fs-body) Figtree, sans-serif; cursor: pointer; box-shadow: 0 3px 0 #2b3b20; }
  .btn:hover { background: #5a7942; }
  .ghost { height: 40px; padding: 0 16px; border-radius: 999px; border: 1.5px solid rgba(42, 36, 24, 0.35); background: transparent; color: #2a2418; font: 600 14px Figtree, sans-serif; cursor: pointer; }
  .skip { margin-left: auto; padding: 4px; border: 0; background: none; color: #6a5a40; font: 600 var(--fs-small) Figtree, sans-serif; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
  .btn:focus-visible, .ghost:focus-visible, .skip:focus-visible { outline: 3px solid #e3b341; outline-offset: 2px; }
  @media (prefers-reduced-motion: reduce) { .say, .ring { animation: none; } .hole, .ring { transition: none; } }
</style>
