<script lang="ts">
  // Greenhouse: inside a glasshouse looking out at the live garden (the world shows through the
  // panes), with a potting bench for Shrubert, pots, hanging baskets and a string of lights that
  // glows as it gets dark. Flat gouache shapes, no outlines, like the world.
  import { mix, type Light } from "../../../ui/daylight";
  let { L, width, height }: { L: Light; width: number; height: number } = $props();
  const s = $derived(Math.max(width / 1280, height / 800));
  const tf = $derived(`translate(${(width - 1280 * s) / 2} ${height - 800 * s}) scale(${s})`);
  const dark = $derived(Math.min(0.7, L.stars * 0.75 + (L.phase === "dusk" ? 0.2 : 0)));
  const NIGHT = "#28283a";
  const frame = $derived(mix("#efe9da", NIGHT, dark * 0.75));
  const frameLo = $derived(mix(frame, "#1a1a20", 0.25));
  const wood = $derived(mix("#9b6b45", NIGHT, dark * 0.55));
  const woodHi = $derived(mix(wood, "#f3d2a6", 0.24));
  const woodLo = $derived(mix(wood, "#140e0a", 0.32));
  const pot = $derived(mix("#c46a40", NIGHT, dark * 0.5));
  const potHi = $derived(mix("#d97f52", NIGHT, dark * 0.5));
  const leaf = $derived(mix("#6f9a52", NIGHT, dark * 0.5));
  const leafHi = $derived(mix("#8fbb6a", NIGHT, dark * 0.5));
  const floor = $derived(mix("#a8674a", NIGHT, dark * 0.6));
  const roofY = (x: number) => 150 - (100 * (640 - Math.abs(x - 640))) / 640;
  const bars = [0, 160, 320, 480, 640, 800, 960, 1120, 1280];
  // the light string sags between the roof bars
  const bulbs = Array.from({ length: 15 }, (_, i) => { const x = 70 + i * 81; const k = (x - 70) % 324 / 324; return { x, y: 196 + Math.sin(k * Math.PI) * 34 }; });
  const wire = $derived(bulbs.map((b, i) => `${i ? "L" : "M"}${b.x} ${b.y}`).join(" "));
</script>

<svg class="gh" viewBox="0 0 {width} {height}" width={width} height={height} aria-hidden="true">
  <defs>
    <filter id="gh-paint" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.008 0.02" numOctaves="3" seed="21" result="n"></feTurbulence>
      <feColorMatrix in="n" type="matrix" values="0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0 0 0 0 1" result="g"></feColorMatrix>
      <feComposite in="SourceGraphic" in2="g" operator="arithmetic" k1="0.4" k2="0.82" k3="0" k4="0"></feComposite>
    </filter>
    <radialGradient id="gh-bulb"><stop offset="0" stop-color="#ffdf8f" stop-opacity="0.7"></stop><stop offset="1" stop-color="#ffdf8f" stop-opacity="0"></stop></radialGradient>
  </defs>
  <g transform={tf}>
    <!-- the glass: a faint green-white sheen with a few reflections -->
    <rect x="-600" y="-400" width="2480" height="1200" fill={mix(L.sky0, "#e4f1e8", 0.6)} opacity="0.1"></rect>
    <g fill="#ffffff" opacity={0.07 * (1 - dark)}>
      {#each [40, 520, 880] as x}<path d="M{x} 640 L{x + 50} 640 L{x + 130} 200 L{x + 80} 200 Z"></path>{/each}
    </g>
    <g filter="url(#gh-paint)">
      <!-- the frame: a gabled roof and upright bars -->
      <path d="M-600 150 L0 150 L640 50 L1280 150 L1880 150" fill="none" stroke={frame} stroke-width="12" stroke-linejoin="round"></path>
      <!-- the roof slopes away overhead: glass between rafters running up out of view -->
      {#each [-480, -160, 160, 480, 800, 1120, 1440, 1760] as x}<path d="M{Math.min(1280, Math.max(0, x))} {roofY(Math.min(1280, Math.max(0, x)))} L{640 + (x - 640) * 1.5} -420" stroke={frame} stroke-width="9"></path>{/each}
      <path d="M-600 40 Q640 -10 1880 40" fill="none" stroke={frame} stroke-width="7"></path>
      <path d="M640 50 V-420" stroke={frame} stroke-width="12"></path>
      {#each bars as x}<path d="M{x} {roofY(x)} V644" stroke={frame} stroke-width="9"></path><path d="M{x + 5} {roofY(x) + 4} V644" stroke={frameLo} stroke-width="2" opacity="0.5"></path>{/each}
      <path d="M-600 340 H1880" stroke={frame} stroke-width="7"></path>
      <!-- hanging baskets -->
      {#each [[230, 290], [1040, 300]] as [x, y]}
        <path d="M{x} {roofY(x) + 4} L{x - 22} {y} M{x} {roofY(x) + 4} L{x + 22} {y}" stroke={frameLo} stroke-width="1.6"></path>
        <path d="M{x - 26} {y} H{x + 26} Q{x + 22} {y + 26} {x} {y + 28} Q{x - 22} {y + 26} {x - 26} {y} Z" fill={pot}></path>
        <path d="M{x - 18} {y + 8} q-8 30 -2 58 M{x + 4} {y + 14} q4 26 -4 52 M{x + 20} {y + 6} q10 22 4 44" stroke={leaf} stroke-width="3" fill="none" stroke-linecap="round"></path>
        <g fill={leafHi}>{#each [[-20, 30], [-22, 50], [-18, 64], [4, 34], [0, 56], [22, 26], [24, 44]] as [dx, dy]}<ellipse cx={x + dx} cy={y + dy} rx="6" ry="3.6" transform="rotate({dx * 2} {x + dx} {y + dy})"></ellipse>{/each}</g>
        <ellipse cx={x} cy={y - 2} rx="24" ry="9" fill={leaf}></ellipse>
      {/each}
      <!-- the floor: terracotta tiles -->
      <rect x="-600" y="660" width="2480" height="540" fill={floor}></rect>
      <g stroke={mix(floor, "#140e0a", 0.25)} stroke-width="2" opacity="0.5">
        <path d="M-600 712 H1880 M-600 770 H1880"></path>
        {#each Array.from({ length: 22 }) as _, i}<path d="M{-80 + i * 70 + (i % 2) * 20} 660 l-14 52 M{-60 + i * 70} 712 l-18 58 M{-40 + i * 70} 770 l-20 40"></path>{/each}
      </g>
      <!-- the potting bench -->
      <rect x="-600" y="644" width="2480" height="18" fill={wood}></rect>
      <rect x="-600" y="644" width="2480" height="4" fill={woodHi}></rect>
      {#each [90, 640, 1190] as x}<rect x={x - 9} y="662" width="18" height="140" fill={woodLo}></rect>{/each}
      <rect x="-600" y="662" width="2480" height="140" fill="#140e0a" opacity="0.32"></rect>
      <rect x="-600" y="662" width="2480" height="16" fill={woodLo}></rect>
      <rect x="-600" y="744" width="2480" height="12" fill={wood}></rect>
      <!-- under the bench: stacked pots and a sack -->
      <g transform="translate(300 744)">
        {#each [0, -14, -28] as dy, i}<path d="M{-24 + i * 2} {dy} L{-20 + i * 2} {dy - 18} H{20 - i * 2} L{24 - i * 2} {dy} Z" fill={i % 2 ? potHi : pot}></path>{/each}
      </g>
      <g transform="translate(900 744)"><path d="M-40 0 Q-46 -50 -20 -64 Q0 -70 20 -64 Q46 -50 40 0 Z" fill={mix("#c9b48a", NIGHT, dark * 0.5)}></path><path d="M-22 -60 q22 8 44 0" stroke={mix("#8a7656", NIGHT, dark * 0.5)} stroke-width="3" fill="none"></path></g>
      <!-- pots on the bench -->
      <g transform="translate(540 644)">
        <path d="M-20 0 L-16 -30 H16 L20 0 Z" fill={pot}></path><rect x="-20" y="-36" width="40" height="8" rx="2" fill={potHi}></rect>
        <g fill={leaf}>{#each [-30, -15, 0, 15, 30] as a}<path d="M0 -36 L{Math.sin((a * Math.PI) / 180) * 40 - 4} {-36 - Math.cos((a * Math.PI) / 180) * 50} L{Math.sin((a * Math.PI) / 180) * 40 + 4} {-36 - Math.cos((a * Math.PI) / 180) * 50} Z"></path>{/each}</g>
      </g>
      <g transform="translate(700 644)">
        <path d="M-36 0 L-30 -30 H18 L22 -26 L40 -40 L44 -36 L26 -18 L22 0 Z" fill={mix("#7fa9c9", NIGHT, dark * 0.5)}></path>
        <path d="M-30 -30 Q-12 -52 10 -30" stroke={mix("#5f86a6", NIGHT, dark * 0.5)} stroke-width="5" fill="none"></path>
      </g>
      <g transform="translate(1040 644)">
        <path d="M-17 0 L-14 -24 H14 L17 0 Z" fill={pot}></path><rect x="-17" y="-29" width="34" height="7" rx="2" fill={potHi}></rect>
        <circle cy="-48" r="20" fill={leaf}></circle><circle cx="-6" cy="-54" r="6" fill={leafHi}></circle>
        <circle cx="4" cy="-68" r="4" fill={mix("#e88aa8", NIGHT, dark * 0.4)}></circle>
      </g>
      <g transform="translate(1130 644)">
        <path d="M-15 0 L-12 -22 H12 L15 0 Z" fill={pot}></path><rect x="-15" y="-27" width="30" height="7" rx="2" fill={potHi}></rect>
        <path d="M0 -27 V-74" stroke={leaf} stroke-width="3"></path>
        <ellipse cx="-9" cy="-46" rx="9" ry="4" fill={leafHi} transform="rotate(-25 -9 -46)"></ellipse><ellipse cx="9" cy="-56" rx="9" ry="4" fill={leafHi} transform="rotate(25 9 -56)"></ellipse>
        <g fill={mix("#f2d36a", NIGHT, dark * 0.4)}>{#each [0, 72, 144, 216, 288] as a}<circle cx={Math.cos((a * Math.PI) / 180) * 6} cy={-78 + Math.sin((a * Math.PI) / 180) * 6} r="5"></circle>{/each}</g>
        <circle cy="-78" r="3.6" fill={mix("#b8553a", NIGHT, dark * 0.4)}></circle>
      </g>
    </g>
    <!-- the light string -->
    <path d={wire} fill="none" stroke={frameLo} stroke-width="1.6"></path>
    {#each bulbs as b, i}
      <circle cx={b.x} cy={b.y + 7} r="20" fill="url(#gh-bulb)" opacity={L.lamp * 0.9}></circle>
      <circle class="bulb" cx={b.x} cy={b.y + 7} r="5" fill={L.lamp > 0.2 ? "#ffe39a" : mix("#f2e6c2", NIGHT, dark * 0.3)} style="animation-delay: {-i * 0.7}s"></circle>
    {/each}
  </g>
</svg>

<style>
  .gh { position: absolute; inset: 0; display: block; }
  .bulb { animation: bulb 6s ease-in-out infinite; }
  @keyframes bulb { 50% { opacity: 0.75; } }
  @media (prefers-reduced-motion: reduce) { .bulb { animation: none; } }
</style>
