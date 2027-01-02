<script lang="ts">
  // The live round and its break: turns the running round (run) and its saved outcome into the plain
  // values RoundView shows, in the scene picked in Settings.
  import { onMount, untrack } from "svelte";
  import { store } from "../game/store.svelte";
  import { subjectColor } from "../game/content";
  import { dayKey, flagsOf, growStage, resultWord, speciesOf } from "../game/engine";
  import { steps } from "../moments/moment";
  import { T } from "../game/tuning";
  import News from "../moments/News.svelte";
  import type { NewsAction } from "../moments/news";
  import type { RoundRecord } from "../game/types";
  import { devBus } from "../ui/devbus.svelte";
  import { BELL_SECS, run, type Flag } from "./run.svelte";
  import CameraPip from "./CameraPip.svelte";
  import RoundView from "./RoundView.svelte";
  import BreakDetails from "./BreakDetails.svelte";
  import { FLAG_COLOR, clock, minutes, type CameraFace, type Ending, type RoundActions, type RoundFace } from "./look";
  import type { Light } from "../ui/daylight";
  import { subjectRows } from "../ui/subjects";
  import { postureHere } from "../lib/live";
  import { endsLine, licence } from "../lib/licence.svelte";
  import { say } from "../ui/say.svelte";

  let { fromHome = false, onleave, onnews, L, stageW, stageH }: { /** Started from Home, where Shrubert was standing in the grass. */ fromHome?: boolean; onleave?: () => void; /** A break card wants to show something. */ onnews?: (to: NewsAction) => void; L: Light; stageW: number; stageH: number } = $props();

  const st = $derived(store.data.settings);
  const g = $derived(store.game);
  const subjects = $derived(st.subjects);
  const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;
  // the break started a moment ago; "now" moves with the store's clock plus the break's own tick
  let wall = $state(Date.now());
  // "Reset posture" says so for a few seconds after it's pressed
  let postureDone = $state(false);
  let postureT = 0;

  const COLOR = { clean: "#9DBB6A", good: "#D9C27A" };

  /** Why the round was Clean or Good, and what would have made it Clean. */
  function whyFor(r: RoundRecord): string {
    const flags = flagsOf(r), tools = [r.camera ? "the camera" : "", r.guarded ? "blocking" : ""].filter(Boolean);
    const on = tools.length === 2 ? "The camera and blocking were both on" : tools.length ? `${tools[0][0].toUpperCase()}${tools[0].slice(1)} was on` : "";
    if (!on) return "Good is as far as a timer goes. Turn on the camera or blocking and a round can be Clean.";
    if (flags > T.cleanMaxFlags) return `${on}. Up to ${T.cleanMaxFlags === 1 ? "one flag" : `${T.cleanMaxFlags} flags`} is forgiven, so this one was Good: you lose the Clean bonus, never the rest.`;
    return `${on}, so this was a Clean round${flags ? ", with one flag forgiven" : ""}.`;
  }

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

  // the plant's share of the round, said two ways: short on the result line, exact in the details
  const grew = $derived.by(() => {
    const gw = run.outcome?.growth;
    if (!gw || gw.added < 1) return null;
    const bloom = run.outcome?.blooms?.[0];
    if (bloom) { const n = speciesOf(bloom.species).name, more = run.outcome!.blooms!.length - 1; return { line: `${n} bloomed`, chip: `Your ${n.toLowerCase()} bloomed${more ? `, and ${more} more` : ""}` }; }
    if (gw.species) {
      const n = speciesOf(gw.species).name, wait = gw.waiting ?? 0;
      return wait >= 1 ? { line: `${n} +${minutes(gw.added - wait)}, ${minutes(wait)} waiting`, chip: `${n} +${minutes(gw.added - wait)}, and ${minutes(wait)} waiting for the win` } : { line: `${n} is ${minutes(gw.added)} closer`, chip: `${n} +${minutes(gw.added)}` };
    }
    return { line: `${minutes(gw.added)} of growth saved`, chip: `${minutes(gw.added)} of growth saved` };
  });

  // how the round went: one line on the break, the rest behind Details
  const result = $derived.by(() => {
    const o = run.outcome, rec = run.record;
    if (!rec) return { grade: "Not saved", color: "#D98A5F", parts: [run.saveProblem || "The round was under a minute."], line: `This round wasn't saved. ${run.saveProblem || "It was under a minute."}`, marks: [], focused: "", chips: [] };
    const span = Math.max(1, rec.end - rec.start);
    const marks = run.flags.filter((f) => f.counted).map((f) => ({
      pos: Math.min(99, Math.max(0, ((f.at - rec.start) / span) * 100)), w: Math.max(1.2, (((f.secs || 20) * 1000) / span) * 100), color: FLAG_COLOR[f.kind],
    }));
    const word = resultWord(rec.paid?.grade ?? "good", flagsOf(rec));
    const xp = o?.xp ? `+${o.xp} XP` : "";
    const perk = o?.perks.find((x) => /^(River stone|Sundial)/.test(x));
    const chips = [
      xp && o?.xpDoubled ? `${xp} (double)` : xp,
      o && o.nectar > 0 ? `+${o.nectar} Nectar${perk ? ` · ${perk.replace(": ", " ").replace(" Nectar", "")}` : ""}` : "",
      o?.damage ? `${o.damage.dmg} damage to ${o.damage.boss.the}${o.damage.beaten ? ", beaten" : ""}` : "",
      grew?.chip ?? "",
    ].filter(Boolean);
    const focused = run.keptFrom ? `Focused ${minutes(rec.focused)}, ${minutes(rec.focused - run.keptFrom)} more than planned` : run.countUp ? `Focused ${minutes(rec.focused)}, counted up` : `Focused ${Math.floor(rec.focused)} of ${rec.planned} min`;
    if (!o?.counted) return { grade: "Short round", color: "#B9AE95", parts: ["Too short to earn anything"], line: "Under 10 minutes, so it doesn't earn anything. It still counts toward today.", marks, focused, chips };
    return { grade: word === T.grades.clean.label || word === T.grades.good.label ? `${word} round` : word, color: COLOR[rec.paid?.grade === "clean" ? "clean" : "good"], parts: [xp, grew?.line ?? ""].filter(Boolean), line: `${lineFor(run.flags, rec.camera)} ${whyFor(rec)}`, marks, focused, chips };
  });

  // a round with no pest and nothing big gets the plain ending: what you did, and your plant growing
  const ending = $derived.by<Ending | null>(() => {
    const o = run.outcome, rec = run.record;
    if (run.phase !== "after" || !o || !rec || steps(o)[0] !== "ending") return null;
    const m = Math.floor(rec.focused), gw = o.growth;
    const first = [...g.outcomes.values()].filter((x) => x.counted).length === 1;
    return {
      title: first ? "Your first round, done." : `${m} minutes, all yours.`,
      parts: [first ? `${m} minutes, all yours` : result.grade, result.parts[0]?.startsWith("+") ? result.parts[0] : ""].filter(Boolean),
      plant: gw?.species && gw.added > 0 ? { species: gw.species, from: Math.min(1, gw.before / gw.need), to: Math.min(1, gw.after / gw.need), stageFrom: Math.max(1, growStage(gw.before, gw.need)), stageTo: Math.max(1, growStage(gw.after, gw.need)) } : null,
      grew: grew?.line ?? "",
    };
  });

  const today = $derived(g.days.get(dayKey(store.now)));
  const roundNo = $derived(run.record ? Math.max(1, today?.rounds ?? 1) : (today?.rounds ?? 0) + 1);
  const now = $derived(store.now + (wall - store.tick));

  const camera = $derived<CameraFace | null>(run.camOn ? {
    status: run.camStatus === "starting" ? "starting" : "on", state: run.camState, view: run.viewOn, floating: run.pip, postureDone,
    picture: run.picture && run.viewOn ? "data:image/jpeg;base64," + run.picture : "",
    flags: run.flags, startAt: run.startAt, now, focusedSecs: run.focusedSecs, plannedSecs: run.plannedSecs,
  } : null);

  const rows = $derived(subjectRows(g, subjects));
  const R = $derived<RoundFace>({
    phase: run.phase === "idle" ? "after" : run.phase, now,
    timer: st.timer, numbers: st.numbers, shrubert: st.shrubert,
    subject: run.subject, subjectColor: subjectColor(run.subject, subjects),
    secs: run.phase === "break" ? run.breakLeft : run.countUp ? run.focusedSecs : run.remainSecs,
    // counting up, the shape fills toward each 25 minutes
    left: run.phase === "break" ? run.breakLeft / Math.max(1, run.breakSecs) : run.countUp ? 1 - (run.focusedSecs % 1500) / 1500 : run.remainSecs / Math.max(1, run.plannedSecs),
    countUp: run.countUp, bell: run.atBell ? Math.ceil(run.bellLeft) : null, keptFrom: run.keptFrom, mayKeep: run.mayKeep, paused: run.paused, away: run.away, toast: run.toast,
    camera, cameraFailed: run.camStatus === "problem",
    breakPassed: run.breakSecs - run.breakLeft, extended: run.extended,
    breakLabel: `${run.longBreak ? "Long break" : "Break"} until ${clock(now + run.breakLeft * 1000)}`,
    nextRound: roundNo + 1, nextSubject: run.nextSubject, nextColor: subjectColor(run.nextSubject, subjects), subjects: rows,
    result: { grade: result.grade, color: result.color, parts: result.parts, flagged: run.record ? run.flags.filter((f) => f.counted).length : 0 },
    ending,
    endedLine: run.record
      ? `${minutes(run.record.focused)} of ${run.subject} still ${Math.floor(run.record.focused) === 1 ? "counts" : "count"} toward today.${st.blocking ? " Blocking is off until your next round." : ""}`
      : run.saveProblem ? `This round wasn't saved. ${run.saveProblem}` : "That was under a minute, so nothing was saved.",
  });
  const note = $derived([run.longBreak ? "A longer break, 4 rounds done." : "", st.blocking ? "Blocked sites are open until your next round." : "", run.record?.camera ? "The camera is resting." : ""].filter(Boolean).join(" "));

  // the plant you're growing, creeping along as you focus (at the Good-round pace until the round is
  // graded; the saved number takes over when it ends). Only its stage shows, so it's drawn again only then.
  const kind = $derived(g.growing?.species ?? "");
  const stage = $derived.by(() => {
    const gw = g.growing;
    if (!gw) return 1;
    const more = run.phase === "focus" ? (run.focusedSecs / 60) * T.grades.good.mult * (g.pest || g.pestDue ? 1 - T.pestSlow : 1) : 0;
    return Math.max(1, growStage(Math.min(gw.need * 0.999, gw.grown + more), gw.need));
  });
  const sprout = $derived(kind ? { species: kind, stage } : null);

  const A: RoundActions = {
    togglePause: () => run.togglePause(),
    keepGoing: () => run.keepGoing(),
    takeBreak: () => run.takeBreak(),
    endEarly: () => run.finish(run.atBell ? "done" : "early"),
    dismissToast: () => run.dismissToast(),
    setView: (on) => run.setView(on),
    setFloating: (on) => run.setPip(on),
    resetPosture: () => {
      postureHere().then(() => { postureDone = true; clearTimeout(postureT); postureT = window.setTimeout(() => (postureDone = false), 4000); }).catch(() => {});
    },
    startNext: () => run.start(run.nextSubject),
    extend: () => run.extend(),
    pickSubject: (name) => run.pickSubject(name),
    leave: () => { run.leave(); onleave?.(); },
    endingDone: () => { if (run.phase === "after") run.startBreak(); },
  };

  // what you'd see happen, said once for a screen reader. The clock itself is only read when asked for
  const heldNow = $derived(run.phase === "focus" ? (run.away ? "away" : run.paused ? "paused" : "running") : "");
  let was = "";
  $effect(() => {
    const h = heldNow;
    if (h === "running") say(was ? "The clock is running again." : `Round started. ${run.countUp ? "Counting up" : minutes(run.plannedSecs / 60)}, ${untrack(() => run.subject)}.`);
    else if (h === "paused") say("Paused.");
    else if (h === "away") say("You're away, so the clock has stopped.");
    was = h;
  });
  $effect(() => { if (run.toast) say(run.toast.text); });
  const atBell = $derived(run.phase === "focus" && run.atBell), kept = $derived(run.phase === "focus" && run.keptFrom > 0);
  $effect(() => { if (atBell) say(`${minutes(run.plannedSecs / 60)} done. Take your break, or keep going. The break starts by itself in ${BELL_SECS} seconds.`); });
  $effect(() => { if (kept) say("Carrying on. The clock counts up until you finish."); });
  const lastMinute = $derived(run.phase === "focus" && !run.countUp && !run.atBell && run.remainSecs <= 60);
  $effect(() => { if (lastMinute) say("One minute left."); });
  const onBreak = $derived(run.phase === "break"), breakOver = $derived(run.phase === "break" && run.breakLeft <= 0);
  // the trial's last day is said once, for the length of one break
  let trialLine = $state("");
  $effect(() => {
    const on = onBreak;
    untrack(() => {
      trialLine = on && !store.data.seen.trialends ? endsLine(licence.s, Date.now()) : "";
      if (trialLine) store.markSeen("trialends");
      if (on) say(`Break, ${minutes(run.breakSecs / 60)}. ${result.grade}. ${result.parts.join(". ")}${trialLine ? `. ${trialLine}` : ""}`);
    });
  });
  $effect(() => { if (breakOver) say("Break's over. Start the next round when you're ready."); });

  // Space pauses and resumes, unless it's meant for a control of its own
  function key(e: KeyboardEvent) {
    if (e.key !== " " || e.repeat || e.ctrlKey || e.altKey || e.metaKey || run.phase !== "focus") return;
    const el = e.target as HTMLElement | null;
    if (el?.closest?.("button, input, select, textarea, a, [role=dialog], [contenteditable]")) return;
    e.preventDefault();
    run.togglePause();
  }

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
</script>

<svelte:window onkeydown={key} />

<RoundView {R} {A} scene={st.scene} {L} width={stageW} height={stageH} hop={fromHome} {sprout}>
  {#snippet ask()}
    {#if run.record?.topic}
      {#if run.topicRated}<p class="ask">Noted. Shaky topics come back sooner.</p>
      {:else}
        <div class="ask" role="group" aria-label="How did {run.record.topic} feel?"><span>How did {run.record.topic} feel?</span>
          {#each [["Shaky", 1], ["Okay", 2], ["Solid", 3]] as const as [word, v]}<button type="button" class="rv-btn" onclick={() => run.rateTopic(v)}>{word}</button>{/each}</div>
      {/if}
    {/if}
    {#if trialLine}<p class="ask">{trialLine}</p>{/if}
  {/snippet}
  {#snippet news()}{#if run.outcome}<News outcome={run.outcome} onopen={(to) => onnews?.(to)} />{/if}{/snippet}
  {#snippet details(close: () => void)}<BreakDetails grade={result.grade} color={result.color} line={result.line} marks={result.marks} focused={result.focused} chips={result.chips} {note} {roundNo} onclose={close} />{/snippet}
</RoundView>
{#if run.pip && run.camOn && run.phase === "focus"}
  <CameraPip picture={camera?.picture ?? ""} note={run.camStatus === "starting" ? "Starting the camera..." : "Checking. No picture yet."} onclose={() => run.setPip(false)} />
{/if}

<style>
  .ask { margin: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 8px 0 2px; border-top: 1px solid var(--paper-edge); }
  .ask span { margin-right: 6px; }
</style>
