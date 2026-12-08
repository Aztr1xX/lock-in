<script lang="ts">
  // Dev only (?bloom=species&tier=0|1|2&golden=1&trait=key): the bloom moment with a made-up plant.
  import Bloom from "../moments/Bloom.svelte";
  import { plantColour } from "../art/plants";
  import type { GardenPlant } from "../game/types";
  const q = new URLSearchParams(location.search);
  const species = q.get("bloom") || "tulip";
  const tier = Number(q.get("tier") || 0);
  let id = "b0";
  for (let i = 0; i < 5000; i++) { if (plantColour({ species, id: `b${i}` })!.tier === tier) { id = `b${i}`; break; } }
  const plant: GardenPlant = { id, species, region: 0, started: Date.now() - 864e5, finished: Date.now(), rounds: 8, focusMin: 200, subjects: {}, best: null, golden: q.get("golden") === "1", trait: q.get("trait"), nickname: "", spot: 0 };
  let key = $state(0);
</script>

<div style="position: fixed; inset: 0">
  {#key key}<Bloom {plant} newColour={q.get("new") !== "0"} cleanShare={0.78} onnext={() => key++} onbook={() => {}} />{/key}
</div>
