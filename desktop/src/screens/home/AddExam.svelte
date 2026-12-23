<script lang="ts">
  // Adding an exam, a test or a project: what it is, when, the subject, how much is on it and how hard it
  // is for you. The goal comes from those, and the plan preview shows straight away what it means for each
  // day. When the full amount is more than you'd manage, a goal that fits is offered next to it.
  import { tick } from "svelte";
  import { MAX_SUBJECTS, store } from "../../game/store.svelte";
  import { subjectColor, hm, dayKeyOfDate } from "../../game/view";
  import { addDays, daysBetween } from "../../game/engine";
  import { daysOff, goalThatFits, realHours } from "../../game/planView";
  import type { Exam } from "../../game/types";
  import { dialog } from "../../ui/dialog";
  import Select from "../../ui/Select.svelte";
  import DateBox from "../../ui/DateBox.svelte";
  import { estimateGoalMin, sizeFromTopics, makePlan, SIZE_TEXT, HARD_TEXT, type Size, type Hard, type PlanExam } from "../../game/planner";

  let { onclose }: { onclose?: () => void } = $props();
  const g = $derived(store.game);
  const set = $derived(store.data.settings);
  const realSubjects = $derived(set.subjects.filter((s) => s.toLowerCase() !== "general"));

  type Kind = Exam["kind"];
  const KINDS: { value: Kind; label: string }[] = [{ value: "exam", label: "Exam" }, { value: "test", label: "Test or quiz" }, { value: "project", label: "Essay or project" }];
  const SIZES: Record<Kind, Size[]> = { exam: ["small", "medium", "large", "huge"], test: ["quiz", "small", "medium", "large", "huge"], project: ["small", "medium", "large", "huge"] };
  // a project isn't made of chapters
  const WORK_TEXT: Record<Size, string> = { quiz: "", small: "A page or two", medium: "An essay or report", large: "A big project", huge: "A whole term's project" };
  const EXAMPLE: Record<Kind, string> = { exam: "Maths paper 1", test: "Maths test", project: "History essay" };

  let name = $state(""), date = $state(""), err = $state("");
  // what you picked yourself; until then each follows the name (a click counts also when it was already on)
  let kindPick = $state<Kind | null>(null), subjPick = $state<string | null>(null), sizePick = $state<Size | null>(null);
  let hard = $state<Hard>("okay");
  let topicText = $state(""), showTopics = $state(false);
  let full = $state(false); // the full amount, when a lower goal is offered
  let weekly = $state(false), times = $state(8);
  let typing = $state(false); // a subject that isn't on the list yet
  let added = $state({ n: 0, text: "" });
  let nameBox: HTMLInputElement;

  const has = (words: string) => new RegExp(`\\b(${words})(?![a-z])`, "i").test(name);
  const isQuiz = $derived(has("quiz|quizzes"));
  const kind = $derived<Kind>(kindPick ?? (isQuiz || has("tests?") ? "test" : has("essays?|projects?|assignments?|coursework") ? "project" : "exam"));
  const project = $derived(kind === "project");

  function guessSubject(n: string): string {
    const l = n.toLowerCase();
    const hit = realSubjects.find((s) => l.includes(s.toLowerCase()) || l.split(/\W+/).some((w) => w.length > 3 && s.toLowerCase().startsWith(w)));
    if (hit) return hit;
    return realSubjects.includes(set.subject) ? set.subject : realSubjects[0] ?? "";
  }
  const subj = $derived(subjPick ?? guessSubject(name));
  const OTHER = "+other"; // the last thing on the list: type a new one
  async function pickSubject(s: string) {
    typing = s === OTHER; err = "";
    subjPick = typing ? "" : s;
    if (typing) { await tick(); document.getElementById("ae-subj")?.focus(); }
  }
  async function backToList() {
    typing = false; subjPick = null;
    await tick();
    document.getElementById("ae-subj")?.focus();
  }

  const topics = $derived(project ? [] : topicText.split(/[\n,;]+/).map((t) => t.trim().slice(0, 40)).filter(Boolean).slice(0, 40));
  const size = $derived.by((): Size => {
    if (sizePick && SIZES[kind].includes(sizePick)) return sizePick;
    if (kind === "test" && isQuiz && topics.length <= 2) return "quiz";
    if (topics.length) return sizeFromTopics(topics.length);
    return { exam: "large", test: "small", project: "medium" }[kind] as Size;
  });
  const fullMin = $derived(estimateGoalMin(size, hard, topics.length));

  // what it does to your plan
  const day = $derived(/^\d{4}-\d{2}-\d{2}$/.test(date) && date > g.today ? date : null);
  const repeats = $derived(kind === "test" && weekly ? times : 1);
  const lastDay = $derived(day ? addDays(day, 7 * (repeats - 1)) : null);
  const week = $derived(set.planWeek.map((v) => v ?? set.goalMin));
  const usual = $derived(realHours(g, week, set.roundMin));
  const others = $derived((store.plan?.plan.exams ?? []).map((p): PlanExam => { const e = store.plan!.byExam.get(p.id)!; return { id: e.id, subject: e.subject, title: e.title, day: dayKeyOfDate(e.date), goalMin: e.goalMin, done: e.goalMin - p.needMin, project: e.kind === "project" }; }));
  const planWith = (from: string, goal: number, hours: number[]) => makePlan({
    today: g.today, roundMin: set.roundMin, week: hours, off: daysOff(g, set.planOff),
    exams: [...others, ...Array.from({ length: repeats }, (_, i) => ({ id: `new${i}`, subject: subj, title: "", day: addDays(from, 7 * i), goalMin: goal, done: 0, project }))],
  });
  const shortOf = (p: ReturnType<typeof makePlan>) => p.exams.find((x) => x.id === "new0")!.shortMin;
  /** A lower goal, when the full amount is too much. `room` is false when even an hour is a squeeze. */
  const lower = $derived.by(() => {
    if (!day || !subj) return null;
    const f = goalThatFits(g, store.data, { subject: subj, day, fullMin, project });
    return f.fits ? null : { goalMin: f.goalMin, room: f.goalMin > 60 || shortOf(planWith(day, f.goalMin, usual)) <= 0 };
  });
  const goalMin = $derived(lower && !full ? lower.goalMin : fullMin);
  const preview = $derived.by(() => {
    if (!day || !subj) return null;
    const p = planWith(day, goalMin, week);
    const mine = p.exams.find((x) => x.id === "new0")!;
    const sum = (mineToo: boolean) => p.exams.filter((x) => x.id.startsWith("new") === mineToo).reduce((a, b) => a + b.shortMin, 0);
    return {
      mine, starts: mine.start <= g.today ? "today" : fmtDay(mine.start), others: others.length,
      // spread over the days there are: the plan's own figure is for all your exams together
      extra: Math.max(p.extraPerDayMin, Math.ceil(mine.shortMin / Math.max(1, days) / 15) * 15),
      squeezes: sum(false) > (store.plan?.plan.shortMin ?? 0), later: sum(true) - mine.shortMin,
      // a goal offered because it fits is never called tight
      tight: mine.shortMin > 0 && !(lower?.room && !full),
    };
  });
  const otherWord = $derived(others.some((o) => o.project) ? "deadline" : "exam");
  const fmtDay = (k: string) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }); };
  const days = $derived(day ? daysBetween(g.today, day) : 0);

  function save(): boolean {
    const n = name.trim().slice(0, 60);
    let s = subj.trim().slice(0, 40);
    if (!n || !day) { err = "Give it a name and a date after today."; return false; }
    if (!s || s.toLowerCase() === "general") { err = project ? "Pick the subject it's for." : "Pick the subject you'll revise for it."; return false; }
    if (!store.addSubject(s)) { err = `Your subject list is full (${MAX_SUBJECTS}). Remove one in Settings first.`; return false; }
    s = store.data.settings.subjects.find((x) => x.toLowerCase() === s.toLowerCase()) ?? s; // spelt as on the list
    const [y, m, d] = day.split("-").map(Number);
    const exam = { title: n, subject: s, kind, date: new Date(y, m - 1, d).getTime(), goalMin, ...(goalMin < fullMin ? { fullMin } : {}), size, hard, topics: topics.map((t) => ({ name: t, conf: 0 as const })) };
    if (repeats > 1) store.addWeekly(exam, repeats); else store.addExam(exam);
    added = { n: added.n + 1, text: `${n} added${repeats > 1 ? ` for ${repeats} weeks` : ""}.` };
    return true;
  }
  function submit(e: SubmitEvent) { e.preventDefault(); if (save()) onclose?.(); }
  /** Saves this one and starts the next with a clean form. */
  function another() {
    if (!save()) return;
    name = date = topicText = err = "";
    kindPick = subjPick = sizePick = null;
    hard = "okay";
    showTopics = full = weekly = typing = false;
    times = 8;
    nameBox.focus();
  }
  // a day can have more than one
  const taken = $derived.by(() => {
    const on = new Map<string, string>();
    for (const e of store.data.exams) { const k = dayKeyOfDate(e.date), t = e.title || e.subject; on.set(k, on.has(k) ? `${on.get(k)}, ${t}` : t); }
    return on;
  });
</script>

<div class="veil" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) onclose?.(); }}>
  <div class="sheet panel" role="dialog" aria-modal="true" aria-labelledby="ae-h" tabindex="-1" use:dialog={{ onescape: () => onclose?.() }}><form onsubmit={submit} oninput={() => (err = "")}><div class="inner">
    <h2 id="ae-h">Add an exam, test or project</h2>
    <fieldset>
      <legend class="sr">What is it?</legend>
      <div class="opts three">
        {#each KINDS as k (k.value)}
          <label class="opt" class:on={kind === k.value}><input type="radio" name="kind" value={k.value} checked={kind === k.value} onclick={() => (kindPick = k.value)} /><span>{k.label}</span></label>
        {/each}
      </div>
    </fieldset>
    <div class="row3">
      <label class="f grow">Name<input data-autofocus bind:this={nameBox} bind:value={name} maxlength="60" placeholder={EXAMPLE[kind]} autocomplete="off" /></label>
      <div class="f"><label for="ae-date">{project ? "Due" : "Date"}</label><DateBox id="ae-date" value={date} min={addDays(g.today, 1)} today={g.today} marks={taken} onpick={(k) => { date = k; err = ""; }} /></div>
      <div class="f subj"><label for="ae-subj">Subject</label>
        {#if realSubjects.length && !typing}
          <Select id="ae-subj" value={subj} options={[...realSubjects.map((s) => ({ value: s, label: s, color: subjectColor(s, set.subjects) })), { value: OTHER, label: "Another subject..." }]} onpick={pickSubject} />
        {:else}
          <span class="own"><input id="ae-subj" value={subj} oninput={(e) => (subjPick = e.currentTarget.value)} maxlength="40" placeholder="Its name" autocomplete="off" />
            {#if realSubjects.length}<button type="button" aria-label="Back to your subjects" title="Back to your subjects" onclick={backToList}><svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M2.5 2.5l7 7M9.5 2.5l-7 7"></path></svg></button>{/if}</span>
        {/if}
      </div>
    </div>

    <fieldset>
      <legend>{project ? "How big is it?" : "How much is on it?"}</legend>
      <div class="opts" class:four={SIZES[kind].length === 4} class:five={SIZES[kind].length === 5}>
        {#each SIZES[kind] as k (k)}
          <label class="opt" class:on={size === k}><input type="radio" name="size" value={k} checked={size === k} onclick={() => (sizePick = k)} /><span>{project ? WORK_TEXT[k] : SIZE_TEXT[k]}</span></label>
        {/each}
      </div>
    </fieldset>
    <fieldset>
      <legend>How hard is {subj.trim() || "it"} for you?</legend>
      <div class="opts three">
        {#each ["easy", "okay", "hard"] as const as k}
          <label class="opt" class:on={hard === k}><input type="radio" name="hard" value={k} checked={hard === k} onchange={() => (hard = k)} /><span>{HARD_TEXT[k]}</span></label>
        {/each}
      </div>
    </fieldset>

    {#if kind === "test"}
      <div class="repeat">
        <label class="tick"><input type="checkbox" bind:checked={weekly} />Repeats every week</label>
        {#if weekly}
          <span class="times" role="group" aria-label="How many weeks">
            <button type="button" class="step" aria-label="One week less" aria-disabled={times <= 2} onclick={() => (times = Math.max(2, times - 1))}>−</button>
            <span class="n" aria-live="polite">{times} weeks</span>
            <button type="button" class="step" aria-label="One week more" aria-disabled={times >= 16} onclick={() => (times = Math.min(16, times + 1))}>+</button>
          </span>
        {/if}
      </div>
    {/if}
    {#if project}<!-- nothing to list -->
    {:else if showTopics}
      <label class="f">Topics <span class="opt-l">one per line or split with commas</span>
        <textarea bind:value={topicText} rows="3" maxlength="1600" placeholder="Algebra, Trigonometry, Calculus"></textarea>
      </label>
      {#if topics.length}<p class="tchips">{#each topics as t}<span>{t}</span>{/each}</p>{/if}
    {:else}
      <button type="button" class="link" onclick={() => (showTopics = true)}>+ List the topics (optional, the plan then says which one to do)</button>
    {/if}

    <div class="est">
      <div class="goal" aria-live="polite"><span class="big">About {hm(goalMin)}</span><span class="sm">of {project ? "work" : "revision"}{subj.trim() ? ` for ${subj.trim()}` : ""}. You can change it later.</span></div>
      {#if lower}
        <fieldset>
          <legend class="sr">Your goal</legend>
          <div class="opts two">
            <label class="opt" class:on={!full}><input type="radio" name="goal" checked={!full} onchange={() => (full = false)} /><span>About {hm(lower.goalMin)}, {!lower.room ? "as there isn't much time" : usual === week ? "fits the hours in your plan" : "fits the time you usually have"}</span></label>
            <label class="opt" class:on={full}><input type="radio" name="goal" checked={full} onchange={() => (full = true)} /><span>About {hm(fullMin)}, the full amount</span></label>
          </div>
        </fieldset>
      {/if}
      <div class="says" aria-live="polite">{#if preview}
        {#if preview.tight}
          <p class="warn"><strong>Tight.</strong> At your hours, {hm(preview.mine.shortMin)} of it won't fit in {days} {days === 1 ? "day" : "days"}. {preview.extra > 180 ? "Start with what matters most." : `About ${hm(preview.extra)} more a day would do it, or you can add time on some days in the plan.`}</p>
        {:else if lower && full}
          <p class="fits"><i class="dot" style="background: {subjectColor(subj, set.subjects)}"></i>It fits the hours in your plan, but that's more than you usually study. About {hm(preview.mine.perDayMin)} a day from {preview.starts}.</p>
        {:else}
          <p class="fits"><i class="dot" style="background: {subjectColor(subj, set.subjects)}"></i>Fits. About {hm(preview.mine.perDayMin)} a day from {preview.starts}{preview.others ? `, alongside your ${preview.others === 1 ? `other ${otherWord}` : `${preview.others} other ${otherWord}s`}` : ""}.{preview.squeezes ? ` It squeezes your other ${otherWord}s a little.` : ""}</p>
        {/if}
        {#if repeats > 1}<p class="sm">The last one is on {fmtDay(lastDay!)}.{preview.later > 0 ? ` With all ${repeats} in your plan, ${hm(preview.later)} of the later ones won't fit at your hours.` : ""}</p>{/if}
      {:else}
        <p class="sm">Pick a date to see how it fits.</p>
      {/if}</div>
    </div></div>
    {#if err}<p class="err" role="alert">{err}</p>{/if}
    <p class="added" role="status">{#key added.n}{#if added.n && !err}<span>{added.text}</span>{/if}{/key}</p>
    <div class="acts">
      <button type="button" class="ghost-btn" onclick={() => onclose?.()}>{added.n ? "Close" : "Cancel"}</button>
      <button type="button" class="ghost-btn" onclick={another}>Save and add another</button>
      <button type="submit" class="go">Add to my plan</button>
    </div>
  </form></div>
</div>

<style>
  .veil { position: fixed; inset: 0; z-index: 40; display: grid; grid-template-rows: minmax(0, 1fr); place-items: center; padding: 24px; background: rgba(14, 12, 8, 0.42); }
  .sheet { display: flex; width: min(620px, 100%); max-height: 100%; box-sizing: border-box; color: var(--ink-on-panel); background: rgba(28, 30, 26, 0.92); }
  /* on a low window the middle scrolls and the buttons stay in reach */
  form { flex: 1; min-width: 0; min-height: 0; display: flex; flex-direction: column; }
  .inner { min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 14px; padding: 22px 24px 12px; mask-image: linear-gradient(#000 calc(100% - 12px), transparent); }
  .inner > * { flex: none; }
  h2 { margin: 0; font: 600 var(--fs-title) var(--font-display); font-variation-settings: "SOFT" 100; }
  .row3 { display: flex; gap: 10px; }
  .f { display: flex; flex-direction: column; gap: 5px; font: 600 var(--fs-small) var(--font-body); color: var(--ink-soft); }
  .grow { flex: 1; min-width: 0; }
  .subj { width: 178px; }
  input, textarea { height: 38px; padding: 0 10px; border-radius: 10px; border: 1px solid var(--paper-edge); background: rgba(12, 10, 8, 0.3); color: var(--ink-on-panel); font: var(--fs-body) var(--font-body); color-scheme: dark; }
  .own { position: relative; display: flex; }
  .own input { flex: 1; min-width: 0; padding-right: 36px; }
  .own button { position: absolute; right: 4px; top: 4px; display: grid; place-items: center; width: 30px; height: 30px; border: 0; border-radius: 8px; background: transparent; color: inherit; cursor: pointer; }
  .own button:hover { background: var(--hover-on-panel); }
  .own svg { fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; }
  textarea { height: auto; padding: 8px 10px; resize: vertical; }
  fieldset { border: 0; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
  legend { padding: 0 0 6px; font: 600 var(--fs-small) var(--font-body); color: var(--ink-soft); }
  .opts { display: grid; gap: 6px; }
  .four { grid-template-columns: repeat(4, 1fr); }
  .five { grid-template-columns: repeat(5, 1fr); }
  .two { grid-template-columns: repeat(2, 1fr); }
  .three { grid-template-columns: repeat(3, 1fr); }
  .opt { position: relative; display: flex; align-items: center; justify-content: center; min-height: 40px; padding: 6px 10px; border-radius: 12px; background: rgba(244, 236, 218, 0.07); box-shadow: inset 0 0 0 1px var(--paper-edge); text-align: center; font: 600 var(--fs-small) var(--font-body); cursor: pointer; }
  .opt:hover { background: var(--hover-on-panel); }
  .opt.on { background: var(--chip); color: var(--chip-ink); box-shadow: 0 2px 0 var(--chip-shadow); }
  .opt input { position: absolute; opacity: 0; pointer-events: none; }
  .opt:has(input:focus-visible) { outline: 3px solid var(--focus); outline-offset: 2px; }
  .sr { position: absolute; width: 1px; height: 1px; padding: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  .repeat { display: flex; align-items: center; gap: 14px; min-height: 32px; font: 600 var(--fs-small) var(--font-body); }
  .tick { display: flex; align-items: center; gap: 8px; cursor: pointer; }
  .tick input { width: 18px; height: 18px; margin: 0; padding: 0; accent-color: var(--moss-hi); cursor: pointer; }
  .times { display: flex; align-items: center; gap: 6px; }
  .times .n { min-width: 64px; text-align: center; font-variant-numeric: tabular-nums; }
  .step { width: 32px; height: 32px; padding: 0; border: 1px solid var(--paper-edge); border-radius: 10px; background: transparent; color: inherit; font: 600 var(--fs-lead) var(--font-body); line-height: 1; cursor: pointer; }
  .step:hover { background: var(--hover-on-panel); }
  .step[aria-disabled="true"] { opacity: 0.4; background: transparent; cursor: default; }
  .opt-l { font-weight: 500; }
  .tchips { margin: 0; display: flex; flex-wrap: wrap; gap: 5px; }
  .tchips span { padding: 3px 9px; border-radius: 999px; background: rgba(244, 236, 218, 0.1); font-size: var(--fs-small); }
  .link { align-self: flex-start; padding: 2px 0; border: 0; background: none; color: var(--ink-on-panel); font: 600 var(--fs-small) var(--font-body); text-decoration: underline; text-underline-offset: 3px; text-decoration-color: rgba(244, 236, 218, 0.4); cursor: pointer; }
  .says { display: flex; flex-direction: column; gap: 4px; }
  .est { display: flex; flex-direction: column; gap: 8px; padding: 12px 14px; border-radius: 14px; background: rgba(244, 236, 218, 0.06); border: 1px solid var(--paper-edge); }
  .goal { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; }
  .big { font: 600 var(--fs-title) var(--font-display); font-variation-settings: "SOFT" 100; }
  .sm { font-size: var(--fs-small); color: var(--ink-soft); margin: 0; }
  .fits, .warn { margin: 0; font-size: var(--fs-body); line-height: 1.4; }
  .fits .dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-right: 7px; }
  .warn { color: #f2c38a; }
  .err, .added { margin: 2px 24px 6px; font-size: var(--fs-small); line-height: 1.35; overflow-wrap: anywhere; }
  .err { color: #f2b8a8; }
  .added { color: #c4e08a; }
  .added:not(:has(span)) { margin: 0; }
  .acts { display: flex; align-items: center; justify-content: flex-end; gap: 8px; padding: 6px 24px 20px; }
  .go { height: 42px; padding: 0 22px; border: 0; border-radius: 999px; background: var(--cta); color: #fbf6ea; font: 700 var(--fs-body) var(--font-body); box-shadow: 0 3px 0 var(--cta-shadow); cursor: pointer; }
  .go:hover { background: var(--cta-hi); }
  .go:focus-visible, .link:focus-visible, .step:focus-visible, .own button:focus-visible, input:focus-visible, textarea:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
</style>
