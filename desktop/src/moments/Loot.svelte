<script lang="ts">
  // The loot pouch: open it, see what's inside and how it compares with what you have, and take it or keep
  // it for later. Gear only comes from pests, so nothing is ever thrown away. Enter works on every step.
  import WorldBackdrop from "../ui/WorldBackdrop.svelte";
  import { dialog } from "../ui/dialog";
  import { fit } from "../lib/fit";
  import { store } from "../game/store.svelte";
  import { shrubAwake } from "../art/shrubert-home";
  import type { LootInfo } from "./moment";

  let { I, onequip, onnext }: { I: LootInfo; /** Says why it couldn't be put on, if it couldn't. */ onequip: () => string | null | undefined | void; onnext: () => void } = $props();

  const RARITY = {
    common: { name: "Common", colour: "#CFC6B0", rays: 0.06 }, uncommon: { name: "Uncommon", colour: "#8DB86A", rays: 0.12 },
    rare: { name: "Rare", colour: "#7FB0D9", rays: 0.18 }, heirloom: { name: "Heirloom", colour: "#E9C25A", rays: 0.26 },
  };
  const R = $derived(RARITY[I.rarity]);
  let open = $state(false);
  let said = $state("");
  const done = $derived(said || (I.on ? (I.held ? "Already in your hand: it beats your old one." : "You're wearing it already: it beats your old one.") : ""));
  function equip() { said = onequip() || "Equipped. Your gardener uses it next round."; }
  function keep() { said = "Kept. Swap it in any time from Gardener."; }
  /** Each step's main button has the keyboard as soon as it's there. */
  const main = (n: HTMLElement) => { n.focus({ preventScroll: true }); };
  const shrub = shrubAwake("sh-cheer", { hi: "#c4e08a", body: "#9bc65e", shade: "#739f45" }, "lts");
</script>

<WorldBackdrop />
<div class="loot" role="dialog" aria-modal="true" aria-labelledby="loot-title" use:dialog style="--r: {R.colour}">
  <svg class="pal l hi-cheer" viewBox="0 0 176 200" width="150" height="170" aria-hidden="true"><g transform="translate(14 -6)"><g class="hx-happy">{@html I.heroSvg}</g></g></svg>
  {#if store.data.settings.shrubert}<svg class="pal r" viewBox="0 0 140 170" width="104" height="126" aria-hidden="true">{@html shrub}</svg>{/if}

  <p class="from">{I.from || "You found"}</p>
  <h2 id="loot-title" aria-live="polite">{open ? I.name : "A loot pouch"}</h2>

  {#if !open}
    <button type="button" class="pouch" data-autofocus onclick={() => (open = true)} aria-label="Open the loot pouch">
      <svg aria-hidden="true" viewBox="-70 -90 140 120" width="230" height="197">
        <path d="M-58 21C-40 11 40 11 58 21C44 33 -44 33 -58 21Z" fill="#14110C" opacity="0.3"></path>
        <g class="bag">
          <path d="M-46 18 C-58 -22 -38 -62 -16 -70 L16 -70 C38 -62 58 -22 46 18 Z" fill="#B88A52" stroke="#1E1A14" stroke-width="2.6" stroke-linejoin="round"></path>
          <path d="M-30 8 C-38 -20 -26 -46 -12 -54" stroke="#D8AE72" stroke-width="5" fill="none" stroke-linecap="round"></path>
          <path d="M30 10 C34 -14 30 -34 22 -46" stroke="#9C7244" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.7"></path>
          <path d="M-20 -70 C-28 -86 -12 -94 0 -82 C12 -94 28 -86 20 -70" fill="#9C7244" stroke="#1E1A14" stroke-width="2.2" stroke-linejoin="round"></path>
          <path d="M-22 -69 L22 -69" stroke="#1E1A14" stroke-width="8" stroke-linecap="round"></path>
          <path d="M-22 -69 L22 -69" stroke="#E3B341" stroke-width="4.6" stroke-linecap="round"></path>
          <path d="M-6 -69C-13 -77 -14 -62 -6 -67C-9 -56 -3 -53 0 -65C4 -53 10 -56 6 -67C14 -62 13 -77 6 -69C3 -73 -3 -73 -6 -69Z" fill="#E3B341" stroke="#1E1A14" stroke-width="1.6" stroke-linejoin="round"></path>
        </g>
      </svg>
      <span class="go">Open it</span>
    </button>
  {:else}
    <div class="find">
      <div class="gear">
        <div class="rays" aria-hidden="true" style="opacity: {R.rays}"></div>
        <span class="tag">{R.name}</span>
        <svg use:fit aria-hidden="true" width="180" height="180">{@html I.svg}</svg>
        <span class="slot">{I.slotName}</span>
      </div>
      <div class="info">
        {#if I.compareText}<span class="than">{I.compareText}</span>{/if}
        {#if I.rows.length}
          <div class="rows">{#each I.rows as row}<span>{row.label}</span><span class="old">{row.old}</span><b style="color: {row.color}">{row.now}</b>{/each}</div>
        {/if}
        {#if I.bars.length}
          <p class="better">{I.bars[0].pct > I.bars[1].pct ? "It hits harder." : I.bars[0].pct < I.bars[1].pct ? "It doesn't hit as hard." : "It hits just as hard."}</p>
          <div class="bars" aria-hidden="true">{#each I.bars as b, i}<span>{b.name}</span><span class="meter" class:old={i}><span style="width: {b.pct}%"></span></span>{/each}</div>
        {/if}
        {#if I.dupe}<p class="dupe">{I.dupeText}</p>{/if}
        {#if I.note}<p class="note">{I.note}</p>{/if}
        {#if done}
          <p class="done" role="status">{done}</p>
          <div class="btns"><button type="button" class="go" use:main onclick={onnext}>Carry on</button></div>
        {:else}
          <div class="btns">{#if I.dupe}<button type="button" class="go" use:main onclick={keep}>Keep it as a spare</button><button type="button" class="ghost" onclick={equip}>Equip it</button>
            {:else}<button type="button" class="go" use:main onclick={equip}>Equip it</button><button type="button" class="ghost" onclick={keep}>Keep it for later</button>{/if}</div>
        {/if}
      </div>
    </div>
  {/if}
</div>

<style>
  .loot { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; padding: 84px 24px 24px; box-sizing: border-box; background: rgba(20, 17, 12, 0.5); color: #f4ecda; font: var(--fs-body) var(--font-body); }
  .from { margin: 0; font-size: var(--fs-small); font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: #f2d98a; }
  h2 { margin: 4px 0 0; font: 600 var(--fs-display) var(--font-display); font-variation-settings: "SOFT" 100; font-variant-numeric: lining-nums; }
  svg { overflow: visible; }
  .pal { position: absolute; }
  .pal.l { left: 70px; bottom: 26px; }
  .pal.r { right: 90px; bottom: 34px; }

  .pouch { display: flex; flex-direction: column; align-items: center; gap: 18px; margin-top: 56px; padding: 10px; border: 0; background: none; font: inherit; cursor: pointer; transition: transform var(--t-quick); }
  .pouch:hover { transform: translateY(-3px); }
  .bag { transform-origin: 0 18px; animation: wobble 2.2s ease-in-out infinite; }
  .go { display: inline-grid; place-items: center; height: 44px; padding: 0 24px; border: 0; border-radius: var(--r-pill); background: var(--cta); color: #fbf4e4; box-shadow: 0 3px 0 var(--cta-shadow); font: 600 var(--fs-body) var(--font-body); cursor: pointer; }
  .go:hover, .pouch:hover .go { background: var(--cta-hi); }
  .ghost { height: 44px; padding: 0 18px; border-radius: var(--r-pill); border: 1px solid rgba(241, 231, 210, 0.35); background: transparent; color: inherit; font: 600 var(--fs-body) var(--font-body); cursor: pointer; }
  .ghost:hover { background: rgba(241, 231, 210, 0.14); }
  .pouch:focus-visible { outline: none; }
  button:focus-visible:not(.pouch), .pouch:focus-visible .go { outline: 3px solid var(--focus); outline-offset: 4px; }

  .find { display: flex; align-items: center; justify-content: center; gap: 26px; margin-top: 30px; }
  .gear { position: relative; flex: none; width: 260px; height: 330px; box-sizing: border-box; display: flex; flex-direction: column; align-items: center; justify-content: space-between; padding: 18px 16px; overflow: hidden; border-radius: 24px; border: 3px solid var(--r); background: #2e3524; box-shadow: 0 0 40px -6px var(--r); animation: flip 0.7s cubic-bezier(0.2, 0.8, 0.3, 1.2) both; }
  .gear > * { position: relative; }
  .gear > .rays { position: absolute; left: 50%; top: 46%; width: 520px; height: 520px; margin: -260px 0 0 -260px; background: repeating-conic-gradient(var(--r) 0deg 8deg, transparent 8deg 24deg); animation: spin 14s linear infinite; }
  .tag { padding: 4px 12px; border-radius: 999px; background: var(--r); color: #1e1a14; font-size: var(--fs-small); font-weight: 700; letter-spacing: 0.06em; }
  .slot { font-weight: 600; text-align: center; text-wrap: balance; }
  .info { width: 440px; box-sizing: border-box; display: flex; flex-direction: column; gap: 12px; padding: 20px 22px; border-radius: 22px; border: 1px solid var(--paper-edge); background: var(--paper-panel); color: var(--ink-on-panel); animation: arrive 0.45s 0.35s ease-out both; }
  .than { font-size: var(--fs-small); font-weight: 600; color: var(--ink-soft); }
  .rows { display: grid; grid-template-columns: 1fr auto auto; gap: 8px 14px; align-items: baseline; font-variant-numeric: tabular-nums; }
  .better { font-weight: 600; }
  .bars { display: grid; grid-template-columns: auto 1fr; gap: 8px 14px; align-items: center; }
  .meter { height: 8px; border-radius: 999px; background: rgba(20, 17, 12, 0.5); overflow: hidden; }
  .meter > span { display: block; height: 100%; border-radius: 999px; background: var(--leaf); }
  .meter.old > span { background: rgba(241, 231, 210, 0.5); }
  .old { color: var(--ink-soft); }
  p { margin: 0; line-height: 1.4; }
  .dupe, .done { padding: 10px 14px; border-radius: 12px; background: rgba(241, 231, 210, 0.08); }
  .done { background: rgba(157, 187, 106, 0.22); font-weight: 600; }
  .note { font-size: var(--fs-small); color: var(--ink-soft); }
  .btns { display: flex; gap: 10px; margin-top: 2px; padding-bottom: 3px; }

  @keyframes wobble { 0%, 60%, 100% { transform: rotate(0); } 66% { transform: rotate(-6deg); } 72% { transform: rotate(5deg); } 78% { transform: rotate(-3deg); } 84% { transform: rotate(0); } }
  @keyframes flip { from { opacity: 0; transform: perspective(900px) rotateY(90deg) scale(0.8); } }
  @keyframes spin { to { transform: rotate(360deg); } }
  @keyframes arrive { from { opacity: 0; transform: translateY(10px); } }
  @media (prefers-reduced-motion: reduce) { .bag, .gear, .gear > .rays, .info { animation: none; } .pouch { transition: none; } }
</style>
