import { describe, it, expect } from "vitest";
import { FLORA, colourFor } from "../../art/floraData";
import { plantRarity } from "../../art/plants";
import { ALL_SPECIES } from "../engine";

describe("plants and their colours", () => {
  it("every species has a common, uncommon and rare colour, with unique names", () => {
    for (const f of FLORA) {
      for (const t of [0, 1, 2]) expect(f.colours.some((c) => c.tier === t), `${f.key} tier ${t}`).toBe(true);
      expect(new Set(f.colours.map((c) => c.key)).size).toBe(f.colours.length);
    }
  });
  it("no colour is called gold, so it can't be mixed up with a Golden plant", () => {
    for (const f of FLORA) for (const c of f.colours) expect(/gold/i.test(c.name), `${f.key}: ${c.name}`).toBe(false);
  });
  it("every game species has art", () => {
    for (const sp of ALL_SPECIES) expect(FLORA.some((f) => f.key === sp.key), sp.key).toBe(true);
  });
  it("colour odds are about 1 in 16 rare and 1 in 5 uncommon", () => {
    const n = 20000, f = FLORA[0];
    let rare = 0, unc = 0;
    for (let i = 0; i < n; i++) { const t = colourFor(f, `id-${i}`).tier; if (t === 2) rare++; else if (t === 1) unc++; }
    expect(rare / n).toBeGreaterThan(0.05); expect(rare / n).toBeLessThan(0.075);
    expect(unc / n).toBeGreaterThan(0.18); expect(unc / n).toBeLessThan(0.22);
  });
  it("a plant's colour is fixed by its id", () => {
    expect(colourFor(FLORA[3], "abc").key).toBe(colourFor(FLORA[3], "abc").key);
  });
  it("a rare look makes a plant Rare, without quoting the colour's odds", () => {
    let id = "";
    for (let i = 0; i < 500 && !id; i++) if (colourFor(FLORA[0], `c${i}`).tier === 0) id = `c${i}`;
    expect(plantRarity({ species: FLORA[0].key, id }).name).toBe("Common");
    const r = plantRarity({ species: FLORA[0].key, id, trait: "striped" });
    expect(r.name).toBe("Rare"); expect(r.odds).toBe(""); expect(r.byLook).toBe(true);
  });
});
