<script lang="ts">
  // One exam's storm (or a test's or project's), full screen. Before the day it is a fight: how much is
  // left, the pace, and the goal. On the day it eases off. Weathered early it rains itself out and leaves a rainbow. Once the
  // date has gone it is a jar, and you can say how it went. StormPage.svelte feeds it.
  import WorldBackdrop from "../ui/WorldBackdrop.svelte";
  import { hm } from "../game/view";
  import { jarSvg } from "../art/jars";
  import { shrubAwake } from "../art/shrubert-home";
  import { stormCloud } from "../art/skystorm";
  import { arrows } from "../ui/arrows";
  import type { Snippet } from "svelte";
  import { WORDS, goalStep, type StormActions, type StormFacts } from "./storm";

  let { x, act, moment = false, foot }: {
    x: StormFacts; act: StormActions;
    moment?: boolean; // shown straight after the round that beat it
    foot?: Snippet; // a bar along the bottom, to change the exam itself
  } = $props();
  const id = $props.id();
  const w = $derived(WORDS[x.kind]), project = $derived(x.kind === "project");

  const HOWS = ["Rough", "Okay", "Went well"] as const;
  const shrub = shrubAwake("sh-idle", { hi: "#c4e08a", body: "#9bc65e", shade: "#739f45" }, `${id}-s`);
  const cloud = stormCloud(`${id}-c`);
  const RAIN = [
    "M240 420l-18 90M399 531l-18 90M558 482l-18 90M717 433l-18 90M316 544l-18 90M475 495l-18 90M634 446l-18 90M793 557l-18 90M392 508l-18 90",
    "M293 457l-18 90M452 568l-18 90M611 519l-18 90M770 470l-18 90M369 421l-18 90M528 532l-18 90M687 483l-18 90M286 434l-18 90M445 545l-18 90",
    "M346 494l-18 90M505 445l-18 90M664 556l-18 90M263 507l-18 90M422 458l-18 90M581 569l-18 90M740 520l-18 90M339 471l-18 90",
  ];
  const BOW = [["#e8a0ae", 340, 300], ["#f2d98a", 326, 286], ["#9dbb6a", 312, 272], ["#7fa9c9", 298, 258], ["#b9a4d6", 284, 244]] as const;

  const stage = $derived(x.passed ? "passed" : x.beaten ? "won" : x.daysLeft === 0 ? "today" : "coming");
  const fight = $derived(stage === "today" || stage === "coming");
  const today = $derived(stage === "today");
  const done = $derived(Math.min(x.goalMin, x.done)), left = $derived(x.goalMin - done), pct = $derived((100 * left) / x.goalMin);

  // ---------- the cloud and the two of you ----------
  const mood = $derived(`${left === 0 ? "hp-done" : pct < 25 ? "hp-low" : pct < 50 || x.size === "shower" ? "hp-mid" : "hp-full"} ${stage === "passed" ? "fc-calm" : left === 0 ? "fc-calm" : pct < 25 ? "fc-worry" : "fc-grump"}`);
  const gloom = $derived(stage === "coming" ? 0.85 * Math.max(0.3, pct / 100) : { today: 0.4, won: 0, passed: 0.1 }[stage]);
  const face = $derived({ coming: "hx-alert", today: "hx-determined", won: "hx-happy", passed: "hx-calm" }[stage]);

  // ---------- the pace: from the exam plan, so it matches Home, or an even split without one ----------
  const per = $derived(x.plan ? Math.min(x.plan.per, left) : x.daysLeft > 0 ? Math.ceil(left / x.daysLeft / 5) * 5 : left);
  const by = $derived(x.plan ? x.plan.by : x.examDay);
  const week = $derived(x.log.slice(-7).reduce((a, m) => a + m, 0) / 7);
  const onPace = $derived(x.plan ? !x.plan.tight : week >= per);
  const pace = $derived(
    today ? { chip: w.today, main: "Rounds today still count.", sub: project ? `You did ${hm(done)} so far.` : `A short warm-up is plenty. You did ${hm(done)}.` }
      : x.plan ? { chip: onPace ? "On plan" : "Tight", main: x.plan.tight ? `${hm(Math.min(x.plan.short, left))} of it won't fit at your hours` : `${hm(per)} a day reaches your ${hm(x.goalMin)} goal by ${by}`, sub: x.plan.today }
        : { chip: onPace ? "On pace" : "A bit behind", main: `${hm(per)} a day reaches your ${hm(x.goalMin)} goal by ${by}`, sub: `Your last 7 days averaged ${hm(week)} of ${x.subject}.` });
  const tallest = $derived(Math.max(75, ...x.log));

  // ---------- words ----------
  const when = $derived(x.passed ? "Done" : x.daysLeft === 0 ? "Today" : x.daysLeft === 1 ? "Tomorrow" : `in ${x.daysLeft} days`);
  const line = $derived.by(() => {
    if (today) return project ? "Nearly there! Tell me how it went once it's in." : "You have got this. Tell me how it went after!";
    if (stage === "won") return "We did it! The rain gave your plant a big push.";
    if (stage === "coming") return left <= x.roundMin ? `One more round of ${x.subject} and it is gone!` : `${per <= x.roundMin ? "A round" : hm(per)} of ${x.subject} a day and it is gone by ${by}.`;
    if (x.how === "Rough") return done > 0 ? `Rough ones happen. You still put in ${hm(done)}, and that counts.` : "Rough ones happen. The next one starts fresh.";
    return x.how === "Okay" ? "Okay is good! On to the next one." : x.how === "Went well" ? (done > 0 ? `Yes! All that ${project ? "work" : "revision"} paid off.` : "Yes! Well done.") : "It is done! However it went, you showed up for it.";
  });
  const over = $derived(project ? "The project is handed in" : `The ${w.the} is done`);
  const kept = $derived(done >= x.goalMin ? `${over}, and you ${project ? "did" : "revised"} your whole ${hm(x.goalMin)}. That is what the jar holds.`
    : done > 0 ? `${over}. You put in ${hm(done)} of your ${hm(x.goalMin)}, and that is what the jar holds. No penalty for the rest.`
      : `${over}. No rounds went towards this one, so there is no rain in its jar. No penalty for that.`);

  // ---------- what you can change ----------
  let editing = $state(false), picked = $state(false);
  let typed = $state<string | null>(null); // the mark as you type it
  const mark = $derived(typed ?? (x.mark === null ? "" : String(x.mark)));
  const markSaved = $derived(mark !== "" && Number(mark) <= 100);
  const goalDown = $derived(goalStep(x.goalMin, x.done, -1)), goalUp = $derived(goalStep(x.goalMin, x.done, 1));
  function typeMark(e: Event & { currentTarget: HTMLInputElement }) {
    typed = e.currentTarget.value = e.currentTarget.value.replace(/[^0-9]/g, "").slice(0, 3);
    if (typed === "") act.setMark(null);
    else if (Number(typed) <= 100) act.setMark(Number(typed));
  }
</script>

{#snippet jar(w: number)}<svg class="jar" aria-hidden="true" viewBox="0 0 120 160" width={w} height={(w * 4) / 3}>{@html jarSvg(done / x.goalMin, x.color, x.beaten, `${id}-j`)}</svg>{/snippet}

<div class="storm {stage}" class:footed={!!foot}>
  <WorldBackdrop />
  <div class="gloom" style="opacity: {gloom}"></div>
  {#if stage === "won"}
    <svg class="full bow" aria-hidden="true" viewBox="0 0 1280 800" preserveAspectRatio="xMidYMax slice">
      <!-- the feet melt into the hills instead of stopping -->
      <defs><linearGradient id="{id}-feet" gradientUnits="userSpaceOnUse" x1="0" y1="400" x2="0" y2="560"><stop offset="0" stop-color="#fff"></stop><stop offset="1" stop-color="#fff" stop-opacity="0"></stop></linearGradient><mask id="{id}-bow" maskUnits="userSpaceOnUse" x="0" y="0" width="1280" height="800"><path d="M0 0H1280V560H0Z" fill="url(#{id}-feet)"></path></mask></defs>
      <g mask="url(#{id}-bow)">{#each BOW as [c, rx, ry] (c)}<path d="M{430 - rx} 560A{rx} {ry} 0 0 1 {430 + rx} 560" stroke={c} stroke-width="14.5" fill="none"></path>{/each}</g>
    </svg>
  {/if}
  <svg class="cloud" aria-hidden="true" viewBox="0 0 300 260" width="520" height="451"><g class="drift"><g class="st-bob st-blink {mood}" style="--sb: {x.color}">{@html cloud}</g></g></svg>
  {#if stage === "won"}
    <svg class="full rain" aria-hidden="true" viewBox="0 0 1280 800" preserveAspectRatio="xMidYMax slice">{#each RAIN as d, i (i)}<path {d}></path>{/each}</svg>
  {/if}
  <svg class="you" aria-hidden="true" viewBox="0 0 176 200" width="150" height="170"><g transform="translate(14 -6)"><g class="hi-idle"><g class={face}>{@html x.heroSvg}</g></g></g></svg>
  <svg class="shrub" aria-hidden="true" viewBox="0 0 140 170" width="104" height="126">{@html shrub}</svg>
  <p class="says">{line}</p>

  <section class="card" aria-label="{x.name} storm">
    <header>
      <div class="row"><span class="tag">{x.subject} · {w.tag} {x.dateText}</span><span class="when" class:now={today}>{when}</span></div>
      <div class="row"><h1>{x.name}</h1>{#if stage !== "won"}<button type="button" class="ghost sm" onclick={act.close}>Back to the garden</button>{/if}</div>
    </header>

    <div class="health">
      <div class="row base"><span class="big">{left === 0 ? "Weathered" : x.passed ? w.over : `${hm(left)} left`}</span><span class="soft">{hm(done)} of {hm(x.goalMin)} {x.passed ? w.did : "done"}</span></div>
      {#if stage !== "won"}<div class="bar" role="progressbar" aria-label={x.passed ? "Of your goal" : "Storm health left"} aria-valuemin="0" aria-valuemax={x.goalMin} aria-valuenow={x.passed ? done : left}><i style="width: {x.passed ? 100 - pct : pct}%"></i></div>{/if}
      {#if fight}<span class="soft">Below half, the lightning stops. Below a quarter, the rain stops and the sun gets through.</span>
        {#if x.fullMin}<span class="soft">The full amount would be {hm(x.fullMin)}.</span>{/if}
      {/if}
    </div>

    {#if fight}
      {#if x.topics}
        <div class="topics"><b>{x.topics.solid} of {x.topics.all} {x.topics.all === 1 ? "topic" : "topics"} {x.topics.solid === 1 ? "feels" : "feel"} solid</b>
          {#if x.topics.weak.length}<span class="soft">Shaky or not started: {x.topics.weak.slice(0, 3).join(", ")}{x.topics.weak.length > 3 ? ` and ${x.topics.weak.length - 3} more` : ""}</span>{/if}</div>
      {/if}
      <div class="box pace">
        <div class="row mid"><span class="chip" class:good={!today && onPace} class:day={today}>{pace.chip}</span><b>{pace.main}</b></div>
        <span class="soft">{pace.sub}</span>
        {#if x.note}<span class="soft" class:warn={x.note.behind}>{x.note.text}</span>{/if}
        <div class="days" role="img" aria-label="{x.subject} minutes on each of the last 14 days">
          {#each x.log as m, i (i)}<div><i style="height: {Math.round((m / tallest) * 44)}px; background: {x.color}"></i><span>{x.logDays[i]}</span></div>{/each}
        </div>
      </div>
      <span class="soft">{x.early === null ? `Every focused minute of ${x.subject} takes 1 off. Grades and gear don't change it.`
        : done > 0 ? `Head start: ${hm(done)} of the ${hm(x.early)} that can count this early.` : `Get a head start: up to ${hm(x.early)} can count this early.`}</span>
      <div class="do">
        {#if editing && !today}
          <div class="row mid goal"><b>{project ? "Goal" : "Revision goal"}</b>
            <button type="button" class="ghost step" aria-disabled={goalDown === null} onclick={() => { if (goalDown !== null) act.setGoal(goalDown); }} aria-label="Lower goal">−</button>
            <span class="big" aria-live="polite">{hm(x.goalMin)}</span>
            <button type="button" class="ghost step" aria-disabled={goalUp === null} onclick={() => { if (goalUp !== null) act.setGoal(goalUp); }} aria-label="Higher goal">+</button>
          </div>
        {/if}
        {#if picked}<div class="picked" role="status">{x.subject} is picked for your next round.{today && !project ? " A short one is plenty today." : ""}</div>{/if}
        <div class="btns">
          <button type="button" class="main" onclick={() => { act.pick(x.subject); picked = true; }}>{today && !project ? `Warm up with ${x.subject}` : `${w.now} ${x.subject} now`}</button>
          {#if !today}<button type="button" class="ghost" aria-expanded={editing} onclick={() => (editing = !editing)}>{editing ? "Done" : "Change goal"}</button>{/if}
        </div>
      </div>
    {:else if stage === "won"}
      <div class="box won" class:fresh={moment}>
        {@render jar(70)}
        <div><span class="tag early">Weathered{x.daysEarly > 0 ? ` ${x.daysEarly} ${x.daysEarly === 1 ? "day" : "days"} early` : ""}</span>
          <p>Its rain gave the plant you're growing a big push{x.nectar ? `, and it left ${x.nectar} Nectar` : ""}. The storm is in a jar in your shed.</p></div>
      </div>
      {#if x.fullMin && !moment}<span class="soft">You reached your goal. {hm(x.fullMin - x.goalMin)} more would be the full amount.</span>{/if}
      {#if x.note && !moment}<span class="soft">{x.note.text}</span>{/if}
      <div class="btns"><button type="button" class="main" data-autofocus={moment ? "" : undefined} onclick={act.close}>{moment ? "Continue" : "Close"}</button></div>
    {:else}
      <div class="box">{@render jar(62)}<p>{kept}</p></div>
      <div class="how"><b id="{id}-how">How did it go?</b>
        <div class="btns" role="radiogroup" aria-labelledby="{id}-how" use:arrows={{ items: "button", pick: true }}>
          {#each HOWS as h (h)}<button type="button" role="radio" class="pick" aria-checked={x.how === h} onclick={() => act.setHow(h)}>{h}</button>{/each}
        </div>
        <div class="row mid mark"><label class="soft" for="{id}-mark">Got your mark back? (optional)</label>
          <input id="{id}-mark" inputmode="numeric" value={mark} oninput={typeMark} placeholder="%" maxlength="3" />
          {#if markSaved}<span class="saved" role="status">Saved on the jar label.</span>{/if}
        </div>
      </div>
    {/if}
  </section>
  {#if foot}<div class="foot">{@render foot()}</div>{/if}
</div>

<style>
  .storm { --floor: 0px; position: relative; display: flex; flex-direction: column; min-height: 100%; overflow: hidden; color: var(--cream); font-family: var(--font-body); font-size: var(--fs-body); }
  .footed { --floor: 44px; } /* the two of you stand clear of the bar */
  p, h1 { margin: 0; }
  svg { overflow: visible; }

  /* the picture */
  .gloom { position: absolute; inset: 0; background: linear-gradient(rgba(38, 44, 58, 0.62), rgba(38, 44, 58, 0.25) 70%, rgba(38, 44, 58, 0)); transition: opacity 600ms; }
  .full { position: absolute; inset: 0; width: 100%; height: 100%; }
  .cloud { position: absolute; left: 190px; top: 10px; }
  .drift { transform-box: view-box; transform-origin: 150px 120px; }
  .today .drift { transform: translate(40px, 60px) scale(1.06); }
  .passed .drift { transform: translate(-150px, 60px) scale(0.4); opacity: 0.6; }
  .won .drift { animation: away 3.4s ease-in-out both; }
  .rain { opacity: 0; animation: pour 3.2s ease-in-out both; }
  .rain path { fill: none; stroke: #8fb3cf; stroke-width: 3; stroke-linecap: round; stroke-dasharray: 16 22; opacity: 0.8; animation: fall 0.6s linear infinite; }
  .rain path:nth-child(2) { animation-delay: -0.2s; }
  .rain path:nth-child(3) { animation-delay: -0.4s; }
  .bow { opacity: 0.85; animation: show 2s 2.2s ease-out backwards; }
  .you { position: absolute; left: 470px; bottom: calc(40px + var(--floor)); }
  .shrub { position: absolute; left: 170px; bottom: calc(60px + var(--floor)); }
  .says { position: absolute; left: 96px; bottom: calc(232px + var(--floor)); width: 300px; box-sizing: border-box; padding: 12px 16px; border-radius: 18px; background: var(--bubble); color: var(--ink-on-panel); border: 1px solid var(--bubble-edge); line-height: 1.4; box-shadow: 0 4px 0 rgba(20, 17, 12, 0.25); animation: say 0.4s 0.4s ease-out both; }
  .says::after { content: ""; position: absolute; left: 110px; bottom: -10px; width: 18px; height: 18px; background: var(--bubble); border: solid var(--bubble-edge); border-width: 0 1px 1px 0; transform: rotate(45deg); }

  /* the card */
  .card { position: relative; flex: none; align-self: flex-end; margin: 88px 28px 24px; width: 392px; box-sizing: border-box; display: flex; flex-direction: column; gap: 14px; padding: 20px 22px; border-radius: var(--r-panel); background: var(--paper-panel); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); border: 1px solid var(--paper-edge); }
  .row { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
  .row.base { align-items: baseline; }
  .row.mid { justify-content: flex-start; }
  header, .health { display: flex; flex-direction: column; gap: 6px; }
  .tag { font-size: var(--fs-small); font-weight: 600; color: var(--ink-soft); text-wrap: balance; }
  .tag.early { color: #c4e08a; font-weight: 700; }
  h1, .big { font: 600 var(--fs-title) var(--font-display); font-variation-settings: "SOFT" 100; font-variant-numeric: lining-nums tabular-nums; }
  h1 { min-width: 0; overflow-wrap: anywhere; }
  .when { flex: none; padding: 5px 12px; border-radius: 999px; background: rgba(241, 231, 210, 0.16); font-size: var(--fs-small); font-weight: 700; }
  .when.now { background: var(--warn-ink); color: var(--ink); }
  .passed .when { background: rgba(241, 231, 210, 0.16); }
  .soft { font-size: var(--fs-small); line-height: 1.4; color: var(--ink-soft); }
  .soft.warn { color: var(--warn-ink); }
  .bar { position: relative; height: 14px; border-radius: 999px; background: rgba(16, 14, 10, 0.55); overflow: hidden; }
  .bar i { display: block; height: 100%; border-radius: 999px; background: linear-gradient(90deg, #6e7684, #8d96a4); transition: width 300ms; }
  .bar::after { content: ""; position: absolute; inset: 0; background: linear-gradient(rgba(241, 231, 210, 0.45) 0 0) 25% 0 / 2px 100% no-repeat, linear-gradient(rgba(241, 231, 210, 0.45) 0 0) 50% 0 / 2px 100% no-repeat; }
  .box { display: flex; align-items: center; gap: 14px; padding: 12px 14px; border-radius: var(--r-card); background: rgba(16, 14, 10, 0.32); line-height: 1.45; }
  .box.won { background: rgba(157, 187, 106, 0.22); }
  .box.pace { flex-direction: column; align-items: stretch; gap: 8px; line-height: 1.4; }
  .jar { flex: none; }
  .won.fresh .jar { animation: land 0.7s 2.8s cubic-bezier(0.3, 1.6, 0.5, 1) both; } /* opened again later, the jar is simply there */
  .chip { flex: none; padding: 3px 10px; border-radius: 999px; background: rgba(241, 231, 210, 0.16); color: var(--ink-on-panel); font-size: var(--fs-small); font-weight: 700; }
  .chip.good { background: var(--chip); color: var(--chip-ink); }
  .chip.day { background: var(--warn-ink); color: var(--ink); }
  b { font-weight: 600; }
  .days { display: flex; align-items: flex-end; gap: 5px; height: 64px; padding-top: 6px; }
  .days div { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 3px; }
  .days i { width: 100%; min-height: 2px; border-radius: 4px 4px 2px 2px; }
  .days span { font-size: var(--fs-small); color: var(--ink-soft); }
  .topics { display: flex; flex-direction: column; gap: 2px; overflow-wrap: anywhere; }
  .do, .how { display: flex; flex-direction: column; gap: 10px; }
  .goal .big { min-width: 56px; text-align: center; }
  .picked { padding: 10px 14px; border-radius: 12px; background: rgba(157, 187, 106, 0.22); font-weight: 600; }
  .btns { display: flex; flex-wrap: wrap; gap: 8px; }
  .mark { flex-wrap: wrap; }
  .saved { font-size: var(--fs-small); color: #c4e08a; }
  .foot { position: relative; flex: none; align-self: center; margin: auto 0 16px; }
  .card button { border-radius: 999px; font: 600 var(--fs-body) var(--font-body); white-space: nowrap; cursor: pointer; transition: background-color var(--t-quick), color var(--t-quick); }
  .card .main { height: 46px; padding: 0 24px; border: 0; background: var(--cta); color: #f6eedc; box-shadow: 0 3px 0 var(--cta-shadow); }
  .card .main:hover { background: var(--cta-hi); }
  .card .ghost, .card .pick { height: 46px; padding: 0 18px; border: 1px solid rgba(241, 231, 210, 0.3); background: transparent; color: var(--cream); }
  .card .ghost:hover, .card .pick:hover { background: rgba(241, 231, 210, 0.14); }
  .card .ghost.sm { flex: none; height: 32px; padding: 0 12px; font-size: var(--fs-small); }
  .card .ghost.step { width: 38px; height: 38px; padding: 0; border-radius: 12px; font-size: var(--fs-lead); }
  .card .step[aria-disabled="true"] { opacity: 0.4; background: transparent; cursor: default; }
  .card .pick { height: 38px; padding: 0 16px; }
  .card .pick[aria-checked="true"] { background: var(--chip); border-color: transparent; color: var(--chip-ink); }
  input { width: 64px; height: 36px; box-sizing: border-box; padding: 0 10px; border-radius: 10px; border: 1.5px solid #8f846e; background: rgba(16, 14, 10, 0.4); color: var(--cream); font: 600 var(--fs-body) var(--font-body); }
  button:focus-visible, input:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }

  /* it starts a little lower and smaller than in the fight, so all of it is in the window, with the sun behind it */
  @keyframes away { 0%, 40% { transform: translate(6px, 62px) scale(0.8); opacity: 1; } 100% { transform: translate(260px, -90px) scale(0.35); opacity: 0; } }
  @keyframes pour { 0% { opacity: 0; } 12%, 55% { opacity: 1; } 100% { opacity: 0; } }
  @keyframes fall { to { stroke-dashoffset: -38; } }
  @keyframes show { from { opacity: 0; } }
  @keyframes land { from { opacity: 0; transform: translateY(-30px); } }
  @keyframes say { from { opacity: 0; transform: translateY(8px); } }
  @media (prefers-reduced-motion: reduce) {
    .rain, .rain path, .bow, .jar, .says, .drift { animation: none !important; }
    .won .drift { opacity: 0; }
    .gloom, .bar i { transition: none; }
  }
</style>
