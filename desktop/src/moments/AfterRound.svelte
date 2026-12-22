<script lang="ts">
  // What you see between a round and its break: the strike when there's a pest to hit, then at most
  // one full screen (moment.ts says which). `only` opens a single one again, from a break card.
  import { store } from "../game/store.svelte";
  import { T } from "../game/tuning";
  import { BASES } from "../game/content";
  import { itemName, itemPerk, itemPower, fmtPower, roundDamage, resultWord, flagsOf } from "../game/engine";
  import { gearOf } from "../game/view";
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
  import { fullScreen, type Moment } from "./moment";

  let { outcome, title = "Round done", only, ondone }: { outcome: RoundOutcome; title?: string; only?: Moment; ondone?: () => void } = $props();

  const g = $derived(store.game);
  const look = $derived(store.look);
  const STAR_SPOT: Record<string, string> = { rot: "slug", swarms: "aphids", brambles: "bindweed", birds: "slug", weather: "slug" };
  const RANK = { common: 0, uncommon: 1, rare: 2, heirloom: 3 } as const;
  const num = (x: number) => String(Math.round(x * 100) / 100);
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

  // worked out once, when the outcome arrives
  const steps = $derived((only ? [only] : [outcome.damage ? "strike" : null, fullScreen(outcome)]).filter((x): x is Moment | "strike" => !!x));
  let at = $state(0);
  const step = $derived(steps[at]);
  function next() {
    if (at + 1 < steps.length) at++;
    else ondone?.();
  }
  $effect(() => { if (!steps.length) ondone?.(); });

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

  const S = $derived.by(() => {
    const d = outcome.damage;
    if (!d) return null;
    const gear: HeroGear = { ...gearOf(g), tool: d.tool.base as HeroGear["tool"], toolRarity: d.tool.rarity };
    // guardians stand taller than the small pests: scaled to stand on the same spot in their box
    const foe = d.boss.kind === "guardian"
      ? `<g transform="translate(25.3 -57) scale(0.647)">${guardianSvg(d.boss.key, "skg")}</g>`
      : foeSvg(d.boss.key, d.boss.family, "skr");
    const mult = d.bonuses.filter((b) => b.x !== 1), prod = mult.reduce((a, b) => a * b.x, 1);
    return {
      title, grade: outcome.grade, word: resultWord(outcome.grade, flagsOf(outcome.round)), tool: d.tool.base, raider: STAR_SPOT[d.boss.family] ?? "slug", beaten: d.beaten,
      dmg: d.dmg, before: d.before, after: d.after, max: d.boss.max, name: d.boss.name, the: d.boss.the,
      minutes: d.minutes, power: fmtPower(d.power), mult: num(d.mult),
      bonus: mult.length > 1 ? `× ${num(prod)} bonuses` : mult.length ? `× ${num(prod)} ${mult[0].label}` : d.bonuses.length ? cap(d.bonuses[0].label) : "",
      loot: outcome.drop ? itemName(outcome.drop) : outcome.loot === "packet" ? "A seed packet" : outcome.loot === "nectar" ? `${T.pouchNectar} Nectar` : "",
      heroSvg: strikeHeroSvg(look, gear, "skh"), raiderSvg: foe,
      shrubert: store.data.settings.shrubert,
    };
  });

  const I = $derived.by(() => {
    const it = outcome.drop;
    if (!it) return null;
    const b = BASES[it.base];
    const on = g.equipped[b.slot] === it.id;
    // what it is compared with: what you're wearing, or what it just replaced
    const eq = (on
      ? g.items.filter((x) => x.slot === it.slot && x.id !== it.id && x.got <= it.got).sort((x, y) => itemPower(y) - itemPower(x))[0]
      : g.items.find((x) => x.id === g.equipped[b.slot])) as Item | undefined;
    const better = (a: number, c: number) => (a > c ? "#C4E08A" : "#F1E7D2");
    const rows: { label: string; old: string; now: string; color: string }[] = [];
    if (b.slot === "tool" && eq) {
      const p0 = itemPower(eq), p1 = itemPower(it), d0 = roundDamage(eq, "clean"), d1 = roundDamage(it, "clean");
      rows.push({ label: "Power", old: fmtPower(p0), now: fmtPower(p1), color: better(p1, p0) });
      rows.push({ label: "A Clean round hits for", old: String(d0), now: String(d1), color: better(d1, d0) });
    } else if (eq) {
      rows.push({ label: "Perk", old: itemPerk(eq), now: itemPerk(it), color: eq.base === it.base ? better(RANK[it.rarity], RANK[eq.rarity]) : "#F1E7D2" });
    }
    const dupe = !on && !!eq && eq.base === it.base && RANK[it.rarity] <= RANK[eq.rarity] && it.region <= eq.region;
    return {
      rarity: it.rarity, name: itemName(it), from: it.from, heroSvg: heroSvg(look, gearOf(g), "lth"),
      slotName: [cap(b.slot), itemPerk(it)].filter(Boolean).join(" · "),
      svg: gearSvg(b.slot, b.art, it.rarity, look, "lti"),
      compareText: eq ? `Compared with your ${itemName(eq).toLowerCase()}` : "",
      rows, on, dupe, dupeText: `You already have a ${b.name} at least this good. This one is a spare.`,
      note: outcome.win?.boss.kind === "tutorial" ? "You beat your first pest. Hero has opened in the bar at the top: gear and abilities live there."
        : outcome.win?.boss.kind === "guardian" ? "" : `Three finds in a row below Rare, and the next one is Rare or better.`,
    };
  });
</script>

<div class="moment">
  {#if step === "strike" && S}<Strike {S} onnext={next} />
  {:else if step === "storm" && storm}<StormPage examId={storm} onclose={next} moment />
  {:else if step === "region"}<Region onnext={next} />
  {:else if step === "choice" && outcome.choice !== undefined}<Choice pair={outcome.choice} onnext={next} />
  {:else if step === "bloom" && bloomed}<Bloom plant={bloomed} more={outcome.blooms!.length - 1} newKind={bloomNew.kind} newColour={bloomNew.colour} onnext={next} />
  {:else if (step === "gear" || step === "firstWin") && I && outcome.drop}<Loot {I} onnext={next}
      onequip={() => store.choose("equip", { item: outcome.drop!.id })} />
  {/if}
</div>

<style>
  .moment { position: absolute; inset: 0; z-index: 30; }
  .moment > :global(.dc-root) { width: 100%; height: 100%; }
  .moment > :global(.dc-root > div:first-child) { min-height: 100% !important; height: 100%; }
</style>
