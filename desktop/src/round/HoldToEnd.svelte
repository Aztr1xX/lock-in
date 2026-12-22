<script lang="ts">
  // Hold to end the round. Holding builds up: an outline traces round the button, it fills and
  // grows, starts to tremble, and the edges of the screen dim. Let go early and it all eases back.
  // Hold to the end and it pops: a burst of petals and the screen brightens, then the round ends.
  import { onDestroy } from "svelte";

  let { label = "Hold to end", glass = "rgba(30,26,20,0.32)", onend }: { label?: string; glass?: string; onend?: () => void } = $props();

  const HOLD_MS = 1600;
  const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  let p = $state(0); // 0 to 1
  let holding = $state(false);
  let done = $state(false);
  let raf = 0;
  let last = 0;
  let endT = 0;
  let petals = $state<{ id: number; x: number; y: number; r: number; c: string; d: number; s: number }[]>([]);

  const COLORS = ["#E8A0B4", "#F4D2DA", "#F6EEDC", "#9DBB6A", "#E9C25A", "#C58BB0"];

  function frame(t: number) {
    const dt = last ? t - last : 16;
    last = t;
    if (holding) p = Math.min(1, p + dt / HOLD_MS);
    else p = Math.max(0, p - dt / 320); // rewinds in about a third of a second
    if (holding && p >= 1) { finish(); return; }
    if (holding || p > 0) raf = requestAnimationFrame(frame);
    else last = 0;
  }
  function start() {
    if (done || holding) return;
    holding = true;
    cancelAnimationFrame(raf);
    last = 0;
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    if (!holding) return;
    holding = false;
    cancelAnimationFrame(raf);
    last = 0;
    raf = requestAnimationFrame(frame);
  }
  function finish() {
    holding = false;
    done = true;
    p = 1;
    if (!reduced) {
      petals = Array.from({ length: 28 }, (_, i) => {
        const a = (i / 28) * Math.PI * 2 + Math.random() * 0.3;
        const dist = 120 + Math.random() * 160;
        return { id: i, x: Math.cos(a) * dist, y: Math.sin(a) * dist * 0.75 - 30, r: Math.random() * 540 - 270, c: COLORS[i % COLORS.length], d: Math.random() * 120, s: 0.7 + Math.random() * 0.6 };
      });
    }
    // let the pop be seen before the screen moves on
    endT = window.setTimeout(() => onend?.(), reduced ? 150 : 650);
  }
  function key(e: KeyboardEvent) {
    if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); start(); }
  }
  function keyUp(e: KeyboardEvent) {
    if (e.key === " " || e.key === "Enter") { e.preventDefault(); stop(); }
  }
  onDestroy(() => { cancelAnimationFrame(raf); clearTimeout(endT); });

  // the build-up: eased so most of the drama comes near the end
  const e = $derived(p * p);
  const shake = $derived(reduced || done ? 0 : Math.sin(performance.now() / 18 + p * 40) * e * 2.2);
  const scale = $derived(reduced ? 1 : done ? 1 : 1 + e * 0.07);
  const text = $derived(done ? "Round ended" : p > 0.72 ? "Almost..." : holding ? "Keep holding" : label);
  // outline of the pill, traced as it fills (the button is about 150 x 40)
  const PERIM = 2 * (150 - 40) + Math.PI * 40;
</script>

<div class="vignette" class:done style="opacity: {done ? 0 : e * 0.95}" aria-hidden="true"></div>
{#if done && !reduced}<div class="flash" aria-hidden="true"></div>{/if}

<span class="wrap">
  <button type="button" class="hold" class:done class:holding
    onpointerdown={(ev) => { if (ev.button === 0) start(); }} onpointerup={stop} onpointerleave={stop} onpointercancel={stop}
    onkeydown={key} onkeyup={keyUp} onblur={stop}
    aria-label="{label}. Hold for about 2 seconds"
    style="background: {glass}; transform: translateX({shake}px) scale({scale})">
    <span class="fill" style="transform: scaleX({e})"></span>
    <svg class="trace" viewBox="0 0 150 40" preserveAspectRatio="none" aria-hidden="true">
      <rect x="1" y="1" width="148" height="38" rx="19" pathLength={PERIM} style="stroke-dasharray: {PERIM}; stroke-dashoffset: {PERIM * (1 - p)}" />
    </svg>
    <svg class="icon" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><rect x="2" y="2" width="10" height="10" rx="2" fill="currentColor" /></svg>
    <span class="label" aria-live="polite">{text}</span>
  </button>
  {#each petals as pt (pt.id)}
    <span class="petal" aria-hidden="true" style="--x: {pt.x}px; --y: {pt.y}px; --r: {pt.r}deg; --s: {pt.s}; background: {pt.c}; animation-delay: {pt.d}ms"></span>
  {/each}
</span>

<style>
  .wrap { position: relative; display: inline-flex; }
  .hold { position: relative; overflow: hidden; display: flex; align-items: center; gap: 8px; height: 40px; min-width: 150px; justify-content: center; padding: 0 18px; border-radius: 999px; border: 1px solid rgba(241, 231, 210, 0.22); backdrop-filter: blur(14px) saturate(1.15); -webkit-backdrop-filter: blur(14px) saturate(1.15); color: #f1e7d2; font: 600 var(--fs-body) Figtree, sans-serif; cursor: pointer; touch-action: none; user-select: none; will-change: transform; }
  .hold:focus-visible { outline: 3px solid #e3b341; outline-offset: 3px; }
  .fill { position: absolute; inset: 0; background: linear-gradient(90deg, rgba(217, 138, 95, 0.45), rgba(232, 160, 180, 0.6)); transform-origin: left center; }
  .trace { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
  .trace rect { fill: none; stroke: #f4d2da; stroke-width: 2.4; stroke-linecap: round; vector-effect: non-scaling-stroke; }
  .icon, .label { position: relative; }
  .hold.done { animation: pop 420ms cubic-bezier(0.34, 1.56, 0.64, 1); }
  .hold.done .fill { background: rgba(232, 160, 180, 0.75); }
  .vignette { position: fixed; inset: 0; z-index: 5; pointer-events: none; background: radial-gradient(ellipse at 50% 48%, transparent 22%, rgba(10, 8, 6, 0.55) 60%, rgba(10, 8, 6, 0.92) 100%); transition: opacity 120ms linear; }
  .vignette.done { transition: opacity 500ms ease-out; }
  .flash { position: fixed; inset: 0; z-index: 6; pointer-events: none; background: radial-gradient(circle at center, rgba(255, 244, 228, 0.55), rgba(255, 244, 228, 0) 70%); animation: flash 650ms ease-out forwards; }
  .petal { position: absolute; left: 50%; top: 50%; width: 18px; height: 12px; margin: -6px 0 0 -9px; border-radius: 12px 2px 12px 2px; pointer-events: none; opacity: 0; animation: burst 1100ms cubic-bezier(0.15, 0.8, 0.3, 1) forwards; z-index: 7; }
  @keyframes burst {
    0% { opacity: 1; transform: translate(0, 0) rotate(0) scale(0.4); }
    70% { opacity: 1; }
    100% { opacity: 0; transform: translate(var(--x), calc(var(--y) + 40px)) rotate(var(--r)) scale(var(--s)); }
  }
  @keyframes pop { 0% { transform: scale(1.07); } 40% { transform: scale(1.18); } 100% { transform: scale(1); } }
  @keyframes flash { from { opacity: 1; } to { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .hold.done { animation: none; } }
</style>
