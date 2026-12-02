<script lang="ts">
  // Your plots up close: plant, harvest, compost, golden seeds. Opens from a plot on Home.
  import { store } from "../game/store.svelte";
  import { ALL_SPECIES, plantStage, plantBloomed, speciesOf } from "../game/engine";
  import { plantSvg, soilSvg } from "../art/plants";
  import { region as regionAt } from "../game/content";
  import { T } from "../game/tuning";
  import { hm, plantName } from "../game/view";

  let { start = 0, onclose }: { start?: number; onclose: () => void } = $props();
  let sel = $state(start < 0 ? 0 : start);
  let golden = $state(false);
  let msg = $state("");
  let confirmClear = $state(false);
  const g = $derived(store.game);
  const p = $derived(g.plots[sel] ?? null);
  const species = $derived(ALL_SPECIES.filter((s) => s.region <= g.region));
  const held = $derived(g.held.normal + g.held.golden);
  $effect(() => { if (golden && g.seeds.golden === 0) golden = false; if (!golden && g.seeds.normal === 0 && g.seeds.golden > 0) golden = true; });

  function act(kind: any, fields: any = {}) {
    const why = store.choose(kind, fields);
    msg = why ? `That didn't work: ${why}.` : "";
    confirmClear = false;
  }
  const stageName = (n: number) => ["Seed", "Sprout", "Leafy", "Bud", "In bloom"][n];
  function onkey(e: KeyboardEvent) { if (e.key === "Escape") onclose(); }
  const thumb = (pl: any) => `<svg viewBox="-40 -80 80 92" width="64" height="74" aria-hidden="true"><defs><filter id="gp-w"><feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="11"></feTurbulence><feDisplacementMap in="SourceGraphic" scale="3"></feDisplacementMap></filter></defs>${soilSvg(30, 7)}${pl ? plantSvg(pl, "gp-w") : ""}</svg>`;
</script>

<svelte:window onkeydown={onkey} />
<div class="veil" role="presentation" onclick={onclose}></div>
<div class="panel" role="dialog" aria-modal="true" aria-labelledby="gp-title">
  <header>
    <h2 id="gp-title">Your garden</h2>
    <span class="seeds">{g.seeds.normal} {g.seeds.normal === 1 ? "seed" : "seeds"} · {g.seeds.golden} golden{held ? ` · ${held} held by the raider` : ""}</span>
    <button class="x" type="button" aria-label="Close" onclick={onclose}>×</button>
  </header>
  <div class="body">
    <div class="grid" role="listbox" aria-label="Plots">
      {#each g.plots as pl, i}
        <button type="button" role="option" aria-selected={sel === i} class="plot" class:on={sel === i} class:bloom={pl && plantBloomed(pl)} onclick={() => { sel = i; msg = ""; confirmClear = false; }}>
          {@html thumb(pl)}
          <span>{pl ? speciesOf(pl.species).name : "Empty"}</span>
        </button>
      {/each}
    </div>
    <div class="detail">
      {#if !p}
        <h3>Plot {sel + 1} is empty</h3>
        {#if g.seeds.normal + g.seeds.golden === 0}
          <p>No seeds yet. You get one for every {T.seedEveryMin} focused minutes{held ? ", and the raider is holding some for you" : ""}.</p>
        {:else}
          <div class="seg" role="radiogroup" aria-label="Seed">
            <button type="button" role="radio" aria-checked={!golden} disabled={!g.seeds.normal} onclick={() => (golden = false)}>Seed ({g.seeds.normal})</button>
            <button type="button" role="radio" aria-checked={golden} disabled={!g.seeds.golden} onclick={() => (golden = true)}>Golden ({g.seeds.golden})</button>
          </div>
          <p class="hint">{golden ? "Golden seeds are 4 times as likely to grow a rare plant." : "Pick what to grow. Each one blooms after its focus time."}</p>
          <div class="species">
            {#each species as s}
              <button type="button" onclick={() => act("plant", { plot: sel, species: s.key, golden })}>
                <span class="dot" style="background: {s.petal}"></span>{s.name}<em>{hm(s.bloomMin)}</em>
              </button>
            {/each}
          </div>
        {/if}
      {:else}
        <h3>{plantName(p)}</h3>
        <p>{stageName(plantStage(p))}{p.golden ? " · from a golden seed" : ""}{p.harvests ? ` · harvested ${p.harvests} time${p.harvests > 1 ? "s" : ""}` : ""}</p>
        {#if plantBloomed(p)}
          <button class="primary" type="button" onclick={() => act("harvest", { plot: sel })}>Harvest</button>
          <p class="hint">Gives {regionAt(p.region).material} and twine for crafting. It blooms again after more focus.</p>
        {:else}
          <div class="bar"><div style="width: {Math.min(100, Math.round((100 * p.grown) / p.nextBloomAt))}%"></div></div>
          <p class="hint">{g.siege ? "Paused while the raider is here. It catches up when you win." : `Blooms in about ${hm(p.nextBloomAt - p.grown)} of focus.`}</p>
        {/if}
        {#if confirmClear}
          <div class="row"><button type="button" class="danger" onclick={() => act("clear", { plot: sel })}>Yes, clear it</button><button type="button" onclick={() => (confirmClear = false)}>Keep it</button></div>
        {:else}
          <button type="button" class="link" onclick={() => (confirmClear = true)}>Clear this plot</button>
        {/if}
      {/if}
      <div class="shed">
        <h4>Seed shed</h4>
        <button type="button" disabled={g.seeds.normal < T.compostSeeds} onclick={() => act("compost")}>Compost {T.compostSeeds} seeds <em>3 {regionAt(g.region).material} + 1 twine</em></button>
        <button type="button" disabled={g.nectar < T.goldenSeedNectar} onclick={() => act("buyGolden")}>Buy a golden seed <em>{T.goldenSeedNectar} Nectar (you have {Math.floor(g.nectar)})</em></button>
      </div>
      {#if msg}<p class="err" role="alert">{msg}</p>{/if}
    </div>
  </div>
</div>

<style>
  .veil { position: absolute; inset: 0; z-index: 40; background: rgba(20,17,12,0.45); }
  .panel { position: absolute; z-index: 41; left: 50%; top: 50%; transform: translate(-50%, -50%); width: 900px; max-height: 660px; display: flex; flex-direction: column; border-radius: 22px; background: rgba(30,27,20,0.94); border: 1px solid rgba(241,231,210,0.2); color: #F1E7D2; font-family: Figtree, sans-serif; box-shadow: 0 30px 60px -20px rgba(0,0,0,0.6); }
  header { display: flex; align-items: center; gap: 14px; padding: 18px 22px 10px; }
  h2 { margin: 0; font: 600 26px Fraunces, Georgia, serif; font-variation-settings: "SOFT" 100; }
  .seeds { color: #D2C8B0; font-size: 14px; }
  .x { margin-left: auto; width: 36px; height: 36px; border-radius: 999px; border: 1px solid rgba(241,231,210,0.3); background: transparent; color: inherit; font-size: 20px; cursor: pointer; }
  .body { display: flex; gap: 18px; padding: 8px 22px 22px; min-height: 0; }
  .grid { flex: 1; display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; align-content: start; overflow: auto; max-height: 560px; }
  .plot { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 6px 4px; border-radius: 14px; border: 1px solid rgba(241,231,210,0.14); background: rgba(241,231,210,0.04); color: inherit; font: 600 12px Figtree, sans-serif; cursor: pointer; }
  .plot.on { border-color: #E9C25A; background: rgba(241,231,210,0.12); }
  .plot.bloom span::after { content: " ✿"; color: #E9C25A; }
  .detail { width: 300px; flex: none; display: flex; flex-direction: column; gap: 10px; }
  h3 { margin: 0; font: 600 20px Fraunces, Georgia, serif; }
  h4 { margin: 8px 0 0; font-size: 12px; letter-spacing: 0.12em; text-transform: uppercase; color: #B8AD96; }
  p { margin: 0; font-size: 14px; color: #E9DFC4; }
  .hint { font-size: 13px; color: #D2C8B0; }
  .seg { display: flex; gap: 4px; padding: 4px; border-radius: 999px; background: rgba(20,17,12,0.4); }
  .seg button { flex: 1; height: 32px; border: 0; border-radius: 999px; background: transparent; color: inherit; font: 600 13px Figtree, sans-serif; cursor: pointer; }
  .seg button[aria-checked="true"] { background: #F1E7D2; color: #1E1A14; }
  .species { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; max-height: 220px; overflow: auto; }
  .species button, .shed button, .row button { display: flex; align-items: center; gap: 8px; min-height: 36px; padding: 4px 10px; border-radius: 10px; border: 1px solid rgba(241,231,210,0.18); background: rgba(241,231,210,0.05); color: inherit; font: 600 13px Figtree, sans-serif; cursor: pointer; text-align: left; }
  .shed button { width: 100%; justify-content: space-between; }
  em { font-style: normal; font-weight: 400; color: #B8AD96; font-size: 12px; margin-left: auto; }
  .dot { width: 10px; height: 10px; border-radius: 50%; flex: none; border: 1px solid #1E1A14; }
  .primary { height: 42px; border: 0; border-radius: 999px; background: #4F6B3A; color: #F6EEDC; font: 600 16px Figtree, sans-serif; cursor: pointer; box-shadow: 0 3px 0 #2B3B20; }
  .link { align-self: flex-start; border: 0; background: none; color: #D2C8B0; font: 600 13px Figtree, sans-serif; text-decoration: underline; cursor: pointer; padding: 0; }
  .danger { color: #F0A08A !important; }
  .row { display: flex; gap: 6px; }
  .bar { height: 9px; border-radius: 999px; background: rgba(20,17,12,0.55); overflow: hidden; }
  .bar div { height: 100%; background: #9DBB6A; border-radius: 999px; }
  .err { color: #F0A08A; font-size: 13px; }
  button:disabled { opacity: 0.45; cursor: default; }
  button:focus-visible { outline: 3px solid #E3B341; outline-offset: 2px; }
</style>
