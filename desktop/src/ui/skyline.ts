// Where things stand in the garden world. Everything here is plain numbers, so it can be tested:
// the sun and moon's way across the sky, the pots your own plants stand in, and which plant goes where.

/** What the sky has to make room for: Home's Start block, a round's timer, or a full-screen moment. */
export type Place = "home" | "round" | "moment" | "nook";

/** The hills' highest line in the 1280 x 800 painting. */
export const RIDGE = 412;

/** The sun (or moon) for a window: it comes up over the hills on the left, passes above the words and goes
 *  down on the right, so it's never behind the greeting or the timer. `k` is how far along it is, 0 to 1. */
export function orbAt(k: number, place: Place, sky: boolean, width: number, height: number): { x: number; y: number } {
  const s = Math.max(width / 1280, height / 800);
  // the study nook sees it through its window (NookScene.svelte): inside the panes, under the valance
  if (place === "nook") {
    const c = Math.cos(Math.PI * k), n = Math.sin(Math.PI * k);
    return { x: width / 2 + (-250 - 150 * Math.sign(c) * Math.abs(c) ** 0.2) * s, y: height - 800 * s + (440 - 270 * n ** 0.15) * s };
  }
  const ridge = height - 800 * s + (sky ? 660 : RIDGE + 14) * s;
  // over the top it slips between the tabs and the greeting; a round has no tabs up there
  const top = place === "home" ? 98 : 46;
  // the Quiet sky scene has its timer on the left, so the sun keeps between it and the card on the right
  // Home: to the side of the tabs, whose names are written on the sky. A round: between the cards and the timer.
  const cx = sky ? width * 0.62 : width / 2;
  const half = sky ? width * 0.11 : place === "round" ? width / 4 - 10 : Math.max(262, width / 2 - 292);
  const c = Math.cos(Math.PI * k), n = Math.sin(Math.PI * k);
  // a squared-off arch: up one side, quickly over the top, down the other
  let x = -half * Math.sign(c) * Math.abs(c) ** (place === "home" ? 0.08 : 0.2);
  // a moment has its picture in the middle, right up to the top of the window, and its heading can start further left
  if (place === "moment") x = x < 0 ? Math.min(x, -480) : Math.max(x, 360);
  return { x: cx + x, y: ridge - (ridge - top) * n ** 0.15 };
}

/** The pots on the stone step beside Home's path: where each stands in the 1280 x 800 garden, clear of the pest. */
export const HOME_POTS = [
  { x: 1014, y: 628, w: 50, h: 92, colour: "#b9694a" }, { x: 1078, y: 628, w: 46, h: 88, colour: "#a85c40" }, { x: 1142, y: 628, w: 50, h: 92, colour: "#b9694a" },
];

/** The plants in those pots: the ones you picked in the Garden, in the order you picked them, and your newest
 *  in the rest. A new plant takes the oldest one's pot, so one bloom changes one pot. */
export function plantsOnHome<P extends { id: string; finished: number }>(garden: readonly P[], picked: readonly string[], pots = HOME_POTS.length): (P | null)[] {
  const mine = picked.flatMap((id) => garden.find((p) => p.id === id) ?? []).slice(0, pots);
  const rest = garden.filter((p) => !mine.includes(p)).sort((a, b) => a.finished - b.finished), n = pots - mine.length;
  const out: (P | null)[] = Array(n).fill(null);
  for (let i = Math.max(0, rest.length - n); i < rest.length; i++) out[i % n] = rest[i];
  return [...mine, ...out];
}

/** Whether the light has changed enough to paint the land again. The hour shifts every colour by a hair every
 *  few seconds, which nobody can see and a big picture shouldn't be repainted for. */
export function lightMoved(a: object, b: object): boolean {
  const x = a as Record<string, unknown>, y = b as Record<string, unknown>;
  return Object.keys(y).some((k) => {
    const u = x[k], v = y[k];
    if (u === v || k === "ox" || k === "oy") return false;
    if (typeof u === "number" && typeof v === "number") return Math.abs(u - v) > 0.02;
    if (typeof u === "string" && typeof v === "string" && u[0] === "#" && v[0] === "#")
      return [1, 3, 5].some((i) => Math.abs(parseInt(u.slice(i, i + 2), 16) - parseInt(v.slice(i, i + 2), 16)) > 3);
    // the panels' see-through tints aren't part of the painting
    return k !== "panel" && k !== "panelEdge";
  });
}
