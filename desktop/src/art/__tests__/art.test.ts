import { describe, it, expect } from "vitest";
import { floraSvg } from "../flora";
import { FLORA } from "../floraData";
import { foeSvg, guardianSvg, GUARDIAN_HEAD_BOX } from "../guardians";
import { REGIONS, RARE_TRAITS } from "../../game/content";
import { looksFor } from "../../game/engine";
import { canWear, onLeaves } from "../looks";

const broken = /NaN|undefined|FIDX|\[object/;
const draw = (f: (typeof FLORA)[number], cw: (typeof FLORA)[number]["colours"][number], stage: number, trait: string | null = null) => floraSvg({ recipe: f.recipe, cw, stage, seed: 5, trait, budGreen: stage < 4 }, "p");

describe("the drawings", () => {
  it("every plant has plenty of rare looks it can show, and draws all of them", () => {
    for (const f of FLORA) {
      expect(looksFor(f.key).length, f.key).toBeGreaterThanOrEqual(9);
      for (const t of RARE_TRAITS) expect(draw(f, f.colours[0], 4, t.key), `${f.key} ${t.key}`).not.toMatch(broken);
    }
    // a look worn on the leaves changes the drawing, and only shows once the plant has bloomed
    const fern = FLORA.find((f) => f.key === "fern")!;
    for (const t of ["speckled", "striped", "twotone", "frost", "glow"]) {
      expect(onLeaves(t, "fern"), t).toBe(true);
      expect(draw(fern, fern.colours[0], 4, t).length, t).toBeGreaterThan(draw(fern, fern.colours[0], 4).length);
      expect(draw(fern, fern.colours[0], 2, t).length, t).toBeLessThan(draw(fern, fern.colours[0], 4, t).length);
    }
    expect(canWear("double", "fern")).toBe(false);
    expect(canWear("double", "daisy")).toBe(true);
  });
  it("every plant draws at every age, in every colour, and with silver and frosted looks", () => {
    for (const f of FLORA) {
      for (let st = 0; st <= 4; st++) expect(draw(f, f.colours[0], st), `${f.key} ${st}`).not.toMatch(broken);
      for (const cw of f.colours) expect(draw(f, cw, 4), `${f.key} ${cw.key}`).not.toMatch(broken);
      for (const t of ["silver", "frost", "double", "curled"]) expect(draw(f, f.colours[0], 4, t), `${f.key} ${t}`).not.toMatch(broken);
    }
  });
  it("no two colours of a plant look the same", () => {
    const same: string[] = [];
    for (const f of FLORA) { const seen = new Map<string, string>(); for (const cw of f.colours) { const s = draw(f, cw, 4); if (seen.has(s)) same.push(`${f.key}: ${seen.get(s)} = ${cw.key}`); seen.set(s, cw.key); } }
    expect(same).toEqual([]);
  });
  it("a plant doesn't give its colour away before it blooms", () => {
    for (const f of FLORA.filter((f) => f.recipe.own)) for (const st of [2, 3]) expect(new Set(f.colours.map((cw) => draw(f, cw, st).replace(/id="[^"]*"/g, ""))).size, `${f.key} ${st}`).toBe(1);
  });
  it("every pest has its own drawing", () => {
    for (const r of REGIONS) { expect(guardianSvg(r.guardian.key, "g"), r.guardian.key).not.toMatch(broken); expect(GUARDIAN_HEAD_BOX[r.guardian.key], r.guardian.key).toBeTruthy(); }
    expect(new Set(REGIONS.map((r) => guardianSvg(r.guardian.key, "g"))).size).toBe(REGIONS.length);
    const small = ["slug", "aphids", "bindweed", "pigeon", "frost"].map((k) => foeSvg(k, "", "r"));
    expect(new Set(small).size).toBe(5);
    for (const s of small) expect(s).not.toMatch(broken);
  });
});
