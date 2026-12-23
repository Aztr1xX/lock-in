<script lang="ts">
  // The app's own date box: a button with the date in words, and a month to pick from. Days before `min`
  // (or after `max`) can't be picked. Arrow keys walk the days, Page Up and Page Down the months, as on Home's calendar.
  // Name it with a <label for={id}>.
  import { tick } from "svelte";
  import { addDays } from "../game/engine";
  import { dropdown } from "./popover";

  let { id, value, min, max, today = "", marks, onpick }:
    { id: string; /** "2026-12-23", or "" for none yet */ value: string; min: string; /** Three years on if left out: plenty for an exam. */ max?: string; today?: string; /** Days that already have something on them, and what. */ marks?: Map<string, string>; onpick: (key: string) => void } = $props();
  const pad = (n: number) => String(n).padStart(2, "0");
  const keyOf = (y: number, m: number, d: number) => { const t = new Date(y, m, d, 12); return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`; };
  const parts = (k: string) => { const [y, m, d] = k.split("-").map(Number); return { y, m: m - 1, d }; };
  const say = (k: string, o: Intl.DateTimeFormatOptions) => { const p = parts(k); return new Date(p.y, p.m, p.d, 12).toLocaleDateString("en-GB", o); };

  let open = $state(false);
  let at = $state(""); // the day the keyboard is on; its month is the one shown
  let root: HTMLElement;
  let box: HTMLButtonElement;
  let grid = $state<HTMLElement>();
  const text = $derived(value ? say(value, { weekday: "short", day: "numeric", month: "short", ...(parts(value).y === parts(min).y ? {} : { year: "numeric" }) }) : "Pick a date");
  const month = $derived(at ? at.slice(0, 7) : "");
  const cells = $derived.by(() => {
    if (!month) return [];
    const { y, m } = parts(`${month}-01`), lead = (new Date(y, m, 1).getDay() + 6) % 7, n = new Date(y, m + 1, 0).getDate();
    return [...Array.from({ length: lead }, () => null), ...Array.from({ length: n }, (_, i) => keyOf(y, m, i + 1))];
  });
  const far = $derived(max ?? keyOf(parts(min).y + 3, parts(min).m, parts(min).d));
  const inside = (k: string) => (k < min ? min : k > far ? far : k);

  async function toDay() { await tick(); grid?.querySelector<HTMLElement>('[tabindex="0"]')?.focus({ preventScroll: true }); }
  function show() { at = inside(value || min); open = true; toDay(); }
  function shut() { open = false; box.focus(); }
  function pick(k: string) { onpick(k); shut(); }
  /** The same day of another month, or that month's last day. */
  const turned = (by: number) => { const p = parts(at); return inside(keyOf(p.y, p.m + by, Math.min(p.d, new Date(p.y, p.m + by + 1, 0).getDate()))); };
  function onkeydown(e: KeyboardEvent) {
    if (e.key === "Escape") { e.preventDefault(); shut(); return; }
    if (!(e.target as HTMLElement).closest(".day") || e.ctrlKey || e.altKey || e.metaKey) return;
    const p = parts(at), wd = (new Date(p.y, p.m, p.d, 12).getDay() + 6) % 7;
    const to: Record<string, () => string> = { ArrowLeft: () => addDays(at, -1), ArrowRight: () => addDays(at, 1), ArrowUp: () => addDays(at, -7), ArrowDown: () => addDays(at, 7), Home: () => addDays(at, -wd), End: () => addDays(at, 6 - wd), PageUp: () => turned(-1), PageDown: () => turned(1) };
    if (!to[e.key]) return;
    e.preventDefault();
    at = inside(to[e.key]());
    toDay();
  }
  function onfocusout(e: FocusEvent) { if (open && e.relatedTarget && !root.contains(e.relatedTarget as Node)) open = false; }
</script>

<svelte:window onpointerdown={(e) => { if (open && !root.contains(e.target as Node)) open = false; }} />
<span class="date" bind:this={root} {onfocusout}>
  <button type="button" {id} class="box" class:none={!value} bind:this={box} aria-haspopup="dialog" aria-expanded={open} aria-describedby="{id}-v" onclick={() => (open ? shut() : show())}>
    <span class="v" id="{id}-v">{text}</span>
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><rect x="2" y="3.5" width="12" height="10.5" rx="2.5"></rect><path d="M2 7h12M5.5 1.8v3M10.5 1.8v3"></path></svg>
  </button>
  {#if open}
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <div class="pop" role="dialog" aria-label="Pick a date" tabindex="-1" use:dropdown {onkeydown}>
      <div class="head">
        <button type="button" class="arrow" aria-label="Previous month" disabled={month <= min.slice(0, 7)} onclick={() => (at = turned(-1))}><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M15 5l-7 7 7 7"></path></svg></button>
        <b aria-live="polite">{say(`${month}-01`, { month: "long", year: "numeric" })}</b>
        <button type="button" class="arrow" aria-label="Next month" disabled={month >= far.slice(0, 7)} onclick={() => (at = turned(1))}><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M9 5l7 7-7 7"></path></svg></button>
      </div>
      <div class="grid" bind:this={grid} role="group" aria-label="Days. Arrow keys move, Enter picks">
        {#each ["M", "T", "W", "T", "F", "S", "S"] as l}<span class="wd" aria-hidden="true">{l}</span>{/each}
        {#each cells as k, i (k ?? i)}
          {#if k === null}<span></span>
          {:else}<button type="button" class="day" class:on={k === value} class:today={k === today} disabled={k < min || k > far} tabindex={k === at ? 0 : -1} aria-pressed={k === value}
            aria-label="{say(k, { weekday: 'long', day: 'numeric', month: 'long' })}{marks?.has(k) ? `, ${marks.get(k)}` : ''}" title={marks?.get(k)} onclick={() => pick(k)}>{parts(k).d}{#if marks?.has(k)}<i></i>{/if}</button>{/if}
        {/each}
      </div>
    </div>
  {/if}
</span>

<style>
  .date { position: relative; display: block; }
  .box { display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%; min-width: 148px; height: 38px; padding: 0 10px 0 12px; border: 1px solid var(--paper-edge); border-radius: 10px; background: rgba(12, 10, 8, 0.3); color: var(--ink-on-panel); font: 500 var(--fs-body) var(--font-body); white-space: nowrap; cursor: pointer; transition: background-color var(--t-quick); }
  .box:hover, .box[aria-expanded="true"] { background: rgba(12, 10, 8, 0.45); }
  .none .v { color: var(--ink-soft); }
  svg { flex: none; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
  .pop { position: absolute; z-index: 5; left: 0; top: calc(100% + 6px); width: 272px; box-sizing: border-box; padding: 10px 12px 12px; border-radius: 16px; border: 1px solid var(--paper-edge); background: var(--grain), var(--pop); color: var(--ink-on-panel); box-shadow: 0 16px 30px -12px rgba(0, 0, 0, 0.6); outline: none; }
  .pop:global([data-up]) { top: auto; bottom: calc(100% + 6px); }
  .pop:global([data-end]) { left: auto; right: 0; }
  .head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px; }
  b { font: 600 var(--fs-body) var(--font-display); font-variation-settings: "SOFT" 100; font-variant-numeric: lining-nums; }
  .arrow { display: grid; place-items: center; width: 30px; height: 30px; border: 0; border-radius: 999px; background: transparent; color: inherit; cursor: pointer; }
  .arrow svg { stroke-width: 2.2; }
  .arrow:hover:not(:disabled), .day:hover:not(:disabled) { background: var(--hover-on-panel); }
  .arrow:disabled { opacity: 0.3; cursor: default; }
  .grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 2px; }
  .wd { text-align: center; font: 700 var(--fs-small) var(--font-body); color: var(--ink-soft); }
  .day { position: relative; height: 32px; padding: 0; border: 0; border-radius: 9px; background: transparent; color: inherit; font: 500 var(--fs-small) var(--font-body); font-variant-numeric: tabular-nums; cursor: pointer; }
  .day:disabled { opacity: 0.35; cursor: default; }
  .day.today { box-shadow: inset 0 0 0 1.5px currentColor; }
  .day.on { background: var(--chip) !important; color: #fbf6ea; font-weight: 700; }
  .day i { position: absolute; right: 4px; top: 4px; width: 6px; height: 6px; border-radius: 50%; background: #f4ecda; }
  .box:focus-visible, .arrow:focus-visible, .day:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
  .pop .arrow:focus-visible, .pop .day:focus-visible { outline-offset: 0; }
</style>
