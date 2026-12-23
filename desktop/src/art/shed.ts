// The inside of the shed: boards, a window on the garden, tools on their hooks, shelves and what stands
// on them. The same pen as the gardener (ink.ts): ink outlines, light from the top left. The wall and the
// floor are scenery, so they only have soft lines. Drawn for a shed in daylight; Jars.svelte lays the
// dark and the lantern's glow over it.
import { rng } from "./flora";
import { bumps, CREAM, fillP, INK, line, lit, shape } from "./ink";
import { leaf, pot } from "../garden/decor";
import { mix, type Light } from "../ui/daylight";
import { DEFAULT_STYLE, fence, tree } from "../ui/scenery";

const url = (w: number, h: number, body: string) => `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`)}")`;
const f1 = (v: number) => v.toFixed(1);

/** Upright boards, each its own brown, with grain that bends round a knot. Repeats without a seam. */
export const BOARDS = (() => {
  const r = rng(12), W = 520, H = 640, widths = [96, 116, 88, 124, 96];
  let s = "", x = 0;
  for (const w of widths) {
    const c = mix("#8a6542", ["#6d4c33", "#a47a50"][r() < 0.5 ? 0 : 1], r() * 0.5), dark = mix(c, "#2a1c12", 0.42);
    const kx = x + w * (0.3 + r() * 0.4), ky = 90 + r() * 440;
    s += `<rect x="${x}" width="${w}" height="${H}" fill="${c}"></rect><rect x="${x + 2}" width="4" height="${H}" fill="#d6ac78" opacity="0.2"></rect>`;
    let grain = "";
    for (let g = x + 13; g < x + w - 7; g += 10 + r() * 8) {
      const d = g - kx, push = (d < 0 ? -1 : 1) * Math.max(0, 15 - Math.abs(d) * 0.42);
      grain += `M${f1(g)} 0C${f1(g)} ${f1(ky - 110)} ${f1(g + push)} ${f1(ky - 46)} ${f1(g + push)} ${f1(ky)}S${f1(g)} ${f1(ky + 110)} ${f1(g)} ${H}`;
    }
    s += `<path d="${grain}" stroke="${dark}" stroke-width="1.400" fill="none" opacity="0.28"></path><path d="M${f1(kx - 5)} ${f1(ky)}C${f1(kx - 5)} ${f1(ky - 11)} ${f1(kx + 5)} ${f1(ky - 11)} ${f1(kx + 5)} ${f1(ky)}S${f1(kx - 5)} ${f1(ky + 11)} ${f1(kx - 5)} ${f1(ky)}Z" fill="${dark}" opacity="0.5"></path><rect x="${x + w - 3}" width="3" height="${H}" fill="#2a1c12" opacity="0.6"></rect>`;
    x += w;
  }
  return url(W, H, s);
})();
/** Floorboards, seen from above at a low angle. */
export const FLOOR = (() => {
  const r = rng(5);
  let s = "";
  for (let i = 0, y = 0, h = 16; i < 5; y += h, h += 5, i++) {
    const c = mix("#6b4a33", "#54382a", r());
    s += `<rect y="${y}" width="900" height="${h}" fill="${c}"></rect><rect y="${y}" width="900" height="1.500" fill="#c69a6a" opacity="0.25"></rect><rect y="${y + h - 2}" width="900" height="2" fill="#20140c" opacity="0.55"></rect><path d="M${f1(120 + r() * 660)} ${y}v${h}M${f1(r() * 240)} ${f1(y + h * 0.5)}q60 -3 130 0M${f1(400 + r() * 240)} ${f1(y + h * 0.55)}q70 3 150 0" stroke="#20140c" stroke-width="1.500" fill="none" opacity="0.35"></path>`;
  }
  return url(900, 130, s);
})();

/** The window, 244 x 208: the garden outside in the light of the hour, and a seedling on the sill. `style` is how your fence is painted. */
export function shedWindow(L: Light, id: string, style = DEFAULT_STYLE): string {
  const x = 40 + (Math.max(0, Math.min(1, (L.ox - 0.1) / 0.8))) * 150, y = 78 - Math.sin(((L.ox - 0.1) / 0.8) * Math.PI) * 36, wood = "#8a5f3c", wood2 = "#6a452b";
  return `<defs><clipPath id="${id}-w"><path d="M22 18H222V166H22Z"></path></clipPath><linearGradient id="${id}-s" x2="0" y2="1"><stop stop-color="${L.sky0}"></stop><stop offset="0.8" stop-color="${L.sky2}"></stop></linearGradient></defs>`
    + `<g clip-path="url(#${id}-w)"><rect x="22" y="18" width="200" height="150" fill="url(#${id}-s)"></rect><path d="${bumps([[x - 11, y], [x, y - 11], [x + 11, y], [x, y + 11], [x - 11, y]], 0.708)}" fill="${L.orb}"></path>`
    + (L.stars > 0.3 ? `<path d="M50 40h1.600M88 62h1.600M140 34h1.600M196 52h1.600M170 76h1.600M66 84h1.600" stroke="#f4ecd4" stroke-width="1.800" opacity="${f1(L.stars)}"></path>` : "")
    + `<path d="M22 112Q70 92 122 106T222 98V170H22Z" fill="${mix(L.far, L.sky2, 0.25)}"></path><path d="M22 128Q90 112 150 124T222 116V170H22Z" fill="${L.mid}"></path>`
    + tree({ x: 178, y: 134, k: 0.62, seed: 4 }, L) + tree({ x: 206, y: 137, k: 0.42, seed: 9 }, L) + `<path d="M22 146Q110 134 222 142V170H22Z" fill="${L.near}"></path>` + `<g transform="translate(22 0) scale(0.7)">${fence(-6, 296, () => 218, L, style)}</g></g>`
    + `<path d="M34 26L84 26L44 92L34 92ZM132 26H150L132 54Z" fill="#fff" opacity="${L.stars > 0.3 ? 0.05 : 0.17}"></path>`
    + lit("f", "M10 8Q10 4 14 4H230Q234 4 234 8V170H10ZM24 18V162H116V18ZM128 18V162H220V18Z", wood, wood2, { dx: -4, dy: -3 }).replaceAll("<path d=\"M10 8", '<path fill-rule="evenodd" d="M10 8').replace('<clipPath id="FIDX-f"><path fill-rule="evenodd"', '<clipPath id="FIDX-f"><path clip-rule="evenodd"')
    + shape("M22 88H222V97H22Z", wood, 2) + lit("sill", "M0 168H244V182Q244 186 240 186H4Q0 186 0 182Z", "#b98a58", "#8a5f3c", { dx: -3, dy: -4 }) + shape("M24 186H38L34 200H28ZM206 186H220L216 200H210Z", wood2, 2)
    + `<g transform="translate(62 169)">${leaf(0, -20, -48, 1.9)}${leaf(0, -20, 46, 1.9, "#8db85a")}${leaf(0, -22, -4, 2.2)}${pot("sp", -16)}</g>`;
}

const HANDLE = "#b98a58";
/** A rail of tools on hooks, 300 x 190. Shown until there are jars to talk about. */
export const TOOLS = lit("rail", "M4 14Q4 10 8 10H292Q296 10 296 14V24Q296 28 292 28H8Q4 28 4 24Z", "#8a5f3c", "#6a452b", { dx: -3, dy: -3 })
  + line("M42 22V34M112 22V34M182 22V34M252 22V34", 4.6)
  // a spade
  + shape("M32 32H52V38H46V44H38V38H32Z", "#5f8a7c", 2) + shape("M38.500 42H45.500V122H38.500Z", HANDLE, 2) + lit("sp", "M26 120H58V150Q56 168 42 176Q28 168 26 150Z", "#b9c4c6", "#8b999d", { dx: -5, dy: -2 }) + line("M42 124V142", 2, "#7d8b8f")
  // a fork
  + shape("M102 32H122V38H116V44H108V38H102Z", "#c9744a", 2) + shape("M108.500 42H115.500V126H108.500Z", HANDLE, 2) + line("M96 172V138Q96 130 112 130T128 138V172M107 132V172M117 132V172", 6.6) + line("M96 172V138Q96 130 112 130T128 138V172M107 132V172M117 132V172", 3, "#b9c4c6")
  // garden twine, and a coil of hose
  + line("M182 34C160 44 158 92 182 98C206 92 204 44 182 34ZM182 42C168 52 167 84 182 90C197 84 196 52 182 42Z", 8.4) + line("M182 34C160 44 158 92 182 98C206 92 204 44 182 34ZM182 42C168 52 167 84 182 90C197 84 196 52 182 42Z", 4.6, "#7ba34f") + line("M176 95C172 108 180 112 176 124", 8) + line("M176 95C172 108 180 112 176 124", 4.4, "#7ba34f") + shape("M171 122H181V132H171Z", "#e3b341", 1.8)
  // a straw hat
  + lit("hat", "M216 82C216 74 230 70 236 68C236 46 244 40 252 40C260 40 268 46 268 68C274 70 288 74 288 82C288 92 270 96 252 96C234 96 216 92 216 82Z", "#e6c67c", "#c09a4e", { dx: -4, dy: -3 }) + line("M236 67Q252 75 268 67", 7) + line("M236.500 66.500Q252 74 267.500 66.500", 3.8, "#c9483f") + line("M224 82Q252 94 280 82M242 50Q252 46 262 50M240 58Q252 54 264 58", 1.3, "#a37f38");

/** A shelf board with its brackets; `w` across, its top at y = 0. */
export function shelf(w: number): string {
  const at = [w * 0.09, w * 0.91];
  return at.map((x) => shape(`M${f1(x - 4)} 12H${f1(x + 4)}V44Q${f1(x)} 48 ${f1(x - 4)} 44Z`, "#6a675c", 1.900)).join("")
    + lit("b", `M1 3Q1 0 4 0H${w - 4}Q${w - 1} 0 ${w - 1} 3V12Q${w - 1} 15 ${w - 4} 15H4Q1 15 1 12Z`, "#c4955f", "#94683f", { dx: -2, dy: -3.500, inside: line(`M${f1(w * 0.12)} 7q${f1(w * 0.1)} -2 ${f1(w * 0.2)} 0M${f1(w * 0.5)} 8q${f1(w * 0.12)} 2 ${f1(w * 0.24)} 0M${f1(w * 0.83)} 6h${f1(w * 0.08)}`, 1.200, "#94683f") });
}
/** What fills the ends of a shelf that isn't full yet: each stands on (0, 0), about 90 wide. */
export const POTS = `<g transform="translate(-14 0)">${pot("a", -22)}</g><g transform="translate(-14 -24) scale(0.94)">${pot("b", -20)}</g><g transform="translate(26 0) scale(0.82)">${leaf(0, -26, -40, 2)}${leaf(0, -26, 38, 2, "#8db85a")}${leaf(0, -28, 0, 2.3)}${pot("c", -20)}</g>`;
export const TWINE = lit("t", "M-30 -14C-30 -30 -18 -34 -8 -34C4 -34 14 -28 14 -14C14 -4 6 0 -8 0C-22 0 -30 -4 -30 -14Z", "#d9b273", "#ad8443", { dx: -4, dy: -4, inside: line("M-28 -22Q-8 -10 12 -26M-30 -14Q-8 0 14 -16M-20 -32Q-14 -14 2 -2M-10 -35Q2 -20 6 -4M-28 -8Q-14 4 4 -2", 1.500, "#8f6b34") }) + line("M12 -8Q24 -2 32 -7", 3.6) + line("M12 -8Q24 -2 32 -7", 1.600, "#d9b273");
/** A sack of compost and a crate for Shrubert to stand on: feet on (0, 0). */
export const SACK = lit("s", "M-38 0C-46 -20 -40 -52 -30 -66Q-34 -74 -26 -78L-14 -74L0 -79L14 -74L26 -78Q34 -74 30 -66C40 -52 46 -20 38 0Q0 5 -38 0Z", "#d8bf90", "#ab8d5a", { dx: -6, dy: -3, inside: line("M-26 -62Q-30 -40 -28 -14M22 -60Q28 -38 26 -12M-4 -64Q-6 -58 -4 -52", 1.600, "#a3844f") }) + line("M-30 -66Q0 -58 30 -66", 4.8) + line("M-30 -66Q0 -58 30 -66", 2.200, "#8a5f3c")
  + leaf(-3, -22, -42, 2.1) + leaf(-3, -22, 40, 2.1, "#8db85a") + line("M-3 -22V-12", 2.4);
export const CRATE = lit("bk", "M-66 -46H66V0H-66Z", "#6a452b", "#4e3220", { dx: -3, dy: 0 }) + [-46, -30, -14].map((y, i) => lit(`c${i}`, `M-68 ${y}H68V${y + 13}H-68Z`, ["#bb8c5a", "#ae7f4f", "#b58654"][i], "#8a5f3c", { dx: -3, dy: -3, w: 2 })).join("") + shape("M-68 -48H-56V1H-68ZM56 -48H68V1H56Z", "#a3764a", 2) + line("M-62 -40v0.100M-62 -24v0.100M-62 -8v0.100M62 -40v0.100M62 -24v0.100M62 -8v0.100", 3);
/** The lantern on its hook, lit after dark: hangs from (0, 0). */
export const lantern = (on: boolean) => line("M0 0V12M-9 24C-9 8 9 8 9 24", 2.4) + shape("M-13 24H13L9 18H-9Z", "#5b7564", 1.900) + lit("g", "M-10 24H10L12 52H-12Z", on ? "#ffe39a" : "#cfdcd4", on ? "#f0b84e" : "#a5b8b0", { dx: -3, dy: -2, w: 2 }) + (on ? fillP("M0 30C6 38 5 47 0 47C-5 47 -6 38 0 30Z", "#fff8dc") : line("M-5 30V42", 2, CREAM)) + shape("M-15 52H15V58H-15Z", "#5b7564", 1.900) + line("M0 0V0.100", 5, INK);
