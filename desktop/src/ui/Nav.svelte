<script lang="ts" module>
  export type Tab = "home" | "garden" | "hero" | "map" | "stats" | "settings";
</script>

<script lang="ts">
  // The tab bar on every main screen: icons only, with the name in a small label on hover or
  // keyboard focus. The open tab sits on a cream paper chip.
  import { updater } from "../lib/updater.svelte";
  let { current, onnav }: { current: Tab; onnav: (t: Tab) => void } = $props();
  const TABS: { key: Tab; label: string; icon: string }[] = [
    { key: "home", label: "Home", icon: '<path d="M4 11.5 12 5l8 6.5"/><path d="M6 10v9h12v-9"/><path d="M10 19v-5h4v5"/>' },
    { key: "garden", label: "Garden", icon: '<path d="M5 19c0-8 5-13 14-14 0 9-5 14-13 14"/><path d="M5 19l7-7"/>' },
    { key: "hero", label: "Hero", icon: '<circle cx="12" cy="7.5" r="3.5"/><path d="M5 20c0-4 3.1-7 7-7s7 3 7 7"/>' },
    { key: "map", label: "Map", icon: '<path d="M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>' },
    { key: "stats", label: "Stats", icon: '<path d="M4 20V11M10 20V5M16 20v-6M21 20H3"/>' },
    { key: "settings", label: "Settings", icon: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>' },
  ];
</script>

<nav aria-label="Main" class="nav">
  {#each TABS as t (t.key)}
    {@const dot = t.key === "settings" && updater.s.kind === "ready"}
    <button type="button" class="tab" class:on={current === t.key} aria-label={dot ? `${t.label}, update ready` : t.label} aria-current={current === t.key ? "page" : undefined} onclick={() => onnav(t.key)}>
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">{@html t.icon}</svg>
      {#if dot}<i class="dot" aria-hidden="true"></i>{/if}
      <span class="tip" aria-hidden="true">{dot ? `${t.label}: update ready` : t.label}</span>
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
  .tip { position: absolute; top: calc(100% + 8px); left: 50%; transform: translate(-50%, -4px); padding: 4px 10px; border-radius: var(--r-pill); background: var(--chip); color: var(--chip-ink); font: 600 var(--fs-small) Figtree, "Segoe UI", sans-serif; white-space: nowrap; pointer-events: none; opacity: 0; transition: opacity 120ms, transform 160ms var(--ease-out); box-shadow: 0 2px 0 var(--chip-shadow); z-index: 5; }
  .tab:hover .tip, .tab:focus-visible .tip { opacity: 1; transform: translate(-50%, 0); transition-delay: 250ms; }
  @media (prefers-reduced-motion: reduce) { .tab, .tip { transition: none; } }
</style>
