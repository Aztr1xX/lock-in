import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { stampOf } from "../../../scripts/notices-stamp.mjs";

const { stamp, parts } = JSON.parse(readFileSync("public/notices.json", "utf8")) as { stamp: string; parts: { licence: string; names: string[]; text: string }[] };

test("the open-source notices are for the packages the app has now", () => {
  expect(stamp, "Run: npm run notices").toBe(stampOf(readFileSync));
});

test("everything in them has a name, a licence and its text", () => {
  expect(parts.length).toBeGreaterThan(100);
  for (const p of parts) { expect(p.names.length).toBeGreaterThan(0); expect(p.licence).toBeTruthy(); expect(p.text.length, p.names[0]).toBeGreaterThan(150); }
  const all = parts.flatMap((p) => p.names).join("\n");
  for (const n of ["svelte ", "tauri ", "ONNX Runtime", "DirectML", "WinDivert", "Figtree", "Fraunces", "RTMPose", "ring "]) expect(all).toContain(n);
});
