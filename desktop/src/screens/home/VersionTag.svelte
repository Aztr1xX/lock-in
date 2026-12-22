<script lang="ts">
  // The version you're on, small in Home's bottom-right corner. It also says when a newer one is
  // downloading or waiting, and opens Settings > Updates.
  import { updater } from "../../lib/updater.svelte";
  let { onopen }: { onopen?: () => void } = $props();
  const s = $derived(updater.s);
  const extra = $derived(
    s.kind === "downloading" ? `Getting ${s.version}… ${Math.round(s.pct * 100)}%`
    : s.kind === "ready" ? `${s.version} ready` : "");
</script>

{#if updater.current}
  <button type="button" class="tag" class:has={s.kind === "ready"} onclick={() => onopen?.()} aria-label="Study Shrub {updater.current}{extra ? `, ${extra}` : ''}. Open Updates">
    <span class="v">v{updater.current}</span>
    {#if extra}<span class="sep" aria-hidden="true"></span><span class="x">{#if s.kind === "ready"}<i class="dot" aria-hidden="true"></i>{/if}{extra}</span>{/if}
  </button>
{/if}

<style>
  .tag { display: inline-flex; align-items: center; gap: 8px; height: 26px; padding: 0 11px; border-radius: var(--r-pill); border: 1px solid var(--paper-edge); background: var(--grain), var(--paper-panel); color: var(--ink-soft); font: 600 var(--fs-small) var(--font-body); font-variant-numeric: tabular-nums; letter-spacing: 0.02em; cursor: pointer; opacity: 0.8; transition: opacity var(--t-quick), background-color var(--t-quick); }
  .tag:hover, .tag.has { opacity: 1; }
  .tag:hover { color: var(--ink-on-panel); }
  .tag:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; opacity: 1; }
  .sep { width: 1px; height: 12px; background: var(--paper-edge); }
  .x { display: inline-flex; align-items: center; gap: 6px; color: var(--ink-on-panel); }
  .dot { width: 7px; height: 7px; border-radius: 50%; background: var(--gold); }
</style>
