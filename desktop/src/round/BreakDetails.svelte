<script lang="ts">
  // Everything about the round that just ended, for when you want it: how it went, what it earned,
  // what was flagged (and taking that back), and today's plan. Opened from the break's result line.
  import { onMount } from "svelte";
  import { run } from "./run.svelte";
  import { store } from "../game/store.svelte";
  import { subjectColor } from "../game/content";
  import { minutes, type Mark } from "./look";

  let { grade, color, line, marks, focused, chips, note, roundNo, onclose }:
    { grade: string; color: string; line: string; marks: Mark[]; focused: string; chips: string[]; note: string; roundNo: number; onclose: () => void } = $props();

  const plan = $derived(store.plan);
  const subjects = $derived(store.data.settings.subjects);
  const today = $derived(store.game.todayMin);
  const goal = $derived(store.data.settings.goalMin);
  // what was held against you, each with a way to take it back
  const flags = $derived(run.flags.map((f, i) => ({ f, i })).filter(({ f }) => f.counted || f.undone).map(({ f, i }) => ({
    i, undone: !!f.undone,
    label: f.kind === "phone" ? `Phone in your hand${f.secs >= 60 ? `, ${Math.round(f.secs / 60)} min` : ""}` : f.kind === "site" ? `Tried ${f.what}` : f.kind === "app" ? `Opened ${f.what}` : f.what,
  })));

  let close: HTMLButtonElement;
  onMount(() => close.focus({ preventScroll: true }));
</script>

<section class="card details rv-in" id="round-details" aria-label="How the round went">
  <header>
    <div><span class="eyebrow">Round {roundNo}{run.record ? ` · ${run.record.subject}` : ""}</span><h2><i class="leaf" style="background: {color}"></i>{grade}</h2></div>
    <button type="button" class="rv-btn" bind:this={close} onclick={onclose}>Close</button>
  </header>
  <p>{line}</p>
  {#if run.record}
    <div class="col">
      <svg role="img" aria-label="The round as a bar, {marks.length ? `${marks.length} flagged` : 'nothing flagged'}" height="14" viewBox="0 0 100 14" preserveAspectRatio="none">
        <rect y="4" width="100" height="6" rx="3" fill="#7FA35A" />{#each marks as m}<rect x={m.pos} y="1" width={m.w} height="12" rx="1.5" fill={m.color} />{/each}</svg>
      <span class="soft">{focused}</span>
    </div>
  {/if}
  {#if chips.length}<div class="chips">{#each chips as c}<span>{c}</span>{/each}</div>{/if}

  {#if flags.length}
    <div class="part" role="group" aria-label="Flagged this round">
      <h3>Flagged this round</h3>
      <ul>
        {#each flags as f (f.i)}
          <li><span class="grow">{f.label}</span>
            {#if f.undone}<span class="soft">Taken back</span>
            {:else if run.undosLeft > 0}<button type="button" class="rv-btn" onclick={() => run.undoFlag(f.i)}>That wasn't me</button>{/if}</li>
        {/each}
      </ul>
      {#if run.undosLeft === 0 && flags.some((f) => !f.undone)}<span class="soft">You've taken back 3 flags today, the most for one day.</span>{/if}
    </div>
  {/if}

  <div class="part">
    {#if run.outcome?.planKept}
      <p class="gold"><strong>Today's plan is done!</strong> +{run.outcome.planKept} Nectar{run.outcome.held ? " (held)" : ""}. Anything more is extra.</p>
    {:else if plan?.today.length}
      <h3>Today's plan · {plan.doneToday} of {plan.roundsToday}</h3>
      <ul>
        {#each plan.today as b (b.examId + b.kind)}
          <li><i style="background: {subjectColor(b.subject, subjects)}"></i><span class="grow" class:done={b.done >= b.rounds}>{b.subject}</span><span class="soft">{b.done} of {b.rounds}</span></li>
        {/each}
      </ul>
    {/if}
    <div class="day"><span class="soft">Today</span><span><strong>{minutes(today)}</strong> <span class="soft">of {minutes(goal)}</span></span></div>
    <div class="bar"><div style="width: {Math.min(100, (today / goal) * 100)}%"></div></div>
  </div>
  <p class="soft">{note}</p>
</section>

<style>
  .details { width: 340px; max-height: 100%; overflow-y: auto; padding: 18px 20px; border-radius: var(--r-panel); display: flex; flex-direction: column; gap: 14px; font-size: var(--fs-body); }
  header { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
  h2 { margin: 2px 0 0; display: flex; align-items: center; gap: 9px; font: 600 var(--fs-title) / 1.2 var(--font-display); font-variation-settings: "SOFT" 100; }
  .leaf { width: 13px; height: 13px; border-radius: 0 60% 60% 60%; transform: rotate(45deg); }
  p { margin: 0; line-height: 1.45; }
  .col, .part { display: flex; flex-direction: column; gap: 8px; }
  .part { padding-top: 14px; border-top: 1px solid var(--paper-edge); }
  svg { display: block; width: 100%; }
  .soft { color: var(--ink-soft); font-size: var(--fs-small); font-variant-numeric: tabular-nums; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .chips span { padding: 5px 12px; border-radius: var(--r-pill); background: rgba(241, 231, 210, 0.13); font-size: var(--fs-small); font-weight: 600; }
  ul { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 6px; }
  li { display: flex; align-items: center; gap: 8px; min-height: 26px; }
  li i { width: 8px; height: 8px; border-radius: 50%; flex: none; }
  .grow { flex: 1; min-width: 0; }
  .done { text-decoration: line-through; color: var(--ink-soft); }
  .gold { color: #f3d58a; }
  .day { display: flex; justify-content: space-between; }
  .bar { height: 6px; border-radius: 3px; background: rgba(241, 231, 210, 0.16); }
  .bar > div { height: 100%; border-radius: 3px; background: var(--leaf); }
</style>
