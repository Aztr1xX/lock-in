<script lang="ts">
  // Settings > Focus screen: pick the scene and the timer, with the real round screen as the
  // preview, so what you see here is exactly what a round looks like. Everything saves as you pick.
  import type { Snippet } from "svelte";
  import type { Light } from "../ui/daylight";
  import { store, type Scene as SceneKey, type TimerStyle } from "../game/store.svelte";
  import { subjectColor } from "../game/content";
  import Scene from "../round/Scene.svelte";
  import { growStage } from "../game/engine";
  import RoundView from "../round/RoundView.svelte";
  import { SCENES, TIMERS, clock, type RoundActions, type RoundFace } from "../round/look";

  let { L, tabs }: { L: Light; tabs: Snippet } = $props();

  const st = $derived(store.data.settings);
  const scenes = Object.keys(SCENES) as SceneKey[];
  const timers = Object.keys(TIMERS) as TimerStyle[];

  // the preview: a round 8 min 45 s in, or a break just under way. Play runs a minute each second.
  let half = $state<"focus" | "break">("focus");
  let passed = $state(525);
  let playing = $state(false);
  let wide = $state(600);
  const total = $derived((half === "focus" ? st.roundMin : st.breakMin) * 60);
  function show(h: "focus" | "break") { half = h; playing = false; passed = h === "focus" ? Math.min(525, st.roundMin * 21) : st.breakMin * 21; }
  function play() {
    if (!playing && passed >= total) passed = 0;
    playing = !playing;
  }
  $effect(() => {
    if (!playing) return;
    const t = setInterval(() => { passed = Math.min(total, passed + 6); if (passed >= total) playing = false; }, 100);
    return () => clearInterval(t);
  });

  const secs = $derived(Math.max(0, total - passed));
  const R = $derived<RoundFace>({
    phase: half, now: store.now, timer: st.timer, numbers: st.numbers, shrubert: st.shrubert,
    subject: st.subject, subjectColor: subjectColor(st.subject, st.subjects),
    secs, left: secs / total, countUp: false, bell: null, keptFrom: 0, mayKeep: false, paused: false, away: false, toast: null, endedLine: "", camera: null, cameraFailed: false,
    breakPassed: passed, extended: false, breakLabel: `Break until ${clock(store.now + secs * 1000)}`,
    nextRound: 2, nextSubject: st.subject, nextColor: subjectColor(st.subject, st.subjects), subjects: [],
    result: { grade: "Clean round", color: "#9DBB6A", parts: ["+100 XP"], flagged: 0 }, ending: null,
  });
  const gw = $derived(store.game.growing);
  const sprout = $derived(gw ? { species: gw.species, stage: Math.max(1, growStage(gw.grown, gw.need)) } : null);
  // the preview can't be pressed
  const nothing = () => {};
  const A: RoundActions = { togglePause: nothing, keepGoing: nothing, takeBreak: nothing, endEarly: nothing, dismissToast: nothing, setView: nothing, setFloating: nothing, resetPosture: nothing, startNext: nothing, extend: nothing, pickSubject: nothing, leave: nothing, endingDone: nothing };
</script>

{#snippet icon(k: TimerStyle)}
  <svg aria-hidden="true" width="28" height="28" viewBox="0 0 28 28">
    {#if k === "stem"}<path d="M3 18 C9 15 15 21 25 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" /><path d="M12 17 C13 12 17 10 20 11 C19 14 16 17 12 17 Z" fill="currentColor" />
    {:else if k === "blocks"}<g fill="currentColor"><rect x="1" y="11" width="4.6" height="6" rx="2.3" /><rect x="6.6" y="11" width="4.6" height="6" rx="2.3" /><rect x="12.2" y="11" width="4.6" height="6" rx="2.3" /></g><g fill="none" stroke="currentColor" stroke-width="1.2"><rect x="17.8" y="11.4" width="4.2" height="5.2" rx="2.1" /><rect x="23.2" y="11.4" width="4" height="5.2" rx="2" /></g>
    {:else if k === "disc"}<circle cx="14" cy="14" r="10" fill="none" stroke="currentColor" stroke-width="1.6" /><path d="M14 14 L14 5 A9 9 0 1 1 5 14 Z" fill="currentColor" />
    {:else if k === "ring"}<circle cx="14" cy="14" r="10" fill="none" stroke="currentColor" stroke-opacity="0.35" stroke-width="3" /><path d="M14 4 A10 10 0 1 1 4 14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" />
    {:else if k === "sun"}<path d="M3 22 A11 9 0 0 1 25 22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="1.5 3" stroke-linecap="round" /><circle cx="9" cy="14" r="3.6" fill="currentColor" />
    {:else if k === "bar"}<rect x="2" y="11" width="24" height="7" rx="3.5" fill="none" stroke="currentColor" stroke-width="1.4" /><rect x="2" y="11" width="15" height="7" rx="3.5" fill="currentColor" />
    {:else}<text x="14" y="18" text-anchor="middle" font-family="Fraunces, Georgia, serif" font-weight="700" font-size="11" fill="currentColor">1:23</text>{/if}
  </svg>
{/snippet}
{#snippet toggle(on: boolean, name: string, note: string, onclick: () => void)}
  <button type="button" class="opt sw" role="switch" aria-checked={on} {onclick}><span><b>{name}</b><small>{note}</small></span><i class:on aria-hidden="true"></i></button>
{/snippet}

<section class="sheet picks" aria-label="Focus screen">
  {@render tabs()}
  <h1>Focus screen</h1>
  <p class="note">How your rounds and breaks look. Changes save as you go.</p>
  <h2 id="fs-scene">Scene</h2>
  <div class="scenes" role="group" aria-labelledby="fs-scene">
    {#each scenes as k (k)}
      <button type="button" class="opt scene" aria-pressed={st.scene === k} onclick={() => store.setSettings({ scene: k })}>
        <span class="thumb" aria-hidden="true"><span><Scene scene={k} {L} width={1280} height={800} /></span></span>
        <span class="name">{SCENES[k].name}{#if st.scene === k}<svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16"><circle cx="8" cy="8" r="8" fill="#9DBB6A" /><path d="M4.5 8.2 L7 10.6 L11.5 5.6" fill="none" stroke="#2A2620" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>{/if}</span>
      </button>
    {/each}
  </div>
  <h2 id="fs-timer">Timer</h2>
  <div class="timers" role="group" aria-labelledby="fs-timer">
    {#each timers as k (k)}<button type="button" class="opt timer" aria-pressed={st.timer === k} onclick={() => store.setSettings({ timer: k })}>{@render icon(k)}{TIMERS[k].name}</button>{/each}
  </div>
  {@render toggle(st.numbers, "Show the numbers", "Turn off to see only the shape. Some people find a countdown stressful.", () => store.setSettings({ numbers: !st.numbers }))}
  {@render toggle(st.shrubert, "Shrubert", "Turn off if a face distracts you. Shrubert still cheers on Home.", () => store.setSettings({ shrubert: !st.shrubert }))}
</section>

<div class="right">
<section class="sheet" aria-label="Preview">
  <div class="bar">
    <h2>Preview</h2>
    <div class="halves" role="group" aria-label="Preview which part">
      <button type="button" aria-pressed={half === "focus"} onclick={() => show("focus")}>Focus</button>
      <button type="button" aria-pressed={half === "break"} onclick={() => show("break")}>Break</button>
    </div>
    <button type="button" class="play" onclick={play}>{playing ? "Stop" : "Play at 60x"}</button>
  </div>
  <div class="stage" bind:clientWidth={wide}><div style="transform: scale({wide / 1280})"><RoundView {R} {A} {sprout} scene={st.scene} {L} width={1280} height={800} preview /></div></div>
  <p class="note">{TIMERS[st.timer].note}</p>
</section>

<section class="sheet" aria-labelledby="fs-all">
  <h2 id="fs-all">The whole app</h2>
  <div class="two">
    {@render toggle(st.bigText, "Bigger text", "Larger words on every screen. Ctrl and + zooms in on everything.", () => store.setSettings({ bigText: !st.bigText }))}
    {@render toggle(st.tabNames, "Names under the tabs", "Shown all the time.", () => store.setSettings({ tabNames: !st.tabNames }))}
  </div>
</section>
</div>

<style>
  .sheet { box-sizing: border-box; display: flex; flex-direction: column; padding: 16px 22px 20px; border: 1px solid var(--paper-edge); border-radius: 22px; background: var(--grain), var(--paper-panel); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); box-shadow: var(--paper-lift); color: var(--ink-on-panel); font: 500 var(--fs-body) var(--font-body); }
  .picks { position: absolute; top: 88px; left: 28px; width: 572px; max-height: calc(100% - 104px); overflow-y: auto; }
  .right { position: absolute; top: 88px; left: 616px; right: 28px; max-width: 640px; max-height: calc(100% - 104px); overflow-y: auto; display: flex; flex-direction: column; gap: 14px; border-radius: 22px; }
  .right .sheet { flex: none; padding: 14px 19px 16px; gap: 12px; }
  .right h2 { margin: 0; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .two .sw + .sw { margin-top: 0; }
  h1 { margin: 0; font: 600 var(--fs-display) var(--font-display); font-variation-settings: "SOFT" 100; }
  h2 { margin: 16px 0 8px; font: 700 var(--fs-small) var(--font-body); color: var(--ink-soft); }
  .note { margin: 0; color: var(--ink-soft); }
  button { font: 600 var(--fs-body) var(--font-body); color: inherit; cursor: pointer; }
  button:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }

  .opt { border: 1px solid var(--paper-edge); border-radius: 14px; background: rgba(12, 10, 8, 0.2); text-align: left; }
  .opt:hover { background-color: rgba(12, 10, 8, 0.32); }
  .opt[aria-pressed="true"] { box-shadow: 0 0 0 2px var(--leaf); }
  .scenes { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
  .scene { padding: 6px; }
  .thumb { position: relative; display: block; height: 72px; border-radius: 9px; overflow: hidden; }
  .thumb > span { position: absolute; left: 50%; bottom: 0; width: 1280px; height: 800px; margin-left: -640px; transform: scale(0.091); transform-origin: 50% 100%; }
  .name { display: flex; align-items: center; justify-content: space-between; height: 28px; padding: 2px 4px 0; font-size: var(--fs-body); }
  .timers { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 14px; }
  .timer { display: flex; align-items: center; gap: 10px; height: 46px; padding: 0 12px 0 10px; font-size: var(--fs-body); }
  :global(:root[data-big-text]) .timer { gap: 8px; padding: 0 6px 0 8px; white-space: nowrap; }
  .timer[aria-pressed="true"] { background: var(--chip); color: var(--chip-ink); }
  .timer svg { flex: none; }
  .sw { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 10px 14px; }
  .sw + :global(.sw) { margin-top: 8px; }
  .sw b { font-weight: 600; }
  .sw small { display: block; font: 500 var(--fs-small) var(--font-body); color: var(--ink-soft); }
  .sw i { flex: none; position: relative; width: 40px; height: 24px; border-radius: 999px; background: #8f846e; transition: background-color var(--t-quick); }
  .sw i::after { content: ""; position: absolute; left: 3px; top: 3px; width: 18px; height: 18px; border-radius: 50%; background: #f6eedc; transition: transform 140ms; }
  .sw i.on { background: #6e8e48; }
  .sw i.on::after { transform: translateX(16px); }

  .bar { display: flex; align-items: center; gap: 8px; }
  .bar h2 { margin: 0 auto 0 0; }
  .halves { display: flex; padding: 4px; border-radius: 999px; background: rgba(12, 10, 8, 0.26); }
  .halves button { height: 34px; padding: 0 16px; border: 0; border-radius: 999px; background: transparent; }
  .halves button[aria-pressed="true"] { background: var(--chip); color: var(--chip-ink); }
  .play { height: 42px; min-width: 118px; padding: 0 15px; border: 1px solid rgba(241, 231, 210, 0.35); border-radius: 999px; background: transparent; }
  .play:hover { background: var(--hover-on-panel); }
  .stage { position: relative; aspect-ratio: 1280 / 800; border-radius: 16px; overflow: hidden; }
  .stage > div { position: absolute; left: 0; top: 0; width: 1280px; height: 800px; transform-origin: 0 0; }
  @media (prefers-reduced-motion: reduce) { .sw i, .sw i::after { transition: none; } }
</style>
