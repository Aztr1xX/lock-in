<script lang="ts">
  // The camera during a round. Folded it is one line that says it's on, or what is wrong with it; open it has
  // its picture, what it makes of it and its controls. It stays the way you left it. Only there when the round
  // really has a camera.
  import Switch from "./Switch.svelte";
  import { store } from "../game/store.svelte";
  import { FLAG_COLOR, clock, minutes, type CameraFace, type RoundActions } from "./look";

  let { cam, A, held }: { cam: CameraFace; A: RoundActions; held: "" | "paused" | "away" } = $props();

  let info = $state(false);
  const open = $derived(store.data.settings.camOpen);
  const OK = "#9DBB6A";
  const s = $derived(cam.state);
  const rows = $derived([
    { label: "You", color: s?.presence === "away" ? "#D9C27A" : OK,
      value: cam.status === "starting" ? "Starting the camera" : held === "away" ? "Away from the desk" : held ? "Taking a pause" : s?.presence === "away" ? "Not seen" : "At your desk" },
    { label: "Phone", value: s?.phone ? "In your hand" : "Not seen", color: s?.phone ? "#E3B341" : OK },
    { label: "Posture", color: s?.posture?.slumps.length ? "#C58BB0" : OK,
      value: !s?.posture ? "Not checked yet" : s.posture.learning ? "Learning how you sit" : s.posture.slumps.length ? "Slumping a bit" : "Sitting well" },
    { label: "Camera", color: !s || s.health === "ok" ? OK : "#D98A5F",
      value: !s || s.health === "ok" ? "Clear picture" : s.health === "covered" ? "Looks covered" : "Picture froze" },
  ]);
  const trouble = $derived(!!s && s.health !== "ok");
  const line = $derived(cam.status !== "on" ? "Starting the camera" : !s || s.health === "ok" ? "Camera on" : s.health === "covered" ? "Camera looks covered" : "Camera picture froze");
  const passed = $derived(Math.max(1, cam.now - cam.startAt));
  const span = $derived(Math.max(passed, cam.plannedSecs * 1000));
  const events = $derived(cam.flags.map((f) => ({
    at: clock(f.at).replace(/\s?[ap]m$/i, ""), color: FLAG_COLOR[f.kind],
    what: f.kind === "site" ? `Tried ${f.what}` : f.kind === "app" ? `Opened ${f.what}` : f.what,
    long: !f.secs ? "" : f.secs >= 60 ? `${Math.round(f.secs / 60)} min` : `${Math.round(f.secs)} s`,
    pos: Math.min(99, Math.max(0, ((f.at - cam.startAt) / span) * 100)), w: Math.max(1.2, (((f.secs || 20) * 1000) / span) * 100),
  })));
  const focused = $derived(Math.floor(cam.focusedSecs / 60));
</script>

{#if open && info}
  <section class="card info rv-in" aria-label="What the camera sees">
    <h3>Right now</h3>
    <dl>{#each rows as r}<div><dt>{r.label}</dt><dd><i style="background: {r.color}"></i>{r.value}</dd></div>{/each}</dl>
    <div class="sum"><h3>This round</h3><span>Focused {focused} of {minutes(Math.max(focused, Math.round(passed / 60000)))}</span></div>
    <svg role="img" aria-label="This round so far, {events.length} flagged" height="18" viewBox="0 0 100 18" preserveAspectRatio="none">
      <rect y="6" width="100" height="6" rx="3" fill="rgba(241,231,210,0.14)" /><rect y="6" width={(cam.focusedSecs / Math.max(1, cam.plannedSecs)) * 100} height="6" rx="3" fill="#7FA35A" />
      {#each events as e}<rect x={e.pos} y="3" width={e.w} height="12" rx="1.5" fill={e.color} />{/each}
    </svg>
    {#if events.length}<ul>{#each events as e}<li><span class="at">{e.at}</span><i style="background: {e.color}"></i><span class="what">{e.what}</span><span class="at">{e.long}</span></li>{/each}</ul>
    {:else}<p>Nothing yet. Clean so far.</p>{/if}
    <p>Checked on this PC twice a second. Nothing is saved or sent.</p>
  </section>
{/if}
<section class="card" class:folded={!open} aria-label="Camera">
  {#if open}
  {#if cam.view && !cam.floating}
    {#if cam.picture}<img src={cam.picture} alt="What the camera sees" />
    {:else}<div class="none">{cam.status === "starting" ? "Starting the camera…" : "Checking. No picture yet."}</div>{/if}
  {/if}
  <div class="row">
    <Switch on={cam.view} label="View" onclick={() => A.setView(!cam.view)} />
    <Switch on={info} label="What it sees" onclick={() => (info = !info)} />
  </div>
  <div class="row">
    <button type="button" class="rv-btn" onclick={() => A.setFloating(!cam.floating)}>{cam.floating ? "Back in this card" : "Pop out"}</button>
    <button type="button" class="rv-btn" disabled={!s?.posture} title={s?.posture ? "Take how you sit now as sitting well" : "Posture is checked once the camera can see you"} onclick={() => A.resetPosture()}>{cam.postureDone ? "Posture reset" : "Reset posture"}</button>
  </div>
  {/if}
  <span class="sr" role="status">{trouble ? line : ""}</span>
  <button type="button" class="fold" aria-expanded={open} onclick={() => store.setSettings({ camOpen: !open })}>
    <i style="background: {trouble ? '#D98A5F' : cam.status === 'on' ? OK : '#E3B341'}"></i><span>{line}</span>
    <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12"><path d="M2.5 {open ? 4 : 8}L6 {open ? 8 : 4}L9.5 {open ? 4 : 8}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>
  </button>
</section>

<style>
  .card { flex: none; width: 300px; padding: 12px; border-radius: var(--r-panel); display: flex; flex-direction: column; gap: 10px; font-size: var(--fs-small); }
  .folded { width: auto; align-self: flex-end; padding: 0; border-radius: var(--r-pill); }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .fold { display: flex; align-items: center; gap: 8px; padding: 2px 4px; border: 0; border-radius: var(--r-pill); background: none; color: inherit; font: 600 var(--fs-small) var(--font-body); cursor: pointer; }
  .folded .fold { padding: 9px 14px; }
  .fold > svg { width: 12px; margin-left: auto; }
  .fold:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
  .info { flex: 0 1 auto; min-height: 0; overflow-y: auto; padding: 16px; }
  img, .none { display: block; width: 100%; aspect-ratio: 16 / 9; object-fit: cover; border-radius: 12px; background: #221d17; }
  .none { display: grid; place-items: center; color: var(--ink-soft); }
  .row { display: flex; gap: 6px; }
  i { flex: none; width: 8px; height: 8px; border-radius: 50%; }
  dl, ul, p { margin: 0; padding: 0; }
  dl, ul { display: flex; flex-direction: column; gap: 8px; list-style: none; }
  dl div { display: flex; justify-content: space-between; gap: 12px; }
  dt, .at, p { color: var(--ink-soft); }
  dd { margin: 0; display: flex; align-items: center; gap: 7px; font-weight: 600; text-align: right; }
  .sum { display: flex; justify-content: space-between; align-items: baseline; padding-top: 10px; border-top: 1px solid var(--paper-edge); }
  svg { display: block; flex: none; width: 100%; }
  li { display: flex; gap: 8px; align-items: baseline; }
  li i { border-radius: 2px; }
  .at { font-variant-numeric: tabular-nums; }
  .what { flex: 1; }
</style>
