<script lang="ts" module>
  /** How many plants stand on one terrace at each "plants on screen" step, closest first. */
  export const ACROSS = [4, 6, 9, 13];
  const KEY = "lockin.gardenView";
  export function savedLevel(): number {
    try { const raw = localStorage.getItem(KEY); const v = raw === null ? NaN : Number(raw); return Number.isInteger(v) && v >= 0 && v < ACROSS.length ? v : 1; } catch { return 1; }
  }
  export function saveLevel(v: number) { try { localStorage.setItem(KEY, String(v)); } catch { /* not remembered */ } }
</script>

<script lang="ts">
  // The garden as a terraced hillside you scroll through. Each terrace is a stone-walled bed with
  // plants in the order you grew them, left to right; the newest terrace is at the front, by the
  // gate, and older ones climb the hill behind it, so scrolling up walks back in time. A stone
  // stair runs up the left side with a signpost wherever a new month starts, and the top of the
  // hill is where the garden began.
  //
  // How big the plants are is the reader's choice: "plants on screen" picks how many stand on a
  // terrace (4, 6, 9 or 13), and the terraces reflow, so the garden is laid out for that size
  // rather than shrunk to fit. 3 plants or 3,000 look the same way: full-size plants, more hill.
  // Only the terraces in view are drawn.
  import { tick, untrack } from "svelte";
  import type { GardenPlant, Growing } from "../game/types";
  import { growStage, speciesOf } from "../game/engine";
  import { plantName } from "../game/view";
  import PlantPic from "./PlantPic.svelte";
  import { plantHeight } from "../art/plants";
  import { LITTLE, thing } from "./decor";
  import { fill, frontLawn, GATE, HEDGE_TILE, hedgeEnd, hedgeTile, hilltopGrass, hilltopTrees, LAWN, DAY, steps as stoneSteps, trail, wall } from "./ground";
  import type { WorldStyle } from "../ui/scenery";
  import { FIRST_YARD, yardHedge, yardStyle, type HedgeLook } from "../ui/yard";
  import { mix, type Light } from "../ui/daylight";
  import { walk } from "./walk";
  import { arrows } from "../ui/arrows";

  let {
    plants, growing, width: full, height, L, selId, filtering, matches, ornaments, onselect, focus, style = yardStyle(FIRST_YARD), hedge = yardHedge(FIRST_YARD),
  }: {
    plants: GardenPlant[]; growing: Growing | null; width: number; height: number; L: Light;
    selId: string | null; filtering: boolean; matches: (p: GardenPlant) => boolean; ornaments: string[];
    onselect: (id: string) => void;
    /** scroll a plant into view (it changes each time it's asked) */
    focus: { id: string; n: number } | null;
    /** The colours of the fence and the path, and of the hedge. */
    style?: WorldStyle; hedge?: HedgeLook;
  } = $props();

  // ---------- the frame (the same at every size, so only the plants reflow) ----------
  const FRONTH = 224; // the lawn by the gate, with your ornaments on it
  const HEDGE = 34, STAIR = 66, END = 56, RAIL = 50, RAIL_GAP = 8, HEAD = 58;
  const x0 = HEDGE + STAIR;

  // the step you chose; one bigger than this garden needs falls back to the biggest that makes sense
  // (worked out, not set in an effect: that came after the first scroll and left it at the top)
  let chosen = $state(savedLevel());
  const level = $derived.by(() => Math.min(chosen, last));
  const n = $derived(ACROSS[level]);
  const inner = (w: number) => w - HEDGE * 2 - STAIR - END;
  // a plant's box is wider than its spot (the drawings are tall and narrow, so neighbours'
  // boxes overlap but the plants don't), and terraces overlap in depth: the front plants stand
  // in front of the stems of the row behind, like a planted border
  const sizeFor = (sp: number) => Math.min(sp * 1.22, 260);
  const pitchFor = (sp: number) => Math.round(sizeFor(sp) * 0.78);
  const count = $derived(plants.length);
  const slots = $derived(count + (growing ? 1 : 0));
  // a garden that needs scrolling with its plants at their biggest has a strip of dates beside it. It
  // stays at every size, so the garden doesn't change width as you step through them. With fewer than three
  // months to tell apart it would be an empty strip, so the hillside gets the room instead.
  const months = $derived(new Set(plants.filter((p) => !p.legacy).map((p) => { const d = new Date(p.finished); return d.getFullYear() * 12 + d.getMonth(); })).size);
  const dated = $derived(months > 2 && FRONTH + 170 + HEAD + Math.ceil(slots / ACROSS[0]) * pitchFor(inner(full) / ACROSS[0]) > height);
  const width = $derived(dated ? full - RAIL - RAIL_GAP : full);
  const innerW = $derived(inner(width));
  const x1 = $derived(width - HEDGE + 14); // the beds run on under the right-hand hedge, so they have no cut edge
  const spot = $derived(innerW / n);
  const S = $derived(sizeFor(spot));                // a plant's box
  const P = $derived(pitchFor(spot));               // one terrace, front to back
  const WALL = $derived(Math.max(12, P * 0.24));    // its stone wall's face
  const GROUND = $derived(P * 0.52);                // where plants stand, from the terrace's top
  const TOPH = $derived(HEAD + Math.max(170, P * 1.25)); // the top of the hill: trees, back hedge and landing

  const T = $derived(Math.max(1, Math.ceil(slots / n)));
  const worldH = $derived(TOPH + T * P + FRONTH);
  // a young garden sits at the bottom of the view with the hills behind showing above it
  const off = $derived(Math.max(0, height - worldH));
  const totalH = $derived(off + worldH);
  const top = (k: number) => off + TOPH + k * P;

  // a steady 0..1 number per name (FNV-1a, then mixed so names that differ by one letter differ a lot)
  const hash = (id: string) => {
    let h = 2166136261;
    for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
    h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
  // where the i-th plant stands: along its terrace, a gentle zigzag so a row never reads as a grid
  function at(i: number, id: string) {
    const k = Math.floor(i / n), c = i % n, h = hash(id);
    const zig = (c % 2 ? -0.1 : 0.05) * P + (hash(id + "z") - 0.5) * 0.05 * P;
    return { k, x: x0 + spot * (c + 0.5) + (h - 0.5) * 0.08 * spot, y: top(k) + GROUND + zig, sc: 0.93 + h * 0.12 };
  }
  // where a plant's ground line sits inside PlantPic's box
  const baseGap = (species: string, size: number) => (size * 10) / Math.max(56, plantHeight(species) + 22);

  // ---------- what's in view ----------
  let scroller = $state<HTMLDivElement | null>(null);
  let scrollY = $state(0);
  const k0 = $derived(Math.max(0, Math.floor((scrollY - off - TOPH) / P) - 1));
  const k1 = $derived(Math.min(T - 1, Math.ceil((scrollY + height - off - TOPH) / P) + 1));
  const shown = $derived.by(() => {
    const out: { k: number; list: { p: GardenPlant; i: number; x: number; y: number; sc: number }[]; empties: { x: number; y: number; i: number }[]; grow: { x: number; y: number } | null }[] = [];
    const ks = Array.from({ length: Math.max(0, k1 - k0 + 1) }, (_, i) => k0 + i);
    // the terrace the keyboard is on stays drawn when you scroll away from it, or its focus would be lost
    const held = holding && cur < count ? Math.floor(cur / n) : -1;
    if (held >= 0 && held < k0) ks.unshift(held); else if (held > k1) ks.push(held);
    for (const k of ks) {
      const list = [];
      for (let i = k * n; i < Math.min(count, (k + 1) * n); i++) { const a = at(i, plants[i].id); list.push({ p: plants[i], i, x: a.x, y: a.y, sc: a.sc }); }
      list.sort((a, b) => a.y - b.y); // further back first
      let grow: { x: number; y: number } | null = null;
      const empties: { x: number; y: number; i: number }[] = [];
      for (let i = Math.max(count, k * n); i < (k + 1) * n; i++) {
        const a = at(i, `empty${i}`);
        if (i === count && growing) grow = { x: a.x, y: a.y };
        else empties.push({ x: a.x, y: a.y, i });
      }
      out.push({ k, list, empties, grow });
    }
    return out;
  });

  // ---------- the keyboard: the plants are one Tab stop, and the arrow keys walk between them ----------
  let cur = $state(-1);         // the plant the keyboard was last on
  let holding = $state(false);  // and whether it's there now
  const stop = $derived.by(() => {
    const seen = (i: number) => i >= 0 && i < count && Math.floor(i / n) >= k0 && Math.floor(i / n) <= k1;
    if (holding || seen(cur)) return cur;
    const s = selId ? plants.findIndex((p) => p.id === selId) : -1;
    return seen(s) ? s : Math.min(count - 1, (k1 + 1) * n - 1); // else the newest one in view
  });
  async function onwalk(e: KeyboardEvent) {
    const tile = (e.target as HTMLElement).closest<HTMLElement>(".tile");
    if (!tile || !scroller || e.altKey || e.metaKey || e.shiftKey) return;
    const from = plants.findIndex((p) => p.id === tile.dataset.plant), to = walk(e.key, from, n, count, e.ctrlKey);
    if (to === null) return;
    e.preventDefault();
    if (to === from) return;
    cur = to;
    // its terrace comes into view, with some garden above and below it
    const a = at(to, plants[to].id), up = a.y - S - 24, down = a.y + P * 0.6;
    const y = up < scrollY ? up : down > scrollY + height ? down - height : null;
    await tick();
    scroller.querySelector<HTMLElement>(`[data-plant="${CSS.escape(plants[to].id)}"]`)?.focus({ preventScroll: true });
    if (y !== null) scroller.scrollTo({ top: y, behavior: reduced() ? "auto" : "smooth" });
  }

  // ---------- months: a signpost on the stair wherever a new month starts ----------
  // (the twelve names are looked up once: asking for one per plant took longer than anything else here)
  const MONTHS = Array.from({ length: 12 }, (_, m) => new Date(2026, m, 1).toLocaleDateString("en-GB", { month: "short" }));
  const mon = (t: number) => { const d = new Date(t), m = d.getMonth(); return { key: d.getFullYear() * 12 + m, m: MONTHS[m], y: d.getFullYear(), jan: m === 0 }; };
  const signs = $derived.by(() => {
    const out: { k: number; label: string; short: string; y: number }[] = [];
    let last = -1, first = true;
    for (let k = 0; k < T; k++) {
      const starts: ReturnType<typeof mon>[] = [];
      for (let i = k * n; i < Math.min(count, (k + 1) * n); i++) {
        const p = plants[i];
        if (p.legacy) continue;
        const m = mon(p.finished);
        if (m.key !== last) { starts.push(m); last = m.key; }
      }
      if (!starts.length) continue;
      const s = starts[0];
      if (first && k === 0 && starts.length === 1) { first = false; out.push({ k, label: "", short: String(s.y), y: top(k) }); continue; }
      const yr = first || s.jan ? ` ${s.y}` : "";
      first = false;
      out.push({ k, label: starts.length > 1 ? `${s.m}${k ? yr : ""} to ${starts[starts.length - 1].m}` : `${s.m}${yr}`, short: s.jan ? String(s.y) : s.m, y: top(k) });
    }
    return out;
  });
  const began = $derived(plants.find((p) => !p.legacy)?.finished ?? plants[0]?.finished ?? null);

  // ---------- ornaments: each has its own place on the front lawn, so buying one never moves another ----------
  // [how far along the lawn, how far down it, size]: tall ones along the wall, low ones in front of them
  const PLACES: Record<string, [number, number, number]> = {
    obelisk: [0.03, 84, 1.04], dovecote: [0.28, 84, 1.04], fountain: [0.51, 90, 1.08], sundial: [0.755, 82, 1], topiary: [0.985, 86, 1],
    gnome: [0.175, 140, 0.92], skep: [0.385, 146, 0.94], gazing: [0.645, 146, 0.92], barrow: [0.865, 148, 0.96], rabbit: [1.09, 144, 0.92], pinwheel: [0.28, 186, 0.88],
  };
  // (with small plants they are a little smaller too, so they never hide the newest ones)
  const placed = $derived(ornaments.flatMap((key) => {
    if (key === "arch") return [{ key, x: HEDGE + STAIR / 2, y: 58, k: 1.16, art: thing(key) }]; // over the path, at the foot of the steps
    const p = PLACES[key];
    return p ? [{ key, x: x0 + 62 + p[0] * (width - x0 - HEDGE - 160), y: p[1], k: p[2] * (P < 90 ? 0.84 : 1), art: thing(key) }] : [];
  }).sort((a, b) => a.y - b.y));
  // little things at the far end of every third terrace
  const little = Object.fromEntries(LITTLE.map((key) => [key, thing(key)]));
  const endDecor = (k: number) => (k % 3 === 1 ? little[LITTLE[Math.floor(k / 3) % LITTLE.length]] : null);
  const BENCH = thing("bench"), LAMP = thing("lamp");

  // ---------- colours ----------
  // The garden is painted in daylight colours (ground.ts) and the hour's light is laid over it with a
  // filter, the way the plants are, so ground, hedges and plants always darken together.
  const SOIL = "#4a3526", SOIL_HI = "#6a4c36";
  // Plants keep most of their colour after dark (Ryan: a dark garden made the flowers look worse):
  // the ground, walls and hedges take the night, the plants and signs only a touch of it, as if
  // lit by the lamps and the moon.
  const pdim = $derived(L.phase === "night" ? "brightness(0.9) saturate(0.95)" : L.phase === "dusk" ? "brightness(0.95) sepia(0.06)" : L.phase === "golden" ? "sepia(0.1) saturate(1.05)" : L.phase === "dawn" ? "brightness(0.97) sepia(0.04)" : "none");
  const dim = $derived(L.phase === "night" ? "brightness(0.62) saturate(0.75) hue-rotate(8deg)" : L.phase === "dusk" ? "brightness(0.78) saturate(0.88) sepia(0.12)" : L.phase === "golden" ? "sepia(0.14) saturate(1.06) brightness(0.98)" : L.phase === "dawn" ? "brightness(0.92) sepia(0.08)" : "none");
  const night = $derived(L.phase === "night" || L.phase === "dusk");
  const flies = Array.from({ length: 12 }, (_, i) => ({ x: (i * 37 + 11) % 100, y: (i * 53 + 7) % 90, d: 5 + (i % 4) * 1.7, k: i * 0.8 }));

  // the hedges are pictures that repeat: only the stretch near the view is painted
  const THICK = 62;
  const sides = $derived([hedgeTile(true, THICK, hedge, 3), hedgeTile(true, THICK, hedge, 4)]), across = $derived(hedgeTile(false, THICK, hedge, 6));
  const hedgeFrom = $derived(Math.max(0, Math.floor((scrollY - off - HEAD - 120) / HEDGE_TILE)) * HEDGE_TILE);
  const hedgeH = $derived(Math.min(worldH - HEAD - 34 - hedgeFrom, height + HEDGE_TILE * 2));
  const front = $derived(frontLawn(width, FRONTH, HEDGE + STAIR / 2, hedge, style));

  // the mossy bank at the back of a terrace: a soft scalloped edge
  function bank(k: number, y0: number) {
    const h = Math.max(8, P * 0.27), w = Math.max(16, Math.min(30, spot * 0.22));
    let d = `M${x0 - 4} ${y0} H${x1} V${y0 + h}`;
    let j = 0;
    for (let x = x1; x > x0 - 4; x -= w, j++) {
      const r = hash(`bk${k}:${j}`);
      d += ` q${-w / 2} ${(3 + r * 6) * Math.min(1.4, P / 100)} ${-w} ${(r - 0.5) * 3}`;
    }
    return d + ` L${x0 - 4} ${y0 + h} Z`;
  }
  // low clumps between plants and along the front of a bed
  function cover(k: number, y0: number) {
    const out: { x: number; y: number; s: number; f: number; kind: number }[] = [];
    const s0 = Math.max(0.42, S / 165);
    for (let c = 0; c <= n; c++) {
      const h = hash(`cv${k}:${c}`);
      const h2 = hash(`cw${k}:${c}`);
      const cx = Math.min(x0 + innerW + END * 0.5 - 18, Math.max(x0 + 14, x0 + spot * c + (h - 0.5) * spot * 0.25));
      out.push({ x: cx, y: y0 + GROUND - P * 0.04 + h * P * 0.06, s: s0 * (0.75 + h * 0.45), f: h < 0.4 ? Math.floor(h * 10) % 4 : -1, kind: Math.floor(h2 * 3) });
      if (c < n && h2 > 0.3) out.push({ x: x0 + spot * (c + 0.5) + (h2 - 0.5) * spot * 0.8, y: y0 + P - WALL - P * 0.04, s: s0 * (0.55 + h2 * 0.3), f: h2 > 0.75 ? (c + k) % 4 : -1, kind: Math.floor(h * 7) % 3 });
    }
    return out;
  }
  // one or two trailing plants hanging over each wall
  function trails(k: number) {
    const out: { x: number; f: number }[] = [];
    const h = hash(`tr${k}`), h2 = hash(`tr2${k}`);
    out.push({ x: x0 + innerW * (0.1 + h * 0.35), f: h > 0.5 ? k % 4 : -1 });
    if (h2 > 0.4) out.push({ x: x0 + innerW * (0.55 + h2 * 0.38), f: h2 > 0.7 ? (k + 1) % 4 : -1 });
    return out;
  }

  // ---------- plants on screen ----------
  // honest counts for each step: plants across x terraces that fit in the view
  const counts = $derived(ACROSS.map((a) => {
    const p = pitchFor(innerW / a);
    const c = a * Math.max(1, Math.round((height - 60) / p));
    return c >= 40 ? Math.round(c / 10) * 10 : c >= 20 ? Math.round(c / 5) * 5 : c;
  }));
  // steps past the one that already shows the whole garden aren't offered
  const steps = $derived.by(() => {
    const out: { i: number; label: string; all: boolean }[] = [];
    for (let i = 0; i < ACROSS.length; i++) {
      const all = counts[i] >= slots;
      out.push({ i, label: all ? `All ${count}` : String(counts[i]), all });
      if (all) break;
    }
    return out;
  });
  const last = $derived(steps[steps.length - 1].i);

  let zooming = $state(false);
  let zt = 0;
  /** Changes the step, keeping the plant nearest (sx, sy) in the view where it was. */
  async function setLevel(next: number, sx = width / 2, sy = height / 2, fromPointer = false) {
    next = Math.max(0, Math.min(last, next));
    if (next === level || !scroller) return;
    // the plant under the pointer (or the middle of the view) stays put
    // (the picked plant wins when it's on screen and the change didn't come from the pointer)
    let best = -1, bd = Infinity;
    for (const t of shown) for (const it of t.list) {
      const d = Math.hypot(it.x - sx, (it.y - S * 0.4 - (scrollY + sy)) * 1.4);
      if (d < bd) { bd = d; best = it.i; }
      if (!fromPointer && it.p.id === selId && it.y - scrollY > 0 && it.y - S - scrollY < height) { best = it.i; bd = -1; }
    }
    const atBottom = scrollY >= totalH - height - 4;
    const screenY = best >= 0 ? at(best, plants[best].id).y - scrollY : 0;
    chosen = next;
    saveLevel(next);
    zooming = true;
    clearTimeout(zt);
    zt = window.setTimeout(() => (zooming = false), 320);
    await tick();
    if (!scroller) return;
    if (atBottom || best < 0) scroller.scrollTop = totalH;
    else scroller.scrollTop = at(best, plants[best].id).y - screenY;
    scrollY = scroller.scrollTop;
  }

  // pinch on a touchpad (or Ctrl + wheel) steps through the sizes; + and - keys too
  let wheelAcc = 0, wheelAt = 0;
  function onwheel(e: WheelEvent) {
    if (!e.ctrlKey) return;
    e.preventDefault();
    const now = performance.now();
    if (now - wheelAt > 400) wheelAcc = 0;
    wheelAcc += e.deltaY;
    if (Math.abs(wheelAcc) < 40 || now - wheelAt < 260) return;
    const r = scroller!.getBoundingClientRect(), k = r.height / height;
    setLevel(level + (wheelAcc > 0 ? 1 : -1), (e.clientX - r.left) / k, (e.clientY - r.top) / k, true);
    wheelAcc = 0; wheelAt = now;
  }
  function onkey(e: KeyboardEvent) {
    if (e.key === "+" || e.key === "=") { e.preventDefault(); setLevel(level - 1); }
    else if (e.key === "-" || e.key === "_") { e.preventDefault(); setLevel(level + 1); }
  }

  // ---------- scrolling ----------
  // opens at the front (the newest plants), and stays there as plants arrive if you were there
  let stuck = true;
  let moving = $state(false), mt = 0;
  function onscroll() {
    if (!scroller) return;
    scrollY = scroller.scrollTop;
    moving = true; clearTimeout(mt); mt = window.setTimeout(() => (moving = false), 900);
    stuck = scrollY >= scroller.scrollHeight - scroller.clientHeight - 4;
  }
  $effect(() => {
    void totalH; void height;
    if (scroller && stuck) untrack(() => { scroller!.scrollTop = scroller!.scrollHeight; scrollY = scroller!.scrollTop; });
  });
  const away = $derived(totalH - height - scrollY > height * 0.6);
  function toNewest() { scroller?.scrollTo({ top: totalH, behavior: reduced() ? "auto" : "smooth" }); }
  function reduced() { return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches; }

  // a plant asked for from outside (a month picked, a filter): its terrace comes to the middle
  $effect(() => {
    const f = focus;
    if (!f || !scroller) return;
    untrack(() => {
      const i = plants.findIndex((p) => p.id === f.id);
      if (i < 0) return;
      const y = at(i, f.id).y - height / 2;
      scroller!.scrollTo({ top: y, behavior: reduced() ? "auto" : "smooth" });
    });
  });

  // ---------- the date rail along the right edge ----------
  const RAIL_PAD = 0;
  const railH = $derived(height - RAIL_PAD * 2);
  const railMarks = $derived.by(() => {
    const out: { y: number; text: string; year: boolean; top: number }[] = [];
    let lastY = -99;
    // years first so they always win a crowded spot
    const all = signs.map((s) => ({ y: ((s.y + P / 2) / totalH) * railH, text: s.short, year: /^\d+$/.test(s.short), top: s.y }));
    for (const m of [...all].sort((a, b) => Number(b.year) - Number(a.year))) {
      if (out.some((o) => Math.abs(o.y - m.y) < 17)) continue;
      out.push(m);
    }
    void lastY;
    return out.sort((a, b) => a.y - b.y);
  });
  // the month of the plants in the middle of the view, shown by the rail while you travel
  const nowLabel = $derived.by(() => {
    const k = Math.max(0, Math.min(T - 1, Math.floor((scrollY + height / 2 - off - TOPH) / P)));
    const p = plants.slice(k * n, (k + 1) * n).find((x) => !x.legacy);
    return p ? mon(p.finished).m : "";
  });
  const thumb = $derived({ y: (scrollY / totalH) * railH, h: Math.max(18, (height / totalH) * railH) });
  let railDrag = $state(false);
  function railTo(e: PointerEvent, el: HTMLElement) {
    const r = el.getBoundingClientRect(), k = r.height / railH;
    const f = Math.min(1, Math.max(0, (e.clientY - r.top) / k / railH));
    scroller!.scrollTop = f * totalH - height / 2;
  }
</script>

<div class="terr" style="width: {full}px; height: {height}px; --dim: {dim}; --pdim: {pdim}">
  <div class="land" style="width: {width}px; height: {height}px">
  <svg width="0" height="0" style="position: absolute" aria-hidden="true">
    <defs>
      <filter id="tr-paint" x="-5%" y="-10%" width="110%" height="120%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.014 0.04" numOctaves="3" seed="4" result="n"></feTurbulence>
        <feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0.5 0.5 0 0 0" result="g"></feColorMatrix>
        <feComposite in="SourceGraphic" in2="g" operator="arithmetic" k1="0.34" k2="0.86" k3="0" k4="0"></feComposite>
      </filter>
      <radialGradient id="tr-glow"><stop offset="0" stop-color="#ffd98a" stop-opacity="0.8"></stop><stop offset="1" stop-color="#ffd98a" stop-opacity="0"></stop></radialGradient>
    </defs>
  </svg>

  <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
  <div class="scroll" id="garden-scroll" bind:this={scroller} onscroll={onscroll} {onwheel} onkeydown={(e) => { onkey(e); onwalk(e); }}
    onfocusin={(e) => { const id = (e.target as HTMLElement).closest<HTMLElement>(".tile")?.dataset.plant; if (id) { cur = plants.findIndex((p) => p.id === id); holding = true; } }} onfocusout={() => (holding = false)} tabindex="-1" role="region" aria-label="Your plants, newest at the front. Arrow keys walk between them, plus and minus change how many you see.">
    <div class="world" class:zooming style="height: {totalH}px; transform-origin: 50% {scrollY + height / 2}px">
      <!-- lawn inside the hedges, from the back hedge to the gate -->
      <div class="lawn" style="top: {off + HEAD + 20}px; height: {worldH - HEAD - 20}px; background-color: {LAWN}"></div>

      <!-- the top of the hill: the back hedge, and a bench where the garden began -->
      {#if scrollY < off + TOPH + P}
        <svg class="seg" style="top: {off}px" width={width} height={TOPH} viewBox="0 0 {width} {TOPH}" aria-hidden="true">
          {@html hilltopTrees(width, HEAD + 12)}
          <g filter="url(#tr-paint)">
            {@html hilltopGrass(width, TOPH, HEAD + 60)}
            <!-- the stair comes up to a little gravel landing under the back hedge -->
            <path d="M{HEDGE - 6} {TOPH} V{HEAD + 40} q0 -6 8 -6 h{STAIR + 24} q16 2 14 22 V{TOPH - 74} q-2 14 -16 12 h{-18} q-8 0 -8 8 V{TOPH} z" fill="#b9ab8e" stroke="#94866a" stroke-width="1.600"></path>
          </g>
          <g transform="translate({HEDGE + 58} {HEAD + 92}) scale(0.95)">{@html BENCH}</g>
        </svg>
        {#if began}
          <div class="post began" style="left: {HEDGE + 156}px; top: {off + HEAD + 46}px"><small>Started</small>{new Date(began).toLocaleDateString("en-GB", { month: "short", year: "numeric" })}</div>
        {/if}
      {/if}

      <div class="hedge" style="left: 0; top: {off + HEAD - 26}px; width: {width}px; height: {THICK}px; background-image: {across}"></div>

      <!-- the terraces in view, back to front -->
      {#each shown as t (t.k)}
        {@const y0 = top(t.k)}
        <svg class="seg" style="top: {y0}px" width={width} height={P} viewBox="0 {y0} {width} {P}" aria-hidden="true">
          <g filter="url(#tr-paint)">
            <!-- the bed's soil, with a mossy bank along the foot of the wall behind it -->
            <rect x={x0 - 4} y={y0} width={x1 - x0 + 4} height={P - WALL} fill={SOIL}></rect>
            <path d={bank(t.k, y0)} fill={mix(LAWN, DAY.tree, 0.45)} transform="translate(0 3)" opacity="0.8"></path>
            <path d={bank(t.k, y0)} fill={mix(LAWN, DAY.tree, 0.12)}></path>
            <g fill={SOIL_HI} opacity="0.55">
              {#each Array.from({ length: Math.round(innerW / 30) }) as _, i}
                <ellipse cx={x0 + ((i * 0.618 + t.k * 0.13) % 1) * innerW} cy={y0 + P * 0.16 + ((i * 0.382 + t.k * 0.29) % 1) * (P - WALL - P * 0.2)} rx="2.2" ry="1.3"></ellipse>
              {/each}
            </g>
            <g transform="translate(0 {y0 + P - WALL})">{@html wall(t.k, x0 - 6, x1, WALL)}</g>
            <rect x={x0 - 6} y={y0 + P - 2} width={x1 - x0 + 6} height="3" fill="#1a140c" opacity="0.22"></rect>
            {@html stoneSteps(t.k, HEDGE - 6, y0, STAIR + 4, P)}
          </g>
          <!-- low ground cover between the plants, so the bed reads as planted, not bare earth -->
          {#each cover(t.k, y0) as c}
            <g transform="translate({c.x} {c.y}) scale({c.s})">{@html fill(c.kind, c.f)}</g>
          {/each}
          <!-- trailing plants spilling over the wall here and there -->
          {#each trails(t.k) as tr, ti}
            <g transform="translate({tr.x} {y0 + P - WALL}) scale({Math.max(0.5, WALL / 30)})">{@html trail(t.k * 2 + ti, tr.f)}</g>
          {/each}
          <!-- shadows under the plants, and low tufts in the spots still to come -->
          {#each t.list as it}<ellipse cx={it.x + 4} cy={it.y + 2} rx={S * 0.2 * it.sc} ry={S * 0.055 * it.sc} fill="#140d08" opacity="0.4"></ellipse>{/each}
          {#each t.empties as e}
            {@const ts = (S / 120) * (0.8 + ((e.i * 0.618) % 1) * 0.35)}
            <g transform="translate({e.x} {e.y}) scale({ts})">
              <ellipse cx="0" cy="2" rx="16" ry="5" fill="#140d08" opacity="0.3"></ellipse>
              {@html fill(2, -1)}
            </g>
          {/each}
          {#if endDecor(t.k)}
            <g transform="translate({width - HEDGE - END / 2 - 12} {y0 + GROUND + 4}) scale({Math.min(0.85, P / 125)})">{@html endDecor(t.k)}</g>
          {/if}
        </svg>

        {#each t.list as it (it.p.id)}
          {@const p = it.p}
          {@const size = S * it.sc}
          {@const gap = baseGap(p.species, size)}
          {@const m = size * 0.13}
          <button type="button" class="tile" data-plant={p.id} tabindex={it.i === stop ? 0 : -1}
            style="left: {it.x - size / 2}px; top: {it.y - size + gap}px; width: {size}px; height: {size}px"
            class:sel={selId === p.id} class:dim={filtering && !matches(p)}
            onclick={() => onselect(p.id)}
            title={plantName(p)} aria-label="{plantName(p)}{p.golden ? ', golden' : ''}{p.finished ? `, grown ${new Date(p.finished).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}` : ''}" aria-pressed={selId === p.id}>
            <span class="glow" aria-hidden="true" style="top: {size - gap - size * 0.07}px"></span>
            <PlantPic plant={p} size={size} soil={false} still={level >= 1} />
            <svg class="mound" style="left: {size / 2 - m * 1.6}px; top: {size - gap - m * 0.5}px" width={m * 3.2} height={m * 0.9} viewBox="{-m * 1.6} {-m * 0.5} {m * 3.2} {m * 0.9}" aria-hidden="true">
              <path d="M{-m * 1.3} {m * 0.2} C{-m * 0.8} {-m * 0.4} {m * 0.8} {-m * 0.4} {m * 1.3} {m * 0.2} Z" fill="#5c4230"></path>
              <path d="M{-m * 0.9} {-m * 0.06} C{-m * 0.4} {-m * 0.3} {m * 0.3} {-m * 0.3} {m * 0.7} {-m * 0.1}" stroke="#86664a" stroke-width={Math.max(1, m * 0.1)} fill="none" stroke-linecap="round"></path>
            </svg>
            {#if p.nickname && level <= 1}<span class="tag">{p.nickname}</span>{/if}
          </button>
        {/each}

        {#if t.grow && growing}
          {@const size = S * 0.96}
          {@const gap = baseGap(growing.species, size)}
          {@const pct = Math.floor((100 * growing.grown) / growing.need)}
          <div class="growing" style="left: {t.grow.x - size / 2}px; top: {t.grow.y - size + gap}px; width: {size}px; height: {size}px" title="{speciesOf(growing.species).name}, growing now ({pct}%)">
            <PlantPic plant={{ species: growing.species }} stage={Math.max(1, growStage(growing.grown, growing.need))} size={size} soil={true} />
            {#if level <= 2}<span class="stake" style="left: {size / 2}px; top: {size - gap + 7}px">{speciesOf(growing.species).name}<i style="width: {Math.max(4, pct)}%"></i></span>{/if}
          </div>
        {/if}
      {/each}

      <!-- the hedges down both sides, in front of where the walls end -->
      {#each [0, 1] as i}<div class="hedge down" style="{i ? 'right' : 'left'}: {HEDGE / 2 - THICK / 2}px; top: {off + HEAD + 6 + hedgeFrom}px; width: {THICK}px; height: {hedgeH}px; background-image: {sides[i]}"></div>{/each}

      <!-- month signposts on the stair -->
      {#each signs as s (s.k)}
        {#if s.label && s.k >= k0 && s.k <= k1}
          <div class="post" style="left: {HEDGE + STAIR / 2}px; top: {s.y + Math.min(GROUND, P - WALL) - 34}px">{s.label}</div>
        {/if}
      {/each}

      <!-- the front: lawn, the path to the stair, lamps, and everything you've bought -->
      {#if scrollY + height > top(T) - P}
        {@const yF = top(T)}
        <svg class="seg" style="top: {yF}px" width={width} height={FRONTH} viewBox="0 {yF} {width} {FRONTH}" aria-hidden="true">
          <g filter="url(#tr-paint)" transform="translate(0 {yF})">{@html front}</g>
        </svg>
        {#each placed as o (o.key)}
          <svg class="deco orn" style="left: {o.x - 50 * o.k}px; top: {yF + o.y - 96 * o.k}px" width={100 * o.k} height={108 * o.k} viewBox="-50 -96 100 108" aria-hidden="true">{@html o.art}</svg>
        {/each}
        <!-- lamps at the gate, lighting the way in -->
        {#each GATE as g}
          {@const lx = HEDGE + STAIR / 2 + g}
          {@const ly = yF + FRONTH - 6}
          <svg class="deco" style="left: {lx - 40}px; top: {ly - 130}px; z-index: 1; filter: none" width="80" height="134" viewBox="-40 -130 80 134" aria-hidden="true">
            <circle cy="-62" r="42" fill="url(#tr-glow)" opacity={L.lamp}></circle>
            {@html LAMP}
          </svg>
        {/each}
      {/if}
    </div>
  </div>

  {#if night}
    <div class="flies" aria-hidden="true">
      {#each flies as f}<i style="left: {f.x}%; top: {f.y}%; animation-duration: {f.d}s; animation-delay: -{f.k}s"></i>{/each}
    </div>
  {/if}

  </div>
  <!-- the date rail: months and years down the right edge; click or drag to travel -->
  {#if dated}
    <div class="rail panel" style="width: {RAIL}px; top: {RAIL_PAD}px; height: {railH}px" role="scrollbar" aria-orientation="vertical" aria-controls="garden-scroll" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round((100 * scrollY) / Math.max(1, totalH - height))} aria-label="Travel through time" tabindex="-1"
      onpointerdown={(e) => { railDrag = true; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); railTo(e, e.currentTarget as HTMLElement); }}
      onpointermove={(e) => { if (railDrag) railTo(e, e.currentTarget as HTMLElement); }}
      onpointerup={() => (railDrag = false)}>
      {#if totalH > height + 2}<span class="thumb" style="top: {thumb.y}px; height: {thumb.h - 8}px"></span>{/if}
      {#if nowLabel}<span class="now" class:show={moving || railDrag} style="top: {Math.min(railH - 14, Math.max(14, thumb.y + thumb.h / 2))}px">{nowLabel}</span>{/if}
      {#each railMarks as m}<span class="mark" class:year={m.year} style="top: {m.y}px">{m.text}</span>{/each}
    </div>
  {/if}

  <!-- how many plants you see at a time -->
  <div class="view-bar" style="left: {width / 2}px">
    {#if steps.length > 1}
      <div class="zoom panel" role="radiogroup" aria-label="Plants on screen" use:arrows={{ items: "button", pick: true }}>
        <span class="zl">Plants on screen</span>
        {#each steps as s}
          <button type="button" role="radio" aria-checked={level === s.i} class:on={level === s.i} onclick={() => setLevel(s.i)}>{s.label}</button>
        {/each}
      </div>
    {/if}
    {#if away}
      <button type="button" class="newest panel" onclick={toNewest}>Newest plants
        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M7 2 V11 M3 7.5 L7 11.5 L11 7.5" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"></path></svg>
      </button>
    {/if}
  </div>
</div>

<style>
  .terr { position: relative; }
  .land { position: absolute; left: 0; top: 0; overflow: hidden; border-radius: 26px; }
  .hedge { position: absolute; pointer-events: none; background-repeat: repeat-x; filter: var(--dim); }
  .hedge.down { background-repeat: repeat-y; }
  .scroll { position: absolute; inset: 0; overflow-y: auto; overflow-x: hidden; scrollbar-width: none; outline: none; }
  .scroll::-webkit-scrollbar { display: none; }
  .scroll:focus-visible { box-shadow: inset 0 0 0 3px var(--focus); }
  .world { position: relative; width: 100%; }
  .world.zooming { animation: settle 300ms var(--ease-out); }
  @keyframes settle { from { opacity: 0.35; transform: scale(0.985); } }
  .lawn { position: absolute; left: 0; right: 0; border-radius: 26px 26px 0 0; filter: var(--dim); }
  .seg, .deco { position: absolute; left: 0; overflow: visible; pointer-events: none; filter: var(--dim); }
  .deco { left: auto; filter: var(--dim); } /* what you bought stays as bright after dark as your plants */
  .tile { position: absolute; display: block; padding: 0; border: 0; border-radius: 14px; background: transparent; color: inherit; cursor: pointer; transition: opacity 240ms var(--ease-out); }
  .tile :global(.pp) { position: absolute; left: 0; top: 0; transform-origin: 50% 90%; filter: var(--pdim); }
  .mound { position: absolute; overflow: visible; pointer-events: none; filter: var(--dim); }
  .glow { position: absolute; left: 50%; width: 80%; height: 14%; translate: -50% 0; border-radius: 50%; background: radial-gradient(closest-side, rgba(255, 240, 200, 0.5), transparent); opacity: 0; transition: opacity var(--t-quick); }
  .tile:hover .glow { opacity: 0.6; }
  /* the picked plant: a bright ring on the ground around its foot, plus a soft outline */
  .tile.sel .glow { opacity: 1; box-shadow: 0 0 0 2px rgba(255, 246, 220, 0.9), 0 0 10px 2px rgba(255, 236, 170, 0.5); }
  .tile.sel :global(.pp) { filter: var(--pdim) drop-shadow(0 0 1.5px #fff6dc) drop-shadow(0 0 1.5px #fff6dc); }
  .tile.dim { opacity: 0.25; }
  .tile:focus-visible { outline: 3px solid var(--focus-sky); outline-offset: 2px; }
  .tile:hover :global(.pp) { animation: sway 1.6s ease-in-out; }
  @keyframes sway { 0%, 100% { transform: rotate(0); } 30% { transform: rotate(-3deg); } 65% { transform: rotate(2deg); } }
  .tag { position: absolute; top: 0; left: 50%; translate: -50% 0; max-width: 130%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 1px 8px; border-radius: 999px; background: rgba(20, 17, 12, 0.6); font-size: var(--fs-small); font-weight: 600; color: #f4ecda; }
  .growing { position: absolute; pointer-events: auto; }
  .growing :global(.pp) { position: absolute; left: 0; top: 0; filter: var(--pdim); }
  /* what is growing, on a little sign in front of it */
  .stake { white-space: nowrap; position: absolute; z-index: 1; translate: -50% 0; padding: 1px 6px 4px; border-radius: 4px; background: #cdba90; border: 1.5px solid #5e4330; font: 700 var(--fs-small) var(--font-body); color: #3a2a1c; font-variant-numeric: tabular-nums; filter: var(--pdim); }
  .stake i { position: absolute; left: 4px; bottom: 2px; height: 2px; max-width: calc(100% - 8px); border-radius: 2px; background: #4a7436; }
  .stake::after { content: ""; position: absolute; left: 50%; top: 100%; width: 3px; height: 6px; translate: -50% 0; background: #6e5038; }
  /* a wooden signpost on the stair */
  .post { position: absolute; translate: -50% 0; padding: 3px 9px; border-radius: 4px; background: #c9b48a; border: 2px solid #5e4330; font: 700 var(--fs-small) var(--font-body); color: #3a2a1c; white-space: nowrap; box-shadow: 0 2px 0 rgba(30, 20, 10, 0.35); filter: var(--pdim); pointer-events: none; }
  .post::after { content: ""; position: absolute; left: 50%; top: 100%; width: 4px; height: 14px; translate: -50% 0; background: #6e5038; border-radius: 0 0 2px 2px; }
  .post.began { display: flex; flex-direction: column; align-items: center; line-height: 1.15; padding: 3px 8px; }
  .post.began small { font-size: var(--fs-small); font-weight: 600; opacity: 0.8; }
  .flies { position: absolute; inset: 0; pointer-events: none; }
  .flies i { position: absolute; width: 4px; height: 4px; border-radius: 50%; background: #fff3a8; box-shadow: 0 0 8px 3px rgba(255, 236, 140, 0.55); animation: fly ease-in-out infinite alternate; }
  @keyframes fly { 0% { transform: translate(0, 0); opacity: 0.2; } 50% { opacity: 1; } 100% { transform: translate(18px, -14px); opacity: 0.3; } }
  /* the date rail */
  .rail { position: absolute; right: 0; box-sizing: border-box; border-radius: 16px; cursor: pointer; touch-action: none; }
  /* the stretch of time you're looking at, lit behind its dates */
  .thumb { position: absolute; left: 4px; right: 4px; margin: 4px 0; border-radius: 12px; background: rgba(157, 187, 106, 0.24); box-shadow: inset 0 0 0 1.5px rgba(157, 187, 106, 0.6); }
  .mark { position: absolute; left: 0; right: 0; text-align: center; translate: 0 -50%; font: 600 var(--fs-small) var(--font-body); color: var(--ink-soft); white-space: nowrap; pointer-events: none; }
  .now { position: absolute; left: 50%; translate: -50% -50%; padding: 2px 5px; border-radius: 6px; font: 700 var(--fs-small) var(--font-body); white-space: nowrap; background: var(--chip); color: var(--chip-ink); opacity: 0; transition: opacity 200ms; pointer-events: none; z-index: 2; }
  .now.show { opacity: 1; }
  .mark.year { font-weight: 800; color: var(--ink-on-panel); }
  /* plants on screen */
  .view-bar { position: absolute; bottom: 14px; translate: -50% 0; display: flex; gap: 8px; align-items: center; }
  /* no frosted blur here: the garden scrolls underneath, and re-blurring it every frame is costly */
  .view-bar .panel { backdrop-filter: none; -webkit-backdrop-filter: none; background: var(--grain), rgba(30, 32, 26, 0.86); }
  .zoom { display: flex; align-items: center; gap: 2px; padding: 4px; border-radius: 999px; }
  .zl { padding: 0 10px 0 12px; font: 600 var(--fs-small) var(--font-body); color: var(--ink-soft); white-space: nowrap; }
  .zoom button { min-width: 44px; height: 32px; padding: 0 12px; border: 0; border-radius: 999px; background: transparent; color: var(--ink-on-panel); font: 700 var(--fs-small) var(--font-body); font-variant-numeric: tabular-nums; cursor: pointer; transition: background-color var(--t-quick); white-space: nowrap; }
  .zoom button:hover:not(.on) { background: var(--hover-on-panel); }
  .zoom button.on { background: var(--chip); color: var(--chip-ink); box-shadow: 0 2px 0 var(--chip-shadow); }
  .newest { white-space: nowrap; display: inline-flex; align-items: center; gap: 6px; height: 40px; padding: 0 14px; border-radius: 999px; font: 600 var(--fs-small) var(--font-body); cursor: pointer; }
  .newest:hover { filter: brightness(1.1); }
  button:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
  @media (prefers-reduced-motion: reduce) { .tile:hover :global(.pp) { animation: none; } .tile { transition: none; } .flies i { animation: none; } .world.zooming { animation: none; } }
</style>
