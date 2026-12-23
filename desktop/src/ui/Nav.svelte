<script lang="ts" module>
  export type Tab = "home" | "garden" | "hero" | "map" | "stats" | "settings";
</script>

<script lang="ts">
  // The tab bar on every main screen: icons only, with the name in a small label on hover or
  // keyboard focus. Stats, Hero and Map join it once there is something in them. The open tab sits on a cream paper chip.
  import { updater } from "../lib/updater.svelte";
  import { store } from "../game/store.svelte";
  import { TAB_ICONS } from "./icons";
  let { current, onnav }: { current: Tab; onnav: (t: Tab) => void } = $props();
  const TABS: { key: Tab; label: string }[] = [
    { key: "home", label: "Home" },
    { key: "garden", label: "Garden" },
    { key: "hero", label: "Hero" },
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
    <button type="button" class="tab" class:on={current === t.key} aria-label={dot ? `${t.label}, ${dot}` : t.label} aria-current={current === t.key ? "page" : undefined} onclick={() => onnav(t.key)}>
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">{@html TAB_ICONS[t.key]}</svg>
      {#if dot}<i class="dot" aria-hidden="true"></i>{/if}
      <span class="tip" aria-hidden="true">{dot ? `${t.label}: ${dot}` : t.label}</span>
    </button>
  {/each}
</nav>

<style>
  .nav { display: flex; gap: 2px; padding: 4px; border-radius: var(--r-pill); background: var(--paper-panel); border: 1px solid var(--paper-edge); box-shadow: var(--paper-lift); }
  .tab { position: relative; display: grid; place-items: center; width: 40px; height: 40px; border: 0; border-radius: var(--r-pill); background: transparent; color: var(--ink-on-panel); cursor: pointer; transition: background-color var(--t-quick), color var(--t-quick), transform var(--t-quick); }
  .tab:hover { background: var(--hover-on-panel); }
  .tab:active { transform: scale(0.92); }
  .tab.on { background: var(--chip); color: var(--chip-ink); box-shadow: 0 2px 0 var(--chip-shadow); }
  .dot { position: absolute; top: 7px; right: 7px; width: 8px; height: 8px; border-radius: 50%; background: var(--gold); box-shadow: 0 0 0 2px rgba(28, 30, 26, 0.85); }
  .tab:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
  /* hangs off the bar and ends above the panels, which start 14 px below it */
  .tip { position: absolute; top: calc(100% - 2px); left: 50%; transform: translate(-50%, -4px); padding: 0 10px; border-radius: var(--r-pill); background: var(--chip); color: var(--chip-ink); font: 600 var(--fs-small) Figtree, "Segoe UI", sans-serif; line-height: 19px; white-space: nowrap; pointer-events: none; opacity: 0; transition: opacity 120ms, transform 160ms var(--ease-out); box-shadow: 0 2px 0 var(--chip-shadow); z-index: 5; }
  .tab:hover .tip, .tab:focus-visible .tip { opacity: 1; transform: translate(-50%, 0); transition-delay: 250ms; }
  @media (prefers-reduced-motion: reduce) { .tab, .tip { transition: none; } }
</style>
