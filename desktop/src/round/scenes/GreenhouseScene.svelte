<script lang="ts">
  // Greenhouse: standing at the potting bench, looking out at the live garden (the world shows through the
  // glass). The middle is one tall clear pane, so the timer is written on open sky with no bars behind it.
  // The glazing bars, hanging baskets and string lights keep to the bays on either side, and your own newest
  // plants stand on the bench beside Shrubert. One still picture: nothing in here moves.
  import { mix, type Light } from "../../ui/daylight";
  import { store } from "../../game/store.svelte";
  import type { Sprout } from "../look";
  import { darkness, deep, edge, indoors, lit, plantLight, potted, pottedPlants, trailing, type Pot } from "./room";
  let { L, width, height, sprout = null }: { L: Light; width: number; height: number; sprout?: Sprout | null } = $props();
  const id = $props.id();
  const s = $derived(Math.max(width / 1280, height / 800));
  const dark = $derived(darkness(L));
  const NIGHT = "#28283a";
  const tone = $derived(indoors(dark, NIGHT));
  const frame = $derived(tone("#efe9da", 0.72)), fline = $derived(edge(frame));
  const wood = $derived(tone("#9b6b45")), brick = $derived(tone("#a8674a", 0.6)), clay = $derived(tone("#c97a52"));
  const lamp = $derived(L.lamp);

  // the tall clear pane in the middle, and the bays beside it
  const A = 352, B = 928; // its two posts
  const EAVE = 146;
  // a bar in the frame, as a shape with an outline: straight from (x0, y0) to (x1, y1), w thick
  const bar = (x0: number, y0: number, x1: number, y1: number, w: number) => {
    const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = (-(y1 - y0) / l) * w / 2, ny = ((x1 - x0) / l) * w / 2;
    return `M${x0 + nx} ${y0 + ny}L${x1 + nx} ${y1 + ny}L${x1 - nx} ${y1 - ny}L${x0 - nx} ${y0 - ny}Z`;
  };
  const SIDE = [-600, -480, -360, -240, -120, 0, 116, 234, 1046, 1164, 1280, 1400, 1520, 1640, 1760, 1880];
  const THIN = SIDE.map((x) => bar(x, EAVE, x, 646, 7)).concat([
    ...SIDE.map((x) => bar(x, EAVE, 640 + (x - 640) * 1.42, -420, 7)), // the roof, sloping away overhead
    bar(-600, 352, A, 352, 7), bar(B, 352, 1880, 352, 7), bar(-600, 24, A - 40, 24, 6), bar(B + 40, 24, 1880, 24, 6),
  ]).join("");
  const THICK = [bar(-600, EAVE, A, EAVE, 13), bar(B, EAVE, 1880, EAVE, 13), bar(A, -420, A, 646, 15), bar(B, -420, B, 646, 15)].join("");
  // curved braces where the posts meet the eaves
  const BRACE = `M${A - 7} ${EAVE + 66}Q${A - 12} ${EAVE + 12} ${A - 70} ${EAVE + 7}M${B + 7} ${EAVE + 66}Q${B + 12} ${EAVE + 12} ${B + 70} ${EAVE + 7}`;

  // string lights sag along each eave, away from the timer
  const string = (x0: number, x1: number, n: number) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, k = (t * 2) % 1; return { x: x0 + (x1 - x0) * t, y: EAVE + 14 + Math.sin(k * Math.PI) * 26 }; });
  const LIGHTS = [string(-560, A - 8, 20), string(B + 8, 1840, 20)];
  const BASKETS: [number, number, number][] = [[58, 262, 3], [990, 268, 5], [1222, 246, 8]];

  // the bench: your newest plants, to the right of Shrubert and left of the middle
  const POTS: Pot[] = [{ x: 1016, y: 648, w: 48, h: 100, colour: "#c97a52" }, { x: 448, y: 648, w: 46, h: 92, colour: "#7f9bb0" }, { x: 1100, y: 648, w: 44, h: 88, colour: "#d8b36a" }, { x: 526, y: 648, w: 42, h: 80, colour: "#c97a52" }, { x: 1186, y: 648, w: 48, h: 98, colour: "#8aa27c" }];
  const garden = $derived(store.loaded && !store.broken ? store.game.garden : []);
  // the first pot, beside Shrubert, has the one you're growing
  const own = $derived(sprout ? [sprout, ...pottedPlants(garden, POTS.length - 1)] : pottedPlants(garden, POTS.length));
  const planted = $derived(POTS.map((p, i) => potted(p, own[i], tone, plantLight(L), sprout && !i ? sprout.stage : 4)).join(""));

  const BRICKS = Array.from({ length: 5 }, (_, r) => Array.from({ length: 42 }, (_, i) => `M${-600 + i * 60 + (r % 2) * 30} ${694 + r * 22}v22`).join("") + `M-600 ${694 + r * 22}H1880`).join("");
  // a pot lying ready under the bench
  const bare = (x: number, y: number, w: number) => `M${x - w * 0.42} ${y - w * 0.56}L${x - w * 0.32} ${y}Q${x} ${y + 3} ${x + w * 0.32} ${y}L${x + w * 0.42} ${y - w * 0.56}ZM${x - w / 2} ${y - w * 0.76}H${x + w / 2}L${x + w * 0.47} ${y - w * 0.54}H${x - w * 0.47}Z`;
</script>

<svg class="gh" viewBox="0 0 {width} {height}" {width} {height} aria-hidden="true">
  <defs>
    <filter id="{id}-paint" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.008 0.02" numOctaves="3" seed="21" result="n"></feTurbulence>
      <feColorMatrix in="n" type="matrix" values="0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0 0 0 0 1" result="g"></feColorMatrix>
      <feComposite in="SourceGraphic" in2="g" operator="arithmetic" k1="0.34" k2="0.84" k3="0" k4="0"></feComposite>
    </filter>
    <radialGradient id="{id}-bulb"><stop offset="0" stop-color="#ffdf8f" stop-opacity="0.75"></stop><stop offset="1" stop-color="#ffdf8f" stop-opacity="0"></stop></radialGradient>
    <radialGradient id="{id}-pool"><stop offset="0" stop-color="#ffd98a" stop-opacity="0.4"></stop><stop offset="1" stop-color="#ffd98a" stop-opacity="0"></stop></radialGradient>
    <linearGradient id="{id}-sheen" x1="0" y1="0" x2="1" y2="0.5"><stop offset="0" stop-color="#fff" stop-opacity="0"></stop><stop offset="0.5" stop-color="#fff" stop-opacity="0.5"></stop><stop offset="1" stop-color="#fff" stop-opacity="0"></stop></linearGradient>
  </defs>
  <g transform="translate({(width - 1280 * s) / 2} {height - 800 * s}) scale({s})">
    <!-- the glass in the side bays, with a soft reflection; the middle pane is left perfectly clear -->
    <g opacity={1 - dark}>
      <path d="M-600 -420H{A}V646H-600ZM{B} -420H1880V646H{B}Z" fill={mix(L.sky0, "#e8f4ec", 0.7)} opacity="0.14"></path>
      <path d="M20 640L150 640L290 160L160 160ZM960 640L1040 640L1180 160L1100 160ZM1310 640L1430 640L1560 160L1440 160Z" fill="url(#{id}-sheen)" opacity="0.28"></path>
    </g>
    <g filter="url(#{id}-paint)" stroke-linejoin="round">
      <path d={THIN} fill={frame} stroke={fline} stroke-width="1"></path>
      <path d={BRACE} fill="none" stroke={fline} stroke-width="8.400" stroke-linecap="round"></path><path d={BRACE} fill="none" stroke={frame} stroke-width="6" stroke-linecap="round"></path>
      <path d={THICK} fill={frame} stroke={fline} stroke-width="1.300"></path>
      <path d="M{A + 4} -420V646M{B + 4} -420V646M-600 {EAVE + 3.5}H{A - 7}M{B + 7} {EAVE + 3.5}H1880" stroke={deep(frame, 0.24)} stroke-width="4" opacity="0.7"></path>

      <!-- hanging baskets -->
      {#each BASKETS as [x, y, seed]}
        <path d="M{x} {EAVE + 6}L{x - 27} {y}M{x} {EAVE + 6}L{x + 27} {y}M{x} {EAVE + 6}V{y - 12}" stroke={deep(frame, 0.55)} stroke-width="1.500"></path>
        <path d="M{x - 30} {y}Q{x} {y + 5} {x + 30} {y}Q{x + 27} {y + 30} {x} {y + 33}Q{x - 27} {y + 30} {x - 30} {y}Z" fill={tone("#a9794e")} stroke={edge(tone("#a9794e"))} stroke-width="1.300"></path>
        <path d="M{x - 27} {y + 10}Q{x} {y + 16} {x + 27} {y + 10}M{x - 22} {y + 20}Q{x} {y + 26} {x + 22} {y + 20}M{x - 14} {y + 3}L{x - 10} {y + 30}M{x} {y + 4}V{y + 32}M{x + 14} {y + 3}L{x + 10} {y + 30}" stroke={edge(tone("#a9794e"))} stroke-width="1" fill="none" opacity="0.6"></path>
        {@html trailing(x, y, 30, tone, seed)}
      {/each}

      <!-- the brick wall under the bench -->
      <path d="M-600 660H1880V1200H-600Z" fill={brick}></path><path d={BRICKS} stroke={lit(brick, 0.3)} stroke-width="2.200" fill="none" opacity="0.4"></path>
      <path d="M-600 660H1880V716H-600Z" fill="#120c0a" opacity="0.3"></path>

      <!-- a low shelf with pots, a sack of compost and a crate -->
      <path d="M-600 768H1880V782H-600Z" fill={wood} stroke={edge(wood)} stroke-width="1.300"></path><path d="M-600 771H1880" stroke={lit(wood, 0.3)} stroke-width="1.600" opacity="0.7"></path><path d="M-600 783H1880V830H-600Z" fill="#120c0a" opacity="0.34"></path>
      {#each [[448, 768, 48], [448, 754, 46], [448, 740, 44], [502, 768, 40], [1090, 768, 46], [1090, 754, 44], [1142, 768, 38]] as [x, y, w]}<path d={bare(x, y, w)} fill={deep(clay, 0.1)} stroke={edge(clay)} stroke-width="1.200"></path><path d="M{x - w * 0.36} {y - w * 0.66}H{x - w * 0.1}" stroke={lit(clay, 0.4)} stroke-width="2" stroke-linecap="round" opacity="0.7"></path>{/each}
      {#each [tone("#c4ae82")] as c}
        <g transform="translate(720 768)"><path d="M-40 0Q-50 -30 -34 -52Q-22 -48 -12 -54Q2 -48 14 -54Q26 -48 34 -52Q50 -28 40 0Q0 4 -40 0Z" fill={c} stroke={edge(c)} stroke-width="1.400"></path><path d="M18 -52Q30 -48 34 -52Q50 -28 40 0Q28 2 18 2Q34 -24 18 -52Z" fill={deep(c, 0.16)}></path><path d="M-34 -52Q-22 -40 -12 -54Q2 -40 14 -54Q26 -40 34 -52Q30 -60 14 -60Q0 -64 -14 -60Q-30 -60 -34 -52Z" fill={tone("#5a4230")} stroke={edge(c)} stroke-width="1.200"></path><path d="M0 -12Q0 -24 -1 -30M0 -18q-9 -1 -10 -9q9 0 10 9M0 -22q8 -1 9 -9q-9 0 -9 9" fill={tone("#7c9a62")} stroke={tone("#4d6340")} stroke-width="1.200"></path></g>
      {/each}
      <g transform="translate(860 768)"><path d="M-42 0V-34H42V0Z" fill={deep(wood, 0.12)} stroke={edge(wood)} stroke-width="1.300"></path><path d="M-42 -23H42M-42 -11.500H42M-34 -34V0M34 -34V0" stroke={edge(wood)} stroke-width="1.200" opacity="0.8"></path></g>

      <!-- the potting bench -->
      {#each [-420, 40, 566, 960, 1330, 1700] as x}<path d="M{x - 10} 672H{x + 10}V830H{x - 10}Z" fill={deep(wood, 0.16)} stroke={edge(wood)} stroke-width="1.300"></path><path d="M{x - 6} 676V826" stroke={lit(wood, 0.25)} stroke-width="1.600" opacity="0.6"></path>{/each}
      <path d="M-600 636H1880V656H-600Z" fill={lit(wood, 0.14)}></path><path d="M-600 646H1880" stroke={deep(wood, 0.2)} stroke-width="1.300" opacity="0.6"></path><path d="M-600 638H1880" stroke={lit(wood, 0.45)} stroke-width="1.800" opacity="0.7"></path>
      <path d="M-600 656H1880V674H-600Z" fill={wood} stroke={edge(wood)} stroke-width="1.400"></path><path d="M-600 636H1880" stroke={edge(wood)} stroke-width="1.400"></path>
      <path d="M-500 665q80 -4 170 0M-60 664q100 -5 220 1M300 666q70 -4 150 0M560 664q110 -5 210 1M880 666q90 -5 190 0M1200 664q90 -4 190 1M1500 666q90 -5 190 0" stroke={deep(wood, 0.3)} stroke-width="1.300" fill="none" stroke-linecap="round" opacity="0.7"></path>

      <!-- on it: seedlings in a tray, a watering can, and your plants -->
      {#each [tone("#6f9a52")] as g}
        <g transform="translate(150 648)"><path d="M-70 2Q0 -4 86 2Q60 7 -50 6Z" fill="#0e0a08" opacity="0.22"></path><g fill={lit(g, 0.12)} stroke={edge(g)} stroke-width="1.100">{#each [-50, -30, -10, 10, 30, 50] as x, i}<path d="M{x} -15v-9M{x} -23c-2 -6 -9 -7 -11 -4c2 5 8 6 11 4c1 -7 7 -9 11 -6c-1 5 -6 8 -11 6" transform="translate(0 {i % 2 ? 1.5 : -1.5})"></path>{/each}</g>
          <path d="M-66 -17H66L60 1H-60Z" fill={tone("#8a6a4c")} stroke={edge(tone("#8a6a4c"))} stroke-width="1.300"></path><path d="M-64 -15H64" stroke={lit(tone("#8a6a4c"), 0.35)} stroke-width="1.800"></path><path d="M-22 -17L-20 1M22 -17L20 1" stroke={edge(tone("#8a6a4c"))} stroke-width="1"></path></g>
      {/each}
      {#each [tone("#7fa3bd")] as c}
        <g transform="translate(676 649)"><path d="M-40 1Q0 -4 62 1Q40 7 -24 6Z" fill="#0e0a08" opacity="0.22"></path>
          <path d="M-24 -26C-58 -44 -54 6 -26 -7" fill="none" stroke={edge(c)} stroke-width="7"></path><path d="M-24 -26C-58 -44 -54 6 -26 -7" fill="none" stroke={c} stroke-width="4.400"></path>
          <path d="M22 -20L52 -44L58 -39L26 -7Z" fill={deep(c, 0.08)} stroke={edge(c)} stroke-width="1.300"></path><path d="M46 -50L64 -36L60 -32L43 -46Z" fill={c} stroke={edge(c)} stroke-width="1.300"></path>
          <path d="M-18 -33Q0 -64 18 -33" fill="none" stroke={edge(c)} stroke-width="6.400"></path><path d="M-18 -33Q0 -64 18 -33" fill="none" stroke={c} stroke-width="3.800"></path>
          <path d="M-26 -34Q0 -40 26 -34L30 0Q0 5 -30 0Z" fill={c} stroke={edge(c)} stroke-width="1.400"></path><path d="M10 -36L26 -34L30 0Q20 2 10 2.500Q18 -16 10 -36Z" fill={deep(c, 0.18)}></path><path d="M-20 -28L-23 -7" stroke={lit(c, 0.55)} stroke-width="3" stroke-linecap="round" opacity="0.8"></path><path d="M-27.500 -24Q0 -19 27.500 -24" stroke={edge(c)} stroke-width="1.100" fill="none" opacity="0.7"></path></g>
      {/each}
      {@html planted}
    </g>
    <!-- string lights along the eaves -->
    {#each LIGHTS as run}
      <path d={run.map((b, i) => `${i ? "L" : "M"}${b.x} ${b.y}`).join("")} fill="none" stroke={deep(frame, 0.5)} stroke-width="1.500"></path>
      {#each run as b, i}{#if i % 2}
        {#if lamp > 0.05}<circle cx={b.x} cy={b.y + 7} r="24" fill="url(#{id}-bulb)" opacity={lamp * 0.9}></circle>{/if}
        <path d="M{b.x - 2} {b.y - 1}h4v3.500h-4Z" fill={deep(frame, 0.5)}></path><path d="M{b.x - 2} {b.y + 2.500}Q{b.x - 6} {b.y + 7} {b.x - 3.500} {b.y + 11}Q{b.x} {b.y + 14} {b.x + 3.500} {b.y + 11}Q{b.x + 6} {b.y + 7} {b.x + 2} {b.y + 2.500}Z" fill={mix(tone("#f5ebcb", 0.4), "#ffe59c", lamp)} stroke={mix(deep(frame, 0.4), "#d9a94a", lamp)} stroke-width="0.900"></path>
      {/if}{/each}
    {/each}
    <!-- and their light on the bench after dark -->
    {#if lamp > 0.05}{#each [130, 1110] as x}<ellipse cx={x} cy="640" rx="330" ry="120" fill="url(#{id}-pool)" opacity={lamp * 0.75}></ellipse>{/each}{/if}
  </g>
</svg>

<style>
  .gh { position: absolute; inset: 0; display: block; }
</style>
