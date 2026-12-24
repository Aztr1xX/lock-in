<script lang="ts">
  // The version you're on, small in Home's bottom-right corner. When a new one is waiting, or has just been
  // put in, the same line says so. What's new, in full, is in Settings > Updates.
  import { updater, installUpdate, dismissFresh } from "../../lib/updater.svelte";
  let { onopen }: { onopen?: () => void } = $props();
  const s = $derived(updater.s);
  const ready = $derived(s.kind === "ready" && updater.later !== s.version ? s : null);
</script>

{#snippet close(label: string, go: () => void)}
  <button type="button" class="x" aria-label={label} title={label} onclick={go}><svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8"></path></svg></button>
{/snippet}

{#if updater.fresh}
  <section class="line" aria-label="Updated">
    <span>Updated to {updater.fresh.version}</span>
    <button type="button" class="link" onclick={() => { dismissFresh(); onopen?.(); }}>See what's new</button>
    {@render close("Close", dismissFresh)}
  </section>
{:else if ready}
  <section class="line" aria-label="Update ready">
    <button type="button" class="link" onclick={() => onopen?.()}>{ready.version} is ready</button>
    <button type="button" class="go" disabled={ready.fake} title={ready.fake ? "Test card: nothing was downloaded" : "Takes a few seconds. Your garden and rounds stay as they are."} onclick={installUpdate}>Restart to update</button>
    {@render close("Later", () => (updater.later = ready.version))}
  </section>
{:else if updater.current}
  <button type="button" class="v rd-ink" onclick={() => onopen?.()} aria-label="Study Shrub {updater.current}{s.kind === 'downloading' ? `, getting ${s.version}` : s.kind === 'ready' ? `, ${s.version} is ready` : ''}. Open Updates">
    {updater.current}{s.kind === "downloading" ? `, getting ${s.version}` : s.kind === "ready" ? `, ${s.version} is ready` : ""}</button>
{/if}

<style>
  .line { display: flex; align-items: center; gap: 12px; height: 40px; padding: 0 6px 0 16px; border: 1px solid var(--paper-edge); border-radius: var(--r-pill); background: var(--grain), var(--paper-panel); color: var(--ink-on-panel); font: 500 var(--fs-body) var(--font-body); white-space: nowrap; }
  .link, .v { padding: 0; border: 0; background: none; color: inherit; font: 600 var(--fs-body) var(--font-body); cursor: pointer; }
  .link { text-decoration: underline; text-decoration-color: rgba(244, 236, 218, 0.4); text-underline-offset: 3px; }
  .v { padding: 4px 6px; border-radius: 8px; font: 500 var(--fs-small) var(--font-body); font-variant-numeric: tabular-nums; color: #f4ecda; --halo: 24 18 12; }
  .v:hover { text-decoration: underline; text-underline-offset: 3px; }
  .go { height: 30px; padding: 0 14px; border: 0; border-radius: var(--r-pill); background: var(--chip); color: var(--chip-ink); font: 600 var(--fs-small) var(--font-body); cursor: pointer; }
  .go:disabled { opacity: 0.6; cursor: default; }
  .x { display: grid; place-items: center; width: 28px; height: 28px; margin-left: -6px; padding: 0; border: 0; border-radius: 50%; background: none; color: var(--ink-soft); cursor: pointer; }
  .x:hover { background: var(--hover-on-panel); color: var(--ink-on-panel); }
  .x svg { stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; }
  .v:focus-visible { outline-color: var(--focus-sky) !important; }
  button:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
</style>
