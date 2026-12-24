<script lang="ts">
  // A normal round is over: about four seconds of petals, what you did, and your plant growing by what the
  // round gave it. It stands where the timer was, needs nothing from you, and any key or press skips it.
  // Then the break begins, with all of its time. Rounds with a pest or something big have an ending of
  // their own instead (moments/moment.ts decides).
  import { onMount } from "svelte";
  import PlantPic from "../garden/PlantPic.svelte";
  import { spoken } from "../ui/say.svelte";
  import type { Ending } from "./look";

  let { E, dark, align, inplace = false, ondone }: { inplace?: boolean; E: Ending; dark: boolean; align: "center" | "left"; ondone: () => void } = $props();

  const LAST_MS = 4000, GROW_MS = 1500;
  const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  // the bar fills first; when it lands the plant hops, and is a size bigger if it grew into its next stage
  let grown = $state(reduced);
  onMount(() => {
    const a = setTimeout(() => (grown = true), GROW_MS), b = setTimeout(ondone, LAST_MS);
    return () => { clearTimeout(a); clearTimeout(b); };
  });
  function key(e: KeyboardEvent) {
    // still holding the key that ended the round, or a key that does nothing on its own
    if (e.repeat || ["Shift", "Control", "Alt", "Meta", "CapsLock"].includes(e.key)) return;
    e.preventDefault();
    ondone();
  }

  const COLOURS = [["#eaa0ab", "#b96474"], ["#f3cf6b", "#b98a2c"], ["#f8efdb", "#b9a67f"], ["#bfa3da", "#8063a3"], ["#a6c96a", "#6a8d3c"]];
  const PETALS = Array.from({ length: 30 }, (_, i) => ({
    x: (i * 37 + 4) % 100, size: 15 + ((i * 7) % 10), delay: ((i * 53) % 17) * 55, time: 2300 + ((i * 29) % 8) * 100,
    drift: ((i * 41) % 140) - 70, turn: 240 + ((i * 61) % 300), c: COLOURS[i % 5],
  }));
</script>

<svelte:window onkeydown={key} onpointerdown={(e) => { if (e.button === 0 && !(e.target as Element | null)?.closest?.("button")) ondone(); }} />

{#if !reduced}
  <div class="petals" aria-hidden="true">
    {#each PETALS as p}<svg viewBox="-12 -9 24 18" width={p.size} height={p.size * 0.75} style="left: {p.x}%; --drift: {p.drift}px; --turn: {p.turn}deg; animation-delay: {p.delay}ms; animation-duration: {p.time}ms"><path d="M-11 1C-8 -7 3 -9 11 -3C8 6 -3 9 -11 1Z" fill={p.c[0]} stroke={p.c[1]} stroke-width="1.4" stroke-linejoin="round" /><path d="M-8 1C-3 1 3 0 7 -2" fill="none" stroke={p.c[1]} stroke-width="1" stroke-linecap="round" opacity="0.6" /></svg>{/each}
  </div>
{/if}

<div class="end {align}" class:dark use:spoken={[E.title, ...E.parts, E.grew].filter(Boolean).join(". ")}>
  <h2>{E.title}</h2>
  <p>{E.parts.join(" · ")}</p>
  {#if E.plant}
    {#if !inplace}<div class="plant" class:grown><PlantPic plant={{ species: E.plant.species }} stage={grown ? E.plant.stageTo : E.plant.stageFrom} size={200} close /></div>{/if}
    <div class="bar" aria-hidden="true"><span style="width: {E.plant.to * 100}%; --from: {E.plant.to > 0 ? E.plant.from / E.plant.to : 0}"></span></div>
  {/if}
  {#if E.grew}<p class="grew">{E.grew}</p>{/if}
</div>

<style>
  .end { --ink: #f1e7d2; --halo: 24 18 12; display: flex; flex-direction: column; align-items: center; color: var(--ink); text-shadow: 0 1px 2px rgb(var(--halo) / 0.4), 0 0 18px rgb(var(--halo) / 0.32), 0 0 44px rgb(var(--halo) / 0.24); animation: arrive 420ms var(--ease-spring) both; }
  .end.dark { --ink: #1e1a14; --halo: 246 238 220; }
  .end.left { align-items: flex-start; }
  h2 { margin: 22px 0 0; font: 600 var(--fs-display)/1.1 var(--font-display); font-variation-settings: "SOFT" 100; font-variant-numeric: lining-nums; letter-spacing: -0.01em; text-wrap: balance; }
  p { margin: 10px 0 0; font: 600 var(--fs-title) var(--font-body); }
  .plant { margin-top: 10px; transform-origin: 50% 90%; }
  .plant.grown { animation: hop 620ms 2 both; }
  .bar { width: 280px; height: 14px; margin-top: 12px; border-radius: 999px; border: 2px solid var(--ink); background: rgb(var(--halo) / 0.4); overflow: hidden; }
  .bar > span { display: block; height: 100%; border-radius: 999px; background: #6f9f45; transform-origin: 0 50%; animation: fill 1000ms 500ms cubic-bezier(0.3, 0, 0.2, 1) backwards; }
  p.grew { margin-top: 8px; font-size: var(--fs-lead); }

  .petals { position: fixed; inset: 0; pointer-events: none; }
  .petals svg { position: absolute; top: -30px; animation: fall linear both; }
  @keyframes fall {
    0% { opacity: 1; transform: translate(0, 0) rotate(0); }
    30% { transform: translate(var(--drift), 250px) rotate(calc(var(--turn) * 0.3)); }
    65% { transform: translate(calc(var(--drift) * -0.4), 540px) rotate(calc(var(--turn) * 0.7)); }
    85% { opacity: 1; }
    100% { opacity: 0; transform: translate(calc(var(--drift) * 0.7), 830px) rotate(var(--turn)); }
  }
  @keyframes arrive { from { opacity: 0; transform: translateY(14px) scale(0.96); } }
  @keyframes fill { from { transform: scaleX(var(--from)); } }
  @keyframes hop { 0%, 100% { transform: none; } 18% { transform: scale(1.08, 0.88); } 45% { transform: translateY(-16px) scale(0.96, 1.08); } 74% { transform: scale(1.06, 0.93); } }
  @media (prefers-reduced-motion: reduce) { .end, .plant, .bar > span { animation: none !important; } }
</style>
