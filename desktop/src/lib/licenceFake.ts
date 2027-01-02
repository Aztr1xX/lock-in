// Dev panel only: shows every state of the trial and the licence without waiting for it.
import { licence, OWN, TRIAL_DAYS, type Licence } from "./licence.svelte";

const DAY = 86_400, KEY = { state: "licensed", key: "TESTKEY000000" } as const;
export const FAKES = {
  "First day": { state: "trial", left: TRIAL_DAYS * DAY, checked: true },
  "2 days left": { state: "trial", left: 1.5 * DAY, checked: true },
  "Last day": { state: "trial", left: DAY / 2, checked: true },
  "Trial over": { state: "ended", checked: true },
  "Over, offline": { state: "ended" },
  "Refunded": { state: "ended", key: KEY.key, stopped: true, checked: true },
  "Licensed": KEY,
} satisfies Record<string, Partial<Licence>>;

export function fakeLicence(name: keyof typeof FAKES | null) {
  licence.asking = false;
  licence.s = name ? { ...OWN, ...FAKES[name] } : OWN;
  // anything with SHRUB in it is a good key while pretending
  licence.fake = name ? (text) => { if (!/shrub/i.test(text)) throw "notakey"; return { ...OWN, ...KEY }; } : null;
}
