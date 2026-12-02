// Plants in the gouache style of the garden mockups: ink outlines, a wobble filter, shading on the
// lower right only. Each species has a flower shape; 5 stages (seed, sprout, leafy, bud, bloom);
// rare traits change the look. Returns SVG markup for a plant whose soil sits at (0, 0).

import type { Plant } from "../game/types";
import { speciesOf, plantStage } from "../game/engine";

const INK = "#1E1A14";
const STEM = "#3E5A2E";
const LEAF = "#86A259";
const LEAF_SHADE = "#5E7E43";
const SILVER = "#B8C2B4";

function petals(n: number, r: number, rx: number, ry: number, fill: string, extra = ""): string {
  let s = "";
  for (let i = 0; i < n; i++) {
    const a = (360 / n) * i;
    s += `<ellipse cx="0" cy="${-r}" rx="${rx}" ry="${ry}" transform="rotate(${a})" fill="${fill}" ${extra}></ellipse>`;
  }
  return s;
}

function flower(shape: string, petal: string, centre: string, trait: string | null, size: number): string {
  const two = trait === "twotone";
  const p2 = two ? shade(petal, -0.25) : petal;
  const stroke = `stroke="${INK}" stroke-width="1.2"`;
  const frost = trait === "frost" ? ` stroke="#F4FAFF" stroke-width="1.6"` : ` ${stroke}`;
  let g = "";
  switch (shape) {
    case "daisy":
      g = petals(12, 7, 2.6, 6, petal, frost) + (trait === "double" ? petals(10, 4.5, 2, 4.5, p2, stroke) : "") + `<circle r="4.2" fill="${centre}" ${stroke}></circle>`;
      break;
    case "cup":
      g = `<path d="M-10 -2 C-11 -12 -4 -15 0 -10 C4 -15 11 -12 10 -2 C8 6 -8 6 -10 -2 Z" fill="${petal}"${frost}></path>`
        + `<path d="M0 -10 C3 -6 3 2 0 5" stroke="${p2}" stroke-width="3" fill="none" opacity="0.7"></path>`
        + (trait === "double" ? `<path d="M-6 -2 C-6 -8 -2 -9 0 -6 C2 -9 6 -8 6 -2 Z" fill="${p2}" ${stroke}></path>` : "")
        + `<circle cx="0" cy="-2" r="2.4" fill="${centre}"></circle>`;
      break;
    case "clover":
      for (let i = 0; i < 9; i++) {
        const a = i * 0.7, rr = 2 + (i % 3) * 2.2;
        g += `<circle cx="${(Math.cos(a) * rr).toFixed(1)}" cy="${(Math.sin(a) * rr - 2).toFixed(1)}" r="3.4" fill="${i % 2 && two ? p2 : petal}"${frost}></circle>`;
      }
      break;
    case "star":
      g = petals(5, 6, 3.4, 7, petal, frost) + (two ? petals(5, 4, 2, 4, p2, "") : "") + `<circle r="3" fill="${centre}" ${stroke}></circle>`;
      break;
    case "bell":
      for (let i = 0; i < 3; i++) {
        const y = i * 9 - 6, x = i % 2 ? 5 : -5;
        g += `<path d="M${x - 4} ${y} C${x - 4} ${y - 7} ${x + 4} ${y - 7} ${x + 4} ${y} L${x + 5} ${y + 3} L${x - 5} ${y + 3} Z" fill="${i === 1 && two ? p2 : petal}"${frost}></path>`;
      }
      break;
    case "spike":
      for (let i = 0; i < 5; i++) g += `<ellipse cx="${i % 2 ? 2 : -2}" cy="${-i * 6}" rx="4" ry="5.5" fill="${i % 2 && two ? p2 : petal}"${frost}></ellipse>`;
      break;
    case "blossom":
      for (const [x, y] of [[-7, -2], [6, -6], [0, 5]]) {
        g += `<g transform="translate(${x} ${y})">${petals(5, 3.4, 2.6, 3.2, petal, frost)}<circle r="1.6" fill="${centre}"></circle></g>`;
      }
      break;
    case "fern":
    default:
      g = "";
  }
  if (trait === "striped" && shape !== "fern") g += `<g stroke="${shade(petal, -0.35)}" stroke-width="1" opacity="0.7"><path d="M-6 -4 L6 4 M-6 2 L4 -6 M-2 -8 L2 8"></path></g>`;
  if (trait === "speckled" && shape !== "fern") g += `<g fill="${shade(petal, -0.45)}"><circle cx="-4" cy="-3" r="0.9"></circle><circle cx="3" cy="-5" r="0.8"></circle><circle cx="5" cy="2" r="0.9"></circle><circle cx="-2" cy="4" r="0.8"></circle></g>`;
  if (trait === "ruffled" || trait === "curled") g = `<g transform="rotate(${trait === "curled" ? -18 : 8}) scale(1.08 0.94)">${g}</g>`;
  return `<g transform="scale(${size})">${g}</g>`;
}

function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(c + (amt < 0 ? c * amt : (255 - c) * amt))));
  return "#" + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => f(c).toString(16).padStart(2, "0")).join("");
}

export function plantSvg(p: Plant, fid = "g2-wob"): string {
  const sp = speciesOf(p.species);
  const stage = plantStage(p);
  const t = p.trait;
  const scale = t === "giant" ? 1.3 : t === "tiny" ? 0.75 : 1;
  const leaf = t === "silver" ? SILVER : LEAF;
  const night = t === "night";
  const petal = night ? shade(sp.petal, -0.35) : sp.petal;
  const parts: string[] = [];
  if (stage === 0) {
    parts.push(`<ellipse cx="0" cy="-2" rx="6" ry="3" fill="#6B4E36"></ellipse><circle cx="1" cy="-4" r="1.6" fill="${p.golden ? "#E3B341" : "#C9A27E"}"></circle>`);
    return wrap(parts, scale, fid, t);
  }
  if (stage === 1) {
    parts.push(`<path d="M0 0 L0 -12" stroke="${STEM}" stroke-width="2.4" stroke-linecap="round"></path>`,
      `<ellipse cx="-5" cy="-13" rx="5.5" ry="3" transform="rotate(-25 -5 -13)" fill="${leaf}" stroke="${INK}" stroke-width="1.1"></ellipse>`,
      `<ellipse cx="5" cy="-14" rx="5.5" ry="3" transform="rotate(25 5 -14)" fill="${leaf}" stroke="${INK}" stroke-width="1.1"></ellipse>`);
    return wrap(parts, scale, fid, t);
  }
  if (sp.shape === "fern") {
    // fronds, like the fern on the garden mockup
    const h = stage === 2 ? 34 : stage === 3 ? 46 : 56;
    for (const [dx, bend] of [[-1, -22], [0, 2], [1, 24]]) {
      parts.push(`<path d="M0 0 C${dx * 4} ${-h * 0.5} ${bend * 0.6} ${-h * 0.8} ${bend} ${-h}" stroke="${STEM}" stroke-width="3" fill="none" stroke-linecap="round"></path>`);
      for (let i = 1; i <= 4; i++) {
        const y = -h * (i / 5), x = bend * (i / 5) * 0.9;
        parts.push(`<ellipse cx="${(x - 6).toFixed(1)}" cy="${y.toFixed(1)}" rx="6" ry="2.6" transform="rotate(-20 ${(x - 6).toFixed(1)} ${y.toFixed(1)})" fill="${i % 2 && t === "twotone" ? shade(leaf, 0.25) : leaf}" stroke="${INK}" stroke-width="0.9"></ellipse>`,
          `<ellipse cx="${(x + 6).toFixed(1)}" cy="${(y - 1).toFixed(1)}" rx="6" ry="2.6" transform="rotate(20 ${(x + 6).toFixed(1)} ${(y - 1).toFixed(1)})" fill="${leaf}" stroke="${INK}" stroke-width="0.9"></ellipse>`);
      }
    }
    return wrap(parts, scale, fid, t, stage === 4);
  }
  const h = stage === 2 ? 26 : stage === 3 ? 40 : 50;
  const stems = sp.shape === "blossom" || sp.shape === "spike" ? [[-6, -4], [6, 4]] : [[0, 0]];
  for (const [x0, bend] of stems) parts.push(`<path d="M${x0 / 2} 0 C${x0} ${-h * 0.4} ${bend} ${-h * 0.7} ${x0 + bend / 2} ${-h}" stroke="${STEM}" stroke-width="3" fill="none" stroke-linecap="round"></path>`);
  parts.push(`<ellipse cx="-9" cy="${-h * 0.35}" rx="9" ry="4.5" transform="rotate(-20 -9 ${-h * 0.35})" fill="${leaf}" stroke="${INK}" stroke-width="1.1"></ellipse>`,
    `<ellipse cx="9" cy="${-h * 0.5}" rx="9" ry="4.5" transform="rotate(20 9 ${-h * 0.5})" fill="${leaf}" stroke="${INK}" stroke-width="1.1"></ellipse>`,
    `<path d="M-15 ${-h * 0.33} L-3 ${-h * 0.37} M15 ${-h * 0.48} L3 ${-h * 0.52}" stroke="${LEAF_SHADE}" stroke-width="0.9"></path>`);
  for (const [x0, bend] of stems) {
    const x = x0 + bend / 2, y = -h - 4;
    if (stage === 3) parts.push(`<ellipse cx="${x}" cy="${y + 2}" rx="4" ry="6" fill="${petal}" stroke="${INK}" stroke-width="1.2"></ellipse><path d="M${x - 4} ${y + 5} Q${x} ${y + 9} ${x + 4} ${y + 5}" fill="${leaf}" stroke="${INK}" stroke-width="1"></path>`);
    else parts.push(`<g transform="translate(${x} ${y})">${flower(sp.shape, petal, sp.centre, t, 1.25)}</g>`);
  }
  return wrap(parts, scale, fid, t, stage === 4);
}

function wrap(parts: string[], scale: number, fid: string, trait: string | null, bloom = false): string {
  const glow = trait === "glow" && bloom ? `<circle cx="0" cy="-48" r="22" fill="#F6E7A0" opacity="0.35"></circle>` : "";
  const stars = trait === "night" && bloom ? `<g fill="#F2D98A"><circle cx="-14" cy="-60" r="1.2"></circle><circle cx="12" cy="-66" r="1"></circle><circle cx="16" cy="-50" r="1.1"></circle></g>` : "";
  return `<g transform="scale(${scale})">${glow}<g filter="url(#${fid})">${parts.join("")}</g>${stars}</g>`;
}

/** An empty bed of soil, centred on (0, 0). */
export function soilSvg(rx = 30, ry = 8): string {
  return `<ellipse cx="0" cy="0" rx="${rx}" ry="${ry}" fill="#4A3828"></ellipse><path d="M${-rx * 0.5} -1 q${rx * 0.2} -3 ${rx * 0.4} 0 M${rx * 0.1} 2 q${rx * 0.2} -3 ${rx * 0.4} 0" stroke="#6B5038" stroke-width="1.6" fill="none" stroke-linecap="round"></path>`;
}
