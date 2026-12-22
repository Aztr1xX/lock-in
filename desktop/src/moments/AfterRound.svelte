<script lang="ts">
  // The moments after a round, in order: the strike (when there was a raider or guardian to
  // hit), level up, then the loot pouch. Each can be skipped; ondone runs after the last.
  import { store } from "../game/store.svelte";
  import { T } from "../game/tuning";
  import { BASES, BRANCHES, TRAITS, nodeId, region as regionAt } from "../game/content";
  import { itemName, itemPerk, itemPower, fmtPower, previewDamage } from "../game/engine";
  import { gearOf } from "../game/view";
  import { heroSvg, strikeHeroSvg, gearSvg, type HeroGear } from "../art/hero";
  import { foeSvg, guardianSvg } from "../art/guardians";
  import type { Item, RoundOutcome } from "../game/types";
  import Strike from "./Strike.svelte";
  import LevelUp from "./LevelUp.svelte";
  import { lookItem } from "../game/extras";
  import Loot from "./Loot.svelte";
  import Bloom from "./Bloom.svelte";
  import { plantColour } from "../art/plants";

  let { outcome, title = "Round done", ondone, onspend }: { outcome: RoundOutcome; title?: string; ondone?: () => void; onspend?: () => void } = $props();

  const g = $derived(store.game);
  const look = $derived(store.look);
  const STAR_SPOT: Record<string, string> = { rot: "slug", swarms: "aphids", brambles: "bindweed", birds: "slug", weather: "slug" };
  const RANK = { common: 0, uncommon: 1, rare: 2, heirloom: 3 } as const;
  const num = (x: number) => String(Math.round(x * 100) / 100);
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

  // a plant that finished this round opens on screen; is its kind or colour new to the seed book?
  const bloomed = $derived(outcome.growth?.finished ?? null);
  const bloomNew = $derived.by(() => {
    const b = bloomed;
    if (!b) return { kind: false, colour: false };
    const others = g.garden.filter((p) => p.id !== b.id && p.species === b.species);
    const cw = plantColour(b)?.key;
    return { kind: others.length === 0, colour: !others.some((p) => plantColour(p)?.key === cw) };
  });
  // which moments this outcome has (worked out once, when it arrives)
  const steps = $derived([outcome.damage ? "strike" : "", bloomed ? "bloom" : "", outcome.levels.length ? "level" : "", outcome.drop ? "loot" : ""].filter(Boolean));
  let at = $state(0);
  const step = $derived(steps[at]);
  function next() {
    if (at + 1 < steps.length) at++;
    else ondone?.();
  }
  $effect(() => { if (!steps.length) ondone?.(); });

  const S = $derived.by(() => {
    const d = outcome.damage;
    if (!d) return null;
    const gear: HeroGear = { ...gearOf(g), tool: d.tool.base as HeroGear["tool"], toolRarity: d.tool.rarity };
    // guardians stand taller than raiders: scaled to stand on the same spot in the raider box
    const foe = d.boss.kind === "guardian"
      ? `<g transform="translate(25.3 -57) scale(0.647)">${guardianSvg(d.boss.key, "skg")}</g>`
      : foeSvg(d.boss.key, d.boss.family, "skr");
    const prod = d.bonuses.reduce((a, b) => a * b.x, 1);
    return {
      title, grade: outcome.grade, tool: d.tool.base, raider: STAR_SPOT[d.boss.family] ?? "slug", beaten: d.beaten,
      dmg: d.dmg, before: d.before, after: d.after, max: d.boss.max, name: d.boss.name, the: d.boss.the,
      minutes: d.minutes, power: fmtPower(d.power), mult: num(T.grades[outcome.grade].mult),
      bonus: !d.bonuses.length ? "" : d.bonuses.length === 1 ? `× ${num(d.bonuses[0].x)} ${d.bonuses[0].label}` : `× ${num(prod)} bonuses`,
      loot: outcome.drop ? itemName(outcome.drop) : "",
      heroSvg: strikeHeroSvg(look, gear, "skh"), raiderSvg: foe,
      shrubert: store.data.settings.shrubert,
    };
  });

  // a level gift (every 5 levels from 35): a look only found this way, or Nectar after the last
  function giftLine(key: string | null) {
    if (!key) return null;
    if (key === "nectar") return { title: `A gift: ${T.giftNectar} Nectar`, line: "Every 5 levels from here brings more." };
    const it = lookItem(key);
    if (!it) return null;
    return { title: `A gift: ${it.name.toLowerCase().replace(/^./, (c) => c.toUpperCase())}`, line: it.kind === "shirt" ? "Wear it from the shop in your garden." : "It's standing in your garden now." };
  }
  const L = $derived.by(() => {
    if (!outcome.levels.length) return null;
    const last = outcome.levels[outcome.levels.length - 1];
    const row = [...outcome.levels].reverse().find((l) => l.row !== null)?.row ?? null;
    // abilities you could learn right now with the Nectar you have
    const nectar = Math.floor(g.nectar + 1e-9);
    let ready = 0;
    for (const b of BRANCHES) {
      let n = 0;
      while (n < 15 && g.learned.has(nodeId(b.key, n))) n++;
      const r = Math.floor(n / 3);
      if (n < 15 && g.level >= T.rowLevel[r] && nectar >= T.abilityNectar[r]) ready++;
    }
    const left = Math.max(0, outcome.costAfter - outcome.xpAfter);
    const rm = store.data.settings.roundMin;
    const per = outcome.todayMin < T.xpDoubleUntilMin ? rm * 2 : rm;
    const n = Math.max(1, Math.ceil(left / per));
    return {
      lv: last.level, row, rowCost: row !== null ? T.abilityNectar[row] : 0, nectar, ready, gift: giftLine(outcome.levels.find((l) => l.gift)?.gift ?? null),
      after: outcome.xpAfter, costAfter: outcome.costAfter,
      gainLine: outcome.levels.length > 1 ? `That round's ${outcome.xp} XP took you up ${outcome.levels.length} levels, to level ${last.level}.` : `That round's ${outcome.xp} XP took you to level ${last.level}.`,
      nextLine: `${left} XP to go, about ${n} ${n === 1 ? "round" : "rounds"}${per > rm ? " at today's double XP" : ""}.`,
      heroSvg: heroSvg(look, gearOf(g), "lvh"),
    };
  });

  const I = $derived.by(() => {
    const it = outcome.drop;
    if (!it) return null;
    const b = BASES[it.base];
    const eq = g.items.find((x) => x.id === g.equipped[b.slot]) as Item | undefined;
    const better = (a: number, c: number) => (a > c ? "#C4E08A" : "#F1E7D2");
    const rows: { label: string; old: string; now: string; color: string }[] = [];
    const foe = g.siege ?? g.guardian ?? { family: regionAt(g.region).raiders[0] };
    if (b.slot === "tool" && eq) {
      const p0 = itemPower(eq), p1 = itemPower(it);
      rows.push({ label: "Power", old: fmtPower(p0), now: fmtPower(p1), color: better(p1, p0) });
      rows.push({ label: "Perk", old: itemPerk(eq), now: itemPerk(it), color: better(RANK[it.rarity], RANK[eq.rarity]) });
      const d0 = previewDamage(foe, eq, "clean"), d1 = previewDamage(foe, it, "clean");
      rows.push({ label: "A Clean round", old: String(d0), now: String(d1), color: better(d1, d0) });
    } else if (eq) {
      rows.push({ label: "Perk", old: itemPerk(eq), now: itemPerk(it), color: eq.base === it.base ? better(RANK[it.rarity], RANK[eq.rarity]) : "#F1E7D2" });
    }
    const dupe = !!eq && eq.base === it.base && RANK[it.rarity] <= RANK[eq.rarity] && it.region <= eq.region;
    return {
      rarity: it.rarity, name: itemName(it), from: it.from, heroSvg: heroSvg(look, gearOf(g), "lth"),
      slotName: `${cap(b.slot)} · ${itemPerk(it)}`,
      svg: gearSvg(b.slot, b.art, it.rarity, look, "lti"),
      compareText: eq ? `Compared with your ${itemName(eq).toLowerCase()}` : "",
      rows,
      traits: it.traits.map((t) => [t, traitRule(t)]),
      dupe, dupeText: `You already have a ${b.name} at least this good. This one is a spare.`,
      pityLine: RANK[it.rarity] >= 2 ? "Lucky. Your Rare-or-better guarantee starts counting again." : `${Math.max(1, T.pityAfter - g.pity)} more drops below Rare and the next one is Rare or better, guaranteed.`,
    };
  });
  function traitRule(t: string): string {
    return TRAITS.heirloom.find((x) => x.name === t)?.rule ?? "";
  }
</script>

<div class="moment">
  {#if step === "strike" && S}<Strike {S} onnext={next} />
  {:else if step === "bloom" && bloomed}<Bloom plant={bloomed} newKind={bloomNew.kind} newColour={bloomNew.colour} onnext={next} />
  {:else if step === "level" && L}<LevelUp {L} onnext={next} onspend={() => { onspend?.(); next(); }} />
  {:else if step === "loot" && I && outcome.drop}<Loot {I} onnext={next}
      onequip={() => store.choose("equip", { item: outcome.drop!.id })} />
  {/if}
</div>

<style>
  .moment { position: absolute; inset: 0; z-index: 30; }
  .moment > :global(.dc-root) { width: 100%; height: 100%; }
  .moment > :global(.dc-root > div:first-child) { min-height: 100% !important; height: 100%; }
</style>
