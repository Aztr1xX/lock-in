<script lang="ts" module>
  let n = 0;
</script>

<script lang="ts">
  // The picture of one ability.
  import { abilityArt } from "../art/abilities";
  import { paintFilter } from "../art/plants";
  let { key, size = 122 }: { key: string; size?: number } = $props();
  const id = `ab-p${n++}`;
</script>

<svg viewBox="0 0 120 116" width={size} height={Math.round((size * 116) / 120)} aria-hidden="true" style="overflow: visible"><defs>{@html paintFilter(id)}</defs>{@html abilityArt(key, id)}</svg>
