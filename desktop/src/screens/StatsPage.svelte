<script lang="ts">
  // Stats: your week in one sentence, then the days (the last two weeks, or a year), the subjects, and
  // your exams with the jars they end up in. Subject colours are only ever
  // shown next to the subject's name, so nothing depends on telling two colours apart.
  import { tick } from "svelte";
  import { store } from "../game/store.svelte";
  import { subjectColor } from "../game/content";
  import { addDays, weekKey, daysBetween, dayKey } from "../game/engine";
  import { T } from "../game/tuning";
  import { dayKeyOfDate, examDate, hm, upcoming } from "../game/view";
  import { sentence, week, year } from "../game/studied";
  import { jarSvg } from "../art/jars";
  import { arrows } from "../ui/arrows";
  import Jars, { type Jar } from "./Jars.svelte";
  import { withSubject } from "./plan/words";

  let { onstorm, onaway }: { onstorm?: (id: string) => void; /** Opens the holidays on the plan page. */ onaway?: () => void } = $props();
  const g = $derived(store.game);
  const st = $derived(store.data.settings);
  let view = $state<"stats" | "jars">("stats");
  let range = $state<"week" | "all">("week");
  // back after a while away, two empty weeks say nothing, so the year is up first
  const recent = () => Array.from({ length: 14 }, (_, i) => store.game.days.get(addDays(store.game.today, -i))?.min ?? 0).some((m) => m > 0);
  let span = $state<"days" | "year">(store.game.totalMin >= 1 && !recent() ? "year" : "days");

  const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const dateOf = (k: string) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d, 12); };
  const last = $derived(week(g, 1));
  const need = $derived(Math.max(0, T.weekStreakDays - g.streak.weekDays));
  // under the sentence: last week, and what the streak still needs
  const under = $derived([
    week(g).min >= 1 && last.min >= 1 ? `Last week was ${hm(last.min)}.` : "",
    g.streak.asleep ? (g.streak.weeks > 0 ? "Your streak sleeps while you're away." : "") : g.streak.weeks > 0 ? (need ? `${need === 1 ? "One more study day" : `${need} more study days`} this week keeps your streak.` : "This week counts for your streak.") : need ? `${need === 1 ? "One more study day" : `${need} study days`} this week ${need === 1 ? "starts" : "start"} a streak.` : "",
  ].filter(Boolean).join(" "));
  const daysStudied = $derived([...g.days.values()].filter((d) => d.min > 0).length);
  const bestDay = $derived(Math.max(0, ...[...g.days.values()].map((d) => d.min)));
  const firstDay = $derived([...g.days.keys()].sort()[0] ?? g.today);

  // ---------- last 14 days ----------
  let CW = $state(640), CH = $state(380); // the room the chart has
  const PADL = 34, PADB = 22, PADT = 14;
  const bars = $derived.by(() => {
    const out = [];
    for (let i = 13; i >= 0; i--) {
      const k = addDays(g.today, -i);
      const d = g.days.get(k);
      const date = dateOf(k);
      out.push({ k, min: d?.min ?? 0, subjects: Object.entries(d?.subjects ?? {}).filter(([, m]) => m > 0).sort((a, b) => b[1] - a[1]),
        label: DOW[(date.getDay() + 6) % 7].charAt(0), long: date.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" }), today: i === 0 });
    }
    return out;
  });
  const yMax = $derived(Math.max(st.goalMin * 1.15, ...bars.map((b) => b.min * 1.08), 60));
  const slot = $derived((CW - PADL) / 14);
  const bw = $derived(Math.min(34, slot - 10));
  const yOf = (m: number) => PADT + (CH - PADT - PADB) * (1 - m / yMax);
  const ticks = $derived.by(() => { const step = yMax > 360 ? 120 : 60; const t = []; for (let m = step; m < yMax; m += step) t.push(m); return t; });
  let hover = $state<number | null>(null);

  // ---------- the year ----------
  let back = $state(0); // how many years ago
  const Y = $derived(year(g, back));
  const monthYear = (k: string) => dateOf(k).toLocaleDateString("en-GB", { month: "short", year: "numeric" });
  const yearTitle = $derived(back ? `${monthYear(Y.from)} to ${monthYear(addDays(Y.from, 53 * 7 - 1))}` : "The last year");
  const monthName = (k: string, long = false) => dateOf(`${k}-01`).toLocaleDateString("en-GB", { month: long ? "long" : "short" });
  const bestMonth = $derived([...Y.months].sort((a, b) => b.min - a.min)[0]);
  const yearText = $derived(Y.min ? `${hm(Y.min)} over ${Y.days} ${Y.days === 1 ? "day" : "days"}. Best month: ${monthName(bestMonth.name, true)}, ${hm(bestMonth.min)}.` : "Nothing logged in this year.");
  let day = $state<{ key: string; min: number } | null>(null);
  const longDay = (k: string) => dateOf(k).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", ...(k.slice(0, 4) === g.today.slice(0, 4) ? {} : { year: "numeric" }) });

  // ---------- by subject ----------
  const subjRows = $derived.by(() => {
    const totals: Record<string, number> = {};
    if (range === "all") Object.assign(totals, g.subjects);
    else { const w = weekKey(g.today); for (let i = 0; i < 7; i++) for (const [n, m] of Object.entries(g.days.get(addDays(w, i))?.subjects ?? {})) totals[n] = (totals[n] ?? 0) + m; }
    const rows = Object.entries(totals).filter(([, m]) => m >= 1).sort((a, b) => b[1] - a[1]);
    const top = Math.max(1, ...rows.map((r) => r[1]));
    return rows.map(([n, m]) => ({ name: n, min: m, pct: (100 * m) / top, color: subjectColor(n, st.subjects) }));
  });

  // the first six fit the card. All of them scroll in the room those had, so the page stays as it is
  const FEW = 6;
  let list = $state<HTMLElement>();
  let room = $state<number | null>(null); // open: the height the list had
  function toggleAll() { room = room === null ? list!.clientHeight : null; }

  // ---------- exams and jars ----------
  const ahead = $derived(upcoming(g));
  const exams = $derived(ahead.slice(0, 3).map((x) => ({
    id: x.exam.id, name: withSubject(x.exam), color: subjectColor(x.exam.subject, st.subjects),
    pct: Math.min(100, (100 * x.progress) / x.exam.goalMin), text: `${hm(x.progress)} of ${hm(x.exam.goalMin)}`,
    when: (x.exam.kind === "project" ? "due " : "") + (x.daysLeft === 0 ? "today" : x.daysLeft === 1 ? "tomorrow" : `in ${x.daysLeft} days`),
  })));
  const jars = $derived<Jar[]>(g.jars.map((x) => {
    const e = x.exam, d = examDate(e.date), last = dayKeyOfDate(e.date), color = subjectColor(e.subject, st.subjects);
    let days = 0;
    for (let k = dayKey(e.created); k <= last; k = addDays(k, 1)) { if ((g.days.get(k)?.subjects[e.subject] ?? 0) > 0) days++; if (days > 400) break; }
    const early = x.beatenAt ? Math.max(0, daysBetween(dayKey(x.beatenAt), last)) : 0;
    const date = (o: Intl.DateTimeFormatOptions) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", ...o });
    return {
      id: e.id, name: e.title || `${e.subject} ${e.kind}`, subject: e.subject, kind: { test: "Test", exam: "Exam", project: "Project" }[e.kind], color,
      svg: jarSvg(x.progress / e.goalMin, color, x.beaten, "jr" + e.id.replace(/[^A-Za-z0-9]/g, "").slice(0, 12)),
      day: date(d.getFullYear() === new Date(store.now).getFullYear() ? {} : { year: "numeric" }), dateLong: date({ weekday: "short", year: "numeric" }),
      done: x.progress, goal: e.goalMin, days: x.progress > 0 ? days : 0, // a round after the exam itself isn't revision for it
      result: x.beaten ? (early > 0 ? `Weathered ${early} ${early === 1 ? "day" : "days"} early` : "Weathered") : `${{ test: "Test over", exam: "Exam over", project: "Handed in" }[e.kind]}, ${hm(x.progress)} of ${hm(e.goalMin)}`,
      how: e.how ?? "", mark: e.mark ?? null,
    };
  }));
  let shedDoor = $state<HTMLButtonElement>();
  async function leaveShed() { view = "stats"; await tick(); shedDoor?.focus(); }
  const preview = $derived(g.jars.slice(0, 3).map((x) => jarSvg(x.progress / x.exam.goalMin, subjectColor(x.exam.subject, st.subjects), x.beaten, "pv" + x.exam.id.replace(/[^A-Za-z0-9]/g, "").slice(0, 12))));
</script>

{#if view === "jars"}
  <Jars {jars} next={g.exams[0] ? withSubject(g.exams[0].exam) : null} onback={leaveShed} onopen={(id) => onstorm?.(id)} />
{:else}
<div class="scroll"><div class="page">
  <section class="card lead">
    <div class="say"><h1>Your stats</h1><p class="big">{sentence(g)}</p>{#if under}<p class="s">{under}</p>{/if}</div>
    <dl>
      <div><dt>Today</dt><dd>{hm(g.todayMin)}</dd><dd class="s">of your {hm(st.goalMin)} goal</dd></div>
      <div title="Weeks in a row with {T.weekStreakDays} or more days of {T.streakDayMin}+ minutes. The daily run is days in a row like that."><dt>Streak<span class="sr">: weeks in a row with {T.weekStreakDays} or more days of {T.streakDayMin} minutes or more</span></dt><dd>{g.streak.weeks} {g.streak.weeks === 1 ? "week" : "weeks"}</dd><dd class="s">best {g.streak.bestWeeks}, longest daily run {g.streak.bestDays} {g.streak.bestDays === 1 ? "day" : "days"}</dd>
        {#if onaway}<dd class="s"><button type="button" class="link" onclick={onaway}>Going away?</button></dd>{/if}</div>
      <div><dt>All time</dt><dd>{g.totalMin < 60_000 ? hm(g.totalMin) : `${Math.floor(g.totalMin / 60)} h`}</dd><dd class="s">{daysStudied} {daysStudied === 1 ? "day" : "days"} since {dateOf(firstDay).toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(firstDay.slice(0, 4) === g.today.slice(0, 4) ? {} : { year: "numeric" }) })}</dd></div>
    </dl>
  </section>

  <div class="grid" class:wide={span === "year"}>
    <section class="card days" aria-label={span === "days" ? "Focused time on each of the last 14 days" : "Focused time on each day of a year"}>
      <div class="head"><h2>{span === "days" ? "The last two weeks" : yearTitle}</h2>
        <div class="right">
        {#if span === "year" && (back || firstDay < Y.from)}
          <div class="turn">
            <button type="button" aria-label="A year earlier" disabled={firstDay >= Y.from} onclick={() => { back++; day = null; }}><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M15 5l-7 7 7 7"></path></svg></button>
            <button type="button" aria-label="A year later" disabled={!back} onclick={() => { back--; day = null; }}><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M9 5l7 7-7 7"></path></svg></button>
          </div>
        {/if}
        <div class="seg" role="radiogroup" aria-label="How far back" use:arrows={{ items: "button", pick: true }}>
          <button type="button" role="radio" aria-checked={span === "days"} class:on={span === "days"} onclick={() => { span = "days"; room = null; }}>2 weeks</button>
          <button type="button" role="radio" aria-checked={span === "year"} class:on={span === "year"} onclick={() => { if (span !== "year") { span = "year"; back = 0; room = null; } }}>Year</button>
        </div>
        </div>
      </div>
      {#if span === "days"}
      <div class="plot" bind:clientWidth={CW} bind:clientHeight={CH}>
        <svg viewBox="0 0 {CW} {CH}" width={CW} height={CH} aria-hidden="true">
          {#each ticks as t}<line x1={PADL} x2={CW} y1={yOf(t)} y2={yOf(t)} stroke="rgba(241,231,210,0.1)" /><text x={PADL - 6} y={yOf(t) + 4} text-anchor="end" class="ax">{t / 60} h</text>{/each}
          <line x1={PADL} x2={CW} y1={yOf(st.goalMin)} y2={yOf(st.goalMin)} stroke="#f4ecda" stroke-width="1.5" stroke-dasharray="4 4" opacity="0.8" />
          <line x1={PADL} x2={CW} y1={CH - PADB} y2={CH - PADB} stroke="rgba(241,231,210,0.3)" />
          {#each bars as b, i}
            {@const x = PADL + slot * i + (slot - bw) / 2}
            {#if b.min > 0}<path d="M{x} {CH - PADB} V{yOf(b.min) + 4} q0 -4 4 -4 h{bw - 8} q4 0 4 4 V{CH - PADB} Z" fill={hover === i ? "#C4E08A" : "#9DBB6A"} />{/if}
            <text x={x + bw / 2} y={CH - 6} text-anchor="middle" class="ax" font-weight={b.today ? 700 : 400}>{b.label}</text>
          {/each}
        </svg>
        <div class="cols" role="group" aria-label="The last two weeks, day by day. Arrow keys move between days" use:arrows={{ items: "button", from: ".now" }}>
          {#each bars as b, i (b.k)}<button type="button" class:now={b.today} style="left: {PADL + slot * i}px; width: {slot}px" aria-label="{b.long}{b.today ? ', today' : ''}: {b.min ? hm(b.min) : 'nothing logged'}{b.subjects.length ? `. ${b.subjects.map(([n, m]) => `${n} ${hm(m)}`).join(', ')}` : ''}"
            onmouseenter={() => (hover = i)} onmouseleave={() => (hover = null)} onfocus={() => (hover = i)} onblur={() => (hover = null)} onclick={() => (hover = i)}></button>{/each}
        </div>
        {#if hover !== null}
          {@const b = bars[hover]}
          <div class="tip" aria-hidden="true" style="left: {Math.min(CW - 190, Math.max(0, PADL + slot * hover + slot / 2 - 95))}px; top: {Math.max(0, yOf(b.min) - 18)}px">
            <b>{b.long}{b.today ? " (today)" : ""}</b><span>{b.min ? hm(b.min) : "Nothing logged"}</span>
            {#each b.subjects.slice(0, 4) as [n, m]}<span class="tr"><i style="background: {subjectColor(n, st.subjects)}"></i>{n}<em>{hm(m)}</em></span>{/each}
          </div>
        {/if}
      </div>
      <p class="s"><span class="gk" aria-hidden="true"></span>Your {hm(st.goalMin)} goal. Hover over a day for its subjects. Best day so far: {hm(bestDay)}.</p>
      {:else}
      <div class="year" role="group" aria-label="{yearText} Arrow keys move between days" use:arrows={{ items: ".d", from: ".now" }}>
        <span class="wd" style="grid-row: 2">Mon</span><span class="wd" style="grid-row: 4">Wed</span><span class="wd" style="grid-row: 6">Fri</span>
        {#each Y.months as m, i (m.name)}{#if (Y.months[i + 1]?.at ?? 53) - m.at >= 3}<span class="mo" style="grid-column: {m.at + 2} / span 4">{monthName(m.name)}</span>{/if}{/each}
        {#each Y.weeks as w, x}{#each w as d, y}{#if d}<button type="button" class="d l{d.level}" class:now={d.key === g.today} style="grid-area: {y + 2} / {x + 2}" aria-label="{longDay(d.key)}: {d.min ? hm(d.min) : 'nothing logged'}" onmouseenter={() => (day = d)} onmouseleave={() => (day = null)} onfocus={() => (day = d)} onblur={() => (day = null)} onclick={() => (day = d)}></button>{/if}{/each}{/each}
      </div>
      <p class="s yr"><span>{#if day}<b>{longDay(day.key)}</b> {day.min ? hm(day.min) : "nothing logged"}{:else}{yearText}{/if}</span>
        <span class="key" aria-hidden="true">Less<i class="l0"></i><i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i>2 h or more</span></p>
      {/if}
    </section>

    <section class="card subj" aria-label="Time by subject">
      <div class="head"><h2>By subject</h2>
        <div class="seg" role="radiogroup" aria-label="Range" use:arrows={{ items: "button", pick: true }}>
          <button type="button" role="radio" aria-checked={range === "week"} class:on={range === "week"} onclick={() => { range = "week"; room = null; }}>This week</button>
          <button type="button" role="radio" aria-checked={range === "all"} class:on={range === "all"} onclick={() => { range = "all"; room = null; }}>All time</button>
        </div>
      </div>
      {#if subjRows.length}
        <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
        <ul bind:this={list} class:all={room !== null} style:height={room === null ? null : `${room}px`} tabindex={room === null ? undefined : 0} aria-label="Subjects, most studied first">
          {#each room === null ? subjRows.slice(0, FEW) : subjRows as r (r.name)}
            <li><span class="nm"><i style="background: {r.color}"></i>{r.name}</span><span class="v">{hm(r.min)}</span><span class="bar"><span style="width: {r.pct}%; background: {r.color}"></span></span></li>
          {/each}
        </ul>
        {#if subjRows.length > FEW}<button type="button" class="link more" aria-expanded={room !== null} onclick={toggleAll}>{room === null ? `Show all ${subjRows.length}` : "Show fewer"}</button>{/if}
      {:else}<p class="s">{range === "week" ? "Nothing yet this week. Your first round shows up here." : "Your first round shows up here."}</p>{/if}
    </section>

    <section class="card exams" aria-label="Exams">
      <div class="head"><h2>{ahead.some((x) => x.exam.kind === "project") ? "Exams and projects" : "Exams"}</h2></div>
      {#if exams.length}
        <ul>
          {#each exams as e (e.id)}
            <li><button type="button" class="ex" onclick={() => onstorm?.(e.id)}>
              <span class="nm"><i style="background: {e.color}"></i><span class="cut">{e.name}</span> <em>{e.when}</em></span>
              <span class="v">{e.text}</span>
              <span class="bar"><span style="width: {e.pct}%; background: #9FB4C8"></span></span>
            </button></li>
          {/each}
        </ul>
      {:else}<p class="s">No exams on the calendar. Add one from Home, under the month.</p>{/if}
      <div class="jars">
        <div class="jarart" aria-hidden="true">
          {#each preview as p}<svg viewBox="0 0 120 160" width="36" height="48" style="overflow: visible">{@html p}</svg>{/each}
          {#if !preview.length}<svg viewBox="0 0 120 160" width="36" height="48" style="overflow: visible">{@html jarSvg(0, "#A79C86", false, "pvempty")}</svg>{/if}
        </div>
        <span class="jt"><b>Storm jars</b><span class="s">{g.jars.length ? `${g.jars.length} on the shelf` : "Past exams are kept here"}</span></span>
        <button type="button" class="ghost-btn" bind:this={shedDoor} onclick={() => (view = "jars")}>Open the shed</button>
      </div>
    </section>
  </div>
</div></div>
{/if}

<style>
  /* sits on the shared sky (the app's Backdrop), with glass cards like the Garden */
  .scroll { position: absolute; inset: 0; overflow-y: auto; display: flex; flex-direction: column; }
  .page { position: relative; display: flex; flex-direction: column; gap: 14px; padding: 88px 28px 28px; color: var(--ink-on-panel); font-family: var(--font-body); min-height: 100%; box-sizing: border-box; }
  .card { background: var(--grain), var(--paper-panel); backdrop-filter: var(--glass-blur); -webkit-backdrop-filter: var(--glass-blur); border: 1px solid var(--paper-edge); border-radius: var(--r-panel); box-shadow: var(--paper-lift); padding: 16px 22px; box-sizing: border-box; }
  h1 { margin: 0 0 4px; font: 700 var(--fs-small) var(--font-body); color: var(--ink-soft); }
  h2 { margin: 0; font: 600 var(--fs-lead) var(--font-display); font-variation-settings: "SOFT" 100; }
  p { margin: 0; }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .s { font-size: var(--fs-small); line-height: 1.4; color: var(--ink-soft); }

  .lead { display: flex; align-items: center; gap: 40px; padding: 18px 26px; }
  .say { flex: 1; min-width: 0; }
  .big { font: 600 var(--fs-display) / 1.15 var(--font-display); font-variation-settings: "SOFT" 100; font-variant-numeric: lining-nums; text-wrap: balance; }
  .big + .s { margin-top: 8px; font-size: var(--fs-body); }
  dl { flex: none; display: flex; margin: 0; }
  dl > div { width: 158px; padding: 0 0 0 20px; border-left: 1px solid var(--paper-edge); }
  dt { font-size: var(--fs-small); font-weight: 600; color: var(--ink-soft); }
  dd { margin: 0; }
  dd:not(.s) { margin: 2px 0; font: 600 var(--fs-title) var(--font-display); font-variation-settings: "SOFT" 100; font-variant-numeric: lining-nums tabular-nums; }

  .grid { flex: 1; display: grid; grid-template-columns: minmax(0, 1.28fr) minmax(0, 1fr); grid-template-areas: "days subj" "days exams"; grid-template-rows: 1fr auto; gap: 14px; }
  .grid.wide { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); grid-template-areas: "days days" "subj exams"; grid-template-rows: auto 1fr; }
  .days { grid-area: days; display: flex; flex-direction: column; }
  .subj { grid-area: subj; display: flex; flex-direction: column; }
  .subj ul { flex: 1; justify-content: space-evenly; }
  .subj ul:not(:has(li:nth-child(3))) { justify-content: flex-start; } /* one or two sit under the heading, not adrift */
  /* beside the year there's less height, so they stand two by two and the page still fits the window */
  .wide .subj ul { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-content: start; gap: 8px 22px; }
  .subj ul.all { flex: none; justify-content: flex-start; overflow-y: auto; box-sizing: border-box; margin-right: -12px; padding: 0 12px 14px 0; mask-image: linear-gradient(#000 calc(100% - 18px), transparent); }
  ul:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; border-radius: 6px; }
  .link { padding: 0; border: 0; background: none; color: var(--ink-on-panel); font: 600 var(--fs-small) var(--font-body); text-decoration: underline; text-underline-offset: 3px; text-decoration-color: rgba(244, 236, 218, 0.4); cursor: pointer; }
  .more { align-self: flex-start; margin-top: 10px; }
  .exams { grid-area: exams; display: flex; flex-direction: column; }
  .head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 10px; min-height: 34px; }
  .right { display: flex; align-items: center; gap: 12px; }
  .turn { display: flex; gap: 2px; }
  .turn button { width: 30px; height: 30px; display: grid; place-items: center; border: 0; border-radius: 999px; background: transparent; color: inherit; cursor: pointer; }
  .turn button:hover:not(:disabled) { background: var(--hover-on-panel); }
  .turn button:disabled { opacity: 0.3; cursor: default; }
  .turn svg { fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
  .plot { position: relative; flex: 1; min-height: 260px; margin-bottom: 8px; }
  .plot > svg { position: absolute; inset: 0; }
  .cols { position: absolute; inset: 0; }
  .cols button { position: absolute; top: 0; bottom: 0; padding: 0; border: 0; border-radius: 8px; background: none; }
  .ax { font: var(--fs-small) var(--font-body); fill: var(--ink-soft); }
  .gk { display: inline-block; width: 18px; height: 0; border-top: 2px dashed #f4ecda; vertical-align: middle; margin-right: 6px; }
  .tip { position: absolute; width: 190px; transform: translateY(-100%); display: flex; flex-direction: column; gap: 3px; padding: 10px 12px; border-radius: 12px; border: 1px solid var(--paper-edge); background: var(--grain), var(--pop); color: var(--ink-on-panel); font-size: var(--fs-small); box-shadow: 0 4px 14px rgba(20, 17, 12, 0.35); pointer-events: none; z-index: 2; }
  .tip .tr { display: flex; align-items: center; gap: 6px; }
  .tip em { margin-left: auto; font-style: normal; font-variant-numeric: tabular-nums; }
  .tip i, .nm i { flex: none; display: inline-block; width: 9px; height: 9px; border-radius: 50%; }

  .year { display: grid; grid-template-columns: 34px repeat(53, minmax(0, 1fr)); grid-template-rows: 20px repeat(7, 17px); gap: 3px; }
  .wd, .mo { font-size: var(--fs-small); line-height: 17px; color: var(--ink-soft); white-space: nowrap; }
  .wd { grid-column: 1; }
  .mo { grid-row: 1; }
  .year .d, .key i { border-radius: 4px; background: rgba(241, 231, 210, 0.09); }
  .year .d { min-width: 0; padding: 0; border: 0; }
  .year .d:hover { outline: 2px solid var(--ink-on-panel); }
  .year .d.now { box-shadow: inset 0 0 0 2px #f4ecda; }
  .l1 { background: #4d6b3a !important; }
  .l2 { background: #6e8e48 !important; }
  .l3 { background: #94b45f !important; }
  .l4 { background: #c4e08a !important; }
  .yr { display: flex; justify-content: space-between; gap: 20px; margin-top: 10px; }
  .yr b { margin-right: 6px; color: var(--ink-on-panel); }
  .key { display: flex; align-items: center; gap: 4px; }
  .key i { width: 14px; height: 14px; }
  .key i:first-of-type { margin-left: 4px; }
  .key i:last-of-type { margin-right: 4px; }

  ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }
  .subj li, .ex { display: grid; grid-template-columns: 1fr auto; gap: 5px 12px; }
  .nm { display: flex; align-items: center; gap: 8px; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: 600; }
  .cut { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  .nm em { flex: none; font-style: normal; color: var(--ink-soft); font-size: var(--fs-small); }
  .bar { grid-column: 1 / -1; height: 10px; border-radius: 999px; background: rgba(20, 17, 12, 0.45); overflow: hidden; }
  .bar span { display: block; height: 100%; border-radius: 999px; }
  .v { font-variant-numeric: tabular-nums; }
  .seg { display: flex; padding: 3px; border-radius: 999px; background: rgba(20, 17, 12, 0.4); }
  .seg button { height: 28px; padding: 0 12px; border: 0; border-radius: 999px; background: transparent; color: inherit; font: 600 var(--fs-small) var(--font-body); cursor: pointer; }
  .seg button:hover { background: var(--hover-on-panel); }
  .seg button.on { background: var(--chip); color: var(--chip-ink); }
  .ex { width: calc(100% + 12px); margin: -5px -6px; padding: 5px 6px; border: 0; border-radius: 10px; background: transparent; color: inherit; text-align: left; cursor: pointer; }
  .ex:hover { background: var(--hover-on-panel); }
  .jars { display: flex; align-items: center; gap: 14px; margin-top: auto; padding-top: 14px; }
  .jarart { display: flex; gap: 4px; flex: none; }
  .jt { flex: 1; display: flex; flex-direction: column; }
  button:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
</style>
