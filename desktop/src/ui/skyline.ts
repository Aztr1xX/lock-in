// Where things stand in the garden world. Everything here is plain numbers, so it can be tested:
// the sun and moon's way across the sky, the beds your own plants stand in, and which plant goes where.

/** What the sky has to make room for: Home's Start block, a round's timer, or a full-screen moment. */
export type Place = "home" | "round" | "moment";

/** The hills' highest line in the 1280 x 800 painting. */
export const RIDGE = 412;

/** The sun (or moon) for a window: it comes up over the hills on the left, passes above the words and goes
 *  down on the right, so it's never behind the greeting or the timer. `k` is how far along it is, 0 to 1. */
export function orbAt(k: number, place: Place, sky: boolean, width: number, height: number): { x: number; y: number } {
  const s = Math.max(width / 1280, height / 800);
  const ridge = height - 800 * s + (sky ? 660 : RIDGE + 14) * s, top = 46;
  // the Quiet sky scene has its timer on the left, so the sun keeps between it and the card on the right
  // Home: the gap between the calendar and the greeting. A round: between the cards and the timer.
  const cx = sky ? width * 0.62 : width / 2;
  const half = sky ? width * 0.11 : place === "round" ? width / 4 - 44 : Math.max(246, width / 2 - 392);
  const c = Math.cos(Math.PI * k), n = Math.sin(Math.PI * k);
  // a squared-off arch: up one side, quickly over the top, down the other
  let x = -half * Math.sign(c) * Math.abs(c) ** 0.2;
  // a moment has its picture in the middle, right up to the top of the window
  if (place === "moment" && Math.abs(x) < 360) x = x < 0 ? -360 : 360;
  return { x: cx + x, y: ridge - (ridge - top) * n ** 0.15 };
}

/** A bed for one of your plants in the 1280 x 800 painting: its soil line and how big the plant is drawn. */
export interface Spot { x: number; y: number; k: number }

/** Home's beds, filled in this order. Nothing stands where the gardener, Shrubert, the plant you're growing
 *  or a pest does, and the beds under the calendar come last because a full month can cover them. */
export const HOME_SPOTS: Spot[] = [
  { x: 936, y: 637, k: 0.68 }, { x: 1000, y: 634, k: 0.66 }, { x: 1064, y: 631, k: 0.68 }, { x: 1026, y: 735, k: 0.84 },
  { x: 1108, y: 730, k: 0.82 }, { x: 1127, y: 627, k: 0.66 }, { x: 466, y: 640, k: 0.58 }, { x: 1190, y: 622, k: 0.66 },
  { x: 1188, y: 724, k: 0.8 }, { x: 236, y: 728, k: 0.76 }, { x: 156, y: 736, k: 0.8 }, { x: 86, y: 727, k: 0.76 },
];
/** A round's beds: a few along the fence, between Shrubert and the corner the camera card opens in. */
export const ROUND_SPOTS: Spot[] = [
  { x: 556, y: 639, k: 0.6 }, { x: 628, y: 637, k: 0.58 }, { x: 698, y: 638, k: 0.62 }, { x: 764, y: 637, k: 0.58 }, { x: 486, y: 638, k: 0.6 },
];

/** Your newest plants, one to a bed. Each keeps its bed until every bed is full; then a new plant takes the
 *  oldest one's place, so one bloom changes one bed and the rest of the garden stays as you know it. */
export function plantsInBeds<P extends { finished: number }>(garden: readonly P[], spots: readonly Spot[]): { spot: Spot; plant: P | null }[] {
  const inOrder = [...garden].sort((a, b) => a.finished - b.finished), n = spots.length;
  const beds: (P | null)[] = spots.map(() => null);
  for (let i = Math.max(0, inOrder.length - n); i < inOrder.length; i++) beds[i % n] = inOrder[i];
  return spots.map((spot, i) => ({ spot, plant: beds[i] }));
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
