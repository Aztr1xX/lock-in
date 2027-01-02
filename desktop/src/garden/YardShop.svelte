<script lang="ts">
  // The shop's colours for the fence, cottage, path and hedge. Clicking one shows it in the picture; one
  // you own goes up at once, and one you don't can be bought from the line under the picture.
  import { store } from "../game/store.svelte";
  import { SHOP, YARD_PARTS, type ShopItem, type YardPart } from "../game/extras";
  import { arrows } from "../ui/arrows";
  import { FIRST_NAMES, YARD, yardHedge, yardStyle, FIRST_YARD, type Yard } from "../ui/yard";
  import YardPreview from "./YardPreview.svelte";

  let { nectar, confirming, onbuy, onlook }: {
    nectar: number;
    confirming: string | null;
    /** Asks once, then buys. Says whether it was bought. */
    onbuy: (it: ShopItem) => boolean;
    /** Another colour is being looked at. */
    onlook: () => void;
  } = $props();

  const NAMES: Record<YardPart, string> = { fence: "Fence", cottage: "Cottage", path: "Path", hedge: "Hedge" };
  // the colours tried on: what's up, except for the one part being looked at
  let trying = $state<{ part: YardPart; art: string } | null>(null);
  let part = $state<YardPart>("fence");
  const yard = $derived<Yard>(trying ? { ...store.yard, [trying.part]: trying.art } : store.yard);
  const itemOf = (p: YardPart, art: string) => SHOP.find((x) => x.kind === p && x.art === art);
  const owns = (it?: ShopItem) => !it || store.game.owned.has(it.key);
  const shown = $derived(itemOf(part, yard[part]));
  const nameOf = (p: YardPart, it?: ShopItem) => it?.name ?? FIRST_NAMES[p];

  function pick(p: YardPart, it?: ShopItem) {
    part = p;
    onlook();
    if (owns(it)) { trying = null; store.setYard({ [p]: it?.art ?? "" }); }
    else trying = { part: p, art: it!.art };
  }
  function buy(it: ShopItem) {
    if (!onbuy(it)) return;
    trying = null;
    store.setYard({ [it.kind]: it.art });
  }
  /** A swatch's colour, and for a cottage its roof on top. */
  function swatch(p: YardPart, art: string): string {
    if (p === "hedge") return yardHedge({ ...FIRST_YARD, hedge: art }).green;
    const s = yardStyle({ ...FIRST_YARD, [p]: art });
    return p === "fence" ? s.fence : p === "path" ? s.petals ? `radial-gradient(circle at 30% 35%, ${s.petals} 22%, transparent 24%), radial-gradient(circle at 68% 30%, ${s.petals} 18%, transparent 20%), radial-gradient(circle at 55% 70%, ${s.petals} 24%, transparent 26%), #d9c08d` : s.path ?? "#d9c08d" : `linear-gradient(${s.roof} 46%, ${s.wall} 46%)`;
  }
</script>

<YardPreview {yard} {part} label="{NAMES[part]}: {nameOf(part, shown)}, as it would look in your garden" />
<div class="bar">
  <div class="what"><b>{nameOf(part, shown)} {NAMES[part].toLowerCase()}</b><span>{shown?.about ?? "The one your garden started with."}</span></div>
  {#if shown && !owns(shown)}
    <button type="button" class="buy" class:ask={confirming === shown.key} disabled={nectar < shown.price} onclick={() => buy(shown)}>{confirming === shown.key ? `Buy for ${shown.price}?` : nectar < shown.price ? `${shown.price} Nectar, ${shown.price - nectar} to go` : `${shown.price} Nectar`}</button>
  {:else}<span class="have">In your garden</span>{/if}
</div>
<div class="parts">
  {#each YARD_PARTS as p (p)}
    <div class="part">
      <span class="lbl" id="yd-{p}">{NAMES[p]}</span>
      <div class="row" role="radiogroup" aria-labelledby="yd-{p}" use:arrows={{ items: "button", pick: true }}>
        {#each ["", ...Object.keys(YARD[p])] as art (art)}
          {@const it = itemOf(p, art)}
          <button type="button" role="radio" aria-checked={yard[p] === art} class:on={yard[p] === art} class:own={owns(it)} onclick={() => pick(p, it)}
            aria-label="{nameOf(p, it)}, {owns(it) ? 'yours' : `${it!.price} Nectar`}">
            <i style="background: {swatch(p, art)}"></i><span class="nm">{nameOf(p, it)}</span><span class="cost">{owns(it) ? "Yours" : it!.price}</span>
          </button>
        {/each}
      </div>
    </div>
  {/each}
</div>

<style>
  .bar { display: flex; align-items: center; gap: 14px; min-height: 40px; }
  .what { flex: 1; display: flex; flex-direction: column; }
  .what b { font-size: var(--fs-body); }
  .what span { font-size: var(--fs-small); color: var(--ink-soft); }
  .buy { height: 36px; padding: 0 16px; border-radius: var(--r-pill); border: 0; background: var(--chip); color: var(--chip-ink); font: 700 var(--fs-small) var(--font-body); cursor: pointer; white-space: nowrap; }
  .buy.ask { background: #E9C25A; color: var(--ink); }
  .buy:disabled { opacity: 0.6; cursor: default; }
  .have { font-size: var(--fs-small); font-weight: 700; color: #C4E08A; }
  .parts { display: flex; flex-direction: column; gap: 8px; overflow-y: auto; padding: 3px; margin: 0 -3px; }
  .part { display: grid; grid-template-columns: 66px 1fr; align-items: center; }
  .lbl { font-size: var(--fs-small); font-weight: 700; }
  .row { display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px; }
  .row button { display: grid; grid-template-columns: 26px 1fr; column-gap: 8px; align-items: center; padding: 6px 8px; border-radius: var(--r-card); border: 1px solid var(--paper-edge); background: rgba(241, 231, 210, 0.06); color: var(--cream); font: 600 var(--fs-small) var(--font-body); text-align: left; cursor: pointer; }
  .row button:hover { background: rgba(241, 231, 210, 0.12); }
  .row button.on { border-color: var(--cream); background: rgba(241, 231, 210, 0.16); }
  .row i { grid-row: 1 / 3; width: 26px; height: 26px; border-radius: 50%; box-shadow: inset 0 0 0 1.5px rgba(30, 26, 20, 0.55); }
  .nm { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .cost { font-size: var(--fs-small); font-weight: 500; color: var(--ink-soft); font-variant-numeric: tabular-nums; }
  .own .cost { color: #C4E08A; }
  button:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
</style>
