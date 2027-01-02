<script lang="ts">
  // The six ability choices, each one from two. A choice opens at its level, costs Nectar once, and
  // can be swapped for free (the swap starts the next study day).
  import { store } from "../game/store.svelte";
  import { PAIRS, type Side } from "../game/content";
  import { sideOn } from "../game/engine";
  import { T } from "../game/tuning";
  import AbilityPic from "../ui/AbilityPic.svelte";
  import Nectar from "../ui/Nectar.svelte";
  import { riseIn } from "../ui/motion";

  const g = $derived(store.game);
  const nectar = $derived(Math.floor(g.nectar + 1e-9));
  let msg = $state("");
  const SIDES: Side[] = ["a", "b"];

  const pairs = $derived(PAIRS.map((p, i) => {
    const c = g.picks[i], kept = g.kept.includes(i), level = T.abilityLevel[i], cost = T.abilityNectar[i];
    const state = kept ? "kept" : c ? "picked" : g.level < level ? "locked" : nectar < cost ? "short" : "open";
    const now = c ? sideOn(c, g.today) : null;
    return {
      i, ask: p.ask, state, cost,
      tag: { kept: "Both, for good", picked: now !== c?.side ? "Swapped" : "Picked", locked: `Level ${level}`, short: `Needs ${cost} Nectar`, open: "Pick one" }[state],
      sides: SIDES.map((s) => ({
        s, ...p[s], on: kept || c?.side === s, off: !!c && c.side !== s,
        note: c && now !== c.side ? (c.side === s ? "Starts tomorrow" : "On until tomorrow") : "",
      })),
    };
  }));

  function pick(i: number, side: Side) {
    const had = g.picks[i], name = PAIRS[i][side].name;
    const why = store.choose("pick", { pair: i, side });
    msg = why ? `That didn't work: ${why}.` : !had ? `${name} is yours, from your next round.` : sideOn(store.game.picks[i]!, g.today) === side ? `Back to ${name}.` : `${name} starts tomorrow.`;
  }
</script>

<div class="pairs">
  {#each pairs as p (p.i)}
    <section class="panel pair {p.state}" aria-label={p.ask} in:riseIn={{ i: p.i }}>
      <header><h2>{p.ask}</h2><span class="tag">{p.tag}{#if p.state === "locked"}<span class="cost"><Nectar size={11} /> {p.cost}<span class="sr"> Nectar</span></span>{/if}</span></header>
      {#if p.state === "locked"}<p class="later">{p.sides[0].name} or {p.sides[1].name}</p>
      {:else}<div class="two">
        {#each p.sides as a (a.s)}
          {@const act = p.state === "open" || a.off}
          <svelte:element this={act ? "button" : "div"} type={act ? "button" : undefined} role={act ? "button" : "group"} class="ab" class:on={a.on} class:off={a.off} class:act
            aria-label={act ? `${a.off ? "Swap to" : "Pick"} ${a.name}. ${a.rule}${a.off ? " Free, starts tomorrow." : ` ${p.cost} Nectar.`}` : a.name} onclick={act ? () => pick(p.i, a.s) : undefined}>
            <AbilityPic key={a.key} size={104} />
            <h3>{a.name}</h3>
            <p>{a.rule}</p>
            {#if p.state === "open"}<span class="price"><Nectar size={11} /> {p.cost} Nectar</span>{:else if a.note}<span class="price">{a.note}</span>{/if}
            {#if a.off}<span class="swap">Swap</span>{/if}
          </svelte:element>
        {/each}
        <i aria-hidden="true">{p.state === "kept" ? "and" : "or"}</i>
      </div>{/if}
    </section>
  {/each}
</div>
<p class="foot board" role="status">{msg || (pairs.some((p) => p.state !== "locked") ? "Swapping is free. It starts tomorrow." : `Your first choice opens at level ${T.abilityLevel[0]}.`)}</p>

<style>
  .pairs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; align-items: start; }
  .later { margin: 0; padding: 0 4px; color: var(--ink-soft); }
  .pair { padding: 11px 14px 12px; }
  .pair:not(.locked) { align-self: stretch; display: flex; flex-direction: column; } /* as tall as its neighbours */
  header { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 0 4px 9px; }
  h2, h3 { margin: 0; font-family: var(--font-display); font-weight: 600; }
  h2 { font-size: var(--fs-lead); line-height: 1.2; }
  .tag { flex: none; display: inline-flex; gap: 10px; font-size: var(--fs-small); font-weight: 700; color: #cfe3a4; font-variant-numeric: tabular-nums; }
  .locked .tag, .short .tag, .open .tag { color: #f6dc92; }
  .cost, .price { display: inline-flex; align-items: center; gap: 5px; }
  .two { position: relative; display: grid; grid-template-columns: 1fr 1fr; flex: 1; gap: 26px; }
  .ab { position: relative; min-height: 226px; padding: 12px 5px 10px; border: 0; border-radius: 16px; background: transparent; color: inherit; font: inherit; text-align: center; display: flex; flex-direction: column; align-items: center; }
  h3 { margin-top: 8px; font-size: var(--fs-lead); }
  .ab p { text-wrap: balance; margin: 4px 0 0; font-size: var(--fs-small); line-height: 1.35; color: var(--ink-on-panel); }
  .ab.on { background: var(--picked); box-shadow: inset 0 0 0 2.5px var(--leaf); }
  .off > :global(svg) { opacity: 0.55; }
  .act { cursor: pointer; transition: background-color var(--t-quick), transform var(--t-quick); }
  .act:hover { background: var(--hover-on-panel); transform: translateY(-2px); }
  .act:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
  .open .ab { box-shadow: inset 0 0 0 2px rgba(246, 220, 146, 0.75); }
  .price { margin-top: auto; padding-top: 6px; font-size: var(--fs-small); font-weight: 700; color: #fae7ae; }
  .swap { position: absolute; top: 8px; right: 11px; font-size: var(--fs-small); font-weight: 700; text-decoration: underline; text-underline-offset: 3px; }
  i { position: absolute; left: 50%; top: 42%; translate: -50% -50%; padding: 2px 4px 4px; border-radius: 8px; background: var(--paper-panel); color: var(--ink-soft); font: italic 600 var(--fs-body)/1 var(--font-display); pointer-events: none; }
  .foot { width: fit-content; margin: 12px auto 0; padding: 7px 18px; border-radius: var(--r-pill); color: var(--ink-on-panel); text-align: center; font-weight: 600; font-size: var(--fs-body); }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  @media (prefers-reduced-motion: reduce) { .act { transition: none; } }
</style>
