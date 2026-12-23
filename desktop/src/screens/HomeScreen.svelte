<script lang="ts">
  // Home. The paper garden (drawn behind every tab) with Shrubert, your gardener and the plant
  // you're growing standing in it; the Start button in the middle; your month on the left; your
  // plant and anything happening in the garden on the right. Pest, storm and win moments play
  // in the scene (HomeSiege.css moves them).
  import "./HomeSiege.css";
  import "./home/heroIdle.css";
  import { store } from "../game/store.svelte";
  import { heroSvg, heroSideSvg } from "../art/hero";
  import { foeSvg, guardianSvg } from "../art/guardians";
  import { stormCloud, RAINBOW } from "../art/skystorm";
  import { dayKey, daysBetween, speciesOf, growStage } from "../game/engine";
  import { plantSvg } from "../art/plants";
  import { shrubAwake, shrubAsleep } from "../art/shrubert-home";
  import { BLIGHT } from "../art/blight-home";
  import * as V from "../game/view";
  import { T } from "../game/tuning";
  import type { Light } from "../ui/daylight";
  import { mix } from "../ui/daylight";
  import MonthPanel from "./home/MonthPanel.svelte";
  import StartBlock from "./home/StartBlock.svelte";
  import EventCard from "./home/EventCard.svelte";
  import MovedCard from "./home/MovedCard.svelte";
  import GrowingCard from "../garden/GrowingCard.svelte";
  import UpdateCard from "./home/UpdateCard.svelte";
  import VersionTag from "./home/VersionTag.svelte";

  let { L, stageW, stageH, siegeAnim = null, lastWin = null, lastDrop = null, cameras = [], camId = "", guard = "ok", tipped = false, onstart, onpress, oncancel, onplot, onstrip, onpickcam, onsetupguard, onupdates }:
    { L: Light; stageW: number; stageH: number; siegeAnim?: "arrive" | "win" | null; lastWin?: any; lastDrop?: any; cameras?: { id: string; name: string }[]; camId?: string; guard?: "ok" | "missing" | "outdated" | "unknown"; /** One of Shrubert's tips is up, so Shrubert isn't also standing in the grass, and the gardener makes room. */ tipped?: boolean;
      onstart?: () => void; onpress?: () => void; oncancel?: () => void; onplot?: () => void; onstrip?: (a: string, arg?: string) => void; onpickcam?: (id: string) => void; onsetupguard?: () => void; onupdates?: () => void } = $props();

  const g = $derived(store.game);
  const set = $derived(store.data.settings);
  const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);

  // ---------- what's going on: calm, a pest on its way, arriving, camped, or just beaten ----------
  const mode = $derived(siegeAnim === "arrive" && g.pest ? "arrive" : g.pest ? "siege" : siegeAnim === "win" && lastWin ? "win" : g.pestDue ? "warn" : "calm");
  const boss = $derived(mode === "win" ? lastWin.boss : g.pest);
  const roundsLeft = $derived(boss ? V.goodRoundsLeft(g, boss, set.roundMin) : 0);

  // days since you last studied (0 if never), for the welcome back
  const awayDays = $derived.by(() => { const last = store.data.rounds.at(-1); return last ? Math.max(0, daysBetween(dayKey(last.end), g.today)) : 0; });

  // finishing today's exam plan: Shrubert cheers once, the first time you're back on Home
  const planCheer = $derived(!!store.plan?.kept && store.plan.next === null && (store.data.seen[`plankept:${g.today}`] ?? store.now) >= store.now - 8000 && !!g.planDays.get(g.today) && [...g.outcomes.values()].some((o) => o.planKept && dayKey(o.round.start) === g.today));
  $effect(() => { if (planCheer && !store.data.seen[`plankept:${g.today}`]) store.markSeen(`plankept:${g.today}`); });

  // Shrubert's speech bubble in the scene
  const bubble = $derived.by(() => {
    if (mode === "warn") return [g.tutorialDone ? "Something's rustling by the fence." : "Something's sliding past the fence.", "It'll be here next round."];
    if (mode === "arrive") return [cap(boss.the) + "! It's after the beds.", V.tip(boss)];
    if (mode === "siege") return roundsLeft === 1 ? ["It's nearly done for.", "One more Good round does it."] : [V.tip(boss), `About ${roundsLeft} Good rounds to go.`];
    if (mode === "win") return [g.growing ? "We did it! Your plant's at full speed." : "We did it! The garden's ours again.", lastWin.growth >= 1 ? `${V.hm(lastWin.growth)} of growth came back.` : "It never stood a chance."];
    if (planCheer) return ["That's today's plan done!", `+${T.planKeptNectar} Nectar. Anything more is extra.`];
    if (awayDays >= 7 && (g.days.get(g.today)?.min ?? 0) === 0)
      return ["You're back! The garden waited.", g.wanderedOff ? `${cap(g.wanderedOff.the)} got bored and left.` : g.growing ? `Your ${speciesOf(g.growing.species).name.toLowerCase()} waited too.` : "Nothing was lost."];
    return null;
  });

  // the one quiet line above Start. Pests aren't news here: Shrubert's bubble and the card on the right say it
  const line = $derived.by(() => {
    const hr = new Date(store.now).getHours();
    const greet = { dawn: "Good morning.", day: L.oy < 0.3 && hr >= 12 ? "Good afternoon." : "Good morning.", golden: "Good afternoon.", dusk: "Good evening.", night: hr >= 23 || hr < 4 ? "Late one tonight." : "Good evening." }[L.phase];
    const today = g.days.get(g.today)?.min ?? 0, left = set.goalMin - today;
    if (today === 0 && awayDays >= 7) return `${greet} Welcome back.`;
    // with an exam plan, the line says what's next
    const pn = store.plan;
    if (pn && pn.today.length) {
      if (!pn.next) return "Today's plan is done. Anything more is extra.";
      const t = pn.next.topics.length ? pn.next.topics[Math.min(pn.next.done, pn.next.topics.length - 1)] : "";
      return `${today === 0 ? greet + " " : ""}Next up: ${pn.next.subject}${t ? `, ${t}` : ""}.`;
    }
    return today === 0 ? `${greet} Ready when you are.` : left > 0 ? `${greet} ${V.hm(left)} to go today.` : `${greet} Goal met. Anything more is extra.`;
  });

  // what the round will hit, said on the Start button for screen readers
  const against = $derived(mode === "siege" || mode === "arrive" ? `, against ${boss.the}` : "");

  // ---------- the right column's event card ----------
  const strip = $derived.by(() => {
    const rText = (n: number) => (n === 1 ? "One Good round does it" : `About ${n} Good rounds`);
    if (mode === "warn") return { kind: "warn" };
    if (mode === "arrive" || mode === "siege")
      return { kind: "fight", boss, rounds: rText(roundsLeft), held: g.held >= 1 ? V.hm(g.held) : "", rule: V.ruleOf(boss), first: boss.kind === "tutorial" };
    if (mode === "win")
      return { kind: "win", name: boss.name, grew: lastWin.growth >= 1 ? V.hm(lastWin.growth) : "", nectar: `${lastWin.nectar} Nectar`,
        loot: lastDrop ? V.itemName(lastDrop) : "", dropId: lastDrop?.id, canEquip: !!lastDrop && !Object.values(g.equipped).includes(lastDrop.id) };
    const ex = g.exams.find((e) => e.visible);
    if (ex) {
      const leftMin = Math.max(0, ex.exam.goalMin - ex.progress);
      const pe = store.plan?.plan.exams.find((p) => p.id === ex.exam.id);
      const perDay = pe && pe.needMin > 0 ? Math.ceil(pe.perDayMin / 5) * 5 : Math.ceil(leftMin / Math.max(1, ex.daysLeft));
      return { kind: "storm", id: ex.exam.id, name: ex.exam.title || ex.exam.subject, size: ex.size,
        when: ex.daysLeft === 0 ? "Today" : ex.daysLeft === 1 ? "Tomorrow" : `In ${ex.daysLeft} days`, leftText: `${V.hm(leftMin)} left of ${V.hm(ex.exam.goalMin)}`,
        pct: Math.round((100 * leftMin) / ex.exam.goalMin), hint: `Every focused minute of ${ex.exam.subject} takes one off. ${V.hm(perDay)} a day breaks it in time.` };
    }
    return { kind: "none" };
  });

  // ---------- the scene ----------
  const night = $derived(L.phase === "night");
  const asleep = $derived(night && mode === "calm");
  const shrubMode = $derived(mode === "warn" ? "sh-alert" : mode === "win" ? "sh-cheer" : mode === "siege" || mode === "arrive" ? "sh-worry" : "sh-idle");
  const shrubC = $derived({ hi: mix("#c4e08a", L.sky0, L.phase === "dusk" ? 0.18 : 0), body: mix("#9bc65e", L.sky0, L.phase === "dusk" ? 0.18 : 0), shade: mix("#739f45", L.sky0, L.phase === "dusk" ? 0.18 : 0) });
  const shrub = $derived(asleep ? shrubAsleep() : shrubAwake(shrubMode, shrubC));
  const heroFace = $derived({ calm: night ? "hx-calm hi-idle hi-night" : "hx-calm hi-idle", warn: "hx-alert", arrive: "hx-arr", siege: "hx-determined", win: "hx-win" }[mode]);
  const hero = $derived((g.pest || g.pestDue || siegeAnim ? heroSideSvg : heroSvg)(store.look, V.gearOf(g), "homehero", { armClass: "h-arm" }));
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
  const walker = $derived(walk ? heroSideSvg(store.look, V.gearOf(g), "homewalk", { armClass: "h-arm" }) : "");
  // how far they'd got when Cancel was pressed, so they turn round right there
  let gone = $state({ x: 0, y: 0, s: 1 });

  const raider = $derived(!boss ? "" : boss.kind === "guardian" ? `<g transform="translate(25.3 -57) scale(0.647)">${guardianSvg(boss.key, "homeguard")}</g>` : foeSvg(boss.key, boss.family, "homeraider"));
  const hpW = $derived(boss ? Math.max(4, Math.round((120 * boss.hp) / boss.max)) : 0);
  const gw = $derived(g.growing);
  const growArt = $derived(gw ? plantSvg({ species: gw.species }, Math.max(1, growStage(gw.grown, gw.need))) : plantSvg({ species: "daisy" }, 0));
  const growAria = $derived(gw ? `Growing now: ${speciesOf(gw.species).name}. Open your garden` : "Nothing growing. Open your garden to pick a plant");

  // exam storms gather over the hills as their day nears, in the gap between the side columns and
  // below the Start block, so no card ever covers one
  const SLOT = [{ x: 846, hill: 480, cap: 0.5 }, { x: 500, hill: 480, cap: 0.44 }, { x: 640, hill: 456, cap: 0.32 }];
  const skyStorms = $derived(g.exams.filter((x) => x.daysLeft <= 21).slice(0, 3).map((x, i) => {
    const sl = SLOT[i], days = x.daysLeft, goal = x.exam.goalMin;
    const pctLeft = (100 * Math.max(0, goal - x.progress)) / goal;
    const hpCls = pctLeft < 25 ? "hp-low" : pctLeft < 50 || x.size === "shower" ? "hp-mid" : "hp-full";
    const face = days > 7 ? "" : pctLeft < 25 ? "fc-worry" : "fc-grump";
    const sc = days === 0 ? 0.56 : Math.max(0.26, Math.min(sl.cap, 0.5 - (days - 1) * 0.018));
    const by = sl.hill + 12 - (sc - 0.3) * 120;
    return { id: x.exam.id, op: days > 14 ? 0.6 : days > 7 ? 0.82 : 1, delay: `${(-1.3 * i).toFixed(1)}s`,
      tf: `translate(${(sl.x - 150 * sc).toFixed(1)} ${(by - 172 * sc).toFixed(1)}) scale(${sc.toFixed(3)})`,
      cls: `${hpCls} ${face}${x.size === "shower" ? " sz-shower" : ""} st-blink`, col: V.subjectColor(x.exam.subject, set.subjects), svg: stormCloud(`hsky${i}`) };
  }));
  const rainbow = $derived(g.jars.some((x) => x.beaten && x.beatenAt && dayKey(x.beatenAt) === g.today));

  // replay the siege animation whenever a new one starts
  let skip = $state(false);
  let lastAnim: string | null = null;
  $effect(() => { if (siegeAnim !== lastAnim) { lastAnim = siegeAnim; if (siegeAnim) { skip = true; setTimeout(() => (skip = false), 40); } } });

  // where the plant's click target sits on screen (the scene is 1280 x 800, covering the stage from the bottom middle)
  const sc = $derived(Math.max(stageW / 1280, stageH / 800));
  const toScreen = (x: number, y: number) => ({ left: (x - 640) * sc + stageW / 2, top: stageH - (800 - y) * sc });
  const plotHit = $derived(toScreen(452, 650));
  // Shrubert's speech bubble grows up and to the left from here, so it can't reach the gardener
  const say = $derived(toScreen(604, 576));
</script>

<div class="home siege-home">
  <div class="sg-root sg-{mode}" class:sg-skip={skip}>
    <svg class="scene" viewBox="0 0 1280 800" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      {#if rainbow}<g opacity="0.9">{@html RAINBOW}</g>{/if}
      {#each skyStorms as st (st.id)}<g class="ex-slot" opacity={st.op}><g transform={st.tf}><g class="st-bob {st.cls}" style="--sb: {st.col}; animation-delay: {st.delay}">{@html st.svg}</g></g></g>{/each}

      <g class="sg-peek"></g>
      <!-- by the fence, just past the gate -->
      <g transform="translate(702 34)"><g class="sg-rustle" stroke="#f4ecda" stroke-width="1.8" stroke-linecap="round" fill="none" opacity="0"><path d="M136 556 l-8 -6 M134 570 l-10 0 M254 554 l8 -6 M256 568 l10 0"></path></g></g>

      <!-- the plant you're growing, in its bed beside Shrubert -->
      <g class="sg-plants" style="transform-origin: 370px 700px">
        <g transform="translate(370 700) scale(1.6)">
          <!-- a little dug bed in the grass beside the path: soft earth, tufts of grass over its rim -->
          <ellipse cx="1" cy="1.5" rx="24" ry="6" fill="#3a2c1c" opacity="0.22"></ellipse>
          <ellipse cx="0" cy="0" rx="21" ry="5" fill="#6e5138"></ellipse>
          <ellipse cx="-1" cy="-0.8" rx="15" ry="3.2" fill="#82603f"></ellipse>
          <path d="M-9 -0.5 q2.5 -2 5 0 M3 0.5 q2.5 -2 5 0" stroke="#5a412c" stroke-width="1" fill="none" stroke-linecap="round"></path>
          {@html growArt}
          <path d="M-23 3 q1 -5 3 -7 q0 4 1 7 Z M-18 4 q2 -4 5 -5 q-2 3 -2 5 Z M17 4 q1 -5 4 -7 q-1 4 0 7 Z M12 5 q1 -3 3 -4 q-1 2 -1 4 Z M-4 6 q1 -3 2 -4 q0 2 1 4 Z" fill={L.tuft}></path>
        </g>
      </g>

      {@html BLIGHT}

      <!-- Shrubert (a small shrub in a pot) and your gardener, who stands a head taller -->
      <g class="shrubert" class:away={tipped} transform="translate(520 600) scale(0.68)">{@html shrub}</g>
      <g class="sg-herohop" class:away={tipped}><g class="sg-hero" transform="translate(616 488) scale(1.08)">
        {#if walk}<g class="walk {walk}" bind:this={walkEl} style="--x: {gone.x}px; --y: {gone.y}px; --s: {gone.s}"><g class="turn"><g class="step hx-calm">{@html walker}</g></g></g>
        {:else}<g class={heroFace}>{@html hero}</g>{/if}</g></g>

      <g class="sg-raider"><g class="sg-ghost"><g transform="translate(772 600) scale(0.82)">{@html raider}</g></g></g>
      <!-- guardians stand taller, so their bar sits higher -->
      <g transform={boss?.kind === "guardian" ? "translate(0 -36)" : undefined}><g class="sg-hp">
        <rect x="788" y="578" width="124" height="12" rx="6" fill="#1e1a14" opacity="0.7"></rect>
        <g class="sg-hpfill"><rect x="790" y="580" width={hpW} height="8" rx="4" fill="#d9705a"></rect></g>
      </g></g>
      <g class="sg-poof" fill="#efe5cf" stroke="#2a2418" stroke-width="1.6">
        <circle cx="820" cy="668" r="22"></circle><circle cx="850" cy="652" r="26"></circle><circle cx="880" cy="670" r="20"></circle><circle cx="846" cy="684" r="22"></circle>
      </g>
      <g class="sg-loot"><g transform="translate(846 692)">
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
      <main class="mid">
        <StartBlock {line} {against} {cameras} {camId} {guard} {onstart} onpress={pressed} oncancel={cancelled} {onpickcam} {onsetupguard} />
      </main>
      <aside class="left"><div class="cards"><MonthPanel onstorm={(id) => onstrip?.("storm", id)} onplan={() => onstrip?.("plan")} /></div></aside>
      <aside class="right">
        <div class="cards">
          <div class="panel grow"><GrowingCard growing={g.growing} bank={g.bank} pest={g.pest} held={g.held} onpick={() => onplot?.()} onopen={() => onplot?.()} /></div>
          {#if g.moved && !store.data.seen.moved}<MovedCard moved={g.moved} onsee={() => { store.markSeen("moved"); onstrip?.("abilities"); }} onclose={() => store.markSeen("moved")} />{/if}
          <EventCard {strip} onaction={(a, arg) => onstrip?.(a, arg)} />
        </div>
        <UpdateCard onmore={() => onupdates?.()} />
      </aside>
    </div>
    <button type="button" class="plot" style="left: {plotHit.left}px; top: {plotHit.top}px; width: {80 * sc}px; height: {90 * sc}px" aria-label={growAria} onclick={() => onplot?.()}></button>
    <div class="ver"><VersionTag onopen={() => onupdates?.()} /></div>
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
  .step { transform-origin: 72px 197px; animation: step 360ms ease-in-out infinite; }
  .walk.back .step { animation-duration: 260ms; }
  @keyframes walk-off { to { transform: translate(574px, -44px) scale(0.92); } }
  @keyframes walk-back { from { transform: translate(var(--x), var(--y)) scale(var(--s)); } }
  @keyframes step { 0%, 100% { transform: rotate(-1.6deg); } 25%, 75% { transform: translateY(-3.5px); } 50% { transform: rotate(1.8deg); } }
  .bubble { position: absolute; z-index: 1; width: max-content; box-sizing: border-box; padding: 9px 14px; border: 2px solid #2a2418; border-radius: 14px; background: #f6eedc; color: #4a4032; font-size: var(--fs-body); line-height: 1.35; text-wrap: balance; pointer-events: none; }
  .bubble strong { display: block; font-weight: 600; color: #2a2418; }
  .bubble::after { content: ""; position: absolute; right: 34px; bottom: -9px; width: 14px; height: 14px; border: solid #2a2418; border-width: 0 2px 2px 0; background: inherit; transform: rotate(45deg) skew(8deg, 8deg); }
  .plot { position: absolute; transform: translate(-50%, -50%); border: 0; border-radius: 40%; background: transparent; cursor: pointer; z-index: 2; }
  .plot:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
  .cols { position: absolute; inset: 88px 28px 28px; display: grid; grid-template: minmax(0, 1fr) / 320px minmax(0, 1fr) 320px; gap: 24px; align-items: start; pointer-events: none; }
  .cols > * { pointer-events: auto; }
  .left { grid-area: 1 / 1; }
  .right { grid-area: 1 / 3; }
  .mid { grid-area: 1 / 2; padding-top: 56px; display: flex; justify-content: center; pointer-events: none; }
  .mid > :global(*) { pointer-events: auto; }
  /* Home never scrolls as a whole, so a side column that runs out of room scrolls by itself. On the
     right the update card stays put below the scrolling cards, so its buttons are always in reach */
  .left, .right { display: flex; flex-direction: column; gap: 14px; max-height: 100%; }
  .right { max-height: calc(100% - 28px); } /* clear of the version tag */
  .cards { flex: 0 1 auto; min-height: 0; display: flex; flex-direction: column; gap: 14px; overflow-y: auto; scrollbar-width: thin; scrollbar-color: rgba(241, 231, 210, 0.3) transparent; margin: -6px -20px -14px; padding: 6px 20px 14px; /* room for the cards' shadows */ }
  .cards > :global(*) { flex: none; }
  .grow { padding: 6px; }
  .ver { position: absolute; right: 28px; bottom: 22px; z-index: 3; }
  .grow :global(.gc) { border: 0; background: transparent; }
</style>
