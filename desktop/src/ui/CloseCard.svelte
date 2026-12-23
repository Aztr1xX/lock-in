<script lang="ts">
  // Shown once, under the X, the first time someone closes the window: the app stays by the clock,
  // a round carries on, and this is how to really quit. Closing it any other way than its buttons
  // leaves the window open, and from then on the X simply hides it.
  import icon from "../assets/icon.png";
  import { run } from "../round/run.svelte";
  import { dialog } from "./dialog";

  let { onhide, onquit, onclose }: { onhide: () => void; onquit: () => void; onclose: () => void } = $props();
  let card: HTMLElement;

  const now = $derived(run.phase === "focus" ? "round" : run.phase === "break" ? "break" : null);
</script>

<svelte:window onpointerdown={(e) => { if (!card.contains(e.target as Node)) onclose(); }} />

<div class="card" role="dialog" aria-labelledby="cc-title" aria-describedby="cc-text" tabindex="-1" bind:this={card} use:dialog={{ onescape: onclose }}>
  <h2 id="cc-title">{now ? `Your ${now} keeps going` : "Study Shrub stays open"}</h2>
  <div id="cc-text">
    <p>The X only hides the window. Open it again from this icon by the clock. It may be behind the small arrow.</p>
    <div class="tray" aria-hidden="true">
      <svg viewBox="0 0 16 16"><path d="M4 10l4-4 4 4" /></svg><img src={icon} alt="" /><span>{new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
    </div>
    <p>To close it for good, right-click the icon and choose <b>Quit Study Shrub</b>.</p>
  </div>
  <div class="acts">
    <button type="button" class="go" data-autofocus onclick={onhide}>Hide the window</button>
    {#if !now}<button type="button" class="quit" onclick={onquit}>Quit instead</button>{/if}
  </div>
</div>

<style>
  .card { position: absolute; top: calc(100% + 14px); right: -10px; width: 348px; box-sizing: border-box; padding: 16px 20px 18px; border: 1px solid var(--bubble-edge); border-radius: 20px; background: var(--bubble); color: var(--ink-on-panel); font: var(--fs-body)/1.45 var(--font-body); text-align: left; cursor: default; animation: in 220ms var(--ease-out) both; }
  /* points at the X */
  .card::before { content: ""; position: absolute; top: -10px; right: 21px; width: 18px; height: 18px; background: inherit; border: solid var(--bubble-edge); border-width: 1px 0 0 1px; transform: rotate(45deg); }
  @keyframes in { from { opacity: 0; translate: 0 -6px; } }
  h2 { margin: 0 0 6px; font: 600 var(--fs-title)/1.2 var(--font-display); font-variation-settings: "SOFT" 100; }
  p { margin: 0; }
  .tray { display: flex; align-items: center; justify-content: flex-end; gap: 10px; height: 40px; margin: 10px 0; padding: 0 14px; border-radius: 10px; background: rgba(12, 10, 8, 0.45); color: inherit; font-size: var(--fs-small); font-variant-numeric: tabular-nums; }
  .tray svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
  .tray img { width: 22px; height: 22px; }
  .acts { display: flex; align-items: center; gap: 8px; margin-top: 14px; }
  button { height: 40px; padding: 0 20px; border: 0; border-radius: var(--r-pill); font: 600 var(--fs-body) var(--font-body); cursor: pointer; }
  .go { background: var(--cta); color: #fbf4e4; }
  .go:hover { background: var(--cta-hi); }
  .quit { padding: 0 14px; background: transparent; color: inherit; }
  .quit:hover { background: var(--hover-on-panel); }
  button:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
  @media (prefers-reduced-motion: reduce) { .card { animation: none; } }
</style>
