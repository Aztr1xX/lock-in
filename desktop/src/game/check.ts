// Reading saved data carefully. Whatever is on disk is treated as untrusted: these turn an unknown
// value into one that makes sense, so a damaged or hand-edited file can't crash the app.

export const num = (x: unknown, lo: number, hi: number, d: number) => (typeof x === "number" && Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d);
export const str = (x: unknown, max: number, d = "") => (typeof x === "string" ? x.slice(0, max) : d);
export const bool = (x: unknown, d: boolean) => (typeof x === "boolean" ? x : d);
export const oneOf = <K extends string>(x: unknown, list: readonly K[], d: K): K => (list.includes(x as K) ? (x as K) : d);
export const arr = (x: unknown, max: number): unknown[] => (Array.isArray(x) ? x.slice(-max) : []);
export const obj = (x: unknown): Record<string, unknown> => (x && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, unknown>) : {});
export const ID = /^[A-Za-z0-9_-]{1,64}$/;
export const EARLIEST = Date.UTC(2025, 0, 1);
export const LATEST = 8.64e15;
/** Drops nulls and repeated ids. */
export const uniq = <X extends { id: string }>(xs: (X | null)[]): X[] => {
  const ids = new Set<string>();
  return xs.filter((x): x is X => !!x && !ids.has(x.id) && !!ids.add(x.id));
};
/** Text without anything that could be markup. */
export const plain = (x: unknown, max: number) => str(x, max).replace(/[<>{}\[\]`\\]/g, "").trim();
/** A nickname: letters, numbers, spaces and simple punctuation. */
export const cleanName = (x: unknown) => str(x, 24).replace(/[^\p{L}\p{N} .,'!?&-]/gu, "").replace(/\s+/g, " ").trim();
/** Clocks further apart than this mean one of them was wrong, not that someone turned it back a bit. */
export const CLOCK_TRUST = 36 * 3_600_000;
