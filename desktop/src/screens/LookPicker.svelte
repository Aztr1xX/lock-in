<script lang="ts">
  // Your gardener's looks: skin, hair, shirt and hat. The first run and Hero share it.
  import { SKIN, HAIRC, HAIRS, SHIRTS } from "../art/hero";
  import { BASE_SHIRTS, lookItem, GIFTS, SHOP } from "../game/extras";
  import type { Look } from "../game/types";

  let { look, owned = new Set(), onpick }: { look: Look; /** Shop shirts you have, on top of the six everyone starts with. */ owned?: Set<string>; onpick: (part: Partial<Look>) => void } = $props();
  const shirts = $derived([...BASE_SHIRTS, ...[...SHOP, ...GIFTS].filter((x) => x.kind === "shirt" && owned.has(x.key)).map((x) => x.art)]);
  const shirtName = (k: string) => (lookItem(`shirt-${k}`)?.name ?? `${k} shirt`).toLowerCase();
  const colour = (from: Record<string, readonly string[]>, k: string) => from[k][0];
</script>

<div class="look">
  <div role="group" aria-labelledby="lk-skin"><h2 id="lk-skin">Skin</h2><div class="row">
    {#each Object.keys(SKIN) as k (k)}<button type="button" class="sw" aria-label="{k} skin" aria-pressed={look.skin === k} style="background: {colour(SKIN, k)}" onclick={() => onpick({ skin: k })}></button>{/each}
  </div></div>
  <div role="group" aria-labelledby="lk-hair"><h2 id="lk-hair">Hair</h2><div class="row tight">
    {#each HAIRS as [k, label] (k)}<button type="button" class="chip" aria-pressed={look.hair === k} onclick={() => onpick({ hair: k })}>{label}</button>{/each}
  </div></div>
  <div role="group" aria-labelledby="lk-hairc"><h2 id="lk-hairc">Hair colour</h2><div class="row">
    {#each Object.keys(HAIRC) as k (k)}<button type="button" class="sw" aria-label="{k} hair" aria-pressed={look.hairColor === k} style="background: {colour(HAIRC, k)}" onclick={() => onpick({ hairColor: k })}></button>{/each}
  </div></div>
  <div role="group" aria-labelledby="lk-shirt"><h2 id="lk-shirt">Shirt</h2><div class="row">
    {#each shirts as k (k)}<button type="button" class="sw" aria-label={shirtName(k)} aria-pressed={look.shirt === k} style="background: {colour(SHIRTS, k)}" onclick={() => onpick({ shirt: k })}></button>{/each}
  </div></div>
  <div role="group" aria-labelledby="lk-hat"><h2 id="lk-hat">Hat</h2><div class="row tight">
    <button type="button" class="chip" aria-pressed={look.hat} onclick={() => onpick({ hat: true })}>Hat on</button>
    <button type="button" class="chip" aria-pressed={!look.hat} onclick={() => onpick({ hat: false })}>No hat</button>
  </div></div>
</div>

<style>
  .look { display: flex; flex-direction: column; gap: 18px; }
  h2 { margin: 0 0 8px; font: 700 var(--fs-small) var(--font-body); color: var(--ink-soft); }
  .row { display: flex; flex-wrap: wrap; gap: 10px; }
  .tight { gap: 6px; }
  .sw { width: 36px; height: 36px; padding: 0; border: 2px solid #2a2418; border-radius: var(--r-pill); cursor: pointer; transition: transform var(--t-quick); }
  .sw:hover { transform: scale(1.1); }
  .sw[aria-pressed="true"] { box-shadow: 0 0 0 3px #2b2620, 0 0 0 6px var(--leaf); }
  .chip { height: 36px; padding: 0 14px; border: 1px solid rgba(241, 231, 210, 0.26); border-radius: var(--r-pill); background: transparent; color: var(--ink-on-panel); font-weight: 600; cursor: pointer; transition: background-color var(--t-quick); }
  .chip:hover { background: var(--hover-on-panel); }
  .chip[aria-pressed="true"] { background: var(--chip); color: var(--chip-ink); }
  button:focus-visible { outline: 3px solid var(--focus); outline-offset: 3px; }
</style>
