<script lang="ts">
  // Opens when someone starts a round after the free trial. It says what stays theirs before it says what
  // they need, and it can always be closed.
  import "../screens/HomeSiege.css";
  import { shrubAwake } from "../art/shrubert-home";
  import { store } from "../game/store.svelte";
  import { hm } from "../game/view";
  import { licence, online, openPage, refresh } from "../lib/licence.svelte";
  import { dialog } from "./dialog";
  import { riseIn } from "./motion";
  import { spoken } from "./say.svelte";
  import KeyForm from "./KeyForm.svelte";

  let { onclose }: { onclose: () => void } = $props();
  const s = $derived(licence.s);
  let thanks = $state(false), problem = $state(""), looking = $state(false);
  // what the week came to, said before what it takes to go on
  const mins = $derived(Math.round(store.game.totalMin)), plants = $derived(store.game.garden.length);
  const week = $derived(s.stopped || mins < 1 ? "" : `You've studied ${hm(mins)}${plants ? ` and grown ${plants} ${plants === 1 ? "plant" : "plants"}` : ""}.`);
  async function get() { problem = (await openPage("buy")) ?? ""; }
  async function again() { looking = true; await refresh(true); looking = false; }
</script>

<div class="veil"></div>
<div class="card" role="dialog" aria-modal="true" aria-labelledby="lc-title" aria-describedby="{week && !thanks ? 'lc-week ' : ''}lc-text" in:riseIn use:dialog={{ onescape: onclose }}>
  <svg class="shrub" viewBox="-12 -8 124 172" aria-hidden="true">{@html shrubAwake(thanks ? "sh-cheer" : "sh-idle", { hi: "#c4e08a", body: "#9bc65e", shade: "#739f45" })}</svg>
  {#if thanks}
    <h2 id="lc-title">Thank you!</h2>
    <p id="lc-text" use:spoken={"Thank you! Study Shrub is yours."}>Study Shrub is yours. Your garden is right where you left it.</p>
    <div class="row"><button type="button" class="main" data-autofocus onclick={onclose}>Back to studying</button></div>
  {:else}
    <h2 id="lc-title">{s.stopped ? "This licence has ended" : "Your free trial is over"}</h2>
    {#if week}<p id="lc-week" class="week">{week}</p>{/if}
    <p id="lc-text">{s.stopped ? "It was refunded or cancelled. " : ""}Your garden, history and exams are still yours, and you can open them any time. To start new rounds, you need a licence.</p>
    {#if online("buy")}<div class="row"><button type="button" class="main" data-autofocus onclick={get}>Get a licence</button><span>Opens in your browser</span></div>{/if}
    {#if problem}<p class="err" role="alert">{problem}</p>{/if}
    <KeyForm ondone={() => (thanks = true)} />
    {#if !s.checked}<p class="small">Is that too soon? Your PC's clock may be off. Connect to the internet and <button type="button" class="link" disabled={looking} onclick={again}>{looking ? "checking…" : "check again"}</button></p>{/if}
    <button type="button" class="ghost-btn later" onclick={onclose}>Not now</button>
  {/if}
</div>

<style>
  .veil { position: absolute; inset: 0; z-index: 60; background: rgba(20, 16, 10, 0.45); }
  .card { position: absolute; z-index: 61; left: 50%; top: 50%; translate: -50% -50%; width: 500px; box-sizing: border-box; padding: 24px 26px; border: 1px solid var(--paper-edge); border-radius: var(--r-panel); background: var(--grain), var(--bubble); color: var(--ink-on-panel); box-shadow: var(--paper-lift); font-family: var(--font-body); display: flex; flex-direction: column; gap: 14px; }
  .shrub { position: absolute; right: 24px; bottom: 100%; width: 92px; margin-bottom: -10px; overflow: visible; }
  h2 { margin: 0; font: 600 var(--fs-title)/1.2 var(--font-display); font-variation-settings: "SOFT" 100; }
  p { margin: 0; font-size: var(--fs-body); line-height: 1.5; }
  .week { font-size: var(--fs-lead); font-weight: 600; }
  .small, .row span { font-size: var(--fs-small); color: var(--ink-soft); }
  .err { color: var(--warn-ink); font-weight: 600; }
  .row { display: flex; align-items: center; gap: 12px; }
  .main { height: 44px; padding: 0 24px; border: 0; border-radius: 999px; background: var(--cta); color: #fbf4e4; box-shadow: 0 2px 0 var(--cta-shadow); font: 600 var(--fs-body) var(--font-body); cursor: pointer; }
  .main:hover { background: var(--cta-hi); }
  .link { padding: 0; border: 0; background: none; color: var(--ink-on-panel); font: 600 var(--fs-small) var(--font-body); text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
  .later { align-self: flex-start; }
  .main:focus-visible, .link:focus-visible { outline: 3px solid var(--focus); outline-offset: 3px; }
</style>
