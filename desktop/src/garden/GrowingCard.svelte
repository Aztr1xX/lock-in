<script lang="ts">
  // The small window showing the plant you are growing now: on Home, while studying and in the
  // Garden. With nothing picked, it offers to pick one.
  import { speciesOf, growStage } from "../game/engine";
  import type { Boss, Growing } from "../game/types";
  import { hm } from "../game/view";
  import { T } from "../game/tuning";
  import PlantPic from "./PlantPic.svelte";

  let { growing, bank = 0, pest = null, held = 0, compact = false, onpick, onopen }: { growing: Growing | null; bank?: number; /** A pest slows it down, and holds back this many minutes. */ pest?: Boss | null; held?: number; compact?: boolean; onpick?: () => void; onopen?: () => void } = $props();
  const upTo = (m: number) => hm(Math.ceil(m));
  const pct = $derived(growing ? Math.min(100, (100 * growing.grown) / growing.need) : 0);
  const stage = $derived(growing ? growStage(growing.grown, growing.need) : 0);
  // Clean rounds grow twice as fast, so "left" is said in Good-round time, the honest middle
  const left = $derived(growing ? (growing.need - growing.grown) / T.grades.good.mult : 0);
</script>

{#if growing}
  <button type="button" class="gc" class:compact onclick={onopen} disabled={!onopen} aria-label="Growing now: {speciesOf(growing.species).name}, {Math.floor(pct)} percent grown">
    <span class="pic"><PlantPic plant={{ species: growing.species }} stage={Math.max(1, stage)} size={compact ? 58 : 92} close /></span>
    <span class="txt">
      <span class="lbl">Growing now</span>
      <span class="nm">{speciesOf(growing.species).name}</span>
      <span class="bar" aria-hidden="true"><span style="width: {pct}%"></span></span>
      <span class="sub">{pest ? `Half speed${held >= 1 ? `, ${upTo(held)} waiting` : ` until ${pest.the} is gone`}` : compact ? `About ${upTo(left)} to go` : `About ${upTo(left)} of focus to go`}</span>
    </span>
  </button>
{:else}
  <button type="button" class="gc empty" class:compact onclick={onpick} disabled={!onpick}>
    <span class="pic seed" aria-hidden="true"><svg viewBox="-20 -20 40 40" width={compact ? 40 : 60} height={compact ? 40 : 60}><ellipse cx="0" cy="6" rx="14" ry="4" fill="#4A3828"></ellipse><ellipse cx="1" cy="1" rx="5" ry="3.4" fill="#C9A27E" stroke="#1E1A14" stroke-width="1.2"></ellipse></svg></span>
    <span class="txt">
      <span class="lbl">Nothing growing</span>
      <span class="nm">Pick a plant to grow</span>
      <span class="sub">{bank >= 1 ? `${upTo(bank)} of growth is saved for it` : "Every focused minute grows it"}</span>
    </span>
  </button>
{/if}

<style>
  .gc { display: flex; gap: 12px; align-items: center; width: 100%; padding: 8px 14px 8px 8px; border-radius: var(--r-card); border: 1px solid var(--glass-line); background: rgba(241, 231, 210, 0.06); color: var(--cream); font: inherit; text-align: left; cursor: pointer; transition: background-color var(--t-quick); }
  .gc:disabled { cursor: default; }
  .gc:not(:disabled):hover { background: rgba(241, 231, 210, 0.12); }
  .gc:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
  /* a little window on the plant, with the light of the hour in it, so it stands out from the dark card */
  .pic { flex: none; display: grid; place-items: center; width: 100px; height: 100px; border-radius: 16px; overflow: hidden; background: linear-gradient(color-mix(in srgb, var(--sky0, #a8c8d8) 22%, #f6eed6), color-mix(in srgb, var(--world-ground, #76a05a) 24%, #efe6c4)); box-shadow: inset 0 0 0 1.5px rgba(30, 26, 20, 0.28); }
  .compact .pic { width: 62px; height: 62px; border-radius: 12px; }
  .txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
  .lbl { font-size: var(--fs-small); font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; color: var(--ink-soft); }
  .nm { font-size: var(--fs-body); font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .sub { text-wrap: balance; font-size: var(--fs-small); color: var(--ink-soft); }
  .bar { height: 7px; border-radius: 999px; background: rgba(20, 17, 12, 0.5); overflow: hidden; }
  .bar > span { display: block; height: 100%; border-radius: 999px; background: var(--leaf); transition: width 600ms var(--ease-out); }
  .empty .nm { color: var(--gold); }
  @media (prefers-reduced-motion: reduce) { .bar > span { transition: none; } }
</style>
