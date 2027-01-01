<script lang="ts">
  // The Garden: every plant you have finished, on a hillside you scroll through (Terraces.svelte), and
  // beside it a sheet with what's growing, the highlights and the picked plant's story.
  import { untrack } from "svelte";
  import { store } from "../game/store.svelte";
  import { speciesOf } from "../game/engine";
  import { subjectColor } from "../game/content";
  import type { GardenPlant } from "../game/types";
  import { hm, plantLook } from "../game/view";
  import Select from "../ui/Select.svelte";
  import { arrows } from "../ui/arrows";
  import PlantPic from "./PlantPic.svelte";
  import GrowingCard from "./GrowingCard.svelte";
  import PlantPicker from "./PlantPicker.svelte";
  import { SHOP, ALL_GIFTS } from "../game/extras";
  import Shop from "./Shop.svelte";
  import SeedBook from "./SeedBook.svelte";
  import { FLORA } from "../art/floraData";
  import { HOME_POTS } from "../ui/skyline";
  import Terraces from "./Terraces.svelte";
  import type { Light } from "../ui/daylight";
  import { yardHedge, yardStyle } from "../ui/yard";
  import { riseIn } from "../ui/motion";

  let { stageW, stageH, L }: { stageW: number; stageH: number; L: Light } = $props();
  const g = $derived(store.game);
  const subjects = $derived(store.data.settings.subjects);

  let picking = $state(false);
  let selId = $state<string | null>(null);
  let filter = $state<"all" | "golden" | "rare">("all");
  let subj = $state("");
  let month = $state("");
  let renaming = $state(false);
  let nameDraft = $state("");

  // ---------- layout ----------
  // The plants stand on a terraced hillside you scroll through (Terraces.svelte); the side sheet
  // on the right holds what's growing, the highlights and the picked plant's story.
  const SIDE = 340, GAP = 20, PAD = 28, TOP = 88, BOTTOM = 18;
  const plotW = $derived(stageW - PAD * 2 - SIDE - GAP);
  const plotH = $derived(stageH - TOP - BOTTOM);
  const owned = $derived([...SHOP, ...ALL_GIFTS].filter((x) => x.kind === "ornament" && g.owned.has(x.key)).map((x) => x.art));
  let shopOpen = $state(false);
  let bookOpen = $state(false);
  const kindsFound = $derived(new Set(g.garden.map((p) => p.species)).size);
  // asking the garden to bring a plant into view (a month picked, a highlight turned on)
  let focus = $state<{ id: string; n: number } | null>(null);
  let focusN = 0;
  function bringIn(id: string | undefined) { if (id) focus = { id, n: ++focusN }; }

  // ---------- filters (they highlight rather than hide, so the garden keeps its shape) ----------
  const months = $derived([...new Set(g.garden.filter((p) => !p.legacy).map((p) => monthKey(p.finished)))].sort().reverse());
  const plantSubjects = $derived([...new Set(g.garden.flatMap((p) => Object.keys(p.subjects)))].sort());
  function monthKey(ms: number) { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; }
  const monthName = (k: string) => { const [y, m] = k.split("-").map(Number); return new Date(y, m - 1, 1).toLocaleDateString("en-GB", { month: "short", year: "numeric" }); };
  const matches = (p: GardenPlant) =>
    (filter === "all" || (filter === "golden" ? p.golden : !!p.trait)) && (!subj || (p.subjects[subj] ?? 0) > 0) && (!month || (!p.legacy && monthKey(p.finished) === month));
  const filtering = $derived(filter !== "all" || !!subj || !!month);
  const none = $derived(filtering && !g.garden.some(matches));
  // turning a highlight on brings a match into view: the first plant of a picked month, or else
  // the newest plant that matches
  $effect(() => {
    if (!filtering) return;
    void filter; void subj; void month;
    untrack(() => {
      const list = g.garden.filter(matches);
      bringIn(month ? list[0]?.id : list[list.length - 1]?.id);
    });
  });

  // ---------- the story ----------
  const sel = $derived(selId ? g.garden.find((p) => p.id === selId) ?? null : null);
  $effect(() => { if (selId && !sel) selId = null; });
  // Home shows three plants: the ones you turn on here, then your newest. A fourth takes the first one's place.
  const onHome = $derived(!!sel && store.data.settings.homePlants.includes(sel.id));
  function keepOnHome(on: boolean) {
    if (!sel) return;
    const others = store.data.settings.homePlants.filter((id) => id !== sel.id && g.garden.some((p) => p.id === id));
    store.setSettings({ homePlants: on ? [...others, sel.id].slice(-HOME_POTS.length) : others });
  }
  const fmtDate = (ms: number) => new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const days = (p: GardenPlant) => Math.max(1, Math.round((p.finished - p.started) / 86400000) + 1);
  const subjParts = $derived(sel ? Object.entries(sel.subjects).sort((a, b) => b[1] - a[1]).map(([n, m]) => ({ name: n, min: m, color: subjectColor(n, subjects), pct: (100 * m) / Math.max(1, sel.focusMin) })) : []);

  function choose(kind: any, fields: any) { return store.choose(kind, fields); }
  function saveName() { if (sel) choose("rename", { plant: sel.id, name: nameDraft }); renaming = false; }

</script>

<div class="garden">
  <section class="bed" style="left: {PAD}px; top: {TOP}px; width: {plotW}px; height: {plotH}px" aria-label="Your plants" in:riseIn={{ i: 1 }}>
    <Terraces plants={g.garden} growing={g.growing} width={plotW} height={plotH} {L} {selId} {filtering} {matches} ornaments={owned} {focus} style={yardStyle(store.yard)} hedge={yardHedge(store.yard)}
      onselect={(id) => (selId = selId === id ? null : id)} />
    {#if g.garden.length === 0 && !picking}
      <div class="empty panel">
        <p>{g.growing ? `Your ${speciesOf(g.growing.species).name.toLowerCase()} moves into the garden when it's fully grown.` : "Pick your first plant. When it's fully grown it moves into the garden."}</p>
        {#if !g.growing}<button type="button" class="chip-btn" onclick={() => (picking = true)}>Pick a plant</button>{/if}
      </div>
    {/if}
  </section>

  <aside class="side panel" style="top: {TOP}px; width: {SIDE}px; max-height: {plotH}px" in:riseIn={{ i: 2 }}>
    <header>
      <h1>Your garden</h1>
      <p>{g.garden.length === 0 ? "Plants you grow move in here for good." : `${g.garden.length} ${g.garden.length === 1 ? "plant" : "plants"}${g.garden.some((p) => p.golden) ? ` · ${g.garden.filter((p) => p.golden).length} golden` : ""}${g.garden.some((p) => p.trait) ? ` · ${g.garden.filter((p) => p.trait).length} with a rare look` : ""}`}</p>
      <div class="head-btns">
        <button type="button" class="shop-btn" onclick={() => (bookOpen = true)}>Seed book<span class="book">{kindsFound}/{FLORA.length}</span></button>
        {#if g.opened.has("shop")}<button type="button" class="shop-btn" onclick={() => (shopOpen = true)}>Nectar shop<span>{Math.floor(g.nectar + 1e-9)}</span></button>{/if}
      </div>
    </header>
    <div class="part">
      <GrowingCard growing={g.growing} bank={g.bank} pest={g.pest} held={g.held} onpick={() => (picking = true)} />
      {#if g.growing}<button type="button" class="link" onclick={() => (picking = true)}>Grow something else</button>{/if}
    </div>

    {#if g.garden.length > 0}
      <div class="part filters" role="group" aria-label="Highlight plants">
        <div class="seg" role="radiogroup" aria-label="Which plants" use:arrows={{ items: "button", pick: true }}>
          {#each [["all", "All"], ["golden", "Golden"], ["rare", "Rare looks"]] as [k, l]}<button type="button" role="radio" aria-checked={filter === k} class:on={filter === k} onclick={() => (filter = k as typeof filter)}>{l}</button>{/each}
        </div>
        <div class="selects">
          <div><label class="sr" for="gd-subject">Subject</label><Select id="gd-subject" value={subj} options={[{ value: "", label: "Any subject" }, ...plantSubjects.map((x) => ({ value: x, label: x, color: subjectColor(x, subjects) }))]} onpick={(v) => (subj = v)} /></div>
          <div><label class="sr" for="gd-month">Month</label><Select id="gd-month" value={month} options={[{ value: "", label: "Any month" }, ...months.map((m) => ({ value: m, label: monthName(m) }))]} onpick={(v) => (month = v)} /></div>
        </div>
      </div>
    {/if}

    {#if sel}
      {#key sel.id}
      <div class="part story" in:riseIn aria-live="polite">
        <div class="story-top">
          <PlantPic plant={sel} size={96} />
          <div class="who">
            {#if renaming}
              <form onsubmit={(e) => { e.preventDefault(); saveName(); }}>
                <input bind:value={nameDraft} maxlength="24" placeholder={speciesOf(sel.species).name} aria-label="Nickname" />
                <button type="submit" class="mini">Save</button>
              </form>
            {:else}
              <h2>{sel.nickname || speciesOf(sel.species).name}</h2>
              <button type="button" class="link" onclick={() => { nameDraft = sel.nickname; renaming = true; }}>{sel.nickname ? "Rename" : "Give it a name"}</button>
            {/if}
            {#if sel.nickname || sel.golden || sel.trait}<span class="look">{plantLook(sel)}</span>{/if}
          </div>
        </div>
        {#if g.garden.length > HOME_POTS.length}
          <button type="button" class="home" role="switch" aria-checked={onHome} onclick={() => keepOnHome(!onHome)}><span>Always show on Home</span><i class:on={onHome} aria-hidden="true"></i></button>
        {/if}
        {#if sel.legacy}
          <p class="note">From your first garden, before plants had stories.</p>
        {:else}
          <dl>
            <div><dt>Picked</dt><dd>{fmtDate(sel.started)}</dd></div>
            <div><dt>Fully grown</dt><dd>{fmtDate(sel.finished)}</dd></div>
            <div><dt>Took</dt><dd>{days(sel)} {days(sel) === 1 ? "day" : "days"}, {sel.rounds} {sel.rounds === 1 ? "round" : "rounds"}</dd></div>
            <div><dt>Focused</dt><dd>{hm(sel.focusMin)}</dd></div>
            {#if sel.best}<div><dt>Best round</dt><dd>{sel.best.minutes} min of {sel.best.subject}, score {sel.best.score}</dd></div>{/if}
          </dl>
          {#if subjParts.length}
            <div class="subj">
              <span class="bar" aria-hidden="true">{#each subjParts as s}<span style="width: {s.pct}%; background: {s.color}"></span>{/each}</span>
              <ul>{#each subjParts as s}<li><span class="dot" style="background: {s.color}"></span>{s.name} <b>{hm(s.min)}</b></li>{/each}</ul>
            </div>
          {/if}
        {/if}
      </div>
      {/key}
    {:else if g.garden.length > 0}
      <p class="hint" role="status">{#if none}No plant here matches all of that. Try another month or subject.{:else}Click a plant to see its story. The newest stand at the front.{/if}</p>
    {/if}
  </aside>

  {#if picking}<PlantPicker onclose={() => (picking = false)} />{/if}
  {#if shopOpen}<Shop onclose={() => (shopOpen = false)} />{/if}
  {#if bookOpen}<SeedBook plants={g.garden} reached={g.region} onclose={() => (bookOpen = false)} />{/if}
</div>

<style>
  .garden { position: absolute; inset: 0; color: var(--ink-on-panel); font-family: var(--font-body); }
  .bed { position: absolute; isolation: isolate; } /* its own notes stay under the book, the shop and the picker */
  .empty { position: absolute; left: 50%; top: 40%; translate: -50% -50%; z-index: 60; display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 16px 22px; border-radius: 18px; text-align: center; max-width: 360px; }
  .empty p { margin: 0; font-size: var(--fs-body); }
  /* the side sheet: title, what's growing, highlights, then the picked plant's story */
  .side { position: absolute; right: 28px; box-sizing: border-box; display: flex; flex-direction: column; padding: 16px 18px; border-radius: 22px; }
  header h1 { margin: 0; font: 600 var(--fs-display)/1.1 var(--font-display); font-variation-settings: "SOFT" 100; }
  header p { margin: 2px 0 0; font-size: var(--fs-small); color: var(--ink-soft); }
  .part { display: flex; flex-direction: column; gap: 8px; padding: 14px 0 0; margin-top: 14px; border-top: 1px solid rgba(241, 231, 210, 0.12); }
  .shop-btn { margin-top: 10px; display: inline-flex; align-items: center; gap: 7px; height: 32px; padding: 0 6px 0 10px; border-radius: 999px; border: 1px solid var(--paper-edge); background: rgba(12, 10, 8, 0.26); color: var(--ink-on-panel); font: 600 var(--fs-small) var(--font-body); cursor: pointer; }
  .shop-btn:hover { background: rgba(241, 231, 210, 0.14); }
  .head-btns { display: flex; gap: 8px; flex-wrap: wrap; }
  .shop-btn span.book { background: #cfe0a8; }
  .shop-btn span { padding: 2px 8px; border-radius: 999px; background: #E9C25A; color: #2a2418; font-weight: 700; font-variant-numeric: tabular-nums; }
  .home { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 4px; border: 0; border-radius: 10px; background: none; color: var(--ink-on-panel); font: 600 var(--fs-body) var(--font-body); cursor: pointer; }
  .home:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
  .home i { flex: none; width: 34px; height: 20px; box-sizing: border-box; padding: 3px; border-radius: 999px; background: rgba(241, 231, 210, 0.22); transition: background-color var(--t-quick); }
  .home i::before { content: ""; display: block; width: 14px; height: 14px; border-radius: 50%; background: #e6dcc6; transition: transform var(--t-quick); }
  .home i.on { background: #6f9a4c; }
  .home i.on::before { transform: translateX(14px); }
  .who .link { margin-left: -4px; }
  .link { align-self: flex-start; padding: 2px 4px; border: 0; background: none; color: var(--ink-soft); font: 600 var(--fs-small) var(--font-body); text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
  .link:hover { color: var(--ink-on-panel); }
  .filters { gap: 10px; }
  .seg { display: flex; padding: 3px; border-radius: 999px; background: rgba(12, 10, 8, 0.26); }
  .seg button { flex: 1; height: 32px; border: 0; border-radius: 999px; background: transparent; color: var(--ink-on-panel); font: 600 var(--fs-small) var(--font-body); cursor: pointer; transition: background-color var(--t-quick); }
  .seg button.on { background: var(--chip); color: var(--chip-ink); box-shadow: 0 2px 0 var(--chip-shadow); }
  .selects { display: flex; gap: 8px; }
  .selects > div { flex: 1; min-width: 0; position: relative; }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  .story { gap: 12px; min-height: 0; overflow-y: auto; scrollbar-width: thin; scrollbar-color: rgba(241, 231, 210, 0.3) transparent; }
  .story-top { display: flex; gap: 12px; align-items: center; }
  .who { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .who h2 { margin: 0; font: 600 var(--fs-title) var(--font-display); font-variation-settings: "SOFT" 100; overflow: hidden; text-overflow: ellipsis; }
  .who form { display: flex; gap: 6px; }
  .who input { width: 130px; height: 32px; padding: 0 10px; border-radius: 10px; border: 1px solid var(--paper-edge); background: rgba(12, 10, 8, 0.26); color: var(--ink-on-panel); font: 500 var(--fs-body) var(--font-body); }
  .look { font-size: var(--fs-small); color: var(--ink-soft); }
  dl { margin: 0; display: flex; flex-direction: column; gap: 6px; }
  dl div { display: flex; justify-content: space-between; gap: 12px; font-size: var(--fs-small); }
  dt { color: var(--ink-soft); }
  dd { margin: 0; text-align: right; font-weight: 600; }
  .note { margin: 0; font-size: var(--fs-small); color: var(--ink-soft); }
  .subj .bar { display: flex; height: 9px; border-radius: 999px; overflow: hidden; gap: 2px; background: rgba(20, 17, 12, 0.4); }
  .subj ul { list-style: none; margin: 8px 0 0; padding: 0; display: flex; flex-wrap: wrap; gap: 4px 12px; font-size: var(--fs-small); }
  .subj li { display: flex; gap: 6px; align-items: center; }
  .dot { width: 9px; height: 9px; border-radius: 50%; }
  .mini { height: 30px; padding: 0 12px; border-radius: 999px; border: 1px solid var(--paper-edge); background: transparent; color: var(--ink-on-panel); font: 600 var(--fs-small) var(--font-body); cursor: pointer; }
  .mini:hover:not(:disabled) { background: var(--hover-on-panel, rgba(241, 231, 210, 0.12)); }
  .mini:disabled { opacity: 0.4; cursor: default; }
  .hint { margin: 14px 0 0; font-size: var(--fs-small); color: var(--ink-soft); }
  button:focus-visible, input:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
</style>
