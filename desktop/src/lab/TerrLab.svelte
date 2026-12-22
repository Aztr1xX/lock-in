<script lang="ts">
  // Dev only (?terr): the real terraced garden filled with made-up plants, for checking plant art.
  import Terraces from "../garden/Terraces.svelte";
  import { lightAt } from "../ui/daylight";
  import { ALL_SPECIES } from "../game/engine";
  import { RARE_TRAITS } from "../game/content";
  import type { GardenPlant } from "../game/types";
  const q = new URLSearchParams(location.search);
  const n = Number(q.get("terr") || 60);
  const hour = Number(q.get("hour") || 14);
  const L = lightAt(Date.now(), hour);
  const DAY = 86400000;
  let s = Number(q.get("seed") || 5);
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const start = Date.now() - n * DAY;
  const plants: GardenPlant[] = [];
  for (let i = 0; i < n; i++) {
    // like a real garden: early plants from the first regions, later ones from further on
    const reach = Math.min(ALL_SPECIES.length, 12 + Math.floor((i / Math.max(1, n)) * ALL_SPECIES.length));
    const sp = ALL_SPECIES[Math.floor(r() * reach)];
    const at = start + i * DAY;
    plants.push({ id: `p${i}-${s}`, species: sp.key, region: sp.region, started: at - DAY, finished: at, rounds: 6, focusMin: 150, subjects: {}, best: null, golden: r() < 0.12, trait: r() < 0.05 ? RARE_TRAITS[Math.floor(r() * RARE_TRAITS.length)].key : null, nickname: "", spot: i });
  }
  const growing = { id: "g", species: "tulip", started: Date.now(), grown: 300, need: 480, rounds: 3, focusMin: 75, cleanMin: 50, subjects: {}, best: null };
  let w = $state(window.innerWidth), h = $state(window.innerHeight);
</script>

<svelte:window bind:innerWidth={w} bind:innerHeight={h} />
<div style="width: {w}px; height: {h}px; position: relative; background: #7ea35a">
  <Terraces {plants} growing={growing as any} width={Math.min(w, 940)} height={h} {L} selId={null} filtering={false} matches={() => true} ornaments={[]} onselect={() => {}} focus={null} />
</div>
