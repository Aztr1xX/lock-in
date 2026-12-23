<script lang="ts">
  // The list of subjects that opens from a button: on Home, and on a break. It hangs from its parent (which
  // is positioned and holds the button) and is never taller than the room there is, so 40 subjects scroll
  // inside it. Arrows, Home and End and typing the first letters move, Enter picks, Escape leaves it.
  import { dialog } from "./dialog";
  import { jump, type SubjectRow } from "./subjects";
  import { onMount, tick, untrack } from "svelte";

  let { rows, value, label = "Subject", onpick, onclose, onadd, full = "" }:
    { rows: SubjectRow[]; value: string; label?: string; onpick: (name: string) => void; onclose: () => void;
      /** Adds a subject, or gives back why it can't. Leave it out for a list you only pick from. */
      onadd?: (name: string) => string | null;
      /** Said in place of the add button when the list is full. */
      full?: string } = $props();

  const id = $props.id();
  let root: HTMLElement, list: HTMLElement;
  // it opens on the one you have
  let at = $state(untrack(() => Math.max(0, rows.findIndex((r) => r.name === value))));
  let adding = $state(false), name = $state(""), problem = $state("");

  /** The picked row in view, moving only this list (scrollIntoView would move the page too). */
  function show() {
    const row = list?.children[at] as HTMLElement | undefined;
    if (!row) return;
    const top = row.offsetTop - list.offsetTop - 6, end = top + row.offsetHeight + 12; // with the list's own edge
    if (top < list.scrollTop) list.scrollTop = top;
    else if (end > list.scrollTop + list.clientHeight) list.scrollTop = end - list.clientHeight;
  }
  $effect(() => { void at; show(); });

  // under its button, or over it when only that has room, and never past the window's side
  const TALLEST = 420, GAP = 8, EDGE = 14;
  function fit() {
    const box = root.parentElement!.getBoundingClientRect(), k = root.getBoundingClientRect().width / root.offsetWidth || 1;
    const below = (innerHeight - box.bottom) / k - GAP - EDGE, above = box.top / k - GAP - EDGE;
    const up = below < 220 && above > below;
    root.toggleAttribute("data-up", up);
    root.style.maxHeight = `${Math.floor(Math.max(120, Math.min(TALLEST, up ? above : below)))}px`;
    root.style.setProperty("--dx", `${Math.min(0, (innerWidth - box.left) / k - EDGE - root.offsetWidth)}px`);
  }
  onMount(() => { fit(); show(); });

  let typed = "", typedAt = 0;
  function onkeydown(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key, now = performance.now(), going = now - typedAt < 700;
    if (k === "ArrowDown") at = Math.min(rows.length - 1, at + 1);
    else if (k === "ArrowUp") at = Math.max(0, at - 1);
    else if (k === "PageDown") at = Math.min(rows.length - 1, at + 8);
    else if (k === "PageUp") at = Math.max(0, at - 8);
    else if (k === "Home") at = 0;
    else if (k === "End") at = rows.length - 1;
    else if (k === "Enter" || (k === " " && !going)) { if (rows[at]) onpick(rows[at].name); }
    else if (k.length === 1) { typed = going ? typed + k.toLowerCase() : k.toLowerCase(); typedAt = now; at = jump(rows.map((r) => r.name), typed, at); }
    else return;
    e.preventDefault();
  }

  async function back() { adding = false; name = problem = ""; await tick(); list.focus({ preventScroll: true }); }
  function add(e: SubmitEvent) {
    e.preventDefault();
    if (!name.trim()) { back(); return; }
    problem = onadd?.(name) ?? "";
  }
  const focus = (n: HTMLElement) => { n.focus({ preventScroll: true }); };
</script>

<svelte:window onresize={fit} onpointerdown={(e) => { if (!root.parentElement?.contains(e.target as Node)) onclose(); }} />
<div class="pop" role="dialog" aria-label={label} bind:this={root} use:dialog={{ onescape: () => (adding ? back() : onclose()) }}>
  <div class="list" role="listbox" aria-label={label} tabindex="0" aria-activedescendant="{id}-{at}" data-autofocus bind:this={list} {onkeydown}>
    {#each rows as r, i (r.name)}
      <!-- svelte-ignore a11y_click_events_have_key_events -->
      <div id="{id}-{i}" role="option" tabindex="-1" class="row" class:at={i === at} aria-selected={r.name === value} onclick={() => onpick(r.name)} onpointermove={() => (at = i)}>
        <i style="background: {r.color}"></i><span class="nm">{r.name}</span>{#if r.aside}<span class="aside">{r.aside}</span>{/if}
        {#if r.name === value}<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M2 6.5l3 3 5-7"></path></svg>{/if}
      </div>
    {/each}
  </div>
  {#if onadd}
    <div class="foot">
      {#if full}<p>{full}</p>
      {:else if adding}
        <form onsubmit={add}><input use:focus bind:value={name} maxlength="40" placeholder="New subject" aria-label="New subject" autocomplete="off" oninput={() => (problem = "")} /><button type="submit" class="chip-btn">Add</button></form>
        {#if problem}<p role="alert">{problem}</p>{/if}
      {:else}<button type="button" class="new" onclick={() => (adding = true)}>+ Add a subject</button>{/if}
    </div>
  {/if}
</div>

<style>
  .pop { position: absolute; z-index: 30; left: 0; top: calc(100% + 8px); translate: var(--dx, 0) 0; box-sizing: border-box; min-width: 260px; max-width: 400px; width: max-content; display: flex; flex-direction: column; border-radius: 16px; border: 1px solid var(--paper-edge); background: var(--grain), var(--pop); color: var(--ink-on-panel); box-shadow: 0 18px 40px -14px rgba(0, 0, 0, 0.65); overflow: hidden; animation: in 160ms var(--ease-out); }
  .pop:global([data-up]) { top: auto; bottom: calc(100% + 8px); }
  @keyframes in { from { opacity: 0; transform: translateY(-4px); } }
  .list { flex: 0 1 auto; min-height: 0; overflow-y: auto; padding: 6px; outline: none; display: flex; flex-direction: column; gap: 2px; }
  .row { flex: none; display: flex; align-items: center; gap: 10px; min-height: 36px; padding: 0 10px; border-radius: 10px; font: 500 var(--fs-body) var(--font-body); text-align: left; cursor: pointer; outline-offset: -3px; }
  .row.at { background: var(--hover-on-panel); }
  .list:focus-visible .row.at { outline: 3px solid var(--focus); }
  .row[aria-selected="true"] { font-weight: 700; }
  i { flex: none; width: 9px; height: 9px; border-radius: 50%; }
  .nm { flex: 1; min-width: 0; overflow-wrap: anywhere; line-height: 1.25; padding: 4px 0; }
  .aside { flex: none; font-weight: 500; font-size: var(--fs-small); color: var(--ink-soft); }
  svg { flex: none; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  .foot { flex: none; padding: 6px; border-top: 1px solid var(--paper-edge); }
  .foot p { margin: 0; padding: 6px 10px; max-width: 300px; font-size: var(--fs-small); line-height: 1.4; color: var(--ink-soft); }
  .new { width: 100%; height: 36px; padding: 0 10px; border: 0; border-radius: 10px; background: none; color: var(--ink-soft); font: 600 var(--fs-body) var(--font-body); text-align: left; cursor: pointer; }
  .new:hover { background: var(--hover-on-panel); color: var(--ink-on-panel); }
  form { display: flex; gap: 6px; }
  input { flex: 1; min-width: 0; height: 36px; box-sizing: border-box; padding: 0 10px; border-radius: 10px; border: 1px solid var(--paper-edge); background: rgba(12, 10, 8, 0.35); color: var(--ink-on-panel); font: 500 var(--fs-body) var(--font-body); }
  form .chip-btn { height: 36px; }
  .new:focus-visible, input:focus-visible { outline: 3px solid var(--focus); outline-offset: -2px; }
  @media (prefers-reduced-motion: reduce) { .pop { animation: none; } }
</style>
