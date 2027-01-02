<script lang="ts">
  // Home's only board: today and your weeks in a row, today's plan, and what's next. The month (shaded by how
  // long you studied, a cloud on exam days) unfolds from it, and then it can show any day you pick.
  import { tick } from "svelte";
  import { store } from "../../game/store.svelte";
  import { subjectColor, dayKeyOfDate, hm, upcoming } from "../../game/view";
  import { dayKey } from "../../game/engine";
  import { T } from "../../game/tuning";
  import { licence } from "../../lib/licence.svelte";
  import { blockText, dayWord, examName, examsByDay, onDay, onHoliday, roundsText, withSubject } from "../plan/words";
  import AddExam from "./AddExam.svelte";
  import FixSubject from "../plan/FixSubject.svelte";

  let { onstorm, onplan }: { onstorm?: (id: string) => void; onplan?: () => void } = $props();

  const g = $derived(store.game);
  const set = $derived(store.data.settings);
  // the exam plan: today's blocks, and the subjects planned on each day ahead
  const pn = $derived(store.plan);
  // fix today's plan the first time it's shown, so keeping it means what you saw (one that's done stays as it is)
  $effect(() => { if (pn && !pn.fixed && pn.today.length && !g.planDays.get(g.today)?.kept) store.fixTodayPlan(); });
  const plannedOn = $derived(new Map((pn?.plan.days ?? []).map((d) => [d.key, d])));
  const pad = (n: number) => (n < 10 ? "0" : "") + n;

  // today
  const today = $derived(g.days.get(g.today) ?? { min: 0, rounds: 0, subjects: {} as Record<string, number> });
  const goal = $derived(set.goalMin);
  const C = 2 * Math.PI * 15;
  const ringLen = $derived(Math.min(C, (today.min / goal) * C));

  // weeks in a row with 2 or more study days (25+ min each)
  const sk = $derived(g.streak);
  const need = $derived(Math.max(0, T.weekStreakDays - sk.weekDays));
  const wk = (n: number) => `${n} ${n === 1 ? "week" : "weeks"}`;
  const streakText = $derived(licence.s.state === "ended" ? (g.totalMin >= 1 ? `${hm(g.totalMin)} studied in all` : "") : sk.asleep ? (sk.weeks ? `${wk(sk.weeks)} in a row, asleep while you're away` : "On holiday this week") : sk.weeks === 0 ? (need === 0 ? "1 week in a row" : `${need} more ${need === 1 ? "day" : "days"} starts a streak`) : `${wk(sk.weeks)} in a row${need ? `, ${need} more ${need === 1 ? "day" : "days"} to keep it` : ""}`);
  // a milestone (4, 12, 26, 52 weeks) stands out for the day it's reached
  const milestone = $derived([...sk.weekMilestones].reverse().find((m) => { if (sk.weeks < m) return false; const at = store.data.seen[`weekms:${m}`]; return !at || dayKey(at) === g.today; }) ?? null);
  $effect(() => { if (milestone && !store.data.seen[`weekms:${milestone}`]) store.markSeen(`weekms:${milestone}`); });

  // the month: as far back as the first study day or exam (a year at least), and on to the last exam or a year ahead
  let off = $state(0);
  let picked = $state<string | null>(null);
  const monthOf = (k: string) => Number(k.slice(0, 4)) * 12 + Number(k.slice(5, 7)) - 1;
  const base = $derived(monthOf(g.today));
  const first = $derived(new Date(Math.floor((base + off) / 12), (base + off) % 12, 1));
  const byDay = $derived(examsByDay(store.data.exams));
  const ends = $derived.by(() => {
    let lo = g.today, hi = g.today;
    for (const k of g.days.keys()) if (k < lo) lo = k;
    for (const k of byDay.keys()) { if (k < lo) lo = k; if (k > hi) hi = k; }
    return { lo: Math.min(-12, monthOf(lo) - base), hi: Math.max(12, monthOf(hi) - base) };
  });
  const turn = (by: number) => (off = Math.min(ends.hi, Math.max(ends.lo, off + by)));
  /** Puts a day on show, whichever month it's in, with the calendar open so there's a way back to today. */
  function show(key: string | null) { if (key && !month) store.setSettings({ calendar: true }); off = key ? monthOf(key) - base : 0; picked = key; at = null; }
  async function backToToday() { show(null); await tick(); grid?.querySelector<HTMLElement>('[tabindex="0"]')?.focus(); }
  const level = (m: number) => (m <= 0 ? 0 : m < 25 ? 1 : m < 60 ? 2 : m < 120 ? 3 : 4);
  const cells = $derived.by(() => {
    const yr = first.getFullYear(), mo = first.getMonth();
    const lead = (first.getDay() + 6) % 7, n = new Date(yr, mo + 1, 0).getDate();
    const out: ({ blank: true } | { blank: false; key: string; d: number; lv: number; fut: boolean; ex: number; dots: string[]; off: boolean; label: string })[] = [];
    for (let i = 0; i < lead; i++) out.push({ blank: true });
    for (let d = 1; d <= n; d++) {
      const key = `${yr}-${pad(mo + 1)}-${pad(d)}`, rec = g.days.get(key), mins = rec?.min ?? 0, ex = byDay.get(key) ?? [];
      const fut = key > g.today;
      const pd = fut ? plannedOn.get(key) : undefined;
      const dots = pd ? [...new Set(pd.blocks.map((b) => b.subject))].slice(0, 3).map((n) => subjectColor(n, set.subjects)) : [];
      const away = onHoliday(g, key), free = !away && !!pn && key >= g.today && set.planOff.includes(key);
      out.push({ blank: false, key, d, lv: level(mins), fut, ex: ex.length, dots, off: away || free,
        label: new Date(yr, mo, d).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }) + ", " + [mins ? hm(mins) + " studied" : fut ? "not yet" : "no study", away ? "holiday" : free ? "day off" : "", ...ex.map(onDay)].filter(Boolean).join(", ") });
    }
    return out;
  });
  // the calendar is one Tab stop; arrow keys walk the days and Page Up / Page Down change the month
  let grid = $state<HTMLElement>();
  let at = $state<string | null>(null);
  const keyOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const stop = $derived.by(() => {
    const shown = (k: string | null) => !!k && k.startsWith(keyOf(first).slice(0, 8));
    return shown(at) ? at : shown(picked) ? picked : shown(g.today) ? g.today : keyOf(first);
  });
  async function walk(e: KeyboardEvent, key: string) {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const [y, m, d] = key.split("-").map(Number);
    const inMonth = (mm: number) => new Date(y, mm, Math.min(d, new Date(y, mm + 1, 0).getDate()));
    const weekday = (new Date(y, m - 1, d).getDay() + 6) % 7;
    const moves: Record<string, () => Date> = { ArrowLeft: () => new Date(y, m - 1, d - 1), ArrowRight: () => new Date(y, m - 1, d + 1), ArrowUp: () => new Date(y, m - 1, d - 7), ArrowDown: () => new Date(y, m - 1, d + 7),
      Home: () => new Date(y, m - 1, d - weekday), End: () => new Date(y, m - 1, d + 6 - weekday), PageUp: () => inMonth(m - 2), PageDown: () => inMonth(m) };
    const to = moves[e.key]?.();
    if (!to) return;
    e.preventDefault();
    const months = monthOf(keyOf(to)) - base;
    if (months < ends.lo || months > ends.hi) return;
    off = months;
    at = keyOf(to);
    await tick();
    grid?.querySelector<HTMLElement>('[tabindex="0"]')?.focus();
  }
  const month = $derived(set.calendar);
  function fold() { store.setSettings({ calendar: !month }); show(null); }
  const monthName = $derived(first.toLocaleDateString("en-GB", { month: "long", year: "numeric" }));
  // the picked day (today unless you pick another)
  const sel = $derived(picked ?? g.today);
  const selRec = $derived(g.days.get(sel));
  const selTitle = $derived.by(() => {
    if (sel === g.today) return "Today";
    const [y, m, d] = sel.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" });
  });
  const selParts = $derived(selRec ? Object.entries(selRec.subjects).sort((a, b) => b[1] - a[1]).map(([n, m]) => ({ n, m, c: subjectColor(n, set.subjects), pct: (100 * m) / Math.max(1, selRec.min) })) : []);
  const selExams = $derived(byDay.get(sel) ?? []);
  const selPlan = $derived(sel > g.today ? plannedOn.get(sel) ?? null : null);
  const selFree = $derived(onHoliday(g, sel) ? "Holiday. The plan leaves this day free." : pn && set.planOff.includes(sel) ? "Day off. The plan works around it." : "");
  // a day that has rounds can have one moved to the subject it was really for
  const hasRounds = $derived((picked !== null && sel <= g.today) && store.data.rounds.some((r) => dayKey(r.start) === sel));
  let fixing = $state(false);
  const pips = (n: number) => Array.from({ length: n }, (_, i) => i);

  // coming up
  const nearest = $derived(upcoming(g)[0]);
  const sameDay = $derived(nearest ? byDay.get(dayKeyOfDate(nearest.exam.date))!.length - 1 : 0);
  const inDays = (n: number) => (n === 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`);
  let adding = $state(false);
</script>

<section class="panel mp" aria-label="Your month">
  <header>
    <svg class="ring" viewBox="0 0 36 36" width="40" height="40" role="img" aria-label="{hm(today.min)} of a {hm(goal)} goal today">
      <circle cx="18" cy="18" r="15" fill="none" stroke="rgba(244,236,218,0.16)" stroke-width="4"></circle>
      <circle cx="18" cy="18" r="15" fill="none" stroke="var(--leaf)" stroke-width="4" stroke-linecap="round" stroke-dasharray="{ringLen} {C}" transform="rotate(-90 18 18)"></circle>
    </svg>
    <div class="tday">
      <span class="big">{hm(today.min)} <span class="of">of {hm(goal)}</span></span>
      <span class="small" class:ms={milestone} title="Weeks in a row with {T.weekStreakDays} or more study days of 25 minutes or more.">{milestone ? `${wk(sk.weeks)} in a row!` : streakText}</span>
    </div>
  </header>

  {#if month}
  <div class="mhead">
    <h2>{monthName}</h2>
    <div class="arrows">
      {#if off !== 0}<button type="button" class="mini now" onclick={backToToday}>Today</button>{/if}
      <button type="button" class="arr" tabindex="-1" aria-label="Previous month" disabled={off <= ends.lo} onclick={() => turn(-1)}><svg viewBox="0 0 24 24" width="16" height="16"><path d="M15 5l-7 7 7 7"></path></svg></button>
      <button type="button" class="arr" tabindex="-1" aria-label="Next month" disabled={off >= ends.hi} onclick={() => turn(1)}><svg viewBox="0 0 24 24" width="16" height="16"><path d="M9 5l7 7-7 7"></path></svg></button>
    </div>
  </div>
  <div class="grid" bind:this={grid} role="group" aria-label="{monthName}. Arrow keys move between days, Page Up and Page Down change the month">
    {#each ["M", "T", "W", "T", "F", "S", "S"] as l}<span class="wd" aria-hidden="true">{l}</span>{/each}
    {#each cells as c}
      {#if c.blank}<span></span>
      {:else}<button type="button" class="day lv{c.lv}" class:fut={c.fut} class:off={c.off} class:today={c.key === g.today} class:sel={c.key === sel && picked} aria-label={c.label} aria-pressed={c.key === sel} tabindex={c.key === stop ? 0 : -1} onkeydown={(e) => walk(e, c.key)} onfocus={() => (at = c.key)}
        onclick={() => (picked = picked === c.key ? null : c.key)}>{c.d}{#if c.ex}<i class="ex" class:more={c.ex > 1}></i>{/if}{#if c.dots.length}<span class="pdots" aria-hidden="true">{#each c.dots as col}<i style="background: {col}"></i>{/each}</span>{/if}</button>{/if}
    {/each}
  </div>

  {/if}

  <div class="selday">
    {#if sel === g.today}
      {#if picked}{@render examList()}{/if}
      {#if pn && pn.today.length}
        <div class="plhead"><span class="lbl">Today's plan</span>{#if pn.kept || (pn.next === null)}<span class="pdone">Done</span>{:else}<span class="pcount">{pn.doneToday} of {pn.roundsToday} {pn.roundsToday === 1 ? "round" : "rounds"}</span>{/if}</div>
        <ul class="plan">
          {#each pn.today as b (b.examId + b.kind)}
            <li class:done={b.done >= b.rounds} class:now={pn.next === b}>
              <i class="dot" style="background: {subjectColor(b.subject, set.subjects)}"></i>
              <span class="pt"><span class="ps">{#if pn.next === b}<span class="sr">Next: </span>{/if}{b.subject}</span>{#if pn.next === b}<span class="pk">{blockText(b.kind, b.topics, true)}</span>{/if}</span>
              <span class="pips" role="img" aria-label="{b.done} of {b.rounds} {b.rounds === 1 ? "round" : "rounds"} done">{#each pips(b.rounds) as i}<i class:on={i < b.done} style="--c: {subjectColor(b.subject, set.subjects)}"></i>{/each}</span>
            </li>
          {/each}
        </ul>
      {:else if pn}
        <span class="lbl">Today's plan</span>
        <span class="note">{selFree || "Nothing planned today. Your exams are on track."}</span>
      {:else}
        <span class="lbl">Today{selRec ? `, ${hm(selRec.min)}` : ""}</span>
        {#if selParts.length}{@render subjects()}
        {:else}
          <span class="note">{#if !store.data.exams.length && store.data.rounds.length < 20}Got exams coming up? Add one below and Study Shrub plans your revision, day by day.{:else}Nothing yet today.{/if}</span>
        {/if}
      {/if}
    {:else if sel > g.today}
      <span class="lbl">{selTitle}</span>
      {@render examList()}
      {#if selPlan && selPlan.blocks.length}
        <ul class="plan">
          {#each selPlan.blocks as b (b.examId + b.kind)}
            <li><i class="dot" style="background: {subjectColor(b.subject, set.subjects)}"></i><span class="pt"><span class="ps">{b.subject}</span><span class="pk">{blockText(b.kind, b.topics, true)}</span></span><span class="pr">{roundsText(b.rounds)}</span></li>
          {/each}
        </ul>
      {:else if selFree || !selExams.length}
        <span class="note">{selFree || (pn ? "Nothing planned this day." : "Nothing planned yet.")}</span>
      {/if}
    {:else}
      <span class="lbl">{selTitle}{selRec ? `, ${hm(selRec.min)}` : ""}</span>
      {@render examList()}
      {#if selParts.length}{@render subjects()}
      {:else}
        <span class="note">{onHoliday(g, sel) ? "You were on holiday." : "No study this day."}</span>
      {/if}
    {/if}
    {#if hasRounds}<button type="button" class="mini fix" onclick={() => (fixing = true)}>Fix a subject</button>{/if}
  </div>

  {#snippet examList()}
    {#each selExams as e (e.id)}
      <button type="button" class="exam" onclick={() => onstorm?.(e.id)}><i style="background: {subjectColor(e.subject, set.subjects)}"></i><span class="en" title={withSubject(e)}>{withSubject(e)}</span><span class="when">{dayWord(e)}</span></button>
    {/each}
  {/snippet}
  {#snippet subjects()}
    <div class="parts" aria-hidden="true">{#each selParts as p}<span style="width: {p.pct}%; background: {p.c}"></span>{/each}</div>
    <ul class="legend">{#each picked ? selParts : selParts.slice(0, 3) as p}<li><i style="background: {p.c}"></i>{p.n} <span>{hm(p.m)}</span></li>{/each}</ul>
  {/snippet}

  <div class="coming">
    {#if nearest}
      {@const x = nearest}
      {@const name = examName(x.exam)}
      {#if sameDay}
        <button type="button" class="next" onclick={() => show(dayKeyOfDate(x.exam.date))} aria-label="{name} and {sameDay} more, {inDays(x.daysLeft)}. Show that day">
          <span class="en">{name}</span><span class="when">and {sameDay} more {inDays(x.daysLeft)}</span></button>
      {:else}
        <button type="button" class="next" onclick={() => onstorm?.(x.exam.id)} aria-label="{name}, {inDays(x.daysLeft)}, {hm(x.progress)} of {hm(x.exam.goalMin)} {x.exam.kind === "project" ? "done" : "revised"}. Open its storm">
          <span class="en">{name}</span><span class="when">{x.exam.kind === "project" ? "due " : ""}{inDays(x.daysLeft)}</span></button>
      {/if}
    {/if}
    <div class="links">
      {#if pn}<button type="button" class="mini" onclick={() => onplan?.()}>Full plan</button>{/if}
      <button type="button" class="mini" aria-expanded={month} onclick={fold}>{month ? "Hide calendar" : "Calendar"}</button>
      <button type="button" class="mini" aria-label="+ Add an exam or project" onclick={() => (adding = true)}>+ Add an exam{pn && !month ? "" : " or project"}</button>
    </div>
  </div>
</section>

{#if adding}<AddExam onclose={() => (adding = false)} />{/if}
{#if fixing}<FixSubject day={sel} title={selTitle} onclose={() => (fixing = false)} />{/if}

<style>
  .mp { display: flex; flex-direction: column; gap: 14px; padding: 18px 20px; }
  header { display: flex; gap: 12px; align-items: center; }
  .tday { display: flex; flex-direction: column; gap: 1px; }
  .big { font-size: var(--fs-lead); font-weight: 700; font-variant-numeric: tabular-nums; }
  .of { font-weight: 500; color: var(--ink-soft); font-size: var(--fs-body); }
  .small { font-size: var(--fs-small); color: var(--ink-soft); }
  .mhead { display: flex; align-items: center; justify-content: space-between; }
  h2 { margin: 0; white-space: nowrap; font: 600 var(--fs-lead) var(--font-display); }
  .arrows { display: flex; align-items: center; gap: 2px; }
  .arrows .now { margin-right: 6px; }
  .arr { width: 30px; height: 30px; display: grid; place-items: center; border: 0; border-radius: var(--r-pill); background: transparent; color: var(--ink-on-panel); cursor: pointer; }
  .arr:disabled { opacity: 0.3; cursor: default; }
  .arr:hover:not(:disabled) { background: var(--hover-on-panel); }
  .arr svg { fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
  .grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 3px; }
  .wd { text-align: center; font-size: var(--fs-small); font-weight: 700; color: var(--ink-soft); padding-bottom: 2px; }
  .day { position: relative; height: 30px; border: 0; border-radius: 8px; background: transparent; color: var(--ink-on-panel); font: 500 var(--fs-small) var(--font-body); font-variant-numeric: tabular-nums; cursor: pointer; padding: 0; }
  .day:hover { box-shadow: inset 0 0 0 1.5px rgba(244, 236, 218, 0.4); }
  .lv1 { background: rgba(157, 187, 106, 0.14); }
  .lv2 { background: rgba(157, 187, 106, 0.25); }
  .lv3 { background: #7f9f52; color: #14110c; }
  .lv4 { background: #a9c777; color: #14110c; }
  .fut { color: var(--ink-soft); }
  /* a day off or a holiday, striped as in the plan */
  .off { background-image: repeating-linear-gradient(135deg, rgba(244, 236, 218, 0.13) 0 4px, transparent 4px 8px); }
  .day.today { font-weight: 800; box-shadow: inset 0 0 0 2px #f4ead6; }
  .sel { box-shadow: inset 0 0 0 2px var(--leaf); }
  /* an exam is a little storm cloud, as it is over the hills; two of them for more than one that day */
  .ex { position: absolute; left: calc(50% + 7px); top: 3px; width: 13px; height: 9px; background: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 13 9'><path d='M3 8.2A2.4 2.4 0 0 1 2.800 3.500A3.200 3.200 0 0 1 8.600 2.600A2.800 2.800 0 0 1 10.200 8.200Z' fill='%23f4ecda'/></svg>") 0 0 / 13px 9px no-repeat; }
  .ex.more { width: 21px; left: calc(50% + 3px); background-position: 0 0, 8px 0; background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 13 9'><path d='M3 8.2A2.4 2.4 0 0 1 2.800 3.500A3.200 3.200 0 0 1 8.600 2.600A2.800 2.800 0 0 1 10.200 8.200Z' fill='%23f4ecda'/></svg>"), url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 13 9'><path d='M3 8.2A2.4 2.4 0 0 1 2.800 3.500A3.200 3.200 0 0 1 8.600 2.600A2.800 2.800 0 0 1 10.200 8.200Z' fill='%23f4ecda'/></svg>"); }
  .day:focus-visible, .arr:focus-visible, .exam:focus-visible, .next:focus-visible { outline: 3px solid var(--focus); outline-offset: 1px; }
  /* a busy day scrolls by itself, so the links under it stay in view */
  .mp > :global(*) { flex: none; }
  .mp > .selday { flex: 0 1 auto; overflow-y: auto; scrollbar-width: thin; scrollbar-color: rgba(241, 231, 210, 0.3) transparent; }
  .selday > :global(*) { flex: none; }
  .selday, .coming { display: flex; flex-direction: column; gap: 6px; }
  .lbl { font-size: var(--fs-small); font-weight: 700; color: var(--ink-soft); }
  .parts { display: flex; height: 8px; border-radius: var(--r-pill); overflow: hidden; gap: 2px; }
  .parts span { height: 100%; }
  .legend { margin: 0; padding: 0; list-style: none; display: flex; flex-wrap: wrap; gap: 4px 12px; font-size: var(--fs-small); }
  .legend i, .exam i { display: inline-block; flex: none; width: 8px; height: 8px; border-radius: 50%; }
  .legend i { margin-right: 6px; }
  .legend span { color: var(--ink-soft); }
  .note { font-size: var(--fs-small); color: var(--ink-soft); }
  .exam { display: flex; align-items: center; gap: 8px; width: 100%; padding: 6px 8px; border: 0; border-radius: 10px; background: rgba(244, 236, 218, 0.07); color: var(--ink-on-panel); font: 600 var(--fs-body) var(--font-body); cursor: pointer; text-align: left; }
  .exam:hover { background: var(--hover-on-panel); }
  .en { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .when { font-size: var(--fs-small); font-weight: 500; color: var(--ink-soft); }
  .pdots { position: absolute; left: 0; right: 0; bottom: 3px; display: flex; justify-content: center; gap: 2px; }
  .pdots i { width: 4px; height: 4px; border-radius: 50%; }
  .plhead { display: flex; justify-content: space-between; align-items: baseline; }
  .pdone { font-size: var(--fs-small); font-weight: 700; color: var(--leaf-ink); }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .small.ms { color: var(--leaf-ink); font-weight: 700; }
  .next { display: flex; gap: 10px; align-items: baseline; margin: 0 -8px; padding: 4px 8px; border: 0; border-radius: 10px; background: none; color: var(--ink-on-panel); font: 600 var(--fs-body) var(--font-body); cursor: pointer; text-align: left; }
  .next:hover { background: var(--hover-on-panel); }
  .links { display: flex; gap: 6px 16px; flex-wrap: wrap; }
  .mini { padding: 0; border: 0; background: none; color: var(--ink-on-panel); font: 600 var(--fs-small) var(--font-body); text-decoration: underline; text-underline-offset: 3px; text-decoration-color: rgba(244, 236, 218, 0.4); cursor: pointer; }
  .fix { align-self: flex-start; }
  .mini:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
  .pcount { font-size: var(--fs-small); color: var(--ink-soft); font-variant-numeric: tabular-nums; }
  .plan { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 4px; }
  .plan li { display: flex; align-items: center; gap: 8px; padding: 3px 0; }
  .plan li.done .ps { text-decoration: line-through; text-decoration-color: rgba(244, 236, 218, 0.5); color: var(--ink-soft); }
  .plan .dot { width: 8px; height: 8px; border-radius: 50%; flex: none; }
  .pt { flex: 1; min-width: 0; display: flex; flex-direction: column; line-height: 1.2; }
  .ps { font: 600 var(--fs-body) var(--font-body); }
  .pk { font-size: var(--fs-small); color: var(--ink-soft); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .pr { font-size: var(--fs-small); color: var(--ink-soft); }
  /* a round is a leaf: an outline until it's done */
  .pips { display: flex; gap: 4px; }
  .pips i { width: 10px; height: 10px; border-radius: 0 70% 0 70%; box-shadow: inset 0 0 0 1.5px var(--c); }
  .pips i.on { background: var(--c); }
</style>
