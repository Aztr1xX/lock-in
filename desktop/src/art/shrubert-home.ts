// Shrubert as he stands on Home: awake (with his mood class) and asleep at night. Taken from
// the approved Home mockup; the pot carving comes from tools/engrave_pot.py.
export interface ShrubColours { hi: string; body: string; shade: string }
export const shrubAwake = (mode: string, c: ShrubColours, id = "hm-shr") => `<g class="shr ${mode}"><defs>
<filter id="wob-${id}" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.07" numOctaves="1" seed="3"></feTurbulence><feDisplacementMap in="SourceGraphic" scale="1.8"></feDisplacementMap></filter>
<filter id="blur-${id}" x="-30%" y="-100%" width="160%" height="300%"><feGaussianBlur stdDeviation="2.2"></feGaussianBlur></filter>
<clipPath id="clip-${id}"><path d="M70.0 28.0 Q86.9 16.3 94.9 34.7 Q115.3 33.3 111.8 52.6 Q129.4 62.0 115.5 76.0 Q124.6 93.3 104.8 97.5 Q102.4 117.1 83.0 110.3 Q70.0 126.0 57.0 110.3 Q37.6 117.1 35.2 97.5 Q15.4 93.3 24.5 76.0 Q10.6 62.0 28.2 52.6 Q24.7 33.3 45.1 34.7 Q53.1 16.3 70.0 28.0 Z"></path></clipPath>
</defs><g class="p-shadow"><ellipse cx="72" cy="161" rx="45" ry="6.5" fill="#14110C" opacity="0.26" filter="url(#blur-${id})"></ellipse><ellipse cx="71" cy="160.5" rx="31" ry="3.6" fill="#14110C" opacity="0.3"></ellipse></g><g class="p-fig"><g class="p-body">
<g transform="translate(20 94)"><g class="p-larm"><g transform="rotate(36)">
<path d="M10 0 C1 -11 -24 -12 -36 0 C-24 10 1 10 10 0 Z" fill=${c.hi}></path>
<path d="M10 0 C1 10 -24 10 -36 0 Q-17 1.5 10 0 Z" fill=${c.body} opacity="0.9"></path>
<path d="M-6 -4 C-12 -7 -20 -8 -27 -5" stroke="#FBF3E2" stroke-width="1.6" fill="none" stroke-linecap="round" opacity="0.35"></path>
<path d="M-2 0.4 Q-16 1 -30 0.3" stroke=${c.shade} stroke-width="1.5" fill="none" stroke-linecap="round"></path>
<path d="M-12 0.7 l-5 -4.5 M-21 0.7 l-5 -3.6 M-12 0.8 l-4.5 4 M-21 0.7 l-4.5 3.2" stroke=${c.shade} stroke-width="1.1" fill="none" stroke-linecap="round" opacity="0.85"></path>
<path d="M10 0 C1 -11 -24 -12 -36 0 C-24 10 1 10 10 0 Z" fill="none" stroke="#2A2418" stroke-width="2" stroke-linejoin="round"></path>
</g></g></g><g transform="translate(120 94) scale(-1 1)"><g class="p-rarm"><g transform="rotate(36)">
<path d="M10 0 C1 -11 -24 -12 -36 0 C-24 10 1 10 10 0 Z" fill=${c.hi}></path>
<path d="M10 0 C1 10 -24 10 -36 0 Q-17 1.5 10 0 Z" fill=${c.body} opacity="0.9"></path>
<path d="M-6 -4 C-12 -7 -20 -8 -27 -5" stroke="#FBF3E2" stroke-width="1.6" fill="none" stroke-linecap="round" opacity="0.35"></path>
<path d="M-2 0.4 Q-16 1 -30 0.3" stroke=${c.shade} stroke-width="1.5" fill="none" stroke-linecap="round"></path>
<path d="M-12 0.7 l-5 -4.5 M-21 0.7 l-5 -3.6 M-12 0.8 l-4.5 4 M-21 0.7 l-4.5 3.2" stroke=${c.shade} stroke-width="1.1" fill="none" stroke-linecap="round" opacity="0.85"></path>
<path d="M10 0 C1 -11 -24 -12 -36 0 C-24 10 1 10 10 0 Z" fill="none" stroke="#2A2418" stroke-width="2" stroke-linejoin="round"></path>
</g></g></g>
<g class="p-sprout"><path d="M70 32 C70 21 72 13 78 5" stroke="#4F7A35" stroke-width="3.2" fill="none" stroke-linecap="round"></path>
<ellipse cx="86" cy="9" rx="8.5" ry="4.2" fill="#A6CF6A" stroke="#2A2418" stroke-width="1.6" transform="rotate(-25 86 9)"></ellipse>
<path d="M80 11 q5 -1.5 11 -4" stroke="#4F7A35" stroke-width="1.1" fill="none"></path>
<ellipse cx="64" cy="14" rx="7" ry="3.4" fill="#A6CF6A" stroke="#2A2418" stroke-width="1.6" transform="rotate(30 64 14)"></ellipse>
</g>
<path d="M70.0 28.0 Q86.9 16.3 94.9 34.7 Q115.3 33.3 111.8 52.6 Q129.4 62.0 115.5 76.0 Q124.6 93.3 104.8 97.5 Q102.4 117.1 83.0 110.3 Q70.0 126.0 57.0 110.3 Q37.6 117.1 35.2 97.5 Q15.4 93.3 24.5 76.0 Q10.6 62.0 28.2 52.6 Q24.7 33.3 45.1 34.7 Q53.1 16.3 70.0 28.0 Z" fill=${c.shade}></path>
<g clip-path="url(#clip-${id})">
<path d="M70.0 28.0 Q86.9 16.3 94.9 34.7 Q115.3 33.3 111.8 52.6 Q129.4 62.0 115.5 76.0 Q124.6 93.3 104.8 97.5 Q102.4 117.1 83.0 110.3 Q70.0 126.0 57.0 110.3 Q37.6 117.1 35.2 97.5 Q15.4 93.3 24.5 76.0 Q10.6 62.0 28.2 52.6 Q24.7 33.3 45.1 34.7 Q53.1 16.3 70.0 28.0 Z" fill=${c.body} transform="translate(-4 -5)"></path>
<ellipse cx="50" cy="44" rx="28" ry="17" fill=${c.hi} opacity="0.55" transform="rotate(-20 50 44)"></ellipse>
</g>
<g fill=${c.hi}><ellipse cx="44" cy="46" rx="8.5" ry="4.2" transform="rotate(-38 44 46)"></ellipse><ellipse cx="59" cy="34" rx="6.5" ry="3.2" transform="rotate(-12 59 34)"></ellipse><ellipse cx="33" cy="64" rx="5.5" ry="2.8" transform="rotate(-62 33 64)"></ellipse></g>
<g stroke=${c.shade} stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M86 54 q3 -4 6 0 q3 -4 6 0"></path><path d="M38 98 q3 -4 6 0 q3 -4 6 0"></path><path d="M100 80 q3 -4 6 0 q3 -4 6 0"></path><path d="M72 44 q3 -4 6 0 q3 -4 6 0"></path><path d="M48 60 q3 -4 6 0 q3 -4 6 0"></path></g>
<path d="M70.0 28.0 Q86.9 16.3 94.9 34.7 Q115.3 33.3 111.8 52.6 Q129.4 62.0 115.5 76.0 Q124.6 93.3 104.8 97.5 Q102.4 117.1 83.0 110.3 Q70.0 126.0 57.0 110.3 Q37.6 117.1 35.2 97.5 Q15.4 93.3 24.5 76.0 Q10.6 62.0 28.2 52.6 Q24.7 33.3 45.1 34.7 Q53.1 16.3 70.0 28.0 Z" fill="none" stroke="#2A2418" stroke-width="2.4" stroke-linejoin="round" filter="url(#wob-${id})"></path>
<g class="p-face"><path class="p-wb" d="M47 66 Q53 64.5 60 60.5 M93 66 Q87 64.5 80 60.5" stroke="#1E1A14" stroke-width="2.5" fill="none" stroke-linecap="round"></path><path class="p-sweat" d="M113 50 q4.5 6.5 0 9.5 q-4.5 -3 0 -9.5 z" fill="#CFE6F2" stroke="#2A2418" stroke-width="1.3" stroke-linejoin="round"></path><g class="p-look"><g class="p-blink"><g class="p-eyesz">
<ellipse cx="55" cy="78" rx="6.5" ry="8" fill="#1E1A14"></ellipse><ellipse cx="85" cy="78" rx="6.5" ry="8" fill="#1E1A14"></ellipse>
<circle cx="57.4" cy="74.6" r="2.5" fill="#FBF3E2"></circle><circle cx="87.4" cy="74.6" r="2.5" fill="#FBF3E2"></circle>
<circle cx="53" cy="81.5" r="1.1" fill="#FBF3E2"></circle><circle cx="83" cy="81.5" r="1.1" fill="#FBF3E2"></circle>
</g></g><path class="p-ec" d="M49 79 q6 5 12 0 M79 79 q6 5 12 0" stroke="#1E1A14" stroke-width="2.6" fill="none" stroke-linecap="round"></path><path class="p-eh" d="M49 81 q6 -8 12 0 M79 81 q6 -8 12 0" stroke="#1E1A14" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round"></path></g><path class="p-bd" d="M47 65 l11 3.5 M93 65 l-11 3.5" stroke="#1E1A14" stroke-width="2.6" fill="none" stroke-linecap="round"></path><path class="p-br" d="M48 64 q6 -4 12 -1 M80 63 q6 -3 12 1" stroke="#1E1A14" stroke-width="2.4" fill="none" stroke-linecap="round"></path><ellipse cx="42" cy="91" rx="7" ry="4" fill="#E08A8A" opacity="0.6"></ellipse><ellipse cx="98" cy="91" rx="7" ry="4" fill="#E08A8A" opacity="0.6"></ellipse><path class="p-ms" d="M64 91 Q70 97.5 76 91" stroke="#1E1A14" stroke-width="2.6" fill="none" stroke-linecap="round"></path><g class="p-mo"><path d="M63 90 Q70 102 77 90 Z" fill="#1E1A14" stroke="#1E1A14" stroke-width="2" stroke-linejoin="round"></path><path d="M66.5 96 Q70 93.5 73.5 96 Q70 99.5 66.5 96 Z" fill="#D9707A"></path></g><ellipse class="p-my" cx="70" cy="93" rx="3.6" ry="4.6" fill="#1E1A14"></ellipse><path class="p-mf" d="M66 93 q4 1.6 8 0" stroke="#1E1A14" stroke-width="2.4" fill="none" stroke-linecap="round"></path></g>

</g><g class="p-pot">
<path d="M33 118 L107 118 L98.5 160 L41.5 160 Z" fill="#C46A40"></path>
<path d="M84 118 L107 118 L98.5 160 L80 160 Z" fill="#A9573A" opacity="0.75"></path>
<path d="M41 121 L50 121 L53 157 L46.5 157 Z" fill="#DC8C5F" opacity="0.7"></path>
<path d="M36 120 L104 120 L102.6 127 L37.4 127 Z" fill="#8E4A2F" opacity="0.45"></path>
<path d="M42 156 L98 156 L98.5 160 L41.5 160 Z" fill="#9E5234" opacity="0.5"></path>
<rect x="25" y="105" width="90" height="16" rx="6" fill="#D97F52"></rect>
<path d="M92 106 L109 106 Q115 106 115 112 L115 115 Q115 121 109 121 L92 121 Z" fill="#B9653F" opacity="0.6"></path>
<path d="M31 109.5 L96 109.5" stroke="#EDAE82" stroke-width="2.6" stroke-linecap="round"></path><g class="pot-name" font-family="Fraunces, Georgia, serif" font-weight="700" font-size="8.2" letter-spacing="0.9" text-anchor="middle" aria-hidden="true"><text x="70" y="118.7" fill="#F6C29C" opacity="0.9">SHRUBERT</text><text x="70" y="117.5" fill="#6E3420" opacity="0.7">SHRUBERT</text><text x="70" y="118.1" fill="#A4532F">SHRUBERT</text></g>
<g fill="none" stroke="#2A2418" stroke-width="2.2" stroke-linejoin="round" filter="url(#wob-${id})"><path d="M33 121 L41.5 160 L98.5 160 L107 121"></path><rect x="25" y="105" width="90" height="16" rx="6"></rect></g>
</g></g></g>`;
export const shrubAsleep = (id = "hm-shrz") => `<g class="shr sh-sleep"><defs>
<filter id="wob-${id}" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.07" numOctaves="1" seed="3"></feTurbulence><feDisplacementMap in="SourceGraphic" scale="1.8"></feDisplacementMap></filter>
<filter id="blur-${id}" x="-30%" y="-100%" width="160%" height="300%"><feGaussianBlur stdDeviation="2.2"></feGaussianBlur></filter>
<clipPath id="clip-${id}"><path d="M70.0 28.0 Q86.9 16.3 94.9 34.7 Q115.3 33.3 111.8 52.6 Q129.4 62.0 115.5 76.0 Q124.6 93.3 104.8 97.5 Q102.4 117.1 83.0 110.3 Q70.0 126.0 57.0 110.3 Q37.6 117.1 35.2 97.5 Q15.4 93.3 24.5 76.0 Q10.6 62.0 28.2 52.6 Q24.7 33.3 45.1 34.7 Q53.1 16.3 70.0 28.0 Z"></path></clipPath>
</defs><g class="p-shadow"><ellipse cx="72" cy="161" rx="45" ry="6.5" fill="#14110C" opacity="0.26" filter="url(#blur-${id})"></ellipse><ellipse cx="71" cy="160.5" rx="31" ry="3.6" fill="#14110C" opacity="0.3"></ellipse></g><g class="p-fig"><g class="p-body">
<g transform="translate(20 94)"><g class="p-larm"><g transform="rotate(36)">
<path d="M10 0 C1 -11 -24 -12 -36 0 C-24 10 1 10 10 0 Z" fill="#8DAE5E"></path>
<path d="M10 0 C1 10 -24 10 -36 0 Q-17 1.5 10 0 Z" fill="#6F9447" opacity="0.9"></path>
<path d="M-6 -4 C-12 -7 -20 -8 -27 -5" stroke="#FBF3E2" stroke-width="1.6" fill="none" stroke-linecap="round" opacity="0.35"></path>
<path d="M-2 0.4 Q-16 1 -30 0.3" stroke="#4E6E35" stroke-width="1.5" fill="none" stroke-linecap="round"></path>
<path d="M-12 0.7 l-5 -4.5 M-21 0.7 l-5 -3.6 M-12 0.8 l-4.5 4 M-21 0.7 l-4.5 3.2" stroke="#4E6E35" stroke-width="1.1" fill="none" stroke-linecap="round" opacity="0.85"></path>
<path d="M10 0 C1 -11 -24 -12 -36 0 C-24 10 1 10 10 0 Z" fill="none" stroke="#2A2418" stroke-width="2" stroke-linejoin="round"></path>
</g></g></g><g transform="translate(120 94) scale(-1 1)"><g class="p-rarm"><g transform="rotate(36)">
<path d="M10 0 C1 -11 -24 -12 -36 0 C-24 10 1 10 10 0 Z" fill="#8DAE5E"></path>
<path d="M10 0 C1 10 -24 10 -36 0 Q-17 1.5 10 0 Z" fill="#6F9447" opacity="0.9"></path>
<path d="M-6 -4 C-12 -7 -20 -8 -27 -5" stroke="#FBF3E2" stroke-width="1.6" fill="none" stroke-linecap="round" opacity="0.35"></path>
<path d="M-2 0.4 Q-16 1 -30 0.3" stroke="#4E6E35" stroke-width="1.5" fill="none" stroke-linecap="round"></path>
<path d="M-12 0.7 l-5 -4.5 M-21 0.7 l-5 -3.6 M-12 0.8 l-4.5 4 M-21 0.7 l-4.5 3.2" stroke="#4E6E35" stroke-width="1.1" fill="none" stroke-linecap="round" opacity="0.85"></path>
<path d="M10 0 C1 -11 -24 -12 -36 0 C-24 10 1 10 10 0 Z" fill="none" stroke="#2A2418" stroke-width="2" stroke-linejoin="round"></path>
</g></g></g>

<path d="M70.0 28.0 Q86.9 16.3 94.9 34.7 Q115.3 33.3 111.8 52.6 Q129.4 62.0 115.5 76.0 Q124.6 93.3 104.8 97.5 Q102.4 117.1 83.0 110.3 Q70.0 126.0 57.0 110.3 Q37.6 117.1 35.2 97.5 Q15.4 93.3 24.5 76.0 Q10.6 62.0 28.2 52.6 Q24.7 33.3 45.1 34.7 Q53.1 16.3 70.0 28.0 Z" fill="#4E6E35"></path>
<g clip-path="url(#clip-${id})">
<path d="M70.0 28.0 Q86.9 16.3 94.9 34.7 Q115.3 33.3 111.8 52.6 Q129.4 62.0 115.5 76.0 Q124.6 93.3 104.8 97.5 Q102.4 117.1 83.0 110.3 Q70.0 126.0 57.0 110.3 Q37.6 117.1 35.2 97.5 Q15.4 93.3 24.5 76.0 Q10.6 62.0 28.2 52.6 Q24.7 33.3 45.1 34.7 Q53.1 16.3 70.0 28.0 Z" fill="#6F9447" transform="translate(-4 -5)"></path>
<ellipse cx="50" cy="44" rx="28" ry="17" fill="#8DAE5E" opacity="0.55" transform="rotate(-20 50 44)"></ellipse>
</g>
<g fill="#8DAE5E"><ellipse cx="44" cy="46" rx="8.5" ry="4.2" transform="rotate(-38 44 46)"></ellipse><ellipse cx="59" cy="34" rx="6.5" ry="3.2" transform="rotate(-12 59 34)"></ellipse><ellipse cx="33" cy="64" rx="5.5" ry="2.8" transform="rotate(-62 33 64)"></ellipse></g>
<g stroke="#4E6E35" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M86 54 q3 -4 6 0 q3 -4 6 0"></path><path d="M38 98 q3 -4 6 0 q3 -4 6 0"></path><path d="M100 80 q3 -4 6 0 q3 -4 6 0"></path><path d="M72 44 q3 -4 6 0 q3 -4 6 0"></path><path d="M48 60 q3 -4 6 0 q3 -4 6 0"></path></g>
<path d="M70.0 28.0 Q86.9 16.3 94.9 34.7 Q115.3 33.3 111.8 52.6 Q129.4 62.0 115.5 76.0 Q124.6 93.3 104.8 97.5 Q102.4 117.1 83.0 110.3 Q70.0 126.0 57.0 110.3 Q37.6 117.1 35.2 97.5 Q15.4 93.3 24.5 76.0 Q10.6 62.0 28.2 52.6 Q24.7 33.3 45.1 34.7 Q53.1 16.3 70.0 28.0 Z" fill="none" stroke="#2A2418" stroke-width="2.4" stroke-linejoin="round" filter="url(#wob-${id})"></path>
<g class="p-face"><g class="p-look"><g class="p-blink"><g class="p-eyesz">
<ellipse cx="55" cy="78" rx="6.5" ry="8" fill="#1E1A14"></ellipse><ellipse cx="85" cy="78" rx="6.5" ry="8" fill="#1E1A14"></ellipse>
<circle cx="57.4" cy="74.6" r="2.5" fill="#FBF3E2"></circle><circle cx="87.4" cy="74.6" r="2.5" fill="#FBF3E2"></circle>
<circle cx="53" cy="81.5" r="1.1" fill="#FBF3E2"></circle><circle cx="83" cy="81.5" r="1.1" fill="#FBF3E2"></circle>
</g></g><path class="p-ec" d="M49 79 q6 5 12 0 M79 79 q6 5 12 0" stroke="#1E1A14" stroke-width="2.6" fill="none" stroke-linecap="round"></path><path class="p-eh" d="M49 81 q6 -8 12 0 M79 81 q6 -8 12 0" stroke="#1E1A14" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round"></path></g><path class="p-bd" d="M47 65 l11 3.5 M93 65 l-11 3.5" stroke="#1E1A14" stroke-width="2.6" fill="none" stroke-linecap="round"></path><path class="p-br" d="M48 64 q6 -4 12 -1 M80 63 q6 -3 12 1" stroke="#1E1A14" stroke-width="2.4" fill="none" stroke-linecap="round"></path><ellipse cx="42" cy="91" rx="7" ry="4" fill="#E08A8A" opacity="0.6"></ellipse><ellipse cx="98" cy="91" rx="7" ry="4" fill="#E08A8A" opacity="0.6"></ellipse><path class="p-ms" d="M64 91 Q70 97.5 76 91" stroke="#1E1A14" stroke-width="2.6" fill="none" stroke-linecap="round"></path><g class="p-mo"><path d="M63 90 Q70 102 77 90 Z" fill="#1E1A14" stroke="#1E1A14" stroke-width="2" stroke-linejoin="round"></path><path d="M66.5 96 Q70 93.5 73.5 96 Q70 99.5 66.5 96 Z" fill="#D9707A"></path></g><ellipse class="p-my" cx="70" cy="93" rx="3.6" ry="4.6" fill="#1E1A14"></ellipse><path class="p-mf" d="M66 93 q4 1.6 8 0" stroke="#1E1A14" stroke-width="2.4" fill="none" stroke-linecap="round"></path></g>
<g class="p-cap">
<g class="p-tail"><path d="M80 7 C102 -1 126 12 133 40 L125 42 C118 20 102 12 88 15 Z" fill="#7C6BA8" stroke="#2A2418" stroke-width="1.6" stroke-linejoin="round"></path><circle cx="130" cy="46" r="7" fill="#F1E7D2" stroke="#2A2418" stroke-width="1.5"></circle></g>
<path d="M25 44 C27 18 52 2 80 5 C100 7 113 18 116 40 Q70 28 25 44 Z" fill="#7C6BA8" stroke="#2A2418" stroke-width="1.6" stroke-linejoin="round" filter="url(#wob-${id})"></path>
<path d="M44 26 C54 14 66 10 78 10" stroke="#9A8AC4" stroke-width="3" fill="none" stroke-linecap="round"></path>
<path d="M23 46 Q70 30 118 42" stroke="#2A2418" stroke-width="11" fill="none" stroke-linecap="round"></path>
<path d="M23 46 Q70 30 118 42" stroke="#F1E7D2" stroke-width="7.6" fill="none" stroke-linecap="round"></path>
<g transform="translate(40 37)"><ellipse cx="0" cy="-4.2" rx="2.9" ry="4" fill="#E9A3B8" stroke="#2A2418" stroke-width="1" transform="rotate(0)"></ellipse><ellipse cx="0" cy="-4.2" rx="2.9" ry="4" fill="#E9A3B8" stroke="#2A2418" stroke-width="1" transform="rotate(72)"></ellipse><ellipse cx="0" cy="-4.2" rx="2.9" ry="4" fill="#E9A3B8" stroke="#2A2418" stroke-width="1" transform="rotate(144)"></ellipse><ellipse cx="0" cy="-4.2" rx="2.9" ry="4" fill="#E9A3B8" stroke="#2A2418" stroke-width="1" transform="rotate(216)"></ellipse><ellipse cx="0" cy="-4.2" rx="2.9" ry="4" fill="#E9A3B8" stroke="#2A2418" stroke-width="1" transform="rotate(288)"></ellipse><circle r="2.6" fill="#E3B341" stroke="#2A2418" stroke-width="1"></circle></g>
</g>
</g><g class="p-pot">
<path d="M33 118 L107 118 L98.5 160 L41.5 160 Z" fill="#C46A40"></path>
<path d="M84 118 L107 118 L98.5 160 L80 160 Z" fill="#A9573A" opacity="0.75"></path>
<path d="M41 121 L50 121 L53 157 L46.5 157 Z" fill="#DC8C5F" opacity="0.7"></path>
<path d="M36 120 L104 120 L102.6 127 L37.4 127 Z" fill="#8E4A2F" opacity="0.45"></path>
<path d="M42 156 L98 156 L98.5 160 L41.5 160 Z" fill="#9E5234" opacity="0.5"></path>
<rect x="25" y="105" width="90" height="16" rx="6" fill="#D97F52"></rect>
<path d="M92 106 L109 106 Q115 106 115 112 L115 115 Q115 121 109 121 L92 121 Z" fill="#B9653F" opacity="0.6"></path>
<path d="M31 109.5 L96 109.5" stroke="#EDAE82" stroke-width="2.6" stroke-linecap="round"></path><g class="pot-name" font-family="Fraunces, Georgia, serif" font-weight="700" font-size="8.2" letter-spacing="0.9" text-anchor="middle" aria-hidden="true"><text x="70" y="118.7" fill="#F6C29C" opacity="0.9">SHRUBERT</text><text x="70" y="117.5" fill="#6E3420" opacity="0.7">SHRUBERT</text><text x="70" y="118.1" fill="#A4532F">SHRUBERT</text></g>
<g fill="none" stroke="#2A2418" stroke-width="2.2" stroke-linejoin="round" filter="url(#wob-${id})"><path d="M33 121 L41.5 160 L98.5 160 L107 121"></path><rect x="25" y="105" width="90" height="16" rx="6"></rect></g>
</g></g><g transform="translate(138 18)"><g class="p-z1"><path d="M0 0 h6.4 l-6.4 7.2 h6.4" stroke="#E9DFC4" stroke-width="1.9" fill="none" stroke-linecap="round" stroke-linejoin="round"></path></g></g><g transform="translate(138 18)"><g class="p-z2"><path d="M0 0 h8.0 l-8.0 9.0 h8.0" stroke="#E9DFC4" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"></path></g></g><g transform="translate(138 18)"><g class="p-z3"><path d="M0 0 h9.6 l-9.6 10.799999999999999 h9.6" stroke="#E9DFC4" stroke-width="2.9" fill="none" stroke-linecap="round" stroke-linejoin="round"></path></g></g></g>`;
