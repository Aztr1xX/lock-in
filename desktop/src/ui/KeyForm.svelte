<script lang="ts">
  // Where a licence key goes in. The whole email can be pasted: the app finds the key in it.
  import { useKey } from "../lib/licence.svelte";
  let { ondone }: { ondone?: () => void } = $props();
  const id = $props.id();
  let text = $state(""), wrong = $state(""), busy = $state(false);
  let box: HTMLInputElement;
  async function submit(e: Event) {
    e.preventDefault();
    if (busy) return;
    busy = true; wrong = "";
    const why = await useKey(text);
    busy = false;
    if (why) { wrong = why; box.focus(); return; }
    text = "";
    ondone?.();
  }
</script>

<form onsubmit={submit}>
  <label for="{id}-key">Licence key</label>
  <div class="row">
    <input id="{id}-key" bind:this={box} bind:value={text} placeholder="Paste your key, or the whole email" autocomplete="off" spellcheck="false" aria-invalid={!!wrong} aria-describedby={wrong ? `${id}-why` : undefined} />
    <button type="submit" class="chip-btn" aria-disabled={busy}>{busy ? "Checking…" : "Use this key"}</button>
  </div>
  {#if wrong}<p id="{id}-why" role="alert">{wrong}</p>{/if}
</form>

<style>
  label { display: block; margin-bottom: 4px; font: 600 var(--fs-small) var(--font-body); }
  .row { display: flex; gap: 8px; }
  input { flex: 1; min-width: 0; height: 40px; box-sizing: border-box; padding: 0 12px; border-radius: 10px; border: 1px solid rgba(241, 231, 210, 0.3); background: rgba(12, 10, 8, 0.26); color: var(--cream); font: var(--fs-body) var(--font-body); }
  input::placeholder { color: var(--ink-soft); opacity: 1; }
  input:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
  .chip-btn { flex: none; }
  p { margin: 6px 0 0; font: 600 var(--fs-small)/1.45 var(--font-body); color: var(--warn-ink); }
</style>
