<script lang="ts">
  // Covers the app while an update installs. The installer itself runs silently, so this is
  // all the person sees before Study Shrub closes and opens again on the new version.
  import { dialog } from "../ui/dialog";

  let { version, error, onclose }: { version: string; error?: string; onclose: () => void } = $props();
</script>

<div class="veil" role="dialog" aria-modal="true" aria-labelledby="updating-title" aria-live="polite" use:dialog={{ onescape: error ? onclose : undefined }}>
  <div class="card">
    <span class="mark">Study Shrub {version}</span>
    {#if error}
      <h1 id="updating-title">The update didn't install.</h1>
      <p>Study Shrub is still on the version you had, so nothing is lost. Try again in a minute, or download the new version from the releases page.</p>
      <p class="detail">{error}</p>
      <button type="button" class="go" onclick={onclose}>Back to Study Shrub</button>
    {:else}
      <h1 id="updating-title">Updating</h1>
      <div class="bar" aria-hidden="true"><span></span></div>
      <p>Study Shrub will close for a few seconds and open again by itself.</p>
    {/if}
  </div>
</div>

<style>
  .veil { position: fixed; inset: 0; z-index: 60; display: grid; place-items: center; padding: 24px; background: #232b25; animation: fade 0.18s ease-out; }
  .card { width: min(28rem, 100%); text-align: center; }
  .mark { display: inline-block; font-size: var(--fs-small); letter-spacing: 0.14em; text-transform: uppercase; color: var(--leaf); margin-bottom: 24px; font-variant-numeric: tabular-nums; }
  h1 { font: 600 var(--fs-display) / 1.1 var(--font-display); font-variation-settings: "SOFT" 100; margin: 0 0 22px; color: #f4ecda; }
  p { margin: 0 0 8px; color: #ddd5c2; font-size: var(--fs-body); line-height: 1.55; }
  .detail { font-size: var(--fs-small); overflow-wrap: anywhere; }
  .go { height: 44px; margin-top: 18px; padding: 0 22px; border: 0; border-radius: 999px; background: var(--cta); color: #fbf4e4; font-weight: 600; cursor: pointer; }
  .go:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
  .bar { position: relative; height: 3px; width: 160px; margin: 0 auto 22px; background: rgba(241, 231, 210, 0.16); border-radius: 2px; overflow: hidden; }
  .bar span { position: absolute; inset: 0 auto 0 0; width: 40%; background: var(--leaf); border-radius: 2px; animation: slide 1.4s ease-in-out infinite; }
  @keyframes slide { from { transform: translateX(-100%); } to { transform: translateX(250%); } }
  @keyframes fade { from { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) {
    .veil { animation: none; }
    .bar span { animation: none; width: 100%; opacity: 0.5; }
  }
</style>
