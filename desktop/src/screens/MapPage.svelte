<script lang="ts">
  // Feeds Your map and the guardian at the gate: regions from content, how far you have explored,
  // the guardian fight, and which species you have planted. The gate opens by itself the first
  // time a guardian is waiting, and again from its icon on the map.
  import Map from "./Map.svelte";
  import Gate from "../moments/Gate.svelte";
  import { store } from "../game/store.svelte";
  import { T } from "../game/tuning";
  import { REGIONS, MECHANICS, BASES, region } from "../game/content";
  import { previewDamage, itemName, ALL_SPECIES } from "../game/engine";
  import { gearOf } from "../game/view";
  import { heroSvg } from "../art/hero";
  import { guardianSvg, GUARDIAN_HEAD_BOX } from "../art/guardians";

  // preview: Dev "New region" plays the reveal again (in the Meadow it shows the Orchard opening)
  let { preview = false, onpreviewdone }: { preview?: boolean; onpreviewdone?: () => void } = $props();
  const g = $derived(store.game);
  const look = $derived(store.data.profile.look);
  const fake = $derived(preview && g.region === 0);
  const cur = $derived(Math.min(REGIONS.length - 1, fake ? 1 : g.region));
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const tool = $derived(g.items.find((i) => i.id === g.equipped.tool) ?? g.items[0]);

  const regions = $derived(REGIONS.map((r, i) => ({
    name: r.name, tag: r.tag, hours: i === cur ? g.exploreNeed / 60 : T.regionHours(i), material: r.material, visitor: r.visitor,
    plots: i === 0 ? `${T.startPlots} plots to start` : `+${T.plotsPerRegion} plots`,
    species: r.species.map((s) => s.name), guardian: r.guardian.name, family: cap(r.guardian.family),
    mech: r.guardian.mechanics.length ? r.guardian.mechanics.map((m) => `${MECHANICS[m].name}: ${MECHANICS[m].rule}`).join(" ") : "No special rules. A straight fight to learn on.",
    hp: T.guardianHp(i), recipe: r.recipe ? cap(BASES[r.recipe]?.name ?? r.recipe) : "",
  })));

  // species you have planted at least once, per region
  const found = $derived.by(() => {
    const keys = new Set<string>();
    for (const c of store.data.choices) if (c.kind === "plant" && !g.rejected.some((x) => x.choice.id === c.id)) keys.add(c.species);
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
    guardianSvg: guardianSvg(REGIONS[cur].guardian.key, "mapg"), guardianBox: GUARDIAN_HEAD_BOX[REGIONS[cur].guardian.key],
    guardianSvgs: REGIONS.map((r, i) => guardianSvg(r.guardian.key, "mapp" + i)), guardianBoxes: REGIONS.map((r) => GUARDIAN_HEAD_BOX[r.guardian.key]),
    roundsText: (() => { const e = estimate(REGIONS[cur].guardian.family, fake ? T.guardianHp(cur) : g.guardian?.hp ?? T.guardianHp(g.region)); return `about ${e.clean} Clean rounds`; })(),
    toolNote: strong ? `Your ${BASES[tool.base].name} ${BASES[tool.base].name.endsWith("s") ? "are" : "is"} strong against ${gd.family}.` : "",
    reveal: preview || (g.region > 0 && !store.data.seen[revealKey]), dropName: fake ? "" : dropName,
  });

  let gateOpen = $state(false);
  const gateKey = $derived(`gate:${g.region}`);
  $effect(() => { if (g.guardianReady && !g.guardian && !store.data.seen[gateKey] && !M.reveal) gateOpen = true; });
  function closeGate() { gateOpen = false; store.markSeen(gateKey); }

  const challenge = () => store.choose("challenge", {});
  const A = { challenge, seenReveal: () => { if (preview) onpreviewdone?.(); else store.markSeen(revealKey); }, openGate: () => (gateOpen = true) };

  const G = $derived.by(() => {
    const e = estimate(gd.family, g.guardian?.hp ?? T.guardianHp(g.region));
    const tb = BASES[tool.base];
    const next = region(g.region + 1);
    return {
      name: gd.name, the: gd.name.startsWith("The ") ? gd.name : `the ${gd.name}`,
      title: `${gd.name.startsWith("The ") ? gd.name : "The " + gd.name} blocks the gate`,
      region: region(g.region).name, next: next.name, family: cap(gd.family),
      hp: g.guardian?.hp ?? T.guardianHp(g.region), max: g.guardian?.max ?? T.guardianHp(g.region),
      fighting: !!g.guardian, siegeOn: !!g.siege,
      gains: `+${T.plotsPerRegion} plots, 4 new species`,
      recipe: next.recipe ? `${cap(BASES[next.recipe]?.name ?? next.recipe)} recipe` : "",
      mainLine: `Guardians are the big fights between regions. It takes about ${e.clean} Clean rounds or ${e.good} Good ones with your ${tb.name}${strong ? `, which ${tb.name.endsWith("s") ? "are" : "is"} strong against ${gd.family}` : ""}. It never pauses your garden, and it waits until you are ready.`,
      heroSvg: heroSvg(look, gearOf(g), "gateh"), guardianSvg: guardianSvg(gd.key, "gateg"),
    };
  });
  const GA = { challenge, close: closeGate };
</script>

<div class="scroll"><Map {M} {A} /></div>
{#if gateOpen && g.region < REGIONS.length}<div class="overlay"><Gate {G} A={GA} /></div>{/if}

<style>
  .scroll { position: absolute; inset: 0; overflow-y: auto; display: flex; flex-direction: column; }
  .scroll > :global(.dc-root) { flex: 1 0 auto; display: flex; flex-direction: column; }
  .scroll > :global(.dc-root > div:first-child) { flex: 1 0 auto; }
  .overlay { position: absolute; inset: 0; z-index: 30; }
</style>
