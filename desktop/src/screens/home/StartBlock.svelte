<script lang="ts" module>
  const picked = new Set<string>();
</script>

<script lang="ts">
  // The middle of Home: one quiet line, the Start button, and under it the round's settings as
  // a single line you can click into (subject, length, camera, blocking). Start counts down
  // 3, 2, 1 so a mis-click can be cancelled.
  import { store } from "../../game/store.svelte";
  import { subjectColor } from "../../game/view";
  import SubjectList from "../../ui/SubjectList.svelte";
  import { FULL_TEXT, cleanSubject, subjectRows, subjectsFull } from "../../ui/subjects";
  import { run } from "../../round/run.svelte";
  import { mayStart } from "../../lib/licence.svelte";

  let { line, against = "", cameras = [], camId = "", guard = "ok", onstart, onpress, oncancel, onpickcam, onsetupguard }:
    { line: string; against?: string; cameras?: { id: string; name: string }[]; camId?: string; guard?: "ok" | "missing" | "outdated" | "unknown";
      onstart?: () => void; onpress?: () => void; oncancel?: () => void; onpickcam?: (id: string) => void; onsetupguard?: () => void } = $props();

  const g = $derived(store.game);
  const set = $derived(store.data.settings);
  // the exam plan picks the subject: whenever the next block in today's plan changes, Start
  // switches to it (once, so a subject you pick yourself stays picked)
  const pn = $derived(store.plan);
  const next = $derived(pn?.next ?? null);
  $effect(() => {
    if (!next) return;
    const k = `${g.today}:${next.examId}:${next.kind}`;
    if (picked.has(k)) return;
    picked.add(k);
    if (set.subject !== next.subject) store.setSettings({ subject: next.subject });
  });
  const rounds = $derived(g.days.get(g.today)?.rounds ?? 0);
  const label = $derived(rounds === 0 ? "Start focusing" : `Start round ${rounds + 1}`);
  const lenText = $derived(set.countUp ? "Count up" : `${set.roundMin} min`);

  // a round's start cuts the browsers' connections once (guard/BLOCKING.md). Said before your first one
  const heads = $derived(set.blocking && guard === "ok" && !store.data.seen.uploads);

  // 3, 2, 1
  let count = $state(0);
  let timer = 0;
  function start() {
    if (count > 0 || !mayStart()) return;
    open = null;
    onpress?.();
    count = 3;
    timer = window.setInterval(() => {
      count--;
      if (count <= 0) { clearInterval(timer); count = 0; if (heads) store.markSeen("uploads"); onstart?.(); }
    }, 1000);
  }
  function cancel() { clearInterval(timer); count = 0; oncancel?.(); }
  $effect(() => () => clearInterval(timer));

  // the settings line and its pop-overs
  let open = $state<"subject" | "length" | "camera" | null>(null);
  const toggle = (k: "subject" | "length" | "camera") => (open = open === k ? null : k);
  const cams = $derived(cameras);
  const camOn = $derived(set.camera && cams.length > 0);
  const camName = $derived(camOn ? (cams.find((c) => c.id === camId) ?? cams[0]).name : cams.length ? "No camera" : "No camera");
  function pickSubject(subject: string) { store.setSettings({ subject }); open = null; }
  function addSubject(typed: string): string | null {
    const name = cleanSubject(typed);
    if (!name) return "Use letters or numbers in the name.";
    if (!store.addSubject(name)) return FULL_TEXT;
    // one that was on the list already is picked as it's written there
    pickSubject(store.data.settings.subjects.find((n) => n.toLowerCase() === name.toLowerCase()) ?? name);
    return null;
  }
  function onkey(e: KeyboardEvent) {
    if (run.phase !== "idle") return; // Home is still fading out under the round
    if (e.key === "Escape" && open && open !== "subject") open = null; // the subject list sees to its own
    // Space starts a round from anywhere on Home that isn't a control of its own
    const el = e.target as HTMLElement | null;
    if (e.key === " " && !e.repeat && count === 0 && !open && (!el || el === document.body || !el.closest("button, input, select, textarea, a, [role=dialog], [contenteditable]"))) {
      e.preventDefault();
      start();
    }
  }
  function outside(node: HTMLElement) {
    const f = (e: PointerEvent) => { if (open && !node.contains(e.target as Node)) open = null; };
    document.addEventListener("pointerdown", f);
    return { destroy: () => document.removeEventListener("pointerdown", f) };
  }
</script>

<svelte:window onkeydown={onkey} />

<div class="sb" class:open>
  <h1 class="line rd-ink">{line}</h1>
  <div class="go">
    {#if count === 0}
      <button type="button" class="start" onclick={start} aria-label="{label}: {set.subject}, {set.countUp ? 'counting up' : set.roundMin + ' minutes'}{against}">
        <span class="label">{label}</span>
      </button>
    {:else}
      <div class="start counting" role="status" aria-live="assertive"><span class="label">Starting in {count}</span></div>
      <button type="button" class="ghost-btn cancel" onclick={cancel}>Cancel</button>
    {/if}
  </div>

  <div class="setup" use:outside role="group" aria-label="This round">
    <div class="seg">
      <button type="button" class="opt" aria-haspopup="dialog" aria-expanded={open === "subject"} aria-label="Subject: {set.subject}" onclick={() => toggle("subject")}><i class="dot" style="background: {subjectColor(set.subject, set.subjects)}"></i><span class="subj">{set.subject}</span></button>
      {#if open === "subject"}<SubjectList rows={subjectRows(g, set.subjects)} value={set.subject} onpick={pickSubject} onadd={addSubject} full={subjectsFull(set.subjects.length) ? FULL_TEXT : ""} onclose={() => (open = null)} />{/if}
    </div>
    <span class="sep" aria-hidden="true"></span>
    <div class="seg">
      <button type="button" class="opt" aria-haspopup="true" aria-expanded={open === "length"} aria-label="Round length: {lenText}" onclick={() => toggle("length")}>
        <svg aria-hidden="true" viewBox="0 0 24 24" width="15" height="15"><circle cx="12" cy="13" r="8"></circle><path d="M12 9v4.5l2.5 1.5M10 2.5h4"></path></svg>{lenText}</button>
      {#if open === "length"}
        <div class="pop" role="radiogroup" aria-label="Round length">
          <button type="button" role="radio" class="row" aria-checked={!set.countUp && set.roundMin === 25} class:on={!set.countUp && set.roundMin === 25} onclick={() => { store.setSettings({ roundMin: 25, breakMin: 5, countUp: false }); open = null; }}><span class="nm">25 min focus</span><span class="aside">5 min break</span></button>
          <button type="button" role="radio" class="row" aria-checked={!set.countUp && set.roundMin === 50} class:on={!set.countUp && set.roundMin === 50} onclick={() => { store.setSettings({ roundMin: 50, breakMin: 10, countUp: false }); open = null; }}><span class="nm">50 min focus</span><span class="aside">10 min break</span></button>
          {#if ![25, 50].includes(set.roundMin)}
            <button type="button" role="radio" class="row" aria-checked={!set.countUp} class:on={!set.countUp} onclick={() => { store.setSettings({ countUp: false }); open = null; }}><span class="nm">{set.roundMin} min focus</span><span class="aside">{set.breakMin} min break</span></button>
          {/if}
          <button type="button" role="radio" class="row" aria-checked={set.countUp} class:on={set.countUp} onclick={() => { store.setSettings({ countUp: true }); open = null; }}><span class="nm">Count up</span><span class="aside">no clock to beat</span></button>
        </div>
      {/if}
    </div>
    <span class="sep" aria-hidden="true"></span>
    <div class="seg">
      <button type="button" class="opt" aria-haspopup="true" aria-expanded={open === "camera"} aria-label="Camera: {camName}" onclick={() => toggle("camera")}>
        <svg aria-hidden="true" viewBox="0 0 24 24" width="15" height="15"><path d="M3 8a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><path d="M16 10l5-3v10l-5-3"></path></svg><span class="cam">{camName}</span></button>
      {#if open === "camera"}
        <div class="pop" role="radiogroup" aria-label="Camera">
          {#each cams as c (c.id)}
            <button type="button" role="radio" class="row" aria-checked={camOn && c.id === camId} class:on={camOn && c.id === camId} onclick={() => { onpickcam?.(c.id); store.setSettings({ camera: true }); open = null; }}><span class="nm">{c.name}</span></button>
          {/each}
          <button type="button" role="radio" class="row" aria-checked={!camOn} class:on={!camOn} onclick={() => { store.setSettings({ camera: false }); open = null; }}><span class="nm">No camera this round</span></button>
          {#if !cams.length}<p class="hint">No camera found. Plug one in, or pick NVIDIA Broadcast in Settings if you use it.</p>{/if}
        </div>
      {/if}
    </div>
    <span class="sep" aria-hidden="true"></span>
    {#if guard === "missing" || guard === "outdated"}
      <button type="button" class="opt warn" title={guard === "outdated" ? "Blocking has an update too. Windows asks you to allow it once." : undefined} onclick={() => onsetupguard?.()}>
        <svg aria-hidden="true" viewBox="0 0 24 24" width="15" height="15"><path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"></path></svg>{guard === "outdated" ? "Update blocking" : "Set up blocking"}</button>
    {:else}
      <button type="button" class="opt" role="switch" aria-checked={set.blocking} onclick={() => store.setSettings({ blocking: !set.blocking })}>
        <svg aria-hidden="true" viewBox="0 0 24 24" width="15" height="15"><path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"></path>{#if set.blocking}<path d="M8.5 12l2.5 2.5 4.5-5"></path>{/if}</svg>{set.blocking ? "Blocking on" : "Blocking off"}</button>
    {/if}
  </div>
  {#if heads}<p class="heads"><b>Before your first round with blocking:</b> starting it cuts your browser's connections for a moment. Let uploads finish first, and open online tests after you've started.</p>{/if}
</div>

<style>
  .sb { width: 100%; container-type: inline-size; display: flex; flex-direction: column; align-items: center; gap: 14px; }
  .sb.open { position: relative; z-index: 5; } /* what opens here lies over the panel, the signs and the speech bubble */
  .line { margin: 0; font: 500 var(--fs-lead)/1.3 var(--font-display); font-variation-settings: "SOFT" 100; text-align: center; max-width: 560px; }
  .go { display: flex; align-items: center; gap: 10px; height: 76px; }
  .start { height: 72px; min-width: 300px; padding: 0 44px; border: 0; border-radius: 999px; background: var(--cta); color: #fbf4e4; cursor: pointer;
    box-shadow: 0 5px 0 var(--cta-shadow), 0 18px 34px -16px rgba(0, 0, 0, 0.6); transition: transform 120ms, box-shadow 120ms, background-color 140ms; display: grid; place-items: center; }
  .start:hover { background: var(--cta-hi); }
  .start:active { transform: translateY(3px); box-shadow: 0 2px 0 var(--cta-shadow), 0 10px 24px -16px rgba(0, 0, 0, 0.6); }
  .start:focus-visible { outline: 3px solid var(--focus-sky); outline-offset: 4px; }
  .label { font: 600 var(--fs-display) var(--font-display); font-variation-settings: "SOFT" 100; letter-spacing: 0.01em; }
  .counting { background: #2f4a22; cursor: default; box-shadow: 0 5px 0 #1e3016; }
  .cancel { height: 48px; padding: 0 20px; background: var(--paper-panel); }

  .setup { position: relative; display: flex; align-items: center; max-width: 100%; box-sizing: border-box; gap: 2px; padding: 4px; border-radius: 999px; background: var(--paper-panel); border: 1px solid var(--paper-edge); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); }
  /* a small window: the settings take two lines instead of running under the cards beside them */
  @container (max-width: 520px) {
    .setup { flex-wrap: wrap; justify-content: center; border-radius: 22px; }
    .setup .sep { display: none; }
  }
  .heads { box-sizing: border-box; max-width: 460px; margin: 0; padding: 10px 16px; border: 1px solid var(--paper-edge); border-radius: 16px; background: var(--paper-panel); color: var(--ink-soft); font: 500 var(--fs-small)/1.45 var(--font-body); }
  .heads b { color: var(--ink-on-panel); }
  .seg { position: relative; flex: none; }
  /* a long subject is the part that gives way */
  .seg:first-child { flex: 0 1 auto; min-width: 0; }
  .seg:first-child .opt { max-width: 100%; }
  .subj { min-width: 3em; overflow: hidden; text-overflow: ellipsis; }
  .sep { width: 1px; height: 18px; background: var(--paper-edge); }
  .opt { display: flex; align-items: center; gap: 7px; height: 34px; padding: 0 9px; border: 0; border-radius: 999px; background: transparent; color: var(--ink-on-panel); font: 600 var(--fs-body) var(--font-body); cursor: pointer; white-space: nowrap; }
  .opt:hover, .opt[aria-expanded="true"] { background: var(--hover-on-panel); }
  .opt:focus-visible, .row:focus-visible { outline: 3px solid var(--focus); outline-offset: 1px; }
  .opt svg { fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; flex: none; }
  .opt.warn { color: var(--warn-ink); }
  .cam { max-width: 128px; overflow: hidden; text-overflow: ellipsis; }
  .dot { width: 9px; height: 9px; border-radius: 50%; flex: none; display: inline-block; }
  .pop { position: absolute; top: calc(100% + 8px); left: 50%; transform: translateX(-50%); z-index: 30; min-width: 240px; display: flex; flex-direction: column; gap: 2px; padding: 6px;
    border-radius: 16px; background: var(--grain), #221f19; border: 1px solid var(--paper-edge); box-shadow: 0 18px 40px -14px rgba(0, 0, 0, 0.65); animation: pop-in 160ms var(--ease-out); }
  @keyframes pop-in { from { opacity: 0; transform: translate(-50%, -4px); } }
  .row { display: flex; align-items: center; gap: 10px; height: 38px; padding: 0 10px; border: 0; border-radius: 10px; background: transparent; color: var(--ink-on-panel); font: 500 var(--fs-body) var(--font-body); cursor: pointer; text-align: left; }
  .row:hover { background: var(--hover-on-panel); }
  .row.on { background: rgba(244, 236, 218, 0.14); font-weight: 650; }
  .nm { flex: 1; white-space: nowrap; }
  .aside { font-size: var(--fs-small); color: var(--ink-soft); white-space: nowrap; }
  .hint { margin: 4px 8px 6px; font-size: var(--fs-small); color: var(--ink-soft); max-width: 240px; }
  @media (prefers-reduced-motion: reduce) { .start, .pop { transition: none; animation: none; } }
</style>
