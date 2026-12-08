<script lang="ts">
  // Dev only (?flora): sheets of the garden's plants for checking the art side by side.
  import { floraSvg, paintFilter, type Look } from "../art/flora";
  import { FLORA } from "../art/floraData";
  const q = new URLSearchParams(location.search);
  const mode = q.get("flora") || "all";
  const size = Number(q.get("size") || 120);
  const night = q.get("night") === "1";
  const region = q.get("region");
  const cwIdx = Number(q.get("cw") || 0);
  const trait = q.get("trait");
  const golden = q.get("golden") === "1";
  const dim = night ? "brightness(0.55) saturate(0.7) hue-rotate(8deg)" : q.get("dusk") === "1" ? "brightness(0.78) saturate(0.88) sepia(0.12)" : "none";
  const only = q.get("only")?.split(",");
  const list = FLORA.filter((f) => (region == null || f.region === Number(region)) && (!only || only.includes(f.key)));
  function box(look: Look, sz: number, i: number) {
    const h = Math.max(56, look.recipe.h * (look.trait === "giant" ? 1.25 : 1) + 22);
    const pad = 0.3 * h;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-h * 0.5 - pad} ${-h + 10 - pad} ${h + 2 * pad} ${h + 2 * pad}" width="${sz * 1.6}" height="${sz * 1.6}" style="margin:${-sz * 0.3}px; display:block; overflow:visible"><defs>${paintFilter("pf" + i)}</defs><ellipse rx="${h * 0.3}" ry="${h * 0.07}" fill="#4A3828"></ellipse>${floraSvg(look, "pf" + i)}</svg>`;
  }
  type Cell = { label: string; svg: string; tier?: number };
  const cells: Cell[] = [];
  let i = 0;
  if (mode === "all") {
    for (const f of list) { const cw = f.colours[Math.min(cwIdx, f.colours.length - 1)]; cells.push({ label: f.name, svg: box({ recipe: f.recipe, cw, stage: 4, seed: i + 1, trait, golden }, size, i++) }); }
  } else if (mode === "colours") {
    for (const f of list) for (const cw of f.colours) cells.push({ label: `${f.name}: ${cw.name}`, tier: cw.tier, svg: box({ recipe: f.recipe, cw, stage: 4, seed: i + 1 }, size, i++) });
  } else if (mode === "stages") {
    for (const f of list) for (let st = 0; st <= 4; st++) cells.push({ label: `${f.name} ${st}`, svg: box({ recipe: f.recipe, cw: f.colours[0], stage: st, seed: 5, budGreen: st < 4 }, size, i++) });
  } else if (mode === "traits") {
    const tr = ["", "golden", "glow", "frost", "twotone", "giant", "striped", "night", "speckled", "ruffled", "double", "silver", "tiny", "curled"];
    for (const f of list) for (const t of tr) cells.push({ label: `${f.name} ${t}`, svg: box({ recipe: f.recipe, cw: f.colours[0], stage: 4, seed: 9, trait: t && t !== "golden" ? t : null, golden: t === "golden" }, size, i++) });
  } else if (mode === "fit") {
    // every species with several plant ids and the giant look: how much each had to shrink to keep clear
    for (const f of list) for (let k = 0; k < 4; k++) cells.push({ label: f.key, svg: box({ recipe: f.recipe, cw: f.colours[0], stage: 4, seed: k + 1, trait: k === 3 ? "giant" : null }, 40, i++) });
  } else if (mode === "garden") {
    // a random garden: species and colours as the game would pick them
    const n = Number(q.get("n") || 40);
    let s = 7;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let k = 0; k < n; k++) {
      const f = list[Math.floor(r() * list.length)];
      const roll = r();
      const pool = f.colours.filter((c) => c.tier === (roll < 0.06 ? 2 : roll < 0.26 ? 1 : 0));
      const cw = (pool.length ? pool : f.colours)[Math.floor(r() * (pool.length || f.colours.length))];
      cells.push({ label: "", svg: box({ recipe: f.recipe, cw, stage: 4, seed: k + 3, golden: r() < 0.1 }, size, i++) });
    }
  }
</script>

<div class="lab" class:night style="--dim: {dim}; --sz: {size}px">
  {#each cells as c}
    <figure class:garden={mode === "garden"}>
      <div class="pic">{@html c.svg}</div>
      {#if c.label}<figcaption class="t{c.tier ?? 0}">{c.label}</figcaption>{/if}
    </figure>
  {/each}
</div>

<style>
  :global(body) { margin: 0; background: #7ea35a; }
  .lab { display: flex; flex-wrap: wrap; gap: 6px 4px; padding: 16px; background: linear-gradient(#8db35e, #7ea35a); filter: var(--dim); }
  figure { margin: 0; width: var(--sz); display: flex; flex-direction: column; align-items: center; }
  figure.garden { margin-right: -8px; }
  .pic { width: var(--sz); height: var(--sz); display: grid; place-items: center; }
  figcaption { font: 600 11px system-ui; color: #23301a; text-align: center; margin-top: 2px; }
  figcaption.t1 { color: #2e4ea8; }
  figcaption.t2 { color: #a8329a; }
</style>
