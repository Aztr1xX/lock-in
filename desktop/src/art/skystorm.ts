// The little storm clouds over the hills on Home while an exam is coming, and the rainbow after.
// A storm cloud for the Home sky (300 x 260 box; classes hp-*, fc-*, sz-shower pick its look) and
// the rainbow that stays up on the day a storm is weathered.
import "./skystorm.css";

export const stormCloud = (id: string) => `<g class="st">
<g class="st-sun"><g stroke="#2A2418" stroke-width="2.4" stroke-linecap="round"><path d="M236 22 v-12 M268 34 l9 -8 M282 66 h12 M204 34 l-9 -8"></path></g><circle cx="238" cy="68" r="32" fill="#EBC45E" stroke="#2A2418" stroke-width="2.6"></circle></g>
<g class="st-rain" stroke="#7F97AE" stroke-width="3.4" stroke-linecap="round" fill="none">
<path d="M78 180 L62 250"></path><path d="M104 180 L88 250"></path><path d="M130 180 L114 250"></path><path d="M156 180 L140 250"></path><path d="M182 180 L166 250"></path><path d="M208 180 L192 250"></path><path d="M234 180 L218 250"></path>
</g>
<path class="st-bolt" d="M170 158 L148 198 L164 198 L144 244 L190 188 L172 188 L188 158 Z" style="fill: var(--sb)" stroke="#2A2418" stroke-width="2.6" stroke-linejoin="round"></path>
<g class="st-body">
<clipPath id="${id}"><circle cx="64" cy="130" r="40"></circle><circle cx="102" cy="94" r="50"></circle><circle cx="160" cy="76" r="60"></circle><circle cx="218" cy="98" r="50"></circle><circle cx="250" cy="134" r="36"></circle><circle cx="150" cy="122" r="62"></circle><rect x="34" y="112" width="238" height="60" rx="30"></rect></clipPath>
<g fill="#2A2418" stroke="#2A2418" stroke-width="7"><circle cx="64" cy="130" r="40"></circle><circle cx="102" cy="94" r="50"></circle><circle cx="160" cy="76" r="60"></circle><circle cx="218" cy="98" r="50"></circle><circle cx="250" cy="134" r="36"></circle><circle cx="150" cy="122" r="62"></circle><rect x="34" y="112" width="238" height="60" rx="30"></rect></g>
<g style="fill: var(--s1)"><circle cx="64" cy="130" r="40"></circle><circle cx="102" cy="94" r="50"></circle><circle cx="160" cy="76" r="60"></circle><circle cx="218" cy="98" r="50"></circle><circle cx="250" cy="134" r="36"></circle><circle cx="150" cy="122" r="62"></circle><rect x="34" y="112" width="238" height="60" rx="30"></rect></g>
<g clip-path="url(#${id})">
<path d="M20 134 C60 122 90 140 120 130 C150 120 180 138 210 128 C240 120 262 132 290 126 L290 190 L20 190 Z" style="fill: var(--s2)"></path>
<path d="M30 160 C70 150 110 164 150 156 C190 148 230 162 280 152" stroke="#2A2418" stroke-width="2" fill="none" opacity="0.25"></path>
</g>
<g fill="none" style="stroke: var(--s3)" stroke-width="5" stroke-linecap="round">
<path d="M74 70 C84 52 104 46 118 50"></path><path d="M132 40 C146 22 172 20 186 28"></path><path d="M40 120 C42 108 50 98 60 94"></path><path d="M206 64 C216 56 230 56 240 62"></path>
</g>
<g fill="none" stroke="#2A2418" stroke-width="2.2" stroke-linecap="round" opacity="0.55">
<path d="M92 112 C98 104 108 102 116 104"></path><path d="M196 110 C204 104 214 104 220 108"></path>
</g>
<g class="st-face st-f-grump">
<path d="M116 106 L140 115 M184 106 L160 115" stroke="#2A2418" stroke-width="5" stroke-linecap="round"></path>
<ellipse cx="132" cy="128" rx="6" ry="7.5" fill="#2A2418"></ellipse><ellipse cx="168" cy="128" rx="6" ry="7.5" fill="#2A2418"></ellipse>
<circle cx="134" cy="125" r="1.8" fill="#F6EEDC"></circle><circle cx="170" cy="125" r="1.8" fill="#F6EEDC"></circle>
<path d="M136 154 Q150 144 164 154" stroke="#2A2418" stroke-width="4.2" fill="none" stroke-linecap="round"></path>
</g>
<g class="st-face st-f-worry">
<path d="M118 114 L140 106 M182 114 L160 106" stroke="#2A2418" stroke-width="4.5" stroke-linecap="round"></path>
<ellipse cx="132" cy="128" rx="5.5" ry="7" fill="#2A2418"></ellipse><ellipse cx="168" cy="128" rx="5.5" ry="7" fill="#2A2418"></ellipse>
<circle cx="134" cy="125" r="1.8" fill="#F6EEDC"></circle><circle cx="170" cy="125" r="1.8" fill="#F6EEDC"></circle>
<path d="M134 152 q4 -5 8 0 q4 5 8 0 q4 -5 8 0 q4 5 8 0" stroke="#2A2418" stroke-width="3.4" fill="none" stroke-linecap="round"></path>
<path d="M196 104 q4 8 0 12 q-5 -3 0 -12 Z" fill="#9CC6E4" stroke="#2A2418" stroke-width="1.4"></path>
</g>
<g class="st-face st-f-calm">
<path d="M125 128 q7 6 14 0 M161 128 q7 6 14 0" stroke="#2A2418" stroke-width="3.6" fill="none" stroke-linecap="round"></path>
<ellipse cx="118" cy="140" rx="7" ry="4" fill="#E8A0AE" opacity="0.8"></ellipse><ellipse cx="182" cy="140" rx="7" ry="4" fill="#E8A0AE" opacity="0.8"></ellipse>
<path d="M138 146 Q150 156 162 146" stroke="#2A2418" stroke-width="3.6" fill="none" stroke-linecap="round"></path>
</g>
</g>
</g>`;

export const RAINBOW = `<g class="ex-bow" fill="none" stroke-width="9" stroke-linecap="round" filter="url(#g2-wob)"><path d="M560 470 A190 150 0 0 1 940 470" stroke="#E8A0AE" opacity="0.55"></path><path d="M570 470 A180 140 0 0 1 930 470" stroke="#F2D98A" opacity="0.55"></path><path d="M580 470 A170 130 0 0 1 920 470" stroke="#9DBB6A" opacity="0.55"></path><path d="M590 470 A160 120 0 0 1 910 470" stroke="#7FA9C9" opacity="0.55"></path></g>`;
