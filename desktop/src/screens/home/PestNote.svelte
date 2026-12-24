<script lang="ts">
  // The one sign under a pest on Home: its name, how much of it is left and about how many rounds that is.
  // What it does to your plant opens when you click it. Once it's beaten, the sign says what it left.
  import type { Boss } from "../../game/types";
  import { hm, ruleOf, tip } from "../../game/view";

  let { boss, rounds = 0, held = 0, won = null, late = false }: {
    boss: Pick<Boss, "name" | "kind" | "hp" | "max" | "mechanics"> & Boss; rounds?: number;
    /** Minutes of growth it holds back. */
    held?: number;
    /** It's beaten: what that brought. */
    won?: { nectar: number; loot: string } | null;
    /** It's walking in: the sign comes up once it stands still. */
    late?: boolean } = $props();

  let open = $state(false);
  const rule = $derived(ruleOf(boss));
  const pct = $derived(Math.max(3, Math.min(100, (100 * boss.hp) / Math.max(1, boss.max))));
  const left = $derived(rounds === 1 ? "About 1 round left" : `About ${rounds} rounds left`);
  function outside(node: HTMLElement) {
    const f = (e: PointerEvent) => { if (open && !node.contains(e.target as Node)) open = false; };
    document.addEventListener("pointerdown", f);
    return { destroy: () => document.removeEventListener("pointerdown", f) };
  }
</script>

<svelte:window onkeydown={(e) => { if (open && e.key === "Escape") open = false; }} />

{#if won}
  <div class="note" role="status"><b>{boss.name} is gone</b><span>+{won.nectar} Nectar{won.loot ? ` and ${/^[aeiou]/i.test(won.loot) ? "an" : "a"} ${won.loot.toLowerCase()}` : ""}</span></div>
{:else}
  <div class="wrap" class:late use:outside>
    {#if open}
      <div class="more" id="pest-more">
        <p>{boss.kind === "guardian" ? "A boss" : "This pest"} slows your plant to half speed. {held >= 1 ? `${hm(held)} of growth is waiting, and comes back when you win.` : "The other half waits, and comes back when you win."}</p>
        <p>{rule ? rule.rule : tip(boss)}</p>
      </div>
    {/if}
    <button type="button" class="note" aria-expanded={open} aria-controls="pest-more" onclick={() => (open = !open)}>
      <b>{boss.name}</b>
      <span class="bar" role="progressbar" aria-label="{boss.name}, strength left" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(pct)}><i style="width: {pct}%"></i></span>
      <span>{left}</span>
    </button>
  </div>
{/if}

<style>
  .wrap { position: relative; }
  .note { display: flex; flex-direction: column; align-items: center; gap: 4px; min-width: 160px; box-sizing: border-box; padding: 6px 14px 8px; border: 1px solid var(--paper-edge); border-radius: 14px; background: var(--paper-panel); color: var(--ink-soft); font: 500 var(--fs-small)/1.3 var(--font-body); white-space: nowrap; }
  button.note { cursor: pointer; }
  button.note:hover { background-image: linear-gradient(var(--hover-on-panel), var(--hover-on-panel)); }
  button.note:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
  b { font-weight: 600; font-size: var(--fs-body); color: var(--ink-on-panel); }
  .bar { align-self: stretch; height: 6px; border-radius: 999px; background: rgba(12, 10, 8, 0.45); overflow: hidden; }
  .bar i { display: block; height: 100%; border-radius: 999px; background: #d9705a; transition: width 600ms ease-out; }
  .more { position: absolute; bottom: calc(100% + 8px); left: 50%; translate: -50% 0; width: 260px; box-sizing: border-box; padding: 12px 16px; border: 1px solid var(--paper-edge); border-radius: 14px; background: var(--grain), var(--paper-panel); font-size: var(--fs-small); line-height: 1.45; color: var(--ink-on-panel); }
  div.note { color: var(--ink-on-panel); }
  p { margin: 0; }
  p + p { margin-top: 6px; }
  .late { animation: come 300ms 1400ms both; }
  @keyframes come { from { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .late { animation: none; } .bar i { transition: none; } }
</style>
