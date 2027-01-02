<script lang="ts">
  // The bloom: a fully grown plant opens its buds, and only now do you see its colour. The colour
  // is fixed by the plant (its id), so this is a reveal, not a roll. Rarer colours get a bigger
  // moment. Click anywhere while it opens to skip to the end. Then a few seeds to grow next: Shrubert
  // has already planted one, so choosing is never a must.
  import WorldBackdrop from "../ui/WorldBackdrop.svelte";
  import PlantPic from "../garden/PlantPic.svelte";
  import { clayPot } from "../round/scenes/room";
  import { plantRarity } from "../art/plants";
  import { speciesOf } from "../game/engine";
  import { RARE_TRAITS } from "../game/content";
  import { store } from "../game/store.svelte";
  import { T } from "../game/tuning";
  import { hm } from "../game/view";
  import { dialog } from "../ui/dialog";
  import type { GardenPlant } from "../game/types";

  let { plant, newKind = false, newColour = false, more = 0, onopen, onnext }: {
    plant: GardenPlant; newKind?: boolean; newColour?: boolean; more?: number; /** The buds open. */ onopen?: () => void; onnext: () => void;
  } = $props();

  const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const name = $derived(speciesOf(plant.species).name);
  const rar = $derived(plantRarity(plant));
  const trait = $derived(plant.trait ? RARE_TRAITS.find((t) => t.key === plant.trait)?.name ?? plant.trait : "");
  // closed buds, then they open; the words arrive once it has bloomed
  let phase = $state<"bud" | "open" | "done">(reduced ? "done" : "bud");
  let told = false;
  $effect(() => { if (phase !== "bud" && !told) { told = true; onopen?.(); } });
  $effect(() => {
    if (reduced) return;
    const a = setTimeout(() => (phase = "open"), 1300);
    const b = setTimeout(() => (phase = "done"), 2100);
    return () => { clearTimeout(a); clearTimeout(b); };
  });
  // it stands in the pot it grew up in
  const pot = clayPot(70, 100, 108, "#b05f42", (c) => c);
  const g = $derived(store.game);
  // the seeds on offer, unless you've moved on to something else since
  const seeds = $derived(g.growing && g.seeds.includes(g.growing.species) ? g.seeds : []);
  const waiting = $derived(g.growing ? Math.floor(g.growing.grown) : 0);
  const cards = $derived.by(() => {
    const all = seeds.map((k) => speciesOf(k)), by = [...all].sort((a, b) => a.bloomMin - b.bloomMin);
    const perRound = store.data.settings.roundMin * T.grades.good.mult;
    return all.map((sp) => {
      const n = Math.max(1, Math.ceil((sp.bloomMin - waiting) / perRound));
      return { key: sp.key, name: sp.name, fresh: !g.kindsFinished.has(sp.key), planted: sp.key === g.growing?.species,
        pace: sp.key === g.growing?.species ? "Shrubert's pick" : sp === by[0] ? "Quick" : sp === by[by.length - 1] ? "Slow" : "In between", rounds: `about ${n} ${n === 1 ? "round" : "rounds"}` };
    });
  });
  let msg = $state("");
  function choose(species: string) {
    const why = species === g.growing?.species ? null : store.choose("grow", { species });
    if (why) msg = `That didn't work: ${why}.`; else onnext();
  }
  function skip() { if (phase !== "done") phase = "done"; }
  // petals thrown out when it opens: more of them for a rarer plant
  const petals = $derived(Array.from({ length: [10, 16, 26][rar.tier] + (plant.golden ? 6 : 0) }, (_, i) => {
    const a = (i / ([10, 16, 26][rar.tier] + (plant.golden ? 6 : 0))) * Math.PI * 2 + (i % 3) * 0.3;
    const d = 120 + ((i * 37) % 90);
    return { x: Math.cos(a) * d, y: Math.sin(a) * d * 0.7 - 40, r: (i * 47) % 360, c: plant.golden && i % 4 === 0 ? "#F2CF5B" : i % 3 ? rar.colour?.p ?? "#F4B6C2" : rar.colour?.t ?? "#FFFFFF", delay: (i % 5) * 30 };
  }));
  function onkey(e: KeyboardEvent) {
    if (e.key !== "Enter" && e.key !== " " && e.key !== "Escape") return;
    if (phase === "done" && e.key !== "Escape" && (e.target as HTMLElement | null)?.closest?.("button")) return; // a seed or a button of its own
    e.preventDefault();
    if (phase !== "done") skip(); else onnext();
  }
</script>

<svelte:window onkeydown={onkey} />
<WorldBackdrop />
<div class="bloom t{rar.tier}" class:golden={plant.golden} class:opened={phase !== "bud"} class:done={phase === "done"} role="dialog" aria-modal="true" aria-label="{name} bloomed" style="--r: {rar.color}; --p: {rar.colour?.p ?? '#F4B6C2'}" onclick={skip} onkeydown={() => {}} tabindex="-1" use:dialog>
  <div class="dim"></div>
  <div class="stage">
    <div class="rays" aria-hidden="true"></div>
    <div class="glow" aria-hidden="true"></div>
    <div class="ring" aria-hidden="true"></div>
    <div class="ground" aria-hidden="true"></div>
    <svg class="pot" aria-hidden="true" viewBox="0 0 140 110" width="140" height="110">{@html pot.back}</svg>
    <div class="plant bud" aria-hidden="true"><PlantPic plant={{ species: plant.species }} stage={3} size={220} soil={false} /></div>
    <div class="plant full"><PlantPic plant={plant} stage={4} size={220} soil={false} /></div>
    <svg class="pot" aria-hidden="true" viewBox="0 0 140 110" width="140" height="110">{@html pot.front}</svg>
    {#if phase !== "bud"}
      <div class="petals" aria-hidden="true">
        {#each petals as pt}<i style="--x: {pt.x}px; --y: {pt.y}px; --rot: {pt.r}deg; --c: {pt.c}; --d: {pt.delay}ms"></i>{/each}
      </div>
    {/if}
  </div>

  <div class="words" aria-live="polite">
    {#if phase === "bud"}
      <p class="kicker">Fully grown</p>
      <h2>Your {name.toLowerCase()} is opening</h2>
    {:else}
      <p class="kicker">Fully grown</p>
      <h2>Your {name.toLowerCase()} bloomed</h2>
      {#if phase === "done"}
        <p class="colour"><span class="cw"><i class="sw" aria-hidden="true"></i>{rar.colour?.name}</span><span class="chip"><i class="s{rar.tier}"></i>{rar.name}{rar.odds ? `, ${rar.odds}` : rar.byLook ? " look" : ""}</span></p>
        {#if trait || plant.golden}
          <p class="extra">
            {#if trait}<span>Rare look: <b>{trait}</b></span>{/if}
            {#if plant.golden}<span class="gold">Golden</span>{/if}
          </p>
        {/if}
        {#if newKind || newColour}<span class="stamp">{newKind ? "New in your seed book" : "New colour for your seed book"}</span>{/if}
        {#if cards.length}
          <p class="ask"><b>What grows next?</b>{waiting >= 1 ? ` ${hm(waiting)} of growth ${waiting === 1 ? "is" : "are"} already waiting for it.` : ""}{more ? ` ${more} more ${more === 1 ? "plant" : "plants"} bloomed too.` : ""}</p>
          <div class="seeds" class:five={cards.length > 3}>
            {#each cards as c (c.key)}
              <button type="button" class="seed" onclick={(e) => { e.stopPropagation(); choose(c.key); }} aria-label="{c.name}. {c.pace}, {c.rounds}{c.fresh ? '. New' : ''}">
                {#if c.fresh}<i class="new">New</i>{/if}
                <PlantPic plant={{ species: c.key, id: "seed" }} size={cards.length > 3 ? 92 : 112} />
                <b>{c.name}</b><span>{c.pace}<br />{c.rounds}</span>
              </button>
            {/each}
          </div>
          {#if msg}<p role="alert">{msg}</p>{/if}
        {/if}
        <div class="btns">
          {#if cards.length}<button type="button" class="ghost" onclick={(e) => { e.stopPropagation(); onnext(); }}>Let Shrubert choose</button>
          {:else}<button type="button" class="go" onclick={(e) => { e.stopPropagation(); onnext(); }}>Continue</button>{/if}
        </div>
      {/if}
    {/if}
  </div>
</div>

<style>
  .bloom { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; color: #f4ecda; font-family: var(--font-body); outline: none; cursor: default; }
  .dim { position: absolute; inset: 0; background: radial-gradient(60% 55% at 50% 42%, rgba(30, 26, 18, 0.15), rgba(16, 13, 9, 0.72)); }
  .stage { position: relative; width: 420px; height: 276px; display: grid; place-items: center; }
  .pot { position: absolute; left: 50%; bottom: 0; translate: -50% 0; overflow: visible; }
  .ground { position: absolute; left: 50%; bottom: 2px; width: 260px; height: 26px; translate: -50% 0; border-radius: 50%; background: radial-gradient(closest-side, rgba(12, 14, 8, 0.5), transparent); }
  .plant { position: absolute; left: 50%; bottom: 48px; translate: -50% 0; transform-origin: 50% 90%; }
  .bud { animation: swell 1.3s ease-in both; }
  .full { opacity: 0; transform: scale(0.88); }
  .opened .bud { animation: none; opacity: 0; transition: opacity 260ms; }
  .opened .full { opacity: 1; transform: scale(1); transition: opacity 260ms, transform 700ms var(--ease-spring); }

  /* light behind the plant: soft for Common, rays for Uncommon, wide turning rays for Rare */
  .glow { position: absolute; width: 360px; height: 360px; border-radius: 50%; background: radial-gradient(closest-side, color-mix(in srgb, var(--p) 55%, #fff8e6), transparent); mask-image: linear-gradient(#000 55%, transparent 88%); opacity: 0; transform: scale(0.6); animation: gather 1.3s ease-out both; }
  .opened .glow { animation: none; opacity: 0.55; transform: scale(1); transition: opacity 500ms, transform 900ms var(--ease-out); }
  .rays { position: absolute; width: 620px; height: 620px; border-radius: 50%; opacity: 0; background: repeating-conic-gradient(from 0deg, color-mix(in srgb, var(--r) 70%, white) 0deg 7deg, transparent 7deg 22deg); mask: radial-gradient(closest-side, black 25%, transparent 72%); -webkit-mask: radial-gradient(closest-side, black 25%, transparent 72%); }
  .t1.opened .rays { opacity: 0.35; animation: spin 26s linear infinite; transition: opacity 600ms; }
  .t2.opened .rays { opacity: 0.6; animation: spin 18s linear infinite; transition: opacity 600ms; }
  .golden.opened .rays { background: repeating-conic-gradient(from 0deg, #f6d677 0deg 7deg, transparent 7deg 22deg); opacity: 0.5; animation: spin 20s linear infinite; }
  .ring { position: absolute; width: 120px; height: 120px; border-radius: 50%; border: 3px solid color-mix(in srgb, var(--p) 60%, white); opacity: 0; }
  .opened .ring { animation: ring 700ms var(--ease-out) both; }

  .petals { position: absolute; left: 50%; top: 45%; }
  .petals i { position: absolute; width: 12px; height: 8px; border-radius: 60% 40% 60% 40%; background: var(--c); box-shadow: inset 0 0 0 1px rgba(43, 33, 24, 0.35); animation: burst 1500ms var(--d) cubic-bezier(0.2, 0.7, 0.3, 1) both; }

  .words { position: relative; z-index: 0; display: flex; flex-direction: column; align-items: center; gap: 6px; min-height: 420px; text-align: center; }
  /* a soft shade under the pale words, which the light behind the plant would wash out */
  .words::before { content: ""; position: absolute; z-index: -1; left: 50%; top: -90px; width: 900px; height: 300px; translate: -50% 0; background: radial-gradient(closest-side, rgba(16, 13, 9, 0.5), rgba(16, 13, 9, 0.44) 35%, rgba(16, 13, 9, 0.2) 68%, transparent); pointer-events: none; }
  .kicker { margin: 0; font-size: var(--fs-small); font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: #f4ecda; }
  h2 { margin: 0; font: 600 var(--fs-display)/1.1 var(--font-display); font-variation-settings: "SOFT" 100; text-shadow: 0 2px 12px rgba(0, 0, 0, 0.45); }
  .colour { margin: 4px 0 0; display: flex; align-items: center; gap: 10px; animation: rise 420ms var(--ease-out) both; }
  .cw { display: inline-flex; align-items: center; gap: 8px; font: italic 600 var(--fs-title) var(--font-display); color: #fff4e0; }
  .sw { width: 16px; height: 16px; border-radius: 50%; background: var(--p); box-shadow: 0 0 0 2px #fff4e0, 0 0 0 3.5px rgba(43, 33, 24, 0.6); }
  .chip { display: inline-flex; align-items: center; gap: 6px; padding: 4px 11px; border-radius: 999px; background: color-mix(in srgb, var(--r) 30%, rgba(20, 17, 12, 0.6)); box-shadow: inset 0 0 0 1.5px var(--r); font-size: var(--fs-small); font-weight: 700; }
  .chip i { width: 10px; height: 10px; border-radius: 50%; background: var(--r); }
  .chip i.s1 { border-radius: 2px; rotate: 45deg; width: 9px; height: 9px; }
  .chip i.s2 { width: 13px; height: 13px; border-radius: 0; clip-path: polygon(50% 0, 63% 33%, 98% 36%, 71% 59%, 80% 95%, 50% 76%, 20% 95%, 29% 59%, 2% 36%, 37% 33%); }
  .t2 .chip { animation: shine 2.4s 600ms ease-in-out infinite; }
  .extra { margin: 0; display: flex; gap: 14px; font-size: var(--fs-body); color: #e6dcc6; animation: rise 420ms 120ms var(--ease-out) both; }
  .gold { color: #f2cf5b; font-weight: 700; }
  .stamp { margin-top: 2px; padding: 3px 10px; border: 2px solid #e8796b; border-radius: 6px; background: rgba(28, 24, 18, 0.55); color: #ffb9ad; font-size: var(--fs-small); font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; rotate: -4deg; animation: stamp 520ms 380ms var(--ease-spring) both; }
  .ask { margin: 8px 0 6px; font-size: var(--fs-body); animation: rise 420ms 200ms var(--ease-out) both; }
  .seeds { display: grid; grid-template-columns: repeat(3, 200px); gap: 18px; animation: rise 420ms 240ms var(--ease-out) both; }
  .seeds.five { grid-template-columns: repeat(5, 172px); gap: 14px; }
  .seed { position: relative; display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 14px 12px; border: 1px solid var(--bubble-edge); border-radius: 20px; background: var(--grain), var(--slip-deep); color: var(--ink-on-panel); box-shadow: 0 5px 0 rgba(12, 14, 10, 0.55); font: var(--fs-body)/1.35 var(--font-body); cursor: pointer; transition: transform var(--t-quick), box-shadow var(--t-quick); }
  .seed:hover { transform: translateY(-3px); box-shadow: 0 8px 0 rgba(12, 14, 10, 0.55); }
  .seed:active { transform: translateY(2px); box-shadow: 0 3px 0 rgba(12, 14, 10, 0.55); }
  .seed b { margin-top: 6px; font: 600 var(--fs-title)/1.2 var(--font-display); font-variation-settings: "SOFT" 100; }
  .new { position: absolute; top: 10px; left: 10px; padding: 2px 9px; border-radius: 999px; background: #b8402f; color: #fff6e6; font: 700 var(--fs-small) var(--font-body); }
  .btns { display: flex; gap: 10px; margin-top: 10px; animation: rise 420ms 260ms var(--ease-out) both; }
  .btns button { height: 42px; padding: 0 20px; border-radius: 999px; font: 700 var(--fs-body) var(--font-body); cursor: pointer; }
  .go { border: 0; background: var(--cta); color: #f4ecda; box-shadow: 0 3px 0 var(--cta-shadow); }
  .go:hover { background: var(--cta-hi); }
  .ghost { border: 1px solid rgba(241, 231, 210, 0.35); background: rgba(20, 17, 12, 0.35); color: #f4ecda; }
  .ghost:hover { background: rgba(241, 231, 210, 0.12); }
  button:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }

  /* it fills up and trembles more and more, with the light gathering behind it, and then it opens */
  @keyframes swell { 0% { transform: scale(0.97); } 30% { transform: scale(0.99) rotate(-0.6deg); } 45% { transform: scale(1) rotate(0.8deg); } 58% { transform: scale(1.015) rotate(-1.2deg); } 70% { transform: scale(1.03) rotate(1.6deg); } 80% { transform: scale(1.045) rotate(-2deg); } 89% { transform: scale(1.06) rotate(2deg); } 100% { transform: scale(0.94, 0.9); } }
  @keyframes gather { from { opacity: 0; transform: scale(0.3); } to { opacity: 0.6; transform: scale(0.75); } }
  @keyframes spin { to { rotate: 360deg; } }
  @keyframes ring { from { opacity: 0.9; transform: scale(0.4); } to { opacity: 0; transform: scale(3.4); } }
  @keyframes burst { 0% { opacity: 0; transform: translate(0, 0) rotate(0) scale(0.4); } 15% { opacity: 1; } 70% { opacity: 1; } 100% { opacity: 0; transform: translate(var(--x), calc(var(--y) + 90px)) rotate(var(--rot)) scale(1); } }
  @keyframes rise { from { opacity: 0; transform: translateY(8px); } }
  @keyframes stamp { 0% { opacity: 0; transform: scale(2) rotate(-14deg); } 60% { opacity: 1; transform: scale(0.95); } 100% { transform: scale(1); } }
  @keyframes shine { 0%, 100% { box-shadow: inset 0 0 0 1.5px var(--r); } 50% { box-shadow: inset 0 0 0 1.5px var(--r), 0 0 16px 2px color-mix(in srgb, var(--r) 70%, transparent); } }
  @media (prefers-reduced-motion: reduce) { .bloom *, .bloom *::before { animation: none !important; transition: none !important; } }
</style>
