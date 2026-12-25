// Builds the app the way it will be sold (LOCKIN_PUBLIC=1) and makes sure none of the test shortcuts are
// in it: not hidden, not there. Then does the same with a normal build, which does have them, so a
// renamed panel can't make this pass by finding nothing.
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { build } from "vite";

/** Words only the password screen, the Dev panel, the Camera lab and their shortcuts have. */
const TELLS = ["This build is private", "TESTKEY000000", "Test shortcuts", "Hero strike", "Camera lab, build"];

async function has(isPublic) {
  process.env.LOCKIN_PUBLIC = isPublic ? "1" : "";
  const out = mkdtempSync(join(tmpdir(), "shrub-public-"));
  try {
    await build({ logLevel: "error", build: { outDir: out, emptyOutDir: true, minify: false } });
    const code = readdirSync(out, { recursive: true }).filter((f) => /\.(js|css|html)$/.test(f)).map((f) => readFileSync(join(out, f), "utf8")).join("\n");
    return TELLS.filter((t) => code.includes(t));
  } finally { rmSync(out, { recursive: true, force: true }); }
}

const [sold, normal] = [await has(true), await has(false)];
if (sold.length) { console.error(`The version for sale still has: ${sold.join(", ")}`); process.exit(1); }
if (normal.length !== TELLS.length) { console.error(`This check is out of date: a normal build has only ${normal.join(", ") || "none"} of ${TELLS.join(", ")}. Update TELLS.`); process.exit(1); }
console.log("The version for sale has no test shortcuts in it.");
