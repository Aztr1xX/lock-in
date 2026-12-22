<script lang="ts">
  // Feeds Your map: the regions from content, how far along the path you are, the pests on it, and
  // which plants you have grown.
  import MapView from "./map/MapView.svelte";
  import type { Light } from "../ui/daylight";
  import Ascend from "../moments/Ascend.svelte";
  import { store } from "../game/store.svelte";
  import { T } from "../game/tuning";
  import { REGIONS, PEST_RULES, BASES, region } from "../game/content";
  import { roundDamage, itemName, ALL_SPECIES } from "../game/engine";
  import { gearOf, hm } from "../game/view";
  import { heroSvg } from "../art/hero";
  import { guardianSvg, GUARDIAN_HEAD_BOX } from "../art/guardians";

  // preview: Dev "New region" plays the reveal again (in the Meadow it shows the Orchard opening)
  let { preview = false, onpreviewdone, L }: { preview?: boolean; onpreviewdone?: () => void; L: Light } = $props();
  const g = $derived(store.game);
  const look = $derived(store.look);
  const fake = $derived(preview && g.region === 0);
  const cur = $derived(Math.min(REGIONS.length - 1, fake ? 1 : g.region));
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const tool = $derived(g.items.find((i) => i.id === g.equipped.tool) ?? g.items[0]);
  const guardian = $derived(!fake && g.pest?.kind === "guardian" ? g.pest : null);
  const pathMin = $derived(fake ? T.pathStops(1).map((h) => h * 60) : g.stops);

  // in the wild lands the last map region stands for the land you are in: its guardian and health
  const regions = $derived(REGIONS.map((r0, i) => (i === cur && g.region >= REGIONS.length ? region(g.region) : r0)).map((r, i) => ({
    name: r.name, tag: r.tag, hours: i === cur ? pathMin[pathMin.length - 1] / 60 : T.pathStops(i).at(-1)!, visitor: r.visitor,
    gear: Object.values(BASES).filter((b) => b.fromRegion === i && b.key !== "trowel").map((b) => b.name).join(", "),
    species: r.species.map((s) => s.name), guardian: r.guardian.name,
    rule: r.guardian.rule ? `${PEST_RULES[r.guardian.rule].name}: ${PEST_RULES[r.guardian.rule].rule}` : "No special rules. A straight fight to learn on.",
  })));

  const gKey = (i: number) => (i === cur && !fake && g.region >= REGIONS.length ? region(g.region) : REGIONS[i]).guardian.key;
  // species you have grown to full size at least once, per region
  const found = $derived.by(() => {
    const keys = new Set(g.garden.map((p) => p.species));
    return REGIONS.map((_, i) => ALL_SPECIES.filter((s) => s.region === i && keys.has(s.key)).length);
  });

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
      if (o?.regionOpened === g.region && o.drop) return `It dropped the ${itemName(o.drop).toLowerCase()}. ${Object.values(g.equipped).includes(o.drop.id) ? "You're already using it." : "It's in your gear, under Hero."}`;
    }
    return "";
  });

  const M = $derived({
    cur, wild: g.region >= REGIONS.length ? region(g.region).name : "",
    explored: fake ? 0 : Math.min(g.explored, pathMin[pathMin.length - 1]) / 60, total: g.totalMin / 60,
    stops: pathMin.slice(0, -1).map((m, i) => ({ at: m / pathMin[pathMin.length - 1], passed: !fake && i < g.stop })),
    fight: guardian ? { hp: guardian.hp, max: guardian.max, rounds: Math.max(1, Math.ceil(guardian.hp / Math.max(1, roundDamage(tool, "good", store.data.settings.roundMin)))) } : null,
    next, found, regions,
    heroSvg: heroSvg(look, gearOf(g), "maph"),
    guardianSvg: guardianSvg(gKey(cur), "mapg"), guardianBox: GUARDIAN_HEAD_BOX[gKey(cur)],
    guardianSvgs: REGIONS.map((_, i) => guardianSvg(gKey(i), "mapp" + i)), guardianBoxes: REGIONS.map((_, i) => GUARDIAN_HEAD_BOX[gKey(i)]),
    reveal: preview || (g.region > 0 && !store.data.seen[revealKey]), dropLine: fake ? "" : dropLine,
    ascendReady: !fake && g.ascendReady, ascensions: g.ascensions, peakLevel: g.peakLevel, level: g.level,
  });

  let ascendOpen = $state(false);
  const A = { openAscend: () => (ascendOpen = true), seenReveal: () => { if (preview) onpreviewdone?.(); else store.markSeen(revealKey); } };
</script>

<MapView {M} {A} {L} />
{#if ascendOpen}<Ascend onclose={() => (ascendOpen = false)} />{/if}
