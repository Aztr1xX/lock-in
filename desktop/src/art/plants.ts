// Plants in the gouache style of the garden mockups: ink outlines, a wobble filter, shading on the
// lower right only. Flowers have a flower shape; grasses, herbs, shrubs, trees and succulents have
// their own. 5 stages (seed, sprout, leafy, bud, grown); golden plants sparkle and rare looks change
// the drawing. Returns SVG markup for a plant whose soil sits at (0, 0).

import { speciesOf } from "../game/engine";

/** What the drawing needs to know about a plant. */
export interface PlantLook { species: string; trait?: string | null; golden?: boolean }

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

/** How tall a grown plant of this species is drawn (soil at 0), so frames can fit it. */
export function plantHeight(species: string): number {
  const shape = speciesOf(species).shape;
  return shape === "tree" ? 96 : shape === "shrub" ? 52 : shape === "succulent" ? 48 : shape === "grass" ? 50 : 62;
}

export function plantSvg(p: PlantLook, stage: number, fid = "g2-wob"): string {
  const sp = speciesOf(p.species);
  const t = p.trait ?? null;
  const scale = t === "giant" ? 1.3 : t === "tiny" ? 0.75 : 1;
  const leaf = t === "silver" ? SILVER : LEAF;
  const night = t === "night";
  const petal = night ? shade(sp.petal, -0.35) : sp.petal;
  const parts: string[] = [];
  const gold = !!p.golden && stage === 4;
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
  const green = t === "silver" ? SILVER : sp.shape === "fern" || sp.shape === "daisy" || ["cup", "clover", "star", "bell", "spike", "blossom"].includes(sp.shape) ? leaf : sp.centre;
  const lineW = `stroke="${INK}" stroke-width="1.1"`;
  switch (sp.shape) {
    case "fern": {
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
      return wrap(parts, scale, fid, t, stage === 4, gold);
    }
    case "grass": {
      // a tuft of blades; grown, the tips carry seed heads
      const h = stage === 2 ? 26 : stage === 3 ? 38 : 46;
      const blades = [[-12, -0.9], [-7, -0.5], [-2, -0.15], [3, 0.2], [8, 0.55], [12, 0.9]];
      blades.forEach(([x, lean], i) => {
        const hh = h * (0.75 + ((i * 37) % 10) / 40);
        const tx = x + lean * 14, ty = -hh;
        const c = i % 2 && t === "twotone" ? shade(green, 0.25) : i % 3 === 2 ? shade(green, -0.15) : green;
        parts.push(`<path d="M${x - 2} 0 Q${x + lean * 4} ${-hh * 0.6} ${tx} ${ty} Q${x + lean * 6 + 2} ${-hh * 0.5} ${x + 2} 0 Z" fill="${c}" ${lineW}></path>`);
        if (stage === 4 && i % 2 === 0) parts.push(`<ellipse cx="${tx}" cy="${ty - 4}" rx="2.4" ry="5.5" transform="rotate(${lean * 25} ${tx} ${ty - 4})" fill="${petal}" ${lineW}></ellipse>`);
      });
      return wrap(parts, scale, fid, t, stage === 4, gold);
    }
    case "herb": {
      // bushy stems of small paired leaves, little flowers on top when grown
      const h = stage === 2 ? 24 : stage === 3 ? 34 : 42;
      for (const [x0, bend] of [[-8, -6], [0, 0], [8, 6]]) {
        const hh = h * (x0 === 0 ? 1 : 0.82);
        parts.push(`<path d="M${x0 / 2} 0 Q${x0} ${-hh * 0.5} ${x0 + bend} ${-hh}" stroke="${STEM}" stroke-width="2.2" fill="none" stroke-linecap="round"></path>`);
        for (let i = 1; i <= 3; i++) {
          const f = i / 3.6, x = x0 / 2 + (x0 / 2 + bend) * f, y = -hh * f;
          parts.push(`<ellipse cx="${(x - 4.5).toFixed(1)}" cy="${y.toFixed(1)}" rx="4.6" ry="3" transform="rotate(-25 ${(x - 4.5).toFixed(1)} ${y.toFixed(1)})" fill="${green}" stroke="${INK}" stroke-width="0.9"></ellipse>`,
            `<ellipse cx="${(x + 4.5).toFixed(1)}" cy="${(y - 1).toFixed(1)}" rx="4.6" ry="3" transform="rotate(25 ${(x + 4.5).toFixed(1)} ${(y - 1).toFixed(1)})" fill="${i % 2 && t === "twotone" ? shade(green, 0.25) : green}" stroke="${INK}" stroke-width="0.9"></ellipse>`);
        }
        const tx = x0 + bend, ty = -hh - 3;
        if (stage === 3) parts.push(`<circle cx="${tx}" cy="${ty}" r="2.6" fill="${green}" ${lineW}></circle>`);
        if (stage === 4) parts.push(`<g fill="${petal}" stroke="${INK}" stroke-width="0.8"><circle cx="${tx - 2}" cy="${ty}" r="2.2"></circle><circle cx="${tx + 2}" cy="${ty - 1}" r="2.2"></circle><circle cx="${tx}" cy="${ty - 4}" r="2.2"></circle></g>`);
      }
      return wrap(parts, scale, fid, t, stage === 4, gold);
    }
    case "shrub": {
      // a rounded bush, shaded lower right; grown, it flowers or fruits
      const r = stage === 2 ? 14 : stage === 3 ? 19 : 23;
      const cy = -r * 0.95;
      const blobs = [[-r * 0.55, cy + r * 0.2, r * 0.62], [r * 0.55, cy + r * 0.25, r * 0.6], [0, cy - r * 0.2, r * 0.7], [-r * 0.2, cy + r * 0.3, r * 0.6]];
      parts.push(`<path d="M-3 0 L-2 ${cy + r * 0.4} M3 0 L2 ${cy + r * 0.4}" stroke="#6B4E36" stroke-width="3" stroke-linecap="round"></path>`);
      for (const [x, y, rr] of blobs) parts.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rr.toFixed(1)}" fill="${green}" ${lineW}></circle>`);
      parts.push(`<path d="M${(r * 0.15).toFixed(1)} ${(cy + r * 0.85).toFixed(1)} Q${(r * 0.95).toFixed(1)} ${(cy + r * 0.75).toFixed(1)} ${(r * 1.05).toFixed(1)} ${(cy + r * 0.1).toFixed(1)}" stroke="${shade(green, -0.3)}" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.7"></path>`);
      if (t === "twotone") parts.push(`<circle cx="${(-r * 0.2).toFixed(1)}" cy="${(cy - r * 0.25).toFixed(1)}" r="${(r * 0.35).toFixed(1)}" fill="${shade(green, 0.25)}"></circle>`);
      if (stage >= 3) {
        const dots = stage === 4 ? [[-0.5, -0.1], [0.3, -0.45], [0.6, 0.15], [-0.15, 0.35], [-0.7, 0.4], [0.05, -0.05]] : [[-0.4, -0.2], [0.4, 0.1]];
        for (const [dx, dy] of dots) parts.push(`<circle cx="${(dx * r).toFixed(1)}" cy="${(cy + dy * r).toFixed(1)}" r="${stage === 4 ? 2.8 : 2}" fill="${stage === 4 ? petal : shade(green, 0.3)}" stroke="${INK}" stroke-width="0.8"></circle>`);
      }
      return wrap(parts, scale, fid, t, stage === 4, gold);
    }
    case "tree": {
      // a trunk and a round crown; grown, it blossoms or fruits
      const h = stage === 2 ? 40 : stage === 3 ? 64 : 82;
      const r = stage === 2 ? 12 : stage === 3 ? 19 : 25;
      const tw = stage === 2 ? 2.4 : stage === 3 ? 4 : 5.5;
      const top = -h + r;
      const birch = sp.key === "birch";
      parts.push(`<path d="M${-tw} 0 C${-tw * 0.8} ${top * 0.5} ${-tw * 0.4} ${top * 0.8} -1 ${top} L1 ${top} C${tw * 0.4} ${top * 0.8} ${tw * 0.8} ${top * 0.5} ${tw} 0 Z" fill="${birch ? "#EDE6D6" : "#7A5236"}" ${lineW}></path>`);
      if (birch) parts.push(`<path d="M${-tw * 0.8} ${top * 0.3} h${tw * 0.9} M${tw * 0.1} ${top * 0.55} h${tw * 0.7} M${-tw * 0.5} ${top * 0.75} h${tw * 0.6}" stroke="${INK}" stroke-width="1.4" stroke-linecap="round"></path>`);
      if (sp.key === "pine") {
        // a conifer: stacked tiers
        for (let i = 0; i < 3; i++) {
          const w = r * (1.25 - i * 0.3), y = top + r * 0.9 - i * r * 0.75;
          parts.push(`<path d="M${-w} ${y} Q0 ${y - r * 1.25} ${w} ${y} Q0 ${y - r * 0.3} ${-w} ${y} Z" fill="${i === 1 && t === "twotone" ? shade(green, 0.25) : green}" ${lineW}></path>`);
        }
        if (stage === 4) for (const [dx, dy] of [[-0.6, 0.6], [0.5, 0.3], [-0.1, -0.4]]) parts.push(`<ellipse cx="${(dx * r).toFixed(1)}" cy="${(top + dy * r).toFixed(1)}" rx="2.2" ry="3" fill="${petal}" stroke="${INK}" stroke-width="0.8"></ellipse>`);
        return wrap(parts, scale, fid, t, stage === 4, gold);
      }
      const crown = [[0, top - r * 0.2, r], [-r * 0.75, top + r * 0.2, r * 0.7], [r * 0.75, top + r * 0.25, r * 0.7]];
      for (const [x, y, rr] of crown) parts.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rr.toFixed(1)}" fill="${green}" ${lineW}></circle>`);
      parts.push(`<path d="M${(r * 0.2).toFixed(1)} ${(top + r * 0.85).toFixed(1)} Q${(r * 1.2).toFixed(1)} ${(top + r * 0.8).toFixed(1)} ${(r * 1.35).toFixed(1)} ${(top + r * 0.2).toFixed(1)}" stroke="${shade(green, -0.3)}" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.7"></path>`);
      if (t === "twotone") parts.push(`<circle cx="${(-r * 0.3).toFixed(1)}" cy="${(top - r * 0.45).toFixed(1)}" r="${(r * 0.4).toFixed(1)}" fill="${shade(green, 0.25)}"></circle>`);
      if (stage === 4) {
        for (const [dx, dy] of [[-0.55, -0.35], [0.1, -0.75], [0.6, -0.2], [-0.9, 0.35], [0.95, 0.4], [-0.1, 0.1], [0.4, 0.45]]) parts.push(`<circle cx="${(dx * r).toFixed(1)}" cy="${(top + dy * r).toFixed(1)}" r="3" fill="${petal}" stroke="${INK}" stroke-width="0.8"></circle>`);
      }
      return wrap(parts, scale, fid, t, stage === 4, gold);
    }
    case "succulent": {
      // a rosette of plump leaves; grown, a flower stalk
      const r = stage === 2 ? 14 : stage === 3 ? 18 : 22;
      const leaves = [-70, -40, -12, 12, 40, 70, -55, 55, 0];
      leaves.forEach((a, i) => {
        const back = i >= 6;
        const len = r * (back ? 1.05 : 0.95), wdt = r * 0.38;
        const c = back ? shade(green, -0.15) : i % 2 && t === "twotone" ? shade(green, 0.25) : green;
        parts.push(`<path d="M0 -3 C${-wdt} ${-len * 0.4} ${-wdt * 0.6} ${-len * 0.9} 0 ${-len} C${wdt * 0.6} ${-len * 0.9} ${wdt} ${-len * 0.4} 0 -3 Z" transform="rotate(${a} 0 -3)" fill="${c}" ${lineW}></path>`);
      });
      parts.push(`<path d="M-2 ${-r * 0.5} Q0 ${-r * 0.75} 2 ${-r * 0.5}" stroke="${shade(green, -0.35)}" stroke-width="1" fill="none"></path>`);
      if (stage === 4) {
        parts.push(`<path d="M3 ${-r * 0.6} Q8 ${-r * 1.6} 6 ${-r * 2.3}" stroke="${STEM}" stroke-width="2" fill="none" stroke-linecap="round"></path>`,
          `<g transform="translate(6 ${-r * 2.4})">${petals(5, 2.6, 1.8, 2.8, petal, `stroke="${INK}" stroke-width="0.8"`)}<circle r="1.3" fill="${INK}" opacity="0.6"></circle></g>`);
      }
      return wrap(parts, scale, fid, t, stage === 4, gold);
    }
  }
  const h = stage === 2 ? 26 : stage === 3 ? 40 : 50;
  const stems = sp.shape === "blossom" || sp.shape === "spike" ? [[-6, -4], [6, 4]] : [[0, 0]];
  for (const [x0, bend] of stems) parts.push(`<path d="M${x0 / 2} 0 C${x0} ${-h * 0.4} ${bend} ${-h * 0.7} ${x0 + bend / 2} ${-h}" stroke="${STEM}" stroke-width="3" fill="none" stroke-linecap="round"></path>`);
  parts.push(`<ellipse cx="-9" cy="${-h * 0.35}" rx="9" ry="4.5" transform="rotate(-20 -9 ${-h * 0.35})" fill="${leaf}" stroke="${INK}" stroke-width="1.1"></ellipse>`,
    `<ellipse cx="9" cy="${-h * 0.5}" rx="9" ry="4.5" transform="rotate(20 9 ${-h * 0.5})" fill="${leaf}" stroke="${INK}" stroke-width="1.1"></ellipse>`,
    `<path d="M-15 ${-h * 0.33} L-3 ${-h * 0.37} M15 ${-h * 0.48} L3 ${-h * 0.52}" stroke="${LEAF_SHADE}" stroke-width="0.9"></path>`);
  for (const [x0, bend] of stems) {
    const x = x0 + bend / 2, y = -h - 4;
    if (stage === 2) parts.push(`<ellipse cx="${x - 3}" cy="${y + 4}" rx="5" ry="2.6" transform="rotate(-30 ${x - 3} ${y + 4})" fill="${leaf}" stroke="${INK}" stroke-width="1"></ellipse><ellipse cx="${x + 3}" cy="${y + 3}" rx="5" ry="2.6" transform="rotate(30 ${x + 3} ${y + 3})" fill="${leaf}" stroke="${INK}" stroke-width="1"></ellipse>`);
    else if (stage === 3) parts.push(`<ellipse cx="${x}" cy="${y + 2}" rx="4" ry="6" fill="${petal}" stroke="${INK}" stroke-width="1.2"></ellipse><path d="M${x - 4} ${y + 5} Q${x} ${y + 9} ${x + 4} ${y + 5}" fill="${leaf}" stroke="${INK}" stroke-width="1"></path>`);
    else parts.push(`<g transform="translate(${x} ${y})">${flower(sp.shape, petal, sp.centre, t, 1.25)}</g>`);
  }
  return wrap(parts, scale, fid, t, stage === 4, gold);
}

const sparkle = (x: number, y: number, r: number) => `<path d="M${x} ${y - r} Q${x + r * 0.2} ${y - r * 0.2} ${x + r} ${y} Q${x + r * 0.2} ${y + r * 0.2} ${x} ${y + r} Q${x - r * 0.2} ${y + r * 0.2} ${x - r} ${y} Q${x - r * 0.2} ${y - r * 0.2} ${x} ${y - r} Z"></path>`;

function wrap(parts: string[], scale: number, fid: string, trait: string | null, bloom = false, golden = false): string {
  const glow = trait === "glow" && bloom ? `<circle cx="0" cy="-48" r="22" fill="#F6E7A0" opacity="0.35"></circle>` : "";
  // a soft warm glow behind the plant and a little gold in the soil, not a hard bubble
  const halo = golden ? `<defs><radialGradient id="${fid}-gh"><stop offset="0" stop-color="#F6E7A0" stop-opacity="0.42"></stop><stop offset="0.6" stop-color="#F2D98A" stop-opacity="0.14"></stop><stop offset="1" stop-color="#F2D98A" stop-opacity="0"></stop></radialGradient></defs><ellipse cx="0" cy="-34" rx="38" ry="42" fill="url(#${fid}-gh)"></ellipse>` : "";
  const stars = trait === "night" && bloom ? `<g fill="#F2D98A"><circle cx="-14" cy="-60" r="1.2"></circle><circle cx="12" cy="-66" r="1"></circle><circle cx="16" cy="-50" r="1.1"></circle></g>` : "";
  const glints = golden ? `<g class="pl-glint" fill="#F6E7A0" stroke="#C08A2E" stroke-width="0.6">${sparkle(-18, -44, 4)}${sparkle(17, -30, 3.2)}${sparkle(6, -60, 2.6)}</g>` : "";
  return `<g transform="scale(${scale})">${glow}${halo}<g filter="url(#${fid})">${parts.join("")}</g>${stars}${glints}</g>`;
}

/** An empty bed of soil, centred on (0, 0). */
export function soilSvg(rx = 30, ry = 8): string {
  return `<ellipse cx="0" cy="0" rx="${rx}" ry="${ry}" fill="#4A3828"></ellipse><path d="M${-rx * 0.5} -1 q${rx * 0.2} -3 ${rx * 0.4} 0 M${rx * 0.1} 2 q${rx * 0.2} -3 ${rx * 0.4} 0" stroke="#6B5038" stroke-width="1.6" fill="none" stroke-linecap="round"></path>`;
}

// A plant as a picture (a standalone SVG in a data URL), for gardens with many plants: the browser
// draws each picture once and reuses it, where an inline SVG is redrawn with the page. Pictures are
// still (no twinkling glints). Cached by look, so a garden of 400 plants makes a few dozen.
const pictures = new Map<string, string>();
// The picture has a margin of PIC_PAD (a share of the box) on every side, so a golden plant's
// glow and sparkles aren't cut off at the edge of the box as they would be in a picture.
export const PIC_PAD = 0.3;
export function plantPicture(p: PlantLook, stage = 4, soil = false): { src: string; h: number } {
  const h = Math.max(56, plantHeight(p.species) + 22);
  const m = h * PIC_PAD;
  const key = `${p.species}|${p.trait ?? ""}|${p.golden ? 1 : 0}|${stage}|${soil ? 1 : 0}`;
  let src = pictures.get(key);
  if (!src) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-h * 0.5 - m} ${-h + 10 - m} ${h + 2 * m} ${h + 2 * m}">`
      + `<defs><filter id="w"><feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="11"/><feDisplacementMap in="SourceGraphic" scale="3"/></filter></defs>`
      + (soil ? soilSvg(h * 0.3, h * 0.07) : "") + plantSvg(p, stage, "w") + `</svg>`;
    src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    pictures.set(key, src);
  }
  return { src, h };
}
