<script lang="ts">
  // Ascending: after an act's last guardian you can start your level again for a Legacy perk you
  // keep for good. Opened from the Map. Shows what you keep, what starts again and what you gain,
  // then a perk to pick. When no act is finished it only lists the perks you have.
  import { store } from "../game/store.svelte";
  import { LEGACY, LEGACY_MAX, ACT_REGIONS, type LegacyKey } from "../game/extras";
  import { riseIn } from "../ui/motion";

  let { onclose }: { onclose: () => void } = $props();
  const g = $derived(store.game);
  let pick = $state<LegacyKey | null>(null);
  let sure = $state(false);
  let msg = $state("");
  const ready = $derived(g.ascendReady);
  const blocked = $derived(g.siege ? "Beat the raider in your garden first." : g.guardian ? "Finish the guardian fight first." : "");
  const nextAct = $derived((g.actAtAscend + 1) * ACT_REGIONS);
  const have = $derived(LEGACY.filter((p) => (g.legacy[p.key] ?? 0) > 0));

  function go() {
    if (!pick) return;
    if (!sure) { sure = true; return; }
    const why = store.choose("ascend", { perk: pick });
    if (why) { msg = `That didn't work: ${why}.`; sure = false; return; }
    onclose();
  }
  function onkey(e: KeyboardEvent) { if (e.key === "Escape") onclose(); }
</script>

<svelte:window onkeydown={onkey} />
<div class="veil" role="presentation" onclick={onclose}></div>
<div class="sheet ui-glass" role="dialog" aria-modal="true" aria-labelledby="as-title" in:riseIn>
  <header>
    <div>
      <h2 id="as-title">{ready ? "Ascend" : g.ascensions ? `Ascended ${g.ascensions} ${g.ascensions === 1 ? "time" : "times"}` : "Ascending"}</h2>
      <p>{ready ? "You finished an act. You can start your level again and keep a Legacy perk for good. It's up to you: nothing changes if you don't." : `Ascending opens when you beat the guardian that ends an act (region ${nextAct}). Nothing in your garden is ever lost.`}</p>
    </div>
    <button class="x" type="button" aria-label="Close" onclick={onclose}>×</button>
  </header>

  {#if ready}
    <div class="cols">
      <div><h3>You keep</h3><p>Your garden, gear, Nectar, regions, looks and streak.</p></div>
      <div><h3>Starts again</h3><p>Level {g.level} goes back to 1 and your abilities come off. The Nectar they cost comes back, to spend again as rows reopen.</p></div>
      <div><h3>You gain</h3><p>A Legacy perk, triple XP until you pass level {Math.max(g.level, g.peakLevel)}, and Heroic bosses with one extra rule (Heroic guardians drop Heirlooms more often).</p></div>
    </div>
  {/if}

  {#if ready || have.length}
    <h3 class="sub">{ready ? "Pick a Legacy perk" : "Your Legacy perks"}</h3>
    <div class="grid" role={ready ? "radiogroup" : undefined} aria-label={ready ? "Legacy perk" : undefined}>
      {#each ready ? LEGACY : have as p (p.key)}
        {@const n = g.legacy[p.key] ?? 0}
        {@const full = n >= LEGACY_MAX}
        {#if ready}
          <button type="button" role="radio" class="perk" aria-checked={pick === p.key} class:on={pick === p.key} disabled={full} onclick={() => { pick = p.key; sure = false; }}>
            <b>{p.name}</b><span>{p.rank(n + (full ? 0 : 1))}</span>
            <i>{full ? "Top rank" : n ? `Rank ${n + 1} of ${LEGACY_MAX}` : "New"}</i>
          </button>
        {:else}
          <div class="perk"><b>{p.name}</b><span>{p.rank(n)}</span><i>Rank {n} of {LEGACY_MAX}</i></div>
        {/if}
      {/each}
    </div>
  {/if}

  {#if ready}
    <footer>
      {#if blocked}<p class="note">{blocked}</p>{:else if msg}<p class="note">{msg}</p>{:else}<p class="note">{pick ? (sure ? "Sure? Your level goes back to 1." : "") : "Pick a perk to Ascend."}</p>{/if}
      <button type="button" class="ghost" onclick={onclose}>Not now</button>
      <button type="button" class="go" class:ask={sure} disabled={!pick || !!blocked} onclick={go}>{sure ? "Yes, Ascend" : "Ascend"}</button>
    </footer>
  {:else if g.peakLevel > g.level}
    <p class="note">Triple XP until you pass level {g.peakLevel}.</p>
  {/if}
</div>

<style>
  .veil { position: absolute; inset: 0; z-index: 30; background: rgba(10, 8, 6, 0.5); }
  .sheet { position: absolute; z-index: 31; left: 50%; top: 50%; translate: -50% -50%; width: min(880px, calc(100% - 64px)); max-height: 700px; overflow-y: auto; display: flex; flex-direction: column; gap: 14px; padding: 22px 24px; border-radius: var(--r-panel); background: var(--paper-panel); color: var(--cream); font-family: var(--font-body); box-shadow: 0 30px 60px -20px rgba(0, 0, 0, 0.6); }
  header { display: flex; gap: 16px; align-items: flex-start; }
  header > div { flex: 1; }
  h2 { margin: 0; font: 600 var(--fs-title) var(--font-display); font-variation-settings: "SOFT" 100; }
  header p { margin: 4px 0 0; font-size: 14px; color: var(--ink-soft); max-width: 640px; }
  h3 { margin: 0 0 4px; font-size: 14px; font-weight: 700; }
  .sub { margin: 4px 0 0; }
  .cols { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
  .cols > div { padding: 12px 14px; border-radius: var(--r-card); background: rgba(241, 231, 210, 0.06); }
  .cols p { margin: 0; font-size: var(--fs-small); color: var(--ink-soft); line-height: 1.4; }
  .x { flex: none; width: 38px; height: 38px; border-radius: 999px; border: 1px solid var(--glass-line); background: transparent; color: var(--cream); font-size: 22px; line-height: 1; cursor: pointer; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 8px; }
  .perk { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; padding: 10px 12px; border-radius: var(--r-card); border: 1px solid var(--glass-line); background: rgba(241, 231, 210, 0.05); color: var(--cream); font: inherit; text-align: left; }
  button.perk { cursor: pointer; transition: background-color var(--t-quick); }
  button.perk:hover:not(:disabled) { background: rgba(241, 231, 210, 0.12); }
  .perk.on { border-color: #E9C25A; background: rgba(233, 194, 90, 0.16); }
  .perk:disabled { opacity: 0.45; cursor: default; }
  .perk b { font-size: 14px; }
  .perk span { font-size: var(--fs-small); color: var(--ink-soft); }
  .perk i { font-style: normal; font-size: 11px; font-weight: 700; color: #E9C25A; margin-top: 2px; }
  footer { display: flex; align-items: center; gap: 10px; }
  .note { flex: 1; margin: 0; font-size: var(--fs-small); color: var(--ink-soft); }
  .ghost, .go { height: 40px; padding: 0 18px; border-radius: 999px; font: 700 14px var(--font-body); cursor: pointer; }
  .ghost { border: 1px solid var(--glass-line); background: transparent; color: var(--cream); }
  .go { border: 0; background: var(--cream); color: var(--ink); }
  .go.ask { background: #E9C25A; }
  .go:disabled { opacity: 0.45; cursor: default; }
  button:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
</style>
