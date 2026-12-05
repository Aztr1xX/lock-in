<script lang="ts">
  // Feeds the Hero screen: your gear and abilities, and the choices it can make.
  import Hero from "./Hero.svelte";
  import { store } from "../game/store.svelte";
  import { T } from "../game/tuning";
  import { BASES, BRANCHES, SLOT_BASES, region, nodeId } from "../game/content";
  import { itemName, itemPerk, itemPower, fmtPower, previewDamage, N } from "../game/engine";
  import { gearOf } from "../game/view";
  import { heroSvg, gearSvg } from "../art/hero";
  import type { Item } from "../game/types";

  let { tab = "gear" }: { tab?: "gear" | "abilities" } = $props();
  const g = $derived(store.game);
  const look = $derived(store.data.profile.look);
  const hero = $derived(heroSvg(look, gearOf(g), "herohero"));
  const helpers = $derived({
    T, BASES, BRANCHES, SLOT_BASES, region, nodeId, N,
    itemName, itemPerk, itemPower, fmtPower, previewDamage,
    cap: (s: string) => s.charAt(0).toUpperCase() + s.slice(1),
    gearSvg: (it: Item) => gearSvg(it.slot, BASES[it.base].art, it.rarity, look, "hi" + it.id.replace(/[^A-Za-z0-9]/g, "")),
  });
</script>

<div class="scroll"><Hero game={g} {helpers} heroSvg={hero} {tab} seen={store.data.seen}
  hatOn={look.hat !== false} setHatOn={(on: boolean) => store.setLook({ hat: on })}
  choose={(k: any, f: any) => store.choose(k, f)} markSeen={(k: string) => store.markSeen(k)} /></div>

<style>
  .scroll { position: absolute; inset: 0; overflow-y: auto; display: flex; flex-direction: column; }
  .scroll > :global(.dc-root) { flex: 1 0 auto; display: flex; flex-direction: column; }
  .scroll > :global(.dc-root > div:first-child) { flex: 1 0 auto; }
</style>
