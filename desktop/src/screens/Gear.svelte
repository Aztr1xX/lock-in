<script lang="ts">
  import { spoken } from "../ui/say.svelte";
  // Your gear: your gardener with a slot for each piece around them, everything you own for the slot
  // you picked, and what swapping would change. Gear only comes from pests. Looks change here too.
  import { store } from "../game/store.svelte";
  import { BASES, SLOT_BASES, type Slot } from "../game/content";
  import { itemName, itemPerk, itemPower, RARITY_COLORS, RARITY_NAMES, DAY } from "../game/engine";
  import { RARITIES } from "../game/tuning";
  import { gearOf, strength } from "../game/view";
  import { heroSvg, gearSvg } from "../art/hero";
  import { cleanName } from "../game/check";
  import { fit } from "../lib/fit";
  import LookPicker from "./LookPicker.svelte";
  import type { Item } from "../game/types";

  const g = $derived(store.game);
  const look = $derived(store.look);
  const hatOn = $derived(look.hat !== false);
  const SLOTS: [Slot, string, string][] = [["tool", "Tool", "Tools"], ["outfit", "Outfit", "Outfits"], ["charm", "Charm", "Charms"], ["hat", "Hat", "Hats"]];
  let slot = $state<Slot>("tool");
  let looks = $state(false); // the right side shows your looks instead of a slot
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
  const plain = (base: string): Item => ({ id: base, base, slot, rarity: "common", region: 0, traits: [], from: "", got: 0 });
  // new for a week, or until you look at it
  const isNew = (i: Item) => !/starter/i.test(i.from) && !store.data.seen[`item:${i.id}`] && store.now - i.got < 7 * DAY;
  /** Its name without the rarity, for where a tag says that. */
  const bareName = (i: Item) => itemName({ ...i, rarity: "common" });

  const perks = $derived([...new Set(SLOTS.map(([k]) => itemPerk(on(k))).filter((p) => p && p !== "Looks only"))]);

  const card = $derived.by(() => {
    if (locked) return { title: `No ${BASES[locked].name} yet`, lines: [itemPerk(plain(locked)), `How to get it: ${BASES[locked].how}.`] };
    if (sel.id === eq.id) return {
      title: slot === "hat" && !hatOn ? `${itemName(sel)} is in your gear, not on your head` : `${itemName(sel)} is on`,
      lines: [sel.from], // what it does is on its row, and what your gear adds up to is under your gardener
    };
    return {
      title: `Swap it for your ${itemName(eq).toLowerCase()}?`,
      lines: slot === "tool" ? [itemPower(sel) > itemPower(eq) ? "It hits harder." : itemPower(sel) < itemPower(eq) ? "It doesn\'t hit as hard." : "It hits just as hard."] : [`${itemPerk(eq)} to ${itemPerk(sel)}`, sel.from],
    };
  });

  function show(s: Slot) { looks = false; slot = s; selKey = null; msg = ""; }
  function pick(key: string, fresh = false) { if (fresh) store.markSeen(`item:${key}`); selKey = key; msg = ""; }
  function equip() {
    const why = store.choose("equip", { item: sel.id });
    msg = why ? `That didn't work: ${why}.` : "Equipped. Your gardener uses it next round.";
    if (!why && slot === "hat" && !hatOn) store.setLook({ hat: true });
  }
  function toggleHat() { const to = !hatOn; store.setLook({ hat: to }); msg = to ? "Hat on." : "Hat off. It stays in your gear."; }
</script>

<div class="gear">
  <section class="panel me" aria-label="Your gardener">
    <h2>{store.data.profile.name || "Your gardener"}</h2>
    <div class="body">
      <svg aria-hidden="true" class="you hi-idle hi-pop" viewBox="0 0 176 200" style="overflow: visible"><g transform="translate(14 -6)"><g class="hx-calm">{@html heroSvg(look, gearOf(g), "herohero")}</g></g></svg>
      {#each SLOTS as [k, label] (k)}
        {@const it = on(k)}
        <button type="button" class="slot {k}" aria-pressed={!looks && slot === k} onclick={() => show(k)}>
          <span class="box" class:off={k === "hat" && !hatOn} aria-hidden="true"><svg use:fit width="76" height="76" style="overflow: visible">{@html gearSvg(k, BASES[it.base].art, it.rarity, look, "slot" + k, it.region)}</svg></span>
          <span class="lbl">{label}{k === "hat" && !hatOn ? " (off)" : ""}</span><b>{itemName(it)}</b>
        </button>
      {/each}
    </div>
    {#if perks.length}<ul class="does" aria-label="What your gear does">
      {#each perks as p (p)}<li>{p}</li>{/each}
    </ul>{/if}
    <button type="button" class="ghost-btn change" aria-pressed={looks} onclick={() => { looks = !looks; msg = ""; }}>{looks ? "Back to gear" : "Change looks"}</button>
  </section>
  {#if looks}
  <section class="panel list" aria-label="Looks">
    <h2>Looks</h2>
    <label class="name">Name<input maxlength="24" value={store.data.profile.name} placeholder="gardener" autocomplete="off" onchange={(e) => store.setProfile({ name: cleanName(e.currentTarget.value) })} /></label>
    <LookPicker {look} owned={g.owned} onpick={(p) => store.setLook(p)} />
    <p>Looks are only for show. The Nectar shop in your garden sells more shirts.</p>
  </section>
  {:else}
  <section class="panel list" aria-label={SLOTS.find((s) => s[0] === slot)![2]}>
    <h2>{SLOTS.find((s) => s[0] === slot)![2]}</h2>
    <div class="items">
      {#each owned as it (it.id)}
        {@const fresh = isNew(it)}
        <button type="button" class="item" aria-pressed={!locked && sel.id === it.id} onclick={() => pick(it.id, fresh)}>
          <span class="pic" aria-hidden="true"><svg use:fit width="58" height="58" style="overflow: visible">{@html gearSvg(it.slot, BASES[it.base].art, it.rarity, look, "hi" + it.id.replace(/[^A-Za-z0-9]/g, ""), it.region)}</svg></span>
          <span class="txt"><span class="nm"><b>{bareName(it)}</b><i class="rar" style="--r: {RARITY_COLORS[it.rarity]}">{RARITY_NAMES[it.rarity]}</i>{#if fresh}<i class="new">New</i>{/if}{#if it.id === eq.id}<em>Equipped</em>{/if}</span><span>{#if it.slot === "tool"}<span class="power"><span class="sr">Strength {strength(it, g.items)} of 100</span><span class="meter" aria-hidden="true"><span style="width: {strength(it, g.items)}%"></span></span></span>{/if}{itemPerk(it)}</span></span>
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
      {#if msg}<span class="msg" use:spoken={msg}>{msg}</span>{/if}
    </div>
  </section>
  {/if}
</div>

<style>
  .gear { display: flex; gap: 22px; align-items: stretch; }
  .panel { padding: 20px 22px; }
  .me { flex: none; width: 500px; display: flex; flex-direction: column; align-items: center; gap: 14px; }
  .body { position: relative; width: 100%; height: 400px; }
  .you { position: absolute; left: 50%; top: 34px; width: 260px; height: 296px; margin-left: -146px; }
  button { font: inherit; color: inherit; text-align: left; cursor: pointer; }
  button:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
  .slot { position: absolute; width: 116px; display: flex; flex-direction: column; align-items: center; padding: 6px 4px 8px; border: 2px solid transparent; border-radius: 16px; background: transparent; text-align: center; font-size: var(--fs-small); line-height: 1.25; }
  .slot.hat { left: 0; top: 0; }
  .slot.outfit { left: 0; bottom: 0; }
  .slot.charm { right: 0; top: 0; }
  .slot.tool { right: 0; bottom: 0; }
  .box { display: grid; place-items: center; width: 84px; height: 84px; margin-bottom: 2px; }
  .box.off { opacity: 0.45; }
  .lbl { color: var(--ink-soft); }
  .slot[aria-pressed="true"] .lbl { color: var(--ink-on-panel); }
  .does { align-self: stretch; margin: auto 0 0; padding: 12px 0 0; border-top: 1px solid var(--paper-edge); list-style: none; display: grid; gap: 4px; text-align: center; font-size: var(--fs-small); color: var(--ink-soft); }
  .slot[aria-pressed="true"], .item[aria-pressed="true"] { border-color: var(--leaf); background: var(--hover-on-panel); }
  .slot:hover, .item:hover { background: var(--hover-on-panel); }
  .change { flex: none; }
  .name { font: 700 var(--fs-small) var(--font-body); color: var(--ink-soft); }
  .name input { display: block; width: 100%; max-width: 320px; height: 42px; margin-top: 8px; padding: 0 14px; border: 1px solid rgba(241, 231, 210, 0.3); border-radius: 12px; background: rgba(20, 17, 12, 0.35); color: var(--ink-on-panel); font: 500 var(--fs-body) var(--font-body); }
  .name input:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
  .list { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 12px; }
  h2 { margin: 0; font: 600 var(--fs-title)/1.2 var(--font-display); }
  .items { display: flex; flex-direction: column; max-height: 452px; overflow-y: auto; margin: 0 -12px; padding: 2px; }
  .item { position: relative; flex: none; display: flex; gap: 14px; align-items: center; padding: 8px 10px; border-radius: var(--r-card); border: 2px solid transparent; background: transparent; }
  /* a line between the rows, and a box only around the one you picked */
  .item + .item::before { content: ""; position: absolute; left: 10px; right: 10px; top: -2px; height: 1px; background: var(--paper-edge); }
  .item[aria-pressed="true"]::before, .item[aria-pressed="true"] + .item::before { opacity: 0; }
  .pic { flex: none; width: 64px; height: 64px; display: grid; place-items: center; overflow: hidden; }
  .q { font: 600 var(--fs-title) var(--font-display); color: var(--ink-soft); }
  .txt { min-width: 0; display: flex; flex-direction: column; gap: 2px; font-size: var(--fs-small); color: var(--ink-soft); }
  .power { display: block; margin: 4px 0; }
  .meter { display: block; width: 180px; max-width: 100%; height: 7px; border-radius: var(--r-pill); background: rgba(20, 17, 12, 0.5); overflow: hidden; }
  .meter > span { display: block; height: 100%; border-radius: var(--r-pill); background: var(--leaf); }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .nm { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; color: var(--ink-on-panel); }
  .nm b { font-size: var(--fs-body); }
  .nm i { padding: 1px 8px; border-radius: var(--r-pill); color: #1e1a14; font: 700 var(--fs-small) var(--font-body); }
  /* a quiet word with its colour beside it: most of a list is the same rarity, and the pictures come first */
  .nm .rar { display: inline-flex; align-items: center; gap: 6px; padding: 0; color: var(--ink-soft); font-weight: 600; }
  .nm .rar::before { content: ""; width: 9px; height: 9px; border-radius: 2px; rotate: 45deg; background: var(--r); }
  .nm .new { background: var(--gold); }
  .nm .none { background: rgba(241, 231, 210, 0.16); color: var(--ink-on-panel); }
  .nm em { font-style: normal; font-weight: 700; color: #d8efa8; }
  .cmp { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; padding: 14px 0 0; border-top: 1px solid var(--paper-edge); font-size: var(--fs-body); }
  .cmp > div { flex: 1 1 220px; display: flex; flex-direction: column; gap: 3px; }
  .cmp > div span { color: var(--ink-soft); }
  .cmp .msg { flex-basis: 100%; font-size: var(--fs-small); font-weight: 600; color: #f2d98a; }
  .go, .ghost-btn { height: 44px; padding: 0 22px; border-radius: var(--r-pill); font: 600 var(--fs-body) var(--font-body); }
  .go { border: 0; background: var(--cta); color: #fbf4e4; }
  .go:hover { background: var(--cta-hi); }
  .list > p { margin: auto 0 0; padding-top: 12px; border-top: 1px solid var(--paper-edge); font-size: var(--fs-small); line-height: 1.45; color: var(--ink-soft); }
</style>
