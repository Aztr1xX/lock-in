<script lang="ts">
  // Study nook: a desk under a window onto the live garden (the world shows through the glass), your own
  // plants on the sill beside Shrubert, and the wall on the right kept plain where the timer is written.
  // The room darkens with the hour and the lamp takes over: its light is soft pools, never a shape.
  // Everything is one still picture. Only the steam off the tea moves, on a small layer of its own.
  import { mix, type Light } from "../../ui/daylight";
  import { store } from "../../game/store.svelte";
  import type { Sprout } from "../look";
  import { booksUp, darkness, deep, edge, indoors, lit, plantLight, potted, pottedPlants, type Pot } from "./room";
  let { L, width, height, sprout = null }: { L: Light; width: number; height: number; sprout?: Sprout | null } = $props();
  const id = $props.id();
  const s = $derived(Math.max(width / 1280, height / 800));
  const ox = $derived((width - 1280 * s) / 2), oy = $derived(height - 800 * s);
  // in a very wide window the room is drawn larger and the ledge comes up behind the buttons: leave it empty there
  const roomy = $derived(s < 1.2);
  // the camera card stands in the bottom right corner (328 px of it), so the ledge holds only what fits before it
  const free = $derived(640 + (width / 2 - 328) / s);
  const books = $derived(roomy && free >= 890), framed = $derived(roomy && (free < 890 || free >= 950));
  const dark = $derived(darkness(L));
  const NIGHT = "#2a2431";
  const tone = $derived(indoors(dark, NIGHT));
  const wall = $derived(mix(mix("#57684f", L.sky1, 0.06), NIGHT, dark * 0.8)); // a deep sage, so the cream clock reads on it at any hour
  const board = $derived(mix(deep(wall, 0.12), "#6b5a44", 0.12));
  const wood = $derived(tone("#8f5f3c", 0.6)), desk = $derived(tone("#a5744c")), cloth = $derived(tone("#b8583c"));
  const paper = $derived(tone("#f6ecd6", 0.42)), brass = $derived(tone("#d9a94a", 0.35));
  const lamp = $derived(L.lamp);
  const WX = 124, WY = 64, WW = 532, WH = 436; // the window opening the world shows through
  const BOARDS = Array.from({ length: 62 }, (_, i) => -600 + i * 40);

  // two pots on the sill and one on the ledge; the newest plants stand in them
  const POTS: Pot[] = [{ x: 604, y: 502, w: 46, h: 92, colour: "#c97a52" }, { x: 330, y: 502, w: 42, h: 78, colour: "#7f9bb0" }, { x: 1188, y: 566, w: 36, h: 62, colour: "#d8b36a" }];
  const garden = $derived(store.loaded && !store.broken ? store.game.garden : []);
  // the first pot, beside Shrubert, has the one you're growing
  const own = $derived(sprout ? [sprout, ...pottedPlants(garden, POTS.length - 1)] : pottedPlants(garden, POTS.length));
  const pot = (i: number) => potted(POTS[i], own[i], tone, plantLight(L), sprout && !i ? sprout.stage : 4);

  const VALANCE = `M138 43H662V98${Array.from({ length: 9 }, () => "q-29 14 -58.200 0").join("")}Z`;
  const fold = (d: string) => ({ d, c: deep(cloth, 0.2) });
</script>

<svg class="nook" viewBox="0 0 {width} {height}" {width} {height} aria-hidden="true">
  <defs>
    <filter id="{id}-paint" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.008 0.02" numOctaves="3" seed="12" result="n"></feTurbulence>
      <feColorMatrix in="n" type="matrix" values="0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0 0 0 0 1" result="g"></feColorMatrix>
      <feComposite in="SourceGraphic" in2="g" operator="arithmetic" k1="0.34" k2="0.84" k3="0" k4="0"></feComposite>
    </filter>
    <radialGradient id="{id}-glow"><stop offset="0" stop-color="#ffd68a" stop-opacity="0.62"></stop><stop offset="0.35" stop-color="#ffcf80" stop-opacity="0.3"></stop><stop offset="0.7" stop-color="#ffc878" stop-opacity="0.08"></stop><stop offset="1" stop-color="#ffc878" stop-opacity="0"></stop></radialGradient>
    <radialGradient id="{id}-sun"><stop offset="0" stop-color="#fff2cc" stop-opacity="0.5"></stop><stop offset="1" stop-color="#fff2cc" stop-opacity="0"></stop></radialGradient>
    <linearGradient id="{id}-shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color={mix(tone("#e6cf9e"), "#ffdc92", lamp * 0.7)}></stop><stop offset="1" stop-color={mix(tone("#f0dfb6"), "#fff0bd", lamp)}></stop></linearGradient>
    <linearGradient id="{id}-desk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color={lit(desk, 0.1)}></stop><stop offset="1" stop-color={deep(desk, 0.2)}></stop></linearGradient>
    <!-- wallpaper: a small sprig, just lighter than the wall so nothing competes with the clock -->
    <pattern id="{id}-sprig" width="58" height="66" patternUnits="userSpaceOnUse">
      <g fill="none" stroke={lit(wall, 0.4)} stroke-width="1.300" stroke-linecap="round" opacity="0.2">
        <path d="M14 26Q15 17 14 9M14 22q-5 -1 -6 -5q5 0 6 5M14 18q5 -1 6 -5q-5 0 -6 5M14 13q-4 -1 -4.500 -4.500M14 13q4 -1 4.500 -4.500"></path>
        <path d="M43 59Q44 50 43 42M43 55q-5 -1 -6 -5q5 0 6 5M43 51q5 -1 6 -5q-5 0 -6 5M43 46q-4 -1 -4.500 -4.500M43 46q4 -1 4.500 -4.500"></path>
      </g>
    </pattern>
    <clipPath id="{id}-wall"><path clip-rule="evenodd" d="M-600 -400H1880V644H-600ZM{WX} {WY}V{WY + WH}H{WX + WW}V{WY}Z"></path></clipPath>
  </defs>
  <g transform="translate({ox} {oy}) scale({s})">
    <g filter="url(#{id}-paint)" stroke-linejoin="round">
      <!-- the wall: paper above, painted boards below a narrow ledge -->
      <path fill-rule="evenodd" d="M-600 -400H1880V650H-600ZM{WX} {WY}V{WY + WH}H{WX + WW}V{WY}Z" fill={wall}></path>
      <path fill-rule="evenodd" d="M-600 -400H1880V566H-600ZM{WX} {WY}V{WY + WH}H{WX + WW}V{WY}Z" fill="url(#{id}-sprig)"></path>
      <path d="M-600 572H1880V650H-600Z" fill={board}></path>
      <path d={BOARDS.map((x) => `M${x} 576V650`).join("")} stroke={deep(board, 0.34)} stroke-width="1.600" opacity="0.75"></path>
      <path d={BOARDS.map((x) => `M${x + 2.5} 576V650`).join("")} stroke={lit(board, 0.2)} stroke-width="1.200" opacity="0.4"></path>
      <path d="M-600 572H1880V582H-600Z" fill={deep(board, 0.4)} opacity="0.5"></path>
      <path d="M-600 563H1880V573H-600Z" fill={lit(board, 0.12)} stroke={edge(board)} stroke-width="1.100"></path>
      <!-- light on the wall: from the lamp after dark -->
      <g clip-path="url(#{id}-wall)"><ellipse cx="196" cy="500" rx="430" ry="330" fill="url(#{id}-glow)" opacity={0.12 + lamp * 0.72}></ellipse></g>

      <!-- the window: frame, bars and the deep sill -->
      <path d="M{WX} {WY}H{WX + WW}V{WY + 9}H{WX + 8}V{WY + WH}H{WX}Z" fill="#0e0a08" opacity="0.22"></path>
      <path fill-rule="evenodd" d="M{WX - 22} {WY - 22}H{WX + WW + 22}V{WY + WH + 4}H{WX - 22}ZM{WX} {WY}V{WY + WH + 4}H{WX + WW}V{WY}Z" fill={wood} stroke={edge(wood)} stroke-width="1.400"></path>
      <path d="M{WX - 18} {WY + WH}V{WY - 18}H{WX + WW + 18}" fill="none" stroke={lit(wood, 0.3)} stroke-width="2" opacity="0.7"></path>
      {#each [`M${WX + WW / 2 - 5} ${WY}h10V${WY + WH}h-10Z`, `M${WX} ${WY + 176}H${WX + WW}v9H${WX}Z`] as d}<path {d} fill={wood} stroke={edge(wood)} stroke-width="1.200"></path>{/each}
      <path d="M{WX + WW / 2 - 3} {WY + 1}V{WY + WH}M{WX + 1} {WY + 178}H{WX + WW - 1}" stroke={lit(wood, 0.3)} stroke-width="1.600" opacity="0.7"></path>
      <path d="M84 499H696L702 515H78Z" fill={lit(wood, 0.12)} stroke={edge(wood)} stroke-width="1.400"></path><path d="M78 515H702V524H78Z" fill={deep(wood, 0.12)} stroke={edge(wood)} stroke-width="1.300"></path>
      <path d="M90 502H688" stroke={lit(wood, 0.42)} stroke-width="1.800" opacity="0.7"></path><path d="M84 526H708L700 540H96Z" fill="#0e0a08" opacity="0.2"></path>

      <!-- curtains on a rod, tied back, with folds that hang -->
      <path d="M34 36H766V44H34Z" fill={deep(wood, 0.16)} stroke={edge(wood)} stroke-width="1.300"></path><path d="M36 38.500H764" stroke={lit(wood, 0.35)} stroke-width="1.600" opacity="0.7"></path>
      {#each [30, 770] as x}<path d="M{x} 30q9 1 9 10t-9 10t-9 -10t9 -10Z" fill={brass} stroke={edge(brass)} stroke-width="1.300"></path><path d="M{x - 4} 36q2 -3 5 -3" stroke={lit(brass, 0.6)} stroke-width="2" fill="none" stroke-linecap="round"></path>{/each}
      {#each [1, -1] as side}
        <g transform={side === 1 ? "" : "translate(800 0) scale(-1 1)"}>
          <path d="M50 42Q60 38 70 42T90 42T110 42T130 42T152 42C152 150 146 236 122 306C132 374 128 480 120 590Q110 596 102 589T84 590T66 589T50 591Z" fill={cloth} stroke={edge(cloth)} stroke-width="1.500"></path>
          {#each [fold("M64 44C70 170 66 250 72 306C66 390 70 500 66 588Q58 594 52 590V44Z"), fold("M100 44C104 160 98 240 96 304C104 384 104 500 102 588Q94 592 88 589C90 480 86 380 86 304C90 220 92 140 88 44Z"), fold("M132 44C132 160 122 250 106 304C120 262 142 180 152 46Z")] as f}<path d={f.d} fill={f.c} opacity="0.55"></path>{/each}
          <path d="M78 48C82 160 80 240 80 296M116 48C118 150 112 230 102 296M78 322C76 400 80 500 78 582M112 322C118 400 116 500 113 582" stroke={lit(cloth, 0.3)} stroke-width="2.200" fill="none" stroke-linecap="round" opacity="0.55"></path>
          <path d="M50 577H121L120 590Q110 596 102 589T84 590T66 589T50 591Z" fill={deep(cloth, 0.22)} opacity="0.5"></path>
          <path d="M50 299Q88 312 125 296L124 311Q88 326 50 313Z" fill={brass} stroke={edge(brass)} stroke-width="1.200"></path><path d="M54 303Q88 315 121 301" stroke={lit(brass, 0.5)} stroke-width="1.600" fill="none"></path>
        </g>
      {/each}

      <!-- a short valance across the top, which also keeps the highest clouds out of the window -->
      <path d={VALANCE} fill={lit(cloth, 0.06)} stroke={edge(cloth)} stroke-width="1.500"></path>
      <path d={Array.from({ length: 9 }, (_, i) => `M${166 + i * 58.5} 47q3 24 0 50`).join("")} stroke={deep(cloth, 0.22)} stroke-width="5" fill="none" stroke-linecap="round" opacity="0.5"></path>
      <path d={Array.from({ length: 9 }, (_, i) => `M${178 + i * 58.5} 47q3 24 1 46`).join("")} stroke={lit(cloth, 0.32)} stroke-width="2" fill="none" stroke-linecap="round" opacity="0.5"></path>

      <!-- your plants on the sill, and one on the ledge -->
      {@html pot(1)}{@html pot(0)}
      <!-- the ledge under the clock: a pressed flower in a frame, a few books -->
      {#if books}{@html booksUp(818, 565, [[13, 50, "#5f7fa8"], [16, 58, "#b65a4a"], [11, 46, "#d8b36a"], [15, 54, "#5f8470"], [13, 49, "#8a6a94", -7]], tone)}{/if}
      {#if framed}
      <g transform="translate({books ? 902 : 818} 565) rotate(-2)">
        <path d="M0 0V-58H46V0Z" fill={tone("#a9794e")} stroke={edge(tone("#a9794e"))} stroke-width="1.300"></path><path d="M5 -5V-53H41V-5Z" fill={paper} stroke={edge(tone("#a9794e"))} stroke-width="0.900"></path>
        <path d="M23 -11Q22 -26 24 -36M23 -18q-7 -1 -9 -8q8 0 9 8M23 -23q7 -1 9 -8q-8 0 -9 8" fill={tone("#8aa868")} stroke={tone("#567044")} stroke-width="1.200"></path>
        <g fill={tone("#d98a9c")} stroke={edge(tone("#d98a9c"))} stroke-width="0.700">{#each [0, 72, 144, 216, 288] as a}<path d="M0 0C4 -3 4 -9 0 -10C-4 -9 -4 -3 0 0Z" transform="translate(24 -39) rotate({a})"></path>{/each}</g><path d="M22 -39a2 2 0 1 0 4 0a2 2 0 1 0 -4 0" fill={brass}></path>
      </g>
      {/if}
      {@html pot(2)}

      <!-- the desk, with the light of the window or the lamp lying on it -->
      <path d="M-600 640H1880V1200H-600Z" fill="url(#{id}-desk)"></path>
      <path d="M-600 640H1880V647H-600Z" fill={lit(desk, 0.3)} opacity="0.75"></path><path d="M-600 640H1880" stroke={edge(desk)} stroke-width="1.500"></path>
      <path d="M-600 690Q-200 686 200 691T900 688T1880 692M-600 744Q0 740 500 746T1880 742" stroke={deep(desk, 0.36)} stroke-width="1.400" fill="none" opacity="0.5"></path>
      <path d="M-420 668q90 -5 190 0M60 718q120 -7 250 1M470 672q80 -4 150 1M900 712q110 -6 230 0M1130 668q70 -4 160 0M690 772q90 -5 180 0M1290 766q100 -6 210 0M-300 770q120 -6 220 0" stroke={deep(desk, 0.24)} stroke-width="1.600" fill="none" stroke-linecap="round" opacity="0.5"></path>
      <ellipse cx="470" cy="712" rx="430" ry="76" fill="url(#{id}-sun)" opacity={(1 - dark) * 0.7}></ellipse>
      <ellipse cx="236" cy="690" rx="390" ry="104" fill="url(#{id}-glow)" opacity={lamp * 0.95}></ellipse>

      <!-- an open notebook and a pencil, ready to use -->
      <g transform="translate(560 716)">
        <path d="M-134 34L-108 -28Q-50 -40 0 -27Q50 -40 108 -28L134 34Q60 22 0 36Q-60 22 -134 34Z" fill="#0e0a08" opacity="0.2" transform="translate(7 6)"></path>
        <path d="M-134 35L-109 -28Q-50 -38 0 -25Q50 -38 109 -28L134 35Q60 24 0 38Q-60 24 -134 35Z" fill={tone("#4f6f66")} stroke={edge(tone("#4f6f66"))} stroke-width="1.400"></path>
        <path d="M-126 30L-104 -29Q-48 -40 0 -26V34Q-58 20 -126 30Z" fill={paper} stroke={edge(paper)} stroke-width="0.900"></path><path d="M126 30L104 -29Q48 -40 0 -26V34Q58 20 126 30Z" fill={deep(paper, 0.05)} stroke={edge(paper)} stroke-width="0.900"></path>
        <path d="M0 -26V34Q-14 29 -24 27L-18 -30Q-8 -29 0 -26Z" fill={deep(paper, 0.18)} opacity="0.55"></path>
        <path d="M-96 -20Q-54 -27 -22 -22M-100 -10Q-56 -17 -23 -12M-104 0Q-58 -8 -24 -2M-108 10Q-62 2 -25 8M18 -22Q50 -28 94 -20M20 -12Q40 -17 62 -15M21 -2Q40 -7 60 -5M22 8Q40 3 62 5M23 18Q60 11 112 20" stroke={tone("#8fa3b0", 0.3)} stroke-width="1.300" fill="none" stroke-linecap="round" opacity="0.75"></path>
        <path d="M88 12Q87 2 86 -4M87 6q-6 -1 -8 -5q7 -1 8 5" stroke={tone("#5f8450")} stroke-width="1.500" fill="none" stroke-linecap="round"></path><path d="M86 -4q-7 1 -7 -4q-3 -5 3 -6q4 -4 7 0q6 0 5 5q0 6 -8 5Z" fill={tone("#e2a0ae")} stroke={edge(tone("#e2a0ae"))} stroke-width="0.900"></path>
        <path d="M-30 -27Q-29 0 -33 22L-29 34L-26 22Q-22 0 -23 -28Z" fill={tone("#b8583c")} stroke={edge(tone("#b8583c"))} stroke-width="0.900" opacity="0.95"></path>
      </g>
      <g transform="translate(722 742) rotate(-24)"><path d="M2 6H86L98 8L86 12H2Z" fill="#0e0a08" opacity="0.2"></path><path d="M8 -4H82L97 0L82 4H8Z" fill={tone("#e6b84c")} stroke={edge(tone("#e6b84c"))} stroke-width="1.100"></path><path d="M8 0H82" stroke={deep(tone("#e6b84c"), 0.2)} stroke-width="1.200"></path><path d="M82 -4L97 0L82 4Q85 0 82 -4Z" fill={tone("#ecd3a8")} stroke={edge(tone("#e6b84c"))} stroke-width="0.900"></path><path d="M92 -1.400L97 0L92 1.400Z" fill="#2a2018"></path><path d="M0 -4H8V4H0Q-3 0 0 -4Z" fill={tone("#dc8b8b")} stroke={edge(tone("#dc8b8b"))} stroke-width="1"></path></g>

      <!-- a short stack of books, and the tea -->
      <g transform="translate(420 662)">
        <path d="M-62 2Q0 -3 74 2Q60 9 -40 8Z" fill="#0e0a08" opacity="0.24"></path>
        {#each [[-60, 0, 120, 17, "#5f7fa8"], [-52, -17, 108, 14, "#c0563f"], [-56, -31, 102, 12, "#dcb75c"]] as [x, y, w, h, col]}
          {@const c = tone(col as string)}
          <path d="M{x} {y}q-4 {-(h as number) / 2} 0 {-h}H{+x + +w}V{y}Z" fill={c} stroke={edge(c)} stroke-width="1.200"></path><path d="M{+x + 8} {+y - 3}H{+x + +w - 1}V{+y - +h + 3}H{+x + 8}Z" fill={paper}></path><path d="M{+x + 9} {+y - +h * 0.5}H{+x + +w - 1}" stroke={deep(paper, 0.24)} stroke-width="1"></path><path d="M{+x + 3} {+y - +h + 2}V{+y - 2}" stroke={lit(c, 0.4)} stroke-width="1.600" stroke-linecap="round"></path>
        {/each}
      </g>
      <g transform="translate(772 676)">
        {#each [tone("#e9dcc2", 0.42)] as c}
          <path d="M-30 1Q0 -6 42 1Q30 10 -8 10Q-30 8 -30 1Z" fill="#0e0a08" opacity="0.22"></path><path d="M-31 -1Q0 -8 31 -1Q26 7 0 7T-31 -1Z" fill={lit(c, 0.2)} stroke={edge(c)} stroke-width="1.200"></path>
          <path d="M16 -30q15 -3 15 9q0 11 -17 11" fill="none" stroke={edge(c)} stroke-width="7.400"></path><path d="M16 -30q15 -3 15 9q0 11 -17 11" fill="none" stroke={c} stroke-width="4.600"></path>
          <path d="M-18 -38Q0 -33 18 -38Q19 -12 13 -2Q0 3 -13 -2Q-19 -12 -18 -38Z" fill={c} stroke={edge(c)} stroke-width="1.300"></path><path d="M7 -35Q12 -36 17 -37Q18 -12 12 -2Q8 0 4 0Q9 -14 7 -35Z" fill={deep(c, 0.14)}></path>
          <path d="M-18 -38Q0 -43 18 -38Q0 -32 -18 -38Z" fill={tone("#8a5230")} stroke={edge(c)} stroke-width="1.200"></path>
          <path d="M-7 -14q-6 -1 -7 -7q7 0 7 7q0 -8 7 -8q0 7 -7 8" fill={tone("#7c9a68")} stroke={tone("#4d6340")} stroke-width="0.900"></path>
        {/each}
      </g>

      <!-- the lamp -->
      <g transform="translate(196 672)">
        <path d="M-36 2Q0 -6 52 2Q30 12 -14 10Z" fill="#0e0a08" opacity="0.26"></path>
        <path d="M-34 -3Q-30 -13 0 -13T34 -3Q26 5 0 5T-34 -3Z" fill={brass} stroke={edge(brass)} stroke-width="1.400"></path><path d="M-25 -5Q-18 -10 -4 -10" stroke={lit(brass, 0.6)} stroke-width="2.400" fill="none" stroke-linecap="round"></path>
        <path d="M-3.500 -12L-2.500 -122H2.500L3.500 -12Z" fill={brass} stroke={edge(brass)} stroke-width="1.200"></path><path d="M-7 -66Q0 -71 7 -66Q8 -60 0 -58Q-8 -60 -7 -66Z" fill={brass} stroke={edge(brass)} stroke-width="1.200"></path>
        <path d="M-29 -170Q0 -175 29 -170L52 -112Q0 -101 -52 -112Z" fill="url(#{id}-shade)" stroke={edge(tone("#c9a86c"))} stroke-width="1.500"></path>
        <path d="M-19 -171L-33 -109M-7 -172.500L-12 -106.500M7 -172.500L12 -106.500M19 -171L33 -109" stroke={deep(tone("#d8bd86"), 0.2)} stroke-width="1.300" opacity={0.55 - lamp * 0.2}></path>
        <path d="M14 -171L29 -170L52 -112Q40 -108 26 -106.500Z" fill={deep(tone("#c9a86c"), 0.2)} opacity={0.26 * (1 - lamp * 0.6)}></path>
        <path d="M-52 -112Q0 -101 52 -112L50 -118Q0 -107 -50 -118ZM-29 -170Q0 -175 29 -170L31 -165Q0 -170 -31 -165Z" fill={tone("#b8804a", 0.4)} opacity="0.9"></path>
      </g>
    </g>
  </g>
</svg>
<!-- steam off the tea -->
<svg class="steam" viewBox="0 0 30 50" width={30 * s} height={50 * s} style="left: {ox + 757 * s}px; top: {oy + 582 * s}px" aria-hidden="true"><path d="M10 46q-7 -10 0 -20t0 -20M20 48q-6 -9 0 -18t0 -17" fill="none" stroke="#fffaf0" stroke-width="2.400" stroke-linecap="round"></path></svg>

<style>
  .nook { position: absolute; inset: 0; display: block; }
  .steam { position: absolute; opacity: 0.3; animation: steam 7s ease-in-out infinite; will-change: transform, opacity; }
  @keyframes steam { 0% { opacity: 0; transform: translateY(8px); } 45% { opacity: 0.42; } 100% { opacity: 0; transform: translateY(-12px); } }
  @media (prefers-reduced-motion: reduce) { .steam { animation: none; } }
</style>
