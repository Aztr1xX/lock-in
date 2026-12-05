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
      heroSvg: heroSvg(store.data.profile.look, gearOf(g), "stormh"),
    };
  });

  const A = {
    setGoal: (m: number) => store.updateExam(examId, { goalMin: m }),
    pick: (s: string) => { store.setSettings({ subject: s }); onpick?.(s); },
    start: (s: string) => { store.setSettings({ subject: s }); onpick?.(s); },
    setHow: (h: "Rough" | "Okay" | "Went well") => store.updateExam(examId, { how: h }),
    setMark: (n: number | null) => store.updateExam(examId, { mark: n }),
    close: () => onclose?.(),
  };
</script>

{#if X}<div class="scroll"><Storm {X} {A} /></div>{/if}

<style>
  .scroll { position: absolute; inset: 0; overflow-y: auto; display: flex; flex-direction: column; }
  .scroll > :global(.dc-root) { flex: 1 0 auto; display: flex; flex-direction: column; }
  .scroll > :global(.dc-root > div:first-child) { flex: 1 0 auto; }
</style>
