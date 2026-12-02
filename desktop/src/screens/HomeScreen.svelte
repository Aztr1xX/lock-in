<script lang="ts">
  // Feeds Home with the game, your gardener and the actions it can take.
  import Home from "./Home.svelte";
  import { store } from "../game/store.svelte";
  import { heroSvg, heroSideSvg } from "../art/hero";
  import { foeSvg } from "../art/guardians";
  import { stormCloud, RAINBOW } from "../art/skystorm";
  import { dayKey, weekKey, addDays, speciesOf, growStage } from "../game/engine";
  import { plantSvg, soilSvg } from "../art/plants";
  import * as V from "../game/view";
  import { loadSites, blockedHosts } from "../lib/sites";

  let { stageW, stageH, siegeAnim = null, lastWin = null, lastDrop = null, cameras = [], camId = "", guard = "ok", onstart, onpress, oncancel, onplot, onstrip, onpickcam, onsetupguard }:
    { stageW: number; stageH: number; siegeAnim?: "arrive" | "win" | null; lastWin?: any; lastDrop?: any; cameras?: { id: string; name: string }[]; camId?: string; guard?: "ok" | "missing" | "unknown";
      onstart?: () => void; onpress?: () => void; oncancel?: () => void; onplot?: (i: number) => void; onstrip?: (a: string, arg?: string) => void; onpickcam?: (id: string) => void; onsetupguard?: () => void } = $props();

  const g = $derived(store.game);
  // the gardener faces you, and turns side-on toward a raider while one is on its way or camped
  const hero = $derived((g.siege || g.raiderDue || siegeAnim ? heroSideSvg : heroSvg)(store.data.profile.look, V.gearOf(g), "homehero", { armClass: "h-arm" }));
  let siteCount = $state(0);
  try { siteCount = blockedHosts(loadSites()).length; } catch { siteCount = 0; }

  const helpers = $derived({
    ...V,
    growSvg: (p: any) => plantSvg({ species: p.species }, Math.max(1, growStage(p.grown, p.need))),
    seedSvg: () => plantSvg({ species: "daisy" }, 0),
    speciesName: (k: string) => speciesOf(k).name,
    weekKey, addDays,
    soilSvg: () => soilSvg(32, 8),
    raiderSvg: (k: string, f: string) => foeSvg(k, f, "homeraider"),
    stormCloud, rainbow: RAINBOW, dayKey: (t: number) => dayKey(t),
    toScreen: (x: number, y: number) => {
      const s = Math.max(stageW / 1280, stageH / 800);
      return { left: (x - 640) * s + stageW / 2, top: stageH - (800 - y) * s };
    },
  });
</script>

<Home game={g} data={store.data} now={store.now} {helpers} heroSvg={hero} {siegeAnim} {lastWin} {lastDrop} {cameras} {camId} {guard}
  blockTitle={siteCount ? `Blocks ${siteCount} sites during focus` : "Blocks distracting sites during focus"}
  setSettings={(p: any) => store.setSettings(p)} addExam={(e: any) => store.addExam(e)}
  {onstart} {onpress} {oncancel} {onplot} {onstrip} {onpickcam} {onsetupguard} />
