<script lang="ts">
  // The garden behind every tab, drawn like a page from a picture book: patchwork fields with
  // dotted hedgerows, round trees, a meadow of little flowers, painted in flat gouache-like
  // colour with a soft mottle and paper grain (no outlines on scenery, so the ink-lined
  // characters stand out). Far layers fade into the sky so depth reads at a glance.
  // It stays put while tabs change, so every tab feels like the same place. Colours follow the
  // real time of day (daylight.ts). Motion is small and slow: drifting clouds, swaying grass,
  // fireflies at night, a butterfly now and then by day.
  // Three stacked SVGs: the sky (clouds move), the land (still, painted once a minute) and the
  // front edge (grass and insects move), so the painted land never has to be redrawn.
  import type { Light } from "./daylight";
  import { mix } from "./daylight";

  // variant "sky": the Quiet sky focus scene, nearly all sky over one low meadow with a cabin
  let { L, width, height, calm = false, variant = "full" }: { L: Light; width: number; height: number; calm?: boolean; variant?: "full" | "sky" } = $props();

  // drawn at 1280 x 800 and covering the window, anchored bottom middle (like Home's characters)
  const s = $derived(Math.max(width / 1280, height / 800));
  const tf = $derived(`translate(${(width - 1280 * s) / 2} ${height - 800 * s}) scale(${s})`);

  // a picture-book cloud: a long flat base with uneven puffs along the top (no two alike)
  function cloud(w: number, seed: number) {
    const puffs: string[] = [];
    let x = 14;
    let i = 0;
    while (x < w - 10) {
      const r = 10 + ((seed * 7 + i * 13) % 11) + (i === 1 || i === 2 ? 8 : 0);
      puffs.push(`<circle cx="${x}" cy="${-r * 0.55}" r="${r}"></circle>`);
      x += r * 1.15;
      i++;
    }
    return puffs.join("") + `<rect x="0" y="-14" width="${w}" height="14" rx="7"></rect>`;
  }
  const CLOUDS = [
    { svg: cloud(170, 1), y: 214, dur: 300, delay: -40 },
    { svg: cloud(96, 4), y: 150, dur: 380, delay: -230 },
    { svg: cloud(220, 2), y: 262, dur: 340, delay: -150 },
  ];

  const FAR = "M0 452 C90 424 170 414 250 428 C330 442 380 404 470 402 C560 400 600 430 690 424 C790 417 840 386 940 389 C1040 392 1090 424 1180 416 C1230 412 1260 404 1280 402 L1280 800 L0 800 Z";
  const FAR2 = "M0 494 C120 466 210 480 320 472 C450 462 520 440 640 448 C760 456 830 478 950 470 C1060 463 1150 446 1280 454 L1280 800 L0 800 Z";
  const MID = "M0 548 C140 524 260 536 400 528 C560 519 650 540 800 534 C960 528 1100 508 1280 520 L1280 800 L0 800 Z";
  const NEAR = "M0 618 C200 590 420 604 640 596 C860 588 1060 606 1280 590 L1280 800 L0 800 Z";
  const PATH = "M330 800 C380 742 470 700 600 672 C720 646 860 640 990 628 C1100 618 1200 600 1300 590 L1300 616 C1200 628 1104 646 996 656 C872 668 744 676 640 700 C540 724 470 760 452 800 Z";
  const FRONT = "M0 750 C180 736 360 752 560 744 C760 736 980 754 1280 738 L1280 800 L0 800 Z";

  // patchwork: field shapes on the far and middle hills (clipped to each hill), with hedgerows
  // of small round bushes along their edges. Tints alternate so the fields read as a quilt.
  const FIELDS_FAR = [
    { d: "M-10 440 L230 440 L200 560 L-10 560 Z", t: 0 }, { d: "M230 440 L470 430 L455 560 L200 560 Z", t: 1 },
    { d: "M470 430 L690 440 L720 560 L455 560 Z", t: 2 }, { d: "M690 440 L930 450 L960 560 L720 560 Z", t: 1 },
    { d: "M930 450 L1290 430 L1290 560 L960 560 Z", t: 0 },
  ];
  const HEDGE_FAR = [[230, 478, 200, 560], [470, 452, 455, 560], [690, 456, 720, 560], [930, 470, 960, 560]];
  const FIELDS_MID = [
    { d: "M-10 520 L300 520 L262 640 L-10 640 Z", t: 1 }, { d: "M300 520 L620 515 L640 640 L262 640 Z", t: 2, rows: true },
    { d: "M620 515 L1010 510 L1060 640 L640 640 Z", t: 0 }, { d: "M1010 510 L1290 500 L1290 640 L1060 640 Z", t: 2 },
  ];
  const HEDGE_MID = [[300, 534, 268, 610], [620, 536, 634, 610], [1010, 526, 1046, 610]];
  // dots along a line, for hedgerows
  const dots = (x1: number, y1: number, x2: number, y2: number, gap = 9) => {
    const n = Math.max(2, Math.round(Math.hypot(x2 - x1, y2 - y1) / gap));
    return Array.from({ length: n + 1 }, (_, i) => [x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n, i]);
  };

  const TREES = [
    { x: 96, y: 536, r: 25 }, { x: 136, y: 534, r: 17 }, { x: 452, y: 528, r: 20 },
    { x: 1030, y: 516, r: 27 }, { x: 1074, y: 520, r: 17 }, { x: 1230, y: 520, r: 23 },
  ];
  const CYPRESS = [{ x: 900, y: 532, h: 62 }, { x: 921, y: 534, h: 46 }];
  // meadow flowers in small clumps (five round petals each), scattered near the path
  const FLOWERS = [
    [214, 640, 0], [230, 648, 1], [206, 654, 0], [292, 632, 1], [760, 618, 0], [776, 626, 1], [742, 628, 1],
    [1104, 612, 0], [1120, 620, 1], [1160, 630, 0], [560, 676, 1], [576, 686, 0], [92, 690, 1], [110, 698, 0], [1196, 664, 1], [1214, 672, 0],
  ];
  const PEBBLES = [[468, 742, 3], [520, 708, 2.5], [612, 690, 3], [700, 664, 2.4], [826, 652, 3], [930, 644, 2.4], [1060, 632, 2.8], [1180, 614, 2.4]];
  const TUFTS = [40, 150, 270, 420, 610, 760, 880, 1010, 1140, 1240].map((x, i) => ({ x, y: 748 + (i % 3) * 4, d: (i * 0.73) % 3, k: 0.8 + (i % 4) * 0.12 }));
  const STARS = [[90, 80], [180, 52], [262, 130], [350, 70], [430, 160], [520, 42], [610, 110], [700, 64], [790, 150], [880, 40], [960, 120], [1050, 72], [1140, 140], [1220, 58], [150, 200], [1000, 210]];
  const FLIES = [[230, 600], [420, 640], [700, 610], [980, 640], [1180, 620], [80, 650]];

  const edge = (c: string) => mix(c, "#fff6e0", 0.22);
  const shade = (c: string) => mix(c, "#0c0a08", 0.32);
  const haze = (c: string, t: number) => mix(c, L.sky2, t);
  // three tints of a colour for patchwork fields: as is, a little golden, a little deeper
  const tint = (c: string, t: number) => (t === 0 ? c : t === 1 ? mix(c, "#e8c060", 0.18) : mix(c, "#2c3a20", 0.14));
  const farC = $derived(haze(L.far2, 0.18));
  const midC = $derived(L.mid);
  const day = $derived(L.stars < 0.2);
</script>

<div class="world" aria-hidden="true" class:calm>
  <!-- sky: gradient, stars, the sun or moon, drifting clouds -->
  <svg class="layer" viewBox="0 0 {width} {height}" width={width} height={height}>
    <defs>
      <linearGradient id="w-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color={L.sky0}></stop><stop offset="0.5" stop-color={L.sky1}></stop><stop offset="0.72" stop-color={L.sky2}></stop>
      </linearGradient>
    </defs>
    <rect width={width} height={height} fill="url(#w-sky)"></rect>
    <g transform={tf}>
      {#if L.stars > 0.01}
        <g fill="#f4ecd4" opacity={L.stars}>
          {#each STARS as [x, y], i}<circle class="star" cx={x} cy={y} r={i % 3 ? 1.3 : 1.9} style="animation-delay: {-(i * 0.9) % 5}s"></circle>{/each}
        </g>
      {/if}
      <g transform="translate({L.ox * 1280} {L.oy * 800})">
        <circle r="96" fill={L.halo} opacity="0.16"></circle>
        <circle r="66" fill={L.halo} opacity="0.24"></circle>
        <circle r={L.moon ? 26 : 38} fill={L.orb}></circle>
        {#if L.moon}<circle cx="-8" cy="-6" r="5" fill={mix(L.orb, L.sky0, 0.16)}></circle><circle cx="7" cy="7" r="3" fill={mix(L.orb, L.sky0, 0.14)}></circle>{/if}
      </g>
      {#each CLOUDS as c}
        <g class="drift" style="animation-duration: {c.dur}s; animation-delay: {c.delay}s">
          <g transform="translate(0 {c.y})"><g fill={L.cloudShade}>{@html c.svg}</g><g fill={L.cloud} transform="translate(-3 -5)">{@html c.svg}</g></g>
        </g>
      {/each}
    </g>
  </svg>

  {#if variant === "full"}
  <!-- land: still, painted with a soft mottle so flat colour reads like gouache -->
  <svg class="layer land" viewBox="0 0 {width} {height}" width={width} height={height}>
    <defs>
      <filter id="w-paint" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.006 0.018" numOctaves="3" seed="7" result="n"></feTurbulence>
        <feColorMatrix in="n" type="matrix" values="0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0 0 0 0 1" result="g"></feColorMatrix>
        <feComposite in="SourceGraphic" in2="g" operator="arithmetic" k1="0.42" k2="0.8" k3="0" k4="0"></feComposite>
      </filter>
      <clipPath id="w-far2"><path d={FAR2}></path></clipPath>
      <clipPath id="w-mid"><path d={MID}></path></clipPath>
      <pattern id="w-rows" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(-14)"><rect width="10" height="4" fill="#000" opacity="0.08"></rect></pattern>
    </defs>
    <g transform={tf} filter="url(#w-paint)">
      <path d={FAR} fill={haze(L.far, 0.32)}></path>

      <path d={FAR2} fill={shade(haze(L.far, 0.32))} opacity="0.22" transform="translate(0 -4)"></path>
      <g clip-path="url(#w-far2)">
        <path d={FAR2} fill={farC}></path>
        {#each FIELDS_FAR as f}<path d={f.d} fill={tint(farC, f.t)}></path>{/each}
        <g fill={haze(L.tree, 0.3)}>
          {#each HEDGE_FAR as [x1, y1, x2, y2]}{#each dots(x1, y1, x2, y2, 5) as [x, y, i]}<circle cx={x} cy={y} r={3.4 + (i % 3) * 0.7}></circle>{/each}{/each}
        </g>
      </g>
      {#if day}<path d={FAR2} fill="none" stroke={edge(farC)} stroke-width="2" opacity="0.4"></path>{/if}

      <path d={MID} fill={shade(farC)} opacity="0.28" transform="translate(0 -6)"></path>
      <g clip-path="url(#w-mid)">
        <path d={MID} fill={midC}></path>
        {#each FIELDS_MID as f}
          <path d={f.d} fill={tint(midC, f.t)}></path>
          {#if f.rows}<path d={f.d} fill="url(#w-rows)"></path>{/if}
        {/each}
        <g fill={L.tree}>
          {#each HEDGE_MID as [x1, y1, x2, y2]}{#each dots(x1, y1, x2, y2, 7) as [x, y, i]}<circle cx={x} cy={y} r={4.6 + (i % 3) * 0.9}></circle>{/each}{/each}
        </g>
      </g>
      {#if day}<path d={MID} fill="none" stroke={edge(midC)} stroke-width="2" opacity="0.38"></path>{/if}
      {#each TREES as t}
        <g transform="translate({t.x} {t.y})">
          <rect x="-3" y={-t.r * 0.4} width="6" height={t.r * 0.9} rx="2" fill={L.trunk}></rect>
          <circle cy={-t.r * 0.9} r={t.r} fill={shade(L.tree)} transform="translate(2 3)" opacity="0.45"></circle>
          <circle cy={-t.r * 0.9} r={t.r} fill={L.tree}></circle>
          <path d="M{-t.r * 0.62} {-t.r * 1.2} A{t.r * 0.8} {t.r * 0.8} 0 0 1 {t.r * 0.1} {-t.r * 1.72}" stroke={L.treeHi} stroke-width={t.r * 0.22} fill="none" stroke-linecap="round"></path>
        </g>
      {/each}
      {#each CYPRESS as c}
        <g transform="translate({c.x} {c.y})">
          <ellipse cy={-c.h / 2} rx={c.h * 0.17} ry={c.h / 2} fill={L.tree}></ellipse>
          <path d="M{-c.h * 0.08} {-c.h * 0.8} Q{-c.h * 0.12} {-c.h * 0.5} {-c.h * 0.08} {-c.h * 0.22}" stroke={L.treeHi} stroke-width="3" fill="none" stroke-linecap="round"></path>
        </g>
      {/each}
      <g transform="translate(724 492)">
        <path d="M0 40 L0 16 L28 0 L56 16 L56 40 Z" fill={shade(midC)} opacity="0.35" transform="translate(3 3)"></path>
        <path d="M0 40 L0 16 L28 0 L56 16 L56 40 Z" fill={mix(L.sky2, "#ffffff", 0.25)} opacity="0.78"></path>
        <path d="M2 38 L54 38 L54 17 L28 2 L2 17 Z" fill="#f6cf74" opacity={L.lamp * 0.85}></path>
        <path d="M28 0 L28 40 M0 27 L56 27 M14 8 L14 40 M42 8 L42 40" stroke={shade(midC)} stroke-width="1.4" opacity="0.6"></path>
      </g>

      <path d={NEAR} fill={shade(midC)} opacity="0.32" transform="translate(0 -7)"></path>
      <path d={NEAR} fill={L.near}></path>
      {#if day}<path d={NEAR} fill="none" stroke={edge(L.near)} stroke-width="2.2" opacity="0.35"></path>{/if}
      <path d={PATH} fill={shade(L.path)} opacity="0.2" transform="translate(0 4)"></path>
      <path d={PATH} fill={L.path}></path>
      <g fill={shade(L.path)} opacity="0.5">{#each PEBBLES as [x, y, r]}<ellipse cx={x} cy={y} rx={r * 1.4} ry={r}></ellipse>{/each}</g>
      <g fill={L.trunk}>
        {#each [150, 182, 214, 246] as x}<rect x={x - 3} y="566" width="6" height="34" rx="2"></rect>{/each}
        <rect x="140" y="574" width="116" height="5" rx="2"></rect><rect x="140" y="588" width="116" height="5" rx="2"></rect>
      </g>
      {#each FLOWERS as [x, y, k]}
        <g transform="translate({x} {y})">
          <path d="M0 0 L0 8" stroke={shade(L.near)} stroke-width="1.6"></path>
          <g fill={k ? L.speck : mix(L.speck, "#fffaf0", 0.7)}>
            {#each [0, 72, 144, 216, 288] as a}<circle cx={Math.cos(a * Math.PI / 180) * 3} cy={Math.sin(a * Math.PI / 180) * 3} r="2.3"></circle>{/each}
          </g>
          <circle r="1.6" fill={k ? mix(L.speck, "#7a3a20", 0.5) : L.speck}></circle>
        </g>
      {/each}
      <path d={FRONT} fill={L.tuft}></path>
    </g>
  </svg>

  <!-- front: grass along the bottom, insects, passing cloud shadows -->
  <svg class="layer" viewBox="0 0 {width} {height}" width={width} height={height}>
    <g transform={tf}>
      {#if day && !L.moon}
        <g class="drift slow" style="animation-delay: -120s"><ellipse cx="300" cy="660" rx="150" ry="20" fill="#0c0a08" opacity="0.06"></ellipse></g>
      {/if}
      {#each TUFTS as t}
        <g transform="translate({t.x} {t.y}) scale({t.k})"><g class="sway" style="animation-delay: {-t.d}s">
          <path d="M-12 0 C-12 -10 -16 -18 -20 -24 C-10 -18 -6 -10 -5 0 Z M-4 0 C-4 -14 -2 -24 2 -32 C4 -22 4 -12 4 0 Z M6 0 C8 -10 12 -16 18 -20 C14 -12 12 -6 12 0 Z" fill={L.tuft}></path>
        </g></g>
      {/each}
      {#if L.stars > 0.3}
        <g fill="#f2dc8a" opacity={Math.min(1, L.stars)}>
          {#each FLIES as [x, y], i}<circle class="fly" cx={x} cy={y} r="2.4" style="animation-delay: {-i * 1.7}s"></circle>{/each}
        </g>
      {:else if L.phase === "day" || L.phase === "golden"}
        <g class="flutter"><g class="wings">
          <path d="M0 0 C-7 -9 -13 -4 -7 2 Z M0 0 C7 -9 13 -4 7 2 Z" fill="#f2b8c4"></path>
          <path d="M0 -4 L0 4" stroke="#3a2c24" stroke-width="1.4" stroke-linecap="round"></path>
        </g></g>
      {/if}
    </g>
  </svg>
  {:else}
  <!-- Quiet sky: one long far ridge, a low meadow, a cabin with a lamp in the window -->
  <svg class="layer land" viewBox="0 0 {width} {height}" width={width} height={height}>
    <defs>
      <filter id="w-paint2" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.006 0.018" numOctaves="3" seed="3" result="n"></feTurbulence>
        <feColorMatrix in="n" type="matrix" values="0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0 0 0 0 1" result="g"></feColorMatrix>
        <feComposite in="SourceGraphic" in2="g" operator="arithmetic" k1="0.42" k2="0.8" k3="0" k4="0"></feComposite>
      </filter>
    </defs>
    <g transform={tf} filter="url(#w-paint2)">
      <path d="M0 668 C160 650 300 640 460 650 C640 662 760 630 940 628 C1080 626 1180 646 1280 640 L1280 800 L0 800 Z" fill={haze(L.far, 0.4)}></path>
      <g fill={haze(L.tree, 0.38)}>{#each [[84, 652, 1], [102, 651, 1.3], [120, 650, 0.9], [598, 653, 0.9], [616, 652, 1.25], [1144, 640, 1.1], [1160, 641, 0.8]] as [x, y, k]}<g transform="translate({x} {y + 4}) scale({k})"><rect x="-1.4" y="-10" width="2.8" height="10"></rect><path d="M0 -34 C7 -34 9 -22 9 -16 C9 -10 5 -8 0 -8 C-5 -8 -9 -10 -9 -16 C-9 -22 -7 -34 0 -34 Z"></path></g>{/each}</g>
      <path d="M0 718 C220 700 420 690 640 698 C860 706 1040 690 1280 694 L1280 800 L0 800 Z" fill={L.near}></path>
      {#if day}<path d="M0 718 C220 700 420 690 640 698 C860 706 1040 690 1280 694" fill="none" stroke={edge(L.near)} stroke-width="2.2" opacity="0.35"></path>{/if}
      <g transform="translate(930 700)">
        <rect x="-4" y="-2" width="76" height="6" rx="3" fill={shade(L.near)} opacity="0.4"></rect>
        <path d="M0 0 V-34 H64 V0 Z" fill={mix(L.trunk, "#c9a27e", 0.35)}></path>
        <path d="M-8 -32 L32 -58 L72 -32 Z" fill={mix(L.trunk, "#7a3a2a", 0.4)}></path>
        <rect x="46" y="-62" width="8" height="16" fill={L.trunk}></rect>
        <rect x="10" y="-26" width="14" height="13" rx="1.5" fill={L.lamp > 0.15 ? "#f6cf74" : mix(L.sky2, "#ffffff", 0.3)} opacity={0.6 + L.lamp * 0.4}></rect>
        <rect x="36" y="-24" width="12" height="24" rx="1.5" fill={L.trunk}></rect>
        {#if L.lamp > 0.15}<circle cx="17" cy="-19" r="20" fill="#f6cf74" opacity={L.lamp * 0.25}></circle>{/if}
      </g>
      <path d="M0 760 C200 752 420 762 640 756 C860 750 1060 762 1280 752 L1280 800 L0 800 Z" fill={L.tuft}></path>
    </g>
  </svg>
  <svg class="layer" viewBox="0 0 {width} {height}" width={width} height={height}>
    <g transform={tf}>
      {#each TUFTS as t}
        <g transform="translate({t.x} {t.y}) scale({t.k})"><g class="sway" style="animation-delay: {-t.d}s">
          <path d="M-12 0 C-12 -10 -16 -18 -20 -24 C-10 -18 -6 -10 -5 0 Z M-4 0 C-4 -14 -2 -24 2 -32 C4 -22 4 -12 4 0 Z M6 0 C8 -10 12 -16 18 -20 C14 -12 12 -6 12 0 Z" fill={L.tuft}></path>
        </g></g>
      {/each}
      {#if L.stars > 0.3}
        <g fill="#f2dc8a" opacity={Math.min(1, L.stars)}>
          {#each FLIES as [x, y], i}<circle class="fly" cx={x} cy={y} r="2.4" style="animation-delay: {-i * 1.7}s"></circle>{/each}
        </g>
      {/if}
    </g>
  </svg>
  {/if}
  <div class="grain"></div>
</div>

<style>
  .world { position: absolute; inset: 0; overflow: hidden; }
  .layer { display: block; position: absolute; inset: 0; }
  .land { will-change: transform; }
  .grain { position: absolute; inset: 0; pointer-events: none; opacity: 0.5; mix-blend-mode: multiply;
    background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='260' height='260'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.42  0 0 0 0 0.37  0 0 0 0 0.3  0 0 0 0.6 -0.05'/></filter><rect width='260' height='260' filter='url(%23n)'/></svg>"); }

  .drift { animation: drift linear infinite; }
  .drift.slow { animation-duration: 300s; }
  @keyframes drift { from { transform: translateX(-260px); } to { transform: translateX(1540px); } }
  .sway { transform-origin: 0 0; animation: sway 7s ease-in-out infinite alternate; }
  @keyframes sway { from { transform: rotate(-3deg); } to { transform: rotate(3deg); } }
  .star { animation: twinkle 5s ease-in-out infinite; }
  @keyframes twinkle { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
  .fly { animation: fly 9s ease-in-out infinite; }
  @keyframes fly { 0%, 100% { transform: translate(0, 0); opacity: 0.2; } 30% { opacity: 1; } 50% { transform: translate(14px, -18px); opacity: 0.9; } 80% { transform: translate(-8px, -6px); opacity: 0.3; } }
  .flutter { animation: flutter 48s linear infinite; }
  @keyframes flutter {
    0% { transform: translate(-40px, 640px); opacity: 1; } 8% { transform: translate(180px, 600px); }
    16% { transform: translate(380px, 630px); } 24% { transform: translate(560px, 590px); opacity: 1; }
    25%, 100% { transform: translate(600px, 590px); opacity: 0; }
  }
  .wings { animation: wings 0.35s ease-in-out infinite alternate; transform-origin: 0 0; }
  @keyframes wings { from { transform: scaleX(1); } to { transform: scaleX(0.35); } }
  .calm .drift, .calm .sway, .calm .star, .calm .fly, .calm .flutter, .calm .wings { animation-play-state: paused; }
  @media (prefers-reduced-motion: reduce) { .drift, .sway, .star, .fly, .flutter, .wings { animation: none; } .flutter { display: none; } }
</style>
