<script lang="ts">
  // Days away, marked before you go: the weekly streak sleeps through them and the plan leaves them free.
  // The engine says no when they can't be (a holiday already there, more than fits in a year), and its
  // reason is shown as it is.
  import { onMount, tick } from "svelte";
  import { store } from "../../game/store.svelte";
  import { addDays, daysBetween, weekKey } from "../../game/engine";
  import { T } from "../../game/tuning";
  import DateBox from "../../ui/DateBox.svelte";
  import { examsByDay, onDay, onHoliday } from "./words";

  let { focus = false }: { /** Opened to plan a holiday, so start here. */ focus?: boolean } = $props();
  const g = $derived(store.game);
  const tomorrow = $derived(addDays(g.today, 1));
  const list = $derived(g.away.filter((h) => h.to >= g.today));
  const marks = $derived(new Map([...examsByDay(store.data.exams)].map(([k, es]) => [k, es.map(onDay).join(", ")])));

  let from = $state(""), to = $state("");
  let why = $state(""), said = $state("");
  let panel: HTMLElement;
  // after the page itself has taken the focus
  onMount(() => { if (focus) tick().then(() => { panel.scrollIntoView({ block: "center" }); panel.querySelector<HTMLElement>("#hol-from")?.focus({ preventScroll: true }); }); });

  const day = (k: string, o: Intl.DateTimeFormatOptions = {}) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d, 12).toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(k.slice(0, 4) === g.today.slice(0, 4) ? {} : { year: "numeric" }), ...o }); };
  const span = (h: { from: string; to: string }) => (h.from === h.to ? day(h.from, { weekday: "short" }) : `${day(h.from, h.from.slice(0, 4) === h.to.slice(0, 4) ? { year: undefined } : {})} to ${day(h.to)}`);
  const length = (h: { from: string; to: string }) => { const n = daysBetween(h.from, h.to) + 1; return `${n} ${n === 1 ? "day" : "days"}`; };
  /** Is some week mostly away, so that the streak sleeps? A weekend off doesn't do that. */
  function sleeps(h: { from: string; to: string }) {
    for (let w = weekKey(h.from); w <= h.to; w = addDays(w, 7)) if ([0, 1, 2, 3, 4, 5, 6].filter((i) => onHoliday(g, addDays(w, i))).length >= T.holidayWeekDays) return true;
    return false;
  }
  function pickFrom(k: string) { from = k; why = ""; if (to && to < k) to = k; }
  function add() {
    said = "";
    if (!from || !to) { why = "Pick the first and the last day."; return; }
    const no = store.choose("holiday", { from, to });
    if (no) { why = `${no.charAt(0).toUpperCase()}${no.slice(1).replace(/\.$/, "")}.`; return; }
    store.replan(); // those days' rounds move to the ones around them
    said = sleeps({ from, to }) ? "Holiday added." : `Holiday added. It's a short one, so ${T.weekStreakDays} study days that week still keep your streak.`;
    from = to = why = "";
  }
  async function end(h: { from: string; to: string }) {
    const away = h.from <= g.today;
    if (store.choose("holidayEnd", { from: h.from })) return;
    store.replan();
    why = ""; said = away ? "Welcome back." : "Holiday cancelled.";
    await tick();
    panel.querySelector<HTMLElement>("li button, #hol-from")?.focus();
  }
</script>

<section class="panel" aria-labelledby="hol-h" bind:this={panel}>
  <h2 id="hol-h">Going away?</h2>
  <p>Your streak sleeps and the plan leaves those days free. Mark it before you go: it can't be added afterwards.</p>
  {#if list.length}
    <ul>
      {#each list as h (h.from)}
        {@const now = h.from <= g.today}
        <li><span><b>{now ? `Away until ${day(h.to)}` : span(h)}</b><span class="n">{length(h)}{now ? " in all" : ""}</span></span>
          <button type="button" class="ghost-btn" aria-label={now ? "I'm back" : `Cancel the holiday ${span(h)}`} onclick={() => end(h)}>{now ? "I'm back" : "Cancel"}</button></li>
      {/each}
    </ul>
  {/if}
  <div class="two">
    <div class="f"><label for="hol-from">First day</label><DateBox id="hol-from" value={from} min={tomorrow} max={addDays(g.today, 366)} today={g.today} {marks} onpick={pickFrom} /></div>
    <div class="f"><label for="hol-to">Last day</label><DateBox id="hol-to" value={to} min={from || tomorrow} max={addDays(from || g.today, 366)} today={g.today} {marks} onpick={(k) => { to = k; why = ""; }} /></div>
  </div>
  {#if why}<p class="why" role="alert">{why}</p>{/if}
  <div class="end"><button type="button" class="chip-btn" onclick={add}>Add holiday</button><span role="status">{said}</span></div>
</section>

<style>
  section { display: flex; flex-direction: column; gap: 10px; padding: 16px 18px; }
  h2 { margin: 0; font: 600 var(--fs-lead) var(--font-display); font-variation-settings: "SOFT" 100; }
  p { margin: 0; font-size: var(--fs-small); line-height: 1.45; color: var(--ink-soft); }
  .two { display: flex; flex-wrap: wrap; gap: 10px; }
  .f { flex: 1 1 148px; display: flex; flex-direction: column; gap: 5px; }
  label { font: 600 var(--fs-small) var(--font-body); color: var(--ink-soft); }
  ul { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 6px; }
  li { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 8px 8px 8px 12px; border-radius: 12px; background: rgba(244, 236, 218, 0.07); }
  li > span { display: flex; flex-direction: column; min-width: 0; }
  b { font-size: var(--fs-body); font-weight: 600; }
  .n { font-size: var(--fs-small); color: var(--ink-soft); }
  li .ghost-btn { flex: none; height: 32px; padding: 0 12px; font-size: var(--fs-small); }
  .why { color: var(--warn-ink); }
  .end { display: flex; align-items: center; gap: 12px; font-size: var(--fs-small); color: var(--ink-soft); }
  .end .chip-btn { flex: none; height: 36px; }
</style>
