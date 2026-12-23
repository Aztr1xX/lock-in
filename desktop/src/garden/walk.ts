/** Where the keyboard goes in the garden. Plants stand left to right on terraces of `across`, oldest
 *  first and furthest up the hill, so Up walks back in time. Gives the plant's place, or null for
 *  a key that isn't one of these. */
export function walk(key: string, at: number, across: number, count: number, ctrl = false): number | null {
  const last = count - 1, start = at - (at % across);
  const to: Record<string, number> = {
    ArrowLeft: at - 1, ArrowRight: at + 1, ArrowUp: at - across,
    // the front terrace may be shorter: its last plant is the nearest one
    ArrowDown: start + across <= last ? Math.min(last, at + across) : at,
    Home: ctrl ? 0 : start, End: ctrl ? last : Math.min(last, start + across - 1),
    PageUp: at - 3 * across < 0 ? at % across : at - 3 * across,
    PageDown: at + 3 * across > last ? last : at + 3 * across,
  };
  if (!(key in to)) return null;
  return to[key] < 0 || to[key] > last ? at : to[key];
}
