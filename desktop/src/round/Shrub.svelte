<script lang="ts">
  // Shrubert on the round screen (140 x 170, drawn inside an <svg>). One drawing for every mood:
  // reading while you focus, idle when paused, a tap on the shoulder when your phone comes out,
  // a cheer and then a stretch when the break starts. The moods are in art/characters.css.
  import "./shrub.css";
  import type { Light } from "../ui/daylight";
  import type { Mood } from "./look";

  let { mood, L }: { mood: Mood; L: Light } = $props();

  // his leaves turn with the light of the day
  const LEAVES = {
    dawn: { body: "#93BE5A", shade: "#739F45", hi: "#BCD982" },
    day: { body: "#9BC65E", shade: "#739F45", hi: "#C4E08A" },
    golden: { body: "#9BC65E", shade: "#739F45", hi: "#C4E08A" },
    dusk: { body: "#86AE52", shade: "#5F8A3C", hi: "#AECB78" },
    night: { body: "#6F9447", shade: "#55753A", hi: "#8DAE5E" },
  };
  const c = $derived(LEAVES[L.phase]);
  // confetti: where each leaf flies, its turn and its colour
  const CONFETTI = $derived([[-40, -50, 0, c.hi], [-18, -70, 40, "#E3B341"], [8, -76, 80, "#A6CF6A"], [32, -62, 120, "#E9A3B8"], [48, -40, 160, c.hi]] as const);
</script>

<g class="shr sh-{mood}"><defs>
<filter id="wob-round" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.07" numOctaves="1" seed="3" /><feDisplacementMap in="SourceGraphic" scale="1.8" /></filter>
<filter id="blur-round" x="-30%" y="-100%" width="160%" height="300%"><feGaussianBlur stdDeviation="2.2" /></filter>
<clipPath id="clip-round"><path d="M70.0 28.0 Q86.9 16.3 94.9 34.7 Q115.3 33.3 111.8 52.6 Q129.4 62.0 115.5 76.0 Q124.6 93.3 104.8 97.5 Q102.4 117.1 83.0 110.3 Q70.0 126.0 57.0 110.3 Q37.6 117.1 35.2 97.5 Q15.4 93.3 24.5 76.0 Q10.6 62.0 28.2 52.6 Q24.7 33.3 45.1 34.7 Q53.1 16.3 70.0 28.0 Z" /></clipPath>
</defs><g class="p-shadow"><ellipse cx="72" cy="161" rx="45" ry="6.5" fill="#14110C" opacity="0.26" filter="url(#blur-round)" /><ellipse cx="71" cy="160.5" rx="31" ry="3.6" fill="#14110C" opacity="0.3" /></g><g class="p-fig"><g class="p-body">
<g transform="translate(20 94)"><g class="p-larm"><g transform="rotate(36)">
<path d="M10 0 C1 -11 -24 -12 -36 0 C-24 10 1 10 10 0 Z" fill={c.hi} />
<path d="M10 0 C1 10 -24 10 -36 0 Q-17 1.5 10 0 Z" fill={c.body} opacity="0.9" />
<path d="M-6 -4 C-12 -7 -20 -8 -27 -5" stroke="#FBF3E2" stroke-width="1.6" fill="none" stroke-linecap="round" opacity="0.35" />
<path d="M-2 0.4 Q-16 1 -30 0.3" stroke={c.shade} stroke-width="1.5" fill="none" stroke-linecap="round" />
<path d="M-12 0.7 l-5 -4.5 M-21 0.7 l-5 -3.6 M-12 0.8 l-4.5 4 M-21 0.7 l-4.5 3.2" stroke={c.shade} stroke-width="1.1" fill="none" stroke-linecap="round" opacity="0.85" />
<path d="M10 0 C1 -11 -24 -12 -36 0 C-24 10 1 10 10 0 Z" fill="none" stroke="#2A2418" stroke-width="2" stroke-linejoin="round" />
</g></g></g><g transform="translate(120 94) scale(-1 1)"><g class="p-rarm"><g transform="rotate(36)">
<path d="M10 0 C1 -11 -24 -12 -36 0 C-24 10 1 10 10 0 Z" fill={c.hi} />
<path d="M10 0 C1 10 -24 10 -36 0 Q-17 1.5 10 0 Z" fill={c.body} opacity="0.9" />
<path d="M-6 -4 C-12 -7 -20 -8 -27 -5" stroke="#FBF3E2" stroke-width="1.6" fill="none" stroke-linecap="round" opacity="0.35" />
<path d="M-2 0.4 Q-16 1 -30 0.3" stroke={c.shade} stroke-width="1.5" fill="none" stroke-linecap="round" />
<path d="M-12 0.7 l-5 -4.5 M-21 0.7 l-5 -3.6 M-12 0.8 l-4.5 4 M-21 0.7 l-4.5 3.2" stroke={c.shade} stroke-width="1.1" fill="none" stroke-linecap="round" opacity="0.85" />
<path d="M10 0 C1 -11 -24 -12 -36 0 C-24 10 1 10 10 0 Z" fill="none" stroke="#2A2418" stroke-width="2" stroke-linejoin="round" />
</g></g></g>
<g class="p-sprout"><path d="M70 32 C70 21 72 13 78 5" stroke="#4F7A35" stroke-width="3.2" fill="none" stroke-linecap="round" />
<ellipse cx="86" cy="9" rx="8.5" ry="4.2" fill="#A6CF6A" stroke="#2A2418" stroke-width="1.6" transform="rotate(-25 86 9)" />
<path d="M80 11 q5 -1.5 11 -4" stroke="#4F7A35" stroke-width="1.1" fill="none" />
<ellipse cx="64" cy="14" rx="7" ry="3.4" fill="#A6CF6A" stroke="#2A2418" stroke-width="1.6" transform="rotate(30 64 14)" />
</g>
<path d="M70.0 28.0 Q86.9 16.3 94.9 34.7 Q115.3 33.3 111.8 52.6 Q129.4 62.0 115.5 76.0 Q124.6 93.3 104.8 97.5 Q102.4 117.1 83.0 110.3 Q70.0 126.0 57.0 110.3 Q37.6 117.1 35.2 97.5 Q15.4 93.3 24.5 76.0 Q10.6 62.0 28.2 52.6 Q24.7 33.3 45.1 34.7 Q53.1 16.3 70.0 28.0 Z" fill={c.shade} />
<g clip-path="url(#clip-round)">
<path d="M70.0 28.0 Q86.9 16.3 94.9 34.7 Q115.3 33.3 111.8 52.6 Q129.4 62.0 115.5 76.0 Q124.6 93.3 104.8 97.5 Q102.4 117.1 83.0 110.3 Q70.0 126.0 57.0 110.3 Q37.6 117.1 35.2 97.5 Q15.4 93.3 24.5 76.0 Q10.6 62.0 28.2 52.6 Q24.7 33.3 45.1 34.7 Q53.1 16.3 70.0 28.0 Z" fill={c.body} transform="translate(-4 -5)" />
<ellipse cx="50" cy="44" rx="28" ry="17" fill={c.hi} opacity="0.55" transform="rotate(-20 50 44)" />
</g>
<g fill={c.hi}><ellipse cx="44" cy="46" rx="8.5" ry="4.2" transform="rotate(-38 44 46)" /><ellipse cx="59" cy="34" rx="6.5" ry="3.2" transform="rotate(-12 59 34)" /><ellipse cx="33" cy="64" rx="5.5" ry="2.8" transform="rotate(-62 33 64)" /></g>
<g stroke={c.shade} stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M86 54 q3 -4 6 0 q3 -4 6 0" /><path d="M38 98 q3 -4 6 0 q3 -4 6 0" /><path d="M100 80 q3 -4 6 0 q3 -4 6 0" /><path d="M72 44 q3 -4 6 0 q3 -4 6 0" /><path d="M48 60 q3 -4 6 0 q3 -4 6 0" /></g>
<path d="M70.0 28.0 Q86.9 16.3 94.9 34.7 Q115.3 33.3 111.8 52.6 Q129.4 62.0 115.5 76.0 Q124.6 93.3 104.8 97.5 Q102.4 117.1 83.0 110.3 Q70.0 126.0 57.0 110.3 Q37.6 117.1 35.2 97.5 Q15.4 93.3 24.5 76.0 Q10.6 62.0 28.2 52.6 Q24.7 33.3 45.1 34.7 Q53.1 16.3 70.0 28.0 Z" fill="none" stroke="#2A2418" stroke-width="2.4" stroke-linejoin="round" filter="url(#wob-round)" />
<g class="p-face"><g class="p-look"><g class="p-blink"><g class="p-eyesz">
<ellipse cx="55" cy="78" rx="6.5" ry="8" fill="#1E1A14" /><ellipse cx="85" cy="78" rx="6.5" ry="8" fill="#1E1A14" />
<circle cx="57.4" cy="74.6" r="2.5" fill="#FBF3E2" /><circle cx="87.4" cy="74.6" r="2.5" fill="#FBF3E2" />
<circle cx="53" cy="81.5" r="1.1" fill="#FBF3E2" /><circle cx="83" cy="81.5" r="1.1" fill="#FBF3E2" />
</g></g><path class="p-ec" d="M49 79 q6 5 12 0 M79 79 q6 5 12 0" stroke="#1E1A14" stroke-width="2.6" fill="none" stroke-linecap="round" /><path class="p-eh" d="M49 81 q6 -8 12 0 M79 81 q6 -8 12 0" stroke="#1E1A14" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round" /></g><path class="p-bd" d="M47 65 l11 3.5 M93 65 l-11 3.5" stroke="#1E1A14" stroke-width="2.6" fill="none" stroke-linecap="round" /><path class="p-br" d="M48 64 q6 -4 12 -1 M80 63 q6 -3 12 1" stroke="#1E1A14" stroke-width="2.4" fill="none" stroke-linecap="round" /><ellipse cx="42" cy="91" rx="7" ry="4" fill="#E08A8A" opacity="0.6" /><ellipse cx="98" cy="91" rx="7" ry="4" fill="#E08A8A" opacity="0.6" /><path class="p-ms" d="M64 91 Q70 97.5 76 91" stroke="#1E1A14" stroke-width="2.6" fill="none" stroke-linecap="round" /><g class="p-mo"><path d="M63 90 Q70 102 77 90 Z" fill="#1E1A14" stroke="#1E1A14" stroke-width="2" stroke-linejoin="round" /><path d="M66.5 96 Q70 93.5 73.5 96 Q70 99.5 66.5 96 Z" fill="#D9707A" /></g><ellipse class="p-my" cx="70" cy="93" rx="3.6" ry="4.6" fill="#1E1A14" /><path class="p-mf" d="M66 93 q4 1.6 8 0" stroke="#1E1A14" stroke-width="2.4" fill="none" stroke-linecap="round" /></g>

</g><g class="p-pot">
<path d="M33 118 L107 118 L98.5 160 L41.5 160 Z" fill="#C46A40" />
<path d="M84 118 L107 118 L98.5 160 L80 160 Z" fill="#A9573A" opacity="0.75" />
<path d="M41 121 L50 121 L53 157 L46.5 157 Z" fill="#DC8C5F" opacity="0.7" />
<path d="M36 120 L104 120 L102.6 127 L37.4 127 Z" fill="#8E4A2F" opacity="0.45" />
<path d="M42 156 L98 156 L98.5 160 L41.5 160 Z" fill="#9E5234" opacity="0.5" />
<rect x="25" y="105" width="90" height="16" rx="6" fill="#D97F52" />
<path d="M92 106 L109 106 Q115 106 115 112 L115 115 Q115 121 109 121 L92 121 Z" fill="#B9653F" opacity="0.6" />
<path d="M30 107.6 L100 107.6" stroke="#EDAE82" stroke-width="1.8" stroke-linecap="round" /><g class="pot-name" font-family="Fraunces, Georgia, serif" font-weight="800" font-size="11.4" letter-spacing="0.5" text-anchor="middle" aria-hidden="true"><text x="70" y="119.5" fill="#FFD6B2">SHRUBERT</text><text x="70" y="117.9" fill="#4E2010" opacity="0.85">SHRUBERT</text><text x="70" y="118.7" fill="#7E351C">SHRUBERT</text></g>
<g fill="none" stroke="#2A2418" stroke-width="2.2" stroke-linejoin="round" filter="url(#wob-round)"><path d="M33 121 L41.5 160 L98.5 160 L107 121" /><rect x="25" y="105" width="90" height="16" rx="6" /></g>
</g>{#if mood === "focus"}<g class="p-book" transform="translate(135 84) rotate(7) scale(0.78)">
<path d="M-26 -8 Q-13 -12 0 -6 Q13 -12 26 -8 L26 10 Q13 6 0 12 Q-13 6 -26 10 Z" fill="#B65A4A" stroke="#2A2418" stroke-width="1.6" stroke-linejoin="round" />
<path d="M-23 -9 Q-11 -12.5 0 -7 L0 9 Q-11 4 -23 7 Z" fill="#F4E8CF" />
<path d="M23 -9 Q11 -12.5 0 -7 L0 9 Q11 4 23 7 Z" fill="#F4E8CF" />
<g stroke="#B8A783" stroke-width="1.2" stroke-linecap="round"><path d="M-19 -5 q8 -2 15 1 M-19 -1 q8 -2 15 1 M-19 3 q6 -1.5 11 0.5 M4 -4 q8 -3 15 -1 M4 0 q8 -3 15 -1 M4 4 q6 -2 11 -1" /></g>
<g class="p-page"><path d="M0 -7 Q11 -12.5 23 -9 L23 7 Q11 4 0 9 Z" fill="#FBF3E2" stroke="#B8A783" stroke-width="0.8" /></g>
<path d="M0 -6 L0 12" stroke="#2A2418" stroke-width="1.2" />
</g>{/if}</g>
{#if mood === "nudge"}<g class="p-lines" stroke="#F1E7D2" stroke-width="3" stroke-linecap="round"><path d="M118 34 l9 -9" /><path d="M124 50 l12 -3" /><path d="M106 24 l3 -12" /></g>{/if}
{#if mood === "cheer"}{#each CONFETTI as [x, y, turn, fill], i}<g transform="translate(70 40)"><g class="p-cf p-cf{i}" style="--dx: {x}px; --dy: {y}px"><ellipse rx="6" ry="3.2" {fill} stroke="#2A2418" stroke-width="1" transform="rotate({turn})" /></g></g>{/each}{/if}</g>
