<script lang="ts">
  // Stats: real hours by day, week and subject, the streak, exam storms and the jar shelf. Drawn in
  // the map's field-notebook style (parchment, dark green cards). Subject colours are only ever
  // shown next to the subject's name, so nothing depends on telling two colours apart.
  import { store } from "../game/store.svelte";
  import { subjectColor } from "../game/content";
  import { addDays, weekKey, daysBetween, dayKey } from "../game/engine";
  import { T } from "../game/tuning";
  import { jarSvg } from "../art/jars";
  import Jars from "./Jars.svelte";

  let { onstorm }: { onstorm?: (id: string) => void } = $props();
  const g = $derived(store.game);
  const st = $derived(store.data.settings);
  let view = $state<"stats" | "jars">("stats");
  let range = $state<"week" | "all">("week");

  const hm = (m: number) => { m = Math.max(0, Math.round(m)); const h = Math.floor(m / 60), r = m % 60; return h && r ? `${h} h ${r} m` : h ? `${h} h` : `${r} m`; };
  const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const dateOf = (k: string) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d, 12); };
  const dayMin = (k: string) => g.days.get(k)?.min ?? 0;

  const thisWeek = $derived.by(() => { const w = weekKey(g.today); let t = 0; for (let i = 0; i < 7; i++) t += dayMin(addDays(w, i)); return t; });
  const lastWeek = $derived.by(() => { const w = addDays(weekKey(g.today), -7); let t = 0; for (let i = 0; i < 7; i++) t += dayMin(addDays(w, i)); return t; });
  const daysStudied = $derived([...g.days.values()].filter((d) => d.min > 0).length);
  const bestDay = $derived(Math.max(0, ...[...g.days.values()].map((d) => d.min)));
  const firstDay = $derived([...g.days.keys()].sort()[0] ?? g.today);

  // ---------- last 14 days ----------
  const CW = 600, CH = 200, PADL = 34, PADB = 22, PADT = 14;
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
  const slot = (CW - PADL) / 14;
  const bw = Math.min(26, slot - 10);
  const yOf = (m: number) => PADT + (CH - PADT - PADB) * (1 - m / yMax);
  const ticks = $derived.by(() => { const step = yMax > 360 ? 120 : 60; const t = []; for (let m = step; m < yMax; m += step) t.push(m); return t; });
  let hover = $state<number | null>(null);

  // ---------- by subject ----------
  const subjRows = $derived.by(() => {
    const totals: Record<string, number> = {};
    if (range === "all") Object.assign(totals, g.subjects);
    else { const w = weekKey(g.today); for (let i = 0; i < 7; i++) for (const [n, m] of Object.entries(g.days.get(addDays(w, i))?.subjects ?? {})) totals[n] = (totals[n] ?? 0) + m; }
    const rows = Object.entries(totals).filter(([, m]) => m >= 1).sort((a, b) => b[1] - a[1]);
    const top = Math.max(1, ...rows.map((r) => r[1]));
    return rows.slice(0, 6).map(([n, m]) => ({ name: n, min: m, pct: (100 * m) / top, color: subjectColor(n, st.subjects) }));
  });

  // ---------- exams and jars ----------
  const exams = $derived(g.exams.slice(0, 3).map((x) => ({
    id: x.exam.id, name: x.exam.title || x.exam.subject, color: subjectColor(x.exam.subject, st.subjects),
    pct: Math.min(100, (100 * x.progress) / x.exam.goalMin), text: `${hm(x.progress)} of ${hm(x.exam.goalMin)}`,
    when: x.daysLeft === 0 ? "today" : x.daysLeft === 1 ? "tomorrow" : `in ${x.daysLeft} days`,
  })));
  const J = $derived.by(() => {
    const groups = new Map<string, any[]>();
    for (const x of g.jars) {
      const e = x.exam, d = new Date(e.date);
      const label = d.toLocaleDateString("en-GB", { month: "long", year: "numeric" }).toUpperCase();
      const color = subjectColor(e.subject, st.subjects);
      const done = Math.min(e.goalMin, x.progress) + Math.max(0, x.progress - e.goalMin);
      let days = 0;
      for (let k = dayKey(e.created); k <= dayKey(e.date); k = addDays(k, 1)) { if ((g.days.get(k)?.subjects[e.subject] ?? 0) > 0) days++; if (days > 400) break; }
      const early = x.beatenAt ? Math.max(0, daysBetween(dayKey(x.beatenAt), dayKey(e.date + T.dayStartsHour * 3600e3))) : 0;
      const jar = {
        id: e.id, name: e.title || `${e.subject} ${e.kind}`, subject: e.subject, kind: e.kind === "test" ? "Test" : "Exam", color,
        svg: jarSvg(x.progress / e.goalMin, color, x.beaten, "jr" + e.id.replace(/[^A-Za-z0-9]/g, "").slice(0, 12)),
        sub: `${d.toLocaleDateString("en-GB", { day: "numeric", month: "short" })} · ${hm(done)} of ${hm(e.goalMin)}`,
        aria: `${e.title || e.subject}, ${d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}`,
        dateLong: d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" }),
        done, goal: e.goalMin, days,
        result: x.beaten ? (early > 0 ? `Weathered ${early} ${early === 1 ? "day" : "days"} early` : "Weathered") : "Passed before it broke",
        how: e.how ?? "", mark: e.mark ?? null,
      };
      if (!groups.has(label)) groups.set(label, []);
      groups.get(label)!.push(jar);
    }
    return { shelves: [...groups.entries()].map(([label, jars]) => ({ label, jars: jars.slice(0, 6) })) };
  });
  const preview = $derived(g.jars.slice(0, 3).map((x) => jarSvg(x.progress / x.exam.goalMin, subjectColor(x.exam.subject, st.subjects), x.beaten, "pv" + x.exam.id.replace(/[^A-Za-z0-9]/g, "").slice(0, 12))));
</script>

{#if view === "jars"}
  <div class="scroll"><Jars {J} onback={() => (view = "stats")} onopen={(id: string) => onstorm?.(id)} /></div>
{:else}
<div class="scroll"><div class="page">
  <header class="rd-ink">
    <h1>Your stats</h1>
    <p>{hm(g.totalMin)} focused since {dateOf(firstDay).toLocaleDateString("en-GB", { day: "numeric", month: "long" })} · {daysStudied} {daysStudied === 1 ? "day" : "days"} studied</p>
  </header>

  <section class="tiles" aria-label="Totals">
    <div class="card tile"><span class="k">Today</span><b>{hm(g.todayMin)}</b><span class="s">of your {hm(st.goalMin)} goal</span></div>
    <div class="card tile"><span class="k">This week</span><b>{hm(thisWeek)}</b><span class="s">{lastWeek ? `${hm(lastWeek)} last week` : "Your first week"}</span></div>
    <div class="card tile"><span class="k">Streak</span><b>{g.streak.current} {g.streak.current === 1 ? "day" : "days"}</b>
      <span class="s">{g.streak.freezes ? `${g.streak.freezes} ${g.streak.freezes === 1 ? "freeze" : "freezes"} saved` : "Best " + g.streak.best} · {g.streak.restUsedThisWeek ? "rest day used" : "rest day free"}</span>
      <span class="s" title="Weeks in a row with {T.weekStreakDays} or more days of {T.streakDayMin}+ minutes">Weekly: {g.streak.weeks} {g.streak.weeks === 1 ? "week" : "weeks"}{g.streak.weekDays < T.weekStreakDays ? ` · ${T.weekStreakDays - g.streak.weekDays} more ${T.weekStreakDays - g.streak.weekDays === 1 ? "day" : "days"} this week` : " · this week counts"}</span></div>
    <div class="card tile"><span class="k">All time</span><b>{hm(g.totalMin)}</b><span class="s">{g.cleanRounds} Clean {g.cleanRounds === 1 ? "round" : "rounds"} · best day {hm(bestDay)}</span></div>
  </section>

  <div class="row">
    <section class="card chart" aria-label="Focused time on each of the last 14 days">
      <div class="head"><h2>Last 14 days</h2><span class="s"><span class="gk" aria-hidden="true"></span>Your {hm(st.goalMin)} goal · hover a day for its subjects</span></div>
      <div class="plot">
        <svg viewBox="0 0 {CW} {CH}" width={CW} height={CH} role="img" aria-label="Bar chart of focused minutes per day">
          {#each ticks as t}<line x1={PADL} x2={CW} y1={yOf(t)} y2={yOf(t)} stroke="rgba(241,231,210,0.1)" /><text x={PADL - 6} y={yOf(t) + 4} text-anchor="end" class="ax">{t / 60} h</text>{/each}
          <line x1={PADL} x2={CW} y1={yOf(st.goalMin)} y2={yOf(st.goalMin)} stroke="#E3B341" stroke-width="1.5" stroke-dasharray="4 4" opacity="0.8" />
          <line x1={PADL} x2={CW} y1={CH - PADB} y2={CH - PADB} stroke="rgba(241,231,210,0.3)" />
          {#each bars as b, i}
            {@const x = PADL + slot * i + (slot - bw) / 2}
            {#if b.min > 0}<path d="M{x} {CH - PADB} V{yOf(b.min) + 4} q0 -4 4 -4 h{bw - 8} q4 0 4 4 V{CH - PADB} Z" fill={hover === i ? "#C4E08A" : "#9DBB6A"} />{/if}
            <text x={x + bw / 2} y={CH - 6} text-anchor="middle" class="ax" font-weight={b.today ? 700 : 400}>{b.label}</text>
            <rect x={PADL + slot * i} y={0} width={slot} height={CH} fill="transparent" role="presentation" onmouseenter={() => (hover = i)} onmouseleave={() => (hover = null)} />
          {/each}
        </svg>
        {#if hover !== null}
          {@const b = bars[hover]}
          <div class="tip" style="left: {Math.min(CW - 190, Math.max(0, PADL + slot * hover + slot / 2 - 95))}px; top: {Math.max(0, yOf(b.min) - 18)}px">
            <b>{b.long}{b.today ? " (today)" : ""}</b><span>{b.min ? hm(b.min) : "Nothing logged"}</span>
            {#each b.subjects.slice(0, 4) as [n, m]}<span class="tr"><i style="background: {subjectColor(n, st.subjects)}"></i>{n}<em>{hm(m)}</em></span>{/each}
          </div>
        {/if}
      </div>
    </section>

    <section class="card subj" aria-label="Time by subject">
      <div class="head"><h2>By subject</h2>
        <div class="seg" role="radiogroup" aria-label="Range">
          <button type="button" role="radio" aria-checked={range === "week"} class:on={range === "week"} onclick={() => (range = "week")}>This week</button>
          <button type="button" role="radio" aria-checked={range === "all"} class:on={range === "all"} onclick={() => (range = "all")}>All time</button>
        </div>
      </div>
      {#if subjRows.length}
        <ul>
          {#each subjRows as r (r.name)}
            <li><span class="nm"><i style="background: {r.color}"></i>{r.name}</span><span class="bar"><span style="width: {r.pct}%; background: {r.color}"></span></span><span class="v">{hm(r.min)}</span></li>
          {/each}
        </ul>
      {:else}<p class="s">{range === "week" ? "Nothing yet this week. Your first round shows up here." : "Your first round shows up here."}</p>{/if}
    </section>
  </div>

  <div class="row">
    <section class="card exams" aria-label="Exam storms">
      <div class="head"><h2>Exam storms</h2></div>
      {#if exams.length}
        <ul>
          {#each exams as e (e.id)}
            <li><button type="button" class="ex" onclick={() => onstorm?.(e.id)}>
              <span class="nm"><i style="background: {e.color}"></i>{e.name} <em>{e.when}</em></span>
              <span class="bar"><span style="width: {e.pct}%; background: #9FB4C8"></span></span>
              <span class="v">{e.text}</span>
            </button></li>
          {/each}
        </ul>
      {:else}<p class="s">No exams on the calendar. Add one from Home, under Coming up.</p>{/if}
    </section>
    <section class="card jars" aria-label="Storm jars">
      <div class="jarart" aria-hidden="true">
        {#each preview as p}<svg viewBox="0 0 120 160" width="54" height="72" style="overflow: visible">{@html p}</svg>{/each}
        {#if !preview.length}<svg viewBox="0 0 120 160" width="54" height="72" style="overflow: visible">{@html jarSvg(0, "#A79C86", false, "pvempty")}</svg>{/if}
      </div>
      <div class="jt"><h2>Storm jars</h2><span class="s">{g.jars.length ? `${g.jars.length} on the shelf` : "Exams end up here once they pass"}</span></div>
      <button type="button" class="btn" onclick={() => (view = "jars")}>Open the shed</button>
    </section>
  </div>
</div></div>
{/if}

<style>
  /* sits on the shared sky (the app's Backdrop), with glass cards like the Garden */
  .scroll { position: absolute; inset: 0; overflow-y: auto; display: flex; flex-direction: column; }
  .scroll > :global(.dc-root) { flex: 1 0 auto; display: flex; flex-direction: column; }
  .scroll > :global(.dc-root > div:first-child) { flex: 1 0 auto; }
  .page { position: relative; display: flex; flex-direction: column; gap: 16px; padding: 26px 32px 64px; color: #F1E7D2; font-family: Figtree, "Segoe UI", sans-serif; min-height: 100%; box-sizing: border-box; }
  header h1 { margin: 0; font: 600 34px Fraunces, Georgia, serif; font-variation-settings: "SOFT" 100; font-variant-numeric: lining-nums tabular-nums; }
  header p { margin: 2px 0 0; font-size: 14px; }
  .card { background: var(--paper-panel); backdrop-filter: var(--glass-blur); -webkit-backdrop-filter: var(--glass-blur); border: 1px solid var(--glass-line); border-radius: var(--r-panel, 20px); color: #F1E7D2; padding: 16px 20px; box-sizing: border-box; }
  h2 { margin: 0; font-size: var(--fs-small); font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: #F2D98A; }
  .s { font-size: var(--fs-small); color: var(--ink-soft); }
  .tiles { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
  .tile { display: flex; flex-direction: column; gap: 2px; }
  .tile .k { font-size: var(--fs-small); font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: #F2D98A; }
  .tile b { font: 600 30px Fraunces, Georgia, serif; font-variation-settings: "SOFT" 100; font-variant-numeric: lining-nums tabular-nums; }
  .row { display: flex; gap: 16px; align-items: stretch; }
  .head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 10px; min-height: 30px; }
  .chart { flex: 0 0 648px; }
  .plot { position: relative; }
  .ax { font: 11px Figtree, sans-serif; fill: var(--ink-soft); }
  .gk { display: inline-block; width: 18px; height: 0; border-top: 2px dashed #E3B341; vertical-align: middle; margin-right: 6px; }
  .tip { position: absolute; width: 190px; transform: translateY(-100%); display: flex; flex-direction: column; gap: 3px; padding: 10px 12px; border-radius: 12px; background: #F6EEDC; color: #2A2418; font-size: var(--fs-small); box-shadow: 0 4px 14px rgba(20,17,12,0.35); pointer-events: none; z-index: 2; }
  .tip .tr { display: flex; align-items: center; gap: 6px; }
  .tip em { margin-left: auto; font-style: normal; font-variant-numeric: tabular-nums; }
  i { flex: none; display: inline-block; width: 9px; height: 9px; border-radius: 50%; }
  .subj { flex: 1; min-width: 0; }
  ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
  .subj li, .ex { display: grid; grid-template-columns: 150px 1fr 76px; align-items: center; gap: 12px; font-size: 14px; }
  .nm { display: flex; align-items: center; gap: 8px; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .nm em { font-style: normal; color: #E3B341; font-weight: 700; font-size: var(--fs-small); }
  .bar { height: 10px; border-radius: 999px; background: rgba(20,17,12,0.45); overflow: hidden; }
  .bar span { display: block; height: 100%; border-radius: 999px; }
  .v { text-align: right; font-variant-numeric: tabular-nums; color: #E9DCBC; }
  .seg { display: flex; padding: 3px; border-radius: 999px; background: rgba(20,17,12,0.4); }
  .seg button { height: 28px; padding: 0 12px; border: 0; border-radius: 999px; background: transparent; color: #F1E7D2; font: 600 var(--fs-small) Figtree, sans-serif; cursor: pointer; }
  .seg button.on { background: #F1E7D2; color: #1E1A14; }
  .exams { flex: 0 0 648px; }
  .exams .ex { width: 100%; grid-template-columns: 230px 1fr 110px; padding: 4px 6px; margin: -4px -6px; border: 0; border-radius: 10px; background: transparent; color: inherit; font: inherit; font-size: 14px; text-align: left; cursor: pointer; box-sizing: content-box; }
  .exams .ex:hover { background: rgba(241,231,210,0.08); }
  .jars { flex: 1; display: flex; align-items: center; gap: 16px; }
  .jarart { display: flex; gap: 4px; flex: none; }
  .jt { flex: 1; display: flex; flex-direction: column; gap: 4px; }
  .btn { flex: none; height: 42px; padding: 0 18px; border-radius: 999px; border: 0; background: #4F6B3A; color: #F6EEDC; font: 600 var(--fs-body) Figtree, sans-serif; cursor: pointer; box-shadow: 0 3px 0 #2B3B20; }
  .btn:hover { background: #5A7942; }
  button:focus-visible { outline: 3px solid #F2D98A; outline-offset: 2px; }
</style>
