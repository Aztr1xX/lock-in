<script lang="ts">
  // The garden behind every tab, drawn like a page from a picture book: patchwork fields, a cottage behind
  // a picket fence, a path, and three of your own plants in pots on a stone step. The pieces come from scenery.ts,
  // the composition from land.ts, and where the sun and your plants go from skyline.ts.
  // It stays put while tabs change, so every tab feels like the same place. Colours follow the real time
  // of day (daylight.ts).
  // Built in layers so an idle screen costs almost nothing: the sky and the land are still pictures, painted
  // again only when the light has visibly changed. Whatever moves (clouds, a few tufts of grass, chimney
  // smoke, stars, fireflies, a butterfly) is a small layer of its own that slides over them.
  import type { Light } from "./daylight";
  import { mix } from "./daylight";
  import { store } from "../game/store.svelte";
  import { cloud, frontGrass, GLOW, highCloud, type WorldStyle } from "./scenery";
  import { yardStyle } from "./yard";
  import { cornerFlowers, gardenLand, meadowLand, stoneStep } from "./land";
  import { still } from "./still.svelte";
  import { plantLight, potted } from "../round/scenes/room";
  import { HOME_POTS, lightMoved, orbAt, plantsOnHome, RIDGE, type Place } from "./skyline";

  let { L: now, width, height, calm = false, variant = "full", place = "home", plants = "none", style: given }: {
    L: Light; width: number; height: number;
    /** Nothing moves (behind a full-screen moment, which has motion of its own). */
    calm?: boolean;
    /** "sky": the Quiet sky focus scene, nearly all sky over one low meadow. */
    variant?: "full" | "sky";
    /** What's in front, so the sun and clouds keep clear of it. */
    place?: Place;
    /** Three of your own plants on their step ("home"), or not ("none": a round has the one you're growing, and
     *  the Garden tab shows the real thing). */
    plants?: "home" | "none";
    /** The colours of the fence, the cottage and the path, if not the ones you've put up. */
    style?: WorldStyle;
  } = $props();

  const id = $props.id();
  const style = $derived(given ?? yardStyle(store.yard));
  // every world on screen drifts to the same clock, so nothing jumps when one fades into another
  const born = performance.now() / 1000;
  const sky = $derived(variant === "sky");

  // the light the world is painted in: it follows the hour in steps too small to see
  let held: Light | null = null;
  const L = $derived.by(() => (held && !lightMoved(held, now) ? held : (held = now)));

  // drawn at 1280 x 800 and covering the window, anchored bottom middle (like Home's characters)
  const s = $derived(Math.max(width / 1280, height / 800));
  const ox = $derived((width - 1280 * s) / 2), oy = $derived(height - 800 * s);
  const tf = $derived(`translate(${ox} ${oy}) scale(${s})`);

  // the warm band low in the sky ends where the hills begin, or nobody would ever see it
  const glow = $derived(sky ? [50, 76] : [34, 57]);
  // high cloud keeps to the sides: the words are in the middle
  const WISPS: [number, number, number, number][] = [[0.7, 0.25, 250, 1.3], [0.86, 0.36, 220, 1], [0.02, 0.3, 240, 1.3], [0.68, 0.42, 150, 0.8]];

  const day = $derived(L.stars < 0.2);
  // how far the sun (or moon) is along its way: daylight.ts moves it from 0.1 to 0.9 across the sky
  const orb = $derived(orbAt(Math.max(0, Math.min(1, (now.ox - 0.1) / 0.8)), place, sky, width, height));

  // Clouds keep to two lanes, one above the words and one along the hills, so they never pass behind them.
  // `h` is their foot: px from the top of the window, or px over the hills.
  const hills = $derived(oy + (sky ? 640 : RIDGE + 18) * s);
  const CLOUDS = [
    { w: 128, seed: 1, top: 80, dur: 420, at: 0.13 }, { w: 92, seed: 4, top: 66, dur: 520, at: 0.7 },
    { w: 190, seed: 2, over: 0, dur: 460, at: 0.3 }, { w: 132, seed: 6, over: 4, dur: 560, at: 0.72 }, { w: 158, seed: 9, over: -4, dur: 500, at: 0.93 },
  ];
  const BIG = [{ w: 300, seed: 3, over: 66, dur: 600, at: 0.62 }, { w: 220, seed: 8, over: 120, dur: 700, at: 0.9 }];

  const STARS: [number, number][] = [[0.05, 90], [0.11, 34], [0.17, 150], [0.22, 62], [0.28, 24], [0.31, 118], [0.345, 214], [0.4, 30], [0.62, 26], [0.655, 208], [0.69, 118], [0.73, 52], [0.78, 164], [0.83, 28], [0.88, 96], [0.93, 190], [0.97, 60], [0.08, 230], [0.9, 262], [0.24, 280], [0.02, 178], [0.765, 288]];
  const star = (r: number) => `M0 ${-r}Q${r * 0.16} ${-r * 0.16} ${r} 0Q${r * 0.16} ${r * 0.16} 0 ${r}Q${-r * 0.16} ${r * 0.16} ${-r} 0Q${-r * 0.16} ${-r * 0.16} 0 ${-r}Z`;
  const FLIES: [number, number][] = [[230, 640], [420, 660], [700, 640], [980, 672], [1180, 664], [80, 668]];
  const TUFTS: [number, number, number][] = [[196, 796, 1.1], [398, 800, 0.95], [742, 800, 0.9], [936, 798, 1], [1096, 797, 1.15]];
  const tuft = "M-13 0C-13 -10 -17 -18 -22 -24C-11 -19 -7 -10 -5 0ZM-5 0C-5 -14 -2 -25 2 -33C4 -22 4 -12 4 0ZM5 0C7 -10 12 -17 19 -21C14 -12 12 -6 12 0Z";

  const land = $derived(sky ? meadowLand(L, style) : gardenLand(L, style, id));
  const front = $derived(frontGrass(L) + (sky ? "" : cornerFlowers(L)));

  // your own plants, each as a still picture in its pot (the pictures are cached, see art/plants.ts)
  const garden = $derived(plants !== "none" && store.loaded && !store.broken ? store.game.garden : []);
  const pots = $derived(plants === "none" || sky ? "" : stoneStep(L)
    + plantsOnHome(garden, store.data.settings.homePlants).map((p, i) => potted(HOME_POTS[i], p, (c) => mix(c, L.near, L.stars * 0.4), plantLight(L))).join(""));
</script>

{#snippet puff(c: { w: number; seed: number; dur: number; at: number }, foot: number)}
  <div class="cloud" style="width: {c.w}px; height: {c.w * 0.46}px; top: {foot - c.w * 0.44}px; --go: {width + c.w * 2 + 40}px; left: {-c.w - 20}px; animation-duration: {c.dur}s; animation-delay: {-c.at * c.dur - born}s; --at: {c.at}">
    <svg viewBox="-4 {-c.w * 0.44} {c.w + 8} {c.w * 0.46}" width={c.w} height={c.w * 0.46}>{@html cloud(c.w, c.seed, L)}</svg>
  </div>
{/snippet}

<div class="world" aria-hidden="true" class:calm class:held={still.on} data-plants={plants}>
  <div class="layer skyfill" style="background: linear-gradient({L.sky0}, {L.sky1} {glow[0]}%, {L.sky2} {glow[1]}%)"><div class="grain"></div></div>
  {#if L.stars > 0.01}
    {#each STARS as [x, y], i}
      <svg class="star" class:twinkle={i % 3 === 0} viewBox="-5 -5 10 10" width="10" height="10" style="left: {x * width - 5}px; top: {y - 5}px; --o: {L.stars * (i % 3 ? 0.7 : 1)}; animation-delay: {-i * 0.9 - born}s"><path d={star(i % 3 ? 2.2 : 4)} fill="#f4ecd4"></path></svg>
    {/each}
  {/if}
  <svg class="orb" viewBox="-110 -110 220 220" width="220" height="220" style="transform: translate({(orb.x - 110).toFixed(1)}px, {(orb.y - 110).toFixed(1)}px)">
    <defs><radialGradient id="{id}-halo"><stop offset="0.25" stop-color={L.halo} stop-opacity="0.65"></stop><stop offset="1" stop-color={L.halo} stop-opacity="0"></stop></radialGradient></defs>
    <circle r="108" fill="url(#{id}-halo)"></circle>
    {#if L.moon}
      <circle r="27" fill={L.orb}></circle>
      <path d="M12 -24.200A27 27 0 0 1 -9 25.500A30 30 0 0 0 12 -24.200Z" fill={mix(L.orb, L.sky0, 0.14)}></path>
      <path d="M-14 -8c0 -5 8 -6 9 -1s-3 7 -6 6s-3 -3 -3 -5ZM-3 9c1 -3 6 -3 6 0s-3 4 -5 3s-1 -2 -1 -3ZM2 -15c2 -2 5 0 4 2s-4 2 -5 1s0 -2 1 -3Z" fill={mix(L.orb, L.sky0, 0.2)}></path>
    {:else}
      <circle r="37" fill={L.orb}></circle>
      <path d="M-26 -14C-20 -26 -6 -31 6 -28C-6 -24 -16 -16 -20 -4C-24 -4 -28 -8 -26 -14Z" fill="#fffdf0" opacity="0.4"></path>
    {/if}
  </svg>
  {#if day}<svg class="layer" viewBox="0 0 {width} {height}" {width} {height}>{@html highCloud(width, height, L, WISPS)}</svg>{/if}
  {#each CLOUDS as c}{@render puff(c, c.top ?? hills + (c.over ?? 0))}{/each}
  {#if sky}{#each BIG as c}{@render puff(c, hills - c.over)}{/each}{/if}

  <!-- the land: painted once, with a soft mottle and paper grain so flat colour reads like gouache -->
  <svg class="layer" viewBox="0 0 {width} {height}" {width} {height}>
    <defs>
      {@html GLOW}
      <filter id="{id}-paint" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.006 0.018" numOctaves="3" seed="7" result="wash"></feTurbulence>
        <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="3" result="paper"></feTurbulence>
        <feComposite in="wash" in2="paper" operator="arithmetic" k2="0.62" k3="0.38" result="both"></feComposite>
        <feColorMatrix in="both" type="matrix" values="0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0 0 0 0 1" result="g"></feColorMatrix>
        <feComposite in="SourceGraphic" in2="g" operator="arithmetic" k1="0.36" k2="0.82"></feComposite>
      </filter>
    </defs>
    <g transform={tf} filter="url(#{id}-paint)">{@html land}</g>
  </svg>

  {#if !sky && place === "home"}
    <!-- a thread of smoke from the cottage chimney (not in a round: nothing new moves while you study) -->
    <svg class="smoke" viewBox="-14 -46 28 48" width={28 * s} height={48 * s} style="left: {ox + 837 * s}px; top: {oy + 428 * s}px; animation-delay: {-born}s"><g fill="none" stroke={L.cloud} stroke-linecap="round" opacity="0.55"><path d="M0 0C-7 -9 6 -14 0 -24S4 -38 -2 -44" stroke-width="4.500"></path></g></svg>
  {/if}

  {#if day && !sky && place === "home"}
    <!-- a cloud's shadow now and then, sliding over the hills (not in a round: nothing new moves while you study) -->
    <div class="shade-lane" style="top: {oy + 408 * s}px; height: {236 * s}px"><i style="width: {560 * s}px; --go: {width + 1120 * s}px; left: {-560 * s}px; animation-delay: {-22 - born}s"></i></div>
  {/if}

  {#if pots}<svg class="layer" viewBox="0 0 {width} {height}" {width} {height}><g transform={tf}>{@html pots}</g></svg>{/if}

  <svg class="layer" viewBox="0 0 {width} {height}" {width} {height}><g transform={tf}>{@html front}</g></svg>
  {#each TUFTS as [x, y, k], i}
    <svg class="sway" viewBox="-24 -36 48 36" width={48 * k * s} height={36 * k * s} style="left: {ox + (x - 24 * k) * s}px; top: {oy + (y + 4 - 36 * k) * s}px; animation-delay: {-i * 1.7 - born}s"><path d={tuft} fill={L.tuft}></path></svg>
  {/each}
  {#if L.stars > 0.3}
    {#each FLIES as [x, y], i}<i class="fly" style="left: {ox + x * s}px; top: {oy + y * s}px; animation-delay: {-i * 1.7 - born}s"></i>{/each}
  {:else if day && (L.phase === "day" || L.phase === "golden") && !sky}
    <div class="flutter" style="top: {oy}px; scale: {s}; left: {ox}px"><svg class="wings" viewBox="-12 -10 24 20" width="24" height="20" style="animation-delay: {-born}s">
      <path d="M0 0C-7 -9 -13 -4 -7 2ZM0 0C7 -9 13 -4 7 2Z" fill="#f2b8c4" stroke="#8a5560" stroke-width="0.8"></path>
      <path d="M0 -4L0 4" stroke="#3a2c24" stroke-width="1.4" stroke-linecap="round"></path>
    </svg></div>
  {/if}
</div>

<style>
  .world { position: absolute; inset: 0; overflow: hidden; }
  .world > * { position: absolute; }
  /* a minute into a round, and behind other windows, it holds still (ui/still.svelte.ts) */
  .held :global(*) { animation-play-state: paused !important; }
  .layer { display: block; inset: 0; will-change: transform; }
  .grain { position: absolute; inset: 0; opacity: 0.5; mix-blend-mode: multiply;
    background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='260' height='260'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.42  0 0 0 0 0.37  0 0 0 0 0.3  0 0 0 0.6 -0.05'/></filter><rect width='260' height='260' filter='url(%23n)'/></svg>"); }
  svg { overflow: visible; }
  svg.layer { overflow: hidden; }

  .orb { left: 0; top: 0; }
  .cloud { animation: drift linear infinite; will-change: transform; }
  .cloud svg { display: block; }
  @keyframes drift { to { transform: translateX(var(--go)); } }
  .shade-lane { left: 0; right: 0; overflow: hidden; mask-image: linear-gradient(transparent, #000 30%, #000 72%, transparent); }
  .shade-lane i { position: absolute; top: 6%; height: 88%; border-radius: 50%; background: radial-gradient(closest-side, rgba(28, 48, 44, 0.3), rgba(28, 48, 44, 0.2) 45%, transparent); animation: drift 84s linear infinite; will-change: transform; }
  .sway { transform-origin: 50% 100%; animation: sway 7s ease-in-out infinite alternate; will-change: transform; }
  @keyframes sway { from { transform: rotate(-3deg); } to { transform: rotate(3deg); } }
  .smoke { transform-origin: 50% 100%; animation: smoke 8s ease-in-out infinite alternate; will-change: transform; }
  @keyframes smoke { from { transform: skewX(-7deg); opacity: 0.75; } to { transform: skewX(8deg) scaleY(1.1); opacity: 1; } }
  .star { opacity: var(--o); }
  .twinkle { animation: twinkle 5s ease-in-out infinite; }
  @keyframes twinkle { 50% { opacity: calc(var(--o) * 0.35); } }
  .fly { width: 5px; height: 5px; margin: -2.5px; border-radius: 50%; background: #f2dc8a; box-shadow: 0 0 8px 2px rgba(242, 220, 138, 0.4); animation: fly 9s ease-in-out infinite; }
  @keyframes fly { 0%, 100% { transform: translate(0, 0); opacity: 0.2; } 30% { opacity: 1; } 50% { transform: translate(14px, -18px); opacity: 0.9; } 80% { transform: translate(-8px, -6px); opacity: 0.3; } }
  .flutter { transform-origin: 0 0; width: 0; height: 0; }
  .flutter .wings { position: absolute; animation: flutter 48s linear infinite, wings 0.35s ease-in-out infinite alternate; }
  @keyframes flutter {
    0% { translate: -40px 640px; opacity: 1; } 8% { translate: 180px 600px; }
    16% { translate: 380px 630px; } 24% { translate: 560px 590px; opacity: 1; }
    25%, 100% { translate: 600px 590px; opacity: 0; }
  }
  @keyframes wings { from { transform: scaleX(1); } to { transform: scaleX(0.35); } }
  .calm * { animation-play-state: paused !important; }
  .calm .flutter { display: none; }
  @media (prefers-reduced-motion: reduce) { .world * { animation: none !important; } .flutter { display: none; }
    .cloud { transform: translateX(calc(var(--go) * var(--at, 0.5))); } }
</style>
