<script lang="ts">
  // Study nook: a warm room with a window onto the live garden (the world shows through the
  // window), curtains, a sill for Shrubert, a desk with a lamp, books and a mug of tea.
  // Flat gouache shapes with no outlines, like the world; the room darkens with the hour and the
  // lamp takes over at night.
  import { mix, type Light } from "../../../ui/daylight";
  let { L, width, height }: { L: Light; width: number; height: number } = $props();
  const s = $derived(Math.max(width / 1280, height / 800));
  const tf = $derived(`translate(${(width - 1280 * s) / 2} ${height - 800 * s}) scale(${s})`);
  const dark = $derived(Math.min(0.72, L.stars * 0.75 + (L.phase === "dusk" ? 0.22 : L.phase === "golden" ? 0.08 : 0)));
  const NIGHT = "#2a2431";
  const wall = $derived(mix(mix("#62715c", L.sky1, 0.08), NIGHT, dark * 0.8)); // a deep sage, so the cream clock reads on it at any hour
  const wallHi = $derived(mix(wall, "#fff4dc", 0.12));
  const wood = $derived(mix("#8f5f3c", NIGHT, dark * 0.6));
  const woodHi = $derived(mix(wood, "#f3d2a6", 0.25));
  const woodLo = $derived(mix(wood, "#140e0a", 0.3));
  const cloth = $derived(mix("#b8583c", NIGHT, dark * 0.55));
  const desk = $derived(mix("#9b6b45", NIGHT, dark * 0.55));
  const glow = $derived(0.18 + L.lamp * 0.6);
  // the window opening the world shows through
  const WX = 124, WY = 64, WW = 532, WH = 436;
</script>

<svg class="nook" viewBox="0 0 {width} {height}" width={width} height={height} aria-hidden="true">
  <defs>
    <filter id="nk-paint" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.008 0.02" numOctaves="3" seed="12" result="n"></feTurbulence>
      <feColorMatrix in="n" type="matrix" values="0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0 0 0 0 1" result="g"></feColorMatrix>
      <feComposite in="SourceGraphic" in2="g" operator="arithmetic" k1="0.4" k2="0.82" k3="0" k4="0"></feComposite>
    </filter>
    <radialGradient id="nk-lamp"><stop offset="0" stop-color="#ffd98a" stop-opacity="0.55"></stop><stop offset="1" stop-color="#ffd98a" stop-opacity="0"></stop></radialGradient>
    <pattern id="nk-paper" width="44" height="44" patternUnits="userSpaceOnUse"><circle cx="11" cy="11" r="2" fill="#000" opacity="0.05"></circle><circle cx="33" cy="33" r="2" fill="#fff" opacity="0.06"></circle></pattern>
  </defs>
  <g transform={tf}>
    <g filter="url(#nk-paint)">
      <!-- the wall, with the window cut out -->
      <path fill-rule="evenodd" d="M-600 -400 H1880 V1200 H-600 Z M{WX} {WY} V{WY + WH} H{WX + WW} V{WY} Z" fill={wall}></path>
      <path fill-rule="evenodd" d="M-600 -400 H1880 V640 H-600 Z M{WX} {WY} V{WY + WH} H{WX + WW} V{WY} Z" fill="url(#nk-paper)"></path>
      <!-- daylight from the window falling across the wall below it, lamplight by night -->
      <path d="M{WX} {WY + WH + 20} L{WX + WW} {WY + WH + 20} L{WX + WW + 110} 640 L{WX + 80} 640 Z" fill="#fff3cf" opacity={(1 - dark) * 0.14}></path>
      <circle cx="196" cy="512" r="300" fill="url(#nk-lamp)" opacity={glow}></circle>
      <!-- window frame and bars -->
      <rect x={WX - 14} y={WY - 14} width={WW + 28} height={WH + 28} rx="4" fill="none" stroke={wood} stroke-width="18"></rect>
      <rect x={WX - 5} y={WY - 5} width={WW + 10} height={WH + 10} fill="none" stroke={woodHi} stroke-width="2" opacity="0.5"></rect>
      <path d="M{WX + WW / 2} {WY} V{WY + WH} M{WX} {WY + 196} H{WX + WW}" stroke={wood} stroke-width="11"></path>
      <!-- the sill -->
      <rect x={WX - 40} y="500" width={WW + 80} height="20" rx="3" fill={wood}></rect>
      <rect x={WX - 40} y="500" width={WW + 80} height="4" rx="2" fill={woodHi}></rect>
      <rect x={WX - 30} y="520" width={WW + 60} height="10" fill={woodLo} opacity="0.5"></rect>
      <!-- curtain rod and curtains, tied back -->
      <rect x="40" y="36" width="720" height="8" rx="4" fill={woodLo}></rect>
      <circle cx="40" cy="40" r="9" fill={woodLo}></circle><circle cx="760" cy="40" r="9" fill={woodLo}></circle>
      <path d="M52 44 H150 C150 150 128 230 142 300 C152 360 120 470 110 590 H52 Z" fill={cloth}></path>
      <path d="M78 44 C80 160 74 300 70 590 M110 44 C114 150 100 260 112 300" stroke={mix(cloth, "#140e0a", 0.25)} stroke-width="5" fill="none" opacity="0.5"></path>
      <path d="M748 44 H650 C650 150 672 230 658 300 C648 360 680 470 690 590 H748 Z" fill={cloth}></path>
      <path d="M722 44 C720 160 726 300 730 590 M690 44 C686 150 700 260 688 300" stroke={mix(cloth, "#140e0a", 0.25)} stroke-width="5" fill="none" opacity="0.5"></path>
      <path d="M128 296 q16 6 26 2 M672 296 q-16 6 -26 2" stroke="#e3b341" stroke-width="5" stroke-linecap="round" fill="none"></path>
      <!-- a little plant in a pot on the sill -->
      <g transform="translate(300 500)">
        <path d="M-15 0 L-12 -24 H12 L15 0 Z" fill={mix("#c46a40", NIGHT, dark * 0.5)}></path>
        <rect x="-15" y="-28" width="30" height="7" rx="2" fill={mix("#d97f52", NIGHT, dark * 0.5)}></rect>
        <g fill={mix("#6f9a52", NIGHT, dark * 0.5)}><ellipse cx="-10" cy="-40" rx="6" ry="14" transform="rotate(-24 -10 -40)"></ellipse><ellipse cx="0" cy="-46" rx="6" ry="17"></ellipse><ellipse cx="10" cy="-40" rx="6" ry="14" transform="rotate(24 10 -40)"></ellipse></g>
      </g>
      <!-- the desk -->
      <rect x="-600" y="640" width="2480" height="560" fill={desk}></rect>
      <rect x="-600" y="640" width="2480" height="10" fill={mix(desk, "#f3d2a6", 0.22)}></rect>
      <rect x="-600" y="650" width="2480" height="18" fill={mix(desk, "#140e0a", 0.25)} opacity="0.5"></rect>
      <path d="M-600 720 H1880 M-600 770 H1880" stroke={mix(desk, "#140e0a", 0.2)} stroke-width="2" opacity="0.4"></path>
      <!-- books -->
      <g transform="translate(560 640)">
        <rect x="0" y="-16" width="128" height="16" rx="2" fill={mix("#5f7fa8", NIGHT, dark * 0.5)}></rect>
        <rect x="8" y="-30" width="116" height="14" rx="2" fill={mix("#c9483f", NIGHT, dark * 0.5)}></rect>
        <rect x="2" y="-42" width="110" height="12" rx="2" fill={mix("#e3c46a", NIGHT, dark * 0.5)}></rect>
        <path d="M4 -8 H124 M12 -23 H120" stroke="#fff4dc" stroke-width="1.4" opacity="0.4"></path>
      </g>
      <!-- the mug -->
      <g transform="translate(760 640)">
        <rect x="0" y="-38" width="30" height="38" rx="4" fill={mix("#efe6d4", NIGHT, dark * 0.45)}></rect>
        <path d="M30 -30 q12 0 12 11 q0 11 -12 11" stroke={mix("#efe6d4", NIGHT, dark * 0.45)} stroke-width="5" fill="none"></path>
        <ellipse cx="15" cy="-37" rx="13" ry="3" fill={mix("#8a5a36", NIGHT, dark * 0.4)}></ellipse>
      </g>
      <!-- the lamp -->
      <g transform="translate(196 640)">
        <ellipse cx="0" cy="-3" rx="34" ry="7" fill={woodLo}></ellipse>
        <rect x="-3" y="-118" width="6" height="116" fill={woodLo}></rect>
        <path d="M0 -118 L120 -118 L60 0 Z" fill="#ffd98a" opacity={L.lamp * 0.12}></path>
        <path d="M-40 -110 L-26 -158 H26 L40 -110 Z" fill={L.lamp > 0.2 ? "#f8dc98" : mix("#e9d9b4", NIGHT, dark * 0.4)}></path>
        <path d="M-40 -110 H40" stroke={mix("#c9a26a", NIGHT, dark * 0.4)} stroke-width="3"></path>
      </g>
    </g>
    <!-- steam off the tea -->
    <g fill="none" stroke="#fffaf0" stroke-width="2.4" stroke-linecap="round" opacity="0.5">
      <path class="steam" d="M770 590 q-6 -10 0 -20 q6 -10 0 -20"></path>
      <path class="steam s2" d="M782 594 q-6 -10 0 -20 q6 -10 0 -20"></path>
    </g>
  </g>
</svg>

<style>
  .nook { position: absolute; inset: 0; display: block; }
  .steam { animation: steam 4.5s ease-in-out infinite; }
  .s2 { animation-delay: -2.2s; }
  @keyframes steam { 0% { opacity: 0; transform: translateY(6px); } 40% { opacity: 0.8; } 100% { opacity: 0; transform: translateY(-14px); } }
  @media (prefers-reduced-motion: reduce) { .steam { animation: none; } }
</style>
