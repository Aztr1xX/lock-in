<script lang="ts">
  import { raiderSvg, uniqueId, type RaiderArt } from "./hero";
  let { kind, width = 180, class: cls = "" }: { kind: RaiderArt; width?: number; class?: string } = $props();
  const fid = uniqueId("rd");
  const svg = $derived(raiderSvg(kind, fid));
</script>

<svg class="raider-art {cls}" viewBox="0 0 180 112" width={width} height={Math.round((width * 112) / 180)} style="overflow: visible" aria-hidden="true">{@html svg}</svg>
