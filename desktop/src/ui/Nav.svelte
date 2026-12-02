<script lang="ts" module>
  export type Tab = "home" | "garden" | "hero" | "map" | "stats" | "settings";
</script>

<script lang="ts">
  // The top-right pill on every main screen, in the style of the Garden window mockup.
  let { current, onnav, glass = "rgba(30,26,20,0.32)" }: { current: Tab; onnav: (t: Tab) => void; glass?: string } = $props();
  const TABS: { key: Tab; label: string; icon: string }[] = [
    { key: "home", label: "Home", icon: '<path d="M4 11.5 12 5l8 6.5"/><path d="M6 10v9h12v-9"/><path d="M10 19v-5h4v5"/>' },
    { key: "garden", label: "Garden", icon: '<path d="M5 19c0-8 5-13 14-14 0 9-5 14-13 14"/><path d="M5 19l7-7"/>' },
    { key: "hero", label: "Hero", icon: '<circle cx="12" cy="7.5" r="3.5"/><path d="M5 20c0-4 3.1-7 7-7s7 3 7 7"/>' },
    { key: "map", label: "Map", icon: '<path d="M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>' },
    { key: "stats", label: "Stats", icon: '<path d="M4 20V11M10 20V5M16 20v-6M21 20H3"/>' },
    { key: "settings", label: "Settings", icon: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>' },
  ];
</script>

<nav aria-label="Main" class="nav" style="background: {glass}">
  {#each TABS as t (t.key)}
    <button type="button" class="tab" class:on={current === t.key} aria-current={current === t.key ? "page" : undefined} onclick={() => onnav(t.key)}>
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">{@html t.icon}</svg>
      {t.label}
    </button>
  {/each}
</nav>

<style>
  .nav { display: flex; gap: 4px; padding: 5px; border-radius: 999px; backdrop-filter: blur(14px) saturate(1.15); -webkit-backdrop-filter: blur(14px) saturate(1.15); border: 1px solid rgba(241, 231, 210, 0.22); }
  .tab { display: flex; gap: 7px; align-items: center; height: 40px; padding: 0 14px; border: 0; border-radius: 999px; background: transparent; color: #f1e7d2; font: 600 15px Figtree, "Segoe UI", sans-serif; cursor: pointer; transition: background-color 140ms, color 140ms; }
  .tab:hover { background: rgba(241, 231, 210, 0.16); }
  .tab.on { background: #f1e7d2; color: #1e1a14; }
  .tab:focus-visible { outline: 3px solid #e3b341; outline-offset: 2px; }
  @media (prefers-reduced-motion: reduce) { .tab { transition: none; } }
</style>
