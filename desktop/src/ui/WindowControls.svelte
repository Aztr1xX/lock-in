<script lang="ts">
  // Minimise, maximise and close, in the app's own pill style. The Windows title bar is hidden
  // (decorations off in tauri.conf.json), so these are the only window buttons.
  import { onMount } from "svelte";
  import { inTauri } from "../game/store.svelte";

  let { light = false }: { light?: boolean } = $props();
  let maxed = $state(false);
  type Win = { minimize(): Promise<void>; toggleMaximize(): Promise<void>; close(): Promise<void>; isMaximized(): Promise<boolean>; onResized(f: () => void): Promise<() => void> };
  let win: Win | null = null;

  onMount(() => {
    if (!inTauri) return;
    let off: (() => void) | null = null;
    let gone = false;
    import("@tauri-apps/api/window").then(async ({ getCurrentWindow }) => {
      if (gone) return;
      win = getCurrentWindow() as unknown as Win;
      maxed = await win.isMaximized();
      off = await win.onResized(async () => { if (win) maxed = await win.isMaximized(); });
    });
    return () => { gone = true; off?.(); };
  });
</script>

<div class="wc" class:light role="group" aria-label="Window">
  <button type="button" aria-label="Minimise" title="Minimise" onclick={() => win?.minimize()}>
    <svg aria-hidden="true" viewBox="0 0 16 16"><path d="M3.5 8.5h9" /></svg>
  </button>
  <button type="button" aria-label={maxed ? "Restore" : "Maximise"} title={maxed ? "Restore" : "Maximise"} onclick={() => win?.toggleMaximize()}>
    {#if maxed}
      <svg aria-hidden="true" viewBox="0 0 16 16"><rect x="3.5" y="5.5" width="7" height="7" rx="1.5" /><path d="M6 5.5V4.8c0-.7.6-1.3 1.3-1.3h3.9c.7 0 1.3.6 1.3 1.3v3.9c0 .7-.6 1.3-1.3 1.3h-.7" /></svg>
    {:else}
      <svg aria-hidden="true" viewBox="0 0 16 16"><rect x="3.5" y="3.5" width="9" height="9" rx="2" /></svg>
    {/if}
  </button>
  <button type="button" class="close" aria-label="Close" title="Close" onclick={() => win?.close()}>
    <svg aria-hidden="true" viewBox="0 0 16 16"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7" /></svg>
  </button>
</div>

<style>
  .wc { display: flex; gap: 2px; padding: 5px; border-radius: var(--r-pill); background: rgba(30, 26, 20, 0.32); backdrop-filter: var(--glass-blur); -webkit-backdrop-filter: var(--glass-blur); border: 1px solid rgba(241, 231, 210, 0.22); }
  button { width: 40px; height: 40px; display: grid; place-items: center; border: 0; border-radius: var(--r-pill); background: transparent; color: var(--cream); cursor: pointer; transition: background-color var(--t-quick), color var(--t-quick), transform var(--t-quick); }
  button:hover { background: rgba(241, 231, 210, 0.16); }
  button:active { transform: scale(0.92); }
  button.close:hover { background: var(--berry); color: #fff; }
  button:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
  svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
  .light { background: rgba(255, 255, 255, 0.6); border-color: rgba(44, 58, 42, 0.18); }
  .light button { color: #2c3a2a; }
  .light button:hover { background: rgba(44, 58, 42, 0.1); }
</style>
