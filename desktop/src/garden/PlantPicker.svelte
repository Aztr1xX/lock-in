<script lang="ts">
  // Pick the next plant to grow: any plant from the regions you have opened. Plants from later
  // regions show where they are found. Picking while one is growing swaps it and keeps the growth.
  import { store } from "../game/store.svelte";
  import { ALL_SPECIES, canPlant, monthOf } from "../game/engine";
  import { MONTHS, region as regionAt, type PlantKind } from "../game/content";
  import { T } from "../game/tuning";
  import { goldenLine, hm } from "../game/view";
  import { dialog } from "../ui/dialog";
  import { arrows } from "../ui/arrows";
  import PlantPic from "./PlantPic.svelte";
  import { riseIn } from "../ui/motion";

  let { onclose }: { onclose: () => void } = $props();
  const g = $derived(store.game);
  const KIND_NAMES: Record<PlantKind, string> = { flower: "Flower", grass: "Grass", herb: "Herb", fern: "Fern", shrub: "Shrub", tree: "Tree", succulent: "Succulent" };
  let kind = $state<PlantKind | "all">("all");
  let msg = $state("");
  const kinds = $derived(["all", ...new Set(ALL_SPECIES.map((s) => s.kind))] as (PlantKind | "all")[]);
  const list = $derived(ALL_SPECIES.filter((s) => kind === "all" || s.kind === kind).map((s) => ({ ...s, now: s.month === monthOf(g.today), open: canPlant(g, s), grown: g.garden.filter((p) => p.species === s.key).length }))
    // this month's plant comes first; the others you haven't grown wait at the end for their month
    .sort((a, b) => Number(b.now) - Number(a.now)));
  const where = (s: { month?: number; region: number; now: boolean }) => !s.month ? `Found in ${regionAt(s.region).name}` : s.now ? "After your first bloom" : `Back in ${MONTHS[s.month - 1]}`;
  // focused time at the Good pace, as on the card of the plant you're growing (Clean rounds are quicker)
  const hrs = (m: number) => hm(m / T.grades.good.mult);
  function pick(key: string) {
    const why = store.choose("grow", { species: key });
    if (why) msg = `That didn't work: ${why}.`;
    else onclose();
  }
</script>

<div class="veil" role="presentation" onclick={onclose}></div>
<div class="sheet ui-glass" role="dialog" aria-modal="true" aria-labelledby="pk-title" in:riseIn use:dialog={{ onescape: onclose }}>
  <header>
    <div>
      <h2 id="pk-title">{g.growing ? "Grow something else" : "Pick a plant to grow"}</h2>
      <p>{g.growing ? "Its growth so far carries over to the new plant." : "Every focused minute grows it. Clean rounds grow it fastest."}</p>
      <p class="golden"><i aria-hidden="true"></i>{goldenLine(g)}</p>
    </div>
    <button class="x" type="button" aria-label="Close" onclick={onclose}>×</button>
  </header>
  <div class="chips" role="radiogroup" aria-label="Kind of plant" use:arrows={{ items: "button", pick: true }}>
    {#each kinds as k}<button type="button" role="radio" aria-checked={kind === k} class:on={kind === k} onclick={() => (kind = k)}>{k === "all" ? "All" : KIND_NAMES[k] + (KIND_NAMES[k].endsWith("s") ? "es" : "s")}</button>{/each}
  </div>
  <div class="grid" role="group" aria-label="Plants. Arrow keys move between them" use:arrows={{ items: ".card" }}>
    {#each list as s (s.key)}
      <button type="button" class="card" class:locked={!s.open} class:current={g.growing?.species === s.key} disabled={!s.open || g.growing?.species === s.key} onclick={() => pick(s.key)}
        aria-label="{s.name}, {KIND_NAMES[s.kind].toLowerCase()}, {hrs(s.bloomMin)} of focus{s.open ? (s.now ? ". Plant of the month" : "") : `. ${where(s)}`}">
        <span class="pic"><PlantPic plant={{ species: s.key }} stage={s.open ? 4 : 2} size={78} /></span>
        <span class="nm">{s.name}</span>
        <span class="meta">{s.open ? `${KIND_NAMES[s.kind]} · ${hrs(s.bloomMin)}` : where(s)}</span>
        {#if s.grown}<span class="count" title="Grown before">×{s.grown}</span>{/if}
        {#if g.growing?.species === s.key}<span class="now">Growing</span>{:else if s.now}<span class="now month">{MONTHS[s.month! - 1]}</span>{/if}
      </button>
    {/each}
  </div>
  {#if msg}<p class="msg" role="alert">{msg}</p>{/if}
</div>

<style>
  .veil { position: absolute; inset: 0; z-index: 30; background: rgba(10, 8, 6, 0.45); }
  .sheet { position: absolute; z-index: 31; left: 50%; top: 50%; translate: -50% -50%; width: min(900px, calc(100% - 64px)); max-height: 680px; display: flex; flex-direction: column; gap: 14px; padding: 22px 24px; border-radius: var(--r-panel); background: var(--paper-panel); color: var(--cream); font-family: var(--font-body); box-shadow: 0 30px 60px -20px rgba(0, 0, 0, 0.6); }
  header { display: flex; gap: 16px; align-items: flex-start; }
  header > div { flex: 1; }
  h2 { margin: 0; font: 600 var(--fs-title) var(--font-display); font-variation-settings: "SOFT" 100; }
  header p { margin: 4px 0 0; font-size: var(--fs-body); color: var(--ink-soft); }
  header .golden { display: flex; align-items: center; gap: 8px; font-size: var(--fs-small); }
  .golden i { flex: none; width: 9px; height: 9px; border-radius: 3px; rotate: 45deg; background: #E9C25A; color: var(--ink); }
  .x { flex: none; width: 38px; height: 38px; border-radius: 999px; border: 1px solid var(--glass-line); background: transparent; color: var(--cream); font-size: var(--fs-title); line-height: 1; cursor: pointer; }
  .x:hover { background: rgba(241, 231, 210, 0.12); }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .chips button { height: 32px; padding: 0 14px; border-radius: 999px; border: 1px solid var(--glass-line); background: transparent; color: var(--cream); font: 600 var(--fs-small) var(--font-body); cursor: pointer; transition: background-color var(--t-quick); }
  .chips button:hover { background: rgba(241, 231, 210, 0.12); }
  .chips button.on { background: var(--chip); color: var(--chip-ink); border-color: transparent; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(132px, 1fr)); gap: 10px; overflow-y: auto; padding: 2px 4px 4px 2px; margin-right: -8px; }
  .card { position: relative; display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 10px 8px 12px; border-radius: var(--r-card); border: 1px solid var(--glass-line); background: rgba(241, 231, 210, 0.06); color: var(--cream); font: inherit; cursor: pointer; transition: background-color var(--t-quick), transform var(--t-quick) var(--ease-spring); }
  .card:not(:disabled):hover { background: rgba(241, 231, 210, 0.14); transform: translateY(-2px); }
  .card:active:not(:disabled) { transform: translateY(0) scale(0.98); }
  .card.locked { opacity: 0.5; cursor: default; }
  .card.locked .pic { filter: grayscale(0.7); }
  .card.current { border-color: var(--leaf); cursor: default; }
  .nm { font-size: var(--fs-body); font-weight: 700; text-align: center; }
  .meta { font-size: var(--fs-small); color: var(--ink-soft); text-align: center; }
  .count { position: absolute; top: 8px; right: 10px; font-size: var(--fs-small); font-weight: 700; color: var(--ink-soft); }
  .now { position: absolute; top: 8px; left: 8px; padding: 2px 8px; border-radius: 999px; background: var(--leaf); color: var(--ink); font-size: var(--fs-small); font-weight: 700; }
  .now.month { background: var(--gold); }
  button:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
  .msg { margin: 0; font-size: var(--fs-body); color: #f4c3cc; }
</style>
