<script lang="ts">
  // Feeds one exam storm: how much is revised, the pace, the last 14 days of that subject, and
  // afterwards how it went and the mark (saved on the jar). The bar along the bottom changes the exam
  // itself, also once it's beaten or over, because exams get moved.
  import { tick } from "svelte";
  import Storm from "../moments/Storm.svelte";
  import { WORDS, type StormActions, type StormFacts } from "../moments/storm";
  import { store } from "../game/store.svelte";
  import { subjectColor } from "../game/content";
  import { dayKey, addDays, daysBetween, headStart } from "../game/engine";
  import { dayKeyOfDate, examDate, gearOf } from "../game/view";
  import { heroSvg } from "../art/hero";
  import { dialog } from "../ui/dialog";
  import Select from "../ui/Select.svelte";
  import DateBox from "../ui/DateBox.svelte";

  let { examId, onclose, onpick, moment = false }: { examId: string; onclose?: () => void; /** Shown straight after the round that beat it. */ moment?: boolean; onpick?: (subject: string) => void } = $props();
  const g = $derived(store.game);
  const st = $derived([...g.exams, ...g.jars].find((x) => x.exam.id === examId) ?? null);
  const DOW = ["M", "T", "W", "T", "F", "S", "S"];

  /** "Thursday" this week, "Thu 14 Jan" after that. */
  const dayName = (k: string) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString("en-GB", daysBetween(g.today, k) < 7 ? { weekday: "long" } : { weekday: "short", day: "numeric", month: "short" }); };

  // the exam plan's pace for this storm (Storm.svelte shows it in place of the even split)
  const planPace = $derived.by(() => {
    const p = store.plan?.plan.exams.find((x) => x.id === examId);
    if (!p || p.needMin <= 0) return null;
    const tb = store.plan!.today.filter((b) => b.examId === examId);
    const tr = tb.reduce((a, b) => a + b.rounds, 0), td = tb.reduce((a, b) => a + b.done, 0);
    const today = tr === 0 ? (g.today < p.start ? "Nothing for it in today's plan yet." : "Nothing for it in today's plan. It comes back in a day or two.") : td >= tr ? "Today's rounds for it are done." : `Today's plan: ${tr - td} more ${tr - td === 1 ? "round" : "rounds"} of it.`;
    return { per: Math.ceil(p.perDayMin / 5) * 5, by: dayName(p.finish), tight: p.shortMin > 0, short: p.shortMin, today };
  });
  /** The full amount, when the goal was set lower. */
  const lowered = $derived(st?.exam.fullMin && st.exam.fullMin > st.exam.goalMin ? st.exam.fullMin : null);
  // the plan's word on this storm
  const note = $derived.by(() => {
    const p = store.plan?.plan.exams.find((x) => x.id === examId);
    if (!p || !st || st.passed) return null;
    if (st.beaten || p.needMin <= 0) {
      const keeps = st.exam.kind === "project" ? "Your plan leaves the time for other things now." : "Your plan keeps it fresh with a round every other day.";
      return { text: lowered ? keeps : `Goal reached. ${keeps}`, behind: false }; // a lowered goal has its own line for that
    }
    if (p.shortMin > 0) return { text: `Add time on some days in the plan, or lower the goal.`, behind: true };
    if (g.today < p.start) return { text: `Your plan starts it ${daysBetween(g.today, p.start) === 1 ? "tomorrow" : `on ${dayName(p.start)}`}.`, behind: false };
    return null;
  });
  const facts = $derived.by((): StormFacts | null => {
    if (!st) return null;
    const e = st.exam;
    const log: number[] = [], logDays: string[] = [];
    for (let i = 13; i >= 0; i--) {
      const k = addDays(g.today, -i);
      log.push(Math.round(g.days.get(k)?.subjects[e.subject] ?? 0));
      const [y, m, d] = k.split("-").map(Number);
      logDays.push(DOW[(new Date(y, m - 1, d, 12).getDay() + 6) % 7]);
    }
    // the round that weathered it, for its Nectar and how early it was
    let nectar = 0, daysEarly = 0;
    if (st.beatenAt) {
      daysEarly = Math.max(0, daysBetween(dayKey(st.beatenAt), dayKeyOfDate(e.date)));
      nectar = st.nectar;
    }
    const d = examDate(e.date), topics = e.topics ?? [];
    return {
      name: e.title || `${e.subject} ${e.kind}`, subject: e.subject, color: subjectColor(e.subject, store.data.settings.subjects),
      kind: e.kind,
      dateText: d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }),
      examDay: dayName(dayKeyOfDate(e.date)),
      goalMin: e.goalMin, done: st.progress,
      daysLeft: st.daysLeft, passed: st.passed, beaten: st.beaten, size: st.size, daysEarly, nectar,
      log, logDays, roundMin: store.data.settings.roundMin,
      fullMin: lowered,
      topics: topics.length ? { solid: topics.filter((t) => t.conf === 3).length, all: topics.length, weak: topics.filter((t) => t.conf <= 1).map((t) => t.name) } : null,
      early: st.visible || st.passed ? null : headStart(e),
      how: e.how ?? null, mark: e.mark ?? null,
      heroSvg: heroSvg(store.look, gearOf(g), "stormh"),
      plan: planPace, note,
    };
  });

  let confirmDel = $state(false);
  let bar = $state<HTMLElement>();
  /** Asks before deleting, or goes back. The button that was pressed is gone then, so focus moves along. */
  async function ask(on: boolean) {
    confirmDel = on;
    await tick();
    bar?.querySelector<HTMLElement>(on ? ".keep" : ".del")?.focus();
  }
  const word = $derived(st ? WORDS[st.exam.kind].the : "exam");
  // the tests after this one in a weekly run
  const later = $derived(st?.exam.series ? store.data.exams.filter((e) => e.series === st.exam.series && e.date > st.exam.date).length : 0);
  const needsSubject = $derived(!!st && st.exam.subject.toLowerCase() === "general");
  // its own subject is on the list even after you took it off yours
  const subjects = $derived([...new Set([...store.data.settings.subjects, ...(st ? [st.exam.subject] : [])])].filter((s) => s.toLowerCase() !== "general"));

  const act: StormActions = {
    setGoal: (m) => store.updateExam(examId, { goalMin: m }),
    pick: (s) => { store.setSettings({ subject: s }); onpick?.(s); },
    setHow: (h) => store.updateExam(examId, { how: h }),
    setMark: (n) => store.updateExam(examId, { mark: n }),
    close: () => onclose?.(),
  };
</script>

{#snippet edit()}
  {#if facts && st}
    <div class="edit" role="group" aria-label="Change this {word}" bind:this={bar}>
      {#if confirmDel}
        <span class="ask">Delete {facts.name}? {st.beaten || st.passed ? "Its jar goes too. " : ""}Your study time stays in your stats.</span>
        <button type="button" class="danger" onclick={() => { store.removeExam(examId); onclose?.(); }}>{later ? "Just this one" : "Delete it"}</button>
        {#if later}<button type="button" class="danger" onclick={() => { store.removeSeries(examId); onclose?.(); }}>This and the later ones</button>{/if}
        <button type="button" class="keep" onclick={() => ask(false)}>Keep it</button>
      {:else}
        {#if st.passed}<span>Was it moved? Pick the new day.</span>{/if}
        {#if needsSubject && !st.beaten}<span class="warn">Pick a subject so your rounds count towards it.</span>{/if}
        {#if !st.beaten}<span class="fld"><label for="st-subj">Subject</label><Select id="st-subj" value={needsSubject ? "" : st.exam.subject} options={subjects.map((s) => ({ value: s, label: s, color: subjectColor(s, store.data.settings.subjects) }))} onpick={(s) => store.updateExam(examId, { subject: s })} /></span>{/if}
        <span class="fld"><label for="st-date">{st.exam.kind === "project" ? "Due" : "Date"}</label><DateBox id="st-date" value={dayKeyOfDate(st.exam.date)} min={g.today} today={g.today} onpick={(v) => { const [y, m, d] = v.split("-").map(Number); store.updateExam(examId, { date: new Date(y, m - 1, d).getTime() }); }} /></span>
        <button type="button" class="del" onclick={() => ask(true)}>Delete {word}</button>
      {/if}
    </div>
  {/if}
{/snippet}

{#if facts && st}
  <div class="scroll" role="dialog" aria-modal="true" aria-label={facts.name} use:dialog={{ onescape: () => onclose?.() }}>
    <Storm x={facts} {act} {moment} foot={moment ? undefined : edit} />
  </div>
{/if}

<style>
  .scroll { position: absolute; inset: 0; overflow-y: auto; }
  .edit { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 10px 16px; max-width: calc(100vw - 56px); box-sizing: border-box; padding: 10px 18px; border-radius: 26px; background: rgba(28, 34, 40, 0.62); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); border: 1px solid rgba(241, 231, 210, 0.2); color: #f1e7d2; font: 600 var(--fs-small) var(--font-body); }
  .ask { overflow-wrap: anywhere; }
  .fld { display: flex; align-items: center; gap: 8px; }
  .fld :global(.box) { min-width: 150px; }
  .edit > button { height: 32px; padding: 0 14px; border-radius: 999px; border: 1px solid rgba(241, 231, 210, 0.3); background: transparent; color: #f1e7d2; font: 600 var(--fs-small) var(--font-body); cursor: pointer; }
  .edit > button:hover { background: rgba(241, 231, 210, 0.1); }
  .edit .danger { background: #b4553a; border-color: #b4553a; }
  .edit .warn { color: #f2c38a; }
  .edit > :focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
</style>
