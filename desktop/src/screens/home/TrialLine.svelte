<script lang="ts">
  // During the free trial, a quiet line over the version says how much of it is left. Nothing else on Home
  // changes, and it's gone once there's a licence.
  import { leftWords, licence } from "../../lib/licence.svelte";
  let { onopen }: { onopen?: () => void } = $props();
  const s = $derived(licence.s);
</script>

{#if s.state === "trial"}
  <button type="button" class="t" onclick={() => onopen?.()}>Free trial: {leftWords(s.left).toLowerCase()}</button>
{:else if s.state === "ended"}
  <button type="button" class="t" onclick={() => (licence.asking = true)}>{s.stopped ? "Your licence has ended" : "Your free trial is over"}</button>
{/if}

<style>
  .t { height: 32px; margin-bottom: -6px; padding: 0 14px; border: 1px solid var(--paper-edge); border-radius: var(--r-pill); background: var(--paper-panel); color: var(--ink-on-panel); font: 600 var(--fs-small) var(--font-body); font-variant-numeric: tabular-nums; cursor: pointer; }
  .t:hover { background-image: linear-gradient(var(--hover-on-panel), var(--hover-on-panel)); }
  .t:focus-visible { outline: 3px solid var(--focus-sky); outline-offset: 2px; }
</style>
