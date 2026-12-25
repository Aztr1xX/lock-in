<script lang="ts">
  // Settings, About: the licence, the pages with the small print, and the open-source software inside.
  import { leftWords, licence, online, openPage, TRIAL_DAYS, type Page } from "../lib/licence.svelte";
  import KeyForm from "../ui/KeyForm.svelte";
  import { say } from "../ui/say.svelte";

  const s = $derived(licence.s);
  let entering = $state(false), problem = $state("");
  const title = $derived(
    s.state === "licensed" ? (s.given ? "You have a licence" : "You've bought Study Shrub")
    : s.state === "trial" ? `Free trial: ${leftWords(s.left).toLowerCase()}`
    : s.state === "ended" ? (s.stopped ? "Your licence has ended" : "Your free trial is over")
    : "Your own copy");
  const text = $derived(
    s.state === "licensed" ? `Thank you! The same key works on all your own PCs. Its number is ${s.key}.`
    : s.state === "trial" ? `Everything is included for ${TRIAL_DAYS} days. After that, new rounds need a licence, and your garden and history stay open.`
    : s.state === "ended" ? "Your garden, history and exams stay open. New rounds need a licence."
    : "This is a test version, so it never asks for a licence.");
  const PAGES: [Page, string][] = [["privacy", "Privacy page"], ["terms", "Licence terms"], ["help", "Get help"]];
  const some = PAGES.some(([p]) => online(p));
  async function go(p: Page) { problem = (await openPage(p)) ?? ""; }
</script>

<div class="stack">
  <section class="card">
    <b>{title}</b><small>{text}</small>
    {#if s.state !== "licensed"}
      <div class="acts">
        {#if s.state !== "own" && online("buy")}<button type="button" class="chip-btn" onclick={() => go("buy")}>Get a licence</button>{/if}
        {#if !entering}<button type="button" class="ghost-btn" onclick={() => (entering = true)}>I have a key</button>{/if}
      </div>
      {#if entering}<KeyForm ondone={() => { entering = false; say("Thank you! Your licence is in."); }} />{/if}
    {/if}
  </section>
</div>
<div class="stack">
  <section class="card">
    <b>Your privacy</b>
    <small>Your garden, study history and settings stay on this PC. There's no account, no advertising and no tracking.</small>
    {#if some}<div class="acts">{#each PAGES as [p, name]}{#if online(p)}<button type="button" class="ghost-btn" onclick={() => go(p)}>{name}</button>{/if}{/each}</div>
    {:else}<small>The privacy page, licence terms and help go online together with the website.</small>{/if}
    {#if problem}<p role="alert">{problem}</p>{/if}
  </section>
  <section class="card">
    <b>Open-source software</b>
    <small>Study Shrub is built with the work of many people who share theirs freely.</small>
    <div class="acts"><button type="button" class="ghost-btn" onclick={() => (licence.notices = true)}>See who and their licences</button></div>
  </section>
</div>

<style>
  .stack { min-width: 0; }
  .card { display: flex; flex-direction: column; gap: 6px; padding: 14px 0; border-top: 1px solid rgba(241, 231, 210, 0.12); }
  .card > b { font-size: var(--fs-body); }
  small { display: block; font-size: var(--fs-small); line-height: 1.45; color: var(--ink-soft); }
  .acts { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 4px; }
  .acts:empty { display: none; }
  p { margin: 0; font: 600 var(--fs-small) var(--font-body); color: var(--warn-ink); }
</style>
