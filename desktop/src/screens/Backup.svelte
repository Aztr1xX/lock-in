<script lang="ts">
  import { spoken } from "../ui/say.svelte";
  // Settings, Backup: save the garden to a file you can keep anywhere, and open one again, on this
  // PC or another. The file is locked with a password only you know.
  import { store, inTauri } from "../game/store.svelte";
  import type { SaveData } from "../game/save";
  import type { Copy } from "../game/disk";
  import { saveInfo, when, said } from "../lib/saveInfo";

  const MIN = 6; // savefile/src/backup.rs MIN_PASSWORD
  let pw = $state(""), again = $state(""), openPw = $state("");
  let busy = $state<"" | "save" | "open" | "copies">("");
  let saved = $state(""), saveErr = $state(""), openErr = $state(""), done = $state("");
  let found = $state.raw<{ save: SaveData; from: string } | null>(null);
  let copies = $state.raw<(Copy & { save: SaveData })[] | null>(null);

  const KIND: Record<Copy["kind"], string> = { last: "Just before the last change", daily: "Daily backup", original: "Before the last big update", replaced: "Kept when you restored a backup" };
  const now = $derived(saveInfo(store.data));

  async function save(e: Event) {
    e.preventDefault();
    saved = ""; saveErr = "";
    if (pw.length < MIN) { saveErr = `Use at least ${MIN} characters.`; return; }
    if (pw !== again) { saveErr = "The two passwords aren't the same."; return; }
    busy = "save";
    try { const name = await store.exportBackup(pw); if (name) { saved = `Saved as ${name}.`; pw = again = ""; } }
    catch (x) { saveErr = said(x); }
    busy = "";
  }
  async function open(e: Event) {
    e.preventDefault();
    openErr = done = ""; busy = "open";
    try { const s = await store.importBackup(openPw); if (s) { found = { save: s, from: "The backup file" }; openPw = ""; } }
    catch (x) { openErr = said(x); }
    busy = "";
  }
  async function look() { busy = "copies"; openErr = done = ""; copies = await store.copies().catch(() => []); busy = ""; }
  async function restore() {
    if (!found) return;
    busy = "open"; openErr = "";
    try { await store.restore(found.save); done = `${now.name} is open. The one it replaced is kept on this PC.`; found = null; copies = null; }
    catch (x) { openErr = said(x); }
    busy = "";
  }
</script>

<section class="card">
  <b>Save a backup file</b>
  <small>Keep it on a USB stick or in your cloud folder. It holds your garden, gardener, study history, exams and settings.</small>
  <form class="two" onsubmit={save}>
    <label>Password<input type="password" autocomplete="new-password" bind:value={pw} /></label>
    <label>Same again<input type="password" autocomplete="new-password" bind:value={again} /></label>
    <button type="submit" class="btn" disabled={!!busy || !pw}>{busy === "save" ? "Saving…" : "Save a backup"}</button>
  </form>
  <small>Write the password down. Nobody can open the file without it, not even us.</small>
  {#if saveErr}<p class="msg err" role="alert">{saveErr}</p>{:else if saved}<p class="msg" use:spoken={saved}>{saved}</p>
  {:else if store.backedUpAt}<p class="msg">Last backup file: {when(store.backedUpAt).toLowerCase()}</p>{/if}
</section>

<section class="card">
  <b>Open a backup</b>
  {#if found}
    <div class="swap">
      <span><small>{found.from}</small>{saveInfo(found.save).name}<small>{saveInfo(found.save).what}</small></span>
      <span aria-hidden="true">→</span>
      <span><small>Takes the place of</small>{now.name}<small>{now.what}</small></span>
    </div>
    <div class="acts"><button type="button" class="btn" disabled={!!busy} onclick={restore}>Use this backup</button><button type="button" class="ghost-btn" onclick={() => (found = null)}>Keep what I have</button></div>
  {:else}
    <small>You'll see what's in it before anything changes.</small>
    <form class="two" onsubmit={open}>
      <label>Its password<input type="password" autocomplete="off" bind:value={openPw} /></label>
      <button type="submit" class="btn" disabled={!!busy || !openPw}>{busy === "open" ? "Opening…" : "Choose the file"}</button>
    </form>
  {/if}
  {#if openErr}<p class="msg err" role="alert">{openErr}</p>{:else if done}<p class="msg" use:spoken={done}>{done}</p>{/if}
</section>

<section class="card">
  <b>Backups on this PC</b>
  <small>{inTauri ? "Study Shrub keeps a copy from each of the last 10 days you used it. They only open on this Windows account." : "The installed app keeps a copy from each of the last 10 days you used it."}</small>
  {#if copies === null}<div class="acts"><button type="button" class="ghost-btn" disabled={!!busy} onclick={look}>{busy === "copies" ? "Looking…" : "Show them"}</button></div>
  {:else if !copies.length}<p class="msg">None yet. The first one is made tomorrow.</p>
  {:else}
    <ul>{#each copies as c (c.id)}<li><span>{when(c.at)}<small>{KIND[c.kind]} · {saveInfo(c.save).what}</small></span><button type="button" class="ghost-btn" disabled={!!busy} onclick={() => { found = { save: c.save, from: when(c.at) }; done = openErr = ""; }}>Open</button></li>{/each}</ul>
  {/if}
</section>

<style>
  .card { display: flex; flex-direction: column; gap: 6px; padding: 14px 0; border-top: 1px solid rgba(241, 231, 210, 0.12); }
  .card > b { font-size: var(--fs-body); }
  small { display: block; font-size: var(--fs-small); color: var(--ink-soft); }
  .two { display: flex; align-items: flex-end; gap: 10px; margin: 4px 0; }
  label { flex: 1; min-width: 0; font-size: var(--fs-small); font-weight: 600; }
  input { display: block; width: 100%; box-sizing: border-box; height: 38px; margin-top: 4px; padding: 0 12px; border-radius: 10px; border: 1px solid rgba(241, 231, 210, 0.3); background: rgba(12, 10, 8, 0.26); color: #f1e7d2; font: var(--fs-body) var(--font-body); }
  .btn { flex: none; height: 38px; padding: 0 16px; border-radius: 999px; border: 0; background: var(--cta); color: #f6eedc; box-shadow: 0 2px 0 var(--cta-shadow); font: 600 var(--fs-body) var(--font-body); cursor: pointer; }
  button:disabled { opacity: 0.55; cursor: default; }
  .acts { display: flex; gap: 10px; margin-top: 4px; }
  .swap { display: flex; align-items: center; gap: 16px; padding: 12px 14px; border-radius: 12px; background: rgba(12, 10, 8, 0.26); font-size: var(--fs-body); font-weight: 600; }
  .swap span:not([aria-hidden]) { flex: 1; }
  .swap small { font-weight: 400; }
  .msg { margin: 2px 0 0; font-size: var(--fs-small); color: #e9dcbc; }
  .err { color: #f3b8a0; font-weight: 600; }
  ul { list-style: none; margin: 4px 0 0; padding: 0; }
  li { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 7px 0; font-size: var(--fs-body); }
  li + li { border-top: 1px solid rgba(241, 231, 210, 0.08); }
  .btn:focus-visible, input:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
</style>
