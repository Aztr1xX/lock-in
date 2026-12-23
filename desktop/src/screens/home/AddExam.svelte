<script lang="ts">
  // Adding an exam or test: what it is, when, the subject, how much is on it and how hard it is
  // for you. The revision goal comes from those, and the plan preview shows straight away what
  // it means for each day (or says honestly that it won't fit).
  import { store } from "../../game/store.svelte";
  import { subjectColor, hm, dayKeyOfDate } from "../../game/view";
  import { addDays, daysBetween } from "../../game/engine";
  import { dialog } from "../../ui/dialog";
  import Select from "../../ui/Select.svelte";
  import DateBox from "../../ui/DateBox.svelte";
  import { estimateGoalMin, sizeFromTopics, makePlan, SIZE_TEXT, HARD_TEXT, type Size, type Hard } from "../../game/planner";

  let { onclose }: { onclose?: () => void } = $props();
  const g = $derived(store.game);
  const set = $derived(store.data.settings);
  const realSubjects = $derived(set.subjects.filter((s) => s.toLowerCase() !== "general"));

  let name = $state(""), date = $state(""), subj = $state(""), touched = $state(false), err = $state("");
  let size = $state<Size>("medium"), hard = $state<Hard>("okay"), sizeTouched = $state(false);
  let topicText = $state(""), showTopics = $state(false);

  function guessSubject(n: string): string {
    const l = n.toLowerCase();
    const hit = realSubjects.find((s) => l.includes(s.toLowerCase()) || l.split(/\W+/).some((w) => w.length > 3 && s.toLowerCase().startsWith(w)));
    if (hit) return hit;
    return realSubjects.includes(set.subject) ? set.subject : realSubjects[0] ?? "";
  }
  $effect(() => { if (!touched) subj = guessSubject(name); });
  const isTest = $derived(/test|quiz/i.test(name));
  $effect(() => { if (!sizeTouched) size = isTest ? "small" : "large"; });

  const topics = $derived(topicText.split(/[\n,;]+/).map((t) => t.trim().slice(0, 40)).filter(Boolean).slice(0, 40));
  $effect(() => { if (topics.length && !sizeTouched) size = sizeFromTopics(topics.length); });
  const goalMin = $derived(estimateGoalMin(size, hard, topics.length));

  // what it does to your plan
  const day = $derived(/^\d{4}-\d{2}-\d{2}$/.test(date) && date > g.today ? date : null);
  const preview = $derived.by(() => {
    if (!day || !subj) return null;
    const now = store.plan;
    const others = (now?.plan.exams ?? []).map((p) => { const e = now!.byExam.get(p.id)!; return { id: e.id, subject: e.subject, title: e.title, day: addDays(p.finish, 2), goalMin: e.goalMin, done: e.goalMin - p.needMin }; });
    const week = set.planWeek.map((v) => v ?? set.goalMin);
    const p = makePlan({ today: g.today, roundMin: set.roundMin, week, off: set.planOff, exams: [...others, { id: "new", subject: subj, title: name, day, goalMin, done: 0 }] });
    const mine = p.exams.find((x) => x.id === "new")!;
    const others2 = p.exams.filter((x) => x.id !== "new").reduce((a, b) => a + b.shortMin, 0);
    const before = (now?.plan.shortMin ?? 0);
    return { mine, squeezes: others2 > before, starts: mine.start <= g.today ? "today" : fmtDay(mine.start), others: others.length, extra: p.extraPerDayMin };
  });
  const fmtDay = (k: string) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }); };
  const days = $derived(day ? daysBetween(g.today, day) : 0);

  function submit(e: SubmitEvent) {
    e.preventDefault();
    const n = name.trim().slice(0, 60), s = subj.trim().slice(0, 40);
    if (!n || !day) { err = "Give it a name and a date after today."; return; }
    if (!s || s.toLowerCase() === "general") { err = "Pick the subject you'll revise for it."; return; }
    if (!set.subjects.includes(s)) store.setSettings({ subjects: [...set.subjects, s].slice(0, 20) });
    const [y, m, d] = day.split("-").map(Number);
    store.addExam({ title: n, subject: s, kind: isTest ? "test" : "exam", date: new Date(y, m - 1, d).getTime(), goalMin, size, hard, topics: topics.map((t) => ({ name: t, conf: 0 as const })) });
    onclose?.();
  }
  const taken = $derived(new Map(store.data.exams.map((e) => [dayKeyOfDate(e.date), e.title || e.subject])));
</script>

<div class="veil" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) onclose?.(); }}>
  <div class="sheet panel" role="dialog" aria-modal="true" aria-labelledby="ae-h" tabindex="-1" use:dialog={{ onescape: () => onclose?.() }}><form class="inner" onsubmit={submit}>
    <h2 id="ae-h">Add an exam or test</h2>
    <div class="row3">
      <label class="f grow">What is it<input data-autofocus bind:value={name} maxlength="60" placeholder="Maths paper 1" /></label>
      <div class="f"><label for="ae-date">Date</label><DateBox id="ae-date" value={date} min={addDays(g.today, 1)} today={g.today} marks={taken} onpick={(k) => (date = k)} /></div>
      <div class="f subj"><label for="ae-subj">Subject</label>
        {#if realSubjects.length}
          <Select id="ae-subj" value={subj} options={realSubjects.map((s) => ({ value: s, label: s, color: subjectColor(s, set.subjects) }))} onpick={(s) => { subj = s; touched = true; }} />
        {:else}<input id="ae-subj" bind:value={subj} oninput={() => (touched = true)} maxlength="40" placeholder="Maths" />{/if}
      </div>
    </div>

    <fieldset>
      <legend>How much is on it?</legend>
      <div class="opts four">
        {#each ["small", "medium", "large", "huge"] as const as k}
          <label class="opt" class:on={size === k}><input type="radio" name="size" value={k} checked={size === k} onchange={() => { size = k; sizeTouched = true; }} /><span class="ot">{SIZE_TEXT[k]}</span></label>
        {/each}
      </div>
    </fieldset>
    <fieldset>
      <legend>How hard is {subj || "it"} for you?</legend>
      <div class="opts three">
        {#each ["easy", "okay", "hard"] as const as k}
          <label class="opt" class:on={hard === k}><input type="radio" name="hard" value={k} checked={hard === k} onchange={() => (hard = k)} /><span class="ot">{HARD_TEXT[k]}</span></label>
        {/each}
      </div>
    </fieldset>

    {#if showTopics}
      <label class="f">Topics <span class="opt-l">one per line or split with commas</span>
        <textarea bind:value={topicText} rows="3" maxlength="1600" placeholder="Algebra, Trigonometry, Calculus"></textarea>
      </label>
      {#if topics.length}<p class="tchips">{#each topics as t}<span>{t}</span>{/each}</p>{/if}
    {:else}
      <button type="button" class="link" onclick={() => (showTopics = true)}>+ List the topics (optional, the plan then says which one to do)</button>
    {/if}

    <div class="est" aria-live="polite">
      <div class="goal"><span class="big">About {hm(goalMin)}</span><span class="sm">of revision{subj ? ` for ${subj}` : ""}. You can change it later.</span></div>
      {#if preview}
        {#if preview.mine.shortMin > 0}
          <p class="warn"><strong>Tight.</strong> At your hours, {hm(preview.mine.shortMin)} of it won't fit in {days} days. About {preview.extra} min more a day would do it, or you can add time on some days in the plan.</p>
        {:else}
          <p class="fits"><i class="dot" style="background: {subjectColor(subj, set.subjects)}"></i>Fits. About {hm(preview.mine.perDayMin)} a day from {preview.starts}{preview.others ? `, alongside your ${preview.others === 1 ? "other exam" : preview.others + " other exams"}` : ""}.{preview.squeezes ? " It squeezes your other exams a little." : ""}</p>
        {/if}
      {:else}
        <p class="sm">Pick a date to see how it fits.</p>
      {/if}
    </div>
    {#if err}<p class="err" role="alert">{err}</p>{/if}
    <div class="acts"><button type="button" class="ghost-btn" onclick={() => onclose?.()}>Cancel</button><button type="submit" class="go">Add to my plan</button></div>
  </form></div>
</div>

<style>
  .veil { position: fixed; inset: 0; z-index: 40; display: grid; place-items: center; background: rgba(14, 12, 8, 0.42); }
  .sheet { width: min(620px, calc(100vw - 48px)); max-height: calc(100vh - 48px); overflow-y: auto; padding: 22px 24px 20px; color: var(--ink-on-panel); background: rgba(28, 30, 26, 0.92); }
  .inner { display: flex; flex-direction: column; gap: 14px; }
  h2 { margin: 0; font: 600 var(--fs-title) var(--font-display); font-variation-settings: "SOFT" 100; }
  .row3 { display: flex; gap: 10px; }
  .f { display: flex; flex-direction: column; gap: 5px; font: 600 var(--fs-small) var(--font-body); color: var(--ink-soft); }
  .grow { flex: 1; min-width: 0; }
  .subj { width: 178px; }
  input, textarea { height: 38px; padding: 0 10px; border-radius: 10px; border: 1px solid var(--paper-edge); background: rgba(12, 10, 8, 0.3); color: var(--ink-on-panel); font: var(--fs-body) var(--font-body); color-scheme: dark; }
  textarea { height: auto; padding: 8px 10px; resize: vertical; }
  fieldset { border: 0; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
  legend { padding: 0 0 6px; font: 600 var(--fs-small) var(--font-body); color: var(--ink-soft); }
  .opts { display: grid; gap: 6px; }
  .four { grid-template-columns: repeat(4, 1fr); }
  .three { grid-template-columns: repeat(3, 1fr); }
  .opt { position: relative; display: flex; align-items: center; justify-content: center; min-height: 40px; padding: 6px 10px; border-radius: 12px; background: rgba(244, 236, 218, 0.07); box-shadow: inset 0 0 0 1px var(--paper-edge); text-align: center; font: 600 var(--fs-small) var(--font-body); cursor: pointer; }
  .opt:hover { background: var(--hover-on-panel); }
  .opt.on { background: var(--chip); color: var(--chip-ink); box-shadow: 0 2px 0 var(--chip-shadow); }
  .opt input { position: absolute; opacity: 0; pointer-events: none; }
  .opt:has(input:focus-visible) { outline: 3px solid var(--focus); outline-offset: 2px; }
  .opt-l { font-weight: 500; }
  .tchips { margin: 0; display: flex; flex-wrap: wrap; gap: 5px; }
  .tchips span { padding: 3px 9px; border-radius: 999px; background: rgba(244, 236, 218, 0.1); font-size: var(--fs-small); }
  .link { align-self: flex-start; padding: 2px 0; border: 0; background: none; color: var(--ink-on-panel); font: 600 var(--fs-small) var(--font-body); text-decoration: underline; text-underline-offset: 3px; text-decoration-color: rgba(244, 236, 218, 0.4); cursor: pointer; }
  .est { display: flex; flex-direction: column; gap: 6px; padding: 12px 14px; border-radius: 14px; background: rgba(244, 236, 218, 0.06); border: 1px solid var(--paper-edge); }
  .goal { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; }
  .big { font: 600 var(--fs-title) var(--font-display); font-variation-settings: "SOFT" 100; }
  .sm { font-size: var(--fs-small); color: var(--ink-soft); margin: 0; }
  .fits, .warn { margin: 0; font-size: var(--fs-body); line-height: 1.4; }
  .fits .dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-right: 7px; }
  .warn { color: #f2c38a; }
  .err { margin: 0; font-size: var(--fs-small); color: #f2b8a8; }
  .acts { display: flex; justify-content: flex-end; gap: 8px; }
  .go { height: 42px; padding: 0 22px; border: 0; border-radius: 999px; background: var(--cta); color: #fbf6ea; font: 700 var(--fs-body) var(--font-body); box-shadow: 0 3px 0 var(--cta-shadow); cursor: pointer; }
  .go:hover { background: var(--cta-hi); }
  .go:focus-visible, .link:focus-visible, input:focus-visible, textarea:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
</style>
