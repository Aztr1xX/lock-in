<script lang="ts">
  // The open-source software inside Study Shrub, and its licences (made by scripts/notices.mjs).
  import { dialog } from "./dialog";
  import { riseIn } from "./motion";
  let { onclose }: { onclose: () => void } = $props();
  interface Part { licence: string; names: string[]; text: string }
  const parts: Promise<Part[]> = fetch("/notices.json").then((r) => r.json()).then((x) => x.parts);
  let open = $state(-1);
</script>

<div class="veil" aria-hidden="true" onclick={onclose}></div>
<div class="card" role="dialog" aria-modal="true" aria-labelledby="nt-title" in:riseIn use:dialog={{ onescape: onclose }}>
  <header><h2 id="nt-title">Open-source software</h2><button type="button" class="ghost-btn" onclick={onclose}>Close</button></header>
  {#await parts}<p>One moment…</p>
  {:then list}
    <ul>
      {#each list as p, i}
        <li>
          <button type="button" class="who" aria-expanded={open === i} onclick={() => (open = open === i ? -1 : i)}><span>{p.names.join(", ")}</span><small>{p.licence}</small></button>
          <!-- the text scrolls with the list, so the keyboard needs no stop of its own here -->
          {#if open === i}<pre>{p.text}</pre>{/if}
        </li>
      {/each}
    </ul>
  {:catch}<p role="alert">The list couldn't be opened. Restart Study Shrub and try again.</p>{/await}
</div>

<style>
  .veil { position: absolute; inset: 0; z-index: 60; background: rgba(20, 16, 10, 0.45); }
  .card { position: absolute; z-index: 61; left: 50%; top: 96px; bottom: 28px; translate: -50% 0; width: 820px; box-sizing: border-box; display: flex; flex-direction: column; gap: 12px; padding: 20px 24px; border: 1px solid var(--paper-edge); border-radius: var(--r-panel); background: var(--grain), var(--bubble); color: var(--ink-on-panel); box-shadow: var(--paper-lift); font: var(--fs-body)/1.45 var(--font-body); }
  header { display: flex; align-items: center; justify-content: space-between; }
  h2 { margin: 0; font: 600 var(--fs-title)/1.2 var(--font-display); font-variation-settings: "SOFT" 100; }
  ul { flex: 1; min-height: 0; margin: 0; padding: 0 10px 0 0; list-style: none; overflow-y: auto; }
  li + li { border-top: 1px solid rgba(241, 231, 210, 0.12); }
  .who { display: flex; align-items: baseline; justify-content: space-between; gap: 24px; width: 100%; padding: 10px 6px; border: 0; border-radius: 8px; background: none; color: inherit; font: 600 var(--fs-body)/1.4 var(--font-body); text-align: left; cursor: pointer; }
  .who:hover { background: var(--hover-on-panel); }
  .who:focus-visible { outline: 3px solid var(--focus); outline-offset: -3px; }
  .who span { min-width: 0; overflow-wrap: anywhere; }
  small { flex: none; max-width: 40%; font: 500 var(--fs-small)/1.4 var(--font-body); color: var(--ink-soft); }
  pre { margin: 0 6px 14px; white-space: pre-wrap; overflow-wrap: anywhere; font: var(--fs-small)/1.5 var(--font-body); color: var(--ink-soft); }
</style>
