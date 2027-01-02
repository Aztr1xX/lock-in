<script lang="ts" module>
  export type Tab = "home" | "garden" | "hero" | "map" | "stats" | "settings";
</script>

<script lang="ts">
  // The tabs on every main screen: their names, written straight on the sky. Stats, Gardener and Map join
  // once there is something in them. The one you're on has a sprig under it.
  import { updater } from "../lib/updater.svelte";
  import { store } from "../game/store.svelte";
  let { current, onnav }: { current: Tab; onnav: (t: Tab) => void } = $props();
  const TABS: { key: Tab; label: string }[] = [
    { key: "home", label: "Home" },
    { key: "garden", label: "Garden" },
    { key: "hero", label: "Gardener" },
    { key: "map", label: "Map" },
    { key: "stats", label: "Stats" },
    { key: "settings", label: "Settings" },
  ];
  const opened = $derived(store.game.opened);
  const tabs = $derived(TABS.filter((t) => !["hero", "map", "stats"].includes(t.key) || opened.has(t.key as "hero" | "map" | "stats") || t.key === current));
  // a dot says something is waiting in there
  const waiting = (t: Tab) => (t === "settings" && updater.s.kind === "ready" ? "update ready" : t === "hero" && store.game.choice?.ready ? "ability to choose" : "");
</script>

<nav aria-label="Main" class="nav">
  {#each tabs as t (t.key)}
    {@const dot = waiting(t.key)}
    <button type="button" class="tab rd-ink" class:on={current === t.key} aria-label={dot ? `${t.label}, ${dot}` : t.label} title={dot ? dot.charAt(0).toUpperCase() + dot.slice(1) : undefined} aria-current={current === t.key ? "page" : undefined} onclick={() => onnav(t.key)}>
      {t.label}{#if dot}<i class="dot" aria-hidden="true"></i>{/if}
      {#if current === t.key}<svg class="sprig" aria-hidden="true" viewBox="0 0 46 13" width="46" height="13"><path class="stem" d="M2 7C10 3.500 18 10 27 6.500S36 5 38 5.500" pathLength="1" /><path class="leaf" d="M29 6.200C31 0.500 38 -0.500 44 2.200C41.500 7.500 35 9 29 6.200Z" /><path class="leaf two" d="M14 7C12.500 11 8.500 12.500 5 11.800C6 8.500 10 6.500 14 7Z" /></svg>{/if}
    </button>
  {/each}
</nav>

<style>
  .nav { display: flex; gap: 4px; }
  .tab { position: relative; height: 36px; padding: 0 11px; border: 0; border-radius: var(--r-pill); background: transparent; font: 550 var(--fs-body) var(--font-body); white-space: nowrap; cursor: pointer; transition: background-color var(--t-quick); }
  .tab:hover { background: rgb(var(--halo) / 0.28); }
  .tab.on { font-weight: 700; }
  /* the tab you're on has grown a sprig */
  .sprig { position: absolute; left: 50%; bottom: -5px; margin-left: -23px; overflow: visible; pointer-events: none; }
  .stem { fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-dasharray: 1; animation: grow 320ms var(--ease-out) backwards; }
  .leaf { fill: var(--leaf); stroke: var(--ink); stroke-width: 1.4; stroke-linejoin: round; transform-box: fill-box; transform-origin: 0 80%; animation: open 260ms 220ms var(--ease-spring) backwards; }
  .two { transform-origin: 100% 0; animation-delay: 140ms; }
  @keyframes grow { from { stroke-dashoffset: 1; } }
  @keyframes open { from { transform: scale(0); } }
  .dot { position: absolute; top: 6px; right: 3px; width: 8px; height: 8px; border-radius: 50%; background: var(--gold); box-shadow: 0 0 0 1.5px var(--ink); }
  .tab:focus-visible { outline: 3px solid var(--focus-sky); outline-offset: 0; }
  @media (prefers-reduced-motion: reduce) { .tab { transition: none; } .stem, .leaf { animation: none; } }
</style>
