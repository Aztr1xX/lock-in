<script lang="ts">
  // The round and the break, in the scene picked in Settings. Turns the live round (run) and the
  // saved outcome into the plain values the scene screens show.
  import { onMount } from "svelte";
  import { store } from "../game/store.svelte";
  import { subjectColor } from "../game/content";
  import { dayKey, speciesOf } from "../game/engine";
  import { devBus } from "../ui/devbus.svelte";
  import { run, type Flag } from "./run.svelte";
  import RoundGarden from "../screens/round/RoundGarden.svelte";
  import RoundSky from "../screens/round/RoundSky.svelte";
  import RoundNook from "../screens/round/RoundNook.svelte";
  import RoundGreenhouse from "../screens/round/RoundGreenhouse.svelte";
  import CameraPip from "./CameraPip.svelte";
  import World from "../ui/World.svelte";
  import NookScene from "../screens/round/scenes/NookScene.svelte";
  import GreenhouseScene from "../screens/round/scenes/GreenhouseScene.svelte";
  import type { Light } from "../ui/daylight";
  import GrowingCard from "../garden/GrowingCard.svelte";
  import { postureHere } from "../lib/live";

  let { onleave, L, stageW, stageH }: { onleave?: () => void; L: Light; stageW: number; stageH: number } = $props();

  const st = $derived(store.data.settings);
  const g = $derived(store.game);
  const subjects = $derived(st.subjects);
  const fmtClock = (ms: number) => new Date(ms).toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", hour12: true });
  const fmtMin = (m: number) => { m = Math.floor(m); return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}` : `${m} min`; };
  const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;
  // the break started a moment ago; "now" moves with the store's clock plus the break's own tick
  let wall = $state(Date.now());
  // "Reset posture" says so for a few seconds after it's pressed
  let postureDone = $state(false);
  let postureT = 0;

  const GRADE = {
    clean: { word: "Clean round", color: "#9DBB6A" },
    good: { word: "Good round", color: "#D9C27A" },
    rough: { word: "Rough round", color: "#D98A5F" },
  } as const;

  function lineFor(flags: Flag[], camera: boolean): string {
    const c = flags.filter((f) => f.counted);
    if (!c.length) return camera ? "Nothing flagged. Your phone stayed down the whole time." : "Nothing flagged. Nice and steady.";
    const parts: string[] = [];
    const phone = c.filter((f) => f.kind === "phone");
    if (phone.length) {
      const secs = phone.reduce((a, f) => a + f.secs, 0);
      parts.push(`your phone came out ${phone.length === 1 ? "once" : phone.length + " times"}${secs >= 60 ? `, about ${Math.round(secs / 60)} min in all` : ""}`);
    }
    const away = c.filter((f) => f.kind === "away");
    if (away.length) parts.push(`you were away ${away.length === 1 ? "once" : away.length + " times"}`);
    const site = c.filter((f) => f.kind === "site");
    if (site.length) parts.push(`you tried ${site.length === 1 ? site[0].what : plural(site.length, "blocked site")}`);
    const app = c.filter((f) => f.kind === "app");
    if (app.length) parts.push(`you opened ${app.length === 1 ? app[0].what : plural(app.length, "blocked app")}`);
    const s = parts.join(", ").replace(/, ([^,]*)$/, " and $1");
    return s.charAt(0).toUpperCase() + s.slice(1) + ".";
  }

  const result = $derived.by(() => {
    const o = run.outcome, rec = run.record;
    if (!rec) return { gradeWord: "Round done", gradeColor: "#9DBB6A", gradeLine: `This round wasn't saved. ${run.saveProblem || "It was under a minute."}`, focusText: "", barEvents: [], xpText: "", nectarText: "", raiderText: "" };
    const span = Math.max(1, rec.end - rec.start);
    const barEvents = run.flags.filter((f) => f.counted).map((f) => ({
      pos: Math.min(99, Math.max(0, ((f.at - rec.start) / span) * 100)).toFixed(1),
      w: Math.max(1.2, (((f.secs || 20) * 1000) / span) * 100).toFixed(1),
      color: f.kind === "phone" ? "#E3B341" : f.kind === "away" ? "#D9C27A" : "#D98A5F",
    }));
    const counted = !!o?.counted;
    const gr = GRADE[o?.grade ?? "rough"];
    let raider = "";
    if (o?.damage) raider = `${o.damage.dmg} damage to ${o.damage.boss.the}${o.damage.beaten ? ", beaten" : ""}`;
    // what the round did for the plant you're growing (shares the raider's chip when there was no fight)
    const gw = o?.growth;
    const grow = !gw || gw.added < 1 ? ""
      : gw.finished ? `Your ${speciesOf(gw.finished.species).name.toLowerCase()} is fully grown${gw.more ? `, and ${gw.more} more` : ""}`
      : gw.held ? `${fmtMin(gw.added)} of growth held`
      : gw.species ? `${speciesOf(gw.species).name} +${fmtMin(gw.added)}` : `${fmtMin(gw.added)} of growth saved`;
    if (!raider && o?.wandered) raider = `${o.wandered.name} left while you were away`;
    if (!raider) raider = grow;
    const perk = o?.perks.find((x) => /^(River stone|Sundial)/.test(x));
    const nectar = o && o.nectar > 0 ? `+${o.nectar} Nectar${o.held && !o.win ? " (held)" : ""}${perk ? ` · ${perk.replace(": ", " ").replace(" Nectar", "")}` : ""}` : "";
    return {
      gradeWord: counted ? gr.word : "Short round",
      gradeColor: counted ? gr.color : "#B9AE95",
      gradeLine: counted ? lineFor(run.flags, rec.camera) : "Under 10 minutes, so it doesn't earn anything. It still counts toward today.",
      focusText: run.countUp ? `Focused ${fmtMin(rec.focused)}, counted up` : `Focused ${Math.floor(rec.focused)} of ${rec.planned} min`,
      barEvents,
      xpText: o && o.xp ? `+${o.xp} XP${o.xpDoubled ? " (double)" : ""}` : "",
      nectarText: nectar,
      raiderText: raider,
    };
  });

  const today = $derived(g.days.get(dayKey(store.now)));
  const roundNo = $derived(run.record ? Math.max(1, today?.rounds ?? 1) : (today?.rounds ?? 0) + 1);

  const R = $derived({
    phase: run.phase,
    scene: st.scene === "greenhouse" ? "green" : st.scene,
    timer: st.timer, numbers: st.numbers, shrubert: st.shrubert,
    now: store.now + (wall - store.tick),
    subject: run.subject, subjColor: subjectColor(run.subject, subjects),
    planned: run.planned, countUp: run.countUp, focusedSecs: run.focusedSecs, paused: run.paused, away: run.away,
    toast: run.toast, startAt: run.startAt, flags: run.flags,
    camOn: run.camOn, camStatus: run.camStatus, camProblem: run.camProblem, camState: run.camState, picture: run.picture, viewOn: run.viewOn, pip: run.pip, postureDone,
    todayMin: g.todayMin, goalMin: st.goalMin,
    roundNo, roundsGoal: Math.max(roundNo, Math.ceil(st.goalMin / st.roundMin)),
    result,
    breakLeft: run.breakLeft, breakSecs: run.breakSecs, extended: run.extended,
    nextSubject: run.nextSubject, nextColor: subjectColor(run.nextSubject, subjects),
    breakNote: [run.longBreak ? "A longer break, 4 rounds done" : "", st.blocking ? `Sites open until ${fmtClock(store.now + (wall - store.tick) + run.breakLeft * 1000)}` : `Break until ${fmtClock(store.now + (wall - store.tick) + run.breakLeft * 1000)}`, run.record?.camera ? "Camera resting" : ""].filter(Boolean).join(" · "),
    endedLine: run.record
      ? `${fmtMin(run.record.focused)} of ${run.subject} still ${Math.floor(run.record.focused) === 1 ? "counts" : "count"} toward today.${st.blocking ? " Blocking is off until your next round." : ""}`
      : "That was under a minute, so nothing was saved.",
  });

  // the plant you're growing, creeping along as you focus (at the Good-round pace until the
  // round is graded; the saved number takes over when it ends)
  const growLive = $derived.by(() => {
    const gw = g.growing;
    if (!gw) return null;
    if (run.phase !== "focus" || g.held.growth > 0 || g.siege) return gw;
    return { ...gw, grown: Math.min(gw.need * 0.999, gw.grown + (run.focusedSecs / 60) * 1.5) };
  });

  // what was held against you this round, each with a way to take it back
  const review = $derived(run.flags.map((f, i) => ({ ...f, i })).filter((f) => f.counted || f.undone).map((f) => ({
    i: f.i, counted: f.counted, undone: !!f.undone,
    label: f.kind === "phone" ? `Phone in your hand${f.secs >= 60 ? `, ${Math.round(f.secs / 60)} min` : ""}` : f.kind === "site" ? `Tried ${f.what}` : f.kind === "app" ? `Opened ${f.what}` : f.what,
  })));

  const A = {
    togglePause: () => run.togglePause(),
    endEarly: () => run.finish("early"),
    dismissToast: () => run.dismissToast(),
    toggleShrub: () => store.setSettings({ shrubert: !store.data.settings.shrubert }),
    setView: (on: boolean) => run.setView(on),
    setPip: (on: boolean) => run.setPip(on),
    postureHere: () => {
      postureHere().then(() => { postureDone = true; clearTimeout(postureT); postureT = window.setTimeout(() => (postureDone = false), 4000); }).catch(() => {});
    },
    startNext: () => run.start(run.nextSubject),
    extend: () => run.extend(),
    cycleSubject: () => run.cycleSubject(),
    leave: () => { run.leave(); onleave?.(); },
  };

  onMount(() => {
    const t = window.setInterval(() => (wall = Date.now()), 1000);
    devBus.finishRound = () => run.devFinish();
    devBus.skipBreak = () => run.devSkipBreak();
    return () => { clearInterval(t); devBus.finishRound = null; devBus.skipBreak = null; };
  });
  // Dev buttons are only live in the phase they work in
  $effect(() => {
    devBus.finishRound = run.phase === "focus" ? () => run.devFinish() : null;
    devBus.skipBreak = run.phase === "break" ? () => run.devSkipBreak() : null;
  });
  // the study nook's right curtain ends at x 748 of the 1280 x 800 scene; its clock starts just past it
  const nookX = $derived.by(() => { const k = Math.max(stageW / 1280, stageH / 800); return Math.round((stageW - 1280 * k) / 2 + 784 * k); });
</script>

{#if st.scene === "sky"}<World {L} width={stageW} height={stageH} variant="sky" /><div class="over"><RoundSky {R} {A} /></div>
{:else if st.scene === "nook"}<World {L} width={stageW} height={stageH} /><NookScene {L} width={stageW} height={stageH} /><div class="over" style="--nook-x: {nookX}px"><RoundNook {R} {A} /></div>
{:else if st.scene === "greenhouse"}<World {L} width={stageW} height={stageH} /><GreenhouseScene {L} width={stageW} height={stageH} /><div class="over"><RoundGreenhouse {R} {A} /></div>
{:else}<World {L} width={stageW} height={stageH} /><div class="over"><RoundGarden {R} {A} /></div>{/if}
{#if run.phase === "focus" || run.phase === "break"}
  <div class="rd-grow sc-{st.scene}" style="--nook-x: {nookX}px">
    <div class="ui-glass gwrap"><GrowingCard growing={growLive} bank={g.bank} held={g.held.growth} compact /></div>
    {#if run.phase === "break" && (store.plan?.today.length || run.record?.topic)}
      {@const pn = store.plan}
      <section class="ui-glass plancard" aria-label="Today's plan">
        {#if run.record?.topic && !run.topicRated}
          <h3>How did {run.record.topic} feel?</h3>
          <div class="feel">
            <button type="button" onclick={() => run.rateTopic(1)}>Shaky</button>
            <button type="button" onclick={() => run.rateTopic(2)}>Okay</button>
            <button type="button" onclick={() => run.rateTopic(3)}>Solid</button>
          </div>
        {:else if run.record?.topic}
          <p class="thanks">Noted. Shaky topics come back sooner.</p>
        {/if}
        {#if run.outcome?.planKept}
          <p class="kept"><strong>Today's plan is done!</strong> +{run.outcome.planKept} Nectar{run.outcome.held ? " (held)" : ""}. Anything more is extra.</p>
        {:else if pn?.today.length}
          <h3>Today's plan · {pn.doneToday} of {pn.roundsToday}</h3>
          <ul class="pl">
            {#each pn.today as b (b.examId + b.kind)}
              <li class:done={b.done >= b.rounds}><i style="background: {subjectColor(b.subject, subjects)}"></i><span>{b.subject}</span><em>{b.done}/{b.rounds}</em></li>
            {/each}
          </ul>
        {/if}
      </section>
    {/if}
    {#if run.phase === "break" && review.length}
      <section class="ui-glass review" aria-label="Flagged this round">
        <h3>Flagged this round</h3>
        <ul>
          {#each review as f (f.i)}
            <li>
              <span>{f.label}</span>
              {#if f.undone}<em>Taken back</em>
              {:else if f.counted && run.undosLeft > 0}<button type="button" onclick={() => run.undoFlag(f.i)}>That wasn't me</button>{/if}
            </li>
          {/each}
        </ul>
        {#if review.some((f) => f.counted) && run.undosLeft === 0}<p>You've taken back 3 flags today, the most for one day.</p>{/if}
      </section>
    {/if}
  </div>
{/if}
{#if run.pip && run.camOn && run.phase === "focus"}
  <CameraPip picture={run.picture && run.viewOn ? "data:image/jpeg;base64," + run.picture : ""}
    note={run.camStatus === "starting" ? "Starting the camera..." : "Checking. No picture yet."} onclose={() => run.setPip(false)} />
{/if}

<style>
  .over { position: absolute; inset: 0; }
  .rd-grow { position: absolute; left: 28px; top: 96px; width: 280px; z-index: 3; display: flex; flex-direction: column; gap: 10px; }
  .gwrap { padding: 4px; border-radius: calc(var(--r-card) + 4px); }
  .plancard { padding: 12px 14px; border-radius: var(--r-card); color: var(--ink-on-panel); display: flex; flex-direction: column; gap: 8px; }
  .plancard h3 { margin: 0; font: 700 12px var(--font-body); letter-spacing: 0.05em; text-transform: uppercase; color: var(--ink-soft); }
  .plancard p { margin: 0; font-size: 13.5px; }
  .feel { display: flex; gap: 6px; }
  .feel button { flex: 1; height: 32px; border-radius: 999px; border: 1px solid rgba(241, 231, 210, 0.3); background: transparent; color: var(--ink-on-panel); font: 600 13px var(--font-body); cursor: pointer; }
  .feel button:hover { background: rgba(241, 231, 210, 0.12); }
  .feel button:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
  .thanks { color: var(--ink-soft); }
  .kept { color: #f3d58a; }
  .pl { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 3px; font-size: 13.5px; }
  .pl li { display: flex; align-items: center; gap: 8px; }
  .pl i { width: 8px; height: 8px; border-radius: 50%; }
  .pl span { flex: 1; }
  .pl em { font-style: normal; color: var(--ink-soft); font-variant-numeric: tabular-nums; }
  .pl li.done span { text-decoration: line-through; color: var(--ink-soft); }
  .review { padding: 12px 14px; border-radius: var(--r-card); color: var(--ink-on-panel); }
  .review h3 { margin: 0 0 6px; font: 700 12px var(--font-body); letter-spacing: 0.05em; text-transform: uppercase; color: var(--ink-soft); }
  .review ul { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 6px; }
  .review li { display: flex; align-items: center; justify-content: space-between; gap: 8px; font: 600 13.5px var(--font-body); }
  .review button { flex: none; height: 30px; padding: 0 12px; border-radius: 999px; border: 1px solid var(--paper-edge); background: transparent; color: var(--ink-on-panel); font: 600 12.5px var(--font-body); cursor: pointer; }
  .review button:hover { background: var(--hover-on-panel); }
  .review button:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
  .review em { font-style: normal; font-size: 12.5px; color: var(--ink-soft); }
  .review p { margin: 6px 0 0; font-size: 12.5px; color: var(--ink-soft); }
  /* clear of each scene's own timer: under the camera in Quiet sky, beside the window in the nook */
  .rd-grow.sc-sky { top: 330px; left: auto; right: 28px; }
  .rd-grow.sc-nook { top: 420px; left: var(--nook-x, 784px); }
  .rd-grow :global(.gc) { background: transparent; border-color: transparent; }
</style>
