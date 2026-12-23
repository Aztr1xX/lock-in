<script lang="ts" module>
  const picked = new Set<string>();
</script>

<script lang="ts">
  // The middle of Home: one quiet line, the Start button, and under it the round's settings as
  // a single line you can click into (subject, length, camera, blocking). Start counts down
  // 3, 2, 1 so a mis-click can be cancelled.
  import { store } from "../../game/store.svelte";
  import { subjectColor, hm } from "../../game/view";
  import { addDays, dayKey } from "../../game/engine";
  import { T } from "../../game/tuning";
  import { run } from "../../round/run.svelte";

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
  const fromPlan = $derived(!!next && next.subject === set.subject);
  const rounds = $derived(g.days.get(g.today)?.rounds ?? 0);
  const label = $derived(rounds === 0 ? "Start focusing" : `Start round ${rounds + 1}`);
  const lenText = $derived(set.countUp ? "Count up" : `${set.roundMin} min`);

  // the week streak: weeks in a row with 2 or more study days (25+ min each)
  const sk = $derived(g.streak);
  const need = $derived(Math.max(0, T.weekStreakDays - sk.weekDays));
  const wk = (n: number) => `${n} ${n === 1 ? "week" : "weeks"}`;
  const streakText = $derived(
    sk.weeks > 0
      ? need === 0 ? `${wk(sk.weeks)} in a row` : `${wk(sk.weeks)} in a row · ${need === 1 ? "1 more day" : need + " more days"} this week keeps it`
      : need === 0 ? "1 week in a row" : `${need === 1 ? "1 more day" : need + " study days"} this week ${need === 1 ? "starts" : "start"} a streak`,
  );
  // a milestone (4, 12, 26, 52 weeks) glows for the day it's reached
  const milestone = $derived([...sk.weekMilestones].reverse().find((m) => { if (sk.weeks < m) return false; const at = store.data.seen[`weekms:${m}`]; return !at || dayKey(at) === g.today; }) ?? null);
  $effect(() => { if (milestone && !store.data.seen[`weekms:${milestone}`]) store.markSeen(`weekms:${milestone}`); });

  // 3, 2, 1
  let count = $state(0);
  let timer = 0;
  function start() {
    if (count > 0) return;
    open = null;
    onpress?.();
    count = 3;
    timer = window.setInterval(() => {
      count--;
      if (count <= 0) { clearInterval(timer); count = 0; onstart?.(); }
    }, 1000);
  }
  function cancel() { clearInterval(timer); count = 0; oncancel?.(); }
  $effect(() => () => clearInterval(timer));

  // the settings line and its pop-overs
  let open = $state<"subject" | "length" | "camera" | null>(null);
  const toggle = (k: "subject" | "length" | "camera") => (open = open === k ? null : k);
  const cams = $derived(cameras);
  const camOn = $derived(set.camera && cams.length > 0);
  const camName = $derived(camOn ? (cams.find((c) => c.id === camId) ?? cams[0]).name : cams.length ? "No camera" : "No camera found");
  const weekOf = (n: string) => {
    let m = 0;
    for (let i = 0; i < 7; i++) m += g.days.get(addDays(g.today, -i))?.subjects[n] ?? 0;
    return m ? `${hm(m)} this week` : "";
  };
  let adding = $state(false), newSubject = $state("");
  function addSubject(e: SubmitEvent) {
    e.preventDefault();
    const name = newSubject.trim().slice(0, 24);
    if (!name) { adding = false; return; }
    const found = set.subjects.find((n) => n.toLowerCase() === name.toLowerCase());
    store.setSettings({ subjects: found ? set.subjects : [...set.subjects, name], subject: found ?? name });
    newSubject = ""; adding = false; open = null;
  }
  function onkey(e: KeyboardEvent) {
    if (run.phase !== "idle") return; // Home is still fading out under the round
    if (e.key === "Escape" && open) open = null;
    // Space starts a round from anywhere on Home that isn't a control of its own
    const el = e.target as HTMLElement | null;
    if (e.key === " " && !e.repeat && count === 0 && !open && !adding && (!el || el === document.body || !el.closest("button, input, select, textarea, a, [role=dialog], [contenteditable]"))) {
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

<div class="sb">
  <p class="line rd-ink">{line}</p>
  <p class="wkstreak" class:ms={milestone} title="Weeks in a row with {T.weekStreakDays} or more study days of 25 minutes or more. Your longest daily run is in Stats.">
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M8 14.5C4 12 2.5 9 3.5 5.5 5.5 6 7 7.5 8 9.5 9 7.5 10.5 6 12.5 5.5 13.5 9 12 12 8 14.5Z"></path><path d="M8 9.5V2.5" fill="none"></path></svg>
    {#if milestone}<strong>{wk(milestone)} in a row!</strong>{:else}{streakText}{/if}
  </p>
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
      <button type="button" class="opt" aria-haspopup="true" aria-expanded={open === "subject"} onclick={() => toggle("subject")}><i class="dot" style="background: {subjectColor(set.subject, set.subjects)}"></i><span class="subj">{set.subject}</span>{#if fromPlan && next}<span class="plantag" class:plain={!next.topics.length}>{next.topics.length ? next.topics[Math.min(next.done, next.topics.length - 1)] : "planned"}</span>{/if}</button>
      {#if open === "subject"}
        <div class="pop" role="radiogroup" aria-label="Subject">
          {#each set.subjects as n (n)}
            <button type="button" role="radio" class="row" aria-checked={n === set.subject} class:on={n === set.subject} onclick={() => { store.setSettings({ subject: n }); open = null; }}>
              <i class="dot" style="background: {subjectColor(n, set.subjects)}"></i><span class="nm">{n}</span><span class="aside">{weekOf(n)}</span></button>
          {/each}
          {#if adding}
            <form class="addrow" onsubmit={addSubject}><input bind:value={newSubject} maxlength="24" placeholder="New subject" aria-label="New subject" /><button type="submit" class="chip-btn">Add</button></form>
          {:else}<button type="button" class="row addnew" onclick={() => (adding = true)}>+ Add a subject</button>{/if}
        </div>
      {/if}
    </div>
    <span class="sep" aria-hidden="true"></span>
    <div class="seg">
      <button type="button" class="opt" aria-haspopup="true" aria-expanded={open === "length"} onclick={() => toggle("length")}>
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
      <button type="button" class="opt" aria-haspopup="true" aria-expanded={open === "camera"} onclick={() => toggle("camera")}>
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
</div>

<style>
  .plantag { margin-left: 7px; min-width: 0; overflow: hidden; text-overflow: ellipsis; padding: 1px 7px; border-radius: 999px; background: rgba(244, 236, 218, 0.14); font-size: var(--fs-small); font-weight: 600; color: var(--ink-soft); }
  .sb { width: 100%; container-type: inline-size; display: flex; flex-direction: column; align-items: center; gap: 14px; }
  .line { margin: 0; font: 500 var(--fs-lead)/1.3 var(--font-display); font-variation-settings: "SOFT" 100; text-align: center; max-width: 560px; }
  .wkstreak { margin: -6px 0 0; display: inline-flex; align-items: center; gap: 6px; padding: 4px 12px; border-radius: 999px; background: var(--paper-panel); color: var(--ink-on-panel); font: 600 var(--fs-small) var(--font-body); }
  .wkstreak svg { fill: #9dbb6a; stroke: #9dbb6a; stroke-width: 1.4; stroke-linecap: round; }
  .wkstreak.ms { background: #e3b341; color: #241b0c; }
  .wkstreak.ms svg { fill: #3f5a22; stroke: #3f5a22; }
  .go { display: flex; align-items: center; gap: 10px; height: 76px; }
  .start { height: 72px; min-width: 300px; padding: 0 44px; border: 0; border-radius: 999px; background: var(--cta); color: #fbf4e4; cursor: pointer;
    box-shadow: 0 5px 0 var(--cta-shadow), 0 18px 34px -16px rgba(0, 0, 0, 0.6); transition: transform 120ms, box-shadow 120ms, background-color 140ms; display: grid; place-items: center; }
  .start:hover { background: var(--cta-hi); }
  .start:active { transform: translateY(3px); box-shadow: 0 2px 0 var(--cta-shadow), 0 10px 24px -16px rgba(0, 0, 0, 0.6); }
  .start:focus-visible { outline: 3px solid var(--focus); outline-offset: 4px; }
  .label { font: 600 var(--fs-display) var(--font-display); font-variation-settings: "SOFT" 100; letter-spacing: 0.01em; }
  .counting { background: #2f4a22; cursor: default; box-shadow: 0 5px 0 #1e3016; }
  .cancel { height: 48px; padding: 0 20px; background: var(--paper-panel); }

  .setup { position: relative; display: flex; align-items: center; max-width: 100%; box-sizing: border-box; gap: 2px; padding: 4px; border-radius: 999px; background: var(--paper-panel); border: 1px solid var(--paper-edge); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); }
  /* a small window: the settings take two lines instead of running under the cards beside them */
  @container (max-width: 520px) {
    .setup { flex-wrap: wrap; justify-content: center; border-radius: 22px; }
    .setup .sep { display: none; }
  }
  @container (max-width: 580px) { .setup .opt { padding: 0 9px; } .plantag.plain { display: none; } }
  .seg { position: relative; flex: none; }
  /* a long subject or topic is the part that gives way */
  .seg:first-child { flex: 0 1 auto; min-width: 0; }
  .seg:first-child .opt { max-width: 100%; }
  .subj { min-width: 3em; overflow: hidden; text-overflow: ellipsis; }
  .sep { width: 1px; height: 18px; background: var(--paper-edge); }
  .opt { display: flex; align-items: center; gap: 7px; height: 34px; padding: 0 12px; border: 0; border-radius: 999px; background: transparent; color: var(--ink-on-panel); font: 600 var(--fs-body) var(--font-body); cursor: pointer; white-space: nowrap; }
  .opt:hover, .opt[aria-expanded="true"] { background: var(--hover-on-panel); }
  .opt:focus-visible, .row:focus-visible { outline: 3px solid var(--focus); outline-offset: 1px; }
  .opt svg { fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; flex: none; }
  .opt.warn { color: #f2c46a; }
  .cam { max-width: 150px; overflow: hidden; text-overflow: ellipsis; }
  .dot { width: 9px; height: 9px; border-radius: 50%; flex: none; display: inline-block; }
  .pop { position: absolute; top: calc(100% + 8px); left: 50%; transform: translateX(-50%); z-index: 30; min-width: 240px; display: flex; flex-direction: column; gap: 2px; padding: 6px;
    border-radius: 16px; background: var(--grain), #221f19; border: 1px solid var(--paper-edge); box-shadow: 0 18px 40px -14px rgba(0, 0, 0, 0.65); animation: pop-in 160ms var(--ease-out); }
  @keyframes pop-in { from { opacity: 0; transform: translate(-50%, -4px); } }
  .row { display: flex; align-items: center; gap: 10px; height: 38px; padding: 0 10px; border: 0; border-radius: 10px; background: transparent; color: var(--ink-on-panel); font: 500 var(--fs-body) var(--font-body); cursor: pointer; text-align: left; }
  .row:hover { background: var(--hover-on-panel); }
  .row.on { background: rgba(244, 236, 218, 0.14); font-weight: 650; }
  .nm { flex: 1; white-space: nowrap; }
  .aside { font-size: var(--fs-small); color: var(--ink-soft); white-space: nowrap; }
  .addnew { color: var(--ink-soft); }
  .addrow { display: flex; gap: 6px; padding: 4px; }
  .addrow input { flex: 1; min-width: 0; height: 34px; padding: 0 10px; border-radius: 10px; border: 1px solid var(--paper-edge); background: rgba(12, 10, 8, 0.35); color: var(--ink-on-panel); font: var(--fs-body) var(--font-body); }
  .addrow .chip-btn { height: 34px; }
  .hint { margin: 4px 8px 6px; font-size: var(--fs-small); color: var(--ink-soft); max-width: 240px; }
  @media (prefers-reduced-motion: reduce) { .start, .pop { transition: none; animation: none; } }
</style>
