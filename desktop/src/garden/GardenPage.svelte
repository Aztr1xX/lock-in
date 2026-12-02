<script lang="ts">
  // The Garden: every plant you have finished, on one screen. Tiles shrink as the garden grows, so
  // 6 plants or 300 fit without scrolling; while it is young, dug soil waits where plants will go.
  // Click a plant for its story. Drag one onto another to swap their places.
  import { store } from "../game/store.svelte";
  import { speciesOf } from "../game/engine";
  import { subjectColor } from "../game/content";
  import type { GardenPlant } from "../game/types";
  import { plantName, plantLook } from "../game/view";
  import PlantPic from "./PlantPic.svelte";
  import GrowingCard from "./GrowingCard.svelte";
  import PlantPicker from "./PlantPicker.svelte";
  import { DECOR, DECOR_ORDER } from "./decor";
  import { riseIn } from "../ui/motion";

  let { stageW, stageH }: { stageW: number; stageH: number } = $props();
  const g = $derived(store.game);
  const subjects = $derived(store.data.settings.subjects);

  let picking = $state(false);
  let selId = $state<string | null>(null);
  let filter = $state<"all" | "golden" | "rare">("all");
  let subj = $state("");
  let month = $state("");
  let renaming = $state(false);
  let nameDraft = $state("");

  // ---------- layout ----------
  const SIDE = 340, GAP = 24, PAD = 32, TOP = 108, BOTTOM = 28, INNER = 18;
  const bedW = $derived(stageW - PAD * 2 - SIDE - GAP);
  const bedH = $derived(stageH - TOP - BOTTOM);
  // past 300 plants, plants of one kind and look share one clump with a count
  type Tile = { plant: GardenPlant; count: number; ids: string[] };
  const tiles = $derived.by((): Tile[] => {
    if (g.garden.length <= 300) return g.garden.map((p) => ({ plant: p, count: 1, ids: [p.id] }));
    const by = new Map<string, Tile>();
    for (const p of g.garden) {
      const k = `${p.species}:${p.golden}:${p.trait ?? ""}`;
      const t = by.get(k);
      if (t) { t.count++; t.ids.push(p.id); t.plant = p; } else by.set(k, { plant: p, count: 1, ids: [p.id] });
    }
    return [...by.values()];
  });
  // a young garden still gets 16 spots
  const cells = $derived(Math.max(16, tiles.length));
  const grid = $derived.by(() => {
    const w = bedW - INNER * 2, h = bedH - INNER * 2;
    let best = { cols: 1, rows: cells, s: 0 };
    for (let cols = 1; cols <= cells; cols++) {
      const rows = Math.ceil(cells / cols);
      const s = Math.min(w / cols, h / rows);
      if (s > best.s) best = { cols, rows, s };
    }
    return { ...best, s: Math.min(160, best.s) };
  });
  // a few cells hold garden things (a bench, a pond...), spread through the bed; plants fill the
  // rest in garden order, and the cells still waiting for a plant show a patch of dug soil
  const layout = $derived.by(() => {
    const total = grid.cols * grid.rows;
    const decor = Math.min(Math.max(0, cells - tiles.length), Math.max(2, Math.round(cells * 0.2)));
    const at = new Set<number>();
    for (let d = 0; d < decor; d++) at.add(Math.min(total - 1, Math.floor(((d + 0.5) * total) / decor + (d % 2 ? 1 : -1) * 0.3 * (total / decor))));
    const out: ({ kind: "plant"; tile: Tile } | { kind: "decor"; art: string } | { kind: "spot" })[] = [];
    let ti = 0, di = 0;
    for (let i = 0; i < Math.max(cells, total); i++) {
      if (at.has(i) && di < decor) out.push({ kind: "decor", art: DECOR[DECOR_ORDER[di++ % DECOR_ORDER.length]] });
      else if (ti < tiles.length) out.push({ kind: "plant", tile: tiles[ti++] });
      else if (i < cells) out.push({ kind: "spot" });
    }
    return out;
  });

  // ---------- filters (they highlight rather than hide, so the garden keeps its shape) ----------
  const months = $derived([...new Set(g.garden.filter((p) => !p.legacy).map((p) => monthKey(p.finished)))].sort().reverse());
  const plantSubjects = $derived([...new Set(g.garden.flatMap((p) => Object.keys(p.subjects)))].sort());
  function monthKey(ms: number) { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; }
  const monthName = (k: string) => { const [y, m] = k.split("-").map(Number); return new Date(y, m - 1, 1).toLocaleDateString("en-GB", { month: "long", year: "numeric" }); };
  const matches = (p: GardenPlant) =>
    (filter === "all" || (filter === "golden" ? p.golden : !!p.trait)) && (!subj || (p.subjects[subj] ?? 0) > 0) && (!month || (!p.legacy && monthKey(p.finished) === month));
  const filtering = $derived(filter !== "all" || !!subj || !!month);

  // ---------- the story ----------
  const sel = $derived(selId ? g.garden.find((p) => p.id === selId) ?? null : null);
  const selTile = $derived(sel ? tiles.find((t) => t.ids.includes(sel.id)) : null);
  $effect(() => { if (selId && !sel) selId = null; });
  const fmtDate = (ms: number) => new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const hm = (m: number) => { m = Math.round(m); const h = Math.floor(m / 60), r = m % 60; return h ? `${h} h${r ? ` ${r} min` : ""}` : `${r} min`; };
  const days = (p: GardenPlant) => Math.max(1, Math.round((p.finished - p.started) / 86400000) + 1);
  const subjParts = $derived(sel ? Object.entries(sel.subjects).sort((a, b) => b[1] - a[1]).map(([n, m]) => ({ name: n, min: m, color: subjectColor(n, subjects), pct: (100 * m) / Math.max(1, sel.focusMin) })) : []);

  function choose(kind: any, fields: any) { return store.choose(kind, fields); }
  function saveName() { if (sel) choose("rename", { plant: sel.id, name: nameDraft }); renaming = false; }
  function moveBy(d: number) {
    if (!sel) return;
    const i = g.garden.findIndex((p) => p.id === sel.id), j = i + d;
    if (j >= 0 && j < g.garden.length) choose("move", { plant: sel.id, spot: g.garden[j].spot });
  }

  // ---------- dragging a plant onto another swaps them ----------
  let drag = $state<{ id: string; x: number; y: number; dx: number; dy: number; on: boolean } | null>(null);
  let stageScale = 1;
  function down(e: PointerEvent, id: string) {
    if (e.button !== 0 || tiles.length > 300) return;
    const el = e.currentTarget as HTMLElement;
    stageScale = el.getBoundingClientRect().width / el.offsetWidth || 1;
    drag = { id, x: e.clientX, y: e.clientY, dx: 0, dy: 0, on: false };
    el.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent) {
    if (!drag) return;
    const dx = (e.clientX - drag.x) / stageScale, dy = (e.clientY - drag.y) / stageScale;
    drag = { ...drag, dx, dy, on: drag.on || Math.hypot(dx, dy) > 6 };
  }
  function up(e: PointerEvent) {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (!d.on) { selId = selId === d.id ? null : d.id; renaming = false; return; }
    const under = document.elementsFromPoint(e.clientX, e.clientY).find((x) => (x as HTMLElement).dataset?.plant && (x as HTMLElement).dataset.plant !== d.id) as HTMLElement | undefined;
    const target = under && g.garden.find((p) => p.id === under.dataset.plant);
    if (target) choose("move", { plant: d.id, spot: target.spot });
  }
</script>

<div class="garden">
  <header in:riseIn={{ i: 0 }}>
    <h1>Your garden</h1>
    <p>{g.garden.length === 0 ? "Plants you grow move in here for good." : `${g.garden.length} ${g.garden.length === 1 ? "plant" : "plants"}${g.garden.some((p) => p.golden) ? ` · ${g.garden.filter((p) => p.golden).length} golden` : ""}${g.garden.some((p) => p.trait) ? ` · ${g.garden.filter((p) => p.trait).length} with a rare look` : ""}`}</p>
  </header>

  <section class="bed" style="left: {PAD}px; top: {TOP}px; width: {bedW}px; height: {bedH}px" aria-label="Your plants" in:riseIn={{ i: 1 }}>
    <div class="cells" style="grid-template-columns: repeat({grid.cols}, {grid.s}px); grid-auto-rows: {grid.s}px">
      {#each layout as c, i (c.kind === "plant" ? c.tile.plant.id : `d${i}`)}
        {#if c.kind === "plant"}
          {@const p = c.tile.plant}
          <button type="button" class="tile" data-plant={p.id}
            class:sel={selId === p.id} class:dim={filtering && !matches(p)} class:lift={drag?.on && drag.id === p.id}
            style={drag?.on && drag.id === p.id ? `transform: translate(${drag.dx}px, ${drag.dy}px) scale(1.08)` : ""}
            onpointerdown={(e) => down(e, p.id)} onpointermove={move} onpointerup={up} onpointercancel={() => (drag = null)}
            onkeydown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); selId = selId === p.id ? null : p.id; } }}
            aria-label="{plantName(p)}{p.golden ? ", golden" : ""}{c.tile.count > 1 ? `, ${c.tile.count} grown` : ""}" aria-pressed={selId === p.id}>
            <PlantPic plant={p} size={grid.s * 0.92} />
            {#if c.tile.count > 1}<span class="clump">×{c.tile.count}</span>{/if}
            {#if p.nickname && grid.s >= 90}<span class="tag">{p.nickname}</span>{/if}
          </button>
        {:else if c.kind === "spot"}
          <div class="spot" aria-hidden="true"><svg viewBox="-40 -20 80 24" width={grid.s * 0.6} height={grid.s * 0.18}><ellipse cx="0" cy="-2" rx="24" ry="6" fill="#4A3826" opacity="0.4"></ellipse><path d="M-12 -4 q3 -3 6 0 M4 -3 q3 -2 6 0" stroke="#2A2418" stroke-width="1.4" fill="none" stroke-linecap="round" opacity="0.35"></path></svg></div>
        {:else}
          <div class="decor" aria-hidden="true"><svg viewBox="-40 -52 80 64" width={grid.s * 0.8} height={grid.s * 0.64}>{@html c.art}</svg></div>
        {/if}
      {/each}
    </div>
    {#if g.garden.length === 0}
      <div class="empty">
        <p>{g.growing ? `Your ${speciesOf(g.growing.species).name.toLowerCase()} moves in here when it's fully grown.` : "Pick your first plant. When it's fully grown it moves in here."}</p>
        {#if !g.growing}<button type="button" class="btn" onclick={() => (picking = true)}>Pick a plant</button>{/if}
      </div>
    {/if}
  </section>

  <aside class="side" style="top: {TOP}px; width: {SIDE}px; height: {bedH}px" in:riseIn={{ i: 2 }}>
    <div class="panel ui-glass">
      <GrowingCard growing={g.growing} bank={g.bank} held={g.siege ? 1 : 0} onpick={() => (picking = true)} />
      {#if g.growing}<button type="button" class="link" onclick={() => (picking = true)}>Grow something else</button>{/if}
    </div>

    {#if g.garden.length > 0}
      <div class="panel ui-glass filters" role="group" aria-label="Highlight plants">
        <div class="seg" role="radiogroup" aria-label="Which plants">
          {#each [["all", "All"], ["golden", "Golden"], ["rare", "Rare looks"]] as [k, l]}<button type="button" role="radio" aria-checked={filter === k} class:on={filter === k} onclick={() => (filter = k as typeof filter)}>{l}</button>{/each}
        </div>
        <div class="selects">
          <label><span class="sr">Subject</span><select bind:value={subj}><option value="">Any subject</option>{#each plantSubjects as s}<option value={s}>{s}</option>{/each}</select></label>
          <label><span class="sr">Month</span><select bind:value={month}><option value="">Any month</option>{#each months as m}<option value={m}>{monthName(m)}</option>{/each}</select></label>
        </div>
      </div>
    {/if}

    {#if sel}
      {#key sel.id}
      <div class="panel ui-glass story" in:riseIn aria-live="polite">
        <div class="story-top">
          <PlantPic plant={sel} size={96} />
          <div class="who">
            {#if renaming}
              <form onsubmit={(e) => { e.preventDefault(); saveName(); }}>
                <input bind:value={nameDraft} maxlength="24" placeholder={speciesOf(sel.species).name} aria-label="Nickname" />
                <button type="submit" class="mini">Save</button>
              </form>
            {:else}
              <h2>{sel.nickname || speciesOf(sel.species).name}</h2>
              <button type="button" class="link" onclick={() => { nameDraft = sel.nickname; renaming = true; }}>{sel.nickname ? "Rename" : "Give it a name"}</button>
            {/if}
            <span class="look">{plantLook(sel)}{selTile && selTile.count > 1 ? ` · ${selTile.count} grown` : ""}</span>
          </div>
        </div>
        {#if sel.legacy}
          <p class="note">From your first garden, before plants had stories.</p>
        {:else}
          <dl>
            <div><dt>Picked</dt><dd>{fmtDate(sel.started)}</dd></div>
            <div><dt>Fully grown</dt><dd>{fmtDate(sel.finished)}</dd></div>
            <div><dt>Took</dt><dd>{days(sel)} {days(sel) === 1 ? "day" : "days"}, {sel.rounds} {sel.rounds === 1 ? "round" : "rounds"}</dd></div>
            <div><dt>Focused</dt><dd>{hm(sel.focusMin)}</dd></div>
            {#if sel.best}<div><dt>Best round</dt><dd>{sel.best.minutes} min of {sel.best.subject}, score {sel.best.score}</dd></div>{/if}
          </dl>
          {#if subjParts.length}
            <div class="subj">
              <span class="bar" aria-hidden="true">{#each subjParts as s}<span style="width: {s.pct}%; background: {s.color}"></span>{/each}</span>
              <ul>{#each subjParts as s}<li><span class="dot" style="background: {s.color}"></span>{s.name} <b>{hm(s.min)}</b></li>{/each}</ul>
            </div>
          {/if}
        {/if}
        {#if tiles.length <= 300}
          <div class="moves">
            <button type="button" class="mini" onclick={() => moveBy(-1)} disabled={g.garden[0]?.id === sel.id}>Move earlier</button>
            <button type="button" class="mini" onclick={() => moveBy(1)} disabled={g.garden.at(-1)?.id === sel.id}>Move later</button>
          </div>
        {/if}
      </div>
      {/key}
    {:else if g.garden.length > 0}
      <p class="hint">Click a plant to see its story. Drag one onto another to swap them.</p>
    {/if}
  </aside>

  {#if picking}<PlantPicker onclose={() => (picking = false)} />{/if}
</div>

<style>
  .garden { position: absolute; inset: 0; color: var(--cream); font-family: var(--font-body); }
  header { position: absolute; left: 32px; top: 24px; padding: 6px 4px; }
  h1 { margin: 0; font: 600 var(--fs-display) var(--font-display); font-variation-settings: "SOFT" 100; line-height: 1.1; text-shadow: 0 1px 12px rgba(0, 0, 0, 0.25); }
  header p { margin: 2px 0 0; font-size: 14px; color: var(--cream-2); }
  .bed { position: absolute; box-sizing: border-box; border-radius: var(--r-panel); border: 1px solid var(--glass-line); overflow: hidden;
    background: radial-gradient(120% 90% at 30% 20%, rgba(150, 178, 98, 0.55), rgba(84, 112, 58, 0.6) 60%, rgba(56, 78, 40, 0.7)), rgba(60, 80, 44, 0.35);
    backdrop-filter: var(--glass-blur); -webkit-backdrop-filter: var(--glass-blur); display: grid; place-items: center; }
  .cells { display: grid; justify-content: center; align-content: center; }
  .tile { position: relative; display: grid; place-items: end center; padding: 0 0 6%; border: 0; border-radius: 16px; background: transparent; color: inherit; cursor: grab; touch-action: none; transition: background-color var(--t-quick), opacity 240ms var(--ease-out), transform 200ms var(--ease-out); }
  .tile:hover { background: rgba(241, 231, 210, 0.12); }
  .tile.sel { background: rgba(241, 231, 210, 0.2); box-shadow: inset 0 0 0 2px var(--cream); }
  .tile.dim { opacity: 0.28; }
  .tile.lift { z-index: 5; cursor: grabbing; transition: none; filter: drop-shadow(0 12px 14px rgba(0, 0, 0, 0.35)); }
  .tile:focus-visible { outline: 3px solid var(--focus); outline-offset: -3px; }
  .tile :global(.pp) { transform-origin: 50% 90%; }
  .tile:hover :global(.pp) { animation: sway 1.6s ease-in-out; }
  @keyframes sway { 0%, 100% { transform: rotate(0); } 30% { transform: rotate(-3deg); } 65% { transform: rotate(2deg); } }
  .clump { position: absolute; top: 8%; right: 10%; padding: 1px 7px; border-radius: 999px; background: rgba(20, 17, 12, 0.7); font-size: 12px; font-weight: 700; }
  .tag { position: absolute; top: 6%; left: 50%; translate: -50% 0; max-width: 92%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 1px 8px; border-radius: 999px; background: rgba(20, 17, 12, 0.6); font-size: 12px; font-weight: 600; }
  .spot { display: grid; place-items: end center; padding-bottom: 10%; }
  .decor { display: grid; place-items: end center; padding-bottom: 8%; opacity: 0.9; }
  .empty { position: absolute; left: 50%; top: 50%; translate: -50% -50%; display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 18px 24px; border-radius: var(--r-card); background: rgba(20, 17, 12, 0.55); text-align: center; max-width: 380px; }
  .empty p { margin: 0; font-size: 15px; }
  .side { position: absolute; right: 32px; display: flex; flex-direction: column; gap: 12px; }
  .panel { border-radius: var(--r-panel); padding: 12px; display: flex; flex-direction: column; gap: 8px; }
  .link { align-self: flex-start; padding: 2px 4px; border: 0; background: none; color: var(--cream-2); font: 600 13px var(--font-body); text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
  .link:hover { color: var(--cream); }
  .filters { gap: 10px; }
  .seg { display: flex; padding: 3px; border-radius: 999px; background: rgba(20, 17, 12, 0.35); }
  .seg button { flex: 1; height: 32px; border: 0; border-radius: 999px; background: transparent; color: var(--cream); font: 600 13px var(--font-body); cursor: pointer; transition: background-color var(--t-quick); }
  .seg button.on { background: var(--cream); color: var(--ink); }
  .selects { display: flex; gap: 8px; }
  .selects label { flex: 1; }
  select { width: 100%; height: 34px; padding: 0 10px; border-radius: 10px; border: 1px solid var(--glass-line); background: rgba(20, 17, 12, 0.35); color: var(--cream); font: 500 13px var(--font-body); }
  select option { background: #2a241b; }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  .story { gap: 12px; padding: 14px 16px; min-height: 0; overflow-y: auto; }
  .story-top { display: flex; gap: 12px; align-items: center; }
  .who { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .who h2 { margin: 0; font: 600 21px var(--font-display); font-variation-settings: "SOFT" 100; overflow: hidden; text-overflow: ellipsis; }
  .who form { display: flex; gap: 6px; }
  .who input { width: 130px; height: 32px; padding: 0 10px; border-radius: 10px; border: 1px solid var(--glass-line); background: rgba(20, 17, 12, 0.35); color: var(--cream); font: 500 14px var(--font-body); }
  .look { font-size: 13px; color: var(--cream-2); }
  dl { margin: 0; display: flex; flex-direction: column; gap: 6px; }
  dl div { display: flex; justify-content: space-between; gap: 12px; font-size: 13.5px; }
  dt { color: var(--cream-3); }
  dd { margin: 0; text-align: right; font-weight: 600; }
  .note { margin: 0; font-size: 13.5px; color: var(--cream-2); }
  .subj .bar { display: flex; height: 9px; border-radius: 999px; overflow: hidden; gap: 2px; background: rgba(20, 17, 12, 0.4); }
  .subj ul { list-style: none; margin: 8px 0 0; padding: 0; display: flex; flex-wrap: wrap; gap: 4px 12px; font-size: 13px; }
  .subj li { display: flex; gap: 6px; align-items: center; }
  .dot { width: 9px; height: 9px; border-radius: 50%; }
  .moves { display: flex; gap: 8px; }
  .mini { height: 30px; padding: 0 12px; border-radius: 999px; border: 1px solid var(--glass-line); background: transparent; color: var(--cream); font: 600 12.5px var(--font-body); cursor: pointer; }
  .mini:hover:not(:disabled) { background: rgba(241, 231, 210, 0.12); }
  .mini:disabled { opacity: 0.4; cursor: default; }
  .btn { height: 40px; padding: 0 20px; border: 0; border-radius: 999px; background: var(--moss); color: #f6eedc; font: 600 15px var(--font-body); cursor: pointer; box-shadow: 0 3px 0 #2b3b20; }
  .btn:hover { background: var(--moss-hi); }
  .hint { margin: 0; padding: 0 6px; font-size: 13px; color: var(--cream-2); text-shadow: 0 1px 6px rgba(0, 0, 0, 0.3); }
  button:focus-visible, select:focus-visible, input:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
  @media (prefers-reduced-motion: reduce) { .tile:hover :global(.pp) { animation: none; } .tile { transition: none; } }
</style>
