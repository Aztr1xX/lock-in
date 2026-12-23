<script lang="ts">
  // Hero: your level, your gear and your abilities.
  import { store } from "../game/store.svelte";
  import Nectar from "../ui/Nectar.svelte";
  import Gear from "./Gear.svelte";
  import Abilities from "./Abilities.svelte";

  let { tab = "gear" }: { tab?: "gear" | "abilities" } = $props();
  const g = $derived(store.game);
  let open = $state<"gear" | "abilities">("gear");
  $effect.pre(() => { open = tab; });
  const TABS = [["gear", "Gear"], ["abilities", "Abilities"]] as const;
  function arrow(e: KeyboardEvent) {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    open = open === "gear" ? "abilities" : "gear";
    const row = e.currentTarget as HTMLElement;
    queueMicrotask(() => (row.querySelector('[aria-selected="true"]') as HTMLElement | null)?.focus());
  }
</script>

<div class="page" class:names={store.data.settings.tabNames}>
  <header>
    <div class="panel lv"><b>{g.level}</b><span>Level {g.level} gardener
      <span class="bar" role="progressbar" aria-label="XP to the next level" aria-valuemin="0" aria-valuemax={g.xpCost} aria-valuenow={Math.floor(g.xp)}><span style="width: {(100 * g.xp) / Math.max(1, g.xpCost)}%"></span></span></span>
      <small>{Math.floor(g.xp)} / {g.xpCost} XP</small></div>
    <div class="panel seg" role="tablist" aria-label="Gardener" tabindex="-1" onkeydown={arrow}>
      {#each TABS as [k, label]}<button type="button" role="tab" id="hero-{k}" aria-controls="hero-panel" aria-selected={open === k} tabindex={open === k ? 0 : -1} onclick={() => (open = k)}>{label}{#if k === "abilities" && g.choice?.ready}<i title="One to choose"><span class="sr">, one to choose</span></i>{/if}</button>{/each}
    </div>
    <div class="panel nec"><Nectar /> {Math.floor(g.nectar + 1e-9)} Nectar</div>
  </header>
  <div role="tabpanel" id="hero-panel" aria-labelledby="hero-{open}">{#if open === "gear"}<Gear />{:else}<Abilities />{/if}</div>
</div>

<style>
  .names { --under: 88px; } /* the tab bar is taller with its names */
  .page { position: absolute; inset: 0; overflow-y: auto; padding: var(--under, 24px) 32px 14px; color: var(--ink-on-panel); font-family: var(--font-body); }
  header { display: flex; align-items: center; gap: 8px; margin-bottom: 14px; padding-right: 116px; }
  header .panel { height: 50px; border-radius: var(--r-pill); display: flex; align-items: center; }
  .lv { gap: 12px; padding: 0 18px 0 6px; font-size: var(--fs-body); font-weight: 600; margin-right: auto; }
  .lv b { width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center; background: #33502a; box-shadow: 0 0 0 2px var(--gold); font: 600 var(--fs-lead) var(--font-display); font-variant-numeric: lining-nums; }
  .lv small { font-size: var(--fs-small); color: var(--ink-soft); font-variant-numeric: tabular-nums; }
  .bar { display: block; width: 120px; height: 8px; margin-top: 5px; border-radius: 9px; overflow: hidden; background: rgba(12, 10, 8, 0.5); }
  .bar > span { display: block; height: 100%; background: var(--leaf); }
  .seg { padding: 5px; gap: 2px; }
  .seg button { display: inline-flex; align-items: center; gap: 7px; height: 40px; padding: 0 12px; border: 0; border-radius: var(--r-pill); background: transparent; color: inherit; font: 600 var(--fs-body) var(--font-body); cursor: pointer; }
  .seg button:hover { background: var(--hover-on-panel); }
  .seg button[aria-selected="true"] { background: var(--chip); color: var(--chip-ink); }
  .seg button:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
  .seg i { width: 9px; height: 9px; border-radius: 50%; background: var(--gold); box-shadow: 0 0 0 1.5px #2a2418; }
  .nec { gap: 7px; padding: 0 14px; font-weight: 700; color: #f6dc92; font-variant-numeric: tabular-nums; }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
</style>
