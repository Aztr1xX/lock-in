<script lang="ts">
  // What the fence, cottage, path and hedge would look like together: a corner of the real world, drawn by
  // the code that draws it on Home (ui/land.ts), or the front of the Garden tab when it's about the hedge.
  import { DAY, frontLawn, hedgeTile, LAWN } from "./ground";
  import { gardenLand } from "../ui/land";
  import { GLOW } from "../ui/scenery";
  import type { YardPart } from "../game/extras";
  import { yardHedge, yardStyle, type Yard } from "../ui/yard";

  let { yard, part, label }: { yard: Yard; part: YardPart; label: string } = $props();
  const id = $props.id();
  const style = $derived(yardStyle(yard)), leaves = $derived(yardHedge(yard));
  const W = 850, H = 200, THICK = 46;
  const hedge = $derived(part === "hedge");
  // where to stand: back a little for the whole cottage, and down by the bend for the path
  const VIEW = { fence: "556 474 527 196", cottage: "556 436 527 196", path: "500 560 640 238", hedge: "" };
</script>

<div class="view" role="img" aria-label={label} style="background: {hedge ? LAWN : DAY.sky2}">
  {#if hedge}
    <svg viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMid slice"><g transform="translate(0 {THICK})">{@html frontLawn(W, H - THICK, 110, leaves, style)}</g></svg>
    <div class="across" style="background-image: {hedgeTile(false, THICK, leaves, 6)}"></div>
    <div class="down" style="background-image: {hedgeTile(true, THICK, leaves, 3)}"></div>
    <div class="down right" style="background-image: {hedgeTile(true, THICK, leaves, 4)}"></div>
  {:else}
    <svg viewBox={VIEW[part]} preserveAspectRatio="xMidYMid slice"><defs>{@html GLOW}</defs>{@html gardenLand(DAY, style, id)}</svg>
  {/if}
</div>

<style>
  .view { position: relative; flex: none; height: 200px; overflow: hidden; border-radius: var(--r-card); }
  svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  .across, .down { position: absolute; left: 0; top: 0; }
  .across { right: 0; height: 46px; background-repeat: repeat-x; }
  .down { bottom: 34px; width: 46px; background-repeat: repeat-y; }
  .down.right { left: auto; right: 0; }
</style>
