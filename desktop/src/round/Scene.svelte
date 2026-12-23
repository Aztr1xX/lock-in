<script lang="ts">
  // The background of a round: the same painted world as every tab, seen from one of four places.
  import World from "../ui/World.svelte";
  import NookScene from "./scenes/NookScene.svelte";
  import GreenhouseScene from "./scenes/GreenhouseScene.svelte";
  import type { Light } from "../ui/daylight";
  import type { SceneKey } from "./look";

  let { scene, L, width, height }: { scene: SceneKey; L: Light; width: number; height: number } = $props();
</script>

<!-- a few of your own plants stand by the fence in the garden scene; the other scenes keep them out of sight -->
<World {L} {width} {height} place="round" variant={scene === "sky" ? "sky" : "full"} plants={scene === "garden" ? "round" : "none"} />
{#if scene === "nook"}<NookScene {L} {width} {height} />
{:else if scene === "greenhouse"}<GreenhouseScene {L} {width} {height} />{/if}
