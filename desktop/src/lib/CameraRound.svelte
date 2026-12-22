<script lang="ts">
  // A study round with the camera on (camera plan: honest timer, interruption guard,
  // time-lapse). The camera opens when the round starts and closes when it ends.
  import { onMount } from "svelte";
  import {
    DEFAULT_CHECK, duration, savedSpeed, liveOwner, listCameras, listChecks, onLive, pauseRound, preferred, startLive, stopLive,
    type Camera, type RoundState, type RoundSummary, type Update,
  } from "./live";
  import { SMOOTHNESS, daysLeft, discard, download, keep, listSaved, makeVideo, openVideo, remove, save, suggestedSmoothness, type Saved } from "./timelapse";

  let { text = $bindable("") }: { text?: string } = $props();

  const KEY = "lockin.mfcamera";
  const saved = () => {
    try {
      return localStorage.getItem(KEY) ?? "";
    } catch {
      return "";
    }
  };

  let camera = $state<Camera | null>(null);
  let check = $state(DEFAULT_CHECK);
  let checks = $state<string[]>([]);
  let mins = $state(25);
  let timelapse = $state(true);
  // Time-lapse smoothness: suggested for this PC until you pick one.
  const SMOOTH_KEY = "lockin.timelapse.smoothness";
  const suggestion = suggestedSmoothness();
  let smoothness = $state(savedSmoothness());
  function savedSmoothness() {
    try {
      const v = Number(localStorage.getItem(SMOOTH_KEY));
      if (SMOOTHNESS.some((s) => s.fps === v)) return v;
    } catch {
      /* use the suggestion */
    }
    return suggestion.fps;
  }
  function pickSmoothness(v: number) {
    smoothness = v;
    try {
      localStorage.setItem(SMOOTH_KEY, String(v));
    } catch {
      /* it just won't be remembered */
    }
  }
  let phone = $state(true);
  let loadError = $state("");

  type Phase = "off" | "starting" | "running" | "done";
  let phase = $state<Phase>("off");
  let round = $state<RoundState | null>(null);
  let now = $state(0); // session time of the last round update
  let gotAt = 0; // performance.now() when it came
  let shown = $state(0); // focused seconds on screen, moving smoothly between updates
  let summary = $state<RoundSummary | null>(null);
  let problem = $state("");
  let paused = $state(false);
  // Extras, during the round.
  let dimTip = $state(false);
  let sips = $state(0);
  let sipToast = $state(false);
  let sipTimer = 0;
  let blindSince = $state<number | null>(null);

  // Time-lapse after the round.
  let making = $state<number | null>(null);
  let blended = $state(0);
  let tlError = $state("");
  let library = $state<Saved[]>([]);
  let playing = $state<{ id: string; url: string } | null>(null);
  let speed = $state(1);
  let player = $state<HTMLVideoElement>();

  async function start() {
    if (!camera) return;
    problem = "";
    tlError = "";
    summary = null;
    round = null;
    shown = 0;
    paused = false;
    dimTip = false;
    sips = 0;
    blindSince = null;
    phase = "starting";
    try {
      await startLive({ camera, check, gpu: true, phone, posture: true, roundMinutes: mins, timelapse, smoothness, checkRate: savedSpeed() }, "round");
    } catch (e) {
      problem = String(e);
      phase = "off";
    }
  }

  async function togglePause() {
    paused = !paused;
    await pauseRound(paused).catch((e) => (problem = String(e)));
  }

  async function end() {
    await stopLive().catch(() => {});
  }

  function handle(u: Update) {
    if (liveOwner() !== "round") {
      if (u.type === "started" && (phase === "running" || phase === "starting")) phase = "off";
      return;
    }
    switch (u.type) {
      case "started":
        phase = "running";
        break;
      case "round":
        round = u.round;
        now = u.now;
        gotAt = performance.now();
        break;
      case "events":
        for (const e of u.events) {
          if (e.kind === "dark_tip") dimTip = true;
          if (e.kind === "sip") {
            sips++;
            sipToast = true;
            clearTimeout(sipTimer);
            sipTimer = window.setTimeout(() => (sipToast = false), 4000);
          }
          if (e.kind === "health") blindSince = e.health === "ok" ? null : e.at;
        }
        break;
      case "round_done":
        summary = u.summary;
        round = null;
        phase = "done";
        if (u.timelapse) {
          blended = u.timelapse.blended;
          makeTimelapse(u.summary);
        }
        break;
      case "problem":
        problem = u.message;
        if (u.fatal && phase !== "done") phase = "off";
        break;
      case "stopped":
        if (phase !== "done") phase = "off";
        break;
    }
  }

  async function makeTimelapse(s: RoundSummary) {
    making = 0;
    try {
      const v = await makeVideo(s, (p) => (making = p));
      const meta = await save(v.mp4, {
        planned_secs: s.planned_secs,
        focused_secs: s.focused_secs,
        ended: s.ended,
        pickups: s.pickups.length,
        video_secs: v.secs,
      });
      await refresh();
      await play(meta);
    } catch (e) {
      tlError = `The time-lapse couldn't be made: ${e instanceof Error ? e.message : String(e)}`;
      await discard();
    }
    making = null;
  }

  async function refresh() {
    try {
      library = await listSaved();
    } catch (e) {
      tlError = String(e);
    }
  }

  async function play(s: Saved) {
    close();
    try {
      playing = { id: s.id, url: await openVideo(s.id) };
    } catch (e) {
      tlError = String(e);
    }
  }
  function close() {
    if (playing) URL.revokeObjectURL(playing.url);
    playing = null;
  }
  $effect(() => {
    if (player) player.playbackRate = speed;
  });

  async function toggleKeep(s: Saved) {
    await keep(s.id, !s.kept).catch((e) => (tlError = String(e)));
    await refresh();
  }
  async function del(s: Saved) {
    if (playing?.id === s.id) close();
    await remove(s.id).catch((e) => (tlError = String(e)));
    await refresh();
  }
  async function saveCopy(s: Saved) {
    try {
      const url = playing?.id === s.id ? playing.url : await openVideo(s.id);
      download(url, s);
      if (playing?.id !== s.id) setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
      tlError = String(e);
    }
  }

  onMount(() => {
    const off = onLive(handle);
    (async () => {
      try {
        const [cams, cs] = await Promise.all([listCameras(), listChecks()]);
        checks = cs;
        camera = preferred(cams, saved());
        if (!checks.includes(check)) check = checks[0] ?? check;
      } catch (e) {
        loadError = String(e);
      }
      refresh();
    })();
    // The timer moves every quarter second between updates while the clock runs.
    const tick = setInterval(() => {
      if (!round) return;
      const running = !round.hold && !round.done;
      const extra = running ? Math.min(1.5, (performance.now() - gotAt) / 1000) : 0;
      shown = Math.min(round.planned_secs, round.focused_secs + extra);
    }, 250);
    return () => {
      off.then((f) => f());
      clearInterval(tick);
      close();
    };
  });

  const mmss = (secs: number) => {
    const s = Math.max(0, Math.ceil(secs));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  };
  const left = $derived(round ? round.planned_secs - shown : mins * 60);
  const pct = $derived(round ? Math.min(1, shown / round.planned_secs) : 0);
  const holdFor = $derived(round?.hold_since != null ? Math.max(0, now - round.hold_since) : 0);
  const status = $derived.by(() => {
    if (!round) return "";
    if (round.hold === "paused") return "Paused. The camera stays on, so carrying on is instant.";
    if (round.hold === "away") return `You left, so the clock went back to when you got up (${duration(holdFor)} ago). It carries on as soon as you sit down.`;
    if (round.camera_blind) return "The camera can't see (it looks covered, or the picture froze). The clock keeps going, since that isn't you leaving.";
    if (round.interrupted) return "Someone's with you. This time counts as interrupted, not unfocused, and a phone picked up now doesn't count against the round.";
    return "";
  });
  const savedWhen = (t: number) => new Date(t).toLocaleString([], { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

  // Plain-text results for pasting into the chat.
  $effect(() => {
    if (!summary) return;
    const s = summary;
    text = [
      `Camera round: ${duration(s.focused_secs)} focused of ${duration(s.planned_secs)} (${s.ended}), ${duration(s.wall_secs)} on the clock.`,
      `  Clock stopped ${s.stops.length}x (away ${duration(s.away_secs)}, paused ${duration(s.paused_secs)}); phone ${s.pickups.length}x for ${duration(s.phone_secs)}; interrupted ${duration(s.interrupted_secs)}; camera blind ${duration(s.camera_blind_secs)}; sips ${s.sips}; posture nudges ${s.slumps}; dim room tip ${s.dark_tip ? "yes" : "no"}.`,
      `  Time-lapse: ${tlError ? tlError : library.length ? `${library.length} saved, newest ${library[0].info.video_secs.toFixed(1)} s` : "none"}; smoothness ${smoothness}/s${blended ? `, ${blended.toFixed(0)} camera frames per picture` : ""}.`,
    ].join("\n");
  });
</script>

<div class="round">
  {#if loadError}<p class="err" role="alert">{loadError}</p>{/if}

  {#if phase === "off" || phase === "done"}
    <div class="row opts">
      <label>Round
        <select bind:value={mins}>
          <option value={1}>1 min</option><option value={5}>5 min</option><option value={25}>25 min</option><option value={50}>50 min</option>
        </select>
      </label>
      <label class="tick"><input type="checkbox" bind:checked={timelapse} /> Make a time-lapse</label>
      {#if timelapse}
        <label>Time-lapse smoothness
          <select value={smoothness} onchange={(e) => pickSmoothness(Number(e.currentTarget.value))}>
            {#each SMOOTHNESS as s}<option value={s.fps}>{s.name} ({s.note}){s.fps === suggestion.fps ? ", suggested" : ""}</option>{/each}
          </select>
        </label>
      {/if}
      <label class="tick"><input type="checkbox" bind:checked={phone} /> Check for my phone</label>
    </div>
    <div class="row">
      <button onclick={start} disabled={!camera || !checks.length || making !== null}>Start a {mins} min round</button>
      <span class="msg">Camera: {camera?.name ?? "none found"}{camera ? " (change it in section 2)" : ""}</span>
    </div>
    {#if timelapse}<p class="msg">Each frame of the time-lapse is a blend of everything the camera saw in that stretch, like a real time-lapse camera, so it plays smoothly. Suggested setting for this PC: {SMOOTHNESS.find((s) => s.fps === suggestion.fps)?.name} ({suggestion.why}).</p>{/if}
  {/if}

  {#if phase === "starting"}<p class="msg">Opening the camera and loading the models...</p>{/if}

  {#if phase === "running" && round}
    <div class="timer" class:held={!!round.hold}>
      <div class="ring" style="--p: {pct}">
        <span class="left">{mmss(left)}</span>
        <span class="sub">{round.hold === "away" ? "Clock stopped" : round.hold === "paused" ? "Paused" : "left"}</span>
      </div>
      <div class="side">
        {#if status}<p class="status" class:warn={round.hold === "away"} role="status">{status}</p>{:else}<p class="status calm">Studying. Leave for more than 15 seconds and the clock stops.</p>{/if}
        <div class="chips">
          {#if round.interrupted}<span class="chip">Interrupted</span>{/if}
          {#if round.camera_blind}<span class="chip warn">Camera can't see{blindSince != null ? ` for ${duration(Math.max(0, now - blindSince))}` : ""}</span>{/if}
          {#if timelapse}<span class="chip">Time-lapse on</span>{/if}
          {#if sips}<span class="chip">{sips} {sips === 1 ? "sip" : "sips"}</span>{/if}
        </div>
        {#if sipToast}<p class="toast">Sip noted. Shrubert will water a plant for it once the garden is in.</p>{/if}
        {#if dimTip}<p class="tip">The room has been dim for 10 minutes. A lamp helps the camera and your eyes. <button class="link" onclick={() => (dimTip = false)}>OK</button></p>{/if}
        <div class="row">
          <button class="ghost" onclick={togglePause} disabled={round.hold === "away"}>{paused ? "Carry on" : "Pause"}</button>
          <button class="ghost" onclick={end}>End round</button>
        </div>
      </div>
    </div>
  {/if}

  {#if problem}<p class="err" role="alert">{problem}</p>{/if}

  {#if summary}
    <div class="summary">
      <h3>{summary.ended === "finished" ? "Round done" : "Round ended early"}: {duration(summary.focused_secs)} focused</h3>
      <dl>
        <dt>Clock stopped</dt><dd>{summary.stops.length ? `${summary.stops.length}x: away ${duration(summary.away_secs)}, paused ${duration(summary.paused_secs)}` : "Never"}</dd>
        <dt>Phone</dt><dd class:warn={summary.pickups.length > 0}>{summary.pickups.length ? `Picked up ${summary.pickups.length}x, ${duration(summary.phone_secs)} in all` : "Stayed down"}</dd>
        {#if summary.interrupted_secs}<dt>Interrupted</dt><dd>{duration(summary.interrupted_secs)} (not counted against you)</dd>{/if}
        {#if summary.camera_blind_secs}<dt>Camera blind</dt><dd>{duration(summary.camera_blind_secs)}</dd>{/if}
        <dt>Sips</dt><dd>{summary.sips}</dd>
        <dt>Posture nudges</dt><dd>{summary.slumps}</dd>
        {#if summary.dark_tip}<dt>Light</dt><dd>Dim for a while</dd>{/if}
      </dl>
    </div>
  {/if}

  {#if making !== null}
    <div class="making">
      <span>Making your time-lapse... {Math.round(making * 100)}%</span>
      <div class="bar"><div style="width: {making * 100}%"></div></div>
    </div>
  {/if}
  {#if tlError}<p class="err" role="alert">{tlError}</p>{/if}

  {#if playing}
    <div class="player">
      <!-- svelte-ignore a11y_media_has_caption -->
      <video bind:this={player} src={playing.url} controls autoplay playsinline></video>
      <div class="row">
        {#each [0.5, 1, 2] as s}<button class="ghost small" class:on={speed === s} onclick={() => (speed = s)}>{s}x</button>{/each}
        <button class="link" onclick={close}>Close</button>
      </div>
    </div>
  {/if}

  {#if library.length}
    <h3>Your time-lapses</h3>
    <ul class="lib">
      {#each library as s (s.id)}
        <li>
          <div>
            <strong>{savedWhen(s.saved)}</strong>
            <span class="msg">{duration(s.info.focused_secs)} focused, {s.info.video_secs.toFixed(0)} s video. {s.kept ? "Kept." : `Deletes itself in ${daysLeft(s)} days.`}</span>
          </div>
          <div class="acts">
            <button class="ghost small" onclick={() => play(s)}>Play</button>
            <button class="ghost small" onclick={() => toggleKeep(s)}>{s.kept ? "Don't keep" : "Keep"}</button>
            <button class="ghost small" onclick={() => saveCopy(s)}>Save video</button>
            <button class="link" onclick={() => del(s)}>Delete</button>
          </div>
        </li>
      {/each}
    </ul>
    <p class="msg">Saved on this PC only, encrypted so only your Windows account can open them. Save video puts a copy in your Downloads folder.</p>
  {/if}
</div>

<style>
  .round { display: grid; gap: 6px; }
  .opts { align-items: end; }
  .tick { display: flex; gap: 8px; align-items: center; color: var(--ink); font-size: 14px; }
  .tick input { flex: none; }
  .timer { display: grid; grid-template-columns: auto 1fr; gap: 24px; align-items: center; padding: 8px 0; }
  @media (max-width: 600px) { .timer { grid-template-columns: 1fr; justify-items: center; } }
  .ring {
    --size: 180px;
    width: var(--size); height: var(--size); border-radius: 50%;
    display: grid; place-content: center; text-align: center;
    background: radial-gradient(closest-side, var(--card) 86%, transparent 87%), conic-gradient(var(--moss) calc(var(--p) * 360deg), var(--line) 0);
    transition: opacity 200ms;
  }
  .held .ring { background: radial-gradient(closest-side, var(--card) 86%, transparent 87%), conic-gradient(var(--clay) calc(var(--p) * 360deg), var(--line) 0); }
  .left { font-size: 40px; font-weight: 600; font-variant-numeric: tabular-nums; line-height: 1; }
  .sub { color: var(--muted); font-size: var(--fs-small); margin-top: 6px; }
  .status { margin: 0; }
  .status.calm { color: var(--muted); }
  .status.warn { color: var(--clay); font-weight: 600; }
  .chips { display: flex; gap: 6px; flex-wrap: wrap; margin: 8px 0; }
  .chip { padding: 2px 10px; border-radius: 99px; border: 1px solid var(--line); font-size: var(--fs-small); }
  .chip.warn { border-color: var(--berry); color: var(--berry); }
  .toast, .tip { font-size: 14px; padding: 8px 12px; border-radius: 8px; background: var(--paper); border: 1px solid var(--line); }
  .tip .link { padding: 0 0 0 6px; }
  .summary { padding: 14px 0 4px; border-top: 1px solid var(--line); }
  .summary h3 { margin: 0 0 10px; color: var(--ink); font-size: 16px; }
  .making { display: grid; gap: 6px; font-size: 14px; color: var(--muted); }
  .bar { height: 6px; border-radius: 3px; background: var(--line); overflow: hidden; }
  .bar div { height: 100%; background: var(--moss); transition: width 200ms; }
  .player video { width: 100%; border-radius: 10px; background: #111; transform: none; aspect-ratio: auto; height: auto; }
  button.on { border-color: var(--moss); color: var(--moss); }
  .lib li { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 8px 0; border-bottom: 1px solid var(--line); flex-wrap: wrap; }
  .lib li > div:first-child { display: grid; }
  .acts { display: flex; gap: 6px; align-items: center; }
</style>
