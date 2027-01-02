<script lang="ts">
  // Hold to end the round. Holding builds up: an outline traces round the button, it fills and
  // grows, starts to tremble, and the edges of the screen dim. Let go early and it all eases back.
  // Hold to the end and it lets go of all that, quietly: ending early isn't something to celebrate.
  // Not everyone can hold a button down, and a screen reader only clicks: a short press asks for a second one instead.
  import { onDestroy } from "svelte";
  import { say } from "../ui/say.svelte";

  let { label = "Hold to end", onend }: { label?: string; onend?: () => void } = $props();

  const HOLD_MS = 1600;
  const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  let p = $state(0); // 0 to 1
  let holding = $state(false);
  let done = $state(false);
  let raf = 0;
  let last = 0;
  let endT = 0;
  let since = 0; // when this press began
  let armed = $state(false); // pressed once
  let armedAt = 0, armedT = 0;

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
    since = performance.now();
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
  /** Let go: a short press counts as the first or second of two. */
  function release() {
    const short = holding && performance.now() - since < 400;
    stop();
    if (short) tap();
  }
  function tap() {
    if (done) return;
    const now = performance.now();
    if (!armed) {
      armed = true;
      armedAt = now;
      armedT = window.setTimeout(() => (armed = false), 5000);
      say("Press again to end the round.");
    } else if (now - armedAt > 500) finish(); // a double click is still one slip
  }
  function finish() {
    armed = false;
    clearTimeout(armedT);
    holding = false;
    done = true;
    p = 1;
    endT = window.setTimeout(() => onend?.(), reduced ? 120 : 260);
  }
  function key(e: KeyboardEvent) {
    if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); start(); }
  }
  function keyUp(e: KeyboardEvent) {
    if (e.key === " " || e.key === "Enter") { e.preventDefault(); release(); }
  }
  onDestroy(() => { cancelAnimationFrame(raf); clearTimeout(endT); clearTimeout(armedT); });

  // the build-up: eased so most of the drama comes near the end
  const e = $derived(p * p);
  const shake = $derived(reduced || done ? 0 : Math.sin(performance.now() / 18 + p * 40) * e * 2.2);
  const scale = $derived(reduced ? 1 : done ? 1 : 1 + e * 0.07);
  const text = $derived(done ? "Round ended" : p > 0.72 ? "Almost…" : holding ? "Keep holding" : armed ? "Press again" : label);
  // outline of the pill, traced as it fills (the button is about 150 x 40)
  const PERIM = 2 * (150 - 40) + Math.PI * 40;
</script>

<div class="vignette" class:done style="opacity: {done ? 0 : e * 0.95}" aria-hidden="true"></div>

<span class="wrap">
  <button type="button" class="hold" class:done class:holding
    onpointerdown={(ev) => { if (ev.button === 0) start(); }} onpointerup={release} onpointerleave={stop} onpointercancel={stop}
    onkeydown={key} onkeyup={keyUp} onblur={stop} onclick={(ev) => { if (ev.detail === 0) tap(); }}
    aria-label="{armed ? 'Press again to end' : label}. Hold for about 2 seconds, or press twice"
    style="transform: translateX({shake}px) scale({scale})">
    <span class="fill" style="transform: scaleX({e})"></span>
    <svg class="trace" viewBox="0 0 150 40" preserveAspectRatio="none" aria-hidden="true">
      <rect x="1" y="1" width="148" height="38" rx="11" pathLength={PERIM} style="stroke-dasharray: {PERIM}; stroke-dashoffset: {PERIM * (1 - p)}" />
    </svg>
    <svg class="icon" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><rect x="2" y="2" width="10" height="10" rx="2" fill="currentColor" /></svg>
    <span class="label">{text}</span>
  </button>
</span>

<style>
  .wrap { position: relative; display: inline-flex; }
  .hold { position: relative; overflow: hidden; display: flex; align-items: center; gap: 8px; height: 40px; min-width: 150px; justify-content: center; padding: 0 18px; border-radius: var(--r-pill); border: 1px solid transparent; background: transparent; color: var(--sky-ink, #f1e7d2); text-shadow: 0 1px 2px rgb(var(--halo, 24 18 12) / 0.4), 0 0 18px rgb(var(--halo, 24 18 12) / 0.32), 0 0 4px rgb(var(--halo, 24 18 12) / calc(var(--halo-k, 0) * 0.5)), 0 0 10px rgb(var(--halo, 24 18 12) / calc(var(--halo-k, 0) * 0.45)); font: 600 var(--fs-body) var(--font-body); cursor: pointer; touch-action: none; user-select: none; will-change: transform; }
  .hold:hover { background: rgb(var(--halo, 24 18 12) / 0.28); }
  .hold.holding, .hold.done { background: var(--paper-panel); color: var(--ink-on-panel); text-shadow: none; }
  .hold:focus-visible { outline: 3px solid var(--focus-sky, #e3b341); outline-offset: 3px; }
  .fill { position: absolute; inset: 0; background: linear-gradient(90deg, rgba(217, 138, 95, 0.45), rgba(232, 160, 180, 0.6)); transform-origin: left center; }
  .trace { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
  .trace rect { fill: none; stroke: #f4d2da; stroke-width: 2.4; stroke-linecap: round; vector-effect: non-scaling-stroke; }
  .icon, .label { position: relative; }
  .hold.done { transition: transform 240ms ease-out; }
  .hold.done .fill, .hold.done .trace { opacity: 0; transition: opacity 240ms ease-out; }
  .vignette { position: fixed; inset: 0; z-index: 5; pointer-events: none; background: radial-gradient(ellipse at 50% 48%, transparent 22%, rgba(10, 8, 6, 0.55) 60%, rgba(10, 8, 6, 0.92) 100%); transition: opacity 120ms linear; }
  .vignette.done { transition: opacity 240ms ease-out; }
</style>
