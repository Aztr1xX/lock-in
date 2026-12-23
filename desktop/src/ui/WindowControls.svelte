<script lang="ts">
  // Minimise, maximise and close, in the app's own pill style. The Windows title bar is hidden
  // (decorations off in tauri.conf.json), so these are the only window buttons. They are on every
  // screen, so this is also where the page hears that the window is closing or the app is quitting.
  import { onMount } from "svelte";
  import { invoke } from "@tauri-apps/api/core";
  import { inTauri, store } from "../game/store.svelte";
  import { run } from "../round/run.svelte";
  import CloseCard from "./CloseCard.svelte";

  let { light = false }: { light?: boolean } = $props();
  let maxed = $state(false);
  type Win = { minimize(): Promise<void>; toggleMaximize(): Promise<void>; close(): Promise<void>; isMaximized(): Promise<boolean>; onResized(f: () => void): Promise<() => void> };
  let win: Win | null = null;

  // The first X explains itself (see CloseCard); after that it just hides the window.
  const TOLD = "studyshrub.close.told";
  let explain = $state(false);
  function told() { try { return localStorage.getItem(TOLD) === "1"; } catch { return true; } }
  function closing() {
    explain = true;
    try { localStorage.setItem(TOLD, "1"); } catch { /* told() already says no need */ }
  }
  /** Notes the round and saves before the app closes. */
  async function quit() {
    run.note();
    await store.flush();
    await invoke("quit");
  }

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
    const offs: (() => void)[] = [];
    import("@tauri-apps/api/event").then(async ({ listen }) => {
      offs.push(await listen("lockin://closing", closing), await listen("lockin://quit", quit));
      if (gone) offs.forEach((f) => f());
      else if (!told()) await invoke("explain_close", { on: true });
    }).catch(() => { /* the X hides the window without a word */ });
    return () => { gone = true; off?.(); offs.forEach((f) => f()); };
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
  {#if explain}<CloseCard onhide={() => { explain = false; void invoke("hide_window"); }} onquit={quit} onclose={() => (explain = false)} />{/if}
</div>

<style>
  .wc { position: relative; display: flex; gap: 1px; padding: 3px; border-radius: var(--r-pill); background: var(--paper-panel); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); border: 1px solid var(--paper-edge); }
  .wc > button { width: 30px; height: 30px; display: grid; place-items: center; border: 0; border-radius: var(--r-pill); background: transparent; color: var(--ink-on-panel); cursor: pointer; transition: background-color var(--t-quick), color var(--t-quick), transform var(--t-quick); }
  .wc > button:hover { background: var(--hover-on-panel); }
  .wc > button:active { transform: scale(0.92); }
  .wc > button.close:hover { background: var(--berry); color: #fff; }
  .wc > button:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
  .wc > button svg { width: 13px; height: 13px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  .light { background: rgba(255, 255, 255, 0.6); border-color: rgba(44, 58, 42, 0.18); }
  .light > button { color: #2c3a2a; }
  .light > button:hover { background: rgba(44, 58, 42, 0.1); }
</style>
