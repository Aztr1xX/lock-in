<script lang="ts" module>
  export interface MapRegion {
    name: string; land: string;
    /** How long its path is, in minutes of focus. */
    min: number;
    visitor: string; gear: string; guardian: string; guardianKey: string; rule: string;
    plants: { key: string; name: string; grown: boolean; own: { species: string; id: string; trait?: string | null; golden?: boolean } | null }[];
  }
  export interface MapFace {
    /** The region you're in: 0 to 7, then 8 for whichever wild land you've reached. */
    cur: number;
    explored: number; total: number;
    stops: { at: number; passed: boolean }[];
    fight: { hp: number; max: number; rounds: number } | null;
    next: string; regions: MapRegion[]; heroSvg: string;
    reveal: boolean; dropLine: string;
    ascendReady: boolean; ascensions: number; peakLevel: number; level: number;
  }
</script>

<script lang="ts">
  // Your map: one painted country on an old sheet of paper (mapland.ts draws it). The trail winds from your
  // cottage up to the wild lands past the mountains. Regions you haven't reached are still a pencil sketch
  // under mist, and get their colour when they open. You stand on the trail as far as you have walked, past
  // the spots where smaller pests wait, with the guardian at the gate. Pick a region to read about it.
  // The land is a still picture; everything that changes is a second, small drawing on top of it.
  import { onDestroy } from "svelte";
  import type { Light } from "../../ui/daylight";
  import { arrows } from "../../ui/arrows";
  import { hm } from "../../game/view";
  import { guardianSvg, GUARDIAN_HEAD_BOX } from "../../art/guardians";
  import PlantPic from "../../garden/PlantPic.svelte";
  import { store } from "../../game/store.svelte";
  import { yardStyle } from "../../ui/yard";
  import { along, gateAt, landPicture, lineOf, MAP_H, MAP_W, mist, NAMES, openedPicture, REGION_COUNT, SHAPES, SHEET, stretch } from "./mapland";

  let { M, A, L }: { M: MapFace; A: { seenReveal(): void; openAscend?(): void }; L: Light } = $props();

  const cur = $derived(M.cur);
  const R = $derived(M.regions);
  const style = $derived(yardStyle(store.yard));
  const wild = $derived(cur === REGION_COUNT);
  let sel = $state<number | null>(null);
  $effect(() => { void cur; sel = null; });
  const shown = $derived(sel ?? cur);
  const fighting = $derived(!!M.fight);
  const reveal = $derived(M.reveal && cur > 0);
  let revealT: ReturnType<typeof setTimeout> | undefined;
  $effect(() => { if (reveal) { clearTimeout(revealT); revealT = setTimeout(() => A.seenReveal(), 3400); } });
  onDestroy(() => clearTimeout(revealT));

  // the end of a region's trail is its guardian's, so you stop a little short of the gate
  const REACH = 0.88;
  const frac = $derived(Math.max(0, Math.min(1, M.explored / Math.max(1, R[cur].min))));
  const here = $derived(along(cur, Math.max(0.05, (fighting ? 1 : frac) * REACH)));
  const been = $derived(Array.from({ length: cur }, (_, i) => lineOf(stretch(i))).join("") + lineOf(here.walked));
  const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
  const mistClears = $derived(reveal ? mist(cur, true) : "");

  // ---------- the panel ----------
  const the = (n: string) => (/^the /i.test(n) ? n : `the ${n}`); // "the Great Thistle", but "The Gale" already has its own
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const V = $derived.by(() => {
    const k = shown, r = R[k], isCur = k === cur, done = k < cur, locked = k > cur;
    const met = done || (isCur && fighting), grown = r.plants.filter((p) => p.grown).length;
    return {
      // one way of counting: the eight regions on the map by number, and after them each wild land by its name
      tag: k < REGION_COUNT ? `Region ${k + 1} of ${REGION_COUNT}` : "Past the mountains", name: r.name,
      status: reveal && isCur ? `${cap(r.land)} ${/^the /.test(r.land) ? "is" : "are"} open! ${hm(r.min)} of focus takes you to its boss.`
        : isCur ? `You are here, ${hm(M.explored)} into a path of ${hm(r.min)}. ${M.next}`
        : done ? "Explored, and its boss is beaten."
        : `Opens when you beat ${the(R[k - 1].guardian)}. Its path is ${hm(r.min)} of focus.`,
      bar: isCur || done, pct: isCur ? Math.min(100, Math.round((100 * M.explored) / r.min)) : 100,
      plants: r.plants, grown, tally: locked ? `${r.plants.length} new plants` : grown === r.plants.length ? `All ${grown} plants grown` : `${grown} of ${r.plants.length} plants grown`,
      gear: r.gear ? `New gear from its pests: ${r.gear}` : "Its pests drop the gear you already know, a little stronger",
      visitor: r.visitor ? `New visitor: ${r.visitor.toLowerCase()}` : "",
      gSvg: met ? guardianSvg(r.guardianKey, "mapp") : "", gBox: GUARDIAN_HEAD_BOX[r.guardianKey],
      gName: locked && k > cur + 1 ? "Not met yet" : r.guardian,
      gLine: done ? "Beaten" : isCur && M.fight ? `${fmt(M.fight.hp)} of ${fmt(M.fight.max)} health · about ${M.fight.rounds} Good ${M.fight.rounds === 1 ? "round" : "rounds"}` : "Every round hits it once it's here",
      gMech: done ? "" : r.rule,
    };
  });
  let named = $state<string | null>(null); // the plant you're pointing at
  $effect(() => { void shown; named = null; });

  const nameOf = (i: number) => R[i].name;
  const ribbon = (i: number) => Math.max(76, nameOf(i).length * (store.data.settings.bigText ? 9 : 7.8) + 24);
  const dim = $derived(L.phase === "night" ? "brightness(0.78) sepia(0.15)" : L.phase === "dusk" ? "brightness(0.9) sepia(0.08)" : "none");
</script>

<div class="map">
  <div class="sheet-wrap" use:arrows={{ items: ".pick" }}>
    <!-- bare paper, there at once; the painting on it is a picture the browser draws in the background -->
    <svg class="sheet" viewBox="0 0 {MAP_W} {MAP_H}" preserveAspectRatio="xMidYMid meet" aria-hidden="true" style="filter: {dim}">
      <path d={SHEET} fill="#1a140c" opacity="0.28" transform="translate(4 8)"></path><path d={SHEET} fill="#c4b48b"></path>
    </svg>
    <img class="sheet land" src={landPicture(cur, reveal, style)} alt="" decoding="async" draggable="false" style="filter: {dim}" />
    {#if reveal}<img class="sheet land colour" src={openedPicture(cur, style)} alt="" decoding="async" draggable="false" />{/if}

    <!-- what's true today: how far you've walked, the gates, names and you -->
    <svg class="sheet" viewBox="0 0 {MAP_W} {MAP_H}" preserveAspectRatio="xMidYMid meet" role="group" aria-label="Map of the garden lands">
      <text x="694" y="41" text-anchor="middle" class="nlab" aria-hidden="true">N</text>
      {#if mistClears}<g class="clearing" aria-hidden="true">{@html mistClears}</g>{/if}

      <g fill="none" stroke-linecap="round" aria-hidden="true">
        <path d={Array.from({ length: REGION_COUNT - cur }, (_, i) => lineOf(stretch(cur + 1 + i))).join("")} stroke="#7d6240" stroke-width="2.600" stroke-dasharray="0.1 8" opacity="0.6"></path>
        <path d={been} stroke="#fbf0d4" stroke-width="5" stroke-dasharray="0.1 9" opacity="0.7"></path>
        <path d={been} stroke="#a5412a" stroke-width="3.600" stroke-dasharray="0.1 9"></path>
      </g>

      <!-- where the smaller pests wait on this region's trail -->
      {#each M.stops as st}
        {@const [sx, sy] = along(cur, st.at * REACH).at}
        <g transform="translate({sx} {sy})" aria-hidden="true">
          <circle r="6" fill={st.passed ? "#a5412a" : "#f6ecd0"} stroke="#4e351f" stroke-width="1.500"></circle>
          {#if st.passed}<path d="M-2.700 0.200L-0.800 2.300L2.900 -2.100" stroke="#f6ecd0" stroke-width="1.600" fill="none" stroke-linecap="round" stroke-linejoin="round"></path>{:else}<path d="M0 -2.900V0.600" stroke="#4e351f" stroke-width="1.700" stroke-linecap="round"></path><circle cy="3" r="0.950" fill="#4e351f"></circle>{/if}
        </g>
      {/each}

      <!-- a gate at the end of every region, open once you're through -->
      {#each Array.from({ length: REGION_COUNT }) as _, i}
        {@const [gx, gy] = gateAt(i)}
        <g transform="translate({gx} {gy + 4})" class:far={i > cur} aria-hidden="true" stroke-linecap="round" stroke-linejoin="round">
          {#if i < cur}<path d="M-9 -7L-3 -11V-3L-9 1Z" fill="#c69a63" stroke="#4e351f" stroke-width="1.100"></path>
          {:else}<path d="M-9 -9H9V-1H-9Z" fill="#c69a63" stroke="#4e351f" stroke-width="1.100"></path><path d="M-9 -5H9M-9 -1L9 -9M-3 -9V-1M3 -9V-1" stroke="#4e351f" stroke-width="0.900" fill="none"></path>{/if}
          <path d="M-10 2V-13M10 2V-13" stroke="#4e351f" stroke-width="4.200"></path><path d="M-10 2V-13M10 2V-13" stroke="#e0bd86" stroke-width="2.200"></path>
        </g>
      {/each}

      {#each R as r, i}
        {@const w = ribbon(i)}
        <g class="pick" role="button" tabindex={shown === i ? 0 : -1} aria-pressed={shown === i}
          aria-label="{r.name}{i < cur ? ', explored' : i === cur ? ', you are here' : ', not open yet'}"
          onclick={() => { sel = i; }} onfocus={() => { sel = i; }}
          onkeydown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = i; } }}>
          <path class="edge" class:on={shown === i} d={SHAPES[i]}></path>
          <g transform="translate({NAMES[i][0]} {NAMES[i][1]})">
            <path d="M{-w / 2 - 9} -8L{-w / 2 + 4} -8V13L{-w / 2 - 9} 13L{-w / 2 - 4} 2.500ZM{w / 2 + 9} -8L{w / 2 - 4} -8V13L{w / 2 + 9} 13L{w / 2 + 4} 2.500Z" fill={i === cur ? "#7c351f" : "#c9b48a"} stroke="#4e3a22" stroke-width="1.100" stroke-linejoin="round"></path>
            <path d="M{-w / 2} -11.500Q0 -13 {w / 2} -11.500V10.500Q0 9 {-w / 2} 10.500Z" fill={i === cur ? "#a34e2b" : i < cur ? "#f6ecd0" : "#e6d9b8"} stroke="#4e3a22" stroke-width="1.200" stroke-linejoin="round"></path>
            <text y="4.500" text-anchor="middle" class="rlab" class:on={i === cur}>{r.name}</text>
          </g>
        </g>
      {/each}

      <!-- the guardian at the gate, while it is there -->
      {#if fighting}
        {@const [gx, gy] = gateAt(cur)}
        {@const left = gx > 640 || gx < here.at[0] - 10} <!-- on the far side of the gate from you -->
        <!-- the wild lands' trail ends at the top of the paper, so its bubble stands beside the end, not above it -->
        <g aria-hidden="true" transform="translate({gx + (wild ? 46 : left ? -34 : 30)} {wild ? Math.max(44, gy) : gy - 40})">
          <path d={wild ? "M-26 -26H26V22H-26V4L-38 -8L-26 -10Z" : `M-26 -26H26V22H${left ? 22 : -8}L${left ? 24 : -24} 34L${left ? 6 : -20} 22H-26Z`} fill="#f6ecd0" stroke="#4e3a22" stroke-width="1.400" stroke-linejoin="round"></path>
          <svg x="-24" y="-24" width="48" height="44" viewBox={GUARDIAN_HEAD_BOX[R[cur].guardianKey]}>{@html guardianSvg(R[cur].guardianKey, "mapg")}</svg>
        </g>
      {/if}

      <!-- you, on the trail -->
      <g class="me" class:hop={reveal} transform="translate({here.at[0]} {here.at[1]})" aria-hidden="true">
        <path d="M-15 1Q-8 -4 2 -3.500T16 1.500Q8 6 -2 5T-15 1Z" fill="#1a140c" opacity="0.32"></path>
        <svg x="-24" y="-54" width="48" height="54" viewBox="0 0 176 200">{@html M.heroSvg}</svg>
      </g>
    </svg>

    <!-- on the half of the map away from the new region, so it never covers what it announces -->
    {#if reveal}
      <div class="opened panel" class:low={cur >= REGION_COUNT / 2} role="status">
        <span class="eyebrow">{(R[cur - 1]?.guardian ?? "") + " beaten"}</span>
        <b>The way to {R[cur].land} is open</b>
        <span>{M.dropLine || "The mist is lifting."}</span>
      </div>
    {/if}
  </div>

  <aside class="side panel" aria-label="Region details">
    <header>
      <h1>Your map</h1>
      <p>{hm(M.total)} of focus so far</p>
    </header>
    <div class="part">
      <span class="eyebrow">{V.tag}</span>
      <h2>{V.name}</h2>
      <p class="status">{V.status}</p>
      {#if V.bar}<div class="bar" role="progressbar" aria-label="Explored" aria-valuemin="0" aria-valuemax="100" aria-valuenow={V.pct}><div style="width: {V.pct}%"></div></div>{/if}
    </div>
    <div class="part">
      <p class="tally" aria-hidden="true"><b>{named ?? V.tally}</b>{#if named}<span>{V.plants.find((p) => p.name === named)?.grown ? "Grown" : "Not grown yet"}</span>{/if}</p>
      <ul class="plants" aria-label={V.tally} onpointerleave={() => (named = null)}>
        {#each V.plants as p (p.key)}
          <li class:un={!p.grown} class:hot={named === p.name} onpointerenter={() => (named = p.name)}>
            <PlantPic plant={p.own ?? { species: p.key }} size={44} soil={false} still /><span class="sr">{p.name}{p.grown ? "" : ", not grown yet"}</span>
          </li>
        {/each}
      </ul>
      <ul class="facts">
        <li><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.500 3.500L16.500 7.500M14.500 5.500L8.500 11.500M9.500 9L11 10.500Q9.500 15.500 3.500 16.500Q4.500 10.500 9.500 9Z"></path></svg>{V.gear}</li>
        {#if V.visitor}<li><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 9.500Q7 9.500 8 7Q9 4 12 4.500Q14.500 5 14.500 7.500L17 8.500L14.500 9.500Q14 14.500 9 14.500Q5 14.500 3 9.500ZM8.500 14.500V17M11 14.300V17"></path></svg>{V.visitor}</li>{/if}
      </ul>
    </div>
    <div class="part guard">
      <div class="g-pic" aria-hidden="true">{#if V.gSvg}<svg viewBox={V.gBox} width="54" height="46">{@html V.gSvg}</svg>{:else}<span>?</span>{/if}</div>
      <div class="g-txt">
        <span class="eyebrow gold">Boss</span>
        <b>{V.gName}</b>
        <small>{V.gLine}</small>
        {#if V.gMech}<small class="mech">{V.gMech}</small>{/if}
      </div>
    </div>
    {#if M.ascendReady || M.ascensions}
      <div class="part asc">
        <span class="eyebrow gold">{M.ascendReady ? "You can Ascend" : `Ascended ${M.ascensions} ${M.ascensions === 1 ? "time" : "times"}`}</span>
        <p class="status">{M.ascendReady ? "Start your level again and keep both sides of one ability choice for good. Your garden and gear stay." : M.peakLevel > M.level ? `Triple XP until you pass level ${M.peakLevel}.` : "You keep both sides of the choices you Ascended with."}</p>
        <button type="button" class={M.ascendReady ? "chip-btn go" : "ghost-btn"} onclick={() => A.openAscend?.()}>{M.ascendReady ? "See how it works" : "What you kept"}</button>
      </div>
    {/if}
  </aside>
</div>

<style>
  .map { position: absolute; inset: 0; color: var(--ink-on-panel); font-family: var(--font-body); }
  .sheet-wrap { position: absolute; left: 20px; top: 84px; right: 400px; bottom: 14px; }
  .sheet { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
  .land { object-fit: contain; user-select: none; pointer-events: none; will-change: transform; }
  .colour { animation: paint 2.4s 0.5s ease-out both; }
  @keyframes paint { from { opacity: 0; } }
  .clearing { animation: clear 2.4s 0.4s ease-out forwards; }
  @keyframes clear { to { opacity: 0; transform: translate(14px, -10px); } }
  .far { opacity: 0.55; }
  .pick { cursor: pointer; outline: none; }
  .edge { fill: transparent; stroke: transparent; stroke-width: 2.4; stroke-linejoin: round; transition: stroke var(--t-quick); }
  .pick:hover .edge { stroke: rgba(122, 52, 28, 0.55); }
  .edge.on { stroke: #a5412a; stroke-dasharray: 8 6; }
  .pick:focus-visible .edge { stroke: #7c2f18; stroke-width: 4; stroke-dasharray: none; }
  .pick:hover .rlab { text-decoration: underline; }
  .rlab { font: italic 600 var(--fs-body) var(--font-display); fill: #33251a; font-variation-settings: "SOFT" 100; }
  .rlab.on { fill: #fffaf0; }
  .nlab { font: 700 var(--fs-small) var(--font-display); fill: #33251a; }
  .me { pointer-events: none; }
  .me.hop { animation: hop 0.5s 2.6s ease-out 2; }
  @keyframes hop { 50% { translate: 0 -8px; } }
  .opened { position: absolute; left: 50%; top: 16px; translate: -50% 0; display: flex; flex-direction: column; gap: 2px; padding: 12px 18px; border-radius: 16px; text-align: center; animation: drop 3.4s ease forwards; }
  .opened.low { top: auto; bottom: 16px; }
  .opened b { font: 600 var(--fs-lead) var(--font-display); font-variation-settings: "SOFT" 100; }
  .opened span:last-child { font-size: var(--fs-small); color: var(--ink-soft); }
  @keyframes drop { 0% { opacity: 0; translate: -50% -8px; } 10%, 85% { opacity: 1; translate: -50% 0; } 100% { opacity: 0; } }
  .side { position: absolute; right: 28px; top: 88px; width: 352px; max-height: calc(100% - 108px); box-sizing: border-box; overflow-y: auto; display: flex; flex-direction: column; padding: 16px 18px; border-radius: 22px; scrollbar-width: thin; scrollbar-color: rgba(241, 231, 210, 0.3) transparent; }
  header h1 { margin: 0; font: 600 var(--fs-display)/1.1 var(--font-display); font-variation-settings: "SOFT" 100; }
  header p { margin: 2px 0 0; font-size: var(--fs-small); color: var(--ink-soft); }
  .part { display: flex; flex-direction: column; gap: 8px; padding-top: 12px; margin-top: 12px; border-top: 1px solid rgba(241, 231, 210, 0.12); }
  .eyebrow { font-size: var(--fs-small); font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--ink-soft); }
  .eyebrow.gold { color: #f2c46a; }
  h2 { margin: 0; font: 600 var(--fs-title)/1.15 var(--font-display); font-variation-settings: "SOFT" 100; }
  .status { margin: 0; font-size: var(--fs-body); line-height: 1.45; }
  .bar { height: 8px; border-radius: 999px; background: rgba(12, 10, 8, 0.4); overflow: hidden; }
  .bar > div { height: 100%; border-radius: 999px; background: #9dbb6a; }
  .tally { margin: 0; display: flex; justify-content: space-between; gap: 10px; font-size: var(--fs-small); line-height: 1.4; }
  .tally span { color: var(--ink-soft); }
  .plants { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(6, 1fr); gap: 5px; }
  .plants li { height: 48px; display: grid; place-items: center; overflow: hidden; border-radius: 10px; background: var(--slip); transition: background-color var(--t-quick); }
  .plants li.hot { background: #b7c3a2; }
  .plants li.un { background: rgba(241, 231, 210, 0.14); }
  .plants li.un.hot { background: rgba(241, 231, 210, 0.26); }
  .plants li.un :global(img) { filter: brightness(0) invert(0.88) sepia(0.3); opacity: 0.4; }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .facts { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 5px; font-size: var(--fs-small); line-height: 1.4; }
  .facts li { display: flex; gap: 8px; }
  .facts svg { flex: none; width: 18px; height: 18px; fill: none; stroke: #e8c07a; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
  .guard { flex-direction: row; align-items: flex-start; gap: 12px; }
  .g-pic { flex: none; width: 60px; height: 54px; border-radius: 12px; background: rgba(12, 10, 8, 0.26); display: grid; place-items: center; font: 600 var(--fs-title) var(--font-display); color: var(--ink-soft); }
  .g-txt { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .g-txt b { font-size: var(--fs-body); }
  .g-txt small { font-size: var(--fs-small); color: var(--ink-soft); line-height: 1.4; }
  .asc button { flex: none; align-self: flex-start; height: 38px; padding: 0 18px; font-size: var(--fs-body); }
  .go { background: var(--cta); color: #f6eedc; box-shadow: 0 3px 0 var(--cta-shadow); }
  @media (prefers-reduced-motion: reduce) { .me.hop, .clearing, .colour { animation: none; } .clearing { opacity: 0; } .opened { animation: none; } }
</style>
