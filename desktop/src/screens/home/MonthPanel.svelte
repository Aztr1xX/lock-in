<script lang="ts" module>
  const tried = new Set<string>();
</script>

<script lang="ts">
  // Home's left column: today at a glance, the whole month (shaded by how long you studied, a
  // gold dot on exam days), the day you pick, and what's coming up.
  import { tick } from "svelte";
  import { store } from "../../game/store.svelte";
  import { subjectColor, dayKeyOfDate, hm } from "../../game/view";
  import { T } from "../../game/tuning";

  import AddExam from "./AddExam.svelte";

  let { onstorm, onplan }: { onstorm?: (id: string) => void; onplan?: () => void } = $props();

  const g = $derived(store.game);
  const set = $derived(store.data.settings);
  // the exam plan: today's blocks, and the subjects planned on each day ahead
  const pn = $derived(store.plan);
  // fix today's plan the first time it's shown (once a day, so keeping it means what you saw)
  $effect(() => { if (pn && !pn.fixed && pn.today.length && !tried.has(g.today)) { tried.add(g.today); store.fixTodayPlan(); } });
  const plannedOn = $derived(new Map((pn?.plan.days ?? []).map((d) => [d.key, d])));
  const now = $derived(new Date(store.now));
  const fmt = (m: number) => { m = Math.round(m); return m <= 0 ? "0 min" : m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}` : `${m} min`; };
  const pad = (n: number) => (n < 10 ? "0" : "") + n;

  // today
  const today = $derived(g.days.get(g.today) ?? { min: 0, rounds: 0, subjects: {} as Record<string, number> });
  const goal = $derived(set.goalMin);
  const C = 2 * Math.PI * 15;
  const ringLen = $derived(Math.min(C, (today.min / goal) * C));
  const met = $derived(today.min >= goal);

  // the month
  let off = $state(0);
  let picked = $state<string | null>(null);
  const first = $derived(new Date(now.getFullYear(), now.getMonth() + off, 1));
  const examByKey = $derived(Object.fromEntries(store.data.exams.map((e) => [dayKeyOfDate(e.date), e])));
  const level = (m: number) => (m <= 0 ? 0 : m < 25 ? 1 : m < 60 ? 2 : m < 120 ? 3 : 4);
  const cells = $derived.by(() => {
    const yr = first.getFullYear(), mo = first.getMonth();
    const lead = (first.getDay() + 6) % 7, n = new Date(yr, mo + 1, 0).getDate();
    const out: ({ blank: true } | { blank: false; key: string; d: number; lv: number; fut: boolean; ex: boolean; dots: string[]; off: boolean; label: string })[] = [];
    for (let i = 0; i < lead; i++) out.push({ blank: true });
    for (let d = 1; d <= n; d++) {
      const key = `${yr}-${pad(mo + 1)}-${pad(d)}`, rec = g.days.get(key), mins = rec?.min ?? 0, ex = examByKey[key];
      const fut = key > g.today;
      const pd = fut ? plannedOn.get(key) : undefined;
      const dots = pd ? [...new Set(pd.blocks.map((b) => b.subject))].slice(0, 3).map((n) => subjectColor(n, set.subjects)) : [];
      out.push({ blank: false, key, d, lv: level(mins), fut, ex: !!ex, dots, off: !!pd?.off,
        label: new Date(yr, mo, d).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }) + ", " + (mins ? fmt(mins) + " studied" : fut ? "not yet" : "no study") + (ex ? ", " + (ex.title || ex.subject) : "") });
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
    const months = (to.getFullYear() - now.getFullYear()) * 12 + to.getMonth() - now.getMonth();
    if (Math.abs(months) > 12) return;
    off = months;
    at = keyOf(to);
    await tick();
    grid?.querySelector<HTMLElement>('[tabindex="0"]')?.focus();
  }
  const monthName = $derived(first.toLocaleDateString("en-GB", { month: "long", year: "numeric" }));
  const monthTotal = $derived.by(() => {
    let m = 0, days = 0;
    for (const c of cells) if (!c.blank) { const r = g.days.get(c.key); if (r) { m += r.min; if (r.min >= 25) days++; } }
    return { m, days };
  });

  // the picked day (today unless you pick another)
  const sel = $derived(picked ?? g.today);
  const selRec = $derived(g.days.get(sel));
  const selTitle = $derived.by(() => {
    if (sel === g.today) return "Today";
    const [y, m, d] = sel.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" });
  });
  const selParts = $derived(selRec ? Object.entries(selRec.subjects).sort((a, b) => b[1] - a[1]).map(([n, m]) => ({ n, m, c: subjectColor(n, set.subjects), pct: (100 * m) / Math.max(1, selRec.min) })) : []);
  const selExam = $derived(examByKey[sel]);
  const selPlan = $derived(sel > g.today ? plannedOn.get(sel) ?? null : null);
  const kindText = (k: string, topics: string[]) => (topics.length ? topics.join(", ") : k === "eve" ? "Quick quiz, then an early night" : k === "mixed" ? "Mixed questions" : k === "fresh" ? "Keep it fresh" : k === "learn" ? "New material" : "Quiz yourself");
  const pips = (n: number) => Array.from({ length: n }, (_, i) => i);

  // coming up
  const upcoming = $derived(g.exams.slice(0, 3));
  let adding = $state(false);
</script>

<section class="panel mp" aria-label="Your month">
  <header>
    <svg class="ring" viewBox="0 0 36 36" width="40" height="40" role="img" aria-label="{fmt(today.min)} of a {fmt(goal)} goal today">
      <circle cx="18" cy="18" r="15" fill="none" stroke="rgba(244,236,218,0.16)" stroke-width="4"></circle>
      <circle cx="18" cy="18" r="15" fill="none" stroke={met ? "#e3b341" : "#9dbb6a"} stroke-width="4" stroke-linecap="round" stroke-dasharray="{ringLen} {C}" transform="rotate(-90 18 18)"></circle>
    </svg>
    <div class="tday">
      <span class="big">{fmt(today.min)} <span class="of">of {fmt(goal)}</span></span>
      <span class="small">{today.rounds === 0 ? "Nothing yet today" : `${today.rounds} ${today.rounds === 1 ? "round" : "rounds"} today`}{met ? ", goal met" : ""}</span>
    </div>
  </header>

  <div class="mhead">
    <h2>{monthName}</h2>
    <div class="arrows">
      <button type="button" tabindex="-1" aria-label="Previous month" onclick={() => (off = Math.max(-12, off - 1))}><svg viewBox="0 0 24 24" width="16" height="16"><path d="M15 5l-7 7 7 7"></path></svg></button>
      <button type="button" tabindex="-1" aria-label="Next month" onclick={() => (off = Math.min(12, off + 1))}><svg viewBox="0 0 24 24" width="16" height="16"><path d="M9 5l7 7-7 7"></path></svg></button>
    </div>
  </div>
  <div class="grid" bind:this={grid} role="group" aria-label="{monthName}. Arrow keys move between days, Page Up and Page Down change the month">
    {#each ["M", "T", "W", "T", "F", "S", "S"] as l}<span class="wd" aria-hidden="true">{l}</span>{/each}
    {#each cells as c}
      {#if c.blank}<span></span>
      {:else}<button type="button" class="day lv{c.lv}" class:fut={c.fut} class:today={c.key === g.today} class:sel={c.key === sel && picked} aria-label={c.label} aria-pressed={c.key === sel} tabindex={c.key === stop ? 0 : -1} onkeydown={(e) => walk(e, c.key)} onfocus={() => (at = c.key)}
        onclick={() => (picked = picked === c.key ? null : c.key)}>{c.d}{#if c.ex}<i class="ex"></i>{/if}{#if c.dots.length}<span class="pdots" aria-hidden="true">{#each c.dots as col}<i style="background: {col}"></i>{/each}</span>{/if}</button>{/if}
    {/each}
  </div>
  <p class="mtot">{monthTotal.m ? `${fmt(monthTotal.m)} this month, over ${monthTotal.days} ${monthTotal.days === 1 ? "day" : "days"}` : "Nothing logged this month yet"}</p>

  <div class="selday">
    {#if sel === g.today}
      {#if pn && pn.today.length}
        <div class="plhead"><span class="lbl">Today's plan</span>{#if pn.kept || (pn.next === null)}<span class="pdone">Done</span>{:else}<span class="pcount">{pn.doneToday} of {pn.roundsToday} rounds</span>{/if}</div>
        <ul class="plan">
          {#each pn.today as b (b.examId + b.kind)}
            <li class:done={b.done >= b.rounds} class:now={pn.next === b}>
              <i class="dot" style="background: {subjectColor(b.subject, set.subjects)}"></i>
              <span class="pt"><span class="ps">{b.subject}{#if pn.next === b}<span class="nexttag">Next</span>{/if}</span><span class="pk">{kindText(b.kind, b.topics)}</span></span>
              <span class="pips" role="img" aria-label="{b.done} of {b.rounds} rounds done">{#each pips(b.rounds) as i}<i class:on={i < b.done} style="--c: {subjectColor(b.subject, set.subjects)}"></i>{/each}</span>
            </li>
          {/each}
        </ul>
      {:else if pn}
        <span class="lbl">Today's plan</span>
        <span class="note">{set.planOff.includes(g.today) ? "Day off. The plan works around it." : "Nothing planned today. Your exams are on track."}</span>
      {:else}
        <span class="lbl">Today{selRec ? `, ${fmt(selRec.min)}` : ""}</span>
        {#if selParts.length}
          <div class="parts" aria-hidden="true">{#each selParts as p}<span style="width: {p.pct}%; background: {p.c}"></span>{/each}</div>
          <ul class="legend">{#each selParts.slice(0, 3) as p}<li><i style="background: {p.c}"></i>{p.n} <span>{hm(p.m)}</span></li>{/each}</ul>
        {:else}
          <span class="note">Got exams coming up? Add one below and Study Shrub plans your revision, day by day.</span>
        {/if}
      {/if}
    {:else if sel > g.today}
      <span class="lbl">{selTitle}</span>
      {#if selExam}
        <button type="button" class="exam" onclick={() => onstorm?.(selExam.id)}><i style="background: {subjectColor(selExam.subject, set.subjects)}"></i><span class="en">{selExam.title || selExam.subject}</span><span class="when">{selExam.kind === "test" ? "Test day" : "Exam day"}</span></button>
      {/if}
      {#if selPlan && selPlan.blocks.length}
        <ul class="plan">
          {#each selPlan.blocks as b (b.examId + b.kind)}
            <li><i class="dot" style="background: {subjectColor(b.subject, set.subjects)}"></i><span class="pt"><span class="ps">{b.subject}</span><span class="pk">{kindText(b.kind, b.topics)}</span></span><span class="pr">{b.rounds} {b.rounds === 1 ? "round" : "rounds"}</span></li>
          {/each}
        </ul>
      {:else if !selExam}
        <span class="note">{selPlan?.off ? "Day off. The plan works around it." : pn ? "Nothing planned this day." : "Nothing planned yet."}</span>
      {/if}
    {:else}
      <span class="lbl">{selTitle}{selRec ? `, ${fmt(selRec.min)}` : ""}</span>
      {#if selParts.length}
        <div class="parts" aria-hidden="true">{#each selParts as p}<span style="width: {p.pct}%; background: {p.c}"></span>{/each}</div>
        <ul class="legend">{#each selParts.slice(0, 3) as p}<li><i style="background: {p.c}"></i>{p.n} <span>{hm(p.m)}</span></li>{/each}</ul>
      {:else}
        <span class="note">{selExam ? `${selExam.title || selExam.subject} was on this day.` : "No study this day."}</span>
      {/if}
    {/if}
  </div>

  <div class="coming">
    <div class="plhead"><span class="lbl">Coming up</span>{#if pn}<button type="button" class="mini" onclick={() => onplan?.()}>Full plan</button>{/if}</div>
    {#each upcoming as x (x.exam.id)}
      {@const ep = pn?.plan.exams.find((p) => p.id === x.exam.id)}
      {@const tight = !!ep && ep.shortMin > 0}
      <button type="button" class="exam up" onclick={() => onstorm?.(x.exam.id)} aria-label="{x.exam.title || x.exam.subject}, {x.daysLeft === 0 ? 'today' : x.daysLeft === 1 ? 'tomorrow' : `in ${x.daysLeft} days`}, {fmt(x.progress)} of {fmt(x.exam.goalMin)} revised{tight ? ', more than your plan can fit' : ''}. Open its storm">
        <i style="background: {subjectColor(x.exam.subject, set.subjects)}"></i>
        <span class="en">{x.exam.title || x.exam.subject}</span>
        <span class="upbar" class:tight title="{fmt(x.progress)} of {fmt(x.exam.goalMin)} revised"><span style="width: {Math.min(100, (100 * x.progress) / x.exam.goalMin)}%; background: {subjectColor(x.exam.subject, set.subjects)}"></span></span>
        <span class="when">{x.daysLeft === 0 ? "Today" : x.daysLeft === 1 ? "Tomorrow" : `${x.daysLeft} days`}</span>
      </button>
    {/each}
    <button type="button" class="addbtn" onclick={() => (adding = true)}>+ Add an exam or test</button>
  </div>
</section>

{#if adding}<AddExam onclose={() => (adding = false)} />{/if}

<style>
  .mp { display: flex; flex-direction: column; gap: 10px; padding: 16px 18px 14px; }
  header { display: flex; gap: 12px; align-items: center; padding-bottom: 10px; border-bottom: 1px solid var(--paper-edge); }
  .tday { display: flex; flex-direction: column; gap: 1px; }
  .big { font-size: var(--fs-lead); font-weight: 700; font-variant-numeric: tabular-nums; }
  .of { font-weight: 500; color: var(--ink-soft); font-size: var(--fs-body); }
  .small { font-size: var(--fs-small); color: var(--ink-soft); }
  .mhead { display: flex; align-items: center; justify-content: space-between; }
  h2 { margin: 0; font: 600 var(--fs-lead) var(--font-display); font-variation-settings: "SOFT" 100; }
  .arrows { display: flex; gap: 2px; }
  .arrows button { width: 30px; height: 30px; display: grid; place-items: center; border: 0; border-radius: 999px; background: transparent; color: var(--ink-on-panel); cursor: pointer; }
  .arrows button:hover { background: var(--hover-on-panel); }
  .arrows svg { fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
  .grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 3px; }
  .wd { text-align: center; font-size: var(--fs-small); font-weight: 700; color: var(--ink-soft); padding-bottom: 2px; }
  .day { position: relative; height: 30px; border: 0; border-radius: 8px; background: transparent; color: var(--ink-on-panel); font: 500 var(--fs-small) var(--font-body); font-variant-numeric: tabular-nums; cursor: pointer; padding: 0; }
  .day:hover { box-shadow: inset 0 0 0 1.5px rgba(244, 236, 218, 0.4); }
  .lv1 { background: rgba(157, 187, 106, 0.14); }
  .lv2 { background: rgba(157, 187, 106, 0.25); }
  .lv3 { background: #7f9f52; color: #14110c; }
  .lv4 { background: #a9c777; color: #14110c; }
  .fut { color: var(--ink-soft); }
  .day.today { font-weight: 800; box-shadow: inset 0 0 0 2px #f4ead6; }
  .sel { box-shadow: inset 0 0 0 2px #e3b341; }
  .ex { position: absolute; right: 3px; top: 3px; width: 6px; height: 6px; border-radius: 50%; background: #e3b341; }
  .day:focus-visible, .arrows button:focus-visible, .exam:focus-visible, .addbtn:focus-visible { outline: 3px solid var(--focus); outline-offset: 1px; }
  .mtot { margin: 0; font-size: var(--fs-small); color: var(--ink-soft); }
  .selday, .coming { display: flex; flex-direction: column; gap: 6px; padding-top: 10px; border-top: 1px solid var(--paper-edge); }
  .lbl { font-size: var(--fs-small); font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; color: var(--ink-soft); }
  .parts { display: flex; height: 8px; border-radius: 999px; overflow: hidden; gap: 2px; }
  .parts span { height: 100%; }
  .legend { margin: 0; padding: 0; list-style: none; display: flex; flex-wrap: wrap; gap: 4px 12px; font-size: var(--fs-small); }
  .legend i, .exam i { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-right: 6px; }
  .legend span { color: var(--ink-soft); }
  .note { font-size: var(--fs-small); color: var(--ink-soft); }
  .exam { display: flex; align-items: center; gap: 0; width: 100%; padding: 6px 8px; border: 0; border-radius: 10px; background: rgba(244, 236, 218, 0.07); color: var(--ink-on-panel); font: 600 var(--fs-body) var(--font-body); cursor: pointer; text-align: left; }
  .exam:hover { background: var(--hover-on-panel); }
  .en { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .when { font-size: var(--fs-small); font-weight: 500; color: var(--ink-soft); }
  .addbtn { align-self: flex-start; padding: 4px 0; border: 0; background: none; color: var(--ink-on-panel); font: 600 var(--fs-small) var(--font-body); text-decoration: underline; text-underline-offset: 3px; text-decoration-color: rgba(244, 236, 218, 0.4); cursor: pointer; }
  .err { font-size: var(--fs-small); color: #f2b8a8; }
  .pdots { position: absolute; left: 0; right: 0; bottom: 3px; display: flex; justify-content: center; gap: 2px; }
  .pdots i { width: 4px; height: 4px; border-radius: 50%; }
  .plhead { display: flex; justify-content: space-between; align-items: baseline; }
  .pdone { font-size: var(--fs-small); font-weight: 700; color: #e3b341; }
  .nexttag { margin-left: 7px; padding: 0 6px; border-radius: 999px; background: #e3b341; color: #1e1a14; font-size: var(--fs-small); font-weight: 700; vertical-align: 1px; }
  .up { gap: 8px; padding: 6px 9px; }
  .up i { margin-right: 0; flex: none; }
  .upbar { flex: none; width: 44px; height: 5px; border-radius: 999px; background: rgba(244, 236, 218, 0.14); overflow: hidden; }
  .upbar.tight { box-shadow: 0 0 0 1.5px rgba(242, 195, 138, 0.8); }
  .upbar span { display: block; height: 100%; border-radius: 999px; }
  .up .when { width: 62px; text-align: right; flex: none; }
  .mini { padding: 0; border: 0; background: none; color: var(--ink-on-panel); font: 600 var(--fs-small) var(--font-body); text-decoration: underline; text-underline-offset: 3px; text-decoration-color: rgba(244, 236, 218, 0.4); cursor: pointer; }
  .mini:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
  .pcount { font-size: var(--fs-small); color: var(--ink-soft); font-variant-numeric: tabular-nums; }
  .plan { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 4px; }
  .plan li { display: flex; align-items: center; gap: 8px; padding: 5px 8px; border-radius: 10px; background: rgba(244, 236, 218, 0.07); }
  .plan li.now { box-shadow: inset 0 0 0 1.5px rgba(244, 236, 218, 0.45); }
  .plan li.done .ps { text-decoration: line-through; text-decoration-color: rgba(244, 236, 218, 0.5); color: var(--ink-soft); }
  .plan .dot { width: 8px; height: 8px; border-radius: 50%; flex: none; }
  .pt { flex: 1; min-width: 0; display: flex; flex-direction: column; line-height: 1.2; }
  .ps { font: 600 var(--fs-body) var(--font-body); }
  .pk { font-size: var(--fs-small); color: var(--ink-soft); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .pr { font-size: var(--fs-small); color: var(--ink-soft); }
  .pips { display: flex; gap: 3px; }
  .pips i { width: 9px; height: 9px; border-radius: 50%; box-shadow: inset 0 0 0 1.5px var(--c); }
  .pips i.on { background: var(--c); }
</style>
