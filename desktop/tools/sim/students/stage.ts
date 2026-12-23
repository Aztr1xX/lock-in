// What a browser gives the app, small enough to run a student's two years in Node: storage in memory,
// no timers (play.ts moves the clock itself) and a Date.now it can set. Imported before the app.
const mem = new Map<string, string>();
export const clock = { now: 0 };
const real = Date.now.bind(Date);
export const wall = () => performance.now();
export { real as realNow };
Date.now = () => clock.now;
const g = globalThis as any;
g.window = globalThis;
g.localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, String(v)), removeItem: (k: string) => void mem.delete(k) };
g.document = { hidden: false, fonts: { ready: Promise.resolve() } };
g.requestAnimationFrame = (f: () => void) => setImmediate(f);
g.setInterval = () => 0;
g.clearInterval = () => {};
g.setTimeout = (f: () => void, ms = 0) => { if (ms < 100) setImmediate(f); return 0; };
g.clearTimeout = () => {};
