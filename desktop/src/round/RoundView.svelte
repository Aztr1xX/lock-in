<script lang="ts">
  // The round screen: the timer, its buttons and its cards, over whichever scene you picked. This
  // is the only copy. A scene (look.ts) chooses the background and where things sit, nothing else.
  import type { Snippet } from "svelte";
  import { mix, type Light } from "../ui/daylight";
  import { plantLight, potted } from "./scenes/room";
  import Scene from "./Scene.svelte";
  import Shrub from "./Shrub.svelte";
  import Timer from "./Timer.svelte";
  import CameraCard from "./CameraCard.svelte";
  import HoldToEnd from "./HoldToEnd.svelte";
  import Ending from "./Ending.svelte";
  import SubjectList from "../ui/SubjectList.svelte";
  import { SCENES, clock, mmss, spoken, type Mood, type RoundActions, type RoundFace, type SceneKey, type Sprout } from "./look";

  let { R, A, scene, L, width, height, preview = false, hop = false, sprout = null, ask, news, details }:
    { R: RoundFace; A: RoundActions; scene: SceneKey; L: Light; width: number; height: number;
      /** A picture of the screen for Settings: nothing on it can be pressed. */
      preview?: boolean;
      /** Shrubert was standing on Home a moment ago, so he hops over from there. */
      hop?: boolean;
      /** The plant you're growing. */
      sprout?: Sprout | null;
      /** A question about the round, on the break's result card. */
      ask?: Snippet;
      /** The break's cards: what else the round brought. */
      news?: Snippet;
      details?: Snippet<[() => void]> } = $props();

  const S = $derived(SCENES[scene]);
  // the same pot it has on Home
  const pot = $derived(S.pot && sprout ? potted({ ...S.pot, w: 58, h: 118, colour: "#b05f42" }, sprout, (c) => mix(c, L.near, L.stars * 0.35), plantLight(L), sprout.stage) : "");
  /** Where your plant stands in this scene, for the end of a round. */
  const spot = $derived(sprout ? S.pot ?? S.inRoom : undefined);
  const TWINKLES = [[-50, -66, 1], [40, -88, 1.2], [58, -30, 0.8], [-60, -22, 0.7]];
  const focus = $derived(R.phase === "focus");
  const onBreak = $derived(R.phase === "break");
  const held = $derived(R.away ? "away" : R.paused ? "paused" : "");
  const mood = $derived<Mood>(
    focus ? (held ? "idle" : R.toast?.kind === "phone" ? "nudge" : "focus")
    : R.ending ? "cheer" : "idle");

  // the last moments: a round's last minute, a break's last 30 seconds
  const atBell = $derived(R.bell !== null);
  const ending = $derived(focus ? !R.countUp && !atBell && R.secs <= 60 : onBreak && R.secs <= 30);
  const over = $derived(onBreak && R.secs <= 0);
  const said = $derived(`${spoken(R.secs)} ${onBreak ? "left in your break" : R.countUp ? "focused" : "left in this round"}`);

  // a timer that sits right on the sky is written in ink by day and in cream by night
  const dark = $derived(!!S.onSky && L.paleSky);

  // the nook's right curtain ends at x 748 of the 1280 x 800 scene; its wall starts just past it
  const wall = $derived.by(() => { const k = Math.max(width / 1280, height / 800); return Math.round((width - 1280 * k) / 2 + 784 * k); });
  // the disc sits beside its numbers, 480 wide in all: on a narrow window the nook's wall has less room than that
  const size = $derived(scene === "nook" && R.timer === "disc" ? Math.min(S.size, (width - wall - 28) / 480) : S.size);

  // on a break the cards have a side of their own, as wide as they can be without reaching the timer
  // in the middle (at most 236 px to either side of it)
  const side = $derived(Math.min(340, Math.round(width / 2 - 28 - 14 - 236)));

  // when the round starts, ends or turns into a break, the button you were on is gone. The keyboard
  // carries on from the middle of the screen: the next Tab is its first button
  let middle = $state<HTMLElement>(), card = $state<HTMLElement>();
  const phase = $derived(atBell ? "bell" : R.phase); // R is new every second, this only when it changes
  $effect(() => {
    void phase;
    const to = middle ?? card, at = document.activeElement;
    if (!preview && to && (!at || at === document.body || !at.isConnected || at.closest("[inert]"))) to.focus({ preventScroll: true });
  });

  let open = $state(false);
  let opener = $state<HTMLButtonElement>();
  let picking = $state(false); // the list of subjects for the next round
  $effect(() => { if (!onBreak) open = picking = false; });
  function shut() { open = false; opener?.focus({ preventScroll: true }); }
  const day = $derived(new Date(R.now).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }));
</script>

<svelte:window onkeydown={(e) => { if (open && !picking && !e.defaultPrevented && e.key === "Escape") { e.preventDefault(); shut(); } }} />

{#snippet time()}
  <Timer kind={R.timer} text={mmss(R.secs)} label={said} left={R.left} numbers={R.numbers} {size} align={S.align} {dark} tone={ending ? "warn" : onBreak ? "break" : "focus"} />
{/snippet}
{#snippet tags()}
  <div class="row">
    {#if onBreak}
      <span class="tag rd-ink"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M2.5 6 H11 V10 A3.5 3.5 0 0 1 7.5 13.5 H6 A3.5 3.5 0 0 1 2.5 10 Z M11 7 H12.2 A1.6 1.6 0 0 1 12.2 10.2 H11 M5.5 1.8 C5 3 6 3.4 5.5 4.6 M8.5 1.8 C8 3 9 3.4 8.5 4.6" /></svg>{over ? "Break's over" : R.breakLabel}</span>
    {:else}
      <span class="tag rd-ink"><i style="background: {R.subjectColor}"></i>{R.subject}</span>
      {#if S.align === "center"}<span class="tag at rd-ink"><strong>{clock(R.now)}</strong>{day}</span>{/if}
      {#if held}<span class="tag note">{held === "away" ? "Away: clock stopped" : "Paused"}</span>{/if}
      {#if ending}<span class="tag warn">Last minute</span>{/if}
      {#if atBell}<span class="tag warn">Time's up</span>{/if}
      {#if R.keptFrom}<span class="tag rd-ink">{R.keptFrom} min done, still going</span>{/if}
    {/if}
  </div>
{/snippet}

<div class="rv sc-{scene} {S.align}" style="--wall: {wall}px; --side: {side}px{dark ? "" : "; --sky-ink: #fbf4e4; --halo: 24 18 12"}{S.onSky ? "" : "; --sky-ink-base: #fbf4e4; --halo-base: 24 18 12; --halo-k: 0; --halo-k-base: 0"}" inert={preview}>
  <Scene {scene} {L} {width} {height} {sprout} />
  <svg class="scene" aria-hidden="true" viewBox="0 0 1280 800" preserveAspectRatio="xMidYMax slice">
    {#if R.ending && spot}
      <!-- the round's growth lands on the plant itself: it hops and catches the light -->
      <defs><radialGradient id="cele-g"><stop offset="0" stop-color="#F6E3A0" stop-opacity="0.75" /><stop offset="1" stop-color="#F6E3A0" stop-opacity="0" /></radialGradient></defs>
      <circle class="shineup" cx={spot.x} cy={spot.y - 48} r="84" fill="url(#cele-g)" />
      <g class="potgrow" style="transform-origin: {spot.x}px {spot.y}px">{@html pot}</g>
      {#each TWINKLES as [x, y, k], i}<path class="twink" style="animation-delay: {1500 + i * 130}ms" transform="translate({spot.x + x} {spot.y + y}) scale({k})" d="M0 -11 Q1.800 -1.800 11 0 Q1.800 1.800 0 11 Q-1.800 1.800 -11 0 Q-1.800 -1.800 0 -11 Z" fill="#F2D27A" stroke="#2A2418" stroke-width="1.800" stroke-linejoin="round" />{/each}
    {:else}{@html pot}{/if}
    {#if R.shrubert}<g class="spot" class:hop={hop && S.meadow} style="transform: translate({S.shrub.x}px, {S.shrub.y}px) scale({S.shrub.s})"><g class={R.ending ? "lively" : "rshr"}>{#key mood}<Shrub {mood} {L} />{/key}</g></g>{/if}
  </svg>


  {#if R.ending}<div class="col"><Ending E={R.ending} inplace={!!spot} {dark} align={S.align} ondone={() => A.endingDone()} /></div>{/if}

  {#if focus || onBreak}
    <main class="col" aria-label={focus ? "Round" : "Break"} class:rest={onBreak && !preview} class:over={picking} bind:this={middle} tabindex="-1">
      {#if S.align === "center" || onBreak}{@render tags()}{:else}<p class="line rd-ink"><strong>{clock(R.now)}</strong> · {day}</p>{/if}
      {@render time()}
      {#if focus}
        {#if S.align === "left"}{@render tags()}{/if}
        {#if atBell}
        <div class="row">
          <button type="button" class="rv-btn glass big main" onclick={() => A.takeBreak()}>Take your break</button>
          <button type="button" class="rv-btn glass big" onclick={() => A.keepGoing()}>Keep going</button>
        </div>
        <p class="tag wait rd-ink">Your break starts in {R.bell} s</p>
        {:else}
        <div class="row">
          <button type="button" class="rv-btn glass" class:main={R.paused} onclick={() => A.togglePause()}>
            <svg aria-hidden="true" width="12" height="12" viewBox="0 0 14 14" fill="currentColor">{#if R.paused}<path d="M3.5 2 L12 7 L3.5 12 Z" />{:else}<rect x="2.5" y="2" width="3.4" height="10" rx="1.2" /><rect x="8.1" y="2" width="3.4" height="10" rx="1.2" />{/if}</svg>{R.paused ? "Resume" : "Pause"}</button>
          <HoldToEnd label={R.countUp ? "Hold to finish" : "Hold to end"} onend={() => A.endEarly()} />
          {#if R.mayKeep}<button type="button" class="rv-btn glass" onclick={() => A.keepGoing()}>Keep going after this</button>{/if}
        </div>
        {/if}
        {#if R.toast}<div class="card toast rv-in"><span>{R.toast.text}</span><button type="button" class="rv-btn main" onclick={() => A.dismissToast()}>{R.toast.kind === "phone" ? "I'm back" : "OK"}</button></div>{/if}
      {:else}
        <!-- a break is three things: the clock, one line about the round, and what's next -->
        <div class="card result">
          <div class="line1"><p><i class="leaf" style="background: {R.result.color}"></i><span class="said"><span><strong>{R.result.grade}</strong>{#each R.result.parts as part}<span class="part"><span class="dot">·</span> {part}</span>{/each}</span></span></p>
            <button type="button" class="rv-btn" bind:this={opener} aria-expanded={open} aria-controls="round-details" onclick={() => (open ? shut() : (open = true))}>{R.result.flagged ? `Details, ${R.result.flagged} flagged` : "Details"}</button></div>
          {@render ask?.()}
        </div>
        <div class="row next">
          <button type="button" class="rv-btn glass big main" onclick={() => A.startNext()}>Start round {R.nextRound}</button>
          {#if ending && !R.extended}<button type="button" class="rv-btn glass big" onclick={() => A.extend()}>2 more minutes</button>{/if}
          <span class="up">
            <button type="button" class="rv-btn glass big" onclick={() => (picking = !picking)} aria-label="Next: {R.nextSubject}. Change the next subject" aria-haspopup="dialog" aria-expanded={picking}><i style="background: {R.nextColor}"></i><span class="nx">Next: {R.nextSubject}</span></button>
            {#if picking}<SubjectList rows={R.subjects} value={R.nextSubject} label="Next subject" onpick={(name) => { A.pickSubject(name); picking = false; }} onclose={() => (picking = false)} />{/if}
          </span>
          <button type="button" class="rv-btn glass big" onclick={() => A.leave()}>Finish</button>
        </div>
      {/if}
    </main>
  {/if}

  {#if focus}
    <div class="dock">
      {#if R.camera}<div class="cam"><CameraCard cam={R.camera} {A} {held} /></div>
      {:else if R.cameraFailed}<p class="card cam-off">The camera couldn't start. Timer only this round.</p>{/if}
    </div>
  {/if}
  {#if onBreak}<div class="side">{#if open}{@render details?.(shut)}{:else}{@render news?.()}{/if}</div>{/if}

  {#if R.phase === "ended"}
    <div class="card ended rv-in" role="group" aria-labelledby="ended-h" aria-describedby="ended-p" bind:this={card} tabindex="-1">
      <h2 id="ended-h">Round ended early</h2>
      <p id="ended-p">{R.endedLine}</p>
      <button type="button" class="rv-btn main big" onclick={() => A.leave()}>Back to the garden</button>
    </div>
  {/if}
</div>

<style>
  .rv { position: absolute; inset: 0; overflow: hidden; color: var(--ink-on-panel); font: 500 var(--fs-body) var(--font-body); }
  .scene { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }

  /* the one card and the one button, used by every part of the screen */
  .rv :global(.card) { background: var(--paper-panel); }
  .rv :global(h3), .rv :global(.eyebrow) { margin: 0; font: 700 var(--fs-small) var(--font-body); color: var(--ink-soft); }
  .rv :global(.rv-btn) { display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 34px; padding: 0 13px; border: 1px solid rgba(241, 231, 210, 0.3); border-radius: var(--r-pill); background-color: transparent; color: var(--ink-on-panel); font: 600 var(--fs-small) var(--font-body); white-space: nowrap; cursor: pointer; transition: background-color var(--t-quick), transform 120ms; }
  .rv :global(.rv-btn:hover) { background-image: linear-gradient(var(--hover-on-panel), var(--hover-on-panel)); }
  .rv :global(.rv-btn:active) { transform: translateY(1px); }
  .rv :global(.rv-btn:disabled) { opacity: 0.55; cursor: default; }
  .rv :global(.rv-btn:focus-visible) { outline: 3px solid var(--focus); outline-offset: 2px; }
  .rv :global(.rv-btn.glass:focus-visible) { outline-color: var(--focus-sky); }
  .sc-nook { --focus-sky: var(--focus); } /* its buttons are on a dark wall */
  /* on the garden itself: the words and no more, with a soft patch under the pointer */
  .rv :global(.rv-btn.glass) { height: 40px; padding: 0 14px; font-size: var(--fs-body); border-color: transparent; color: var(--sky-ink); text-shadow: 0 1px 2px rgb(var(--halo) / 0.45), 0 0 6px rgb(var(--halo) / 0.35), 0 0 18px rgb(var(--halo) / 0.32), 0 0 4px rgb(var(--halo, 24 18 12) / calc(var(--halo-k, 0) * 0.5)), 0 0 10px rgb(var(--halo, 24 18 12) / calc(var(--halo-k, 0) * 0.45)); }
  .rv :global(.rv-btn.glass:not(.main):hover), .rv :global(.rv-btn.glass[aria-expanded="true"]) { background-image: none; background-color: rgb(var(--halo) / 0.28); }
  .row:has(> .rv-btn), .left .row { --sky-ink: var(--sky-ink-base); --halo: var(--halo-base); --halo-k: var(--halo-k-base); }
  .sc-sky .row { --sky-ink: var(--sky-ink-low); --halo: var(--halo-low); --halo-k: var(--halo-k-low); } /* no hills behind these */
  .rv :global(.rv-btn.big) { height: 44px; padding: 0 18px; font-size: var(--fs-body); }
  /* these come low enough to stand on trees and hills, where bare words get lost */
  .rv :global(.rv-btn.glass.big:not(.main)) { background-color: var(--paper-panel); color: var(--ink-on-panel); text-shadow: none; }
  .rv :global(.rv-btn.glass.big:not(.main):hover), .rv :global(.rv-btn.glass.big[aria-expanded="true"]) { background-color: var(--paper-panel); background-image: linear-gradient(var(--hover-on-panel), var(--hover-on-panel)); }
  .rv :global(.rv-btn.main) { background-color: var(--cta); border-color: transparent; color: #fbf4e4; text-shadow: none; }
  .rv :global(.rv-in) { animation: rv-in 260ms ease-out; }
  @keyframes rv-in { from { opacity: 0; transform: translateY(8px); } }

  .col { position: absolute; z-index: 1; top: 100px; left: 0; right: 0; display: flex; flex-direction: column; align-items: center; gap: 14px; pointer-events: none; }
  .col.over { z-index: 4; } /* the list of subjects lies over the cards beside it */
  main:focus, .ended:focus { outline: none; }
  main > :global(*) { pointer-events: auto; }
  .rest { animation: rv-fade 320ms ease-out; }
  @keyframes rv-fade { from { opacity: 0; } }
  .left .col { align-items: flex-start; }
  .sc-sky .col { left: 72px; right: 360px; top: 110px; }
  .sc-nook .col { left: var(--wall); right: 28px; top: 84px; }
  /* the timer never moves: on a break it's the lines under it that keep clear of the cards beside them */
  .center .result, .center .next { max-width: calc(100% - 2 * (28px + var(--side) + 14px)); }
  .row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  .center .row { justify-content: center; }
  .line { margin: 0; min-height: 34px; display: flex; align-items: center; gap: 6px; }
  .line strong { font: 600 var(--fs-title) var(--font-display); font-variant-numeric: lining-nums tabular-nums; }
  p.tag { margin: 0; gap: 6px; }
  .tag { display: inline-flex; align-items: center; gap: 8px; height: 34px; padding: 0 8px; font-weight: 600; font-size: var(--fs-lead); }
  .left .tag:not(.note, .warn) { padding-left: 0; }
  .left .row > .rv-btn.glass:first-child:not(.main, .big) { margin-left: -14px; } /* its words line up with the timer */
  .tag.at { gap: 8px; font-weight: 500; font-variant-numeric: lining-nums tabular-nums; }
  .tag.at strong { font-weight: 700; }
  .tag.note, .tag.warn { padding: 0 14px; border-radius: var(--r-pill); font-size: var(--fs-body); }
  .tag.note { background: var(--chip); color: var(--chip-ink); }
  .wait { font-variant-numeric: tabular-nums; }
  .tag.warn { background: var(--chip); color: var(--chip-ink); }
  i { flex: none; width: 10px; height: 10px; border-radius: 50%; }
  i.leaf { width: 12px; height: 12px; border-radius: 0 60% 60% 60%; transform: rotate(45deg); }
  .toast { display: flex; align-items: center; gap: 12px; max-width: 100%; padding: 8px 8px 8px 18px; border-radius: var(--r-panel); }

  .result { box-sizing: border-box; display: flex; flex-direction: column; gap: 8px; max-width: 100%; padding: 7px 8px 7px 18px; border-radius: var(--r-panel); }
  .line1 { display: flex; align-items: center; gap: 14px; }
  .line1 p { margin: 0; display: flex; align-items: center; gap: 10px; line-height: 1.4; }
  .line1 strong { font-weight: 700; }
  /* the dots hang in the space before each part, which is cut off at the start of a line: when the line
     wraps, no dot is left over at either end */
  .said { min-width: 0; overflow: hidden; }
  .said > span { display: flex; flex-wrap: wrap; margin-left: -13px; }
  .said strong, .part { position: relative; padding-left: 13px; }
  .part { color: var(--ink-soft); }
  .dot { position: absolute; left: 0; width: 13px; text-align: center; }
  .next { margin-top: 4px; }
  .rv .next :global(.rv-btn.big) { padding: 0 13px; } /* so Finish stays on the line once "2 more minutes" joins */
  @media (min-width: 1200px) { .center .next { flex-wrap: nowrap; gap: 6px; max-width: calc(100% - 2 * (28px + var(--side) + 4px)); } .up > .rv-btn { min-width: 0; } }
  .up { position: relative; min-width: 0; }
  .up > .rv-btn { max-width: 100%; }
  .nx { max-width: 200px; overflow: hidden; text-overflow: ellipsis; }

  /* the camera: each scene keeps it clear of its own timer */
  .dock { position: absolute; z-index: 2; inset: 96px 28px 24px; pointer-events: none; display: flex; flex-direction: column; gap: 12px; }
  .dock > :global(*) { pointer-events: auto; }
  .cam { min-height: 0; display: flex; flex-direction: column; justify-content: flex-end; gap: 10px; }
  .cam-off { margin: 0; width: 280px; padding: 10px 14px; border-radius: 16px; font-size: var(--fs-small); }
  .sc-garden .cam, .sc-garden .cam-off, .sc-nook .cam, .sc-nook .cam-off { position: absolute; right: 0; bottom: 0; max-height: 100%; }
  .sc-greenhouse .cam, .sc-greenhouse .cam-off { margin-top: auto; }
  .sc-sky .dock { align-items: flex-end; flex-direction: column-reverse; justify-content: flex-end; }
  .sc-sky .cam { flex-direction: column-reverse; }
  .sc-nook .dock { justify-content: flex-end; }
  .sc-nook .cam { flex-direction: row; align-items: flex-end; }

  .side { position: absolute; z-index: 3; top: 96px; bottom: 24px; right: 28px; display: flex; align-items: flex-start; pointer-events: none; }
  .side > :global(*) { pointer-events: auto; }
  .side > :global(.details) { box-sizing: border-box; width: var(--side); }
  .sc-sky .side > :global(.details), .sc-nook .side > :global(.details) { width: 340px; }
  .sc-nook .side, .sc-greenhouse .side { right: auto; left: 28px; }

  .ended { position: absolute; z-index: 2; left: 50%; top: 170px; translate: -50% 0; width: 420px; padding: 24px 26px; border-radius: var(--r-panel); display: flex; flex-direction: column; align-items: flex-start; gap: 12px; }
  .ended h2 { margin: 0; font: 600 var(--fs-title) var(--font-display); }
  .ended p { margin: 0; line-height: 1.45; color: var(--ink-soft); }
  /* from his spot on Home to his spot here, in three hops while Home fades */
  .spot.hop { animation: spot 840ms 280ms linear backwards; }
  .spot.hop > g { animation: hop 280ms 280ms 3; }
  @keyframes spot { from { transform: translate(520px, 600px) scale(0.68); } }
  @keyframes hop { 0%, 100% { transform: none; animation-timing-function: cubic-bezier(0.2, 0.6, 0.4, 1); } 50% { transform: translateY(-40px); animation-timing-function: cubic-bezier(0.6, 0, 0.8, 0.4); } }
  .potgrow { animation: potgrow 760ms 1450ms both; }
  @keyframes potgrow { 0%, 100% { transform: none; } 16% { transform: scale(1.08, 0.88); } 44% { transform: translateY(-15px) scale(0.95, 1.1); } 70% { transform: scale(1.07, 0.93); } 86% { transform: scale(0.99, 1.02); } }
  .shineup { opacity: 0; animation: shineup 2200ms 1300ms ease-out both; }
  @keyframes shineup { 0% { opacity: 0; } 25%, 60% { opacity: 1; } 100% { opacity: 0.35; } }
  .twink { opacity: 0; animation: twink 900ms ease-out both; }
  @keyframes twink { 0% { opacity: 0; } 30%, 60% { opacity: 1; } 100% { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .potgrow, .shineup, .twink { animation: none; } .spot.hop, .spot.hop > g, .rest { animation: none; } .rv :global(.rv-in) { animation: none; } .rv :global(.rv-btn) { transition: none; } }
</style>
