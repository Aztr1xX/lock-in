<script lang="ts">
  // The Nectar shop: looks for your garden, its fence, cottage, path and hedge (YardShop.svelte) and your
  // gardener, and seeds that change the plant you are growing now. Abilities come first; this is where Nectar goes once they're owned.
  // Every purchase is a choice the engine checks (enough Nectar, owned once, a plant to seed).
  import { store } from "../game/store.svelte";
  import { SHOP, GIFTS, ALL_GIFTS, FIRST_GIFT, BASE_SHIRTS, type ShopItem } from "../game/extras";
  import { RARE_TRAITS } from "../game/content";
  import { speciesOf } from "../game/engine";
  import { T } from "../game/tuning";
  import { ORNAMENTS, thing } from "./decor";
  import { SHIRTS } from "../art/hero";
  import { abilityWarning, goldenLine } from "../game/view";
  import PlantPic from "./PlantPic.svelte";
  import YardShop from "./YardShop.svelte";
  import { looksFor } from "../game/engine";
  import { dialog } from "../ui/dialog";
  import { arrows } from "../ui/arrows";
  import { riseIn } from "../ui/motion";

  let { onclose }: { onclose: () => void } = $props();
  const g = $derived(store.game);
  const wearing = $derived(store.look.shirt);
  let tab = $state<"garden" | "yard" | "gardener" | "seeds">("garden");
  let msg = $state("");
  let trait = $state<string>(RARE_TRAITS[0].key);
  let confirming = $state<string | null>(null);

  const PICS = Object.fromEntries(ORNAMENTS.map((key) => [key, thing(key)]));
  const nectar = $derived(Math.floor(g.nectar + 1e-9));
  const kindOf = (k: ShopItem["kind"]) => [...SHOP.filter((x) => x.kind === k), ...ALL_GIFTS.filter((x) => x.kind === k)];
  const giftLevel = (key: string) => key === FIRST_GIFT.key ? T.firstGiftLevel : T.giftFrom + GIFTS.findIndex((x) => x.key === key) * T.giftEvery;
  const owns = (it: ShopItem) => g.owned.has(it.key);
  const isGift = (it: ShopItem) => ALL_GIFTS.some((x) => x.key === it.key);

  function buy(it: ShopItem): boolean {
    // every purchase asks once, so a stray click never spends Nectar
    if (confirming !== it.key) { confirming = it.key; msg = abilityWarning(g, it.price); return false; }
    confirming = null;
    const why = store.choose("buy", it.key === "seed-rare" ? { item: it.key, trait } : { item: it.key });
    msg = why ? `That didn't work: ${why}.` : it.kind === "ornament" ? `${it.name} is in your garden now.` : it.kind === "shirt" ? `${it.name} is yours. Wear it whenever you like.` : it.kind !== "seed" ? `Your ${it.name.toLowerCase()} ${it.kind} is up. Switch back whenever you like.` : it.key === "seed-golden" ? "Your plant will come out golden." : "Your plant will come out with that look.";
    return !why;
  }
  function wear(shirt: string) { store.setLook({ shirt }); }
  const swatch = (k: string) => (SHIRTS as Record<string, readonly string[]>)[k] ?? SHIRTS.sage;
</script>

<div class="veil" role="presentation" onclick={onclose}></div>
<div class="sheet ui-glass" role="dialog" aria-modal="true" aria-labelledby="sh-title" in:riseIn use:dialog={{ onescape: onclose }}>
  <header>
    <div>
      <h2 id="sh-title">Nectar shop</h2>
      <p>Looks for your garden and gardener. Your gardener's abilities come first; this is for what's left.</p>
    </div>
    <span class="purse" aria-label="{nectar} Nectar to spend"><i aria-hidden="true"></i>{nectar}</span>
    <button class="x" type="button" aria-label="Close" onclick={onclose}>×</button>
  </header>
  <div class="chips" role="radiogroup" aria-label="Shop section" use:arrows={{ items: "button", pick: true }}>
    {#each [["garden", "Ornaments"], ["yard", "Colours"], ["gardener", "Shirts"], ["seeds", "Seeds"]] as [k, l]}
      <button type="button" role="radio" aria-checked={tab === k} class:on={tab === k} onclick={() => { tab = k as typeof tab; msg = ""; confirming = null; }}>{l}</button>
    {/each}
  </div>

  {#if tab === "yard"}
    <YardShop {nectar} {confirming} onbuy={buy} onlook={() => { confirming = null; msg = ""; }} />
  {:else if tab === "seeds"}
    <div class="seeds">
      <p class="note gold"><i aria-hidden="true"></i>{goldenLine(g)}</p>
      {#if g.growing}
        {@const p = g.growing}
        <div class="now">
          <PlantPic plant={{ species: p.species, golden: !!p.seedGolden, trait: p.seedTrait ?? null }} size={96} />
          <div><b>{speciesOf(p.species).name}</b><span>Growing now{p.seedGolden ? " · will be golden" : ""}{p.seedTrait ? ` · ${RARE_TRAITS.find((t) => t.key === p.seedTrait)?.name.toLowerCase()}` : ""}</span></div>
        </div>
      {:else}
        <p class="note">Seeds work on the plant you're growing. Pick one in the garden first.</p>
      {/if}
      {#each SHOP.filter((x) => x.kind === "seed") as it (it.key)}
        <div class="row">
          <div class="txt"><b>{it.name}</b><span>{it.about}</span>
            {#if it.key === "seed-rare"}
              <div class="traits" role="radiogroup" aria-label="Rare look" use:arrows={{ items: "button", pick: true }}>
                {#each g.growing ? looksFor(g.growing.species) : RARE_TRAITS as t}<button type="button" role="radio" aria-checked={trait === t.key} class:on={trait === t.key} onclick={() => { trait = t.key; confirming = null; }}>{t.name}</button>{/each}
              </div>
            {/if}
          </div>
          <button type="button" class="buy" disabled={!g.growing || nectar < it.price || (it.key === "seed-golden" && !!g.growing?.seedGolden)} class:ask={confirming === it.key} onclick={() => buy(it)}>{confirming === it.key ? `Buy for ${it.price}?` : `${it.price} Nectar`}</button>
        </div>
      {/each}
    </div>
  {:else}
    <div class="grid">
      {#each kindOf(tab === "garden" ? "ornament" : "shirt") as it (it.key)}
        {@const own = owns(it)}
        {@const gift = isGift(it)}
        <div class="card" class:own class:locked={gift && !own}>
          <span class="pic" aria-hidden="true">
            {#if it.kind === "ornament"}<svg viewBox="-50 -96 100 108" width="84" height="90">{@html PICS[it.art]}</svg>
            {:else}<svg viewBox="-30 -30 60 60" width="64" height="64"><path d="M-22 -14 l12 -10 q10 6 20 0 l12 10 l-7 9 l-6 -4 v29 h-18 v-29 l-6 4 z" fill={swatch(it.art)[0]} stroke="#1E1A14" stroke-width="2" stroke-linejoin="round"></path><path d="M-10 -24 q10 8 20 0" stroke={swatch(it.art)[1]} stroke-width="3" fill="none"></path></svg>{/if}
          </span>
          <span class="nm">{it.name}</span>
          <span class="meta">{gift ? (own ? "A level gift" : `Gift at level ${giftLevel(it.key)}`) : it.about}</span>
          {#if it.kind === "shirt" && own}
            <button type="button" class="buy" disabled={wearing === it.art} onclick={() => wear(it.art)}>{wearing === it.art ? "Wearing" : "Wear it"}</button>
          {:else if own}
            <span class="have">In your garden</span>
          {:else if !gift}
            <button type="button" class="buy" class:ask={confirming === it.key} disabled={nectar < it.price} onclick={() => buy(it)}>{confirming === it.key ? `Buy for ${it.price}?` : `${it.price} Nectar`}</button>
          {/if}
        </div>
      {/each}
      {#if tab === "gardener"}
        {#each BASE_SHIRTS as k}
          <div class="card own">
            <span class="pic" aria-hidden="true"><svg viewBox="-30 -30 60 60" width="64" height="64"><path d="M-22 -14 l12 -10 q10 6 20 0 l12 10 l-7 9 l-6 -4 v29 h-18 v-29 l-6 4 z" fill={swatch(k)[0]} stroke="#1E1A14" stroke-width="2" stroke-linejoin="round"></path></svg></span>
            <span class="nm">{k.charAt(0).toUpperCase() + k.slice(1)} shirt</span>
            <span class="meta">One you started with</span>
            <button type="button" class="buy" disabled={wearing === k} onclick={() => wear(k)}>{wearing === k ? "Wearing" : "Wear it"}</button>
          </div>
        {/each}
      {/if}
    </div>
  {/if}
  <!-- always there, so the sheet doesn't move under the pointer when it speaks -->
  <p class="msg" class:warn={!!confirming} role="status">{msg}</p>
</div>

<style>
  .veil { position: absolute; inset: 0; z-index: 30; background: rgba(10, 8, 6, 0.45); }
  .sheet { position: absolute; z-index: 31; left: 50%; top: 50%; translate: -50% -50%; width: min(900px, calc(100% - 64px)); max-height: 680px; display: flex; flex-direction: column; gap: 14px; padding: 22px 24px; border-radius: var(--r-panel); background: var(--paper-panel); color: var(--cream); font-family: var(--font-body); box-shadow: 0 30px 60px -20px rgba(0, 0, 0, 0.6); }
  header { display: flex; gap: 16px; align-items: flex-start; }
  header > div { flex: 1; }
  h2 { margin: 0; font: 600 var(--fs-title) var(--font-display); font-variation-settings: "SOFT" 100; }
  header p { margin: 4px 0 0; font-size: var(--fs-body); color: var(--ink-soft); }
  .purse { flex: none; display: flex; align-items: center; gap: 8px; height: 38px; padding: 0 14px; border-radius: 999px; background: rgba(241, 231, 210, 0.1); font: 700 var(--fs-body) var(--font-body); font-variant-numeric: tabular-nums; }
  .purse i { width: 12px; height: 15px; border-radius: 50% 50% 50% 50% / 60% 60% 40% 40%; background: #E9C25A; box-shadow: inset -2px -2px 0 rgba(0, 0, 0, 0.18); }
  .x { flex: none; width: 38px; height: 38px; border-radius: 999px; border: 1px solid var(--glass-line); background: transparent; color: var(--cream); font-size: var(--fs-title); line-height: 1; cursor: pointer; }
  .x:hover { background: rgba(241, 231, 210, 0.12); }
  .chips, .traits { display: flex; flex-wrap: wrap; gap: 6px; }
  .chips button, .traits button { height: 32px; padding: 0 14px; border-radius: 999px; border: 1px solid var(--glass-line); background: transparent; color: var(--cream); font: 600 var(--fs-small) var(--font-body); cursor: pointer; transition: background-color var(--t-quick); }
  .traits button { height: 28px; padding: 0 10px; font-size: var(--fs-small); }
  .chips button:hover, .traits button:hover { background: rgba(241, 231, 210, 0.12); }
  .chips button.on, .traits button.on { background: var(--chip); color: var(--chip-ink); border-color: transparent; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; overflow-y: auto; padding: 2px 4px 4px 2px; margin-right: -8px; }
  .card { display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 12px 10px; border-radius: var(--r-card); border: 1px solid var(--glass-line); background: rgba(241, 231, 210, 0.06); text-align: center; }
  .card.own { border-color: rgba(196, 224, 138, 0.5); }
  .card.locked { color: var(--ink-soft); }
  .card.locked .pic { opacity: 0.55; filter: grayscale(0.8); }
  .pic { height: 92px; display: flex; align-items: flex-end; justify-content: center; }
  .pic svg { overflow: visible; }
  .nm { font-size: var(--fs-body); font-weight: 700; }
  .meta { font-size: var(--fs-small); color: var(--ink-soft); min-height: 30px; }
  .have { margin-top: 4px; font-size: var(--fs-small); font-weight: 700; color: #C4E08A; }
  .buy { margin-top: 4px; height: 32px; padding: 0 14px; border-radius: 999px; border: 0; background: var(--chip); color: var(--chip-ink); font: 700 var(--fs-small) var(--font-body); cursor: pointer; white-space: nowrap; }
  .buy.ask { background: #E9C25A; color: var(--ink); }
  .buy:disabled { opacity: 0.45; cursor: default; }
  .seeds { display: flex; flex-direction: column; gap: 10px; overflow-y: auto; }
  .gold { display: flex; align-items: center; gap: 8px; }
  .gold i { flex: none; width: 9px; height: 9px; border-radius: 3px; rotate: 45deg; background: #E9C25A; color: var(--ink); }
  .now { display: flex; align-items: center; gap: 14px; padding: 8px 12px; border-radius: var(--r-card); background: rgba(241, 231, 210, 0.06); }
  .now div { display: flex; flex-direction: column; }
  .now span, .txt span { font-size: var(--fs-small); color: var(--ink-soft); }
  .row { display: flex; align-items: center; gap: 14px; padding: 12px 14px; border-radius: var(--r-card); border: 1px solid var(--glass-line); }
  .txt { flex: 1; display: flex; flex-direction: column; gap: 4px; }
  .note { margin: 0; font-size: var(--fs-body); color: var(--ink-soft); }
  button:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
  .msg { flex: none; min-height: 1.4em; margin: -4px 0 -8px; line-height: 1.4; font-size: var(--fs-body); color: #C4E08A; }
  .msg.warn { color: #F2CF7A; }
</style>
