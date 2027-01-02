<script lang="ts">
  // Feeds Your map: the regions from content, how far along the path you are, the pests on it, and
  // which plants you have grown.
  import MapView, { type MapFace } from "./map/MapView.svelte";
  import type { Light } from "../ui/daylight";
  import Ascend from "../moments/Ascend.svelte";
  import { store } from "../game/store.svelte";
  import { T } from "../game/tuning";
  import { REGIONS, PEST_RULES, BASES, landName, region } from "../game/content";
  import { roundDamage, itemName } from "../game/engine";
  import { gearOf, hm } from "../game/view";
  import type { GardenPlant } from "../game/types";
  import { heroSvg } from "../art/hero";

  // preview: Dev "New region" plays the reveal again (in the Meadow it shows the Orchard opening)
  let { preview = false, onpreviewdone, L }: { preview?: boolean; onpreviewdone?: () => void; L: Light } = $props();
  const g = $derived(store.game);
  const look = $derived(store.look);
  const fake = $derived(preview && g.region === 0);
  const LANDS = REGIONS.length;
  // the eight regions are drawn on the map; everything after them is the wild lands, the ninth place
  const cur = $derived(fake ? 1 : Math.min(LANDS, g.region));
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const tool = $derived(g.items.find((i) => i.id === g.equipped.tool) ?? g.items[0]);
  const guardian = $derived(!fake && g.pest?.kind === "guardian" ? g.pest : null);
  const pathMin = $derived(fake ? T.pathStops(1).map((h) => h * 60) : g.stops);

  // the newest plant you grew of every kind, for its picture
  const own = $derived.by(() => { const m = new Map<string, GardenPlant>(); for (const p of g.garden) if ((m.get(p.species)?.finished ?? 0) <= p.finished) m.set(p.species, p); return m; });
  const regions = $derived((g.region >= LANDS ? [...REGIONS, region(g.region)] : REGIONS).map((r, i) => ({
    name: r.name, land: landName(i === LANDS ? g.region : i), min: i === cur ? pathMin[pathMin.length - 1] : T.pathStops(i).at(-1)! * 60,
    // the wild lands bring back visitors you know
    visitor: i < LANDS ? r.visitor : "",
    gear: Object.values(BASES).filter((b) => b.fromRegion === i && b.key !== "trowel").map((b) => b.name).join(", "),
    plants: r.species.map((s) => ({ key: s.key, name: s.name, grown: g.kindsFinished.has(s.key), own: own.get(s.key) ?? null })),
    guardian: r.guardian.name, guardianKey: r.guardian.key,
    rule: r.guardian.rule ? `${PEST_RULES[r.guardian.rule].name}: ${PEST_RULES[r.guardian.rule].rule}` : "No special rules. A straight fight to learn on.",
  })));

  // what happens next on the path, in words
  const next = $derived.by(() => {
    if (fake) return "";
    if (g.pest) return `${cap(g.pest.the)} is in your garden, so the path waits here. Beat it and you walk on.`;
    if (g.pestWaits) return `Pests keep away until ${g.pestWaits.title || g.pestWaits.subject} is over, and so does the path.`;
    if (!g.tutorialDone) return "The path starts once you've beaten your first pest.";
    const what = g.next.kind === "guardian" ? region(g.region).guardian.name.replace(/^(?!the )/i, "the ").replace(/^The /, "the ") : "a pest";
    return g.next.in < 1 ? `${cap(what)} turns up next round.` : `${cap(what)} is ${hm(g.next.in)} of focus further on.`;
  });

  // the region you just opened plays its reveal once; the drop from the guardian shows with it
  const revealKey = $derived(`map:${g.region}`);
  const dropLine = $derived.by(() => {
    for (const r of [...store.data.rounds].reverse()) {
      const o = g.outcomes.get(r.id);
      if (o?.regionOpened === g.region && o.drop) return `It dropped the ${itemName(o.drop).toLowerCase()}. ${Object.values(g.equipped).includes(o.drop.id) ? "You're already using it." : "It's in your gear, under Gardener."}`;
    }
    return "";
  });

  const M = $derived<MapFace>({
    cur, explored: fake ? 0 : Math.min(g.explored, pathMin[pathMin.length - 1]), total: g.totalMin,
    stops: pathMin.slice(0, -1).map((m, i) => ({ at: m / pathMin[pathMin.length - 1], passed: !fake && i < g.stop })),
    fight: guardian ? { hp: guardian.hp, max: guardian.max, rounds: Math.max(1, Math.ceil(guardian.hp / Math.max(1, roundDamage(tool, "good", store.data.settings.roundMin)))) } : null,
    next, regions, heroSvg: heroSvg(look, gearOf(g), "maph"),
    reveal: preview || (g.region > 0 && !store.data.seen[revealKey]), dropLine: fake ? "" : dropLine,
    ascendReady: !fake && g.ascendReady, ascensions: g.ascensions, peakLevel: g.peakLevel, level: g.level,
  });

  let ascendOpen = $state(false);
  const A = { openAscend: () => (ascendOpen = true), seenReveal: () => { if (preview) onpreviewdone?.(); else store.markSeen(revealKey); } };
</script>

<MapView {M} {A} {L} />
{#if ascendOpen}<Ascend onclose={() => (ascendOpen = false)} />{/if}
