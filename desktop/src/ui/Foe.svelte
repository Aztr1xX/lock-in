<script lang="ts" module>
  let n = 0;
</script>

<script lang="ts">
  // A pest's portrait: the small ones from the hedge, or a guardian.
  import { foeSvg, guardianSvg, GUARDIAN_HEAD_BOX } from "../art/guardians";
  import { fit } from "../lib/fit";
  import type { Boss } from "../game/types";
  let { boss, size = 46 }: { boss: Pick<Boss, "kind" | "key" | "family">; size?: number } = $props();
  const id = `foe${n++}`;
</script>

{#if boss.kind === "guardian"}
  <svg viewBox={GUARDIAN_HEAD_BOX[boss.key]} width={size} height={size} aria-hidden="true">{@html guardianSvg(boss.key, id)}</svg>
{:else}
  <svg use:fit width={size} height={size} aria-hidden="true" style="overflow: visible">{@html foeSvg(boss.key, boss.family, id)}</svg>
{/if}
