// A storm jar (120 x 160 box): the water level is the share of the revision goal you did, in the
// subject's colour. A weathered storm is a white cloud with a rainbow; the rest keep a grey cloud
// and a little bolt. Drawn to match the Storm jars mockup.
import { uniqueId } from "./hero";

const JAR = "M26 46 C18 54 16 64 16 80 L16 138 C16 148 24 154 34 154 L86 154 C96 154 104 148 104 138 L104 80 C104 64 102 54 94 46 Z";
const PUFFS = '<circle cx="64" cy="130" r="40"></circle><circle cx="102" cy="94" r="50"></circle><circle cx="160" cy="76" r="60"></circle><circle cx="218" cy="98" r="50"></circle><circle cx="250" cy="134" r="36"></circle><circle cx="150" cy="122" r="62"></circle><rect x="34" y="112" width="238" height="60" rx="30"></rect>';

export function jarSvg(share: number, color: string, weathered: boolean, fid = uniqueId("jar")): string {
  const f = Math.max(0, Math.min(1, share));
  const y = Math.round(150 - 58 * f);
  const safe = /^#[0-9A-Fa-f]{6}$/.test(color) ? color : "#A79C86";
  return `<defs><clipPath id="${fid}-j"><path d="${JAR}"></path></clipPath></defs>
<ellipse cx="60" cy="156" rx="46" ry="5" fill="#14110C" opacity="0.25"></ellipse>
<path d="${JAR}" fill="#DCE7E6" fill-opacity="0.35"></path>
<g clip-path="url(#${fid}-j)">${f > 0 ? `<rect x="10" y="${y}" width="100" height="120" fill="${safe}" opacity="0.72"></rect>
<path d="M10 ${y} q12 -4 25 0 t25 0 t25 0 t25 0" fill="none" stroke="#F6EEDC" stroke-width="2" opacity="0.7"></path>` : ""}</g>
<g transform="translate(60 70) scale(0.17) translate(-150 -110)"><g fill="#2A2418" stroke="#2A2418" stroke-width="12">${PUFFS}</g><g fill="${weathered ? "#F3F2EC" : "#A3AAB1"}">${PUFFS}</g></g>
${weathered
  ? '<g fill="none" stroke-width="3.2" stroke-linecap="round" opacity="0.95"><path d="M36 84 A24 24 0 0 1 84 84" stroke="#E8A0AE"></path><path d="M40 84 A20 20 0 0 1 80 84" stroke="#F2D98A"></path><path d="M44 84 A16 16 0 0 1 76 84" stroke="#9DBB6A"></path></g>'
  : `<path d="M62 82 l-5 8 h5 l-4 8 l10 -11 h-5 l4 -5 Z" fill="${safe}" stroke="#2A2418" stroke-width="1.2" stroke-linejoin="round"></path>`}
<path d="${JAR}" fill="none" stroke="#2A2418" stroke-width="2.6"></path>
<path d="M26 64 C24 74 24 96 24 120" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" opacity="0.55"></path>
<rect x="28" y="30" width="64" height="18" rx="4" fill="#B88A52" stroke="#2A2418" stroke-width="2.2"></rect>
<path d="M32 36 H88" stroke="#D8AE72" stroke-width="2.5" stroke-linecap="round"></path>
<path d="M30 46 L90 46" stroke="#8A6A48" stroke-width="2"></path>`;
}

/** A jar still waiting for its storm: clean glass and a blank label. */
export const EMPTY_JAR = `<ellipse cx="60" cy="156" rx="46" ry="5" fill="#14110C" opacity="0.25"></ellipse>
<path d="${JAR}" fill="#DCE7E6" fill-opacity="0.24" stroke="#2A2418" stroke-width="2.6"></path>
<path d="M26 64 C24 74 24 96 24 120" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" opacity="0.5"></path><path d="M96 70 C98 84 98 110 97 134" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" opacity="0.25"></path>
<path d="M34 92 H86 V122 H34 Z" fill="#F1E3C2" stroke="#2A2418" stroke-width="1.8" stroke-linejoin="round"></path><path d="M42 102 H78 M42 111 H66" stroke="#B9A67E" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="7 5"></path>
<rect x="28" y="30" width="64" height="18" rx="4" fill="#B88A52" stroke="#2A2418" stroke-width="2.2"></rect><path d="M32 36 H88" stroke="#D8AE72" stroke-width="2.5" stroke-linecap="round"></path><path d="M30 46 L90 46" stroke="#8A6A48" stroke-width="2"></path>`;

/** What a jar's label says it holds: your mark if you added one, or else how much of the goal you did.
 *  Spelt out, because a bare "69%" beside an exam reads as the mark. */
export const jarLabel = (done: number, goal: number, mark: number | null): string =>
  mark === null ? `${Math.floor((100 * Math.min(done, goal)) / goal)}% of your goal` : `Mark ${mark}%`;
