<script lang="ts">
  // The background of a round: the same painted world as every tab, seen from one of four places.
  import World from "../ui/World.svelte";
  import NookScene from "./scenes/NookScene.svelte";
  import GreenhouseScene from "./scenes/GreenhouseScene.svelte";
  import type { Light } from "../ui/daylight";
  import type { SceneKey, Sprout } from "./look";

  let { scene, L, width, height, sprout = null }: { scene: SceneKey; L: Light; width: number; height: number; /** What you're growing, for a pot indoors. */ sprout?: Sprout | null } = $props();
</script>

<World {L} {width} {height} place={scene === "nook" ? "nook" : "round"} variant={scene === "sky" ? "sky" : "full"} />
{#if scene === "nook"}<NookScene {L} {width} {height} {sprout} />
{:else if scene === "greenhouse"}<GreenhouseScene {L} {width} {height} {sprout} />{/if}
