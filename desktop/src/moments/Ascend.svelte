<script lang="ts">
  // Ascending: once you've opened 8 regions (and again every 8) you can start your level again and
  // keep both sides of one ability choice for good. Opened from the Map. With nothing to do yet it
  // shows what you kept, and any Legacy perks from before 0.6.0.
  import { store } from "../game/store.svelte";
  import { LEGACY } from "../game/extras";
  import { PAIRS } from "../game/content";
  import { T } from "../game/tuning";
  import { dialog } from "../ui/dialog";
  import { riseIn } from "../ui/motion";

  let { onclose }: { onclose: () => void } = $props();
  const g = $derived(store.game);
  let pick = $state<number | null>(null);
  let sure = $state(false);
  let msg = $state("");
  const ready = $derived(g.ascendReady);
  const blocked = $derived(g.pest ? `Beat ${g.pest.the} first.` : "");
  const nextAt = $derived(T.ascendRegions * (g.kept.length + 1) + 1);
  const legacy = $derived(LEGACY.filter((p) => (g.legacy[p.key] ?? 0) > 0));
  const choices = $derived(PAIRS.map((p, i) => ({ ...p, i })).filter((p) => (ready ? !!g.picks[p.i] : g.kept.includes(p.i))));

  function go() {
    if (pick === null) return;
    if (!sure) { sure = true; return; }
    const why = store.choose("ascend", { pair: pick });
    if (why) { msg = `That didn't work: ${why}.`; sure = false; return; }
    onclose();
  }
</script>

<div class="veil" role="presentation" onclick={onclose}></div>
<div class="sheet ui-glass" role="dialog" aria-modal="true" aria-labelledby="as-title" in:riseIn use:dialog={{ onescape: onclose }}>
  <header>
    <div>
      <h2 id="as-title">{ready ? "Ascend" : `Ascended ${g.ascensions} ${g.ascensions === 1 ? "time" : "times"}`}</h2>
      <p>{ready ? "You can start your level again and keep both sides of one ability choice for good. It's up to you: nothing changes if you don't." : g.kept.length < T.ascendMax ? `You can Ascend again when you open region ${nextAt}. Nothing in your garden is ever lost.` : "You own both sides of every choice."}</p>
    </div>
    <button class="x" type="button" aria-label="Close" onclick={onclose}>×</button>
  </header>

  {#if ready}
    <div class="cols">
      <div><h3>You keep</h3><p>Your garden, gear, Nectar, regions, looks and streak.</p></div>
      <div><h3>Starts again</h3><p>Level {g.level} goes back to 1 and your choices come off. The Nectar they cost comes back, to spend again as they reopen.</p></div>
      <div><h3>You gain</h3><p>Both sides of one choice, always on, and triple XP until you pass level {Math.max(g.level, g.peakLevel)}. Pests get a little tougher.</p></div>
    </div>
  {/if}

  {#if choices.length}
    <h3 class="sub">{ready ? "Which choice do you want both sides of?" : "Both sides, for good"}</h3>
    <div class="grid" role={ready ? "radiogroup" : undefined} aria-label={ready ? "Choice to keep" : undefined}>
      {#each choices as p (p.i)}
        {#if ready}
          <button type="button" role="radio" class="perk" aria-checked={pick === p.i} class:on={pick === p.i} onclick={() => { pick = p.i; sure = false; }}><b>{p.a.name} and {p.b.name}</b><span>{p.a.rule} {p.b.rule}</span></button>
        {:else}
          <div class="perk"><b>{p.a.name} and {p.b.name}</b><span>{p.a.rule} {p.b.rule}</span></div>
        {/if}
      {/each}
    </div>
  {:else if ready}<p class="note">Pick an ability first, in Gardener. That's what you keep both sides of.</p>{/if}
  {#if legacy.length && !ready}
    <h3 class="sub">Your Legacy perks</h3>
    <div class="grid">{#each legacy as p (p.key)}<div class="perk"><b>{p.name}</b><span>{p.rank(g.legacy[p.key] ?? 0)}</span></div>{/each}</div>
  {/if}

  {#if ready}
    <footer>
      <p class="note" role="status">{blocked || msg || (sure ? "Sure? Your level goes back to 1." : "")}</p>
      <button type="button" class="ghost" onclick={onclose}>Not now</button>
      <button type="button" class="go" class:ask={sure} disabled={pick === null || !!blocked} onclick={go}>{sure ? "Yes, Ascend" : "Ascend"}</button>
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
  header p { margin: 4px 0 0; font-size: var(--fs-body); color: var(--ink-soft); max-width: 640px; }
  h3 { margin: 0 0 4px; font-size: var(--fs-body); font-weight: 700; }
  .sub { margin: 4px 0 0; }
  .cols { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
  .cols > div { padding: 12px 14px; border-radius: var(--r-card); background: rgba(241, 231, 210, 0.06); }
  .cols p { margin: 0; font-size: var(--fs-small); color: var(--ink-soft); line-height: 1.4; }
  .x { flex: none; width: 38px; height: 38px; border-radius: 999px; border: 1px solid var(--glass-line); background: transparent; color: var(--cream); font-size: var(--fs-title); line-height: 1; cursor: pointer; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 8px; }
  .perk { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; padding: 10px 12px; border-radius: var(--r-card); border: 1px solid var(--glass-line); background: rgba(241, 231, 210, 0.05); color: var(--cream); font: inherit; text-align: left; }
  button.perk { cursor: pointer; transition: background-color var(--t-quick); }
  button.perk:hover { background: rgba(241, 231, 210, 0.12); }
  .perk.on { border-color: #E9C25A; background: rgba(233, 194, 90, 0.16); }
  .perk b { font-size: var(--fs-body); }
  .perk span { font-size: var(--fs-small); color: var(--ink-soft); }
  footer { display: flex; align-items: center; gap: 10px; }
  .note { flex: 1; margin: 0; font-size: var(--fs-small); color: var(--ink-soft); }
  .ghost, .go { height: 40px; padding: 0 18px; border-radius: 999px; font: 700 var(--fs-body) var(--font-body); cursor: pointer; }
  .ghost { border: 1px solid var(--glass-line); background: transparent; color: var(--cream); }
  .go { border: 0; background: var(--chip); color: var(--chip-ink); }
  .go.ask { background: #E9C25A; color: var(--ink); }
  .go:disabled { opacity: 0.45; cursor: default; }
  button:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
</style>
