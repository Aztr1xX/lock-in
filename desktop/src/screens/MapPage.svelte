<script lang="ts">
  // Feeds Your map and the guardian at the gate: regions from content, how far you have explored,
  // the guardian fight, and which plants you have grown. The gate opens by itself the first
  // time a guardian is waiting, and again from its icon on the map.
  import MapView from "./map/MapView.svelte";
  import type { Light } from "../ui/daylight";
  import Gate from "../moments/Gate.svelte";
  import Ascend from "../moments/Ascend.svelte";
  import { ACT_REGIONS } from "../game/extras";
  import { store } from "../game/store.svelte";
  import { T } from "../game/tuning";
  import { REGIONS, MECHANICS, BASES, region } from "../game/content";
  import { previewDamage, itemName, ALL_SPECIES } from "../game/engine";
  import { gearOf } from "../game/view";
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

  // in the wild lands the last map region stands for the land you are in: its guardian and health
  const regions = $derived(REGIONS.map((r0, i) => (i === cur && g.region >= REGIONS.length ? region(g.region) : r0)).map((r, i) => ({
    name: r.name, tag: r.tag, hours: i === cur ? g.exploreNeed / 60 : T.regionHours(i), material: r.material, visitor: r.visitor,
    gear: Object.values(BASES).filter((b) => b.fromRegion === i && b.key !== "trowel").map((b) => b.name).join(", "),
    species: r.species.map((s) => s.name), guardian: r.guardian.name, family: cap(r.guardian.family),
    mech: r.guardian.mechanics.length ? r.guardian.mechanics.map((m) => `${MECHANICS[m].name}: ${MECHANICS[m].rule}`).join(" ") : "No special rules. A straight fight to learn on.",
    hp: Math.round(T.guardianHp(i === cur ? g.region : i) * (r.guardian.mechanics.length ? T.mechanicHpShare : 1)),
  })));

  const gKey = (i: number) => (i === cur && !fake && g.region >= REGIONS.length ? region(g.region) : REGIONS[i]).guardian.key;
  // species you have grown to full size at least once, per region
  const found = $derived.by(() => {
    const keys = new Set(g.garden.map((p) => p.species));
    return REGIONS.map((_, i) => ALL_SPECIES.filter((s) => s.region === i && keys.has(s.key)).length);
  });

  function estimate(family: string, hp: number) {
    const clean = previewDamage({ family: family as never }, tool, "clean", store.data.settings.roundMin);
    const good = previewDamage({ family: family as never }, tool, "good", store.data.settings.roundMin);
    return { clean: Math.max(1, Math.ceil(hp / Math.max(1, clean))), good: Math.max(1, Math.ceil(hp / Math.max(1, good))) };
  }
  const gd = $derived(region(g.region).guardian);
  const strong = $derived(BASES[tool.base].family === gd.family);

  // the region you just opened plays its reveal once; the drop from the guardian shows with it
  const revealKey = $derived(`map:${g.region}`);
  const dropName = $derived.by(() => {
    for (const r of [...store.data.rounds].reverse()) {
      const o = g.outcomes.get(r.id);
      if (o?.regionOpened === g.region && o.drop) return itemName(o.drop);
    }
    return "";
  });

  const M = $derived({
    cur, wild: g.region >= REGIONS.length ? region(g.region).name : "",
    explored: fake ? 0 : g.explored / 60, total: g.totalMin / 60,
    gate: fake ? "locked" : g.guardian ? "fighting" : g.guardianReady ? "ready" : "locked",
    fightHp: g.guardian?.hp ?? 0, siegeOn: !!g.siege,
    found, regions,
    heroSvg: heroSvg(look, gearOf(g), "maph"),
    guardianSvg: guardianSvg(gKey(cur), "mapg"), guardianBox: GUARDIAN_HEAD_BOX[gKey(cur)],
    guardianSvgs: REGIONS.map((_, i) => guardianSvg(gKey(i), "mapp" + i)), guardianBoxes: REGIONS.map((_, i) => GUARDIAN_HEAD_BOX[gKey(i)]),
    roundsText: (() => { const e = estimate(REGIONS[cur].guardian.family, fake ? T.guardianHp(cur) : g.guardian?.hp ?? T.guardianHp(g.region)); return `about ${e.clean} Clean rounds`; })(),
    toolNote: strong ? `Your ${BASES[tool.base].name} ${BASES[tool.base].name.endsWith("s") ? "are" : "is"} strong against ${gd.family}.` : "",
    reveal: preview || (g.region > 0 && !store.data.seen[revealKey]), dropName: fake ? "" : dropName,
    ascendReady: !fake && g.ascendReady, ascensions: g.ascensions, peakLevel: g.peakLevel, level: g.level, act: Math.floor(g.region / ACT_REGIONS) + 1,
  });

  let gateOpen = $state(false);
  const gateKey = $derived(`gate:${g.region}`);
  $effect(() => { if (g.guardianReady && !g.guardian && !store.data.seen[gateKey] && !M.reveal) gateOpen = true; });
  function closeGate() { gateOpen = false; store.markSeen(gateKey); }

  const challenge = () => store.choose("challenge", {});
  let ascendOpen = $state(false);
  const A = { challenge, openAscend: () => (ascendOpen = true), seenReveal: () => { if (preview) onpreviewdone?.(); else store.markSeen(revealKey); }, openGate: () => (gateOpen = true) };

  const G = $derived.by(() => {
    const gHp = Math.round(T.guardianHp(g.region) * (gd.mechanics.length ? T.mechanicHpShare : 1));
    const e = estimate(gd.family, g.guardian?.hp ?? gHp);
    const tb = BASES[tool.base];
    const next = region(g.region + 1);
    return {
      name: gd.name, the: gd.name.startsWith("The ") ? gd.name : `the ${gd.name}`,
      title: `${gd.name.startsWith("The ") ? gd.name : "The " + gd.name} blocks the gate`,
      region: region(g.region).name, next: next.name, family: cap(gd.family),
      hp: g.guardian?.hp ?? gHp, max: g.guardian?.max ?? gHp,
      fighting: !!g.guardian, siegeOn: !!g.siege,
      gains: `${next.species.length} new plants to grow`,
      recipe: (() => { const n = Object.values(BASES).filter((b) => b.fromRegion === g.region + 1).map((b) => b.name); return n.length ? `New gear: ${n.join(", ")}` : ""; })(),
      mainLine: `Guardians are the big fights between regions. It takes about ${e.clean} Clean rounds or ${e.good} Good ones with your ${tb.name}${strong ? `, which ${tb.name.endsWith("s") ? "are" : "is"} strong against ${gd.family}` : ""}. It never pauses your garden, and it waits until you are ready.`,
      heroSvg: heroSvg(look, gearOf(g), "gateh"), guardianSvg: guardianSvg(gd.key, "gateg"),
    };
  });
  const GA = { challenge, close: closeGate };
</script>

<MapView {M} {A} {L} />
{#if gateOpen && g.region < REGIONS.length}<div class="overlay"><Gate {G} A={GA} /></div>{/if}
{#if ascendOpen}<Ascend onclose={() => (ascendOpen = false)} />{/if}

<style>
  .overlay { position: absolute; inset: 0; z-index: 30; }
</style>
