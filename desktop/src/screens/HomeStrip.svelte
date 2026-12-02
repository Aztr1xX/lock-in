<script lang="ts">
  // The strip along the bottom of Home, under the scene: a raider, storm or gate when there is one, nothing on a calm day. Styles follow the siege
  // and exam storm mockups.
  import Raider from "../art/Raider.svelte";
  let { strip, glass, onaction }: { strip: any; glass: string; onaction?: (a: string, arg?: string) => void } = $props();
  const pct = (a: number, b: number) => Math.max(0, Math.min(100, Math.round((100 * a) / Math.max(1, b))));
  const hm = (m: number) => { m = Math.round(m); const h = Math.floor(m / 60), r = m % 60; return h ? `${h} h${r ? ` ${r} min` : ""}` : `${r} min`; };
</script>

{#if strip.kind !== "none"}
<section class="strip" style="background: {glass}" aria-label="What's happening in your garden">
  {#if strip.kind === "warn"}
    <div class="row">
      <span class="bang" aria-hidden="true">!</span>
      <div class="col">
        <span class="t">A raider arrives next round</span>
        <span class="s">Plants pause and new seeds and Nectar are held until you beat it. You get it all back, plus 50% Nectar.</span>
      </div>
    </div>
  {:else if strip.kind === "fight"}
    <div class="row">
      <span class="ico" aria-hidden="true"><Raider kind={strip.art} family={strip.family} width={46} /></span>
      <span class="t nm">{strip.name} <small>{strip.fam} raider</small></span>
      <div class="bar" role="progressbar" aria-label="{strip.name} health" aria-valuemin="0" aria-valuemax={strip.max} aria-valuenow={strip.hp}><div style="width: {pct(strip.hp, strip.max)}%; background: #D9705A"></div></div>
      <span class="num">{strip.hp} / {strip.max}</span>
      <span class="gold">{strip.rounds}</span>
    </div>
    <div class="sub">
      <span>Holding <b>{strip.held}</b></span>
      <span>Plants paused</span>
      <span>All back when you win, Nectar +50%</span>
      {#each strip.mechanics as m}<span class="chip">{m}</span>{/each}
    </div>
  {:else if strip.kind === "win"}
    <div class="row">
      <div class="col" style="flex: 1; min-width: 0">
        <span class="t">{strip.name} beaten. Your garden is growing again.</span>
        <div class="chips">
          <span class="chip">+{strip.seeds}</span>
          <span class="chip gold-chip">+{strip.nectar}</span>
          <span class="chip">Plants caught up</span>
          {#if strip.loot}<span class="chip green">Dropped: {strip.loot}</span>{/if}
        </div>
      </div>
      {#if strip.canEquip}<button type="button" class="btn" onclick={() => onaction?.("equip", strip.dropId)}>Equip it</button>{/if}
    </div>
  {:else if strip.kind === "guardian"}
    <div class="row">
      <span class="t nm">{strip.name} <small>Guardian</small></span>
      <div class="bar" role="progressbar" aria-label="{strip.name} health" aria-valuemin="0" aria-valuemax={strip.max} aria-valuenow={strip.hp}><div style="width: {pct(strip.hp, strip.max)}%; background: #D9705A"></div></div>
      <span class="num">{strip.hp} / {strip.max}</span>
      <span class="gold">{strip.rounds}</span>
    </div>
  {:else if strip.kind === "gate"}
    <div class="row">
      <span class="bang" aria-hidden="true" style="background: #9DBB6A">!</span>
      <div class="col" style="flex: 1">
        <span class="t">{strip.name} is waiting at the gate</span>
        <span class="s">Beat it to open {strip.region}. Fight when you're ready.</span>
      </div>
      <button type="button" class="btn" onclick={() => onaction?.("map")}>See the gate</button>
    </div>
  {:else if strip.kind === "storm"}
    <div class="row">
      <svg aria-hidden="true" viewBox="0 0 60 44" width="52" height="38" style="flex: none"><g stroke="#2A2418" stroke-width="2"><path d="M14 30 a9 9 0 0 1 2 -17 a12 12 0 0 1 23 -3 a10 10 0 0 1 9 18 Z" fill="#7C8796"></path></g><path d="M22 20 l5 2 M38 20 l-5 2" stroke="#2A2418" stroke-width="2" stroke-linecap="round"></path><path d="M26 27 q4 -3 8 0" stroke="#2A2418" stroke-width="2" fill="none" stroke-linecap="round"></path><path d="M20 34 l-2 6 M30 34 l-2 6 M40 34 l-2 6" stroke="#9FB4C8" stroke-width="2" stroke-linecap="round"></path></svg>
      <div class="col" style="flex: 1; min-width: 0">
        <div class="row" style="gap: 10px">
          <span class="t">{strip.name} {strip.size === "shower" ? "shower" : strip.size === "big" ? "big storm" : "storm"}</span>
          <span class="s">{strip.when}</span>
          <span class="gold" style="margin-left: auto">{strip.leftText}</span>
        </div>
        <div class="bar thin"><div style="width: {strip.pct}%; background: #9FB4C8"></div></div>
        <span class="s">{strip.hint}</span>
      </div>
      <button type="button" class="btn" onclick={() => onaction?.("storm", strip.id)}>See the storm</button>
    </div>
  {:else if strip.kind === "explore"}
    <div class="row">
      <div class="col" style="flex: 1; min-width: 0">
        <div class="row" style="gap: 10px">
          <span class="t">Exploring {strip.region}</span>
          <span class="s">{hm(strip.explored)} of {hm(strip.need)}</span>
          <span class="gold" style="margin-left: auto">Level {strip.level + 1} in {strip.cost - Math.floor(strip.xp)} XP</span>
        </div>
        <div class="bar thin"><div style="width: {pct(strip.explored, strip.need)}%; background: #9DBB6A"></div></div>
        <span class="s">{strip.tutorialDone ? `The next raider comes in about ${hm(strip.raiderIn)} of focus.` : strip.raiderIn > 0 ? `Shrubert has a feeling something will turn up in about ${hm(strip.raiderIn)} of focus.` : ""}</span>
      </div>
    </div>
  {/if}
</section>
{/if}

<style>
  .strip { margin-top: auto; width: 100%; max-width: 720px; box-sizing: border-box; padding: 10px 16px; border-radius: 18px; backdrop-filter: blur(14px) saturate(1.15); -webkit-backdrop-filter: blur(14px) saturate(1.15); border: 1px solid rgba(241,231,210,0.22); color: #F1E7D2; position: relative; z-index: 2; }
  .row { display: flex; gap: 12px; align-items: center; }
  .col { display: flex; flex-direction: column; gap: 3px; }
  .t { font-size: 15px; font-weight: 700; }
  .nm { flex: none; }
  .nm small { font-size: 12px; font-weight: 500; color: rgba(241,231,210,0.72); }
  .s { font-size: 13px; color: rgba(241,231,210,0.82); }
  .bang { flex: none; width: 34px; height: 34px; border-radius: 999px; background: #E3B341; color: #1E1A14; display: grid; place-items: center; font: 700 19px Fraunces, Georgia, serif; }
  .ico { flex: none; width: 46px; display: grid; place-items: center; }
  .bar { flex: 1; min-width: 80px; height: 9px; border-radius: 999px; background: rgba(20,17,12,0.55); overflow: hidden; }
  .bar.thin { height: 8px; flex: none; width: 100%; }
  .bar > div { height: 100%; border-radius: 999px; transition: width 600ms ease-out; }
  .num { flex: none; font-size: 13px; font-weight: 600; font-variant-numeric: tabular-nums; }
  .gold { flex: none; font-size: 13px; font-weight: 600; color: #F2D98A; font-variant-numeric: tabular-nums; }
  .sub { display: flex; flex-wrap: wrap; gap: 4px 14px; align-items: center; margin: 6px 0 0 58px; font-size: 13px; color: rgba(241,231,210,0.85); }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .chip { padding: 3px 10px; border-radius: 999px; background: rgba(241,231,210,0.14); font-size: 12.5px; font-weight: 600; }
  .gold-chip { background: rgba(227,179,65,0.22); color: #F2D98A; }
  .green { background: rgba(157,187,106,0.25); }
  .btn { flex: none; height: 34px; padding: 0 16px; border: 0; border-radius: 999px; background: #4F6B3A; color: #F6EEDC; font: 600 14px Figtree, sans-serif; cursor: pointer; }
  .btn:hover { background: #5A7942; }
  .btn:focus-visible { outline: 3px solid #E3B341; outline-offset: 2px; }
  @media (prefers-reduced-motion: reduce) { .bar > div { transition: none; } }
</style>
