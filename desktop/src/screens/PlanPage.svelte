<script lang="ts">
  // The whole exam plan: the next two weeks at a glance, each exam with its pace and topics, and
  // the hours you have each weekday. Everything here is worked out from your exams and rounds,
  // so it's always up to date: miss a day and it simply spreads over the days left.
  import { store } from "../game/store.svelte";
  import { subjectColor } from "../game/view";
  import { addDays, daysBetween } from "../game/engine";
  import { SIZE_TEXT, HARD_TEXT, estimateGoalMin, type Size, type Hard } from "../game/planner";

  let { onclose, onstorm }: { onclose?: () => void; onstorm?: (id: string) => void } = $props();
  const g = $derived(store.game);
  const set = $derived(store.data.settings);
  const pn = $derived(store.plan);
  const col = (s: string) => subjectColor(s, set.subjects);
  const hm = (m: number) => { m = Math.round(m); return m <= 0 ? "0 min" : m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60}` : ""}` : `${m} min`; };
  const parse = (k: string) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d, 12); };
  const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  // the next 14 days
  const examDays = $derived(new Map((pn?.plan.exams ?? []).map((p) => [addDays(p.finish, 2), pn!.byExam.get(p.id)!])));
  const strip = $derived.by(() => {
    const out = [];
    for (let i = 0; i < 14; i++) {
      const key = addDays(g.today, i);
      const d = pn?.plan.days.find((x) => x.key === key);
      const blocks = i === 0 && pn ? pn.today : d?.blocks ?? [];
      const rounds = blocks.flatMap((b) => Array.from({ length: b.rounds }, (_, j) => ({ c: col(b.subject), done: i === 0 && j < (pn!.today.find((t) => t.examId === b.examId && t.kind === b.kind)?.done ?? 0), s: b.subject })));
      const date = parse(key);
      out.push({ key, i, rounds, off: set.planOff.includes(key), exam: examDays.get(key) ?? null, dow: DOW[(date.getDay() + 6) % 7], n: date.getDate(), min: rounds.length * set.roundMin,
        label: `${date.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}: ` + (blocks.length ? blocks.map((b) => `${b.subject} ${b.rounds} ${b.rounds === 1 ? "round" : "rounds"}`).join(", ") : set.planOff.includes(key) ? "day off" : "nothing planned") });
    }
    return out;
  });
  let picked = $state<string | null>(null);
  const selKey = $derived(picked ?? g.today);
  const selDay = $derived(strip.find((d) => d.key === selKey) ?? strip[0]);
  const selBlocks = $derived(selKey === g.today && pn ? pn.today : pn?.plan.days.find((d) => d.key === selKey)?.blocks ?? []);
  const kindText = (k: string, topics: string[]) => (topics.length ? topics.join(", ") : k === "eve" ? "Quick quiz, then an early night" : k === "mixed" ? "Mixed questions, like a past paper" : k === "fresh" ? "A quick round to keep it fresh" : k === "learn" ? "New material" : "Quiz yourself");
  const studiedToday = $derived((g.days.get(g.today)?.min ?? 0) > 0);
  const maxRounds = $derived(Math.max(4, ...strip.map((s) => s.rounds.length)));
  function toggleOff(key: string) {
    if (key === g.today && (g.days.get(g.today)?.min ?? 0) > 0) return; // you've already studied today
    const off = set.planOff.includes(key) ? set.planOff.filter((k) => k !== key) : [...set.planOff.filter((k) => k >= g.today), key];
    store.setSettings({ planOff: off });
  }

  // the exams
  const rows = $derived((pn?.plan.exams ?? []).map((p) => {
    const e = pn!.byExam.get(p.id)!;
    const live = [...g.exams, ...g.jars].find((x) => x.exam.id === p.id)!;
    const day = addDays(p.finish, 2);
    const left = daysBetween(g.today, day);
    const pace = p.needMin <= 0 ? "Goal reached. A round every other day keeps it fresh." : p.shortMin > 0 ? `${hm(p.shortMin)} won't fit at your hours.` : g.today < p.start ? `Starts ${parse(p.start).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}, about ${hm(p.perDayMin)} a day.` : `On track. About ${hm(p.perDayMin)} a day, done by ${parse(p.finish).toLocaleDateString("en-GB", { weekday: "short", day: "numeric" })}.`;
    return { p, e, live, left, pace, pct: Math.min(100, (100 * live.progress) / e.goalMin) };
  }));
  const CONF = ["Not started", "Shaky", "Okay", "Solid"];
  function cycleTopic(id: string, name: string) {
    const e = store.data.exams.find((x) => x.id === id);
    if (!e?.topics) return;
    store.updateExam(id, { topics: e.topics.map((t) => (t.name === name ? { ...t, conf: ((t.conf + 1) % 4) as 0 | 1 | 2 | 3 } : t)) });
  }
  let editing = $state<string | null>(null), topicText = $state("");
  function addTopics(id: string) {
    const e = store.data.exams.find((x) => x.id === id);
    if (!e) return;
    const add = topicText.split(/[\n,;]+/).map((t) => t.trim()).filter(Boolean).map((name) => ({ name: name.slice(0, 40), conf: 0 as const }));
    store.updateExam(id, { topics: [...(e.topics ?? []), ...add] });
    topicText = "";
  }
  function removeTopic(id: string, name: string) {
    const e = store.data.exams.find((x) => x.id === id);
    if (e?.topics) store.updateExam(id, { topics: e.topics.filter((t) => t.name !== name) });
  }
  function setSize(id: string, size: Size) { const e = store.data.exams.find((x) => x.id === id)!; store.updateExam(id, { size, goalMin: estimateGoalMin(size, e.hard ?? "okay", e.topics?.length ?? 0) }); }
  function setHard(id: string, hard: Hard) { const e = store.data.exams.find((x) => x.id === id)!; store.updateExam(id, { hard, goalMin: estimateGoalMin(e.size ?? "medium", hard, e.topics?.length ?? 0) }); }

  // your week
  const week = $derived(set.planWeek.map((v) => v ?? set.goalMin));
  function step(i: number, by: number) {
    const w = [...set.planWeek];
    const v = Math.min(600, Math.max(0, (w[i] ?? set.goalMin) + by));
    w[i] = v === set.goalMin ? null : v;
    store.setSettings({ planWeek: w });
  }
  function addEveryDay(min: number) { store.setSettings({ planWeek: set.planWeek.map((v) => { const x = v ?? set.goalMin; return x === 0 ? 0 : Math.min(600, x + min); }) }); }
  const lastExam = $derived(rows.length ? rows[rows.length - 1] : null);
  function onkey(e: KeyboardEvent) { if (e.key === "Escape") onclose?.(); }
</script>

<svelte:window onkeydown={onkey} />

<div class="page">
  <header class="top">
    <div>
      <h1>Your exam plan</h1>
      {#if lastExam}<p class="sub">{rows.length} {rows.length === 1 ? "exam" : "exams"} · last one {parse(addDays(lastExam.p.finish, 2)).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}</p>{/if}
    </div>
    <button type="button" class="ghost-btn" onclick={() => onclose?.()}>Back to Home</button>
  </header>

  {#if !pn}
    <section class="panel empty"><p>Add an exam or test from Home's calendar and your plan appears here.</p></section>
  {:else}
    {#if pn.plan.shortMin > 0}
      <section class="short" role="status">
        {#if pn.plan.extraPerDayMin <= 60}
          <p><strong>This doesn't all fit.</strong> {hm(pn.plan.shortMin)} of revision won't fit in the hours you have. About {hm(pn.plan.extraPerDayMin)} more a day would cover it.</p>
          <button type="button" class="chip-btn" onclick={() => addEveryDay(pn!.plan.extraPerDayMin)}>Add {hm(pn.plan.extraPerDayMin)} a day</button>
        {:else}
          <p><strong>This is more than the days can hold.</strong> {hm(pn.plan.shortMin)} won't fit, and it would take {hm(pn.plan.extraPerDayMin)} more every day. Your nearest exams come first. Lower the amount on the ones that matter less, or mark topics you already know as Solid.</p>
        {/if}
      </section>
    {/if}

    <section class="panel two" aria-label="The next two weeks">
      <div class="th"><h2>Next two weeks</h2><span class="hint">Pick a day to see what's planned.</span></div>
      <div class="cols" style="--max: {maxRounds}">
        {#each strip as d (d.key)}
          <button type="button" class="col" class:today={d.i === 0} class:off={d.off} class:sel={d.key === selKey} aria-pressed={d.key === selKey} aria-label={d.label} onclick={() => (picked = d.key)}>
            <span class="stack">
              {#if d.off}<span class="offt">Off</span>{/if}
              {#each d.rounds as r}<i class:done={r.done} style="--c: {r.c}"></i>{/each}
            </span>
            <span class="tot">{d.min ? hm(d.min) : d.off ? "" : "–"}</span>
            <span class="dow">{d.i === 0 ? "Today" : d.dow}</span>
            <span class="num">{d.n}</span>
            {#if d.exam}<span class="exm" style="--c: {col(d.exam.subject)}"><svg viewBox="0 0 20 14" width="18" height="13" aria-hidden="true"><path d="M5 12h10a4 4 0 0 0 0-8 5 5 0 0 0-9.5 1A3.5 3.5 0 0 0 5 12Z"></path></svg>{d.exam.subject.split(" ")[0]}</span>{:else}<span class="exm none"></span>{/if}
          </button>
        {/each}
      </div>
      <ul class="key">{#each rows as r}<li><i style="background: {col(r.e.subject)}"></i>{r.e.subject}</li>{/each}</ul>

      <div class="dayd" aria-live="polite">
        <div class="ddh">
          <h3>{selDay.i === 0 ? "Today" : parse(selDay.key).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}{selDay.min ? `, ${hm(selDay.min)}` : ""}</h3>
          {#if !(selDay.i === 0 && studiedToday)}
            <button type="button" class="ghost-btn sm" onclick={() => toggleOff(selDay.key)}>{selDay.off ? "Study this day after all" : "Take this day off"}</button>
          {/if}
        </div>
        {#if selDay.exam}<p class="exday"><i style="background: {col(selDay.exam.subject)}"></i>{selDay.exam.title || selDay.exam.subject} is this day. Good luck!</p>{/if}
        {#if selDay.off}
          <p class="muted">Day off. Its rounds are spread over the other days.</p>
        {:else if selBlocks.length}
          <ul class="dl">
            {#each selBlocks as b (b.examId + b.kind)}
              <li><i style="background: {col(b.subject)}"></i><span class="ds">{b.subject}</span><span class="dk">{kindText(b.kind, b.topics)}</span><span class="dr">{b.rounds} {b.rounds === 1 ? "round" : "rounds"}</span></li>
            {/each}
          </ul>
        {:else}
          <p class="muted">Nothing planned this day.</p>
        {/if}
      </div>
    </section>

    <div class="lower">
      <section class="panel exams" aria-label="Your exams">
        <h2>Exams</h2>
        {#each rows as r (r.e.id)}
          <article class="ex">
            <div class="exh">
              <i class="dot" style="background: {col(r.e.subject)}"></i>
              <button type="button" class="ext" onclick={() => onstorm?.(r.e.id)}>{r.e.title || r.e.subject}</button>
              <span class="when">{r.left === 1 ? "Tomorrow" : `in ${r.left} days`}</span>
            </div>
            <div class="bar" aria-label="{hm(r.live.progress)} of {hm(r.e.goalMin)} revised"><span style="width: {r.pct}%; background: {col(r.e.subject)}"></span></div>
            <p class="pace" class:bad={r.p.shortMin > 0}>{hm(r.live.progress)} of {hm(r.e.goalMin)}. {r.pace}</p>
            <div class="knobs">
              <label>Amount<select value={r.e.size ?? "medium"} onchange={(ev) => setSize(r.e.id, ev.currentTarget.value as Size)}>{#each ["small", "medium", "large", "huge"] as const as k}<option value={k}>{SIZE_TEXT[k]}</option>{/each}</select></label>
              <label>Difficulty<select value={r.e.hard ?? "okay"} onchange={(ev) => setHard(r.e.id, ev.currentTarget.value as Hard)}>{#each ["easy", "okay", "hard"] as const as k}<option value={k}>{HARD_TEXT[k]}</option>{/each}</select></label>
            </div>
            {#if r.e.topics?.length}
              <p class="thint">Topics. Click one to say how sure you feel: Shaky ones come back sooner.</p>
              <ul class="topics">
                {#each r.e.topics as t (t.name)}<li class="tpw"><button type="button" class="tp c{t.conf}" onclick={() => cycleTopic(r.e.id, t.name)} aria-label="{t.name}: {CONF[t.conf]}. Click to change">{t.name}<span>{CONF[t.conf]}</span></button>{#if editing === r.e.id}<button type="button" class="tx" aria-label="Remove {t.name}" onclick={() => removeTopic(r.e.id, t.name)}>×</button>{/if}</li>{/each}
              </ul>
            {/if}
            {#if editing === r.e.id}
              <form class="tadd" onsubmit={(ev) => { ev.preventDefault(); addTopics(r.e.id); }}>
                <input bind:value={topicText} maxlength="400" placeholder="Add topics, split with commas" aria-label="Add topics to {r.e.title || r.e.subject}" />
                <button type="submit" class="chip-btn sm">Add</button>
                <button type="button" class="ghost-btn sm" onclick={() => { editing = null; topicText = ""; }}>Done</button>
              </form>
            {:else}
              <button type="button" class="link" onclick={() => { editing = r.e.id; topicText = ""; }}>{r.e.topics?.length ? "Edit topics" : "+ Add topics (optional)"}</button>
            {/if}
          </article>
        {/each}
      </section>

      <section class="panel wk" aria-label="Your week">
        <h2>Your week</h2>
        <p class="hint">Time for study each day. Days you don't change use your {hm(set.goalMin)} daily goal.</p>
        <ul>
          {#each DOW as d, i}
            <li>
              <span class="wd">{d}</span>
              <button type="button" class="stp" aria-label="Less on {d}" onclick={() => step(i, -30)} disabled={week[i] <= 0}>−</button>
              <span class="wv" class:zero={week[i] === 0}>{week[i] === 0 ? "Off" : hm(week[i])}</span>
              <button type="button" class="stp" aria-label="More on {d}" onclick={() => step(i, 30)} disabled={week[i] >= 600}>+</button>
            </li>
          {/each}
        </ul>
      </section>
    </div>
  {/if}
</div>

<style>
  .page { position: absolute; inset: 78px 0 0 0; overflow-y: auto; padding: 14px 48px 32px; border-radius: 22px 22px 0 0; display: flex; flex-direction: column; gap: 14px; color: var(--ink-on-panel); background: rgba(22, 24, 18, 0.3); backdrop-filter: blur(16px) saturate(1.1); -webkit-backdrop-filter: blur(16px) saturate(1.1); }
  .top { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; color: #1e1a14; }
  h1 { margin: 0; font: 600 var(--fs-display) var(--font-display); font-variation-settings: "SOFT" 100; color: var(--ink-on-panel); text-shadow: 0 1px 12px rgba(0, 0, 0, 0.35); }
  .sub { margin: 2px 0 0; font-size: var(--fs-body); color: var(--ink-on-panel); text-shadow: 0 1px 8px rgba(0, 0, 0, 0.4); }
  .top .ghost-btn { background: var(--paper-panel); }
  h2 { margin: 0; font: 600 var(--fs-lead) var(--font-display); font-variation-settings: "SOFT" 100; }
  .panel { padding: 16px 18px; }
  .empty p { margin: 0; }
  .hint { font-size: var(--fs-small); color: var(--ink-soft); }
  .short { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 12px 18px; border-radius: var(--r-card); background: rgba(60, 40, 18, 0.82); border: 1px solid rgba(242, 195, 138, 0.4); }
  .short p { margin: 0; font-size: var(--fs-body); color: #f6dcb4; }

  .th { display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 10px; }
  .cols { display: grid; grid-template-columns: repeat(14, 1fr); gap: 6px; }
  .col { position: relative; display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 8px 0 6px; border: 0; border-radius: 12px; background: rgba(244, 236, 218, 0.05); color: var(--ink-on-panel); cursor: pointer; font: var(--fs-small) var(--font-body); }
  .col:hover { background: var(--hover-on-panel); }
  .col.today { box-shadow: inset 0 0 0 2px #f4ead6; }
  .col.off { background: repeating-linear-gradient(135deg, rgba(244, 236, 218, 0.05) 0 6px, transparent 6px 12px); }
  .stack { height: calc(var(--max) * 15px); display: flex; flex-direction: column-reverse; align-items: center; gap: 3px; position: relative; }
  .stack i { width: 30px; height: 12px; border-radius: 4px; background: var(--c); opacity: 0.92; }
  .stack i.done { position: relative; }
  .stack i.done::after { content: ""; position: absolute; left: 11px; top: 1px; width: 5px; height: 8px; border: solid #fff; border-width: 0 2px 2px 0; transform: rotate(45deg); }
  .offt { position: absolute; bottom: 0; font-size: var(--fs-small); color: var(--ink-soft); }
  .tot { font-size: var(--fs-small); color: var(--ink-soft); font-variant-numeric: tabular-nums; height: 15px; margin-top: 4px; }
  .dow { font-size: var(--fs-small); font-weight: 700; color: var(--ink-soft); }
  .num { font: 600 var(--fs-body) var(--font-body); font-variant-numeric: tabular-nums; }
  .exm { display: flex; align-items: center; gap: 3px; height: 18px; margin-top: 3px; padding: 0 6px; border-radius: 999px; background: color-mix(in srgb, var(--c) 30%, transparent); font-size: var(--fs-small); font-weight: 700; max-width: 100%; overflow: hidden; }
  .exm.none { background: none; }
  .exm svg { flex: none; fill: #e9e4da; }
  .col.sel { background: rgba(244, 236, 218, 0.16); }
  .dayd { margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--paper-edge); display: flex; flex-direction: column; gap: 8px; }
  .ddh { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
  h3 { margin: 0; font: 600 var(--fs-body) var(--font-body); }
  .sm { height: 32px; font-size: var(--fs-small); padding: 0 12px; }
  .exday { margin: 0; display: flex; align-items: center; gap: 8px; font-weight: 600; color: #f3d58a; }
  .exday i, .dl i { width: 9px; height: 9px; border-radius: 50%; flex: none; }
  .muted { margin: 0; color: var(--ink-soft); font-size: var(--fs-body); }
  .dl { margin: 0; padding: 0; list-style: none; display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 6px 14px; }
  .dl li { display: flex; align-items: center; gap: 8px; padding: 6px 10px; border-radius: 10px; background: rgba(244, 236, 218, 0.07); font-size: var(--fs-body); }
  .ds { font-weight: 600; }
  .dk { flex: 1; min-width: 0; color: var(--ink-soft); font-size: var(--fs-small); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .dr { color: var(--ink-soft); font-size: var(--fs-small); font-variant-numeric: tabular-nums; }
  .thint { margin: 0; font-size: var(--fs-small); color: var(--ink-soft); }
  .tpw { display: inline-flex; align-items: center; gap: 2px; }
  .tx { width: 22px; height: 22px; border: 0; border-radius: 50%; background: rgba(244, 236, 218, 0.12); color: var(--ink-on-panel); cursor: pointer; font-size: var(--fs-body); line-height: 1; }
  .tadd { display: flex; gap: 6px; }
  .tadd input { flex: 1; height: 32px; padding: 0 10px; border-radius: 9px; border: 1px solid var(--paper-edge); background: rgba(12, 10, 8, 0.3); color: var(--ink-on-panel); font: var(--fs-body) var(--font-body); color-scheme: dark; }
  .link { align-self: flex-start; padding: 0; border: 0; background: none; color: var(--ink-on-panel); font: 600 var(--fs-small) var(--font-body); text-decoration: underline; text-underline-offset: 3px; text-decoration-color: rgba(244, 236, 218, 0.4); cursor: pointer; }
  .key { margin: 10px 0 0; padding: 0; list-style: none; display: flex; gap: 14px; font-size: var(--fs-small); color: var(--ink-soft); }
  .key i { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-right: 6px; }

  .lower { display: grid; grid-template-columns: 1fr 300px; gap: 14px; align-items: start; }
  .exams { display: flex; flex-direction: column; gap: 10px; }
  .ex { display: flex; flex-direction: column; gap: 7px; padding: 12px 0 2px; border-top: 1px solid var(--paper-edge); }
  .exh { display: flex; align-items: center; gap: 8px; }
  .dot { width: 9px; height: 9px; border-radius: 50%; }
  .ext { flex: 1; text-align: left; padding: 0; border: 0; background: none; color: var(--ink-on-panel); font: 600 var(--fs-body) var(--font-body); cursor: pointer; }
  .ext:hover { text-decoration: underline; text-underline-offset: 3px; }
  .when { font-size: var(--fs-small); color: var(--ink-soft); }
  .bar { height: 6px; border-radius: 999px; background: rgba(244, 236, 218, 0.12); overflow: hidden; }
  .bar span { display: block; height: 100%; border-radius: 999px; }
  .pace { margin: 0; font-size: var(--fs-small); color: var(--ink-soft); }
  .pace.bad { color: #f2c38a; }
  .knobs { display: flex; gap: 12px; flex-wrap: wrap; }
  .knobs label { display: flex; align-items: center; gap: 6px; font: 600 var(--fs-small) var(--font-body); color: var(--ink-soft); }
  .knobs select { height: 30px; padding: 0 6px; border-radius: 9px; border: 1px solid var(--paper-edge); background: rgba(12, 10, 8, 0.3); color: var(--ink-on-panel); font: var(--fs-small) var(--font-body); color-scheme: dark; }
  .topics { margin: 0; padding: 0; list-style: none; display: flex; flex-wrap: wrap; gap: 6px; }
  .tp { display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 10px; border-radius: 999px; border: 1px solid var(--paper-edge); background: transparent; color: var(--ink-on-panel); font: 600 var(--fs-small) var(--font-body); cursor: pointer; }
  .tp span { font-weight: 500; font-size: var(--fs-small); color: var(--ink-soft); }
  .tp.c1 { border-color: rgba(242, 160, 120, 0.7); }
  .tp.c2 { border-color: rgba(227, 179, 65, 0.7); }
  .tp.c3 { border-color: rgba(157, 187, 106, 0.85); background: rgba(157, 187, 106, 0.14); }

  .wk ul { margin: 8px 0 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 4px; }
  .wk li { display: grid; grid-template-columns: 44px 30px 1fr 30px; align-items: center; gap: 6px; }
  .wd { font-weight: 600; font-size: var(--fs-body); }
  .wv { text-align: center; font-variant-numeric: tabular-nums; font-size: var(--fs-body); }
  .wv.zero { color: var(--ink-soft); }
  .stp { width: 30px; height: 30px; border-radius: 999px; border: 1px solid var(--paper-edge); background: transparent; color: var(--ink-on-panel); font: 600 var(--fs-body) var(--font-body); cursor: pointer; }
  .stp:hover:not(:disabled) { background: var(--hover-on-panel); }
  .stp:disabled { opacity: 0.35; cursor: default; }
  button:focus-visible, select:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
</style>
