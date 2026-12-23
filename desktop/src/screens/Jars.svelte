<script lang="ts" module>
  /** A past exam's storm in its jar, as StatsPage describes it. */
  export interface Jar {
    id: string; name: string; subject: string; kind: string; color: string; svg: string;
    /** its date, short and in full */
    day: string; dateLong: string;
    /** minutes done, the goal, and on how many days */
    done: number; goal: number; days: number;
    result: string; how: string; mark: number | null;
  }
</script>

<script lang="ts">
  // The shed: every exam storm that has passed, bottled on a shelf, newest first. The shelves scroll in
  // front of a wall that stays put, with the garden outside the window in the light of the hour. Before
  // the first exam there are clean jars waiting, so the shed never looks empty.
  import { onMount } from "svelte";
  import { EMPTY_JAR, jarLabel } from "../art/jars";
  import { BOARDS, CRATE, FLOOR, lantern, POTS, SACK, shedWindow, shelf, TOOLS, TWINE } from "../art/shed";
  import { shrubert } from "../art/shrubert";
  import { store } from "../game/store.svelte";
  import { hm } from "../game/view";
  import { arrows } from "../ui/arrows";
  import { lightAt } from "../ui/daylight";
  import { riseIn } from "../ui/motion";
  import { stage } from "../ui/stage.svelte";
  import { yardStyle } from "../ui/yard";

  let { jars, next, onback, onopen }: {
    jars: Jar[];
    /** The next exam on the calendar: its storm comes here after the first. */
    next: string | null;
    onback: () => void; onopen: (id: string) => void;
  } = $props();

  const L = $derived(stage.L ?? lightAt(Date.now()));
  const uid = $props.id();
  const own = (art: string, key: string) => art.replaceAll("FIDX", `${uid}-${key}`);

  let picked = $state<string | null>(null);
  const jar = $derived(jars.find((x) => x.id === picked) ?? jars[0] ?? null);

  // the shelves: as many jars across as fit, at least two boards, and something in the spare places
  const ASIDE = 340, PAD = 44;
  const W = $derived(stage.w - PAD * 2 - ASIDE - 36), across = $derived(Math.max(4, Math.floor(W / 158)));
  const rows = $derived(Math.max(2, Math.ceil(jars.length / across)));
  const spare = (i: number): "jar" | "twine" | "pots" | null => {
    const last = rows * across - 1;
    if (i === last) return !jars.length && across < 5 ? null : "pots"; // the note needs the room there
    if (i < Math.max(across, jars.length) + 2) return "jar";
    return i === last - 1 && jars.length ? "twine" : null;
  };
  const board = $derived(own(shelf(W), "sh"));

  let back: HTMLButtonElement;
  onMount(() => back.focus({ preventScroll: true }));
</script>

<div class="shed" style="--boards: {BOARDS}; --floor: {FLOOR}; --lamp: {L.lamp}; --pad: {PAD}px">
  <div class="wall" aria-hidden="true"></div>
  <div class="floor" aria-hidden="true"></div>
  <div class="sun" aria-hidden="true" style="opacity: {Math.max(0, 1 - L.lamp * 1.6) * 0.85}; --ray: {L.halo}"></div>
  <div class="dark" aria-hidden="true"></div>
  <svg class="pic window" viewBox="-2 0 248 204" width="248" height="204" aria-hidden="true">{@html own(shedWindow(L, uid, yardStyle(store.yard)), "wi")}</svg>
  <svg class="pic lantern" viewBox="-20 -4 40 68" width="50" height="85" aria-hidden="true">{@html own(lantern(L.lamp > 0.2), "la")}</svg>
  <svg class="pic sack" viewBox="-50 -84 100 92" width="112" height="103" aria-hidden="true">{@html own(SACK, "sa")}</svg>
  <svg class="pic crate" viewBox="-74 -52 148 58" width="150" height="59" aria-hidden="true">{@html own(CRATE, "cr")}</svg>
  <div class="pic shrubert" aria-hidden="true">{@html shrubert()}</div>

  <header>
    <button type="button" class="ghost-btn" bind:this={back} onclick={onback}>← Back to your stats</button>
    <h1>Your storm jars</h1>
    <p>Every exam storm ends up here. The fuller the jar, the more of your goal you did. A rainbow means you weathered it.{#if jars.length > across}{" "}{jars.length} jars so far, newest first.{/if}</p>
  </header>

  <div class="shelves" style="width: {W + 14}px" use:arrows={{ items: ".jar" }}>
    {#each Array.from({ length: rows }, (_, r) => r) as r (r)}
      <div class="row" style="width: {W}px; grid-template-columns: repeat({across}, 1fr)">
        <svg class="board" viewBox="0 0 {W} 50" width={W} height="50" aria-hidden="true">{@html board}</svg>
        {#each Array.from({ length: across }, (_, c) => r * across + c) as i (i)}
          {@const j = jars[i]}
          {#if j}
            <button type="button" class="jar" aria-pressed={jar?.id === j.id} onclick={() => (picked = j.id)} aria-label="{j.name}, {j.dateLong}, {jarLabel(j.done, j.goal, j.mark)}" title={j.name}>
              <svg aria-hidden="true" viewBox="0 0 120 160" width="99" height="132">{@html j.svg}</svg>
              <span class="tag"><b>{j.name}</b><span>{j.day}</span><span>{jarLabel(j.done, j.goal, j.mark)}</span></span>
            </button>
          {:else}
            {@const s = spare(i)}
            <span class="spare" class:rest={s === "jar"} aria-hidden="true">
              {#if s === "jar"}<svg viewBox="0 0 120 160" width="99" height="132">{@html EMPTY_JAR}</svg>
              {:else if s}<svg viewBox="-50 -76 100 80" width="118" height="94">{@html own(s === "pots" ? POTS : TWINE, `s${i}`)}</svg>{/if}
            </span>
          {/if}
        {/each}
        {#if !jars.length && r === 1}
          <p class="note" style="left: {(W / across) * 2 + 14}px"><b>These jars are waiting.</b> {next ? `${next} comes first: when the day has passed, its storm is bottled here.` : "When an exam, test or project on your calendar is over, its storm is bottled here."}</p>
        {/if}
      </div>
    {/each}
  </div>

  {#if jar}
    {#key jar.id}
    <section class="about panel" aria-label="The jar you picked" aria-live="polite" in:riseIn>
      <p class="what"><i style="background: {jar.color}"></i>{jar.subject}, {jar.kind.toLowerCase()}</p>
      <h2>{jar.name}</h2>
      <p class="soft">{jar.dateLong}</p>
      <div class="did"><b>{hm(jar.done)} of {hm(jar.goal)}</b><span class="soft">{jar.days} {jar.days === 1 ? "day" : "days"} of study</span>
        <span class="bar"><span style="width: {Math.min(100, (100 * jar.done) / jar.goal)}%; background: {jar.color}"></span></span></div>
      <dl>
        <div><dt>Storm</dt><dd>{jar.result}</dd></div>
        <div><dt>How it went</dt><dd>{jar.how || "Not saved"}</dd></div>
        <div><dt>Mark</dt><dd>{jar.mark === null ? "Not added yet" : `${jar.mark}%`}</dd></div>
      </dl>
      <button type="button" class="chip-btn" onclick={() => onopen(jar.id)}>Open this storm</button>
    </section>
    {/key}
  {:else}
    <svg class="pic tools" viewBox="0 0 300 190" width="300" height="190" aria-hidden="true">{@html own(TOOLS, "to")}</svg>
  {/if}
</div>

<style>
  .shed { position: absolute; inset: 0; overflow: hidden; color: var(--ink-on-panel); font-family: var(--font-body); background: #6b4e36; }
  .wall, .floor, .sun, .dark, .pic { position: absolute; pointer-events: none; }
  .pic { overflow: visible; }
  .wall { inset: 0 0 96px; background: var(--boards); }
  .wall::after { content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: 12px; background: #5a3d28; border-top: 2px solid rgba(214, 172, 120, 0.4); box-shadow: 0 2px 0 rgba(20, 12, 8, 0.5); }
  .floor { left: 0; right: 0; bottom: 0; height: 96px; background: var(--floor); }
  /* daylight falls in from the window and fades out across the wall */
  .sun { right: 150px; top: 240px; width: 640px; height: 520px; background: linear-gradient(118deg, transparent 22%, var(--ray) 60%, transparent 92%); clip-path: polygon(62% 0, 98% 0, 60% 100%, 0 100%); filter: blur(16px); mask-image: linear-gradient(#000, transparent 92%); mix-blend-mode: soft-light; }
  /* the corners are always a little dim; after dark the whole shed is, except round the lantern */
  .dark { inset: 0; background:
    radial-gradient(circle at calc(100% - 352px) 180px, rgba(255, 206, 120, calc(var(--lamp) * 0.3)), transparent 460px),
    radial-gradient(ellipse 900px 640px at calc(100% - 420px) 220px, transparent 20%, rgba(18, 12, 10, calc(0.2 + var(--lamp) * 0.44)) 100%), linear-gradient(rgba(18, 12, 10, calc(0.06 + var(--lamp) * 0.26)), rgba(18, 12, 10, calc(0.06 + var(--lamp) * 0.26))); }
  .window { right: 52px; top: 74px; }
  .lantern { right: 326px; top: 92px; }
  .tools { right: 64px; top: 312px; }
  .sack { right: 268px; bottom: 34px; }
  .crate { right: 80px; bottom: 26px; }
  .shrubert { right: 101px; bottom: 76px; width: 108px; height: 131px; }

  header { position: absolute; left: var(--pad); top: 30px; width: 660px; text-shadow: 0 1px 3px rgba(20, 12, 8, 0.6); }
  h1 { margin: 16px 0 4px; font: 600 var(--fs-display)/1.1 var(--font-display); font-variation-settings: "SOFT" 100; }
  header p { margin: 0; max-width: 560px; font-size: var(--fs-body); line-height: 1.4; }
  header .ghost-btn { background: rgba(28, 20, 14, 0.4); }

  .shelves { position: absolute; left: var(--pad); top: 186px; bottom: 98px; box-sizing: border-box; padding: 8px 0 12px; overflow-y: auto; overflow-x: hidden; mask-image: linear-gradient(transparent, #000 10px, #000 calc(100% - 18px), transparent); }
  .row { position: relative; display: grid; height: 246px; }
  .board { position: absolute; left: 0; top: 131px; overflow: visible; filter: drop-shadow(0 7px 0 rgba(20, 12, 8, 0.28)); }
  .jar, .spare { position: relative; display: flex; flex-direction: column; align-items: center; min-width: 0; }
  .spare { height: 134px; justify-content: flex-end; }
  .spare svg, .jar svg { flex: none; overflow: visible; }
  .rest { opacity: 0.8; }
  .jar { padding: 0; border: 0; background: none; font: inherit; cursor: pointer; border-radius: 14px; height: 236px; }
  .jar svg { transition: transform 160ms var(--ease-out); transform-origin: 50% 100%; }
  .jar:hover svg { transform: translateY(-4px) rotate(-1.5deg); }
  .jar:focus-visible { outline: 3px solid var(--focus); outline-offset: -2px; }
  /* a paper label hanging from the edge of the shelf */
  .tag { margin-top: 12px; box-sizing: border-box; width: calc(100% - 14px); padding: 6px 8px; border-radius: 5px; border: 1.5px solid #2a2418; background: #c9b58a; color: #2a2418; font-size: var(--fs-small); line-height: 1.35; text-align: center; box-shadow: 0 3px 0 rgba(20, 12, 8, 0.3); transition: background-color var(--t-quick); }
  .tag b { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; }
  .tag span { display: block; color: #3f3524; font-variant-numeric: tabular-nums; }
  .jar:hover .tag { background: #d6c49b; }
  .jar[aria-pressed="true"] .tag { background: #a9c37c; }
  .note { position: absolute; top: 22px; width: 268px; margin: 0; box-sizing: border-box; padding: 14px 16px; border-radius: 6px; border: 1.5px solid #2a2418; background: #c9b58a; color: #2a2418; font-size: var(--fs-body); line-height: 1.4; text-align: center; rotate: -1deg; box-shadow: 0 3px 0 rgba(20, 12, 8, 0.3); }
  .note b { display: block; }

  .about { position: absolute; right: var(--pad); top: 296px; width: 340px; box-sizing: border-box; display: flex; flex-direction: column; gap: 10px; padding: 18px 20px; z-index: 1; }
  .about p, .about h2, dl, dd { margin: 0; }
  .what { display: flex; align-items: center; gap: 8px; font-size: var(--fs-small); font-weight: 600; }
  .what i { width: 10px; height: 10px; border-radius: 50%; }
  h2 { font: 600 var(--fs-title)/1.2 var(--font-display); font-variation-settings: "SOFT" 100; overflow-wrap: anywhere; }
  .about h2 + .soft { margin-top: -6px; }
  .soft { font-size: var(--fs-small); color: var(--ink-soft); }
  .did { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 6px 10px; font-size: var(--fs-body); }
  .bar { flex: 1 0 100%; height: 9px; border-radius: 999px; background: rgba(12, 10, 8, 0.4); overflow: hidden; }
  .bar span { display: block; height: 100%; border-radius: 999px; }
  dl { display: flex; flex-direction: column; gap: 6px; font-size: var(--fs-small); }
  dl div { display: flex; justify-content: space-between; gap: 12px; }
  dt { color: var(--ink-soft); }
  dd { font-weight: 600; text-align: right; }
  .about .chip-btn { align-self: flex-start; height: 36px; }
  @media (prefers-reduced-motion: reduce) { .jar svg { transition: none; } .jar:hover svg { transform: none; } }
</style>
