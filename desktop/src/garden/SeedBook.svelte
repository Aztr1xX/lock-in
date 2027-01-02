<script lang="ts">
  // The seed book: a field journal of every plant you can grow. One spread per region, with a
  // pressed specimen for each kind you've grown and a pencil sketch for the ones still to find.
  // Open a kind to see all its colours, which ones you have and how rare the rest are.
  // Everything here comes from your finished plants, so the book can't say more than you grew.
  import { onMount, tick, untrack } from "svelte";
  import { FLORA, MONTHLY, type FloraSpecies } from "../art/floraData";
  import { RARITY, plantColour } from "../art/plants";
  import { MONTHS, REGIONS, RARE_TRAITS } from "../game/content";
  import type { GardenPlant } from "../game/types";
  import { monthOf, speciesOf } from "../game/engine";
  import { store } from "../game/store.svelte";
  import { T } from "../game/tuning";
  import { goldenLine, hm, withArticle } from "../game/view";
  import { dialog } from "../ui/dialog";
  import { arrows } from "../ui/arrows";
  import PlantPic from "./PlantPic.svelte";

  let { plants, reached, onclose }: { plants: GardenPlant[]; reached: number; onclose: () => void } = $props();

  const TAB = ["#A9C46E", "#E6A3AE", "#86B6DB", "#7FA05E", "#93C3C6", "#B79E6A", "#C6D2DE", "#B79BD3", "#E0B08A"];
  // a page each, and one more for the plants of the month
  const PAGES = [...REGIONS.map((r) => r.name), "Plants of the month"];
  const thisMonth = $derived(monthOf(store.game.today));
  const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- what you've found ----------
  type Found = { n: number; first: number; colours: Map<string, { n: number; first: number; id: string; golden: boolean }>; traits: Set<string>; golden: number };
  const found = $derived.by(() => {
    const m = new Map<string, Found>();
    for (const p of plants) {
      const cw = plantColour(p);
      if (!cw) continue;
      let f = m.get(p.species);
      if (!f) m.set(p.species, (f = { n: 0, first: p.finished, colours: new Map(), traits: new Set(), golden: 0 }));
      f.n++; f.first = Math.min(f.first, p.finished);
      if (p.golden) f.golden++;
      if (p.trait) f.traits.add(p.trait);
      const c = f.colours.get(cw.key);
      if (c) { c.n++; if (p.finished < c.first) { c.first = p.finished; c.id = p.id; } }
      else f.colours.set(cw.key, { n: 1, first: p.finished, id: p.id, golden: p.golden });
    }
    return m;
  });
  const traitSeen = $derived.by(() => {
    const m = new Map<string, GardenPlant>();
    for (const p of plants) if (p.trait && !m.has(p.trait)) m.set(p.trait, p);
    return m;
  });
  const total = { kinds: FLORA.length, colours: FLORA.reduce((a, f) => a + f.colours.length, 0) };
  const have = $derived({ kinds: found.size, colours: [...found.values()].reduce((a, f) => a + f.colours.size, 0) });

  // finds you haven't looked at in the book yet get a NEW stamp (remembered on this computer only).
  // The first time it opens here, that would be everything, so only the last day's finds do.
  const SEEN = "lockin.bookSeen", DAY = 86_400_000;
  const before = localStorage.getItem(SEEN);
  const seen = new Set<string>(JSON.parse(before ?? "[]"));
  // worked out once, when the book opens, so the stamps are there from the first frame
  const fresh = new Set<string>();
  untrack(() => {
    for (const [k, f] of found) for (const [cw, c] of f.colours) {
      if (before === null && c.first < store.now - DAY) seen.add(`${k}|${cw}`);
      else if (!seen.has(`${k}|${cw}`)) fresh.add(`${k}|${cw}`);
    }
  });
  onMount(() => localStorage.setItem(SEEN, JSON.stringify([...seen, ...fresh])));
  const isNew = (k: string) => [...fresh].some((x) => x.startsWith(k + "|"));

  // ---------- pages ----------
  let page = $state<number | "looks">(0); // a region, or the looks page
  let open = $state<string | null>(null); // a kind, opened on its own spread
  let pick = $state<string | null>(null); // the colour shown big on that spread
  let turning = $state(0); // +1 turning forward, -1 back
  let turnKey = $state(0);
  let book: HTMLElement;
  /** Turns the page. What had focus goes with the old page, so `to` says where it goes on the new one. */
  function go(swap: () => void, dir = 1, to = "") {
    const next = async () => { swap(); if (!to) return; await tick(); book?.querySelector<HTMLElement>(to)?.focus({ preventScroll: true }); };
    if (reduced) { next(); return; }
    turning = dir; turnKey++;
    setTimeout(next, 230); // swap what's on the pages while the leaf is upright
    setTimeout(() => (turning = 0), 520);
  }
  const order = $derived([...PAGES.map((_, i) => i), "looks" as const]);
  function toPage(p: number | "looks") {
    if (p === page && !open) return;
    const dir = order.indexOf(p) >= order.indexOf(page) ? 1 : -1;
    go(() => { page = p; open = null; }, dir);
  }
  function openKind(k: string) { go(() => { open = k; const f = found.get(k); pick = f ? [...f.colours.keys()][0] : FLORA.find((x) => x.key === k)!.colours[0].key; }, 1, ".back"); }
  function back() { go(() => (open = null), -1, `[data-kind="${open}"]`); }
  function onescape() { if (open) back(); else onclose(); }

  const kinds = $derived(typeof page === "number" ? FLORA.filter((f) => f.region === page) : []);
  const regionHave = (i: number) => FLORA.filter((f) => f.region === i && found.has(f.key)).length;
  const sp = $derived(open ? FLORA.find((f) => f.key === open)! : null);
  const spFound = $derived(open ? found.get(open) : undefined);
  const pickCw = $derived(sp ? sp.colours.find((c) => c.key === pick) ?? sp.colours[0] : null);
  const pickGot = $derived(pickCw ? spFound?.colours.get(pickCw.key) : undefined);
  const hrs = (k: string) => hm((speciesOf(k)?.bloomMin ?? 0) / T.grades.good.mult); // at the Good pace
  const fmt = (ms: number) => new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const tilt = (k: string) => (((k.charCodeAt(0) * 7 + k.length * 13) % 5) - 2) * 0.6;
  // colours in the order a collector reads them: the commons, then the uncommons, then the rares
  const byTier = (f: FloraSpecies) => [...f.colours].sort((a, b) => a.tier - b.tier);
</script>

<div class="veil" role="presentation" onclick={onclose}></div>
<div class="book" class:still={reduced} role="dialog" aria-modal="true" aria-label="Seed book" bind:this={book} use:dialog={{ onescape }}>
  <div class="cover"></div>
  <!-- index tabs along the top edge: one per region, then the looks -->
  <div class="tabs" role="tablist" aria-label="Book sections" use:arrows={{ items: "button", pick: true }}>
    {#each PAGES as name, i}
      <button type="button" role="tab" aria-selected={page === i} class:on={page === i} style="--tab: {TAB[i]}" onclick={() => toPage(i)} title="{name}: {regionHave(i)} of 12">
        <span>{i === MONTHLY ? "Months" : name.split(" ")[0]}</span>{#if regionHave(i) === 12}<i class="star" aria-label="complete"></i>{/if}
      </button>
    {/each}
    <button type="button" role="tab" aria-selected={page === "looks"} class:on={page === "looks"} style="--tab: #E9C25A" onclick={() => toPage("looks")}><span>Looks</span></button>
  </div>
  <button class="x" type="button" aria-label="Close the seed book" onclick={onclose}>×</button>

  <div class="pages" use:arrows={{ items: "button.spec, button.cw" }}>
    <div class="spine" aria-hidden="true"></div>
    {#if open && sp && pickCw}
      <!-- one kind, opened -->
      <section class="page left detail">
        <button type="button" class="back" onclick={back}>‹ {PAGES[sp.region]}</button>
        <div class="big" class:sketch={!pickGot}>
          <PlantPic plant={{ species: sp.key, cw: pickCw.key, id: pickGot?.id }} size={270} />
          {#if !pickGot}<span class="q" aria-hidden="true">?</span>{/if}
        </div>
        <h2>{sp.name}</h2>
        <p class="cwname">{pickGot ? pickCw.name : "Not found yet"} <span class="chip" style="--r: {RARITY[pickCw.tier].color}">{RARITY[pickCw.tier].name}</span></p>
        <ul class="notes">
          {#if sp.month}<li><span>Planted in</span>{MONTHS[sp.month - 1]}, every year</li>{:else}<li><span>Grows in</span>{PAGES[sp.region]}</li>{/if}
          <li><span>Blooms after</span>about {hrs(sp.key)} of focus</li>
          {#if spFound}
            <li><span>You've grown</span>{spFound.n}{spFound.golden ? `, ${spFound.golden} golden` : ""}</li>
            <li><span>First one</span>{fmt(spFound.first)}</li>
            {#if spFound.traits.size}<li><span>Rare looks</span>{[...spFound.traits].map((t) => RARE_TRAITS.find((x) => x.key === t)?.name ?? t).join(", ")}</li>{/if}
          {:else}
            <li><span>Not grown yet</span>{sp.month ? (sp.month === thisMonth ? "pick it this month" : `its seeds are back in ${MONTHS[sp.month - 1]}`) : sp.region > reached ? `its seeds turn up once you reach ${PAGES[sp.region]}` : "pick it next time you plant"}</li>
          {/if}
        </ul>
      </section>
      <section class="page right">
        <h3>Colours <small>{spFound?.colours.size ?? 0} of {sp.colours.length}</small></h3>
        <div class="cws">
          {#each byTier(sp) as cw, i (cw.key)}
            {@const got = spFound?.colours.get(cw.key)}
            <button type="button" class="cw" class:sel={pick === cw.key} class:sketch={!got} style="--r: {RARITY[cw.tier].color}; --i: {i}" onclick={() => (pick = cw.key)} aria-pressed={pick === cw.key}>
              <span class="pic"><PlantPic plant={{ species: sp.key, cw: cw.key, id: got?.id }} size={112} soil={false} /></span>
              <span class="nm">{got ? cw.name : "?"}</span>
              <span class="tier"><i class="t{cw.tier}"></i>{RARITY[cw.tier].name}{cw.tier ? `, ${RARITY[cw.tier].odds}` : ""}</span>
              {#if fresh.has(`${sp.key}|${cw.key}`)}<span class="stamp">New</span>{/if}
            </button>
          {/each}
        </div>
        <p class="fine hint">{sp.colours.length - (spFound?.colours.size ?? 0) === 0 ? "You have every colour of this one." : "Every plant you grow blooms in a colour picked at random, so keep growing this kind to find the rest."}</p>
      </section>
    {:else if page === "looks"}
      <section class="page left">
        <h2 class="title">Rare looks</h2>
        <p class="sub">A plant sometimes comes out with a look of its own. Each look makes a plant Rare.</p>
        <div class="grid">
          {#each RARE_TRAITS.slice(0, 6) as t, i}{@render look(t, i)}{/each}
        </div>
      </section>
      <section class="page right">
        <div class="grid top">
          {#each RARE_TRAITS.slice(6) as t, i}{@render look(t, i + 6)}{/each}
        </div>
        <div class="golden-note">
          <span class="gem" aria-hidden="true"></span>
          <p><b>Golden</b> isn't luck: {store.game.golden.first ? `the first comes after ${store.game.goldenNeed / 60} hours of Clean rounds, then one every ${T.goldenEveryMin / 60}` : `every ${store.game.goldenNeed / 60} hours of Clean rounds turn your next bloom golden`}. You have {plants.filter((p) => p.golden).length}. {goldenLine(store.game)}.</p>
        </div>
      </section>
    {:else if typeof page === "number"}
      {@const n = regionHave(page)}
      <section class="page left">
        <h2 class="title">{PAGES[page]}</h2>
        <p class="sub">{n} of 12 kinds found{#if page === MONTHLY}{" "}· once grown, yours to plant any time{:else if page > reached}{" "}· opens when you reach it on the map{/if}</p>
        {#if n === 12}<span class="seal" aria-label="Page complete">Complete</span>{/if}
        <div class="grid">{#each kinds.slice(0, 6) as f, i (f.key)}{@render specimen(f, i)}{/each}</div>
      </section>
      <section class="page right">
        <div class="grid top">{#each kinds.slice(6) as f, i (f.key)}{@render specimen(f, i + 6)}{/each}</div>
        <footer class="legend" aria-label="What the dots mean">
          {#each RARITY as r, k}<span><i class="t{k}" style="--r: {r.color}"></i>{r.name}{r.odds ? ` · ${r.odds}` : ""}</span>{/each}
          <span class="how">Filled = found, dashed = still to find</span>
        </footer>
      </section>
    {/if}
    {#if turning}{#key turnKey}<div class="leaf" class:backward={turning < 0} aria-hidden="true"></div>{/key}{/if}
  </div>
  <p class="tally">{have.kinds} of {total.kinds} kinds · {have.colours} of {total.colours} colours</p>
</div>

{#snippet specimen(f: FloraSpecies, i: number)}
  {@const fd = found.get(f.key)}
  {@const show = fd ? [...fd.colours.entries()].sort((a, b) => b[1].first - a[1].first)[0] : null}
  <button type="button" class="spec" data-kind={f.key} class:sketch={!fd} style="--i: {i}; --tilt: {tilt(f.key)}deg" onclick={() => openKind(f.key)} aria-label="{f.name}: {f.month ? `${MONTHS[f.month - 1]}, ` : ''}{fd ? `${fd.colours.size} of ${f.colours.length} colours` : 'not found yet'}">
    <span class="tape" aria-hidden="true"></span>
    <span class="pic"><PlantPic plant={{ species: f.key, id: show?.[1].id, cw: show ? show[0] : f.colours[0].key }} size={172} soil={false} /></span>
    <span class="nm">{f.name}</span>
    {#if f.month}<span class="mon">{MONTHS[f.month - 1]}</span>{/if}
    <span class="dots" aria-hidden="true">
      {#each byTier(f) as cw, k}{#if k && cw.tier !== byTier(f)[k - 1].tier}<i class="sep"></i>{/if}<i class="t{cw.tier}" class:got={fd?.colours.has(cw.key)} style="--c: {cw.p}"></i>{/each}
    </span>
    {#if isNew(f.key)}<span class="stamp">New</span>{/if}
  </button>
{/snippet}

{#snippet look(t: { key: string; name: string }, i: number)}
  {@const p = traitSeen.get(t.key)}
  <div class="spec lookcard" class:sketch={!p} style="--i: {i}; --tilt: {tilt(t.key)}deg">
    <span class="pic"><PlantPic plant={p ? { species: p.species, id: p.id, trait: t.key } : { species: "daisy", cw: "white", trait: t.key }} size={144} soil={false} /></span>
    <span class="nm">{t.name}</span>
    <span class="fine">{p ? `Found on ${withArticle(speciesOf(p.species).name.toLowerCase())}` : "Not found yet"}</span>
  </div>
{/snippet}

<style>
  .veil { position: absolute; inset: 0; z-index: 30; background: rgba(10, 8, 6, 0.5); animation: fade 240ms ease-out; }
  /* the book: a cloth cover with two dark pages inside, and each plant on a sage slip that shows its outline */
  .book {
    --paper: #3a4034; --paper-2: #323829; --edge: #2a2f24; --ink: #f1e7d2; --pencil: #cfc6b0; --title: #d3e2b0; --on-slip: #1e1a14;
    position: absolute; z-index: 31; left: 50%; top: 52%; translate: -50% -50%;
    width: min(1080px, calc(100% - 56px)); height: min(700px, calc(100% - 70px));
    font-family: var(--font-body); color: var(--ink); perspective: 2200px;
    animation: lift 520ms var(--ease-out);
  }
  .cover { position: absolute; inset: 0; border-radius: 18px; background: var(--grain), radial-gradient(120% 90% at 30% 20%, #4f6e40, #34492b 70%); box-shadow: 0 40px 70px -28px rgba(0, 0, 0, 0.75), inset 0 0 0 2px rgba(255, 240, 200, 0.08), inset 0 0 0 9px rgba(0, 0, 0, 0.12); }
  .pages { position: absolute; inset: 34px 22px 34px; display: grid; grid-template-columns: 1fr 1fr; transform-style: preserve-3d; }
  .page { position: relative; display: flex; flex-direction: column; padding: 26px 30px 22px; background: var(--grain), linear-gradient(var(--paper), var(--paper-2)); box-shadow: 0 1px 0 #262b20, 0 3px 0 #454b3d, 0 4px 0 #262b20, 0 6px 0 #3f4538; min-height: 0; overflow: hidden; }
  .page.left { border-radius: 10px 2px 2px 10px; background: var(--grain), linear-gradient(90deg, var(--paper-2), var(--paper) 18%, var(--paper) 88%, var(--edge)); }
  .page.right { border-radius: 2px 10px 10px 2px; background: var(--grain), linear-gradient(90deg, var(--edge), var(--paper) 12%, var(--paper) 82%, var(--paper-2)); }
  .spine { position: absolute; left: 50%; top: -4px; bottom: -8px; width: 26px; translate: -50% 0; z-index: 2; pointer-events: none; background: linear-gradient(90deg, transparent, rgba(10, 12, 8, 0.3) 45%, rgba(10, 12, 8, 0.42) 50%, rgba(10, 12, 8, 0.3) 55%, transparent); }

  /* index tabs */
  .tabs { position: absolute; left: 44px; right: 70px; top: 4px; display: flex; gap: 4px; z-index: 1; }
  .tabs button { position: relative; height: 34px; padding: 0 12px 6px; border: 0; border-radius: 9px 9px 0 0; background: var(--tab); color: #1e1a14; font: 700 var(--fs-small) var(--font-body); cursor: pointer; transform: translateY(8px); transition: transform 180ms var(--ease-out), filter 140ms; filter: saturate(0.75) brightness(0.92); box-shadow: inset 0 -6px 8px -6px rgba(0, 0, 0, 0.25); }
  .tabs button:hover { transform: translateY(3px); filter: none; }
  .tabs button.on { transform: translateY(0); filter: none; }
  .star { display: inline-block; width: 9px; height: 9px; margin-left: 5px; background: #5a4210; clip-path: polygon(50% 0, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%); }
  .x { position: absolute; top: 2px; right: 16px; z-index: 3; width: 36px; height: 36px; border-radius: 50%; border: 0; background: rgba(0, 0, 0, 0.28); color: #f4ecda; font-size: var(--fs-title); line-height: 1; cursor: pointer; }
  .x:hover { background: rgba(0, 0, 0, 0.45); }
  .tally { position: absolute; left: 0; right: 0; bottom: 8px; margin: 0; text-align: center; font: 600 var(--fs-small) var(--font-body); color: #d9e2c6; letter-spacing: 0.02em; }

  /* page headings: a field-journal title in ink */
  .title { margin: 0; font: italic 600 var(--fs-display)/1 var(--font-display); font-variation-settings: "SOFT" 100; color: var(--title); }
  .sub { margin: 6px 0 0; font-size: var(--fs-small); color: var(--pencil); }
  .seal { position: absolute; top: 18px; right: 22px; padding: 18px 10px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #f6dc8a, #d9a93a 60%, #b8862a); color: #5a3f0c; font: 800 var(--fs-small) var(--font-body); letter-spacing: 0.08em; text-transform: uppercase; transform: rotate(10deg); box-shadow: 0 0 0 3px #f1d27a, 0 0 0 5px #b8862a, 0 6px 10px -4px rgba(0, 0, 0, 0.4); animation: stamp 700ms 500ms var(--ease-spring) both; overflow: hidden; }
  .seal::after { content: ""; position: absolute; inset: -40%; background: linear-gradient(115deg, transparent 40%, rgba(255, 255, 255, 0.7) 50%, transparent 60%); animation: sheen 3.6s 1.4s ease-in-out infinite; }

  /* specimens: a slip of paper taped into the book */
  .grid { flex: 1; min-height: 0; margin: 18px 0 8px; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); grid-template-rows: repeat(2, minmax(0, 1fr)); gap: 18px 14px; }
  .grid.top { margin-top: 10px; margin-bottom: 44px; }
  .spec { position: relative; display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 12px 6px 9px; border: 0; border-radius: 4px; background: var(--slip); color: var(--on-slip); --pencil: #3c3a2c; --ink: #1e1a14; font: inherit; cursor: pointer; rotate: var(--tilt); box-shadow: 0 1px 1px rgba(60, 40, 20, 0.12), 0 6px 10px -8px rgba(60, 40, 20, 0.45); animation: place 420ms calc(120ms + var(--i) * 45ms) var(--ease-out) both; transition: rotate 220ms var(--ease-out), translate 220ms var(--ease-out), box-shadow 220ms; }
  .spec:hover { rotate: 0deg; translate: 0 -3px; box-shadow: 0 2px 2px rgba(60, 40, 20, 0.12), 0 14px 18px -10px rgba(60, 40, 20, 0.5); }
  .spec:hover .pic { animation: sway 1.6s ease-in-out infinite; }
  .tape { position: absolute; top: -7px; left: 50%; width: 42px; height: 14px; translate: -50% 0; rotate: calc(var(--tilt) * -2); background: rgba(205, 190, 140, 0.55); box-shadow: 0 1px 1px rgba(0, 0, 0, 0.08); }
  .pic { flex: 1; display: grid; place-items: center; min-height: 84px; transform-origin: 50% 92%; }
  .nm { font: 700 var(--fs-body) var(--font-body); }
  .mon { font-size: var(--fs-small); color: var(--pencil); }
  .dots { display: flex; gap: 4px; margin-top: 2px; }
  .dots { align-items: center; }
  .dots i { width: 11px; height: 11px; border-radius: 50%; border: 1.5px dashed var(--pencil); box-sizing: border-box; opacity: 0.7; }
  .dots i.got { border: 1.5px solid var(--ink); background: var(--c); opacity: 1; }
  .dots i.t1 { border-radius: 2px; rotate: 45deg; width: 10px; height: 10px; }
  .dots i.t2 { width: 13px; height: 13px; border: 0; background: var(--pencil); clip-path: polygon(50% 0, 63% 33%, 98% 36%, 71% 59%, 80% 95%, 50% 76%, 20% 95%, 29% 59%, 2% 36%, 37% 33%); opacity: 0.5; }
  .dots i.t2.got { background: var(--ink); opacity: 1; position: relative; }
  .dots i.t2.got::after { content: ""; position: absolute; inset: 1.6px; background: var(--c); clip-path: inherit; }
  .dots .sep { width: 1px; height: 10px; background: rgba(143, 130, 112, 0.4); border: 0; border-radius: 0; opacity: 1; rotate: none; }
  /* not found yet: a faint pencil sketch */
  .sketch .pic, .big.sketch :global(svg), .cw.sketch .pic { filter: grayscale(1) invert(0.85) sepia(0.2) contrast(0.6); opacity: 0.55; }
  .spec.sketch { background: transparent; --pencil: #cfc6b0; --ink: #f1e7d2; box-shadow: inset 0 0 0 1.5px rgba(207, 198, 176, 0.35); }
  .spec.sketch .nm { color: var(--pencil); font-weight: 600; }
  .spec.sketch .tape { display: none; }

  .stamp { position: absolute; top: 4px; right: 4px; padding: 2px 6px; border: 2px solid #c0392b; border-radius: 6px; color: #c0392b; font: 800 var(--fs-small) var(--font-body); letter-spacing: 0.1em; text-transform: uppercase; rotate: 14deg; opacity: 0.85; animation: stamp 520ms calc(500ms + var(--i, 0) * 45ms) var(--ease-spring) both; }
  .legend { position: absolute; left: 30px; right: 30px; bottom: 16px; display: flex; flex-wrap: wrap; gap: 6px 16px; font-size: var(--fs-small); color: var(--pencil); }
  .legend span { display: inline-flex; align-items: center; gap: 6px; }
  .legend i { width: 11px; height: 11px; border-radius: 50%; background: var(--slip); box-shadow: inset 0 0 0 1.5px var(--ink); }
  .legend i.t1 { border-radius: 2px; rotate: 45deg; width: 10px; height: 10px; }
  .legend i.t2 { width: 14px; height: 14px; box-shadow: none; background: var(--ink); clip-path: polygon(50% 0, 63% 33%, 98% 36%, 71% 59%, 80% 95%, 50% 76%, 20% 95%, 29% 59%, 2% 36%, 37% 33%); }
  .legend .how { flex-basis: 100%; }

  /* one kind, opened */
  .back { align-self: flex-start; padding: 2px 0; border: 0; background: none; color: var(--title); font: 700 var(--fs-small) var(--font-body); cursor: pointer; }
  .detail { display: flex; flex-direction: column; }
  .big { position: relative; display: grid; place-items: center; height: min(300px, 40vh); margin-top: 6px; background: radial-gradient(closest-side, rgba(176, 190, 152, 0.75), transparent); animation: place 420ms 120ms var(--ease-out) both; }
  .big .q { position: absolute; font: italic 600 var(--fs-display) var(--font-display); color: rgba(207, 198, 176, 0.6); }
  .detail h2 { margin: 0; font: italic 600 var(--fs-display)/1 var(--font-display); font-variation-settings: "SOFT" 100; color: var(--title); }
  .cwname { margin: 8px 0 0; font-size: var(--fs-body); font-weight: 600; display: flex; align-items: center; gap: 8px; }
  .chip { padding: 2px 9px; border-radius: 999px; background: color-mix(in srgb, var(--r) 45%, white); box-shadow: inset 0 0 0 1.5px var(--r); font-size: var(--fs-small); font-weight: 700; color: #2c241a; }
  .fine { margin: 6px 0 0; font-size: var(--fs-small); color: var(--pencil); }
  h3 { margin: 0; font: italic 600 var(--fs-title) var(--font-display); color: var(--title); }
  h3 small { font: 600 var(--fs-small) var(--font-body); color: var(--pencil); margin-left: 6px; }
  .cws { margin-top: 14px; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
  .cw { position: relative; display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 8px 4px 8px; border: 0; border-radius: 8px; background: var(--slip); --pencil: #3c3a2c; --ink: #1e1a14; box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--r) 70%, transparent), 0 4px 8px -6px rgba(60, 40, 20, 0.4); font: inherit; color: var(--ink); cursor: pointer; animation: place 380ms calc(120ms + var(--i) * 50ms) var(--ease-out) both; transition: translate 180ms var(--ease-out); }
  .cw:hover { translate: 0 -2px; }
  .cw.sel { box-shadow: inset 0 0 0 2.5px var(--r), 0 6px 12px -6px rgba(60, 40, 20, 0.5); }
  .cw.sketch { background: transparent; --pencil: #cfc6b0; --ink: #f1e7d2; color: var(--ink); }
  .cw .pic { height: 112px; flex: none; }
  .cw .nm { font-size: var(--fs-small); }
  .cw .tier { display: inline-flex; align-items: center; gap: 4px; font-size: var(--fs-small); color: var(--pencil); }
  .cw .tier i { width: 9px; height: 9px; border-radius: 50%; background: var(--r); }
  .cw .tier i.t1 { border-radius: 1.5px; rotate: 45deg; width: 8px; height: 8px; }
  .cw .tier i.t2 { width: 11px; height: 11px; border-radius: 0; clip-path: polygon(50% 0, 63% 33%, 98% 36%, 71% 59%, 80% 95%, 50% 76%, 20% 95%, 29% 59%, 2% 36%, 37% 33%); }
  .hint { margin-top: auto; }
  .notes { list-style: none; margin: 14px 0 0; padding: 0; display: flex; flex-direction: column; }
  .notes li { display: flex; gap: 12px; padding: 7px 2px; border-bottom: 1px solid rgba(207, 198, 176, 0.24); font-size: var(--fs-body); font-weight: 600; }
  .notes li span { width: 120px; flex: none; font-weight: 500; color: var(--pencil); }

  /* the looks page */
  .looks-grid { margin-top: 16px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; }
  .looks-grid.top { margin-top: 4px; }
  .lookcard { cursor: default; }
  .lookcard .fine { margin: 0; font-size: var(--fs-small); text-align: center; }
  .golden-note { position: absolute; left: 30px; right: 30px; bottom: 18px; display: flex; gap: 12px; align-items: center; padding: 10px 14px; border-radius: 10px; background: rgba(233, 194, 90, 0.18); box-shadow: inset 0 0 0 1.5px rgba(184, 134, 42, 0.45); }
  .golden-note p { margin: 0; font-size: var(--fs-small); }
  .gem { flex: none; width: 22px; height: 22px; background: radial-gradient(circle at 35% 30%, #fff1b8, #e3b341 55%, #a8781e); clip-path: polygon(50% 0, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%); animation: twinkle 2.4s ease-in-out infinite; }

  /* the page turn: a blank leaf sweeps over from the right page to the left */
  .leaf { position: absolute; top: 0; bottom: 0; left: 50%; width: 50%; z-index: 4; transform-origin: 0 50%; background: var(--grain), linear-gradient(90deg, var(--edge), var(--paper) 30%, var(--paper-2)); border-radius: 2px 10px 10px 2px; box-shadow: 0 0 30px rgba(60, 40, 20, 0.25); animation: turn 520ms cubic-bezier(0.45, 0.05, 0.3, 1) both; pointer-events: none; }
  .leaf.backward { animation-name: turnBack; }

  button:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }

  @keyframes fade { from { opacity: 0; } }
  @keyframes lift { from { opacity: 0; transform: translateY(24px) rotateX(10deg) scale(0.94); } }
  @keyframes place { from { opacity: 0; transform: translateY(8px) rotate(-3deg) scale(0.96); } }
  @keyframes sway { 0%, 100% { transform: rotate(-2.5deg); } 50% { transform: rotate(2.5deg); } }
  @keyframes stamp { 0% { opacity: 0; transform: scale(2.2) rotate(-18deg); } 60% { opacity: 0.95; transform: scale(0.94) rotate(2deg); } 100% { transform: scale(1); } }
  @keyframes sheen { 0%, 70% { transform: translateX(-60%); } 100% { transform: translateX(60%); } }
  @keyframes twinkle { 0%, 100% { transform: scale(1) rotate(0deg); } 50% { transform: scale(1.12) rotate(12deg); } }
  @keyframes turn { 0% { transform: rotateY(0deg); } 100% { transform: rotateY(-180deg); } }
  @keyframes turnBack { 0% { transform: translateX(-100%) rotateY(0deg); transform-origin: 100% 50%; } 100% { transform: translateX(-100%) rotateY(180deg); transform-origin: 100% 50%; } }
  .still, .still * { animation: none !important; transition: none !important; }
</style>
