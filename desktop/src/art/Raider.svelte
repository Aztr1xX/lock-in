<script lang="ts">
  import { uniqueId } from "./hero";
  import { foeSvg } from "./guardians";
  // kind is the raider's key; family picks the look for raiders without a drawing of their own
  let { kind, family = "rot", width = 180, class: cls = "" }: { kind: string; family?: string; width?: number; class?: string } = $props();
  const fid = uniqueId("rd");
  const svg = $derived(foeSvg(kind, family, fid));
</script>

<svg class="raider-art {cls}" viewBox="0 0 180 112" width={width} height={Math.round((width * 112) / 180)} style="overflow: visible" aria-hidden="true">{@html svg}</svg>
