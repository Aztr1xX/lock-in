<script lang="ts">
  // The save couldn't be opened. Says so, and offers the ways back, best first. Nothing is written
  // until one is picked, and the file that wouldn't open is kept either way.
  import { onMount } from "svelte";
  import { store } from "../game/store.svelte";
  import type { SaveData } from "../game/save";
  import type { Copy } from "../game/disk";
  import { updater, installUpdate, checkNow } from "../lib/updater.svelte";
  import { saveInfo, when, said } from "../lib/saveInfo";

  const why = store.broken;
  const TEXT = {
    damaged: ["Your saved garden didn't open", "The file is damaged, maybe because the PC lost power while it was being written. It hasn't been changed or deleted."],
    missing: ["Your saved garden is missing", "The file isn't where it should be, but Study Shrub has been used on this PC before."],
    locked: ["Your saved garden is busy", "Windows wouldn't let Study Shrub read it just now. Another program, like an antivirus, may be using it. Trying again usually works."],
    key: ["This Windows account can't open your garden", "The save is locked to the Windows account that made it. If you have another account on this PC, open Study Shrub there. A backup file works on any account."],
    newer: ["This garden is from a newer Study Shrub", "Update the app and it will open as normal."],
  } as const;
  const [title, text] = TEXT[why ?? "damaged"];
  const KIND: Record<Copy["kind"], string> = { last: "The save just before", daily: "Daily backup", original: "From before the last big update", replaced: "Kept when you restored a backup" };

  let copies = $state.raw<(Copy & { save: SaveData })[] | null>(null);
  let busy = $state(false), error = $state("");
  let asking = $state<"" | "file" | "fresh">("");
  let password = $state("");
  let fromFile = $state.raw<SaveData | null>(null);
  onMount(async () => { copies = why === "locked" || why === "key" ? [] : await store.copies().catch(() => []); });

  async function go(f: () => Promise<unknown>) {
    busy = true; error = "";
    try { await f(); } catch (e) { error = said(e); }
    busy = false;
  }
  const best = $derived(copies?.[0]);
</script>

<main class="wrap">
  <section class="ui-glass card" aria-labelledby="rec-title">
    <h1 id="rec-title">{title}</h1>
    <p>{text}</p>

    {#if why === "newer"}
      {#if updater.s.kind === "ready"}<button type="button" class="main" onclick={installUpdate}>Restart to update</button>
      {:else}<button type="button" class="main" disabled={updater.s.kind === "checking" || updater.s.kind === "downloading"} onclick={checkNow}>{updater.s.kind === "checking" ? "Checking…" : updater.s.kind === "downloading" ? "Downloading the update…" : "Check for updates"}</button>{/if}
    {:else if why === "locked"}
      <button type="button" class="main" disabled={busy} onclick={() => go(() => store.load())}>Try again</button>
    {:else if copies === null}
      <p class="soft" role="status">Looking for backups…</p>
    {:else if best}
      <div class="best">
        <span><b>{saveInfo(best.save).what}</b><small>{KIND[best.kind]} · {when(best.at)}</small></span>
        <button type="button" class="main" disabled={busy} onclick={() => go(() => store.restore(best.save))}>Open this one</button>
      </div>
      {#if copies.length > 1}
        <details><summary>{copies.length - 1} older {copies.length === 2 ? "copy" : "copies"}</summary>
          <ul>{#each copies.slice(1) as c (c.id)}
            <li><span>{saveInfo(c.save).what}<small>{KIND[c.kind]} · {when(c.at)}</small></span><button type="button" class="ghost-btn" disabled={busy} onclick={() => go(() => store.restore(c.save))}>Open</button></li>
          {/each}</ul></details>
      {/if}
    {:else}
      <p class="soft">There are no backups on this PC that open.</p>
    {/if}

    {#if why !== "newer"}
      {#if asking === "file"}
        {#if fromFile}
          <div class="best"><span><b>{saveInfo(fromFile).name}</b><small>{saveInfo(fromFile).what}</small></span>
            <button type="button" class="main" disabled={busy} onclick={() => go(() => store.restore(fromFile!))}>Open this one</button></div>
        {:else}
          <form onsubmit={(e) => { e.preventDefault(); go(async () => { fromFile = await store.importBackup(password); }); }}>
            <label for="rec-pw">The backup's password</label>
            <div class="row"><input id="rec-pw" type="password" autocomplete="off" bind:value={password} /><button type="submit" class="chip-btn" disabled={busy || !password}>Choose the file</button></div>
          </form>
        {/if}
      {:else if asking === "fresh"}
        <div class="sure"><p>Start with an empty garden? The old file stays on this PC, but the app won't use it.</p>
          <div class="row"><button type="button" class="chip-btn" disabled={busy} onclick={() => go(() => store.startOver())}>Start a new garden</button><button type="button" class="ghost-btn" onclick={() => (asking = "")}>Go back</button></div></div>
      {:else}
        <div class="row more"><button type="button" class="ghost-btn" onclick={() => { asking = "file"; error = ""; }}>Use a backup file</button>
          {#if why !== "locked"}<button type="button" class="ghost-btn" onclick={() => { asking = "fresh"; error = ""; }}>Start a new garden</button>{/if}</div>
      {/if}
      {#if updater.s.kind === "ready"}<p class="soft">An update is ready too. <button type="button" class="link" onclick={installUpdate}>Restart to update</button></p>{/if}
    {/if}
    {#if error}<p class="err" role="alert">{error}</p>{/if}
  </section>
</main>

<style>
  .wrap { position: absolute; inset: 0; display: grid; place-items: center; padding: 88px 28px 28px; box-sizing: border-box; }
  .card { width: 560px; max-height: 100%; overflow-y: auto; box-sizing: border-box; padding: 28px 30px; border-radius: var(--r-panel); background: var(--grain), var(--paper-panel); color: var(--ink-on-panel); font-family: var(--font-body); display: flex; flex-direction: column; gap: 14px; box-shadow: var(--paper-lift); }
  h1 { margin: 0; font: 600 var(--fs-display)/1.15 Fraunces, Georgia, serif; font-variation-settings: "SOFT" 100; }
  p { margin: 0; font-size: var(--fs-body); line-height: 1.5; }
  .soft { color: var(--ink-soft); }
  small { display: block; margin-top: 2px; font-size: var(--fs-small); color: var(--ink-soft); font-weight: 400; }
  .best, li { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
  .best { padding: 14px 16px; border-radius: 16px; background: rgba(12, 10, 8, 0.26); border: 1px solid rgba(241, 231, 210, 0.14); }
  .best b { font-size: var(--fs-body); }
  .main { flex: none; align-self: flex-start; height: 44px; padding: 0 20px; border: 0; border-radius: 999px; background: var(--cta); color: #fbf4e4; box-shadow: 0 2px 0 var(--cta-shadow); font: 600 var(--fs-body) var(--font-body); cursor: pointer; }
  .best .main { align-self: center; }
  .main:hover:not(:disabled) { background: var(--cta-hi); }
  button:disabled { opacity: 0.55; cursor: default; }
  summary { cursor: pointer; font-size: var(--fs-body); font-weight: 600; }
  ul { list-style: none; margin: 8px 0 0; padding: 0; }
  li { padding: 8px 0; border-top: 1px solid rgba(241, 231, 210, 0.12); font-size: var(--fs-body); }
  .row { display: flex; gap: 10px; flex-wrap: wrap; }
  .more { padding-top: 14px; border-top: 1px solid rgba(241, 231, 210, 0.12); }
  label { display: block; margin-bottom: 6px; font-size: var(--fs-body); font-weight: 600; }
  input { flex: 1; min-width: 0; height: 40px; padding: 0 12px; border-radius: 10px; border: 1px solid rgba(241, 231, 210, 0.3); background: rgba(12, 10, 8, 0.26); color: inherit; font: var(--fs-body) var(--font-body); }
  .sure { display: flex; flex-direction: column; gap: 12px; }
  .link { border: 0; padding: 0; background: none; color: inherit; font: inherit; text-decoration: underline; cursor: pointer; }
  .err { color: #f3b8a0; font-weight: 600; }
  .main:focus-visible, input:focus-visible, summary:focus-visible, .link:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
</style>
