<script lang="ts">
  // One quiet line in Home's corner once there's a lot in the garden and no copy of it anywhere else
  // (lib/backupDue.ts). It gives way to other news.
  import { store } from "../../game/store.svelte";
  import { backupDue } from "../../lib/backupDue";
  import { updater } from "../../lib/updater.svelte";
  let { onopen }: { onopen?: () => void } = $props();
  const due = $derived(backupDue(store.data.rounds, store.backedUpAt, store.backupLaterAt));
  const busy = $derived((!!store.game.moved && !store.data.seen.moved) || !!updater.fresh || (updater.s.kind === "ready" && updater.later !== updater.s.version));
</script>

{#if due && !busy}
  <section class="line" aria-label="Backup">
    <span>{due === "old" ? "Your backup is getting old" : "Your garden is only on this PC"}</span>
    <button type="button" class="link" onclick={() => onopen?.()}>{due === "old" ? "Make a new one" : "Back it up"}</button>
    <button type="button" class="x" aria-label="Later" title="Later" onclick={() => store.backupLater()}><svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8"></path></svg></button>
  </section>
{/if}

<style>
  .line { display: flex; align-items: center; gap: 12px; height: 40px; padding: 0 6px 0 16px; border: 1px solid var(--paper-edge); border-radius: var(--r-pill); background: var(--grain), var(--paper-panel); color: var(--ink-on-panel); font: 500 var(--fs-body) var(--font-body); white-space: nowrap; }
  .link { padding: 0; border: 0; background: none; color: inherit; font: 600 var(--fs-body) var(--font-body); cursor: pointer; text-decoration: underline; text-decoration-color: rgba(244, 236, 218, 0.4); text-underline-offset: 3px; }
  .x { display: grid; place-items: center; width: 28px; height: 28px; margin-left: -6px; padding: 0; border: 0; border-radius: 50%; background: none; color: var(--ink-soft); cursor: pointer; }
  .x:hover { background: var(--hover-on-panel); color: var(--ink-on-panel); }
  .x svg { stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; }
  button:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
</style>
