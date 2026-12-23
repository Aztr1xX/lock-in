<script lang="ts">
  // The shared paper-garden world, as an opaque backdrop for a full-screen moment. It holds still, and the
  // sun and clouds keep to the sides, so nothing shows through behind the moment's own picture.
  import World from "./World.svelte";
  import { stage } from "./stage.svelte";
  import { lightAt } from "./daylight";
  const L = $derived(stage.L ?? lightAt(Date.now()));
</script>

<div class="wb" aria-hidden="true"><World {L} width={stage.w} height={stage.h} place="moment" calm /></div>

<style>
  .wb { position: absolute; inset: 0; overflow: hidden; }
  .wb :global(.world) { position: absolute; inset: 0; }
</style>
