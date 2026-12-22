<script lang="ts">
  // A new region: the map clears the fog from it.
  import WorldBackdrop from "../ui/WorldBackdrop.svelte";
  import MapPage from "../screens/MapPage.svelte";
  import { stage } from "../ui/stage.svelte";
  import { lightAt } from "../ui/daylight";
  let { onnext }: { onnext: () => void } = $props();
</script>

<svelte:window onkeydown={(e) => { if (e.key === "Escape") onnext(); }} />
<WorldBackdrop />
<MapPage L={stage.L ?? lightAt(Date.now())} />
<button type="button" onclick={onnext}>Continue</button>

<style>
  button { position: absolute; top: 24px; left: 50%; translate: -50% 0; height: 46px; padding: 0 28px; border: 0; border-radius: var(--r-pill); background: var(--cta); color: #fbf4e4; box-shadow: 0 3px 0 var(--cta-shadow); font: 600 var(--fs-body) var(--font-body); cursor: pointer; }
  button:hover { background: var(--cta-hi); }
  button:focus-visible { outline: 3px solid var(--focus); outline-offset: 3px; }
</style>
