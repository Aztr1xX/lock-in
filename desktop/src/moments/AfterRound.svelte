<script lang="ts">
  // What you see between a round and its break: the strike when there's a pest to hit, then at most
  // one full screen (moment.ts says which). `only` opens a single one, from a break card. The plain ending
  // isn't here: it plays on the round's own screen (round/Ending.svelte).
  import { store } from "../game/store.svelte";
  import { T } from "../game/tuning";
  import { BASES } from "../game/content";
  import { itemName, itemPerk, itemPower, roundDamage, resultWord, flagsOf } from "../game/engine";
  import { gearOf, strength } from "../game/view";
  import { heroSvg, strikeHeroSvg, gearSvg, type HeroGear } from "../art/hero";
  import { foeSvg, guardianSvg } from "../art/guardians";
  import { plantColour } from "../art/plants";
  import type { Item, RoundOutcome } from "../game/types";
  import StormPage from "../screens/StormPage.svelte";
  import Strike from "./Strike.svelte";
  import Choice from "./Choice.svelte";
  import Region from "./Region.svelte";
  import Loot from "./Loot.svelte";
  import Bloom from "./Bloom.svelte";
  import { playHappy } from "../lib/alerts";
  import { lift } from "../ui/motion";
  import { pouchNext, steps as stepsOf, type LootInfo, type Moment, type StrikeInfo } from "./moment";

  let { outcome, title = "Round done", only, ondone }: { outcome: RoundOutcome; title?: string; only?: Moment; ondone?: () => void } = $props();

  const g = $derived(store.game);
  const look = $derived(store.look);
  const STAR_SPOT: Record<string, string> = { rot: "slug", swarms: "aphids", brambles: "bindweed", birds: "slug", weather: "slug" };
  const RANK = { common: 0, uncommon: 1, rare: 2, heirloom: 3 } as const;
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

  // worked out once, when the outcome arrives
  const steps = $derived(only ? [only] : stepsOf(outcome).filter((x) => x !== "ending"));
  let at = $state(0);
  const step = $derived(steps[at]);
  let over = false; // it hands over once, also when a key is pressed while it fades
  function next() {
    if (over) return;
    if (at + 1 < steps.length) { at++; return; }
    over = true;
    ondone?.();
  }
  // one happy sound for the whole celebration: when the pest goes up in a puff, or the buds open
  let cheered = false;
  function cheer() { if (!cheered) { cheered = true; playHappy(); } }
  /** A key that's still held down from the screen before can't press a button on this one. */
  function held(e: KeyboardEvent) { if (e.repeat && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); e.stopPropagation(); } }
  $effect(() => { if (!steps.length) next(); });

  const storm = $derived(outcome.exams.find((h) => h.beaten)?.exam.id ?? "");

  // the plant that bloomed (the last, when there were more); is its kind or colour new to the seed book?
  const bloomed = $derived(outcome.blooms?.at(-1) ?? null);
  const bloomNew = $derived.by(() => {
    const b = bloomed;
    if (!b) return { kind: false, colour: false };
    const others = g.garden.filter((p) => p.id !== b.id && p.species === b.species);
    const cw = plantColour(b)?.key;
    return { kind: others.length === 0, colour: !others.some((p) => plantColour(p)?.key === cw) };
  });

  const S = $derived.by((): StrikeInfo | null => {
    const d = outcome.damage;
    if (!d) return null;
    const gear: HeroGear = { ...gearOf(g), tool: d.tool.base as HeroGear["tool"], toolRarity: d.tool.rarity, toolRegion: d.tool.region };
    // guardians stand taller than the small pests: scaled to stand on the same spot in their box
    const foe = d.boss.kind === "guardian"
      ? `<g transform="translate(25.3 -57) scale(0.647)">${guardianSvg(d.boss.key, "skg")}</g>`
      : foeSvg(d.boss.key, d.boss.family, "skr");
    const prod = d.bonuses.reduce((a, b) => a * b.x, 1), word = resultWord(outcome.grade, flagsOf(outcome.round));
    const rounds = Math.max(1, Math.ceil(d.after / Math.max(1, roundDamage(d.tool, "good", store.data.settings.roundMin))));
    return {
      title, grade: outcome.grade, tool: d.tool.base, raider: STAR_SPOT[d.boss.family] ?? "slug", beaten: d.beaten,
      before: d.before, after: d.after, max: d.boss.max, name: d.boss.name, the: d.boss.the,
      hit: word === "Round done" ? "A hit" : `${word} hit`, left: rounds === 1 ? "One more round to go" : `About ${rounds} more rounds to go`,
      extra: prod >= 1.9 ? "twice as hard" : prod <= 0.6 ? "its shield took half" : d.bonuses.some((b) => b.label === "shield broken") ? "shield broken" : "",
      loot: pouchNext(outcome) ? "" : outcome.drop ? itemName(outcome.drop) : outcome.loot === "packet" ? "A seed packet" : outcome.loot === "nectar" ? `${T.pouchNectar} Nectar` : "",
      heroSvg: strikeHeroSvg(look, gear, "skh"), raiderSvg: foe,
      shrubert: store.data.settings.shrubert,
    };
  });

  const I = $derived.by((): LootInfo | null => {
    const it = outcome.drop;
    if (!it) return null;
    const b = BASES[it.base];
    const on = g.equipped[b.slot] === it.id;
    // what it is compared with: what you're wearing, or what it just replaced
    const eq = (on
      ? g.items.filter((x) => x.slot === it.slot && x.id !== it.id && x.got <= it.got).sort((x, y) => itemPower(y) - itemPower(x))[0]
      : g.items.find((x) => x.id === g.equipped[b.slot])) as Item | undefined;
    const better = (a: number, c: number) => (a > c ? "#C4E08A" : "#F1E7D2");
    const rows: LootInfo["rows"] = [], bars: LootInfo["bars"] = [];
    if (b.slot === "tool" && eq) {
      bars.push({ name: `This ${itemName({ ...it, rarity: "common" }).toLowerCase()}`, pct: strength(it, g.items) }, { name: `Your ${itemName({ ...eq, rarity: "common" }).toLowerCase()}`, pct: strength(eq, g.items) });
    } else if (eq) {
      rows.push({ label: "Perk", old: itemPerk(eq), now: itemPerk(it), color: eq.base === it.base ? better(RANK[it.rarity], RANK[eq.rarity]) : "#F1E7D2" });
    }
    const dupe = !on && !!eq && eq.base === it.base && RANK[it.rarity] <= RANK[eq.rarity] && it.region <= eq.region;
    return {
      rarity: it.rarity, name: itemName({ ...it, rarity: "common" }), held: b.slot === "tool", from: it.from, heroSvg: heroSvg(look, gearOf(g), "lth"),
      slotName: [cap(b.slot), itemPerk(it)].filter(Boolean).join(" · "),
      svg: gearSvg(b.slot, b.art, it.rarity, look, "lti", it.region),
      compareText: eq ? `Compared with your ${itemName(eq).toLowerCase()}` : "",
      rows, bars, on, dupe, dupeText: `You already have one at least this good, so this is a spare.`,
      note: outcome.win?.boss.kind === "tutorial" ? "You beat your first pest. Gardener has opened in the bar at the top. Your gear and abilities live there."
        : outcome.win?.boss.kind === "guardian" ? "" : `Three finds in a row below Rare, and the next one is Rare or better.`,
    };
  });
</script>

<svelte:window onkeydowncapture={held} />
<div class="moment" out:lift|global>
  {#if step === "strike" && S}<Strike {S} onnext={next} onbeaten={cheer} />
  {:else if step === "storm" && storm}<StormPage examId={storm} onclose={next} moment />
  {:else if step === "region"}<Region onnext={next} />
  {:else if step === "choice" && outcome.choice !== undefined}<Choice pair={outcome.choice} onnext={next} />
  {:else if step === "bloom" && bloomed}<Bloom plant={bloomed} more={outcome.blooms!.length - 1} newKind={bloomNew.kind} newColour={bloomNew.colour} onopen={cheer} onnext={next} />
  {:else if (step === "gear" || step === "firstWin") && I && outcome.drop}<Loot {I} onnext={next}
      onequip={() => store.choose("equip", { item: outcome.drop!.id })} />
  {/if}
</div>

<style>
  .moment { position: absolute; inset: 0; z-index: 30; }
</style>
