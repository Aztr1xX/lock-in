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
  import { DECOR, ORNAMENTS } from "./decor";
  import { SHOP, GIFTS } from "../game/extras";
  import Shop from "./Shop.svelte";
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
  // The garden grows a bed at a time, like a real cottage garden. Each bed holds BED_CAP plants in
  // the order you grew them (so a bed is a chapter, its sign shows the months), and inside a bed
  // the plants are planted the way gardeners do it: tall kinds at the back, short at the front,
  // the same kind kept together in a drift, and nothing on a strict grid. Beds sit three to a row
  // along gravel paths inside a hedge; the view starts close on the first bed and pulls back as
  // beds are added, so 3 plants or 300 always fit one screen.
  const BED_CAP = 20;
  const BW = 360, BH = 130;            // a bed's soil, in garden units (an ellipse seen from above)
  const RIM = 16;                      // the stone edge's face
  const PS = 104;                      // a plant's box, in garden units
  const GX = 64, GY = 132;             // paths between beds
  const ROW_COUNTS = [6, 7, 7];        // back, middle and front rows of a full bed
  const ROW_V = [-0.52, -0.02, 0.48];  // their depth inside the soil, as parts of its half depth
  const hash = (id: string) => { let h = 2166136261; for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619); return (h >>> 0) / 4294967296; };
  // a bed's 20 spots, in three staggered rows
  const SLOTS = ROW_V.flatMap((v, r) => {
    const half = (BW / 2) * Math.sqrt(1 - v * v) * 0.84;
    return Array.from({ length: ROW_COUNTS[r] }, (_, i) => ({ r, x: -half + (2 * half * (i + 0.5)) / ROW_COUNTS[r], y: v * (BH / 2) }));
  });
  // the order spots are filled in: each next spot is the one furthest from those taken (depth
  // counts for more, since the bed is foreshortened), so 3 plants sit spread across the bed
  const FILL = (() => {
    const order = [SLOTS.findIndex((s) => s.r === 1 && s.x > -20)];
    while (order.length < SLOTS.length) {
      let best = -1, bd = -1;
      SLOTS.forEach((s, i) => {
        if (order.includes(i)) return;
        const d = Math.min(...order.map((j) => Math.hypot(s.x - SLOTS[j].x, (s.y - SLOTS[j].y) * 2.4)));
        if (d > bd + 0.01) { bd = d; best = i; }
      });
      order.push(best);
    }
    return order;
  })();
  type Placed = { tile: Tile; x: number; y: number; scale: number };
  type Bed = { i: number; x: number; y: number; placed: Placed[]; free: { x: number; y: number }[]; label: string };
  const MARGIN = 100;                  // gravel and lawn around the beds, each side
  const nBeds = $derived(Math.max(1, Math.ceil(tiles.length / BED_CAP)));
  const extent = (cols: number, rows: number) => {
    const w = cols * BW + (cols - 1) * GX + MARGIN * 2, top = -(rows - 1) * (BH + GY) - BH / 2 - PS - 50, bottom = BH / 2 + RIM + 74;
    return { l: -w / 2, r: w / 2, t: top, b: bottom, w, h: bottom - top };
  };
  // as many beds to a row as lets the camera come closest
  const cols = $derived.by(() => {
    let best = 1, bk = 0;
    for (let c = 1; c <= Math.min(nBeds, 5); c++) {
      const e = extent(c, Math.ceil(nBeds / c)), k = Math.min(plotW / e.w, plotH / e.h, 1.5);
      if (k > bk + 0.002) { bk = k; best = c; }
    }
    return best;
  });
  const beds = $derived.by((): Bed[] => {
    const n = nBeds, C = cols;
    const out: Bed[] = [];
    for (let b = 0; b < n; b++) {
      const row = Math.floor(b / C), inRow = Math.min(C, n - row * C), col = b % C;
      const x = (col - (inRow - 1) / 2) * (BW + GX), y = -row * (BH + GY);
      const mine = tiles.slice(b * BED_CAP, (b + 1) * BED_CAP);
      // a part-full bed uses spots spread over the whole bed, not a crowd in one corner
      const used = FILL.slice(0, mine.length).map((i) => SLOTS[i]);
      // tallest kinds to the back, shortest to the front; along a row, the same kind side by side
      // (odd beds run their drifts the other way, so neighbouring beds don't repeat each other)
      const byH = [...mine].sort((p, q) => plantHeight(q.plant.species) - plantHeight(p.plant.species) || (p.plant.species < q.plant.species ? -1 : 1));
      const dir = b % 2 ? -1 : 1;
      const placed: Placed[] = [];
      let at = 0;
      for (let r = 0; r < ROW_V.length; r++) {
        const spots = used.filter((u) => u.r === r).sort((u, w) => u.x - w.x);
        const rowTiles = byH.slice(at, at + spots.length).sort((p, q) => dir * (p.plant.species < q.plant.species ? -1 : p.plant.species > q.plant.species ? 1 : 0) || p.plant.finished - q.plant.finished);
        at += spots.length;
        rowTiles.forEach((t, i) => {
          const h = hash(t.plant.id);
          placed.push({ tile: t, x: x + spots[i].x + (h - 0.5) * 18, y: y + spots[i].y + (hash(t.plant.id + "y") - 0.5) * 14, scale: 0.9 + h * 0.2 });
        });
      }
      // the spots still to come are low ground cover, so no soil is left bare
      const free = FILL.slice(mine.length).map((i) => ({ x: x + SLOTS[i].x, y: y + SLOTS[i].y }));
      const ms = mine.filter((t) => !t.plant.legacy).map((t) => t.plant.finished);
      const mon = (t: number) => new Date(t).toLocaleDateString("en-GB", { month: "short" });
      const label = ms.length ? (mon(Math.min(...ms)) === mon(Math.max(...ms)) ? mon(Math.min(...ms)) : `${mon(Math.min(...ms))} to ${mon(Math.max(...ms))}`) : "";
      out.push({ i: b, x, y, placed, free, label });
    }
    return out;
  });
  const rowsN = $derived(Math.ceil(nBeds / cols));
  const box = $derived(extent(cols, rowsN));
  // the gravel the beds stand in, with a path running out to the front
  const grav = $derived({ l: box.l + 34, r: box.r - 34, t: -(rowsN - 1) * (BH + GY) - BH / 2 - 44, b: BH / 2 + RIM + 40 });
  // ornaments where paths cross, and at the ends of the rows: the eye has somewhere to rest. Looks
  // from the shop and level gifts take these spots first (the rose arch stands over the front
  // path); the rest line the front lawn, and the little default ornaments fill what's left
  const ORN_K = 0.86;
  const placedDecor = $derived.by(() => {
    const spots: { x: number; y: number }[] = [];
    for (let r = 0; r < rowsN; r++) {
      const inRow = Math.min(cols, nBeds - r * cols), half = (inRow * BW + (inRow - 1) * GX) / 2, y = -r * (BH + GY);
      spots.push({ x: (r % 2 ? 1 : -1) * (half + 44), y: y - 8 });
      if (r < rowsN - 1) for (let c = 1; c < Math.min(cols, nBeds - (r + 1) * cols); c++) spots.push({ x: -half + c * (BW + GX) - GX / 2, y: y - (BH + GY) / 2 + 8 });
    }
    // the other end of each row too, so a young garden has room for what you buy
    for (let r = 0; r < rowsN; r++) {
      const inRow = Math.min(cols, nBeds - r * cols), half = (inRow * BW + (inRow - 1) * GX) / 2, y = -r * (BH + GY);
      spots.push({ x: (r % 2 ? -1 : 1) * (half + 44), y: y - 8 });
    }
    const owned = [...SHOP, ...GIFTS].filter((x) => x.kind === "ornament" && g.owned.has(x.key)).map((x) => x.art);
    const orn: { x: number; y: number; key: string }[] = [];
    const yF = grav.b + 12;
    if (owned.includes("arch")) orn.push({ x: 0, y: yF, key: "arch" });
    const rest = owned.filter((k) => k !== "arch");
    const front: number[] = [];
    for (let x = 80; x <= grav.r - 40; x += 84) front.push(-x, x);
    rest.forEach((key, i) => {
      if (i < spots.length) orn.push({ ...spots[i], key });
      else if (i - spots.length < front.length) orn.push({ x: front[i - spots.length], y: yF + ((i - spots.length) % 2 ? 2 : -2), key });
    });
    const keys = ["birdbath", "mushrooms", "stones", "can", "lantern", "rocks", "pond"];
    const decor = spots.slice(rest.length, spots.length - rowsN).map((sp, i) => ({ ...sp, key: keys[i % keys.length] }));
    return { orn, decor };
  });
  const decor = $derived(placedDecor.decor);
  const ornaments = $derived(placedDecor.orn);
  let shopOpen = $state(false);
  // the camera: as close as the garden allows, never closer than 1.5x, bottom-aligned
  const cam = $derived.by(() => {
    const k = Math.min((plotW - 8) / box.w, (plotH - 8) / box.h, 1.5);
    return { k, tx: plotW / 2 - ((box.l + box.r) / 2) * k, ty: plotH - box.b * k };
  });
  // where a plant's ground line sits inside PlantPic's box
  const baseGap = (species: string, size: number) => (size * 10) / Math.max(56, plantHeight(species) + 22);
  const lawn = $derived(mix(L.near, L.mid, 0.35));
  const walkC = $derived(mix(L.path, lawn, 0.3));
  const SOIL = "#4a3526";
  // stones along a bed's front edge
  // joints between the edging stones, along the front of a bed
  const EDGE = Array.from({ length: 15 }, (_, i) => { const a = Math.PI * ((i + 1) / 16); return { x: -Math.cos(a) * (BW / 2 + 8), y: Math.sin(a) * (BH / 2 + 6) }; });
  const ZB = 20000; // keeps every z-index positive: things further back are drawn first
  const z = (y: number) => ZB + Math.round(y);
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

</script>

<div class="garden">
  <section class="bed" style="left: {PAD}px; top: {TOP}px; width: {plotW}px; height: {plotH}px; --dim: {dim}" aria-label="Your plants" in:riseIn={{ i: 1 }}>
    <div class="world" style="transform: translate({cam.tx}px, {cam.ty}px) scale({cam.k})">
      <svg class="ground" style="left: {box.l - 30}px; top: {box.t - 40}px; z-index: 1" width={box.w + 60} height={box.h + 60} viewBox="{box.l - 30} {box.t - 40} {box.w + 60} {box.h + 60}" aria-hidden="true">
        <defs>
          <filter id="gp-paint" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency="0.012 0.03" numOctaves="3" seed="4" result="n"></feTurbulence>
            <feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0.5 0.5 0 0 0" result="g"></feColorMatrix>
            <feComposite in="SourceGraphic" in2="g" operator="arithmetic" k1="0.36" k2="0.84" k3="0" k4="0"></feComposite>
          </filter>
          <radialGradient id="gp-glow"><stop offset="0" stop-color="#ffd98a" stop-opacity="0.8"></stop><stop offset="1" stop-color="#ffd98a" stop-opacity="0"></stop></radialGradient>
        </defs>
        <!-- lawn inside the hedge -->
        <rect x={box.l} y={box.t} width={box.w} height={box.h} rx="26" fill={lawn} filter="url(#gp-paint)"></rect>
        <!-- the gravel the beds stand in, and the path out to the front -->
        <rect x={grav.l} y={grav.t} width={grav.r - grav.l} height={grav.b - grav.t} rx="40" fill={walkC} filter="url(#gp-paint)"></rect>
        <rect x="-48" y={grav.b - 20} width="96" height={box.b - grav.b + 20} fill={walkC} filter="url(#gp-paint)"></rect>
        <g fill={mix(walkC, "#3a2c1e", 0.35)} opacity="0.5">
          {#each Array.from({ length: Math.round(((grav.r - grav.l) * (grav.b - grav.t)) / 2600) }) as _, i}
            <ellipse cx={grav.l + 20 + (((i * 0.618) % 1) * (grav.r - grav.l - 40))} cy={grav.t + 16 + (((i * 0.382 + i * i * 0.0007) % 1) * (grav.b - grav.t - 32))} rx={1.6 + (i % 3) * 0.7} ry={1.1 + (i % 2) * 0.5}></ellipse>
          {/each}
        </g>
        <!-- clipped hedges: along the back, and down both sides -->
        {#each Array.from({ length: Math.ceil((box.h - 30) / 32) }) as _, i}
          {#each [box.l + 4, box.r - 4] as hx}
            {@const hy = box.t + 20 + i * 32}
            {@const hr = 25 + ((i * 7) % 4) * 2}
            <circle cx={hx + (hx < 0 ? 6 : -6)} cy={hy + 6} r={hr} fill={mix(L.tree, "#1a1a12", 0.3)}></circle>
            <circle cx={hx} cy={hy} r={hr} fill={L.tree}></circle>
            <circle cx={hx - hr * 0.3} cy={hy - hr * 0.35} r={hr * 0.42} fill={L.treeHi} opacity="0.5"></circle>
          {/each}
        {/each}
        {#each Array.from({ length: Math.ceil(box.w / 34) + 1 }) as _, i}
          {@const hx = box.l + i * 34}
          {@const hr = 26 + ((i * 5) % 4) * 2.5}
          <circle cx={hx + 4} cy={box.t - 2} r={hr} fill={mix(L.tree, "#1a1a12", 0.3)}></circle>
          <circle cx={hx} cy={box.t - 8} r={hr} fill={L.tree}></circle>
          <circle cx={hx - hr * 0.3} cy={box.t - 8 - hr * 0.4} r={hr * 0.42} fill={L.treeHi} opacity="0.5"></circle>
        {/each}
      </svg>

      {#each beds as bed (bed.i)}
        <!-- a raised bed with a stone edge, seen from above: its soil, the shadows the plants cast,
             and low ground cover wherever a plant hasn't come yet, so no soil is left bare -->
        <svg class="bedsvg" style="left: {bed.x - BW / 2 - 24}px; top: {bed.y - BH / 2 - 20}px; z-index: {z(bed.y - BH / 2 - 10)}" width={BW + 48} height={BH + RIM + 52} viewBox="{-BW / 2 - 24} {-BH / 2 - 20} {BW + 48} {BH + RIM + 52}" aria-hidden="true">
          <ellipse cx="0" cy={RIM + 10} rx={BW / 2 + 18} ry={BH / 2 + 10} fill="#1a140c" opacity="0.2"></ellipse>
          <ellipse cx="0" cy={RIM} rx={BW / 2 + 8} ry={BH / 2 + 6} fill="#8a7e6c"></ellipse>
          <rect x={-BW / 2 - 8} y="0" width={BW + 16} height={RIM} fill="#8a7e6c"></rect>
          <ellipse cx="0" cy={RIM * 0.92} rx={BW / 2 + 8} ry={BH / 2 + 6} fill="none" stroke="#5e5446" stroke-width="2" opacity="0.5"></ellipse>
          {#each EDGE as e}<path d="M{e.x} {e.y + 1} v{RIM - 2}" stroke="#5e5446" stroke-width="1.6" opacity="0.6"></path>{/each}
          <ellipse cx="0" cy="0" rx={BW / 2 + 8} ry={BH / 2 + 6} fill="#c4b59c"></ellipse>
          {#each EDGE as e}<path d="M{e.x * 0.975} {e.y * 0.94} L{e.x} {e.y}" stroke="#8a7e6c" stroke-width="1.4"></path>{/each}
          {#each EDGE as e}<path d="M{e.x * 0.975} {-e.y * 0.94} L{e.x} {-e.y}" stroke="#8a7e6c" stroke-width="1.4"></path>{/each}
          <ellipse cx="0" cy="0" rx={BW / 2} ry={BH / 2} fill="#2c1f15"></ellipse>
          <ellipse cx="0" cy="5" rx={BW / 2 - 4} ry={BH / 2 - 6} fill={SOIL}></ellipse>
          <g fill="#6a4c36" opacity="0.6">{#each Array.from({ length: 34 }) as _, i}<ellipse cx={-BW * 0.44 + ((i * 0.618) % 1) * BW * 0.88} cy={-BH * 0.36 + ((i * 0.382 + 0.1) % 1) * BH * 0.74 * Math.sin(Math.PI * ((i * 0.618) % 1))} rx="2.2" ry="1.3"></ellipse>{/each}</g>
          {#each bed.placed as pl}<ellipse cx={pl.x - bed.x + 4} cy={pl.y - bed.y + 2} rx={26 * pl.scale} ry={8 * pl.scale} fill="#140d08" opacity="0.45"></ellipse>{/each}
          {#each bed.free as fr, i}
            {@const tx = fr.x - bed.x}
            {@const ty = fr.y - bed.y}
            {@const ts = 0.75 + ((i * 0.618 + bed.i * 0.3) % 1) * 0.45}
            <g class="tuft" transform="translate({tx} {ty}) scale({ts})">
              <ellipse cx="0" cy="2" rx="20" ry="6" fill="#140d08" opacity="0.35"></ellipse>
              <circle cx="-10" cy="-4" r="9" fill={mix(L.tree, lawn, 0.55)}></circle>
              <circle cx="9" cy="-3" r="8" fill={mix(L.tree, lawn, 0.55)}></circle>
              <circle cx="0" cy="-8" r="10" fill={mix(L.treeHi, lawn, 0.45)}></circle>
              <circle cx="-3" cy="-12" r="3.4" fill={mix(L.treeHi, "#ffffff", 0.3)} opacity="0.5"></circle>
              {#if (i + bed.i) % 3 !== 2}{#each [[-8, -9], [6, -12], [11, -5]] as [dx, dy], j}<circle cx={dx} cy={dy} r="2" fill={["#f3ead2", "#f2b8c6", "#f6dd8a"][(i + bed.i) % 3]} opacity={j === 1 ? 1 : 0.9}></circle>{/each}{/if}
            </g>
          {/each}
        </svg>
        {#if bed.label && nBeds > 1}
          {@const ss = Math.min(2, Math.max(1, 0.7 / cam.k))}
          {@const sw = Math.max(48, bed.label.length * 7.6 + 16)}
          <svg class="deco" style="left: {bed.x - BW / 2 - 6 - (sw / 2 + 2) * ss}px; top: {bed.y + BH * 0.36 - 46 * ss}px; z-index: {z(bed.y + BH / 2 + RIM)}" width={(sw + 4) * ss} height={70 * ss} viewBox="{-sw / 2 - 2} -46 {sw + 4} 70" aria-hidden="true">
            <path d="M0 24 V-10" stroke="#6e5038" stroke-width="4" stroke-linecap="round"></path>
            <rect x={-sw / 2} y="-42" width={sw} height="26" rx="3" fill="#e8d6ae" stroke="#5e4330" stroke-width="2"></rect>
            <text x="0" y="-24.5" text-anchor="middle" font-size="13" font-weight="700" fill="#3a2a1c" font-family="var(--font-body)">{bed.label}</text>
          </svg>
        {/if}
        {#each bed.placed as pl (pl.tile.plant.id)}
          {@const p = pl.tile.plant}
          {@const size = PS * pl.scale}
          {@const gap = baseGap(p.species, size)}
          {@const m = size * 0.13}
          <button type="button" class="tile" data-plant={p.id}
            style="left: {pl.x - size / 2}px; top: {pl.y - size + gap}px; width: {size}px; height: {size}px; z-index: {z(pl.y)}"
            class:sel={selId === p.id} class:dim={filtering && !matches(p)}
            onclick={() => (selId = selId === p.id ? null : p.id)}
            aria-label="{plantName(p)}{p.golden ? ', golden' : ''}{pl.tile.count > 1 ? `, ${pl.tile.count} grown` : ''}" aria-pressed={selId === p.id}>
            <span class="glow" aria-hidden="true" style="top: {size - gap - size * 0.07}px"></span>
            <PlantPic plant={p} size={size} soil={false} />
            <!-- a little heap of earth over the stem: the plant is in the ground, not on it -->
            <svg class="mound" style="left: {size / 2 - m * 1.6}px; top: {size - gap - m * 0.5}px" width={m * 3.2} height={m * 0.9} viewBox="{-m * 1.6} {-m * 0.5} {m * 3.2} {m * 0.9}" aria-hidden="true">
              <path d="M{-m * 1.3} {m * 0.2} C{-m * 0.8} {-m * 0.4} {m * 0.8} {-m * 0.4} {m * 1.3} {m * 0.2} Z" fill="#5c4230"></path>
              <path d="M{-m * 0.9} {-m * 0.06} C{-m * 0.4} {-m * 0.3} {m * 0.3} {-m * 0.3} {m * 0.7} {-m * 0.1}" stroke="#86664a" stroke-width={Math.max(1, m * 0.1)} fill="none" stroke-linecap="round"></path>
            </svg>
            {#if pl.tile.count > 1}<span class="clump">×{pl.tile.count}</span>{/if}
            {#if p.nickname && size * cam.k >= 96}<span class="tag" style="scale: {1 / cam.k}">{p.nickname}</span>{/if}
          </button>
        {/each}
      {/each}

      {#each decor as d}
        <svg class="deco" style="left: {d.x - 35}px; top: {d.y - 46}px; z-index: {z(d.y)}" width="70" height="56" viewBox="-40 -52 80 64" aria-hidden="true">{@html DECOR[d.key]}</svg>
      {/each}
      {#each ornaments as o (o.key)}
        <svg class="deco" style="left: {o.x - 50 * ORN_K}px; top: {o.y - 96 * ORN_K}px; z-index: {z(o.y)}" width={100 * ORN_K} height={108 * ORN_K} viewBox="-50 -96 100 108" aria-hidden="true">{@html ORNAMENTS[o.key]}</svg>
      {/each}
      {#each [-1, 1] as side}
        {@const lx = side * (grav.r - 6)}
        {@const ly = grav.b - 6}
        <svg class="lamp" style="left: {lx - 40}px; top: {ly - 130}px; z-index: {z(ly)}" width="80" height="134" viewBox="-40 -130 80 134" aria-hidden="true">
          <ellipse cx="0" cy="0" rx="12" ry="4" fill="#1a140c" opacity="0.3"></ellipse>
          <circle cy="-104" r="40" fill="url(#gp-glow)" opacity={L.lamp}></circle>
          <path d="M0 0 V-92" stroke="#2a241c" stroke-width="4" stroke-linecap="round"></path>
          <path d="M-9 -92 h18 l-3 -16 h-12 z" fill={L.lamp > 0.2 ? "#f6cf74" : "#e2c48a"} stroke="#2a241c" stroke-width="1.8" stroke-linejoin="round"></path>
          <path d="M-12 -108 h24 l-12 -8 z" fill="#3b3226" stroke="#2a241c" stroke-width="1.8" stroke-linejoin="round"></path>
        </svg>
      {/each}
      {#if night}
        <div class="flies" aria-hidden="true" style="left: {grav.l}px; top: {grav.t - PS}px; width: {grav.r - grav.l}px; height: {grav.b - grav.t + PS}px; z-index: {ZB * 2}">
          {#each flies as f}<i style="left: {f.x}%; top: {f.y}%; animation-duration: {f.d}s; animation-delay: -{f.k}s; scale: {1 / cam.k}"></i>{/each}
        </div>
      {/if}
    </div>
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
      <button type="button" class="shop-btn" onclick={() => (shopOpen = true)}>Nectar shop<span>{Math.floor(g.nectar + 1e-9)}</span></button>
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
      </div>
      {/key}
    {:else if g.garden.length > 0}
      <p class="hint">Click a plant to see its story. Each bed holds 20 plants in the order you grew them, tall kinds at the back.</p>
    {/if}
  </aside>

  {#if picking}<PlantPicker onclose={() => (picking = false)} />{/if}
  {#if shopOpen}<Shop onclose={() => (shopOpen = false)} />{/if}
</div>

<style>
  .garden { position: absolute; inset: 0; color: var(--ink-on-panel); font-family: var(--font-body); }
  .bed { position: absolute; }
  .world { position: absolute; left: 0; top: 0; width: 0; height: 0; transform-origin: 0 0; }
  .ground, .bedsvg, .deco, .lamp { position: absolute; overflow: visible; pointer-events: none; }
  .ground, .bedsvg, .deco, .mound, .tile :global(.pp) { filter: var(--dim); }
  .tile { position: absolute; display: block; padding: 0; border: 0; border-radius: 14px; background: transparent; color: inherit; cursor: pointer; transition: opacity 240ms var(--ease-out); }
  .tile :global(.pp) { position: absolute; left: 0; top: 0; }
  .mound { position: absolute; overflow: visible; pointer-events: none; }
  .tile :global(.pp) { transform-origin: 50% 90%; }
  .glow { position: absolute; left: 50%; width: 80%; height: 14%; translate: -50% 0; border-radius: 50%; background: radial-gradient(closest-side, rgba(255, 240, 200, 0.5), transparent); opacity: 0; transition: opacity var(--t-quick); }
  .tile:hover .glow { opacity: 0.6; }
  .tile.sel .glow { opacity: 1; }
  .tile.sel :global(.pp) { filter: var(--dim) drop-shadow(0 0 1.5px #fff6dc) drop-shadow(0 0 1.5px #fff6dc); }
  .tile.dim { opacity: 0.28; }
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
  .shop-btn { margin-top: 10px; display: inline-flex; align-items: center; gap: 8px; height: 32px; padding: 0 6px 0 12px; border-radius: 999px; border: 1px solid var(--paper-edge); background: rgba(12, 10, 8, 0.26); color: var(--ink-on-panel); font: 600 13px var(--font-body); cursor: pointer; }
  .shop-btn:hover { background: rgba(241, 231, 210, 0.14); }
  .shop-btn span { padding: 2px 8px; border-radius: 999px; background: #E9C25A; color: #2a2418; font-weight: 700; font-variant-numeric: tabular-nums; }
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
  .mini { height: 30px; padding: 0 12px; border-radius: 999px; border: 1px solid var(--paper-edge); background: transparent; color: var(--ink-on-panel); font: 600 12.5px var(--font-body); cursor: pointer; }
  .mini:hover:not(:disabled) { background: var(--hover-on-panel, rgba(241, 231, 210, 0.12)); }
  .mini:disabled { opacity: 0.4; cursor: default; }
  .hint { margin: 14px 0 0; font-size: 13px; color: var(--ink-soft); }
  button:focus-visible, select:focus-visible, input:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
  @media (prefers-reduced-motion: reduce) { .tile:hover :global(.pp) { animation: none; } .tile { transition: none; } .flies i { animation: none; } }
</style>
