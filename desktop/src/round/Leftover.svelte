<script lang="ts">
  // The app closed in the middle of a round (a crash, a restart). Its minutes were noted as it went,
  // so they can still be kept, as a round that ended early.
  import { store } from "../game/store.svelte";
  import { hm } from "../game/view";
  import { T } from "../game/tuning";
  import { when } from "../lib/saveInfo";
  import { dialog } from "../ui/dialog";
  import { riseIn } from "../ui/motion";
  import type { RoundOutcome, RoundRecord } from "../game/types";

  let { round, onkept, ondropped }: { round: RoundRecord; onkept: (o: RoundOutcome | null) => void; ondropped: () => void } = $props();
  const min = $derived(Math.floor(round.focused));
  let error = $state("");
  function keep() {
    try {
      const r = store.keepLeftover();
      onkept(r ? store.game.outcomes.get(r.id) ?? null : null);
    } catch (e) { error = e instanceof Error ? e.message : String(e); }
  }
</script>

<div class="veil"></div>
<div class="card ui-glass" role="dialog" aria-modal="true" aria-labelledby="lo-title" aria-describedby="lo-text" in:riseIn use:dialog>
  <h2 id="lo-title">You had {hm(min)} of {round.subject} going</h2>
  <p id="lo-text">Study Shrub closed before the round ended, {when(round.end).replace(/^[TY]/, (c) => c.toLowerCase())}. Do you want to keep the minutes you did?{min < T.minRoundMin ? ` Rounds under ${T.minRoundMin} minutes don't earn anything, but they count toward your day.` : ""}</p>
  {#if error}<p class="err" role="alert">It couldn't be kept. {error}</p>{/if}
  <div class="row"><button type="button" class="main" data-autofocus onclick={keep}>Keep it</button><button type="button" class="ghost-btn" onclick={() => { store.dropLeftover(); ondropped(); }}>Let it go</button></div>
</div>

<style>
  .veil { position: absolute; inset: 0; z-index: 60; background: rgba(20, 16, 10, 0.45); }
  .card { position: absolute; z-index: 61; left: 50%; top: 50%; translate: -50% -50%; width: 440px; box-sizing: border-box; padding: 24px 26px; border-radius: var(--r-panel); background: var(--grain), var(--paper-panel); color: var(--ink-on-panel); box-shadow: var(--paper-lift); font-family: var(--font-body); display: flex; flex-direction: column; gap: 12px; }
  h2 { margin: 0; font: 600 var(--fs-title)/1.2 Fraunces, Georgia, serif; font-variation-settings: "SOFT" 100; }
  p { margin: 0; font-size: var(--fs-body); line-height: 1.5; }
  .err { color: #f3b8a0; font-weight: 600; }
  .row { display: flex; align-items: center; gap: 10px; margin-top: 4px; }
  .main { height: 44px; padding: 0 24px; border: 0; border-radius: 999px; background: var(--cta); color: #fbf4e4; box-shadow: 0 2px 0 var(--cta-shadow); font: 600 var(--fs-body) var(--font-body); cursor: pointer; }
  .main:hover { background: var(--cta-hi); }
  .main:focus-visible { outline: 3px solid var(--focus); outline-offset: 3px; }
</style>
