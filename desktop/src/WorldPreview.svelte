<script lang="ts">
  // Dev only: the paper garden at a chosen hour (?world&h=13), for checking the light.
  import World from "./ui/World.svelte";
  import { lightAt } from "./ui/daylight";
  const q = new URLSearchParams(location.search);
  const h = Number(q.get("h") ?? 13);
  const L = lightAt(Date.now(), h);
</script>
<div style="position: fixed; inset: 0"><World {L} width={innerWidth} height={innerHeight} /></div>
