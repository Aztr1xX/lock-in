<script lang="ts">
  // What's happening in the garden, in Home's right column: a raider on its way or camped, the
  // win, a guardian, the gate, or the nearest exam storm. Nothing on a calm day.
  import Raider from "../../art/Raider.svelte";
  let { strip, onaction }: { strip: any; onaction?: (a: string, arg?: string) => void } = $props();
  const pct = (a: number, b: number) => Math.max(0, Math.min(100, Math.round((100 * a) / Math.max(1, b))));
</script>

{#if strip.kind !== "none"}
<section class="panel ev" aria-label="What's happening in your garden">
  {#if strip.kind === "warn"}
    <span class="eyebrow warn">Next round</span>
    <h2>A raider is on its way</h2>
    <p>When it arrives, your plant pauses and new Nectar is held until you beat it. You get it all back, plus half again.</p>
  {:else if strip.kind === "fight"}
    <div class="head">
      <span class="ico" aria-hidden="true"><Raider kind={strip.art} family={strip.family} width={44} /></span>
      <div class="col"><span class="eyebrow">{strip.fam} raider</span><h2>{strip.name}</h2></div>
    </div>
    <div class="bar" role="progressbar" aria-label="{strip.name} health" aria-valuemin="0" aria-valuemax={strip.max} aria-valuenow={strip.hp}><div style="width: {pct(strip.hp, strip.max)}%; background: var(--berry-soft)"></div></div>
    <div class="row"><span class="num">{strip.hp} / {strip.max}</span><span class="gold">{strip.rounds}</span></div>
    <p>Holding {strip.held}. {strip.growing ? "Your plant is paused until it's gone." : "You get it all back, plus half again, when it's gone."}</p>
    {#if strip.mechanics.length}<div class="chips">{#each strip.mechanics as m}<span class="chip">{m}</span>{/each}</div>{/if}
  {:else if strip.kind === "win"}
    <span class="eyebrow ok">Beaten</span>
    <h2>{strip.name} is gone</h2>
    <div class="chips">
      <span class="chip gold-chip">+{strip.nectar}</span>
      {#if strip.grew}<span class="chip">{strip.grew} caught up</span>{/if}
      {#if strip.finished}<span class="chip">{strip.finished} finished growing</span>{/if}
      {#if strip.loot}<span class="chip green">Dropped: {strip.loot}</span>{/if}
    </div>
    {#if strip.canEquip}<button type="button" class="chip-btn" onclick={() => onaction?.("equip", strip.dropId)}>Equip the {strip.loot.toLowerCase()}</button>{/if}
  {:else if strip.kind === "guardian"}
    <span class="eyebrow">Guardian</span>
    <h2>{strip.name}</h2>
    <div class="bar" role="progressbar" aria-label="{strip.name} health" aria-valuemin="0" aria-valuemax={strip.max} aria-valuenow={strip.hp}><div style="width: {pct(strip.hp, strip.max)}%; background: var(--berry-soft)"></div></div>
    <div class="row"><span class="num">{strip.hp} / {strip.max}</span><span class="gold">{strip.rounds}</span></div>
  {:else if strip.kind === "gate"}
    <span class="eyebrow ok">At the gate</span>
    <h2>{strip.name} is waiting</h2>
    <p>Beat it to open {strip.region}. Fight when you're ready.</p>
    <button type="button" class="chip-btn" onclick={() => onaction?.("map")}>See the gate</button>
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
  h2 { margin: 0; font: 600 19px/1.25 var(--font-display); font-variation-settings: "SOFT" 100; }
  p { margin: 0; font-size: var(--fs-small); line-height: 1.45; color: var(--ink-soft); }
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
