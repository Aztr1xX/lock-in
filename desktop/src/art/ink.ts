// The pen the gardener and the pests are drawn with: one even ink line, light from the top left,
// shade on the lower right. FIDX is an id that is unique on the page, filled in where the svg is made.
export const INK = "#2A2418";
export const CREAM = "#FBF3E2";

export const fillP = (d: string, fill: string, more = "") => `<path d="${d}" fill="${fill}"${more && " " + more}></path>`;
export const line = (d: string, w = 2.2, col = INK, more = "") => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${more && " " + more}></path>`;
export const shape = (d: string, fill: string, w = 2.2) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"></path>`;
/** A shape lit from the top left: the shade colour, the main colour pushed up and left inside it, any
 *  detail that has to stay inside the edge, then the ink. */
export function lit(id: string, d: string, main: string, shade: string, o: { dx?: number; dy?: number; w?: number; inside?: string } = {}): string {
  const { dx = -4, dy = -3, w = 2.3, inside = "" } = o;
  return `<clipPath id="FIDX-${id}"><path d="${d}"></path></clipPath>${fillP(d, shade)}<g clip-path="url(#FIDX-${id})">${fillP(d, main, `transform="translate(${dx} ${dy})"`)}${inside}</g>${line(d, w)}`;
}
/** Bumps along a list of points, going clockwise round the shape. */
export const bumps = (pts: [number, number][], puff = 0.56) => pts.map(([x, y], i) => {
  if (!i) return `M${x} ${y}`;
  const [px, py] = pts[i - 1], r = (Math.hypot(x - px, y - py) * puff).toFixed(1);
  return `A${r} ${r} 0 0 1 ${x} ${y}`;
}).join(" ") + " Z";
