<script lang="ts">
  // An ability choice: one of two, for Nectar. Leaving it for later costs nothing, it waits in Hero.
  import "../screens/HomeSiege.css";
  import { store } from "../game/store.svelte";
  import { PAIRS, type Side } from "../game/content";
  import { T } from "../game/tuning";
  import { gearOf } from "../game/view";
  import { heroSvg } from "../art/hero";
  import { shrubAwake } from "../art/shrubert-home";
  import WorldBackdrop from "../ui/WorldBackdrop.svelte";
  import { dialog } from "../ui/dialog";
  import AbilityPic from "../ui/AbilityPic.svelte";
  import Nectar from "../ui/Nectar.svelte";

  let { pair, onnext }: { pair: number; onnext: () => void } = $props();
  const P = $derived(PAIRS[pair]);
  let msg = $state("");
  function pick(side: Side) {
    const why = store.choose("pick", { pair, side });
    if (why) msg = `That didn't work: ${why}.`;
    else onnext();
  }
</script>

<WorldBackdrop />
<div class="choice siege-home" role="dialog" aria-modal="true" aria-labelledby="ch-title" use:dialog={{ onescape: onnext }}>
  <svg class="pal l" viewBox="0 0 140 200" width="176" aria-hidden="true"><g class="hx-happy">{@html heroSvg(store.look, gearOf(store.game), "chh")}</g></svg>
  {#if store.data.settings.shrubert}<svg class="pal r" viewBox="0 0 140 170" width="118" aria-hidden="true">{@html shrubAwake("sh-cheer", { hi: "#c4e08a", body: "#9bc65e", shade: "#739f45" }, "ch-s")}</svg>{/if}
  <h1 id="ch-title">{store.game.level === T.abilityLevel[pair] ? `Level ${store.game.level}. ` : ""}{P.ask}</h1>
  <p>Pick one. You can swap later for free.</p>
  <div class="two">
    {#each ["a", "b"] as const as side}
      <button type="button" class="ab" onclick={() => pick(side)}>
        <AbilityPic key={P[side].key} size={190} />
        <h2>{P[side].name}</h2>
        <span class="rule">{P[side].rule}</span>
        <span class="price"><Nectar /> {T.abilityNectar[pair]} Nectar</span>
      </button>
    {/each}
    <i aria-hidden="true">or</i>
  </div>
  {#if msg}<p role="alert">{msg}</p>{/if}
  <button type="button" class="later" onclick={onnext}>Decide later</button>
</div>

<style>
  .choice { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; padding-top: 78px; background: rgba(22, 20, 14, 0.56); color: #f4ecda; font-family: var(--font-body); }
  h1, h2 { margin: 0; font-family: var(--font-display); font-weight: 600; font-variation-settings: "SOFT" 100; font-variant-numeric: lining-nums; }
  h1 { font-size: var(--fs-display); }
  p { margin: 8px 0 26px; font-size: var(--fs-lead); }
  .two { position: relative; display: grid; grid-template-columns: 300px 300px; gap: 28px; }
  .ab { display: flex; flex-direction: column; align-items: center; padding: 26px 24px 22px; border: 1px solid var(--bubble-edge); border-radius: 22px; background: var(--grain), var(--bubble); color: var(--ink-on-panel); box-shadow: 0 5px 0 rgba(12, 14, 10, 0.55); font: inherit; cursor: pointer; transition: transform var(--t-quick), box-shadow var(--t-quick); animation: rise 380ms var(--ease-out) both; }
  .ab:last-of-type { animation-delay: 90ms; }
  .ab:hover { transform: translateY(-4px); box-shadow: 0 9px 0 rgba(12, 14, 10, 0.55); }
  .ab:active { transform: translateY(2px); box-shadow: 0 3px 0 rgba(12, 14, 10, 0.55); }
  h2 { margin: 14px 0 6px; font-size: var(--fs-title); }
  .rule { min-height: 67px; font-size: var(--fs-body); line-height: 1.4; }
  .price { display: inline-flex; gap: 7px; align-items: center; margin-top: 12px; font-weight: 700; }
  i { position: absolute; left: 50%; top: 50%; translate: -50% -50%; width: 46px; height: 46px; border-radius: 50%; display: grid; place-items: center; background: #2c342e; color: #f4ecda; font: italic 600 var(--fs-lead) var(--font-display); box-shadow: 0 0 0 2px rgba(244, 236, 218, 0.35); pointer-events: none; }
  .later { margin-top: 26px; height: 42px; padding: 0 20px; border: 0; border-radius: var(--r-pill); background: rgba(28, 30, 26, 0.6); color: #f4ecda; box-shadow: inset 0 0 0 1px rgba(244, 236, 218, 0.4); font: 600 var(--fs-body) var(--font-body); cursor: pointer; }
  .later:hover { background: rgba(28, 30, 26, 0.85); }
  button:focus-visible { outline: 3px solid var(--focus); outline-offset: 4px; }
  .pal { position: absolute; bottom: 60px; overflow: visible; }
  .pal.l { left: 92px; }
  .pal.r { right: 128px; }
  @keyframes rise { from { opacity: 0; transform: translateY(14px); } }
  @media (prefers-reduced-motion: reduce) { .ab { animation: none; transition: none; } }
</style>
