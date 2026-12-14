<script lang="ts">
  // Dev only (?book): the seed book over the real world backdrop, filled with made-up plants.
  import SeedBook from "../garden/SeedBook.svelte";
  import { ALL_SPECIES } from "../game/engine";
  import { RARE_TRAITS } from "../game/content";
  import { plantColour } from "../art/plants";
  import type { GardenPlant } from "../game/types";
  const q = new URLSearchParams(location.search);
  const n = Number(q.get("book") || 120);
  const reach = Number(q.get("reach") || 4);
  const DAY = 86400000;
  let s = Number(q.get("seed") || 11);
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const start = Date.now() - n * DAY;
  const plants: GardenPlant[] = [];
  const pool = ALL_SPECIES.filter((sp) => sp.region <= reach);
  for (let i = 0; i < n; i++) {
    const sp = pool[Math.floor(r() * pool.length * (0.5 + 0.5 * i / n))];
    const at = start + i * DAY;
    plants.push({ id: `p${i}-${s}`, species: sp.key, region: sp.region, started: at - DAY, finished: at, rounds: 6, focusMin: 150, subjects: {}, best: null, golden: r() < 0.12, trait: r() < 0.06 ? RARE_TRAITS[Math.floor(r() * RARE_TRAITS.length)].key : null, nickname: "", spot: i });
  }
  if (q.has("all")) for (const sp of ALL_SPECIES.filter((x) => x.region === 0)) for (let k = 0; k < 40; k++) plants.push({ ...plants[0], id: `x${sp.key}${k}`, species: sp.key, region: 0 });
  // everything but the newest few has been seen before, so only those get a NEW stamp
  const fresh = Number(q.get("fresh") || 4);
  localStorage.setItem("lockin.bookSeen", JSON.stringify(plants.slice(0, -fresh).map((p) => `${p.species}|${plantColour(p)!.key}`)));
  const page = q.get("page");
</script>

<div style="position: fixed; inset: 0; background: linear-gradient(#9fc2d9, #cfe0c0 55%, #7ea35a)">
  <SeedBook {plants} reached={reach} onclose={() => {}} />
</div>
