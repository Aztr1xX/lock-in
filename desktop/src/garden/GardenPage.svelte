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
  import { DECOR } from "./decor";
  import { plantHeight } from "../art/plants";
  import { mix, type Light } from "../ui/daylight";
  import { riseIn } from "../ui/motion";

  let { stageW, stageH, L }: { stageW: number; stageH: number; L: Light } = $props();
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
  // The garden is a little raised plot of land seen from the front and a bit above, like a page in
  // a picture book: a hedge at the back, rows of wooden raised beds that get smaller toward the
  // back, a lawn with mown stripes and a cut edge of soil at the front. Plants stand in the beds;
  // it all scales so 6 plants or 300 fit without scrolling.
  const SIDE = 340, GAP = 20, PAD = 28, TOP = 88, BOTTOM = 18;
  const plotW = $derived(stageW - PAD * 2 - SIDE - GAP);
  const plotH = $derived(stageH - TOP - BOTTOM);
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
  // a young garden still gets 12 spots; a growing one always keeps a few dug spots free
  const cells = $derived(Math.max(12, tiles.length + Math.min(4, Math.max(1, Math.round(tiles.length * 0.08)))));
  const BASE = 30;                  // the cut soil edge at the front
  const CW = 0.78, PITCH = 0.6;     // a plant's slot width and the row pitch, as parts of its height
  const rowScale = (r: number, R: number) => (R === 1 ? 1 : 0.72 + (0.28 * r) / (R - 1));
  const plot = $derived.by(() => {
    let best = { cols: 1, R: cells, s: 0 };
    for (let cols = 3; cols <= Math.max(3, cells); cols++) {
      const R = Math.ceil(cells / cols);
      let sum = 0;
      for (let r = 1; r < R; r++) sum += rowScale(r, R);
      const sh = (plotH - BASE - 16) / (0.98 * rowScale(0, R) + PITCH * sum + 0.36);
      const sw = (plotW - 24) / (cols * CW + 1.1);
      const s = Math.min(sh, sw, 185);
      // at the same size, the wider layout wins: the plot reads as a garden, not a tower
      if (s > best.s + 0.5 || (s > best.s - 0.5 && R >= cols / 2 && cols > best.cols && R * cols - cells < cols)) best = { cols, R, s };
    }
    const { cols, R, s } = best;
    const cx = plotW / 2;
    const rows: { y: number; f: number; x0: number; cw: number; bw: number }[] = [];
    let y = plotH - BASE - s * 0.34;
    for (let r = R - 1; r >= 0; r--) {
      const f = rowScale(r, R), cw = s * CW * f, bw = cols * cw + s * f * 0.22;
      rows[r] = { y, f, x0: cx - (cols * cw) / 2, cw, bw };
      if (r > 0) y -= s * PITCH * rowScale(r, R);
    }
    const yB = rows[0].y - s * rowScale(0, R) * 0.34, yF = plotH - BASE;
    const wF = cols * s * CW + s * 1.0, wB = Math.max(cols * s * CW * rowScale(0, R) + s * 0.6, wF * 0.84);
    return { cols, R, s, rows, yB, yF, wF, wB, cx };
  });
  // plants fill the beds in garden order, front row first so a small garden looks full up close;
  // the spots still waiting show a dug patch, and the next one has a little label
  type Slot = { r: number; c: number; tile: Tile | null; next: boolean };
  const slots = $derived.by((): Slot[] => {
    const out: Slot[] = [];
    let i = 0;
    for (let r = plot.R - 1; r >= 0; r--)
      for (let c = 0; c < plot.cols; c++, i++)
        out.push({ r, c, tile: tiles[i] ?? null, next: i === tiles.length });
    return out;
  });
  // where a plant's ground line sits inside PlantPic's box
  const baseGap = (species: string, size: number) => (size * 10) / Math.max(56, plantHeight(species) + 22);
  const P = $derived(plot);
  const lawn = $derived(mix(L.near, L.mid, 0.35));
  const walkC = $derived(mix(L.path, lawn, 0.3));
  const SOIL = "#4a3526";
  // a bed's parts, as parts of its row's plant size: the soil you see from above, the front board
  // and the board's top edge
  const BED = { soil: 0.16, face: 0.19, rim: 0.035 };
  // the lawn widens toward you; its sides are the garden's fences
  const edgeAt = (y: number) => {
    const { wB, wF, yB, yF } = plot;
    return (wB + ((wF - wB) * (y - yB)) / Math.max(1, yF - yB)) / 2 + plot.s * 0.12;
  };
  const lawnPath = $derived.by(() => {
    const { cx, yB } = plot, top = yB - 2, b = plotH + BOTTOM + 4;
    return `M${cx - edgeAt(top)} ${top} L${cx + edgeAt(top)} ${top} L${cx + edgeAt(b)} ${b} L${cx - edgeAt(b)} ${b} Z`;
  });
  const fences = $derived.by(() => {
    const { cx, yB, s: sz } = plot, b = plotH + BOTTOM + 40;
    return [-1, 1].map((side) => {
      const pickets: { x: number; y: number; w: number; side: number }[] = [];
      let y = yB + 2;
      while (y < b) {
        const k = 0.75 + (0.45 * (y - yB)) / Math.max(1, b - yB);
        const w = sz * 0.1 * k * (0.85 + (((pickets.length * 7) % 5) / 5) * 0.3);
        pickets.push({ x: cx + side * edgeAt(y), y, w, side });
        y += w * 0.9;
      }
      return { pickets };
    });
  });
  // gravel walks: one between each pair of beds and one along the front
  const walks = $derived.by(() => {
    const out: { x: number; y: number; w: number; h: number }[] = [];
    P.rows.forEach((row, r) => {
      const fy = row.y + (P.s * row.f * BED.soil) / 2 + P.s * row.f * BED.face + 3;
      const ny = r < P.R - 1 ? P.rows[r + 1].y - (P.s * P.rows[r + 1].f * (BED.soil / 2 + BED.rim)) : plotH - 4;
      const h = Math.max(0, ny - fy - 2);
      if (h < 4) return;
      const w = row.bw + P.s * row.f * 0.5;
      out.push({ x: P.cx - w / 2, y: fy, w, h: Math.min(h, P.s * row.f * 0.16) });
    });
    return out;
  });
  // the plot takes the light of the hour like the world behind it (lanterns and fireflies don't)
  const dim = $derived(L.phase === "night" ? "brightness(0.6) saturate(0.75)" : L.phase === "dusk" ? "brightness(0.8) saturate(0.9)" : L.phase === "dawn" ? "brightness(0.94)" : "brightness(1)");
  const night = $derived(L.phase === "night" || L.phase === "dusk");
  const flies = Array.from({ length: 9 }, (_, i) => ({ x: (i * 37 + 11) % 100, y: (i * 53 + 7) % 70, d: 5 + (i % 4) * 1.7, k: i * 0.8 }));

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
  <section class="bed" style="left: {PAD}px; top: {TOP}px; width: {plotW}px; height: {plotH}px; --dim: {dim}" aria-label="Your plants" in:riseIn={{ i: 1 }}>
    <svg class="ground" width={plotW} height={plotH + 14} aria-hidden="true">
      <defs>
        <filter id="gp-paint" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.012 0.03" numOctaves="3" seed="4" result="n"></feTurbulence>
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0.5 0.5 0 0 0" result="g"></feColorMatrix>
          <feComposite in="SourceGraphic" in2="g" operator="arithmetic" k1="0.36" k2="0.84" k3="0" k4="0"></feComposite>
        </filter>
              </defs>
      <!-- the lawn is the near meadow rising toward you: it starts at the world's own meadow at the
           window's edges and swells up to the hedge, so the garden sits in the land, not on a tile -->
      <path d={lawnPath} fill={lawn} filter="url(#gp-paint)"></path>
      <!-- low clipped hedges run down each side from the back hedge, closing the garden in -->
      {#each fences as fe}
        {#each fe.pickets as pk}<circle cx={pk.x + pk.side * pk.w * 0.3} cy={pk.y - pk.w * 0.9} r={pk.w * 0.85} fill={mix(L.tree, "#1a1a12", 0.25)}></circle>{/each}
        {#each fe.pickets as pk}<circle cx={pk.x} cy={pk.y - pk.w * 0.45} r={pk.w} fill={L.tree}></circle><circle cx={pk.x - pk.w * 0.3} cy={pk.y - pk.w * 0.8} r={pk.w * 0.42} fill={L.treeHi} opacity="0.55"></circle>{/each}
      {/each}
      <!-- gravel walks between the beds, and one along the front -->
      {#each walks as w}
        <rect x={w.x} y={w.y} width={w.w} height={w.h} rx={w.h / 2} fill={walkC} filter="url(#gp-paint)"></rect>
        <g fill={mix(walkC, "#3a2c1e", 0.3)} opacity="0.5">{#each Array.from({ length: Math.round(w.w / 26) }) as _, i}<ellipse cx={w.x + 12 + ((i * 83) % Math.max(1, w.w - 24))} cy={w.y + w.h * (0.3 + ((i * 37) % 5) / 12)} rx={1.4 + (i % 3) * 0.6} ry={1 + (i % 2) * 0.5}></ellipse>{/each}</g>
      {/each}
      <!-- a clipped hedge along the back -->
      <rect x={P.cx - P.wB / 2 + 6} y={P.yB - P.s * 0.11} width={P.wB - 12} height={P.s * 0.11 + 4} rx="4" fill={mix(L.tree, "#1a1a12", 0.15)}></rect>
      {#each Array.from({ length: Math.max(6, Math.round(P.wB / (P.s * 0.2))) }) as _, i}
        {@const n = Math.max(6, Math.round(P.wB / (P.s * 0.2)))}
        {@const hx = P.cx - P.wB / 2 + 10 + ((P.wB - 20) * i) / (n - 1)}
        {@const hr = P.s * 0.11 * (0.8 + ((i * 7) % 5) / 8)}
        <circle cx={hx + hr * 0.4} cy={P.yB - hr * 0.9} r={hr * 0.8} fill={mix(L.tree, "#1a1a12", 0.25)}></circle>
        <circle cx={hx} cy={P.yB - hr * 0.35} r={hr} fill={L.tree}></circle>
        <circle cx={hx - hr * 0.3} cy={P.yB - hr * 0.7} r={hr * 0.45} fill={L.treeHi} opacity="0.55"></circle>
      {/each}
      <rect x={P.cx - P.wB / 2 + 4} y={P.yB} width={P.wB - 8} height="5" rx="2.5" fill="#1a140c" opacity="0.16"></rect>
    </svg>

    {#each P.rows as row, r}
      {@const f = row.f}
      {@const dS = P.s * f * BED.soil}
      {@const fH = P.s * f * BED.face}
      {@const rim = P.s * f * BED.rim}
      {@const bx = P.cx - row.bw / 2}
      {@const top = row.y - dS / 2 - rim}
      {@const base = row.y + dS * 0.12}
      {@const mine = slots.filter((x) => x.r === r)}
      {@const fy = row.y + dS / 2 - (base - dS * 0.4)}
      <!-- the bed's back board and its soil; plants stand in the soil, then the front board and a
           little heap of earth at each stem are drawn over them, so every plant is planted -->
      <svg class="bedbox" style="left: {bx}px; top: {top}px; z-index: {r * 3 + 1}" width={row.bw} height={dS + rim + 2} aria-hidden="true">
        <rect x="0" y="0" width={row.bw} height={rim + 2} rx="2" fill="#b98656"></rect>
        <rect x="0" y="0" width={row.bw} height="1.6" fill="#e2b483" opacity="0.8"></rect>
        <rect x="0" y={rim} width={row.bw} height={dS + 2} fill={SOIL}></rect>
        <rect x="0" y={rim} width={row.bw} height={dS * 0.32} fill="#1e140c" opacity="0.45"></rect>
        {#each [0.5, 0.78] as k}<path d="M{fH * 0.4} {rim + dS * k} {Array.from({ length: 8 }, (_, i) => `Q${fH * 0.4 + ((row.bw - fH * 0.8) * (i + 0.5)) / 8} ${rim + dS * k - 1.6} ${fH * 0.4 + ((row.bw - fH * 0.8) * (i + 1)) / 8} ${rim + dS * k}`).join(' ')}" stroke="#5f4632" stroke-width="1.2" fill="none" opacity="0.7"></path>{/each}
        <rect x="0" y="0" width={fH * 0.34} height={dS + rim + 2} fill="#94643d"></rect>
        <rect x={row.bw - fH * 0.34} y="0" width={fH * 0.34} height={dS + rim + 2} fill="#94643d"></rect>
        {#each mine as sl}
          {@const x = row.x0 + sl.c * row.cw + row.cw / 2 - bx}
          {#if sl.tile}
            <ellipse cx={x} cy={base - top} rx={row.cw * 0.3} ry={dS * 0.2} fill="#140d08" opacity="0.5"></ellipse>
          {:else}
            <ellipse cx={x} cy={base - top} rx={row.cw * 0.22} ry={dS * 0.16} fill="#2c1f15"></ellipse>
            <path d="M{x - row.cw * 0.22} {base - top - 1} q{row.cw * 0.22} {-dS * 0.3} {row.cw * 0.44} 0" stroke="#6e5038" stroke-width="1.6" fill="none" stroke-linecap="round"></path>
          {/if}
        {/each}
      </svg>
      <div class="row" style="z-index: {r * 3 + 2}">
        {#each mine as sl (sl.tile ? sl.tile.plant.id : `s${r}-${sl.c}`)}
          {@const size = P.s * f}
          {@const left = row.x0 + sl.c * row.cw + row.cw / 2}
          {#if sl.tile}
            {@const p = sl.tile.plant}
            <button type="button" class="tile" data-plant={p.id}
              style="left: {left - row.cw / 2}px; top: {base - size + baseGap(p.species, size)}px; width: {row.cw}px; height: {size}px;{drag?.on && drag.id === p.id ? ` transform: translate(${drag.dx}px, ${drag.dy}px) scale(1.08)` : ''}"
              class:sel={selId === p.id} class:dim={filtering && !matches(p)} class:lift={drag?.on && drag.id === p.id}
              onpointerdown={(e) => down(e, p.id)} onpointermove={move} onpointerup={up} onpointercancel={() => (drag = null)}
              onkeydown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); selId = selId === p.id ? null : p.id; } }}
              aria-label="{plantName(p)}{p.golden ? ', golden' : ''}{sl.tile.count > 1 ? `, ${sl.tile.count} grown` : ''}" aria-pressed={selId === p.id}>
              <span class="glow" aria-hidden="true"></span>
              <PlantPic plant={p} size={size} soil={false} />
              {#if sl.tile.count > 1}<span class="clump">×{sl.tile.count}</span>{/if}
              {#if p.nickname && size >= 96}<span class="tag">{p.nickname}</span>{/if}
            </button>
          {:else if sl.next}
            <svg class="marker" style="left: {left - row.cw * 0.05}px; top: {base - size * 0.3}px" width={size * 0.3} height={size * 0.3} viewBox="0 0 30 30" aria-hidden="true">
              <path d="M6 30 V8" stroke="#8a6a48" stroke-width="2.4" stroke-linecap="round"></path><rect x="0" y="2" width="20" height="10" rx="1.5" fill="#efe3c6" stroke="#2a241c" stroke-width="1"></rect><path d="M4 7 h11" stroke="#8a7a60" stroke-width="1.2"></path>
            </svg>
          {/if}
        {/each}
      </div>
      <svg class="bedfront" style="left: {bx}px; top: {base - dS * 0.4}px; z-index: {r * 3 + 3}" width={row.bw} height={row.y + dS / 2 + fH - base + dS * 0.4 + 10} aria-hidden="true">
        {#each mine as sl}
          {#if sl.tile}
            {@const x = row.x0 + sl.c * row.cw + row.cw / 2 - bx}
            {@const m = Math.min(row.cw * 0.26, P.s * f * 0.12)}
            <path d="M{x - m * 1.25} {dS * 0.4 + m * 0.18} C{x - m * 0.8} {dS * 0.4 - m * 0.36} {x + m * 0.8} {dS * 0.4 - m * 0.36} {x + m * 1.25} {dS * 0.4 + m * 0.18} Z" fill="#6a4c36"></path>
            <path d="M{x - m * 1.25} {dS * 0.4 + m * 0.18} Q{x} {dS * 0.4 + m * 0.02} {x + m * 1.25} {dS * 0.4 + m * 0.18}" stroke="#3a281b" stroke-width="1.2" fill="none" opacity="0.6"></path>
            <path d="M{x - m * 0.9} {dS * 0.4 - m * 0.08} C{x - m * 0.4} {dS * 0.4 - m * 0.3} {x + m * 0.3} {dS * 0.4 - m * 0.3} {x + m * 0.7} {dS * 0.4 - m * 0.12}" stroke="#8a6748" stroke-width="1.3" fill="none" stroke-linecap="round"></path>
            <circle cx={x - m * 1.5} cy={dS * 0.4 + m * 0.12} r={m * 0.12} fill="#5a4130"></circle><circle cx={x + m * 1.45} cy={dS * 0.4 + m * 0.1} r={m * 0.09} fill="#6b4e38"></circle>
          {/if}
        {/each}
        <rect x="0" y={fy + fH - 2} width={row.bw} height="8" rx="4" fill="#1a140c" opacity="0.2" transform="translate(0 4)"></rect>
        <rect x="0" y={fy} width={row.bw} height={fH} rx="3" fill="#a8744a"></rect>
        <rect x="0" y={fy} width={row.bw} height={rim} fill="#d4a271"></rect>
        <path d="M3 {fy + rim + (fH - rim) * 0.5} H{row.bw - 3}" stroke="#7d5133" stroke-width="1.2" opacity="0.6"></path>
        <rect x="0" y={fy + fH * 0.82} width={row.bw} height={fH * 0.18} rx="3" fill="#8a5a35" opacity="0.55"></rect>
        <rect x="0" y={fy - rim * 0.6} width={fH * 0.42} height={fH + rim * 0.6} rx="2" fill="#8a5a35"></rect>
        <rect x={row.bw - fH * 0.42} y={fy - rim * 0.6} width={fH * 0.42} height={fH + rim * 0.6} rx="2" fill="#8a5a35"></rect>
        <!-- grass grows up against the board, which settles the bed into the lawn -->
        <g fill={mix(lawn, "#1c2a14", 0.28)}>{#each Array.from({ length: Math.max(3, Math.round(row.bw / (P.s * f * 0.55))) }) as _, i}{@const tx = fH * 0.5 + ((row.bw - fH) * ((i * 0.618) % 1))}{@const tk = P.s * f * (0.05 + ((i * 3) % 4) * 0.012)}<path d="M{tx - tk * 0.6} {fy + fH + 2} q{tk * 0.1} {-tk * 0.8} {-tk * 0.3} {-tk * 1.3} q{tk * 0.6} {tk * 0.4} {tk * 0.6} {tk * 1.1} q{tk * 0.1} {-tk * 1.1} {tk * 0.5} {-tk * 1.6} q{tk * 0.1} {tk * 1} {-tk * 0.1} {tk * 1.6} q{tk * 0.4} {-tk * 0.6} {tk * 0.8} {-tk * 0.8} q{-tk * 0.3} {tk * 0.5} {-tk * 0.3} {tk * 1} Z"></path>{/each}</g>
        <g fill="#5b3a22" opacity="0.7"><circle cx={fH * 0.21} cy={fy + fH * 0.3} r="1.3"></circle><circle cx={row.bw - fH * 0.21} cy={fy + fH * 0.3} r="1.3"></circle></g>
      </svg>
      {#if r === P.R - 1}
        {#each [-1, 1] as side}
          {@const lx = P.cx + side * (row.bw / 2 + P.s * 0.16)}
          {@const ly = row.y + dS / 2 + fH}
          <svg class="lamp" style="left: {lx - 30}px; top: {ly - P.s * 0.62}px; z-index: {r * 3 + 3}" width="60" height={P.s * 0.62 + 4} viewBox="-30 {-P.s * 0.62} 60 {P.s * 0.62 + 4}" aria-hidden="true">
            <defs><radialGradient id="gp-glow{side}"><stop offset="0" stop-color="#ffd98a" stop-opacity="0.7"></stop><stop offset="1" stop-color="#ffd98a" stop-opacity="0"></stop></radialGradient></defs>
            <ellipse cx="0" cy="1" rx="9" ry="2.6" fill="#1a140c" opacity="0.25"></ellipse>
            <circle cy={-P.s * 0.5} r="30" fill="url(#gp-glow{side})" opacity={L.lamp}></circle>
            <path d="M0 0 V{-P.s * 0.44}" stroke="#2a241c" stroke-width="3" stroke-linecap="round"></path>
            <path d="M-7 {-P.s * 0.44} h14 l-2 -12 h-10 z" fill={L.lamp > 0.2 ? "#f6cf74" : "#e2c48a"} stroke="#2a241c" stroke-width="1.4" stroke-linejoin="round"></path>
            <path d="M-9 {-P.s * 0.44 - 12} h18 l-9 -6 z" fill="#3b3226" stroke="#2a241c" stroke-width="1.4" stroke-linejoin="round"></path>
          </svg>
        {/each}
      {:else if r % 2 === 0 || P.R <= 3}
        {@const side = r % 2 ? 1 : -1}
        {@const key = ["birdbath", "mushrooms", "can", "stones", "rocks"][r % 5]}
        {@const ds = P.s * f * 0.32}
        <svg class="lamp" style="left: {P.cx + side * (row.bw / 2 + ds * 0.62) - ds / 2}px; top: {row.y + dS / 2 + fH - ds * 0.8}px; z-index: {r * 3 + 3}" width={ds} height={ds * 0.8} viewBox="-40 -52 80 64" aria-hidden="true">{@html DECOR[key]}</svg>
      {/if}
    {/each}
    {#if night}
      <div class="flies" aria-hidden="true" style="left: {P.cx - P.wB / 2}px; top: {P.yB - P.s * 0.3}px; width: {P.wB}px; height: {P.yF - P.yB}px">
        {#each flies as f}<i style="left: {f.x}%; top: {f.y}%; animation-duration: {f.d}s; animation-delay: -{f.k}s"></i>{/each}
      </div>
    {/if}
    {#if g.garden.length === 0}
      <div class="empty panel">
        <p>{g.growing ? `Your ${speciesOf(g.growing.species).name.toLowerCase()} moves into these beds when it's fully grown.` : "Pick your first plant. When it's fully grown it moves into these beds."}</p>
        {#if !g.growing}<button type="button" class="chip-btn" onclick={() => (picking = true)}>Pick a plant</button>{/if}
      </div>
    {/if}
  </section>

  <aside class="side panel" style="top: {TOP}px; width: {SIDE}px; max-height: {plotH}px" in:riseIn={{ i: 2 }}>
    <header>
      <h1>Your garden</h1>
      <p>{g.garden.length === 0 ? "Plants you grow move in here for good." : `${g.garden.length} ${g.garden.length === 1 ? "plant" : "plants"}${g.garden.some((p) => p.golden) ? ` · ${g.garden.filter((p) => p.golden).length} golden` : ""}${g.garden.some((p) => p.trait) ? ` · ${g.garden.filter((p) => p.trait).length} with a rare look` : ""}`}</p>
    </header>
    <div class="part">
      <GrowingCard growing={g.growing} bank={g.bank} held={g.siege ? 1 : 0} onpick={() => (picking = true)} />
      {#if g.growing}<button type="button" class="link" onclick={() => (picking = true)}>Grow something else</button>{/if}
    </div>

    {#if g.garden.length > 0}
      <div class="part filters" role="group" aria-label="Highlight plants">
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
      <div class="part story" in:riseIn aria-live="polite">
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
  .garden { position: absolute; inset: 0; color: var(--ink-on-panel); font-family: var(--font-body); }
  .bed { position: absolute; }
  .ground { position: absolute; left: 0; top: 0; overflow: visible; }
  .ground, .bedbox, .bedfront, .marker, .tile :global(.pp) { filter: var(--dim); }
  .row { position: absolute; inset: 0; pointer-events: none; }
  .bedbox, .bedfront, .lamp, .marker { position: absolute; overflow: visible; pointer-events: none; }
  .tile { position: absolute; display: grid; place-items: end center; padding: 0; border: 0; border-radius: 14px; background: transparent; color: inherit; cursor: grab; touch-action: none; pointer-events: auto; transition: opacity 240ms var(--ease-out), transform 200ms var(--ease-out); }
  .tile :global(.pp) { position: relative; transform-origin: 50% 90%; }
  .glow { position: absolute; left: 50%; bottom: 2%; width: 80%; height: 12%; translate: -50% 0; border-radius: 50%; background: radial-gradient(closest-side, rgba(255, 240, 200, 0.5), transparent); opacity: 0; transition: opacity var(--t-quick); }
  .tile:hover .glow { opacity: 0.6; }
  .tile.sel .glow { opacity: 1; }
  .tile.sel :global(.pp) { filter: var(--dim) drop-shadow(0 0 1.5px #fff6dc) drop-shadow(0 0 1.5px #fff6dc); }
  .tile.dim { opacity: 0.28; }
  .tile.lift { z-index: 50; cursor: grabbing; transition: none; filter: drop-shadow(0 12px 14px rgba(0, 0, 0, 0.35)); }
  .tile:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
  .tile:hover :global(.pp) { animation: sway 1.6s ease-in-out; }
  @keyframes sway { 0%, 100% { transform: rotate(0); } 30% { transform: rotate(-3deg); } 65% { transform: rotate(2deg); } }
  .clump { position: absolute; top: 4%; right: 0; padding: 1px 7px; border-radius: 999px; background: rgba(20, 17, 12, 0.7); font-size: 12px; font-weight: 700; color: #f4ecda; }
  .tag { position: absolute; top: 0; left: 50%; translate: -50% 0; max-width: 130%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 1px 8px; border-radius: 999px; background: rgba(20, 17, 12, 0.6); font-size: 12px; font-weight: 600; color: #f4ecda; }
  .flies { position: absolute; pointer-events: none; z-index: 40; }
  .flies i { position: absolute; width: 4px; height: 4px; border-radius: 50%; background: #fff3a8; box-shadow: 0 0 8px 3px rgba(255, 236, 140, 0.55); animation: fly ease-in-out infinite alternate; }
  @keyframes fly { 0% { transform: translate(0, 0); opacity: 0.2; } 50% { opacity: 1; } 100% { transform: translate(18px, -14px); opacity: 0.3; } }
  .empty { position: absolute; left: 50%; top: 40%; translate: -50% -50%; z-index: 60; display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 16px 22px; border-radius: 18px; text-align: center; max-width: 360px; }
  .empty p { margin: 0; font-size: 15px; }
  /* the side sheet: title, what's growing, highlights, then the picked plant's story */
  .side { position: absolute; right: 28px; box-sizing: border-box; display: flex; flex-direction: column; padding: 16px 18px; border-radius: 22px; overflow: hidden; }
  header h1 { margin: 0; font: 600 28px/1.1 var(--font-display); font-variation-settings: "SOFT" 100; }
  header p { margin: 2px 0 0; font-size: 13.5px; color: var(--ink-soft); }
  .part { display: flex; flex-direction: column; gap: 8px; padding: 14px 0 0; margin-top: 14px; border-top: 1px solid rgba(241, 231, 210, 0.12); }
  .link { align-self: flex-start; padding: 2px 4px; border: 0; background: none; color: var(--ink-soft); font: 600 13px var(--font-body); text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
  .link:hover { color: var(--ink-on-panel); }
  .filters { gap: 10px; }
  .seg { display: flex; padding: 3px; border-radius: 999px; background: rgba(12, 10, 8, 0.26); }
  .seg button { flex: 1; height: 32px; border: 0; border-radius: 999px; background: transparent; color: var(--ink-on-panel); font: 600 13px var(--font-body); cursor: pointer; transition: background-color var(--t-quick); }
  .seg button.on { background: var(--chip); color: var(--chip-ink); box-shadow: 0 2px 0 var(--chip-shadow); }
  .selects { display: flex; gap: 8px; }
  .selects label { flex: 1; }
  select { width: 100%; height: 34px; padding: 0 10px; border-radius: 10px; border: 1px solid var(--paper-edge); background: rgba(12, 10, 8, 0.26); color: var(--ink-on-panel); font: 500 13px var(--font-body); }
  select option { background: #2a241b; }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  .story { gap: 12px; min-height: 0; overflow-y: auto; scrollbar-width: thin; scrollbar-color: rgba(241, 231, 210, 0.3) transparent; }
  .story-top { display: flex; gap: 12px; align-items: center; }
  .who { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .who h2 { margin: 0; font: 600 21px var(--font-display); font-variation-settings: "SOFT" 100; overflow: hidden; text-overflow: ellipsis; }
  .who form { display: flex; gap: 6px; }
  .who input { width: 130px; height: 32px; padding: 0 10px; border-radius: 10px; border: 1px solid var(--paper-edge); background: rgba(12, 10, 8, 0.26); color: var(--ink-on-panel); font: 500 14px var(--font-body); }
  .look { font-size: 13px; color: var(--ink-soft); }
  dl { margin: 0; display: flex; flex-direction: column; gap: 6px; }
  dl div { display: flex; justify-content: space-between; gap: 12px; font-size: 13.5px; }
  dt { color: var(--ink-soft); }
  dd { margin: 0; text-align: right; font-weight: 600; }
  .note { margin: 0; font-size: 13.5px; color: var(--ink-soft); }
  .subj .bar { display: flex; height: 9px; border-radius: 999px; overflow: hidden; gap: 2px; background: rgba(20, 17, 12, 0.4); }
  .subj ul { list-style: none; margin: 8px 0 0; padding: 0; display: flex; flex-wrap: wrap; gap: 4px 12px; font-size: 13px; }
  .subj li { display: flex; gap: 6px; align-items: center; }
  .dot { width: 9px; height: 9px; border-radius: 50%; }
  .moves { display: flex; gap: 8px; }
  .mini { height: 30px; padding: 0 12px; border-radius: 999px; border: 1px solid var(--paper-edge); background: transparent; color: var(--ink-on-panel); font: 600 12.5px var(--font-body); cursor: pointer; }
  .mini:hover:not(:disabled) { background: var(--hover-on-panel, rgba(241, 231, 210, 0.12)); }
  .mini:disabled { opacity: 0.4; cursor: default; }
  .hint { margin: 14px 0 0; font-size: 13px; color: var(--ink-soft); }
  button:focus-visible, select:focus-visible, input:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
  @media (prefers-reduced-motion: reduce) { .tile:hover :global(.pp) { animation: none; } .tile { transition: none; } .flies i { animation: none; } }
</style>
