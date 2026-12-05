<script lang="ts">
  // The shared paper-garden world, as an opaque backdrop for a full-screen moment.
  import World from "./World.svelte";
  import { stage } from "./stage.svelte";
  import { lightAt } from "./daylight";
  const L = $derived(stage.L ?? lightAt(Date.now()));
</script>

<div class="wb" aria-hidden="true"><World {L} width={stage.w} height={stage.h} /></div>

<style>
  .wb { position: absolute; inset: 0; overflow: hidden; }
  .wb :global(.world) { position: absolute; inset: 0; }
</style>
