<script lang="ts" generics="V extends string">
  // The app's own drop-down list, in place of the browser's. The keyboard works as in any list: arrows,
  // Home and End, typing the first letters, Enter to pick, Escape to leave it as it was.
  // Name it with a <label for={id}>.
  import { dropdown } from "./popover";

  let { id, value, options, onpick, small = false }:
    { id: string; value: V; options: { value: V; label: string; color?: string }[]; onpick: (v: V) => void; small?: boolean } = $props();
  let open = $state(false), at = $state(0);
  let root: HTMLElement;
  let list = $state<HTMLElement>();
  const now = $derived(options.find((o) => o.value === value) ?? null);
  function show() { at = Math.max(0, options.findIndex((o) => o.value === value)); open = true; }
  function pick(i: number) { open = false; const o = options[i]; if (o && o.value !== value) onpick(o.value); }
  $effect(() => { if (open) list?.children[at]?.scrollIntoView({ block: "nearest" }); });

  let typed = "", typedAt = 0;
  function letters(k: string) {
    const t = performance.now(), fresh = t - typedAt > 700;
    typed = fresh ? k : typed + k; typedAt = t;
    // the same letter again goes on to the next match
    const all = options.map((o) => o.label.toLowerCase()), same = [...typed].every((c) => c === typed[0]), q = same ? typed[0] : typed;
    const from = same ? at + 1 : at;
    for (let i = 0; i < all.length; i++) { const j = (from + i) % all.length; if (all[j].startsWith(q)) { at = j; return; } }
  }
  function onkeydown(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey) return;
    const k = e.key, letter = k.length === 1 && k !== " ";
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " ", "Home", "End"].includes(k) || letter) { e.preventDefault(); show(); if (letter) { at--; letters(k.toLowerCase()); at = Math.max(0, at); } else if (k === "Home") at = 0; else if (k === "End") at = options.length - 1; }
      return;
    }
    if (k === "Tab") { pick(at); return; } // and on to the next thing
    if (k === "Escape") open = false;
    else if (k === "Enter" || k === " ") pick(at);
    else if (k === "ArrowDown") at = Math.min(options.length - 1, at + 1);
    else if (k === "ArrowUp") { if (e.altKey) pick(at); else at = Math.max(0, at - 1); }
    else if (k === "Home") at = 0;
    else if (k === "End") at = options.length - 1;
    else if (letter) letters(k.toLowerCase());
    else return;
    e.preventDefault();
  }
</script>

<svelte:window onpointerdown={(e) => { if (open && !root.contains(e.target as Node)) open = false; }} />
<span class="sel" class:small bind:this={root}>
  <button type="button" {id} class="box" role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls="{id}-list" aria-activedescendant={open ? `${id}-${at}` : undefined}
    onclick={() => (open ? (open = false) : show())} {onkeydown} onblur={() => (open = false)}>
    {#if now?.color}<i style="background: {now.color}"></i>{/if}<span class="v">{now?.label ?? "Pick one"}</span>
    <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M2 4l4 4 4-4"></path></svg>
  </button>
  {#if open}
    <span class="pop" id="{id}-list" role="listbox" aria-labelledby={id} tabindex="-1" bind:this={list} use:dropdown onpointerdown={(e) => e.preventDefault()}>
      {#each options as o, i (o.value)}
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <span id="{id}-{i}" role="option" tabindex="-1" class="row" class:at={i === at} aria-selected={o.value === value} onclick={() => pick(i)} onpointermove={() => (at = i)}>
          {#if o.color}<i style="background: {o.color}"></i>{/if}<span class="v">{o.label}</span>
          {#if o.value === value}<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M2 6.5l3 3 5-7"></path></svg>{/if}
        </span>
      {/each}
    </span>
  {/if}
</span>

<style>
  .sel { position: relative; display: block; min-width: 0; }
  .box { display: flex; align-items: center; gap: 8px; width: 100%; height: 38px; padding: 0 10px 0 12px; border: 1px solid var(--paper-edge); border-radius: 10px; background: rgba(12, 10, 8, 0.3); color: var(--ink-on-panel); font: 500 var(--fs-body) var(--font-body); text-align: left; cursor: pointer; transition: background-color var(--t-quick); }
  .box:hover, .box[aria-expanded="true"] { background: rgba(12, 10, 8, 0.45); }
  .small .box { height: 30px; padding: 0 8px 0 10px; border-radius: 9px; font-size: var(--fs-small); }
  .box:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
  .box .v { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  svg { flex: none; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  i { flex: none; width: 9px; height: 9px; border-radius: 50%; }
  /* cream paper, like the chips and Shrubert's bubble, so it stands clear of the dark panel */
  .pop { position: absolute; z-index: 5; left: 0; top: calc(100% + 6px); min-width: 100%; max-height: 252px; overflow-y: auto; box-sizing: border-box; padding: 5px; border-radius: 14px; background: var(--chip); color: var(--chip-ink); box-shadow: 0 2px 0 var(--chip-shadow), 0 16px 30px -12px rgba(0, 0, 0, 0.6); }
  .pop:global([data-up]) { top: auto; bottom: calc(100% + 6px); }
  .pop:global([data-end]) { left: auto; right: 0; }
  .row { display: flex; align-items: center; gap: 8px; min-height: 34px; padding: 0 10px; border-radius: 10px; font: 500 var(--fs-body) var(--font-body); white-space: nowrap; cursor: pointer; }
  .small .row { min-height: 30px; font-size: var(--fs-small); }
  .row .v { flex: 1; }
  .row[aria-selected="true"] { font-weight: 700; }
  .row.at { background: rgba(79, 122, 58, 0.2); }
</style>
