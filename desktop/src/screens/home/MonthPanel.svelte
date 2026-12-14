<script lang="ts">
  // Home's left column: today at a glance, the whole month (shaded by how long you studied, a
  // gold dot on exam days), the day you pick, and what's coming up.
  import { store } from "../../game/store.svelte";
  import { subjectColor, dayKeyOfDate, hm } from "../../game/view";
  import { T } from "../../game/tuning";

  let { onstorm }: { onstorm?: (id: string) => void } = $props();

  const g = $derived(store.game);
  const set = $derived(store.data.settings);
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
    const out: ({ blank: true } | { blank: false; key: string; d: number; lv: number; fut: boolean; ex: boolean; label: string })[] = [];
    for (let i = 0; i < lead; i++) out.push({ blank: true });
    for (let d = 1; d <= n; d++) {
      const key = `${yr}-${pad(mo + 1)}-${pad(d)}`, rec = g.days.get(key), mins = rec?.min ?? 0, ex = examByKey[key];
      const fut = key > g.today;
      out.push({ blank: false, key, d, lv: level(mins), fut, ex: !!ex,
        label: new Date(yr, mo, d).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }) + ", " + (mins ? fmt(mins) + " studied" : fut ? "not yet" : "no study") + (ex ? ", " + (ex.title || ex.subject) : "") });
    }
    return out;
  });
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

  // coming up
  const upcoming = $derived(g.exams.slice(0, 2));
  let adding = $state(false);
  let exName = $state(""), exDate = $state(""), exErr = $state(""), exSubj = $state(""), exTouched = $state(false);
  // an exam needs a real subject: General rounds never count towards a storm
  const realSubjects = $derived(set.subjects.filter((s) => s.toLowerCase() !== "general"));
  /** The subject a name points at ("Maths exam" gives Maths), else the one you study now. */
  function guessSubject(name: string): string {
    const n = name.toLowerCase();
    const hit = realSubjects.find((s) => n.includes(s.toLowerCase()) || n.split(/\W+/).some((w) => w.length > 3 && s.toLowerCase().startsWith(w)));
    if (hit) return hit;
    return realSubjects.includes(set.subject) ? set.subject : realSubjects[0] ?? "";
  }
  $effect(() => { if (adding && !exTouched) exSubj = guessSubject(exName); });
  function addExam(e: SubmitEvent) {
    e.preventDefault();
    const name = exName.trim().slice(0, 60);
    const subj = exSubj.trim().slice(0, 40);
    if (!name || !/^\d{4}-\d{2}-\d{2}$/.test(exDate) || exDate < g.today) { exErr = "Give it a name and a date from today on."; return; }
    if (!subj || subj.toLowerCase() === "general") { exErr = "Pick the subject you'll revise for it."; return; }
    if (!set.subjects.includes(subj)) store.setSettings({ subjects: [...set.subjects, subj].slice(0, 20) });
    const [y, m, d] = exDate.split("-").map(Number);
    const isTest = /test|quiz/i.test(name);
    store.addExam({ title: name, subject: subj, kind: isTest ? "test" : "exam", date: new Date(y, m - 1, d).getTime(), goalMin: isTest ? T.defaultGoalMin.test : T.defaultGoalMin.exam });
    exName = ""; exDate = ""; exSubj = ""; exTouched = false; adding = false; exErr = "";
  }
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
      <button type="button" aria-label="Previous month" onclick={() => (off = Math.max(-12, off - 1))}><svg viewBox="0 0 24 24" width="16" height="16"><path d="M15 5l-7 7 7 7"></path></svg></button>
      <button type="button" aria-label="Next month" onclick={() => (off = Math.min(12, off + 1))}><svg viewBox="0 0 24 24" width="16" height="16"><path d="M9 5l7 7-7 7"></path></svg></button>
    </div>
  </div>
  <div class="grid" role="grid" aria-label={monthName}>
    {#each ["M", "T", "W", "T", "F", "S", "S"] as l}<span class="wd" aria-hidden="true">{l}</span>{/each}
    {#each cells as c}
      {#if c.blank}<span></span>
      {:else}<button type="button" class="day lv{c.lv}" class:fut={c.fut} class:today={c.key === g.today} class:sel={c.key === sel && picked} aria-label={c.label} aria-pressed={c.key === sel}
        onclick={() => (picked = picked === c.key ? null : c.key)}>{c.d}{#if c.ex}<i class="ex"></i>{/if}</button>{/if}
    {/each}
  </div>
  <p class="mtot">{monthTotal.m ? `${fmt(monthTotal.m)} this month, over ${monthTotal.days} ${monthTotal.days === 1 ? "day" : "days"}` : "Nothing logged this month yet"}</p>

  <div class="selday">
    <span class="lbl">{selTitle}{selRec ? `, ${fmt(selRec.min)}` : ""}</span>
    {#if selParts.length}
      <div class="parts" aria-hidden="true">{#each selParts as p}<span style="width: {p.pct}%; background: {p.c}"></span>{/each}</div>
      <ul class="legend">{#each selParts.slice(0, 3) as p}<li><i style="background: {p.c}"></i>{p.n} <span>{hm(p.m)}</span></li>{/each}</ul>
    {:else}
      {#if selExam && sel >= g.today}
        <button type="button" class="exam" onclick={() => onstorm?.(selExam.id)}><i style="background: {subjectColor(selExam.subject, set.subjects)}"></i><span class="en">{selExam.title || selExam.subject}</span><span class="when">Open</span></button>
      {:else}
        <span class="note">{selExam ? `${selExam.title || selExam.subject} was on this day.` : sel > g.today ? "Nothing planned yet." : sel === g.today ? "Your first round shows up here." : "No study this day."}</span>
      {/if}
    {/if}
  </div>

  <div class="coming">
    <span class="lbl">Coming up</span>
    {#each upcoming as x (x.exam.id)}
      <button type="button" class="exam" onclick={() => onstorm?.(x.exam.id)} aria-label="Open the {x.exam.title || x.exam.subject} storm">
        <i style="background: {subjectColor(x.exam.subject, set.subjects)}"></i>
        <span class="en">{x.exam.title || x.exam.subject}</span>
        <span class="when">{x.daysLeft === 0 ? "Today" : x.daysLeft === 1 ? "Tomorrow" : `in ${x.daysLeft} days`}</span>
      </button>
    {/each}
    {#if adding}
      <form class="add" onsubmit={addExam}>
        <input bind:value={exName} maxlength="60" placeholder="Maths exam" aria-label="Exam or test name" />
        <input type="date" bind:value={exDate} min={g.today} aria-label="Date" />
        {#if realSubjects.length}
          <select bind:value={exSubj} onchange={() => (exTouched = true)} aria-label="Subject to revise">
            {#each realSubjects as s}<option value={s}>{s}</option>{/each}
          </select>
        {:else}
          <input bind:value={exSubj} oninput={() => (exTouched = true)} maxlength="40" placeholder="Subject, like Maths" aria-label="Subject to revise" />
        {/if}
        <span class="hint">Rounds of {exSubj || "this subject"} count towards it.</span>
        <div class="addrow"><button type="submit" class="chip-btn">Add</button><button type="button" class="ghost-btn" onclick={() => { adding = false; exErr = ""; exTouched = false; }}>Cancel</button></div>
        {#if exErr}<span class="err" role="alert">{exErr}</span>{/if}
      </form>
    {:else}
      <button type="button" class="addbtn" onclick={() => (adding = true)}>+ Add an exam or test</button>
    {/if}
  </div>
</section>

<style>
  .mp { display: flex; flex-direction: column; gap: 10px; padding: 16px 18px 14px; }
  header { display: flex; gap: 12px; align-items: center; padding-bottom: 10px; border-bottom: 1px solid var(--paper-edge); }
  .tday { display: flex; flex-direction: column; gap: 1px; }
  .big { font-size: 18px; font-weight: 700; font-variant-numeric: tabular-nums; }
  .of { font-weight: 500; color: var(--ink-soft); font-size: 15px; }
  .small { font-size: 13px; color: var(--ink-soft); }
  .mhead { display: flex; align-items: center; justify-content: space-between; }
  h2 { margin: 0; font: 600 18px var(--font-display); font-variation-settings: "SOFT" 100; }
  .arrows { display: flex; gap: 2px; }
  .arrows button { width: 30px; height: 30px; display: grid; place-items: center; border: 0; border-radius: 999px; background: transparent; color: var(--ink-on-panel); cursor: pointer; }
  .arrows button:hover { background: var(--hover-on-panel); }
  .arrows svg { fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
  .grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 3px; }
  .wd { text-align: center; font-size: 11px; font-weight: 700; color: var(--ink-soft); padding-bottom: 2px; }
  .day { position: relative; height: 30px; border: 0; border-radius: 8px; background: transparent; color: var(--ink-on-panel); font: 500 13px var(--font-body); font-variant-numeric: tabular-nums; cursor: pointer; padding: 0; }
  .day:hover { box-shadow: inset 0 0 0 1.5px rgba(244, 236, 218, 0.4); }
  .lv1 { background: rgba(157, 187, 106, 0.18); }
  .lv2 { background: rgba(157, 187, 106, 0.34); }
  .lv3 { background: #7f9f52; color: #14110c; }
  .lv4 { background: #a9c777; color: #14110c; }
  .fut { color: rgba(244, 236, 218, 0.45); }
  .day.today { font-weight: 800; box-shadow: inset 0 0 0 2px #f4ead6; }
  .sel { box-shadow: inset 0 0 0 2px #e3b341; }
  .ex { position: absolute; right: 3px; top: 3px; width: 6px; height: 6px; border-radius: 50%; background: #e3b341; }
  .day:focus-visible, .arrows button:focus-visible, .exam:focus-visible, .addbtn:focus-visible { outline: 3px solid var(--focus); outline-offset: 1px; }
  .mtot { margin: 0; font-size: 12.5px; color: var(--ink-soft); }
  .selday, .coming { display: flex; flex-direction: column; gap: 6px; padding-top: 10px; border-top: 1px solid var(--paper-edge); }
  .lbl { font-size: 12px; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; color: var(--ink-soft); }
  .parts { display: flex; height: 8px; border-radius: 999px; overflow: hidden; gap: 2px; }
  .parts span { height: 100%; }
  .legend { margin: 0; padding: 0; list-style: none; display: flex; flex-wrap: wrap; gap: 4px 12px; font-size: 13px; }
  .legend i, .exam i { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-right: 6px; }
  .legend span { color: var(--ink-soft); }
  .note { font-size: 13px; color: var(--ink-soft); }
  .exam { display: flex; align-items: center; gap: 0; width: 100%; padding: 6px 8px; border: 0; border-radius: 10px; background: rgba(244, 236, 218, 0.07); color: var(--ink-on-panel); font: 600 14px var(--font-body); cursor: pointer; text-align: left; }
  .exam:hover { background: var(--hover-on-panel); }
  .en { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .when { font-size: 12.5px; font-weight: 500; color: var(--ink-soft); }
  .addbtn { align-self: flex-start; padding: 4px 0; border: 0; background: none; color: var(--ink-on-panel); font: 600 13.5px var(--font-body); text-decoration: underline; text-underline-offset: 3px; text-decoration-color: rgba(244, 236, 218, 0.4); cursor: pointer; }
  .add { display: flex; flex-direction: column; gap: 6px; }
  .hint { font-size: 12.5px; color: var(--ink-soft); }
  .add select { height: 34px; padding: 0 8px; border-radius: 10px; border: 1px solid var(--paper-edge); background: rgba(12, 10, 8, 0.3); color: var(--ink-on-panel); font: 14px var(--font-body); color-scheme: dark; }
  .add input { height: 34px; padding: 0 10px; border-radius: 10px; border: 1px solid var(--paper-edge); background: rgba(12, 10, 8, 0.3); color: var(--ink-on-panel); font: 14px var(--font-body); color-scheme: dark; }
  .addrow { display: flex; gap: 6px; }
  .addrow .chip-btn, .addrow .ghost-btn { height: 34px; }
  .err { font-size: 12.5px; color: #f2b8a8; }
</style>
