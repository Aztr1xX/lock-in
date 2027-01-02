<script lang="ts">
  // Home. The paper garden (drawn behind every tab) with Shrubert, your gardener and the plant
  // you're growing standing in it; the Start button in the middle; one small board for today in the corner.
  // Each thing is said once and where it is: the plant's name is under the plant, the pest's under
  // the pest, and the rest is quiet, so nothing competes with Start. Pest, storm and win moments
  // play in the scene (HomeSiege.css moves them).
  import "./HomeSiege.css";
  import "./home/heroIdle.css";
  import { store } from "../game/store.svelte";
  import { heroSvg } from "../art/hero";
  import { foeSvg, guardianSvg } from "../art/guardians";
  import { stormCloud, RAINBOW } from "../art/skystorm";
  import { dayKey, daysBetween, monthOf, speciesOf, growStage } from "../game/engine";
  import { plantLight, potted } from "../round/scenes/room";
  import { shrubAwake, shrubAsleep } from "../art/shrubert-home";
  import { BLIGHT } from "../art/blight-home";
  import { MONTH_PLANTS, MONTHS } from "../game/content";
  import * as V from "../game/view";
  import { licence } from "../lib/licence.svelte";
  import { T } from "../game/tuning";
  import type { Light } from "../ui/daylight";
  import { mix } from "../ui/daylight";
  import { say as announce } from "../ui/say.svelte";
  import MonthPanel from "./home/MonthPanel.svelte";
  import StartBlock from "./home/StartBlock.svelte";
  import PestNote from "./home/PestNote.svelte";
  import MovedCard from "./home/MovedCard.svelte";
  import TrialLine from "./home/TrialLine.svelte";
  import BackupLine from "./home/BackupLine.svelte";
  import UpdateLine from "./home/UpdateLine.svelte";

  let { L, stageW, stageH, siegeAnim = null, lastWin = null, lastDrop = null, cameras = [], camId = "", guard = "ok", tipped = false, onstart, onpress, oncancel, onplot, onstrip, onpickcam, onsetupguard, onupdates, onbackup, onabout }:
    { L: Light; stageW: number; stageH: number; siegeAnim?: "arrive" | "win" | null; lastWin?: any; lastDrop?: any; cameras?: { id: string; name: string }[]; camId?: string; guard?: "ok" | "missing" | "outdated" | "unknown"; /** One of Shrubert's tips is up, so Shrubert isn't also standing in the grass, and the gardener makes room. */ tipped?: boolean;
      onstart?: () => void; onpress?: () => void; oncancel?: () => void; onplot?: () => void; onstrip?: (a: string, arg?: string) => void; onpickcam?: (id: string) => void; onsetupguard?: () => void; onupdates?: () => void; onbackup?: () => void; onabout?: () => void } = $props();

  const g = $derived(store.game);
  const set = $derived(store.data.settings);
  const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);

  // ---------- what's going on: calm, a pest on its way, arriving, camped, or just beaten ----------
  // without a licence after the trial there is no next round, so nothing here talks about one
  const over = $derived(licence.s.state === "ended");
  const mode = $derived(siegeAnim === "arrive" && g.pest ? "arrive" : g.pest ? "siege" : siegeAnim === "win" && lastWin ? "win" : g.pestDue && !over ? "warn" : "calm");
  const boss = $derived(mode === "win" ? lastWin.boss : g.pest);
  const roundsLeft = $derived(boss ? V.goodRoundsLeft(g, boss, set.roundMin) : 0);

  // days since you last studied (0 if never), for the welcome back
  const awayDays = $derived.by(() => { const last = store.data.rounds.at(-1); return last ? Math.max(0, daysBetween(dayKey(last.end), g.today)) : 0; });

  // finishing today's exam plan: Shrubert cheers once, the first time you're back on Home
  const planCheer = $derived(!!store.plan?.kept && store.plan.next === null && (store.data.seen[`plankept:${g.today}`] ?? store.now) >= store.now - 8000 && !!g.planDays.get(g.today) && [...g.outcomes.values()].some((o) => o.planKept && dayKey(o.round.start) === g.today));
  $effect(() => { if (planCheer && !store.data.seen[`plankept:${g.today}`]) store.markSeen(`plankept:${g.today}`); });

  // a new plant of the month: said once, the first time you're on Home in that month, until you start a round
  const monthly = $derived(MONTH_PLANTS[monthOf(g.today) - 1]);
  const monthSeen = $derived(`month:${g.today.slice(0, 7)}`);
  const newMonth = $derived(g.garden.length > 0 && g.growing?.species !== monthly.key && !g.kindsFinished.has(monthly.key) && (store.data.seen[monthSeen] ?? store.now) >= store.now - 20_000);

  // Shrubert says something when something happens, and then leaves you to it
  const bubble = $derived.by(() => {
    if (mode === "warn") return [g.tutorialDone ? "Something's rustling by the fence." : "Something's sliding past the fence.", "It'll be here next round."];
    if (mode === "arrive") return [cap(boss.the) + "! It's after the beds.", V.tip(boss)];
    if (mode === "win") return [g.growing ? "We did it! Your plant's at full speed." : "We did it! The garden's ours again.", lastWin.growth >= 1 ? `${V.hm(lastWin.growth)} of growth came back.` : "It never stood a chance."];
    if (planCheer) return ["That's today's plan done!", `+${T.planKeptNectar} Nectar. Anything more is extra.`];
    if (awayDays >= 7 && (g.days.get(g.today)?.min ?? 0) === 0)
      return ["You're back! The garden waited.", g.wanderedOff ? `${cap(g.wanderedOff.the)} got bored and left.` : g.growing ? `Your ${speciesOf(g.growing.species).name.toLowerCase()} waited too.` : "Nothing was lost."];
    if (newMonth) return [`${MONTHS[monthly.month - 1]}'s plant is here!`, `${monthly.name}. You can plant it all month, in your garden.`];
    return null;
  });
  $effect(() => { if (newMonth && !tipped && !over && bubble?.[0].startsWith(MONTHS[monthly.month - 1]) && !store.data.seen[monthSeen]) store.markSeen(monthSeen); });

  $effect(() => { if (bubble && !tipped) announce(`${bubble[0]} ${bubble[1]}`); });

  // the day's first hello is about your plant when there's something to say about it
  const hello = $derived.by(() => {
    if (!g.growing) return g.garden.length ? "There's an empty pot waiting." : "Ready when you are.";
    const k = g.growing.grown / g.growing.need, name = speciesOf(g.growing.species).name.toLowerCase();
    return g.pest ? "Ready when you are." : k >= 0.75 ? `Your ${name} is nearly there.` : k > 0 && k < 0.15 ? `Your ${name} is settling in.` : "Ready when you are.";
  });

  // the one quiet line above Start. What's next is in today's plan and under the button, how far along you
  // are is on the ring, and a pest has its own sign, so none of that is said here again
  const line = $derived.by(() => {
    const hr = new Date(store.now).getHours();
    const greet = { dawn: "Good morning.", day: L.oy < 0.3 && hr >= 12 ? "Good afternoon." : "Good morning.", golden: "Good afternoon.", dusk: "Good evening.", night: hr >= 23 || hr < 4 ? "Late one tonight." : "Good evening." }[L.phase];
    const today = g.days.get(g.today)?.min ?? 0, left = set.goalMin - today;
    if (over) return `${greet} Your garden is still here.`;
    if (today === 0 && awayDays >= 7) return `${greet} Welcome back.`;
    if (store.plan && store.plan.today.length && !store.plan.next) return "Today's plan is done. Anything more is extra.";
    const toDo = store.plan?.next ? store.plan.roundsToday - store.plan.doneToday : 0;
    return today === 0 ? `${greet} ${hello}` : left > 0 ? `${greet} Ready for another?` : `${greet} Goal met. ${toDo ? `${toDo} ${toDo === 1 ? "round" : "rounds"} left in today's plan.` : "Anything more is extra."}`;
  });

  // what the round will hit, said on the Start button for screen readers
  const against = $derived(mode === "siege" || mode === "arrive" ? `, against ${boss.the}` : "");

  // ---------- the scene ----------
  const night = $derived(L.phase === "night");
  const asleep = $derived(night && mode === "calm");
  const shrubMode = $derived(mode === "warn" ? "sh-alert" : mode === "win" ? "sh-cheer" : mode === "siege" || mode === "arrive" ? "sh-worry" : "sh-idle");
  const shrubC = $derived({ hi: mix("#c4e08a", L.sky0, L.phase === "dusk" ? 0.18 : 0), body: mix("#9bc65e", L.sky0, L.phase === "dusk" ? 0.18 : 0), shade: mix("#739f45", L.sky0, L.phase === "dusk" ? 0.18 : 0) });
  // after dark his pot takes the night like the pots around it
  const nightPot = (s: string) => { const i = s.indexOf('class="p-pot"'); return i < 0 || L.phase !== "night" ? s : s.slice(0, i) + s.slice(i).replace(/<path d="[^"]*" fill="#[0-9A-F]{6}"|<rect [^>]*fill="#[0-9A-F]{6}"|stroke="#EDAE82"/g, (m) => m.replace(/#[0-9A-F]{6}/, (c) => mix(c, "#2f2a38", 0.3))); };
  const shrub = $derived(nightPot(asleep ? shrubAsleep() : shrubAwake(shrubMode, shrubC)));
  const heroFace = $derived({ calm: night ? "hx-calm hi-idle hi-night" : "hx-calm hi-idle", warn: "hx-alert", arrive: "hx-arr", siege: "hx-determined hi-ready", win: "hx-win" }[mode]);
  const hero = $derived(heroSvg(store.look, V.gearOf(g), "homehero", { armClass: "h-arm" }));
  // pressing Start sends the gardener off along the path, so the garden is quiet when the round begins.
  // Cancel brings them back. With a pest here or on its way they stay to face it
  const BACK_MS = 900;
  let walk = $state<"off" | "back" | null>(null);
  let walkT = 0;
  let walkEl = $state<SVGGElement>();
  const still = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  function pressed() { clearTimeout(walkT); if ((mode === "calm" || mode === "win") && !tipped && !still) walk = "off"; onpress?.(); }
  function cancelled() {
    if (walk && walkEl) {
      const m = new DOMMatrix(getComputedStyle(walkEl).transform);
      gone = { x: m.e, y: m.f, s: m.a };
      walk = "back"; walkT = window.setTimeout(() => (walk = null), BACK_MS);
    }
    oncancel?.();
  }
  $effect(() => () => clearTimeout(walkT));
  const walker = $derived(walk ? heroSvg(store.look, V.gearOf(g), "homewalk", { armClass: "h-arm" }) : "");
  // how far they'd got when Cancel was pressed, so they turn round right there
  let gone = $state({ x: 0, y: 0, s: 1 });

  const raider = $derived(!boss ? "" : boss.kind === "guardian" ? `<g transform="translate(25.3 -57) scale(0.647)">${guardianSvg(boss.key, "homeguard")}</g>` : foeSvg(boss.key, boss.family, "homeraider"));
  const gw = $derived(g.growing);
  // in a pot of its own beside Shrubert's, growing as you study
  const growing = $derived(potted({ x: 0, y: 0, w: 58, h: 118, colour: "#b05f42" }, gw ? { species: gw.species } : null, (c) => mix(c, L.near, L.stars * 0.35), plantLight(L), gw ? Math.max(1, growStage(gw.grown, gw.need)) : 1));
  const slow = $derived(!!g.pest && !!gw);
  const grown = $derived(gw ? Math.min(100, (100 * gw.grown) / gw.need) : 0);
  const growAria = $derived(gw ? `Growing now: ${speciesOf(gw.species).name}, ${Math.floor(grown)} percent grown${slow ? ", growing slowly while the pest is here" : ""}. Open your garden` : "Nothing growing. Open your garden to pick a plant");

  // the nearest exam's storm gathers over the hills in its last week, to the right of the words
  const SLOT = { x: 1090, hill: 446, cap: 0.4 };
  const skyStorms = $derived(g.exams.filter((x) => x.daysLeft <= 7).slice(0, 1).map((x) => {
    const sl = SLOT, days = x.daysLeft, goal = x.exam.goalMin;
    const pctLeft = (100 * Math.max(0, goal - x.progress)) / goal;
    const hpCls = pctLeft < 25 ? "hp-low" : pctLeft < 50 || x.size === "shower" ? "hp-mid" : "hp-full";
    const face = pctLeft < 25 ? "fc-worry" : "fc-grump";
    const sc = days === 0 ? 0.56 : Math.max(0.26, Math.min(sl.cap, 0.5 - (days - 1) * 0.018));
    const by = sl.hill + 12 - (sc - 0.3) * 120;
    return { id: x.exam.id, 
      tf: `translate(${(sl.x - 150 * sc).toFixed(1)} ${(by - 172 * sc).toFixed(1)}) scale(${sc.toFixed(3)})`,
      cls: `${hpCls} ${face}${x.size === "shower" ? " sz-shower" : ""} st-blink`, col: V.subjectColor(x.exam.subject, set.subjects), svg: stormCloud(`hsky`) };
  }));
  const rainbow = $derived(g.jars.some((x) => x.beaten && x.beatenAt && dayKey(x.beatenAt) === g.today));

  // replay the siege animation whenever a new one starts
  let skip = $state(false);
  let lastAnim: string | null = null;
  $effect(() => { if (siegeAnim !== lastAnim) { lastAnim = siegeAnim; if (siegeAnim) { skip = true; setTimeout(() => (skip = false), 40); } } });

  // where the signs under the plant and the pest sit on screen (the scene is 1280 x 800, covering the stage from the bottom middle)
  const sc = $derived(Math.max(stageW / 1280, stageH / 800));
  const toScreen = (x: number, y: number) => ({ left: (x - 640) * sc + stageW / 2, top: stageH - (800 - y) * sc });
  const plot = $derived(toScreen(474, 590)), foe = $derived(toScreen(880, 710));
  // Shrubert's speech bubble grows up and to the left from here, so it can't reach the gardener
  const say = $derived(toScreen(604, 576));
</script>

<div class="home siege-home">
  <div class="sg-root sg-{mode}" class:sg-skip={skip}>
    <svg class="scene" viewBox="0 0 1280 800" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      {#if rainbow}<g opacity="0.9">{@html RAINBOW}</g>{/if}
      {#each skyStorms as st (st.id)}<g class="ex-slot" ><g transform={st.tf}><g class="st-bob {st.cls}" style="--sb: {st.col}">{@html st.svg}</g></g></g>{/each}

      <g class="sg-peek"></g>
      <!-- by the fence, just past the gate -->
      <g transform="translate(702 34)"><g class="sg-rustle" stroke="#f4ecda" stroke-width="1.8" stroke-linecap="round" fill="none" opacity="0"><path d="M136 556 l-8 -6 M134 570 l-10 0 M254 554 l8 -6 M256 568 l10 0"></path></g></g>

      <!-- the plant you're growing, in a pot beside Shrubert's -->
      <g class="sg-plants" style="transform-origin: 474px 700px"><g transform="translate(474 700)">{@html growing}</g></g>

      {@html BLIGHT}

      <!-- Shrubert (a small shrub in a pot) and your gardener, who stands a head taller -->
      <g class="shrubert" class:away={tipped} transform="translate(520 600) scale(0.68)">{@html shrub}</g>
      <g class="sg-herohop" class:away={tipped}><g class="sg-hero" transform="translate(616 488) scale(1.08)">
        {#if walk}<g class="walk {walk}" bind:this={walkEl} style="--x: {gone.x}px; --y: {gone.y}px; --s: {gone.s}"><g class="turn"><g class="step hx-calm">{@html walker}</g></g></g>
        {:else}<g class={heroFace}>{@html hero}</g>{/if}</g></g>

      <g class="sg-raider"><g class="sg-ghost"><g transform="translate(800 596) scale(0.86)">{@html raider}</g></g></g>
      <g transform="translate(34 0)"><g class="sg-poof"><g fill="#2a2418" stroke="#2a2418" stroke-width="4.4"><circle cx="812" cy="672" r="20"></circle><circle cx="828" cy="646" r="23"></circle><circle cx="858" cy="636" r="27"></circle><circle cx="886" cy="654" r="22"></circle><circle cx="894" cy="676" r="18"></circle><circle cx="852" cy="674" r="28"></circle></g><g fill="#efe5cf"><circle cx="812" cy="672" r="20"></circle><circle cx="828" cy="646" r="23"></circle><circle cx="858" cy="636" r="27"></circle><circle cx="886" cy="654" r="22"></circle><circle cx="894" cy="676" r="18"></circle><circle cx="852" cy="674" r="28"></circle></g>
        <g fill="none" stroke="#c9b993" stroke-width="3" stroke-linecap="round"><path d="M808 684 q14 10 28 0"></path><path d="M872 684 q12 6 24 -6"></path><path d="M846 658 q12 -12 22 2"></path></g>
      </g></g>
      <g class="sg-loot"><g transform="translate(880 692)">
        <ellipse cx="0" cy="2" rx="30" ry="5" fill="#14110c" opacity="0.28"></ellipse>
        <path d="M-22 0 C-28 -20 -18 -38 -8 -42 L8 -42 C18 -38 28 -20 22 0 Z" fill="#b88a52" stroke="#2a2418" stroke-width="2" stroke-linejoin="round"></path>
        <path d="M-10 -42 C-14 -50 -6 -54 0 -48 C6 -54 14 -50 10 -42" fill="#9c7244" stroke="#2a2418" stroke-width="1.8" stroke-linejoin="round"></path>
        <path d="M-11 -41 L11 -41" stroke="#e3b341" stroke-width="3" stroke-linecap="round"></path>
        <g class="sg-spark" fill="#f2d98a" stroke="#2a2418" stroke-width="1"><path d="M-36 -40 l3 -8 l3 8 l8 3 l-8 3 l-3 8 l-3 -8 l-8 -3 z"></path><path d="M30 -54 l2 -6 l2 6 l6 2 l-6 2 l-2 6 l-2 -6 l-6 -2 z"></path></g>
      </g></g>
    </svg>

    {#if bubble && !tipped}
      <div class="bubble" style="right: {stageW - say.left}px; bottom: {stageH - say.top}px; max-width: {Math.min(270, say.left - 364)}px"><strong>{bubble[0]}</strong> {bubble[1]}</div>
    {/if}

    <!-- Start comes first, so it's the first stop for the Tab key -->
    <div class="cols">
      <div class="mid">
        <StartBlock {line} {against} {cameras} {camId} {guard} {onstart} onpress={pressed} oncancel={cancelled} {onpickcam} {onsetupguard} />
      </div>
      <aside class="left"><MonthPanel onstorm={(id) => onstrip?.("storm", id)} onplan={() => onstrip?.("plan")} /></aside>
    </div>

    <button type="button" class="plot" style="left: {plot.left}px; top: {plot.top}px; padding-top: {118 * sc}px" aria-label={growAria} onclick={() => onplot?.()}>
      <span class="sign">{#if gw}<b>{speciesOf(gw.species).name}</b><span class="bar"><i style="width: {grown}%"></i></span>{#if slow}<span>Growing slowly</span>{/if}{:else}<b>Pick a plant</b>{/if}</span>
    </button>
    {#if boss && mode !== "warn"}
      <div class="pest" style="left: {foe.left}px; top: {foe.top}px">{#key mode === "win"}<PestNote {boss} rounds={roundsLeft} held={g.held} late={mode === "arrive" || mode === "win"} won={mode === "win" ? { nectar: lastWin.nectar, loot: lastDrop ? V.itemName(lastDrop) : "" } : null} />{/key}</div>
    {/if}

    <div class="corner">
      {#if g.moved && !store.data.seen.moved}<MovedCard moved={g.moved} onsee={() => { store.markSeen("moved"); onstrip?.("abilities"); }} onclose={() => store.markSeen("moved")} />{/if}
      <TrialLine onopen={() => onabout?.()} />
      <BackupLine onopen={() => onbackup?.()} />
      <UpdateLine onopen={() => onupdates?.()} />
    </div>
  </div>
</div>

<style>
  .home { position: absolute; inset: 0; color: var(--ink-on-panel); font-family: var(--font-body); }
  .sg-root { position: absolute; inset: 0; }
  .scene { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
  .shrubert, .sg-herohop { transition: opacity 300ms; }
  .shrubert.away, .sg-herohop.away { opacity: 0; }
  /* off to the right along the path, a little smaller as they go; back the same way, facing home */
  .walk { transform-origin: 72px 197px; }
  .walk.off { animation: walk-off 2700ms cubic-bezier(0.35, 0, 0.75, 0.9) forwards; }
  .walk.back { animation: walk-back 900ms ease-out both; }
  .walk.back .turn { transform-origin: 72px 197px; transform: scaleX(-1); }
  .step { transform-origin: 72px 197px; animation: step 560ms ease-in-out infinite; }
  .step :global(.h-legA), .step :global(.h-legB) { transform-origin: 72px 158px; animation: leg 560ms cubic-bezier(0.4, 0, 0.6, 1) infinite; }
  .step :global(.h-legB) { animation-delay: -280ms; }
  .step :global(.h-larm) { transform-origin: 57px 131px; animation: arm 560ms ease-in-out infinite; }
  .step :global(.h-arm) { transform-origin: 0 0; animation: carry 280ms ease-in-out infinite alternate; }
  @keyframes leg { 0%, 100% { transform: translate(5px, 0) rotate(-13deg); } 50% { transform: translate(-5px, 0) rotate(13deg); } 75% { transform: translate(0, -7px) rotate(4deg); } }
  @keyframes arm { 0%, 100% { transform: rotate(-14deg); } 50% { transform: rotate(20deg); } }
  @keyframes carry { from { transform: rotate(-7deg); } to { transform: rotate(-13deg); } }
  .walk.back .step, .walk.back .step :global(*) { animation-duration: 420ms; }
  @keyframes walk-off { to { transform: translate(574px, -44px) scale(0.92); } }
  @keyframes walk-back { from { transform: translate(var(--x), var(--y)) scale(var(--s)); } }
  @keyframes step { 0%, 50%, 100% { transform: rotate(1.5deg); } 25%, 75% { transform: translateY(-4px) rotate(1.5deg); } }
  .bubble { position: absolute; z-index: 1; width: max-content; box-sizing: border-box; padding: 10px 14px; border-radius: 14px; background: var(--bubble); color: var(--ink-soft); font-size: var(--fs-body); line-height: 1.35; text-wrap: balance; pointer-events: none; }
  .bubble strong { display: block; font-weight: 600; color: var(--ink-on-panel); }
  .bubble::after { content: ""; position: absolute; right: 34px; bottom: -6px; width: 14px; height: 14px; background: inherit; transform: rotate(45deg) skew(8deg, 8deg); }
  /* the plant is the button: its pot in the scene, and the sign under it */
  .plot { position: absolute; z-index: 2; transform: translateX(-50%); display: flex; flex-direction: column; align-items: center; padding: 0; border: 0; border-radius: 14px; background: none; color: var(--ink-soft); font: 500 var(--fs-small)/1.3 var(--font-body); white-space: nowrap; cursor: pointer; }
  .sign { display: flex; flex-direction: column; align-items: center; gap: 4px; min-width: 96px; box-sizing: border-box; padding: 6px 14px 8px; border-radius: 12px; background: var(--paper-panel); }
  .plot:hover .sign { background-image: linear-gradient(var(--hover-on-panel), var(--hover-on-panel)); }
  .sign b { font-weight: 600; font-size: var(--fs-body); color: var(--ink-on-panel); }
  .bar { align-self: stretch; height: 6px; border-radius: var(--r-pill); background: rgba(12, 10, 8, 0.45); overflow: hidden; }
  .bar i { display: block; height: 100%; border-radius: var(--r-pill); background: var(--leaf); transition: width 600ms var(--ease-out); }
  .plot:focus-visible { outline: 3px solid var(--focus-sky); outline-offset: 2px; }
  .pest { position: absolute; z-index: 2; transform: translateX(-50%); }
  .corner { position: absolute; z-index: 3; right: 28px; bottom: 22px; display: flex; flex-direction: column; align-items: flex-end; gap: 12px; }
  .cols { position: absolute; inset: 88px 28px 28px; display: grid; grid-template: minmax(0, 1fr) / 284px minmax(0, 1fr) 284px; gap: 24px; align-items: start; pointer-events: none; }
  .cols > * { pointer-events: auto; }
  /* Home never scrolls as a whole, so the panel scrolls by itself when it runs out of room */
  .left { grid-area: 1 / 1; align-self: end; display: flex; max-height: 100%; }
  .left > :global(*) { flex: 1; min-width: 0; min-height: 0; overflow-y: auto; scrollbar-width: thin; scrollbar-color: rgba(241, 231, 210, 0.3) transparent; }
  .mid { grid-area: 1 / 2; padding-top: 56px; display: flex; justify-content: center; pointer-events: none; }
  .mid > :global(*) { pointer-events: auto; }
</style>
