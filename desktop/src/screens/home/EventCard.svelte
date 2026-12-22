<script lang="ts">
  // What's happening in the garden, in Home's right column: a pest on its way or camped, the win,
  // or the nearest exam storm. Nothing on a calm day.
  import Foe from "../../ui/Foe.svelte";
  let { strip, onaction }: { strip: any; onaction?: (a: string, arg?: string) => void } = $props();
  const pct = (a: number, b: number) => Math.max(0, Math.min(100, Math.round((100 * a) / Math.max(1, b))));
</script>

{#if strip.kind !== "none"}
<section class="panel ev" aria-label="What's happening in your garden">
  {#if strip.kind === "warn"}
    <span class="eyebrow warn">Next round</span>
    <h2>A pest is on its way</h2>
    <p>While it's here your plant grows at half speed. The other half waits, and comes back when you beat it.</p>
  {:else if strip.kind === "fight"}
    {@const b = strip.boss}
    <div class="head">
      <span class="ico" aria-hidden="true"><Foe boss={b} size={46} /></span>
      <div class="col"><span class="eyebrow">{strip.first ? "First pest" : b.kind === "guardian" ? "Guardian" : "Pest"}</span><h2>{b.name}</h2></div>
    </div>
    <div class="bar" role="progressbar" aria-label="{b.name} health" aria-valuemin="0" aria-valuemax={b.max} aria-valuenow={b.hp}><div style="width: {pct(b.hp, b.max)}%; background: var(--berry-soft)"></div></div>
    <div class="row"><span class="num">{b.hp} / {b.max}</span><span class="gold">{strip.rounds}</span></div>
    <p>Your plant grows at half speed while it's here. {strip.held ? `${strip.held} of growth is waiting, and comes back when you win.` : "The other half waits, and comes back when you win."}</p>
    {#if strip.rule}<p><b>{strip.rule.name}.</b> {strip.rule.rule}</p>{/if}
  {:else if strip.kind === "win"}
    <span class="eyebrow ok">Beaten</span>
    <h2>{strip.name} is gone</h2>
    <div class="chips">
      <span class="chip gold-chip">+{strip.nectar}</span>
      {#if strip.grew}<span class="chip">{strip.grew} of growth back</span>{/if}
      {#if strip.loot}<span class="chip green">Dropped: {strip.loot}</span>{/if}
    </div>
    {#if strip.canEquip}<button type="button" class="chip-btn" onclick={() => onaction?.("equip", strip.dropId)}>Equip the {strip.loot.toLowerCase()}</button>{/if}
  {:else if strip.kind === "storm"}
    <span class="eyebrow">{strip.when}</span>
    <h2>{strip.name} {strip.size === "shower" ? "shower" : strip.size === "big" ? "big storm" : "storm"}</h2>
    <div class="bar"><div style="width: {strip.pct}%; background: #9fb4c8"></div></div>
    <div class="row"><span class="gold">{strip.leftText}</span></div>
    <p>{strip.hint}</p>
    <button type="button" class="ghost-btn" onclick={() => onaction?.("storm", strip.id)}>See the storm</button>
  {/if}
</section>
{/if}

<style>
  .ev { display: flex; flex-direction: column; gap: 8px; padding: 16px 18px; --berry-soft: #d9705a; }
  .head { display: flex; gap: 10px; align-items: center; }
  .ico { flex: none; width: 46px; display: grid; place-items: center; }
  .col { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .eyebrow { font-size: var(--fs-small); font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--ink-soft); }
  .eyebrow.warn { color: #f2c46a; }
  .eyebrow.ok { color: #b8d48a; }
  h2 { margin: 0; font: 600 var(--fs-lead)/1.25 var(--font-display); font-variation-settings: "SOFT" 100; }
  p { margin: 0; font-size: var(--fs-small); line-height: 1.45; color: var(--ink-soft); }
  p b { color: var(--ink-on-panel); }
  .row { display: flex; justify-content: space-between; gap: 8px; }
  .bar { height: 9px; border-radius: 999px; background: rgba(12, 10, 8, 0.45); overflow: hidden; }
  .bar > div { height: 100%; border-radius: 999px; transition: width 600ms ease-out; }
  .num { font-size: var(--fs-small); font-weight: 600; font-variant-numeric: tabular-nums; }
  .gold { font-size: var(--fs-small); font-weight: 600; color: #f2d98a; font-variant-numeric: tabular-nums; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .chip { padding: 3px 10px; border-radius: 999px; background: rgba(244, 236, 218, 0.13); font-size: var(--fs-small); font-weight: 600; }
  .gold-chip { background: rgba(227, 179, 65, 0.22); color: #f2d98a; }
  .green { background: rgba(157, 187, 106, 0.25); }
  .chip-btn, .ghost-btn { align-self: flex-start; margin-top: 2px; height: 36px; }
  @media (prefers-reduced-motion: reduce) { .bar > div { transition: none; } }
</style>
