<script lang="ts">
  // Feeds one exam storm: how much is revised, the pace, the last 14 days of that subject, and
  // afterwards how it went and the mark (saved on the jar).
  import Storm from "../moments/Storm.svelte";
  import { store } from "../game/store.svelte";
  import { subjectColor } from "../game/content";
  import { dayKey, addDays, daysBetween } from "../game/engine";
  import { T } from "../game/tuning";
  import { gearOf } from "../game/view";
  import { heroSvg } from "../art/hero";

  let { examId, onclose, onpick }: { examId: string; onclose?: () => void; onpick?: (subject: string) => void } = $props();
  const g = $derived(store.game);
  const st = $derived([...g.exams, ...g.jars].find((x) => x.exam.id === examId) ?? null);
  const DOW = ["M", "T", "W", "T", "F", "S", "S"];

  const X = $derived.by(() => {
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
      daysEarly = Math.max(0, daysBetween(dayKey(st.beatenAt), dayKey(e.date + T.dayStartsHour * 3600e3)));
      for (const o of g.outcomes.values()) for (const h of o.exams ?? []) if (h.exam.id === e.id && h.beaten) nectar = h.nectar;
    }
    const d = new Date(e.date);
    return {
      name: e.title || `${e.subject} ${e.kind}`, subject: e.subject, color: subjectColor(e.subject, store.data.settings.subjects),
      kind: e.kind === "test" ? "Test" : "Exam",
      dateText: d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }),
      examDay: d.toLocaleDateString("en-GB", { weekday: "long" }),
      goalMin: e.goalMin, done: st.progress, prevDone: st.progress, hit: false,
      daysLeft: st.daysLeft, passed: st.passed, beaten: st.beaten, size: st.size, daysEarly, nectar,
      log, logDays, roundMin: store.data.settings.roundMin,
      how: e.how ?? null, mark: e.mark ?? null,
      heroSvg: heroSvg(store.look, gearOf(g), "stormh"),
    };
  });

  let confirmDel = $state(false);
  const subjects = $derived(store.data.settings.subjects.filter((s) => s.toLowerCase() !== "general"));
  const needsSubject = $derived(!!st && st.exam.subject.toLowerCase() === "general");
  const pad = (n: number) => (n < 10 ? "0" : "") + n;
  const dateValue = $derived.by(() => { if (!st) return ""; const d = new Date(st.exam.date); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; });

  const A = {
    setGoal: (m: number) => store.updateExam(examId, { goalMin: m }),
    pick: (s: string) => { store.setSettings({ subject: s }); onpick?.(s); },
    start: (s: string) => { store.setSettings({ subject: s }); onpick?.(s); },
    setHow: (h: "Rough" | "Okay" | "Went well") => store.updateExam(examId, { how: h }),
    setMark: (n: number | null) => store.updateExam(examId, { mark: n }),
    close: () => onclose?.(),
  };
</script>

{#if X && st}
  <div class="scroll">
    <Storm {X} {A} />
    {#if !st.passed && !st.beaten}
      <div class="edit" aria-label="Change this exam">
        {#if confirmDel}
          <span>Delete {X.name}? Your study time stays in your stats.</span>
          <button type="button" class="danger" onclick={() => { store.removeExam(examId); onclose?.(); }}>Delete it</button>
          <button type="button" onclick={() => (confirmDel = false)}>Keep it</button>
        {:else}
          {#if needsSubject}<span class="warn">Pick a subject so your rounds count towards it.</span>{/if}
          <label>Subject
            <select value={needsSubject ? "" : st.exam.subject} onchange={(e) => store.updateExam(examId, { subject: e.currentTarget.value })}>
              {#if needsSubject}<option value="" disabled>Pick one</option>{/if}
              {#each subjects as s}<option value={s}>{s}</option>{/each}
            </select>
          </label>
          <label>Date
            <input type="date" min={g.today} value={dateValue} onchange={(e) => { const v = e.currentTarget.value; if (/^\d{4}-\d{2}-\d{2}$/.test(v) && v >= g.today) { const [y, m, d] = v.split("-").map(Number); store.updateExam(examId, { date: new Date(y, m - 1, d).getTime() }); } }} />
          </label>
          <button type="button" onclick={() => (confirmDel = true)}>Delete exam</button>
        {/if}
      </div>
    {/if}
  </div>
{/if}

<style>
  .scroll { position: absolute; inset: 0; overflow-y: auto; display: flex; flex-direction: column; }
  .scroll > :global(.dc-root) { flex: 1 0 auto; display: flex; flex-direction: column; }
  .scroll > :global(.dc-root > div:first-child) { flex: 1 0 auto; }
  .edit { flex: none; display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 10px 16px; margin: 0 auto 16px; padding: 10px 18px; border-radius: 999px; background: rgba(28, 34, 40, 0.62); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); border: 1px solid rgba(241, 231, 210, 0.2); color: #f1e7d2; font: 600 13px var(--font-body); }
  .edit label { display: flex; align-items: center; gap: 8px; }
  .edit select, .edit input { height: 32px; padding: 0 8px; border-radius: 10px; border: 1px solid rgba(241, 231, 210, 0.3); background: rgba(12, 10, 8, 0.35); color: #f1e7d2; font: 14px var(--font-body); color-scheme: dark; }
  .edit button { height: 32px; padding: 0 14px; border-radius: 999px; border: 1px solid rgba(241, 231, 210, 0.3); background: transparent; color: #f1e7d2; font: 600 13px var(--font-body); cursor: pointer; }
  .edit button:hover { background: rgba(241, 231, 210, 0.1); }
  .edit .danger { background: #b4553a; border-color: #b4553a; }
  .edit .warn { color: #f2c38a; }
  .edit :focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
</style>
