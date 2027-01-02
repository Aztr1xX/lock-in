<script lang="ts">
  // Settings. The Focus screen has its own two sheets (what to pick, and the preview); every other
  // section is one sheet as wide as the page, with its cards in two columns. Everything saves as it changes.
  import FocusSettings from "./FocusSettings.svelte";
  import type { Light } from "../ui/daylight";
  import AboutSettings from "./AboutSettings.svelte";
  import Backup from "./Backup.svelte";
  import BlockingSettings from "./BlockingSettings.svelte";
  import { store, inTauri } from "../game/store.svelte";
  import { T } from "../game/tuning";
  import { preview } from "../lib/alerts";
  import { subjectColor } from "../game/content";
  import { invoke } from "@tauri-apps/api/core";
  import { updater, checkNow, installUpdate, ago, THIS_VERSION_NOTES } from "../lib/updater.svelte";
  import { hm } from "../game/view";
  import { arrows } from "../ui/arrows";
  import { FULL_TEXT, cleanSubject, subjectsFull } from "../ui/subjects";
  import { onMount, tick } from "svelte";

  type Section = "focus" | "rounds" | "blocking" | "camera" | "backup" | "updates" | "about";
  let { cameras = [], camId = "", guard = "ok", section: first = "focus", onpickcam, onguardchanged, ontips, L }:
    { L: Light; cameras?: { id: string; name: string }[]; camId?: string; guard?: "ok" | "missing" | "outdated" | "unknown"; section?: Section; onpickcam?: (id: string) => void; onguardchanged?: () => void | Promise<void>; ontips?: () => void } = $props();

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
    : upd.kind === "ready" ? "Restarting takes a few seconds. Your garden, gardener and rounds stay as they are."
    : upd.kind === "downloading" ? "It downloads in the background. Keep studying; you can install it when it's done."
    : inTauri ? `Study Shrub looks by itself when it opens and every 15 minutes${updater.checkedAt ? `. Last checked ${ago(updater.checkedAt, now)}.` : "."}` : "");

  let section = $state<Section>(first);
  const TABS: [Section, string][] = [["focus", "Focus screen"], ["rounds", "Rounds"], ["blocking", "Blocking"], ["camera", "Camera"], ["backup", "Backup"], ["updates", "Updates"], ["about", "About"]];
  const st = $derived(store.data.settings);
  /** The Focus screen has a page of its own, so the tabs are drawn again on the way there and back: keep your place on them. */
  async function open(to: Section) {
    const kept = document.activeElement?.closest(".tabs");
    section = to;
    await tick();
    if (kept && !kept.isConnected) document.querySelector<HTMLElement>('.frame [role="tab"][aria-selected="true"]')?.focus();
  }

  // ---------- rounds ----------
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
    const n = cleanSubject(newSubject);
    if (!n) { subjectMsg = "Type a subject name first."; return; }
    if (st.subjects.some((s) => s.toLowerCase() === n.toLowerCase())) { subjectMsg = `${n} is already on your list.`; return; }
    if (!store.addSubject(n)) return; // full: the card says so
    newSubject = ""; subjectMsg = "";
  }
  let chips = $state<HTMLElement>();
  async function removeSubject(n: string) {
    if (n === "General") return;
    const at = [...chips!.querySelectorAll("button")].findIndex((b) => b === document.activeElement);
    store.setSettings({ subjects: st.subjects.filter((s) => s !== n), subject: st.subject === n ? "General" : st.subject });
    subjectMsg = "";
    await tick();
    // the keyboard carries on from the next one
    const left = chips?.querySelectorAll("button");
    if (at >= 0) (left?.[Math.min(at, left.length - 1)] ?? chips?.parentElement?.querySelector("input"))?.focus();
  }

  // ---------- camera ----------
  function setFlip(h: boolean, v: boolean) {
    store.setSettings({ flipH: h, flipV: v });
    if (inTauri) invoke("camera_set_flip", { horizontal: h, vertical: v }).catch(() => {});
  }
</script>

{#snippet tabs()}
  <div class="tabs" role="tablist" aria-label="Settings sections" use:arrows={{ items: "button", pick: true }}>
    {#each TABS as [k, label]}<button type="button" role="tab" aria-selected={section === k} class:on={section === k} onclick={() => open(k)}>{label}{#if k === "updates" && upd.kind === "ready"}<span class="tdot" role="img" aria-label="update ready"></span>{/if}</button>{/each}
  </div>
{/snippet}

{#if section === "focus"}
  <div class="frame"><FocusSettings {tabs} {L} /></div>
{:else}
  <div class="frame page">
    <div class="sheet">
      <div class="head">{@render tabs()}
        <h1>{TABS.find(([k]) => k === section)![1]}</h1>
        <span class="sub">{section === "rounds" ? "Your focus time, breaks and subjects." : section === "blocking" ? "What stays closed while a round runs. Sites open again in the break." : section === "backup" ? "So a lost or broken PC never costs you your garden." : section === "about" ? "Your licence, your privacy and what Study Shrub is made with." : section === "updates" ? "Which version you're on, and anything newer." : "The camera spots your phone and when you step away. Nothing is recorded or sent anywhere."}</span>
      </div>

      <div class="body {section}" role="tabpanel" aria-label={TABS.find(([k]) => k === section)![1]}>
      {#if section === "backup"}<Backup />
      {:else if section === "about"}<AboutSettings />
      {:else if section === "rounds"}
        <div class="stack">
        <section class="card">
          <div class="line"><span><b>Round length</b></span>
            <span class="stepper"><button type="button" aria-label="Round length, 5 minutes less" onclick={() => step("roundMin", -5, T.minRoundMin, T.maxSetRoundMin)}>−</button><output aria-live="polite">{st.roundMin} min</output><button type="button" aria-label="Round length, 5 minutes more" onclick={() => step("roundMin", 5, T.minRoundMin, T.maxSetRoundMin)}>+</button></span></div>
          <div class="line"><span><b>Break length</b></span>
            <span class="stepper"><button type="button" aria-label="Break length, 1 minute less" onclick={() => step("breakMin", -1, 1, 30)}>−</button><output aria-live="polite">{st.breakMin} min</output><button type="button" aria-label="Break length, 1 minute more" onclick={() => step("breakMin", 1, 1, 30)}>+</button></span></div>
          <div class="line"><span><b>Daily goal</b><small>XP is doubled for the first 2 h each day.</small></span>
            <span class="stepper"><button type="button" aria-label="Daily goal, 15 minutes less" onclick={() => step("goalMin", -15, 15, 720)}>−</button><output aria-live="polite">{hm(st.goalMin)}</output><button type="button" aria-label="Daily goal, 15 minutes more" onclick={() => step("goalMin", 15, 15, 720)}>+</button></span></div>
        </section>
        <section class="card">
          <b>When a round or break ends</b>
          <button type="button" class="sw" role="switch" aria-checked={st.chime} onclick={() => { store.setSettings({ chime: !st.chime }); if (store.data.settings.chime) preview("round"); }}>
            <span>Play soft sounds</span><span class="knob" class:on={st.chime}><span></span></span></button>
          {#if st.chime}
            <div class="vol"><label for="volume">Volume</label>
              <input id="volume" type="range" min="0" max="100" step="5" value={st.volume} style="--v: {st.volume}%" aria-valuetext={st.volume ? `${st.volume}%` : "Silent"} oninput={(e) => store.setSettings({ volume: +e.currentTarget.value })} onchange={() => preview("round")} />
              <output for="volume">{st.volume ? `${st.volume}%` : "Silent"}</output></div>
            <div class="hear" role="group" aria-label="Hear a sound"><span>Hear it:</span>
              <button type="button" onclick={() => preview("round")}>Round ends</button>
              <button type="button" onclick={() => preview("break")}>Break ends</button>
              <button type="button" onclick={() => preview("happy")}>Bloom or beaten pest</button></div>
          {/if}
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
          <b>Subjects</b>
          <form class="add" onsubmit={addSubject}><input bind:value={newSubject} maxlength="40" placeholder="Add a subject" aria-label="New subject" /><button type="submit">Add</button></form>
          <p class="msg" role="status">{subjectsFull(st.subjects.length) ? FULL_TEXT.replace(" in Settings", "") : subjectMsg}</p>
          <ul class="chips" bind:this={chips}>
            {#each st.subjects as n (n)}<li><i style="background: {subjectColor(n, st.subjects)}"></i><span>{n}</span>{#if n !== "General"}<button type="button" aria-label="Remove {n}" onclick={() => removeSubject(n)}>×</button>{/if}</li>{/each}
          </ul>
        </section>
        <section class="card">
          <button type="button" class="sw" role="switch" aria-checked={st.miniTimer} onclick={() => store.setSettings({ miniTimer: !st.miniTimer })}>
            <span><b>Small timer on top</b><small>While Study Shrub is behind other windows, the time stays in a small strip over them. Drag it where you like.</small></span><span class="knob" class:on={st.miniTimer}><span></span></span></button>
        </section>
        <section class="card">
          <div class="line"><span><b>Shrubert's tips</b><small>One short tip the first time you open each tab.</small></span>
            <button type="button" class="ghost-btn" onclick={() => ontips?.()}>Show them again</button></div>
        </section>
        </div>
      {:else if section === "blocking"}<BlockingSettings {guard} onchanged={onguardchanged} />
      {:else if section === "camera"}
        <div class="stack">
        <section class="card">
          <button type="button" class="sw" role="switch" aria-checked={st.camera} onclick={() => store.setSettings({ camera: !st.camera })}>
            <span><b>Use the camera in rounds</b><small>The clock waits while you're away and your phone gets noticed. Off, the timer just runs.</small></span><span class="knob" class:on={st.camera}><span></span></span></button>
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
        <div class="stack">
        <section class="card">
          <b>Camera</b><small>If you use NVIDIA Broadcast, pick its camera so the blur stays on.</small>
          {#if cameras.length}
            <div class="cams" role="radiogroup" aria-label="Camera" use:arrows={{ items: "button", pick: true }}>
              {#each cameras as c (c.id)}<button type="button" role="radio" aria-checked={c.id === camId} class:on={c.id === camId} onclick={() => onpickcam?.(c.id)}>{c.name}</button>{/each}
            </div>
          {:else}<p class="msg">{inTauri ? "No camera found. Plug one in and come back to this page." : "Cameras show up in the installed app."}</p>{/if}
        </section>
        <section class="card">
          <b>Picture</b><small>If you look mirrored or upside down.</small>
          <button type="button" class="sw" role="switch" aria-checked={st.flipH} onclick={() => setFlip(!st.flipH, st.flipV)}>
            <span>Flip left to right</span><span class="knob" class:on={st.flipH}><span></span></span></button>
          <button type="button" class="sw" role="switch" aria-checked={st.flipV} onclick={() => setFlip(st.flipH, !st.flipV)}>
            <span>Flip upside down</span><span class="knob" class:on={st.flipV}><span></span></span></button>
        </section>
        </div>
      {:else if section === "updates"}
        <section class="card upd">
          <div class="ver">
            <span class="ver-l">You're on</span>
            <span class="ver-n">{updater.current ? `Study Shrub ${updater.current}` : "Study Shrub"}</span>
            {#if updater.dir}<small class="dir">Installed in {updater.dir}</small>{/if}
          </div>
          <div class="now">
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
          <small>Updates are signed with Study Shrub's own key, so a download that's been tampered with is refused.</small>
          </div>
        </section>
        {#if (upd.kind === "ready" || upd.kind === "downloading") && upd.notes?.length}
          <section class="card wide">
            <b>What's new in {upd.version}</b>
            <ul class="notes">{#each upd.notes as n}<li>{n}</li>{/each}</ul>
          </section>
        {/if}
        {#if THIS_VERSION_NOTES.length}
          <section class="card wide">
            <b>New in {updater.current ? `${updater.current}, the version you have` : "this version"}</b>
            <ul class="notes">{#each THIS_VERSION_NOTES as n}<li>{n}</li>{/each}</ul>
          </section>
        {/if}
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
  .body > :global(.wide), .body.backup > :global(.card:last-child) { grid-column: 1 / -1; }
  .stack { min-width: 0; }
  .head { display: flex; flex-direction: column; gap: 4px; }
  h1 { margin: 0; font: 600 var(--fs-display) Fraunces, Georgia, serif; font-variation-settings: "SOFT" 100; }
  .sub { font-size: var(--fs-body); color: var(--ink-soft); }
  .head { padding-bottom: 12px; }
  .tabs { display: flex; gap: 2px; max-width: 100%; box-sizing: border-box; padding: 4px; margin-bottom: 10px; align-self: flex-start; border-radius: 999px; background: rgba(12,10,8,0.26); }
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
  .chips li { max-width: 100%; box-sizing: border-box; display: flex; align-items: center; gap: 8px; height: 34px; padding: 0 6px 0 12px; border-radius: 999px; background: rgba(12,10,8,0.26); border: 1px solid rgba(241,231,210,0.12); font-size: var(--fs-body); }
  .chips li:not(:has(button)) { padding-right: 12px; }
  .chips span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .chips i { flex: none; width: 9px; height: 9px; border-radius: 50%; }
  .chips button { flex: none; width: 24px; height: 24px; border: 0; border-radius: 999px; background: transparent; color: var(--ink-soft); font-size: var(--fs-body); cursor: pointer; }
  .chips button:hover { background: rgba(241,231,210,0.12); color: #F1E7D2; }
  .add { display: flex; gap: 8px; margin-top: 6px; }
  .add input { flex: 1; height: 38px; padding: 0 12px; border-radius: 10px; border: 1px solid rgba(241,231,210,0.2); background: rgba(12,10,8,0.26); color: #F1E7D2; font: var(--fs-body) Figtree, sans-serif; }
  .add button, .btn { height: 38px; padding: 0 16px; border-radius: 999px; border: 0; background: var(--cta); color: #F6EEDC; box-shadow: 0 2px 0 var(--cta-shadow); font: 600 var(--fs-body) Figtree, sans-serif; cursor: pointer; }
  .msg:empty { display: none; }
  .msg { margin: 4px 0 0; font-size: var(--fs-small); color: #E9DCBC; }
  .sw { display: flex; align-items: center; justify-content: space-between; gap: 16px; width: 100%; min-height: 36px; padding: 0; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; }
  .vol { display: flex; align-items: center; gap: 14px; min-height: 36px; }
  .vol output { flex: none; width: 48px; text-align: right; font-weight: 700; font-variant-numeric: tabular-nums; }
  .vol input { flex: 1; min-width: 0; height: 24px; margin: 0; appearance: none; background: none; cursor: pointer; border-radius: 999px; }
  .vol input::-webkit-slider-runnable-track { height: 8px; border-radius: 999px; background: linear-gradient(90deg, #6e8e48 var(--v), #8f846e var(--v)); }
  .vol input::-webkit-slider-thumb { appearance: none; width: 20px; height: 20px; margin-top: -6px; border-radius: 50%; background: #f6eedc; box-shadow: 0 0 0 2px #1e1a14; }
  .hear { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 8px; }
  .hear span { font-size: var(--fs-small); color: var(--ink-soft); }
  .hear button { height: 34px; padding: 0 14px; border-radius: 999px; border: 1px solid rgba(241,231,210,0.3); background: transparent; color: #F1E7D2; font: 600 var(--fs-small) var(--font-body); cursor: pointer; }
  .hear button:hover { background: rgba(241,231,210,0.1); }
  .knob { flex: none; width: 40px; height: 24px; border-radius: 999px; background: #8F846E; position: relative; transition: background-color 140ms; }
  .knob span { position: absolute; left: 3px; top: 3px; width: 18px; height: 18px; border-radius: 50%; background: #F6EEDC; transition: transform 140ms; }
  .knob.on { background: #6E8E48; }
  .knob.on span { transform: translateX(16px); }
  .cams { display: flex; flex-direction: column; gap: 6px; margin-top: 6px; }
  .cams button { height: 40px; padding: 0 14px; border-radius: 10px; border: 1px solid rgba(241,231,210,0.16); background: rgba(12,10,8,0.26); color: #F1E7D2; font: var(--fs-body) Figtree, sans-serif; text-align: left; cursor: pointer; }
  .cams button.on { border-color: var(--leaf); box-shadow: 0 0 0 2px var(--leaf); }
  .tabs button { position: relative; white-space: nowrap; }
  /* seven tabs fit across the narrower Focus screen sheet too */
  :global(.picks) .tabs button { padding: 0 10px; }
  :global(:root[data-big-text]) .tabs button { padding: 0 8px; }
  :global(:root[data-big-text] .picks) .tabs button { padding: 0 4px; }
  .tdot { display: inline-block; width: 7px; height: 7px; margin-left: 6px; border-radius: 50%; background: #E3B341; vertical-align: 1px; }
  .upd { grid-column: 1 / -1; display: grid; grid-template-columns: subgrid; align-items: center; }
  .now { display: flex; flex-direction: column; gap: 10px; }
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
  .notes { margin: 6px 0 0; padding: 0 0 0 18px; columns: 2; column-gap: 44px; font-size: var(--fs-body); line-height: 1.45; }
  .notes li { margin-bottom: 8px; break-inside: avoid; }
  .notes li::marker { color: #9DBB6A; }
  button:focus-visible, input:focus-visible { outline: 3px solid #E3B341; outline-offset: 2px; }
  @media (prefers-reduced-motion: reduce) { .knob, .knob span, .bar > div { transition: none; } }
</style>
