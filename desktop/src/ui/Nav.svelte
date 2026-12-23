<script lang="ts" module>
  export type Tab = "home" | "garden" | "hero" | "map" | "stats" | "settings";
</script>

<script lang="ts">
  // The tab bar on every main screen: icons only, with the name in a small label on hover or
  // keyboard focus, or always under the icon if that's how you like it (Settings > Focus screen). Stats, Hero and Map join it once there is something in them. The open tab sits on a green chip.
  import { updater } from "../lib/updater.svelte";
  import { store } from "../game/store.svelte";
  import { TAB_ICONS } from "./icons";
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
  const named = $derived(store.data.settings.tabNames);
  const tabs = $derived(TABS.filter((t) => !["hero", "map", "stats"].includes(t.key) || opened.has(t.key as "hero" | "map" | "stats") || t.key === current));
  // a dot says something is waiting in there
  const waiting = (t: Tab) => (t === "settings" && updater.s.kind === "ready" ? "update ready" : t === "hero" && store.game.choice?.ready ? "ability to choose" : "");
</script>

<nav aria-label="Main" class="nav" class:named>
  {#each tabs as t (t.key)}
    {@const dot = waiting(t.key)}
    <button type="button" class="tab" class:on={current === t.key} aria-label={dot ? `${t.label}, ${dot}` : t.label} aria-current={current === t.key ? "page" : undefined} onclick={() => onnav(t.key)}>
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">{@html TAB_ICONS[t.key]}</svg>
      {#if dot}<i class="dot" aria-hidden="true"></i>{/if}
      {#if named}<span class="name" aria-hidden="true">{t.label}</span>{/if}
      {#if !named || dot}<span class="tip" aria-hidden="true">{named ? dot : dot ? `${t.label}: ${dot}` : t.label}</span>{/if}
    </button>
  {/each}
</nav>

<style>
  .nav { display: flex; gap: 2px; padding: 4px; border-radius: var(--r-pill); background: var(--paper-panel); border: 1px solid var(--paper-edge); box-shadow: var(--paper-lift); }
  .tab { position: relative; display: grid; place-items: center; width: 40px; height: 40px; border: 0; border-radius: var(--r-pill); background: transparent; color: var(--ink-on-panel); cursor: pointer; transition: background-color var(--t-quick), color var(--t-quick), transform var(--t-quick); }
  .tab:hover { background: var(--hover-on-panel); }
  .tab:active { transform: scale(0.92); }
  .tab.on { background: var(--chip); color: var(--chip-ink); box-shadow: 0 2px 0 var(--chip-shadow); }
  /* the bar grows up as much as down, so it stays clear of the panels under it */
  .named { margin-top: -8px; }
  .named .tab { grid-auto-rows: auto; align-content: center; gap: 2px; width: auto; min-width: 58px; height: 50px; padding: 0 10px; border-radius: 22px; }
  .named.nav { border-radius: 27px; }
  .name { font: 600 var(--fs-small)/1.2 var(--font-body); }
  .named .dot { right: calc(50% - 15px); }
  .dot { position: absolute; top: 7px; right: 7px; width: 8px; height: 8px; border-radius: 50%; background: var(--gold); box-shadow: 0 0 0 2px rgba(28, 30, 26, 0.85); }
  .tab:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
  /* small enough to hang in the gap between the bar and the panels, which start 14 px below it */
  .tip { position: absolute; top: calc(100% + 1px); left: 50%; transform: translate(-50%, -4px); padding: 0 8px; border-radius: 6px; background: var(--pop); color: var(--ink-on-panel); font: 600 var(--fs-small) var(--font-body); line-height: 16px; white-space: nowrap; pointer-events: none; opacity: 0; transition: opacity 120ms, transform 160ms var(--ease-out); z-index: 5; }
  .tab:hover .tip, .tab:focus-visible .tip { opacity: 1; transform: translate(-50%, 0); transition-delay: 250ms; }
  @media (prefers-reduced-motion: reduce) { .tab, .tip { transition: none; } }
</style>
