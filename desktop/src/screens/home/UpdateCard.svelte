<script lang="ts">
  // Home's update card, in the right column: "Update ready" with what's new and one button to
  // install it, or, the first time a new version opens, what changed. Nothing otherwise.
  import { updater, installUpdate, dismissFresh } from "../../lib/updater.svelte";
  let { onmore }: { onmore?: () => void } = $props();
  const s = $derived(updater.s);
  const ready = $derived(s.kind === "ready" && updater.later !== s.version ? s : null);
  const SHOWN = 3;
</script>

{#if updater.fresh}
  <section class="panel up" aria-labelledby="up-fresh">
    <span class="eyebrow ok">Updated</span>
    <h2 id="up-fresh">You're on Study Shrub {updater.fresh.version}</h2>
    {#if updater.fresh.notes.length}
      <ul>{#each updater.fresh.notes.slice(0, SHOWN) as n}<li>{n}</li>{/each}</ul>
      {#if updater.fresh.notes.length > SHOWN}<button type="button" class="link" onclick={() => onmore?.()}>All {updater.fresh.notes.length} changes</button>{/if}
    {/if}
    <div class="acts"><button type="button" class="chip-btn" onclick={dismissFresh}>Got it</button></div>
  </section>
{:else if ready}
  <section class="panel up ready" aria-labelledby="up-ready">
    <span class="eyebrow gold">Update ready</span>
    <h2 id="up-ready">Study Shrub {ready.version}</h2>
    {#if ready.notes?.length}
      <ul>{#each ready.notes.slice(0, SHOWN) as n}<li>{n}</li>{/each}</ul>
      {#if ready.notes.length > SHOWN}<button type="button" class="link" onclick={() => onmore?.()}>All {ready.notes.length} changes</button>{/if}
    {/if}
    <p>Takes a few seconds. Your garden and rounds stay as they are.</p>
    <div class="acts">
      <button type="button" class="chip-btn" disabled={ready.fake} title={ready.fake ? "Test card: nothing was downloaded" : undefined} onclick={installUpdate}>Restart to update</button>
      <button type="button" class="ghost-btn" onclick={() => (updater.later = ready.version)}>Later</button>
    </div>
  </section>
{/if}

<style>
  /* short of room, the notes give way first (they scroll), then the cards above; the buttons never do */
  .up { flex: 0 1000 auto; min-height: 150px; display: flex; flex-direction: column; gap: 8px; padding: 16px 18px; animation: rise 320ms var(--ease-out); }
  .up.ready { min-height: 200px; }
  .up:has(.link) { min-height: 210px; }
  .up.ready:has(.link) { min-height: 260px; }
  .eyebrow { font-size: var(--fs-small); font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--ink-soft); }
  .eyebrow.ok { color: #b8d48a; }
  .eyebrow.gold { color: #f2d98a; }
  h2 { margin: 0; font: 600 var(--fs-lead)/1.25 var(--font-display); font-variation-settings: "SOFT" 100; font-variant-numeric: lining-nums; }
  .up > :not(ul) { flex: none; }
  ul { min-height: 0; overflow-y: auto; scrollbar-width: thin; scrollbar-color: rgba(241, 231, 210, 0.3) transparent; margin: 0; padding: 0 0 0 18px; display: flex; flex-direction: column; gap: 4px; font-size: var(--fs-small); line-height: 1.4; }
  ul:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; border-radius: 4px; }
  li::marker { color: var(--leaf); }
  p { margin: 0; font-size: var(--fs-small); line-height: 1.45; color: var(--ink-soft); }
  .acts { display: flex; gap: 8px; margin-top: 4px; }
  .acts .chip-btn, .acts .ghost-btn { height: 36px; font-size: var(--fs-body); }
  .chip-btn:disabled { opacity: 0.55; cursor: default; }
  .link { align-self: flex-start; padding: 0; border: 0; background: none; color: #f2d98a; font: 600 var(--fs-small) var(--font-body); cursor: pointer; text-decoration: underline; text-underline-offset: 3px; }
  .link:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; border-radius: 4px; }
  @keyframes rise { from { opacity: 0; transform: translateY(6px); } }
  @media (prefers-reduced-motion: reduce) { .up { animation: none; } }
</style>
