"""Builds src/art/guardians.ts from tools/guardian_art.py (the hand-drawn guardians and raiders)
plus the thistle in the GuardianGate mockup. Run from desktop/."""
import json, re, sys
sys.path.insert(0, "tools")
from guardian_art import G, R
src = open('src/dc/GuardianGate.svelte').read()
i = src.find('<div class="gg-th"')
a = src.find('</defs>', i) + len('</defs>')
b = src.find('</svg>', a)
th = src[a:b].replace('ggt-', 'FIDX-').strip()
assert 'th-body' in th and '{' not in th, 'thistle extract failed'
G = dict(thistle=th, **G)
WOB = '<filter id="FIDX-w" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.07" numOctaves="1" seed="5"></feTurbulence><feDisplacementMap in="SourceGraphic" scale="1.6"></feDisplacementMap></filter>'
CLIP = '<clipPath id="FIDX-bc"><path d="M80 112 C76 150 76 210 82 246 L118 246 C124 210 124 150 120 112 Z"></path></clipPath>'
out = '''// Guardians (one per region) and the raiders that have no art in parts.ts, hand-drawn in the
// garden style. Generated from scratch art; the thistle comes from the Guardian gate mockup.
// Guardians sit in a 200 x 260 box with feet at y 252. Their parts carry the classes the gate's
// idle animation uses: th-body, th-armL, th-armR, th-head, th-tuft, th-eyes.
import { raiderSvg, uniqueId, type RaiderArt } from "./hero";

const WOB = %s;
const CLIP = %s;
const GUARDIANS: Record<string, string> = %s;
const EXTRA_RAIDERS: Record<string, string> = %s;

export type GuardianKey = "thistle" | "moth" | "blanketweed" | "briar" | "gale" | "mist" | "frost" | "mould";

/** The inside of a guardian's svg (defs included), viewBox 0 0 200 260. */
export function guardianSvg(key: string, fid = uniqueId("gd")): string {
  const body = GUARDIANS[key] ?? GUARDIANS.thistle;
  return ("<defs>" + WOB + CLIP + "</defs>" + body).replaceAll("FIDX", fid);
}

/** A guardian's head and shoulders, for map gates and chips: use this viewBox with guardianSvg. */
export const GUARDIAN_HEAD_BOX: Record<string, string> = {
  thistle: "40 30 120 100", moth: "30 18 140 116", blanketweed: "40 44 120 100", briar: "30 14 140 136",
  gale: "14 104 172 110", mist: "40 14 120 120", frost: "40 14 120 120", mould: "24 14 152 170",
};

/** Raider families with no drawing of their own borrow a look. */
const FAMILY_ART: Record<string, string> = { rot: "slug", swarms: "aphids", brambles: "bindweed", birds: "pigeon", weather: "frost" };

/** Any raider (in the 180 x 112 box, base at y 106, facing left): its own art, else its family's. */
export function foeSvg(key: string, family: string, fid = uniqueId("r")): string {
  const k = ["slug", "aphids", "bindweed", "pigeon", "frost"].includes(key) ? key : FAMILY_ART[family] ?? "slug";
  if (k in EXTRA_RAIDERS) return ("<defs>" + WOB + "</defs>" + EXTRA_RAIDERS[k]).replaceAll("FIDX", fid);
  return raiderSvg(k as RaiderArt, fid);
}
''' % (json.dumps(WOB), json.dumps(CLIP), json.dumps(G, indent=1), json.dumps(R, indent=1))
open('src/art/guardians.ts', 'w').write(out)
print(len(out), list(G))
