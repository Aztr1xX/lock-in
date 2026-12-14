<script lang="ts">
  // Settings: the Focus screen (from the approved mockup), then Rounds, Blocking and Camera in the
  // same dark style. Everything saves as it changes.
  import SettingsFocusLive from "./SettingsFocusLive.svelte";
  import type { Light } from "../ui/daylight";
  import SiteList from "../lib/SiteList.svelte";
  import AppList from "../lib/AppList.svelte";
  import { store, inTauri } from "../game/store.svelte";
  import { T } from "../game/tuning";
  import { playChime } from "../lib/alerts";
  import { subjectColor } from "../game/content";
  import { loadSites } from "../lib/sites";
  import { buildRows, type AppRow, type InstalledApp } from "../lib/apps";
  import { invoke } from "@tauri-apps/api/core";
  import type { UpdateState } from "../lib/updates";

  let { cameras = [], camId = "", guard = "ok", upd = { kind: "idle" }, onpickcam, onsetupguard, ontour, oncheckupdates, oninstallupdate, L }:
    { L: Light; cameras?: { id: string; name: string }[]; camId?: string; guard?: "ok" | "missing" | "unknown"; upd?: UpdateState; onpickcam?: (id: string) => void; onsetupguard?: () => void; ontour?: () => void; oncheckupdates?: () => void; oninstallupdate?: () => void } = $props();

  // the version you're running, for the Updates card
  let version = $state("");
  if (inTauri) import("@tauri-apps/api/app").then((m) => m.getVersion()).then((v) => (version = v)).catch(() => {});
  const updLine = $derived(
    upd.kind === "checking" ? "Looking for a newer version…"
    : upd.kind === "downloading" ? `Downloading ${upd.version}… ${Math.round(upd.pct * 100)}%`
    : upd.kind === "ready" ? `${upd.version} is downloaded and ready.`
    : upd.kind === "none" ? "You have the newest version."
    : upd.kind === "error" ? "Couldn't reach the update server. Study Shrub tries again in a couple of minutes."
    : inTauri ? "Study Shrub looks for updates when it opens and every hour." : "Updates come with the installed app.");

  type Section = "focus" | "rounds" | "blocking" | "camera";
  let section = $state<Section>("focus");
  const TABS: [Section, string][] = [["focus", "Focus screen"], ["rounds", "Rounds"], ["blocking", "Blocking"], ["camera", "Camera"]];
  const st = $derived(store.data.settings);

  // ---------- focus screen: the mockup's keys <-> saved settings ----------
  const SCENE_IN: Record<string, string> = { garden: "garden", sky: "sky", nook: "nook", greenhouse: "green" };
  const TIMER_IN: Record<string, string> = { stem: "stem", blocks: "blocks", disc: "disc", ring: "ring", sun: "arc", bar: "bar", numbers: "none" };
  const init = { scene: SCENE_IN[st.scene], timer: TIMER_IN[st.timer], num: st.numbers, shrub: st.shrubert };
  function onset(o: Record<string, unknown>) {
    const patch: Record<string, unknown> = {};
    if (typeof o.scene === "string") patch.scene = o.scene === "green" ? "greenhouse" : o.scene;
    if (typeof o.timer === "string") patch.timer = o.timer === "arc" ? "sun" : o.timer === "none" ? "numbers" : o.timer;
    if (typeof o.num === "boolean") patch.numbers = o.num;
    if (typeof o.shrub === "boolean") patch.shrubert = o.shrub;
    if (Object.keys(patch).length) store.setSettings(patch);
  }

  // ---------- rounds ----------
  const hm = (m: number) => { const h = Math.floor(m / 60), r = m % 60; return h && r ? `${h} h ${r} min` : h ? `${h} h` : `${r} min`; };
  const step = (key: "roundMin" | "breakMin" | "goalMin", by: number, lo: number, hi: number) =>
    store.setSettings({ [key]: Math.min(hi, Math.max(lo, st[key] + by)) });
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
    {#each TABS as [k, label]}<button type="button" role="tab" aria-selected={section === k} class:on={section === k} onclick={() => (section = k)}>{label}</button>{/each}
  </div>
{/snippet}

{#if section === "focus"}
  <div class="frame"><SettingsFocusLive {init} {onset} {tabs} {L} /></div>
{:else}
  <div class="frame page">
    <div class="col">
      <div class="head">{@render tabs()}
        <h1>{section === "rounds" ? "Rounds" : section === "blocking" ? "Blocking" : "Camera"}</h1>
        <span class="sub">{section === "rounds" ? "How long you focus, rest and aim for each day, and what you study." : section === "blocking" ? "What stays closed while a round runs. Sites open again in the break." : "The camera spots your phone and when you step away. Nothing is recorded or sent anywhere."}</span>
      </div>

      {#if section === "rounds"}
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
        <section class="card">
          <b>Subjects</b><small>Pick one before a round on Home. Exams and the Stats page use them.</small>
          <ul class="chips">
            {#each st.subjects as n (n)}<li><i style="background: {subjectColor(n, st.subjects)}"></i>{n}{#if n !== "General"}<button type="button" aria-label="Remove {n}" onclick={() => removeSubject(n)}>×</button>{/if}</li>{/each}
          </ul>
          <form class="add" onsubmit={addSubject}><input bind:value={newSubject} maxlength="40" placeholder="Add a subject" aria-label="New subject" /><button type="submit">Add</button></form>
          {#if subjectMsg}<p class="msg" role="status">{subjectMsg}</p>{/if}
        </section>
      {:else if section === "blocking"}
        <section class="card">
          <button type="button" class="sw" role="switch" aria-checked={st.blocking} onclick={() => store.setSettings({ blocking: !st.blocking })}>
            <span><b>Block during rounds</b><small>Distracting sites and apps stay closed until the break.</small></span><span class="knob" class:on={st.blocking}><span></span></span></button>
          {#if guard !== "ok"}
            <div class="warn"><span>{inTauri ? "Blocking needs the Guard, a small helper Windows asks you to allow once." : "Blocking works in the installed app on Windows."}</span>
              {#if inTauri}<button type="button" class="btn" onclick={() => onsetupguard?.()}>Set up blocking</button>{/if}</div>
          {/if}
        </section>
        <section class="card lists"><SiteList bind:sites /></section>
        <section class="card lists"><AppList bind:rows={appRows} {installed} loading={appsLoading} needGuard={appsNeedGuard} onlookagain={loadApps} /></section>
      {:else}
        <section class="card">
          <button type="button" class="sw" role="switch" aria-checked={st.camera} onclick={() => store.setSettings({ camera: !st.camera })}>
            <span><b>Use the camera in rounds</b><small>The clock waits while you're away and your phone gets noticed. Off, the timer just runs.</small></span><span class="knob" class:on={st.camera}><span></span></span></button>
        </section>
        <section class="card">
          <b>Camera</b><small>If you use NVIDIA Broadcast, pick its camera so the blur stays on.</small>
          {#if cameras.length}
            <div class="cams" role="radiogroup" aria-label="Camera">
              {#each cameras as c (c.id)}<button type="button" role="radio" aria-checked={c.id === camId} class:on={c.id === camId} onclick={() => onpickcam?.(c.id)}>{c.name}</button>{/each}
            </div>
          {:else}<p class="msg">{inTauri ? "No camera found. Plug one in and come back to this page." : "Cameras show up in the installed app."}</p>{/if}
        </section>
        <section class="card">
          <b>Picture</b><small>For a camera that shows you mirrored or upside down. The detector and the preview both use the flipped picture.</small>
          <button type="button" class="sw" role="switch" aria-checked={st.flipH} onclick={() => setFlip(!st.flipH, st.flipV)}>
            <span>Flip left to right</span><span class="knob" class:on={st.flipH}><span></span></span></button>
          <button type="button" class="sw" role="switch" aria-checked={st.flipV} onclick={() => setFlip(st.flipH, !st.flipV)}>
            <span>Flip upside down</span><span class="knob" class:on={st.flipV}><span></span></span></button>
        </section>
      {/if}
    </div>
    {#if section === "rounds"}
      <div class="col side">
        <section class="card">
          <div class="line"><span><b>Updates</b><small>{version ? `You have Study Shrub ${version}. ` : ""}{updLine}</small></span>
            {#if upd.kind === "ready"}<button type="button" class="btn" onclick={() => oninstallupdate?.()}>Restart to update</button>
            {:else if inTauri}<button type="button" class="btn" disabled={upd.kind === "checking" || upd.kind === "downloading"} onclick={() => oncheckupdates?.()}>Check now</button>{/if}</div>
        </section>
        <section class="card">
          <div class="line"><span><b>Shrubert's tour</b><small>A minute's walk round the app, the same as on first launch.</small></span>
            <button type="button" class="btn" onclick={() => ontour?.()}>Take the tour again</button></div>
        </section>
      </div>
    {/if}
  </div>
{/if}

<style>
  .frame { position: absolute; inset: 0; overflow: hidden; }
  /* Rounds, Blocking and Camera sit on the shared sky with glass cards; the Focus screen keeps its live preview */
  .page { color: #F1E7D2; font-family: Figtree, "Segoe UI", sans-serif;
    --ink: #F1E7D2; --muted: #C9BEA6; --line: rgba(241,231,210,0.12); --moss: #9DBB6A; }
  /* one vellum sheet per column, the same as the Focus screen's; sections inside are split by hairlines */
  .col { position: absolute; left: 28px; top: 88px; width: 572px; max-height: calc(100% - 116px); box-sizing: border-box; overflow-y: auto; padding: 16px 22px 8px; border-radius: 22px; display: flex; flex-direction: column; background: var(--grain), var(--paper-panel); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); border: 1px solid var(--paper-edge); box-shadow: var(--paper-lift); scrollbar-width: thin; scrollbar-color: rgba(241,231,210,0.3) transparent; }
  .col.side { left: 616px; width: 420px; padding-top: 4px; }
  .head { display: flex; flex-direction: column; gap: 4px; }
  h1 { margin: 0; font: 600 30px Fraunces, Georgia, serif; font-variation-settings: "SOFT" 100; }
  .sub { font-size: 14px; color: var(--ink-soft); }
  .head { padding-bottom: 12px; }
  .tabs { display: flex; gap: 4px; padding: 4px; margin-bottom: 10px; align-self: flex-start; border-radius: 999px; background: rgba(12,10,8,0.26); }
  .tabs button { height: 32px; padding: 0 14px; border: 0; border-radius: 999px; background: transparent; color: #F1E7D2; font: 600 13px Figtree, sans-serif; cursor: pointer; }
  .tabs button:hover { background: rgba(241,231,210,0.1); }
  .tabs button.on { background: var(--chip); color: var(--chip-ink); box-shadow: 0 2px 0 var(--chip-shadow); }
  .card { display: flex; flex-direction: column; gap: 6px; padding: 14px 0; border-top: 1px solid rgba(241,231,210,0.12); }
  .side .card:first-child { border-top: 0; }
  .card b { font-size: 15px; }
  small { display: block; font-size: 13px; color: var(--ink-soft); }
  .line { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 6px 0; }
  .line + .line { border-top: 1px solid rgba(241,231,210,0.08); }
  .stepper { display: flex; align-items: center; gap: 6px; flex: none; }
  .stepper button { width: 34px; height: 34px; border-radius: 999px; border: 1px solid rgba(241,231,210,0.3); background: transparent; color: #F1E7D2; font: 600 18px Figtree, sans-serif; cursor: pointer; }
  .stepper output { min-width: 86px; text-align: center; font-weight: 700; font-variant-numeric: tabular-nums; }
  .chips { list-style: none; margin: 6px 0 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; }
  .chips li { display: flex; align-items: center; gap: 8px; height: 34px; padding: 0 6px 0 12px; border-radius: 999px; background: rgba(12,10,8,0.26); border: 1px solid rgba(241,231,210,0.12); font-size: 14px; }
  .chips li:not(:has(button)) { padding-right: 12px; }
  .chips i { width: 9px; height: 9px; border-radius: 50%; }
  .chips button { width: 24px; height: 24px; border: 0; border-radius: 999px; background: transparent; color: #C9BEA6; font-size: 16px; cursor: pointer; }
  .chips button:hover { background: rgba(241,231,210,0.12); color: #F1E7D2; }
  .add { display: flex; gap: 8px; margin-top: 6px; }
  .add input { flex: 1; height: 38px; padding: 0 12px; border-radius: 10px; border: 1px solid rgba(241,231,210,0.2); background: rgba(12,10,8,0.26); color: #F1E7D2; font: 15px Figtree, sans-serif; }
  .add button, .btn { height: 38px; padding: 0 16px; border-radius: 999px; border: 0; background: var(--cta); color: #F6EEDC; box-shadow: 0 2px 0 var(--cta-shadow); font: 600 14px Figtree, sans-serif; cursor: pointer; }
  .msg { margin: 4px 0 0; font-size: 13px; color: #E9DCBC; }
  .sw { display: flex; align-items: center; justify-content: space-between; gap: 16px; width: 100%; min-height: 36px; padding: 0; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; }
  .knob { flex: none; width: 40px; height: 24px; border-radius: 999px; background: #8F846E; position: relative; transition: background-color 140ms; }
  .knob span { position: absolute; left: 3px; top: 3px; width: 18px; height: 18px; border-radius: 50%; background: #F6EEDC; transition: transform 140ms; }
  .knob.on { background: #6E8E48; }
  .knob.on span { transform: translateX(16px); }
  .warn { display: flex; align-items: center; gap: 12px; margin-top: 8px; padding: 10px 12px; border-radius: 10px; background: rgba(217,138,95,0.18); font-size: 14px; }
  .cams { display: flex; flex-direction: column; gap: 6px; margin-top: 6px; }
  .cams button { height: 40px; padding: 0 14px; border-radius: 10px; border: 1px solid rgba(241,231,210,0.16); background: rgba(12,10,8,0.26); color: #F1E7D2; font: 15px Figtree, sans-serif; text-align: left; cursor: pointer; }
  .cams button.on { border-color: #E3B341; box-shadow: 0 0 0 2px #E3B341; }
  .lists :global(h3) { margin: 0; font-size: 15px; }
  .lists :global(button) { color: #E3B341; background: transparent; border: 0; cursor: pointer; font: inherit; }
  .lists :global(input[type="text"]), .lists :global(input:not([type])) { height: 36px; padding: 0 10px; border-radius: 10px; border: 1px solid rgba(241,231,210,0.2); background: rgba(12,10,8,0.26); color: #F1E7D2; }
  button:focus-visible, input:focus-visible { outline: 3px solid #E3B341; outline-offset: 2px; }
  @media (prefers-reduced-motion: reduce) { .knob, .knob span { transition: none; } }
</style>
