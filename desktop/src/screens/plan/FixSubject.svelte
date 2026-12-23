<script lang="ts">
  // Puts right a round that was done under the wrong subject: the rounds of one day, each with its
  // subject to pick. The day, the totals and the exams follow; what the round earned doesn't change.
  import { store } from "../../game/store.svelte";
  import { subjectColor, hm } from "../../game/view";
  import { dayKey } from "../../game/engine";
  import { dialog } from "../../ui/dialog";
  import Select from "../../ui/Select.svelte";

  let { day, title, onclose }: { day: string; title: string; onclose: () => void } = $props();
  const list = $derived(store.data.settings.subjects);
  const rounds = $derived(store.data.rounds.filter((r) => dayKey(r.start) === day));
  let said = $state("");
  const at = (ms: number) => new Date(ms).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  /** Your subjects, and the round's own if you've taken that off your list since. */
  const options = (own: string) => (list.includes(own) ? list : [own, ...list]).map((s) => ({ value: s, label: s, color: subjectColor(s, list) }));
  function move(id: string, start: number, subject: string) { if (store.setRoundSubject(id, subject)) said = `The ${at(start)} round is ${subject} now.`; }
</script>

<div class="veil" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) onclose(); }}>
  <div class="sheet panel" role="dialog" aria-modal="true" aria-labelledby="fs-h" use:dialog={{ onescape: onclose }}>
    <h2 id="fs-h">Fix a subject</h2>
    <p>{title}. Pick what a round was really for. What a round earned stays the same.</p>
    <!-- a short day doesn't scroll, so its lists can open past the edge of the window -->
    <ul class:many={rounds.length > 7}>
      {#each rounds as r (r.id)}
        {@const own = r.subject || "General"}
        <li><label for="fs-{r.id}"><b>{at(r.start)}</b> {hm(r.focused)}</label><Select id="fs-{r.id}" value={own} options={options(own)} onpick={(s) => move(r.id, r.start, s)} /></li>
      {/each}
    </ul>
    <div class="end"><span role="status">{said}</span><button type="button" class="chip-btn" onclick={onclose}>Done</button></div>
  </div>
</div>

<style>
  .veil { position: fixed; inset: 0; z-index: 40; display: grid; place-items: center; background: rgba(14, 12, 8, 0.42); }
  .sheet { display: flex; flex-direction: column; gap: 14px; width: 440px; box-sizing: border-box; padding: 22px 24px 20px; background: rgba(28, 30, 26, 0.94); }
  h2 { margin: 0; font: 600 var(--fs-title) var(--font-display); font-variation-settings: "SOFT" 100; }
  p { margin: -8px 0 0; font-size: var(--fs-body); line-height: 1.4; color: var(--ink-soft); }
  ul { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 8px; }
  .many { max-height: 380px; margin-right: -12px; padding: 4px 12px 4px 4px; margin-left: -4px; overflow-y: auto; }
  li { display: grid; grid-template-columns: 136px minmax(0, 1fr); align-items: center; gap: 12px; }
  label { font-size: var(--fs-body); color: var(--ink-soft); font-variant-numeric: tabular-nums; }
  b { margin-right: 6px; font-weight: 600; color: var(--ink-on-panel); }
  .end { display: flex; align-items: center; justify-content: space-between; gap: 14px; }
  .end span { font-size: var(--fs-small); color: var(--ink-soft); }
  .end .chip-btn { flex: none; }
</style>
