<script lang="ts">
  // The break's cards: what else the last round brought (news.ts decides which). A card with
  // something to look at opens it over the break, which keeps counting underneath.
  import { store } from "../game/store.svelte";
  import { gearSvg } from "../art/hero";
  import { BASES } from "../game/content";
  import { fit } from "../lib/fit";
  import { TAB_ICONS } from "../ui/icons";
  import PlantPic from "../garden/PlantPic.svelte";
  import Foe from "../ui/Foe.svelte";
  import Nectar from "../ui/Nectar.svelte";
  import type { RoundOutcome } from "../game/types";
  import { news, type NewsAction, type NewsCard } from "./news";

  let { outcome, onopen }: { outcome: RoundOutcome; onopen: (to: NewsAction) => void } = $props();
  const cards = $derived(news(outcome, store.game));
  let done = $state<string[]>([]);
  function open(c: NewsCard) { done = [...done, c.key]; onopen(c.action!.to); }
</script>

{#if cards.length}
  <ul class="news" aria-label="What else this round brought">
    {#each cards as c (c.key)}
      <li class="card item rv-in">
        <span class="pic" aria-hidden="true">
          {#if c.pic.kind === "level"}<b class="lv">{c.pic.level}</b>
          {:else if c.pic.kind === "plant"}<PlantPic plant={c.pic.plant} size={48} />
          {:else if c.pic.kind === "gear"}<svg use:fit width="42" height="42" style="overflow: visible">{@html gearSvg(c.pic.item.slot, BASES[c.pic.item.base].art, c.pic.item.rarity, store.look, "nw", c.pic.item.region)}</svg>
          {:else if c.pic.kind === "pest"}{@const b = c.pic.key === "arrived" ? outcome.arrived : outcome.wandered}{#if b}<Foe boss={b} size={46} />{/if}
          {:else if c.pic.kind === "nectar"}<Nectar size={22} />
          {:else if c.pic.kind === "packet"}<svg viewBox="-20 -52 40 56" width="32" height="44"><g transform="rotate(-5)" stroke="#2B2118" stroke-width="2.2" stroke-linejoin="round"><rect x="-17" y="-48" width="34" height="48" rx="3" fill="#F4EAD6" /><rect x="-17" y="-48" width="34" height="10" rx="2" fill="#E3B341" /><path d="M0 -8 V-20 M0 -14 q-8 0 -9 -7 q8 0 9 7 M0 -18 q8 0 9 -7 q-8 0 -9 7" fill="#9BC65E" stroke-width="1.6" /></g></svg>
          {:else if c.pic.kind === "rain"}<svg viewBox="0 0 40 40" width="40" height="40" fill="#8EC1DE" stroke="#2B2118" stroke-width="2"><path d="M12 12 q6 9 6 13 a6 6 0 0 1 -12 0 q0 -4 6 -13 Z" /><path d="M28 8 q6 9 6 13 a6 6 0 0 1 -12 0 q0 -4 6 -13 Z" /></svg>
          {:else}<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">{@html TAB_ICONS[c.pic.kind === "map" ? "map" : c.pic.tab]}</svg>{/if}
        </span>
        <span class="txt"><b>{c.title}</b>{#if c.text}<span>{c.text}</span>{/if}
          {#if c.action && !done.includes(c.key)}<button type="button" class="rv-btn" onclick={() => open(c)}>{c.action.label}</button>{/if}</span>
      </li>
    {/each}
  </ul>
{/if}

<style>
  .news { width: 300px; max-height: 100%; overflow-y: auto; margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 10px; }
  .item { flex: none; display: flex; gap: 12px; align-items: center; padding: 11px 15px 11px 11px; border-radius: 18px; }
  .pic { flex: none; width: 48px; min-height: 44px; display: grid; place-items: center; color: var(--gold); }
  .lv { width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center; background: #33502a; color: #f4ecda; box-shadow: 0 0 0 2px var(--gold); font: 600 var(--fs-lead) var(--font-display); font-variant-numeric: lining-nums; }
  .txt { min-width: 0; display: flex; flex-direction: column; align-items: flex-start; gap: 2px; font-size: var(--fs-small); line-height: 1.4; }
  .txt > b { font-size: var(--fs-body); line-height: 1.3; }
  .txt > span { color: var(--ink-soft); }
  .txt button { margin-top: 5px; }
</style>
