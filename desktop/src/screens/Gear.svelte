<script lang="ts">
  // Your gear: what your gardener wears, everything you own for each slot, and what swapping would
  // change. Gear only comes from pests.
  import "./Hero.css";
  import { store } from "../game/store.svelte";
  import { BASES, SLOT_BASES, type Slot } from "../game/content";
  import { itemName, itemPerk, itemPower, fmtPower, roundDamage, RARITY_COLORS, RARITY_NAMES } from "../game/engine";
  import { RARITIES } from "../game/tuning";
  import { gearOf } from "../game/view";
  import { heroSvg, gearSvg } from "../art/hero";
  import { fit } from "../lib/fit";
  import type { Item } from "../game/types";

  const g = $derived(store.game);
  const look = $derived(store.look);
  const hatOn = $derived(look.hat !== false);
  const SLOTS: [Slot, string, string][] = [["tool", "Tool", "Tools"], ["outfit", "Outfit", "Outfits"], ["charm", "Charm", "Charms"], ["hat", "Hat", "Hats"]];
  let slot = $state<Slot>("tool");
  let selKey = $state<string | null>(null);
  let msg = $state("");

  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const on = (s: Slot) => g.items.find((i) => i.id === g.equipped[s])!;
  const eq = $derived(on(slot));
  const owned = $derived(g.items.filter((i) => i.slot === slot).sort((a, b) =>
    Number(b.id === eq.id) - Number(a.id === eq.id) || itemPower(b) - itemPower(a) || RARITIES.indexOf(b.rarity) - RARITIES.indexOf(a.rarity) || b.got - a.got));
  const missing = $derived(SLOT_BASES[slot].filter((b) => !owned.some((i) => i.base === b)));
  // `selKey` is an item's id, or the base of a piece you haven't found yet
  const locked = $derived(selKey && missing.includes(selKey) ? selKey : null);
  const sel = $derived(owned.find((i) => i.id === selKey) ?? eq);
  const about = (i: Item) => [i.slot === "tool" ? `Power ${fmtPower(itemPower(i))}` : "", itemPerk(i)].filter(Boolean).join(" · ");
  const plain = (base: string): Item => ({ id: base, base, slot, rarity: "common", region: 0, traits: [], from: "", got: 0 });
  const isNew = (i: Item) => !/starter/i.test(i.from) && !store.data.seen[`item:${i.id}`];

  const card = $derived.by(() => {
    if (locked) return { title: `No ${BASES[locked].name} yet`, lines: [itemPerk(plain(locked)), `How to get it: ${BASES[locked].how}.`] };
    if (sel.id === eq.id) return {
      title: slot === "hat" && !hatOn ? `${itemName(sel)} is in your gear, not on your head` : `${itemName(sel)} is on`,
      lines: [about(sel), slot === "tool" ? `A Clean round hits for ${roundDamage(sel, "clean")}, a Good one for ${roundDamage(sel, "good")}.` : sel.from],
    };
    return {
      title: `Swap your ${itemName(eq).toLowerCase()} for this ${itemName(sel).toLowerCase()}?`,
      lines: slot === "tool" ? [`Power ${fmtPower(itemPower(eq))} to ${fmtPower(itemPower(sel))}.`, `A Clean round hits for ${roundDamage(sel, "clean")}, not ${roundDamage(eq, "clean")}.`] : [`${itemPerk(eq)} to ${itemPerk(sel)}`, sel.from],
    };
  });

  function show(s: Slot) { slot = s; selKey = null; msg = ""; }
  function pick(key: string, fresh = false) { if (fresh) store.markSeen(`item:${key}`); selKey = key; msg = ""; }
  function equip() {
    const why = store.choose("equip", { item: sel.id });
    msg = why ? `That didn't work: ${why}.` : "Equipped. Your gardener uses it next round.";
    if (!why && slot === "hat" && !hatOn) store.setLook({ hat: true });
  }
  function toggleHat() { const to = !hatOn; store.setLook({ hat: to }); msg = to ? "Hat on." : "Hat off. It stays in your gear."; }
</script>

<div class="gear">
  <section class="panel me dc-HeroScreen" aria-label="Your gardener">
    <svg aria-hidden="true" class="hi-idle hi-pop" viewBox="0 0 176 200" width="250" height="284" style="overflow: visible"><g transform="translate(14 -6)"><g class="hx-calm">{@html heroSvg(look, gearOf(g), "herohero")}</g></g></svg>
    <div class="slots">
      {#each SLOTS as [k, label]}<button type="button" aria-pressed={slot === k} onclick={() => show(k)}><span>{label}</span><b>{itemName(on(k))}{k === "hat" && !hatOn ? " (off)" : ""}</b></button>{/each}
    </div>
  </section>
  <section class="panel list" aria-label={SLOTS.find((s) => s[0] === slot)![2]}>
    <h2>{SLOTS.find((s) => s[0] === slot)![2]}</h2>
    <div class="items">
      {#each owned as it (it.id)}
        {@const fresh = isNew(it)}
        <button type="button" class="item" aria-pressed={!locked && sel.id === it.id} onclick={() => pick(it.id, fresh)}>
          <span class="pic" aria-hidden="true"><svg use:fit width="46" height="46" style="overflow: visible">{@html gearSvg(it.slot, BASES[it.base].art, it.rarity, look, "hi" + it.id.replace(/[^A-Za-z0-9]/g, ""))}</svg></span>
          <span class="txt"><span class="nm"><b>{itemName(it)}</b><i style="background: {RARITY_COLORS[it.rarity]}">{RARITY_NAMES[it.rarity]}</i>{#if fresh}<i class="new">New</i>{/if}{#if it.id === eq.id}<em>Equipped</em>{/if}</span><span>{about(it)}</span></span>
        </button>
      {/each}
      {#each missing as b (b)}
        <button type="button" class="item" aria-pressed={locked === b} onclick={() => pick(b)}>
          <span class="pic" aria-hidden="true"><span class="q">?</span></span>
          <span class="txt"><span class="nm"><b>{cap(BASES[b].name)}</b><i class="none">Not found yet</i></span><span>{[itemPerk(plain(b)), BASES[b].how].filter(Boolean).join(" · ")}</span></span>
        </button>
      {/each}
    </div>
    <div class="cmp">
      <div><b>{card.title}</b>{#each card.lines.filter(Boolean) as l}<span>{l}</span>{/each}</div>
      {#if !locked && slot === "hat" && sel.id === eq.id}<button type="button" class="ghost-btn" onclick={toggleHat}>{hatOn ? "Take it off" : "Wear it"}</button>{/if}
      {#if !locked && sel.id !== eq.id}<button type="button" class="go" onclick={equip}>Equip</button>{/if}
      {#if msg}<span class="msg" role="status">{msg}</span>{/if}
    </div>
    <p>Gear only comes from pests. Small ones drop a piece about one time in three, guardians always drop a tool. Later regions drop stronger ones.</p>
  </section>
</div>

<style>
  .gear { display: flex; gap: 22px; align-items: stretch; }
  .panel { padding: 20px 22px; }
  .me { flex: none; width: 340px; display: flex; flex-direction: column; align-items: center; gap: 38px; }
  .slots { width: 100%; margin-top: auto; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  button { font: inherit; color: inherit; text-align: left; cursor: pointer; }
  button:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
  .slots button { display: flex; flex-direction: column; gap: 2px; padding: 8px 12px; border-radius: 14px; border: 2px solid rgba(241, 231, 210, 0.18); background: transparent; }
  .slots span { font-size: var(--fs-small); font-weight: 600; color: var(--ink-soft); }
  .slots b { font-size: 14px; line-height: 1.25; }
  .slots button[aria-pressed="true"], .item[aria-pressed="true"] { border-color: var(--gold); background: var(--hover-on-panel); }
  .slots button:hover, .item:hover { background: var(--hover-on-panel); }
  .list { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 12px; }
  h2 { margin: 0; font: 600 22px/1.2 var(--font-display); font-variation-settings: "SOFT" 100; }
  .items { display: flex; flex-direction: column; gap: 8px; max-height: 380px; overflow-y: auto; padding: 2px; }
  .item { flex: none; display: flex; gap: 12px; align-items: center; padding: 8px 12px; border-radius: 16px; border: 2px solid rgba(241, 231, 210, 0.14); background: rgba(20, 17, 12, 0.18); }
  .pic { flex: none; width: 50px; height: 50px; border-radius: 12px; background: rgba(20, 17, 12, 0.35); display: grid; place-items: center; overflow: hidden; }
  .q { font: 600 20px var(--font-display); color: var(--ink-soft); }
  .txt { min-width: 0; display: flex; flex-direction: column; gap: 2px; font-size: var(--fs-small); color: var(--ink-soft); }
  .nm { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; color: var(--ink-on-panel); }
  .nm b { font-size: var(--fs-body); }
  .nm i { padding: 1px 8px; border-radius: var(--r-pill); color: #1e1a14; font: 700 12px var(--font-body); }
  .nm .new { background: var(--gold); }
  .nm .none { background: rgba(241, 231, 210, 0.16); color: var(--ink-on-panel); }
  .nm em { font-style: normal; font-weight: 700; color: #c4e08a; }
  .cmp { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; padding: 12px 14px; border-radius: 16px; background: rgba(20, 17, 12, 0.3); font-size: 14px; }
  .cmp > div { flex: 1 1 260px; display: flex; flex-direction: column; gap: 3px; }
  .cmp > div span { color: var(--ink-soft); }
  .cmp .msg { flex-basis: 100%; font-size: var(--fs-small); font-weight: 600; color: #f2d98a; }
  .go, .ghost-btn { height: 44px; padding: 0 22px; border-radius: var(--r-pill); font: 600 var(--fs-body) var(--font-body); }
  .go { border: 0; background: var(--cta); color: #fbf4e4; box-shadow: 0 3px 0 var(--cta-shadow); }
  .go:hover { background: var(--cta-hi); }
  .list > p { margin: auto 0 0; padding-top: 12px; border-top: 1px solid var(--paper-edge); font-size: var(--fs-small); line-height: 1.45; color: var(--ink-soft); }
</style>
