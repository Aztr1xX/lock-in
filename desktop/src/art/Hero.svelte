<script lang="ts">
  // Your gardener, drawn from the same parts as the mockups.
  import { heroSvg, uniqueId, type HeroGear } from "./hero";
  import type { Look } from "../game/types";
  import "./art.css";

  let { look, gear, move = "idle", face = "calm", width = 176, armClass, label, class: cls = "" }:
    { look: Look; gear: HeroGear; move?: "idle" | "cheer" | "still"; face?: "calm" | "alert" | "surprised" | "determined" | "worried" | "happy"; width?: number; armClass?: string; label?: string; class?: string } = $props();
  const fid = uniqueId("hero");
  const svg = $derived(heroSvg(look, gear, fid, { armClass }));
</script>

<svg class="hero-art {move === 'still' ? '' : 'hi-' + move} {cls}" viewBox="0 0 176 200" width={width} height={Math.round((width * 200) / 176)} style="overflow: visible"
  role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : "true"}>
  <g transform="translate(14 -6)"><g class="hx-{face}">{@html svg}</g></g>
</svg>
