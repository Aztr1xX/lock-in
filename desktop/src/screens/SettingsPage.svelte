<script lang="ts">
  // Settings. The Focus screen has its own two sheets (what to pick, and the preview); every other
  // section is one sheet as wide as the page, with its cards in two columns. Everything saves as it changes.
  import FocusSettings from "./FocusSettings.svelte";
  import type { Light } from "../ui/daylight";
  import Backup from "./Backup.svelte";
  import SiteList from "../lib/SiteList.svelte";
  import AppList from "../lib/AppList.svelte";
  import { store, inTauri } from "../game/store.svelte";
  import { T } from "../game/tuning";
  import { playChime } from "../lib/alerts";
  import { subjectColor } from "../game/content";
  import { loadSites } from "../lib/sites";
  import { buildRows, type AppRow, type InstalledApp } from "../lib/apps";
  import { invoke } from "@tauri-apps/api/core";
  import { updater, checkNow, installUpdate, ago, THIS_VERSION_NOTES } from "../lib/updater.svelte";
  import { onMount } from "svelte";

  type Section = "focus" | "rounds" | "blocking" | "camera" | "backup" | "updates";
  let { cameras = [], camId = "", guard = "ok", section: first = "focus", onpickcam, onsetupguard, ontips, L }:
    { L: Light; cameras?: { id: string; name: string }[]; camId?: string; guard?: "ok" | "missing" | "outdated" | "unknown"; section?: Section; onpickcam?: (id: string) => void; onsetupguard?: () => void; ontips?: () => void } = $props();

  // ---------- updates ----------
  const upd = $derived(updater.s);
  // "checked 3 min ago" stays true while the page is open
  let now = $state(Date.now());
  onMount(() => { const t = setInterval(() => (now = Date.now()), 30_000); return () => clearInterval(t); });
  const updTitle = $derived(
    upd.kind === "checking" ? "Looking for a newer version…"
    : upd.kind === "downloading" ? `Downloading ${upd.version}`
    : upd.kind === "ready" ? `${upd.version} is ready to install`
    : upd.kind === "none" ? "You have the newest version"
    : upd.kind === "error" ? "Couldn't check for updates"
    : inTauri ? "Updates switch on when the app opens" : "Updates come with the installed app");
  const updSub = $derived(
    upd.kind === "error" ? "No connection to the update server. Study Shrub tries again by itself in a couple of minutes."
    : upd.kind === "ready" ? "Restarting takes a few seconds. Your garden, hero and rounds stay as they are."
    : upd.kind === "downloading" ? "It downloads in the background. Keep studying; you can install it when it's done."
    : inTauri ? `Study Shrub looks by itself when it opens and every 15 minutes${updater.checkedAt ? `. Last checked ${ago(updater.checkedAt, now)}.` : "."}` : "");

  let section = $state<Section>(first);
  const TABS: [Section, string][] = [["focus", "Focus screen"], ["rounds", "Rounds"], ["blocking", "Blocking"], ["camera", "Camera"], ["backup", "Backup"], ["updates", "Updates"]];
  const st = $derived(store.data.settings);

  // ---------- rounds ----------
  const hm = (m: number) => { const h = Math.floor(m / 60), r = m % 60; return h && r ? `${h} h ${r} min` : h ? `${h} h` : `${r} min`; };
  const step = (key: "roundMin" | "breakMin" | "goalMin", by: number, lo: number, hi: number) =>
    store.setSettings({ [key]: Math.min(hi, Math.max(lo, st[key] + by)) });
  // what the lengths add up to: the rounds and breaks that reach the daily goal, drawn to scale
  const day = $derived.by(() => {
    const n = Math.max(1, Math.ceil(st.goalMin / st.roundMin)), parts: { min: number; rest: boolean }[] = [];
    for (let i = 1; i <= n; i++) {
      parts.push({ min: st.roundMin, rest: false });
      if (i < n) parts.push({ min: st.longBreak && i % T.longBreakEvery === 0 ? T.longBreakMin : st.breakMin, rest: true });
    }
    return { n, parts, total: parts.reduce((a, p) => a + p.min, 0) };
  });
  let newSubject = $state("");
  let subjectMsg = $state("");
  function addSubject(e: Event) {
    e.preventDefault();
    const n = newSubject.replace(/[^\p{L}\p{N} &'().,+-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 40);
    if (!n) { subjectMsg = "Type a subject name first."; return; }
    if (st.subjects.some((s) => s.toLowerCase() === n.toLowerCase())) { subjectMsg = `${n} is already on your list.`; return; }
    if (st.subjects.length >= 16) { subjectMsg = "That's the most subjects the list holds. Remove one first."; return; }
    store.setSettings({ subjects: [...st.subjects, n] });
    newSubject = ""; subjectMsg = "";
  }
  function removeSubject(n: string) {
    if (n === "General") return;
    store.setSettings({ subjects: st.subjects.filter((s) => s !== n), subject: st.subject === n ? "General" : st.subject });
  }

  // ---------- camera ----------
  function setFlip(h: boolean, v: boolean) {
    store.setSettings({ flipH: h, flipV: v });
    if (inTauri) invoke("camera_set_flip", { horizontal: h, vertical: v }).catch(() => {});
  }

  // ---------- blocking ----------
  let sites = $state(loadSites());
  let installed = $state<InstalledApp[]>([]);
  let appRows = $state<AppRow[]>(buildRows([]));
  let appsLoading = $state(false);
  let appsNeedGuard = $state(false);
  async function loadApps() {
    if (!inTauri) { appsNeedGuard = true; return; }
    appsLoading = true;
    try {
      const r = (await invoke("guard", { req: { cmd: "apps" } })) as { ok: boolean; apps?: InstalledApp[] };
      if (r.ok && Array.isArray(r.apps)) { installed = r.apps; appRows = buildRows(installed); appsNeedGuard = false; }
      else appsNeedGuard = true;
    } catch { appsNeedGuard = true; }
    appsLoading = false;
  }
  $effect(() => { if (section === "blocking" && !installed.length && !appsLoading) loadApps(); });
</script>

{#snippet tabs()}
  <div class="tabs" role="tablist" aria-label="Settings sections">
    {#each TABS as [k, label]}<button type="button" role="tab" aria-selected={section === k} class:on={section === k} onclick={() => (section = k)}>{label}{#if k === "updates" && upd.kind === "ready"}<span class="tdot" role="img" aria-label="update ready"></span>{/if}</button>{/each}
  </div>
{/snippet}

{#if section === "focus"}
  <div class="frame"><FocusSettings {tabs} {L} /></div>
{:else}
  <div class="frame page">
    <div class="sheet">
      <div class="head">{@render tabs()}
        <h1>{section === "rounds" ? "Rounds" : section === "blocking" ? "Blocking" : section === "updates" ? "Updates" : section === "backup" ? "Backup" : "Camera"}</h1>
        <span class="sub">{section === "rounds" ? "How long you focus, rest and aim for each day, and what you study." : section === "blocking" ? "What stays closed while a round runs. Sites open again in the break." : section === "backup" ? "So a lost or broken PC never costs you your garden." : section === "updates" ? "Which version you're on, and anything newer." : "The camera spots your phone and when you step away. Nothing is recorded or sent anywhere."}</span>
      </div>

      <div class="body {section}">
      {#if section === "backup"}<Backup />
      {:else if section === "rounds"}
        <div class="stack">
        <section class="card">
          <div class="line"><span><b>Round length</b><small>How long each focus round runs.</small></span>
            <span class="stepper"><button type="button" aria-label="5 minutes less" onclick={() => step("roundMin", -5, T.minRoundMin, T.maxSetRoundMin)}>−</button><output aria-live="polite">{st.roundMin} min</output><button type="button" aria-label="5 minutes more" onclick={() => step("roundMin", 5, T.minRoundMin, T.maxSetRoundMin)}>+</button></span></div>
          <div class="line"><span><b>Break length</b><small>Sites open and the camera rests.</small></span>
            <span class="stepper"><button type="button" aria-label="1 minute less" onclick={() => step("breakMin", -1, 1, 30)}>−</button><output aria-live="polite">{st.breakMin} min</output><button type="button" aria-label="1 minute more" onclick={() => step("breakMin", 1, 1, 30)}>+</button></span></div>
          <div class="line"><span><b>Daily goal</b><small>The ring on Home fills up to this. XP is doubled until 2 h each day.</small></span>
            <span class="stepper"><button type="button" aria-label="15 minutes less" onclick={() => step("goalMin", -15, 15, 720)}>−</button><output aria-live="polite">{hm(st.goalMin)}</output><button type="button" aria-label="15 minutes more" onclick={() => step("goalMin", 15, 15, 720)}>+</button></span></div>
        </section>
        <section class="card">
          <b>When a round or break ends</b><small>So you notice even when you're working on paper or another screen.</small>
          <button type="button" class="sw" role="switch" aria-checked={st.chime} onclick={() => { store.setSettings({ chime: !st.chime }); if (!st.chime) playChime("round"); }}>
            <span>Play a soft chime</span><span class="knob" class:on={st.chime}><span></span></span></button>
          <button type="button" class="sw" role="switch" aria-checked={st.alerts} onclick={() => store.setSettings({ alerts: !st.alerts })}>
            <span>Notify me and flash the taskbar when the app isn't in front</span><span class="knob" class:on={st.alerts}><span></span></span></button>
          <button type="button" class="sw" role="switch" aria-checked={st.longBreak} onclick={() => store.setSettings({ longBreak: !st.longBreak })}>
            <span>A {T.longBreakMin} minute break after every {T.longBreakEvery}th round of the day</span><span class="knob" class:on={st.longBreak}><span></span></span></button>
        </section>
        </div>
        <div class="stack">
        <section class="card">
          <b>{day.n === 1 ? "One round reaches" : `${day.n} rounds reach`} your goal</b><small>{day.n === 1 ? "No break needed." : `With breaks, that's about ${hm(day.total)} from start to finish.`}</small>
          <div class="dayline" aria-hidden="true">{#each day.parts as p}<span class:rest={p.rest} style="flex-grow: {p.min}"></span>{/each}</div>
        </section>
        <section class="card">
          <b>Subjects</b><small>Pick one before a round on Home. Exams and the Stats page use them.</small>
          <ul class="chips">
            {#each st.subjects as n (n)}<li><i style="background: {subjectColor(n, st.subjects)}"></i>{n}{#if n !== "General"}<button type="button" aria-label="Remove {n}" onclick={() => removeSubject(n)}>×</button>{/if}</li>{/each}
          </ul>
          <form class="add" onsubmit={addSubject}><input bind:value={newSubject} maxlength="40" placeholder="Add a subject" aria-label="New subject" /><button type="submit">Add</button></form>
          {#if subjectMsg}<p class="msg" role="status">{subjectMsg}</p>{/if}
        </section>
        <section class="card">
          <div class="line"><span><b>Shrubert's tips</b><small>One short tip the first time you open each tab.</small></span>
            <button type="button" class="ghost-btn" onclick={() => ontips?.()}>Show them again</button></div>
        </section>
        </div>
      {:else if section === "blocking"}
        <section class="card">
          <button type="button" class="sw" role="switch" aria-checked={st.blocking} onclick={() => store.setSettings({ blocking: !st.blocking })}>
            <span><b>Block during rounds</b><small>Distracting sites and apps stay closed until the break.</small></span><span class="knob" class:on={st.blocking}><span></span></span></button>
          {#if guard === "outdated"}
            <div class="warn"><span>Blocking has an update too. It keeps working meanwhile; Windows asks you to allow the update once.</span>
              <button type="button" class="btn" onclick={() => onsetupguard?.()}>Update blocking</button></div>
          {:else if guard !== "ok"}
            <div class="warn"><span>{inTauri ? "Blocking needs the Guard, a small helper Windows asks you to allow once." : "Blocking works in the installed app on Windows."}</span>
              {#if inTauri}<button type="button" class="btn" onclick={() => onsetupguard?.()}>Set up blocking</button>{/if}</div>
          {/if}
        </section>
        <section class="card lists"><SiteList bind:sites /></section>
        <section class="card lists"><AppList bind:rows={appRows} {installed} loading={appsLoading} needGuard={appsNeedGuard} onlookagain={loadApps} /></section>
      {:else if section === "camera"}
        <div class="stack">
        <section class="card">
          <button type="button" class="sw" role="switch" aria-checked={st.camera} onclick={() => store.setSettings({ camera: !st.camera })}>
            <span><b>Use the camera in rounds</b><small>The clock waits while you're away and your phone gets noticed. Off, the timer just runs.</small></span><span class="knob" class:on={st.camera}><span></span></span></button>
        </section>
        <section class="card">
          <b>Picture</b><small>For a camera that shows you mirrored or upside down. The detector and the preview both use the flipped picture.</small>
          <button type="button" class="sw" role="switch" aria-checked={st.flipH} onclick={() => setFlip(!st.flipH, st.flipV)}>
            <span>Flip left to right</span><span class="knob" class:on={st.flipH}><span></span></span></button>
          <button type="button" class="sw" role="switch" aria-checked={st.flipV} onclick={() => setFlip(st.flipH, !st.flipV)}>
            <span>Flip upside down</span><span class="knob" class:on={st.flipV}><span></span></span></button>
        </section>
        </div>
        <div class="stack">
        <section class="card">
          <b>Camera</b><small>If you use NVIDIA Broadcast, pick its camera so the blur stays on.</small>
          {#if cameras.length}
            <div class="cams" role="radiogroup" aria-label="Camera">
              {#each cameras as c (c.id)}<button type="button" role="radio" aria-checked={c.id === camId} class:on={c.id === camId} onclick={() => onpickcam?.(c.id)}>{c.name}</button>{/each}
            </div>
          {:else}<p class="msg">{inTauri ? "No camera found. Plug one in and come back to this page." : "Cameras show up in the installed app."}</p>{/if}
        </section>
        <section class="card">
          <b>What it does in a round</b>
          <dl class="does">
            <dt>Notices your phone</dt><dd>You get a flag. If it got it wrong, press "That wasn't me" and it's gone.</dd>
            <dt>Waits while you're away</dt><dd>The clock stops when you leave and carries on when you sit down again.</dd>
            <dt>Makes Clean rounds possible</dt><dd>With the camera or blocking on and {T.cleanMaxFlags === 1 ? "at most one flag" : `at most ${T.cleanMaxFlags} flags`}, a round is Clean and pays the most.</dd>
          </dl>
        </section>
        </div>
      {:else if section === "updates"}
        <div class="stack">
        <section class="card upd">
          <div class="ver">
            <span class="ver-l">You're on</span>
            <span class="ver-n">{updater.current ? `Study Shrub ${updater.current}` : "Study Shrub"}</span>
            {#if updater.dir}<small class="dir">Installed in {updater.dir}</small>{/if}
          </div>
          <div class="state" aria-live="polite">
            <i class="sdot {upd.kind}" aria-hidden="true"></i>
            <span><b>{updTitle}</b>{#if updSub}<small>{updSub}</small>{/if}</span>
          </div>
          {#if upd.kind === "downloading"}
            <div class="bar" role="progressbar" aria-label="Download" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(upd.pct * 100)}><div style="width: {Math.max(3, Math.round(upd.pct * 100))}%"></div></div>
          {/if}
          {#if inTauri || upd.kind === "ready"}
            <div class="acts">
              {#if upd.kind === "ready"}
                <button type="button" class="btn" disabled={upd.fake} onclick={installUpdate}>Restart to update</button>
              {:else}
                <button type="button" class="btn" disabled={upd.kind === "checking" || upd.kind === "downloading"} onclick={checkNow}>{upd.kind === "checking" ? "Checking…" : "Check for updates"}</button>
              {/if}
            </div>
          {/if}
        </section>
        <section class="card">
          <small>Study Shrub only installs updates signed with its own key, so a download that's been tampered with is refused.</small>
        </section>
        </div>
        <div class="stack">
        {#if (upd.kind === "ready" || upd.kind === "downloading") && upd.notes?.length}
          <section class="card">
            <b>What's new in {upd.version}</b>
            <ul class="notes">{#each upd.notes as n}<li>{n}</li>{/each}</ul>
          </section>
        {/if}
        {#if THIS_VERSION_NOTES.length}
          <section class="card">
            <b>New in {updater.current ? `${updater.current}, the version you have` : "this version"}</b>
            <ul class="notes">{#each THIS_VERSION_NOTES as n}<li>{n}</li>{/each}</ul>
          </section>
        {/if}
        </div>
      {/if}
      </div>
    </div>
  </div>
{/if}

<style>
  .frame { position: absolute; inset: 0; overflow: hidden; }
  /* Rounds, Blocking and Camera sit on the shared sky with glass cards; the Focus screen keeps its live preview */
  .page { color: #F1E7D2; font-family: Figtree, "Segoe UI", sans-serif;
    --ink: #F1E7D2; --muted: var(--ink-soft); --line: rgba(241,231,210,0.12); --moss: #9DBB6A; }
  .sheet { position: absolute; left: 28px; right: 28px; top: 88px; max-width: 1228px; max-height: calc(100% - 116px); box-sizing: border-box; overflow-y: auto; padding: 16px 22px 14px; border-radius: 22px; background: var(--grain), var(--paper-panel); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); border: 1px solid var(--paper-edge); box-shadow: var(--paper-lift); scrollbar-width: thin; scrollbar-color: rgba(241,231,210,0.3) transparent; }
  .body { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 0 44px; align-items: start; }
  .body > :global(.wide), .body.blocking > :global(.card:first-child), .body.backup > :global(.card:last-child) { grid-column: 1 / -1; }
  .stack { min-width: 0; }
  .head { display: flex; flex-direction: column; gap: 4px; }
  h1 { margin: 0; font: 600 var(--fs-display) Fraunces, Georgia, serif; font-variation-settings: "SOFT" 100; }
  .sub { font-size: var(--fs-body); color: var(--ink-soft); }
  .head { padding-bottom: 12px; }
  .tabs { display: flex; gap: 4px; padding: 4px; margin-bottom: 10px; align-self: flex-start; border-radius: 999px; background: rgba(12,10,8,0.26); }
  .tabs button { height: 32px; padding: 0 14px; border: 0; border-radius: 999px; background: transparent; color: #F1E7D2; font: 600 var(--fs-small) Figtree, sans-serif; cursor: pointer; }
  .tabs button:hover { background: rgba(241,231,210,0.1); }
  .tabs button.on { background: var(--chip); color: var(--chip-ink); box-shadow: 0 2px 0 var(--chip-shadow); }
  .card { display: flex; flex-direction: column; gap: 6px; padding: 14px 0; border-top: 1px solid rgba(241,231,210,0.12); }
  .card b { font-size: var(--fs-body); }
  small { display: block; font-size: var(--fs-small); color: var(--ink-soft); }
  .line { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 6px 0; }
  .line + .line { border-top: 1px solid rgba(241,231,210,0.08); }
  .dayline { display: flex; gap: 3px; margin-top: 8px; }
  .dayline span { flex-basis: 0; min-width: 2px; height: 14px; border-radius: 4px; background: #9DBB6A; }
  .dayline .rest { background: rgba(241,231,210,0.24); }
  .does { margin: 4px 0 0; display: grid; gap: 3px; }
  .does dt { font-weight: 600; }
  .does dd { margin: 0 0 9px; font-size: var(--fs-small); line-height: 1.45; color: var(--ink-soft); }
  .stepper { display: flex; align-items: center; gap: 6px; flex: none; }
  .stepper button { width: 34px; height: 34px; border-radius: 999px; border: 1px solid rgba(241,231,210,0.3); background: transparent; color: #F1E7D2; font: 600 var(--fs-lead) Figtree, sans-serif; cursor: pointer; }
  .stepper output { min-width: 86px; text-align: center; font-weight: 700; font-variant-numeric: tabular-nums; }
  .chips { list-style: none; margin: 6px 0 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; }
  .chips li { display: flex; align-items: center; gap: 8px; height: 34px; padding: 0 6px 0 12px; border-radius: 999px; background: rgba(12,10,8,0.26); border: 1px solid rgba(241,231,210,0.12); font-size: var(--fs-body); }
  .chips li:not(:has(button)) { padding-right: 12px; }
  .chips i { width: 9px; height: 9px; border-radius: 50%; }
  .chips button { width: 24px; height: 24px; border: 0; border-radius: 999px; background: transparent; color: var(--ink-soft); font-size: var(--fs-body); cursor: pointer; }
  .chips button:hover { background: rgba(241,231,210,0.12); color: #F1E7D2; }
  .add { display: flex; gap: 8px; margin-top: 6px; }
  .add input { flex: 1; height: 38px; padding: 0 12px; border-radius: 10px; border: 1px solid rgba(241,231,210,0.2); background: rgba(12,10,8,0.26); color: #F1E7D2; font: var(--fs-body) Figtree, sans-serif; }
  .add button, .btn { height: 38px; padding: 0 16px; border-radius: 999px; border: 0; background: var(--cta); color: #F6EEDC; box-shadow: 0 2px 0 var(--cta-shadow); font: 600 var(--fs-body) Figtree, sans-serif; cursor: pointer; }
  .msg { margin: 4px 0 0; font-size: var(--fs-small); color: #E9DCBC; }
  .sw { display: flex; align-items: center; justify-content: space-between; gap: 16px; width: 100%; min-height: 36px; padding: 0; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; }
  .knob { flex: none; width: 40px; height: 24px; border-radius: 999px; background: #8F846E; position: relative; transition: background-color 140ms; }
  .knob span { position: absolute; left: 3px; top: 3px; width: 18px; height: 18px; border-radius: 50%; background: #F6EEDC; transition: transform 140ms; }
  .knob.on { background: #6E8E48; }
  .knob.on span { transform: translateX(16px); }
  .warn { display: flex; align-items: center; gap: 12px; margin-top: 8px; padding: 10px 12px; border-radius: 10px; background: rgba(217,138,95,0.18); font-size: var(--fs-body); }
  .cams { display: flex; flex-direction: column; gap: 6px; margin-top: 6px; }
  .cams button { height: 40px; padding: 0 14px; border-radius: 10px; border: 1px solid rgba(241,231,210,0.16); background: rgba(12,10,8,0.26); color: #F1E7D2; font: var(--fs-body) Figtree, sans-serif; text-align: left; cursor: pointer; }
  .cams button.on { border-color: #E3B341; box-shadow: 0 0 0 2px #E3B341; }
  .lists :global(h3) { margin: 0; font-size: var(--fs-body); }
  .lists :global(button) { color: #E3B341; background: transparent; border: 0; cursor: pointer; font: inherit; }
  .lists :global(input[type="text"]), .lists :global(input:not([type])) { height: 36px; padding: 0 10px; border-radius: 10px; border: 1px solid rgba(241,231,210,0.2); background: rgba(12,10,8,0.26); color: #F1E7D2; }
  .tabs button { position: relative; }
  .tdot { display: inline-block; width: 7px; height: 7px; margin-left: 6px; border-radius: 50%; background: #E3B341; vertical-align: 1px; }
  .upd { gap: 12px; }
  .ver { display: flex; flex-direction: column; gap: 2px; }
  .ver-l { font-size: var(--fs-small); font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--ink-soft); }
  .ver-n { font: 600 var(--fs-display)/1.15 Fraunces, Georgia, serif; font-variation-settings: "SOFT" 100; font-variant-numeric: lining-nums tabular-nums; }
  .dir { overflow-wrap: anywhere; }
  .state { display: flex; gap: 10px; align-items: flex-start; }
  .state small { margin-top: 2px; line-height: 1.45; }
  .sdot { flex: none; width: 9px; height: 9px; margin-top: 6px; border-radius: 50%; background: #8F846E; }
  .sdot.none { background: #9DBB6A; }
  .sdot.ready { background: #E3B341; }
  .sdot.downloading, .sdot.checking { background: #9fb4c8; }
  .sdot.error { background: #d98a5f; }
  .bar { height: 8px; border-radius: 999px; background: rgba(12,10,8,0.4); overflow: hidden; }
  .bar > div { height: 100%; border-radius: 999px; background: #9DBB6A; transition: width 300ms ease-out; }
  .acts { display: flex; gap: 8px; }
  .btn:disabled { opacity: 0.55; cursor: default; }
  .notes { margin: 2px 0 0; padding: 0 0 0 18px; display: flex; flex-direction: column; gap: 4px; font-size: var(--fs-body); line-height: 1.45; }
  .notes li::marker { color: #9DBB6A; }
  button:focus-visible, input:focus-visible { outline: 3px solid #E3B341; outline-offset: 2px; }
  @media (prefers-reduced-motion: reduce) { .knob, .knob span, .bar > div { transition: none; } }
</style>
