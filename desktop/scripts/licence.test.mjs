// The seller's tool, played through in a folder of its own. The app reads the same keys in licence/src/key.rs.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, expect, test } from "vitest";
import { makeKey, makePair, publicIn, readKey } from "./licence-core.mjs";

const dir = mkdtempSync(join(tmpdir(), "shrub-licence-")), at = (f) => join(dir, f);
afterAll(() => rmSync(dir, { recursive: true, force: true }));
const env = { ...process.env, STUDY_SHRUB_HOME: at("home"), STUDY_SHRUB_PUBLIC: at("public.key"), STUDY_SHRUB_ENDED: at("ended.txt") };
const tool = (...a) => { try { return execFileSync(process.execPath, ["scripts/licence.mjs", ...a], { env, encoding: "utf8", stdio: "pipe" }); } catch (e) { return `no: ${e.stderr}`; } };

test("the tool makes the keys the app's own tests read", () => {
  const pair = makePair(Buffer.alloc(32, 42)), file = readFileSync("licence/tests/keys.txt", "utf8");
  expect(file).toContain(`public ${pair.public}`);
  const now = Date.UTC(2026, 11, 25);
  expect(file).toContain(makeKey(pair.private, { now, id: Buffer.from("0123456789abcdef", "hex") }).key);
  expect(file).toContain(makeKey(pair.private, { now, given: true, id: Buffer.from("fedcba9876543210", "hex") }).key);
});

test("set up once, make a key, check it, end it", () => {
  writeFileSync(at("public.key"), "# nothing yet\n");
  writeFileSync(at("ended.txt"), "# list\n");
  expect(tool("make")).toMatch(/^no: .*Run setup first/);
  expect(tool("setup")).toContain("Done.");
  const pub = publicIn(readFileSync(at("public.key"), "utf8")), secret = readFileSync(at("home/licence-private.key"), "utf8").trim();
  expect(makePair(Buffer.from(secret, "hex")).public).toBe(pub);
  expect(readFileSync(at("public.key"), "utf8")).not.toContain(secret);
  // a second setup would end every licence there is
  expect(tool("setup")).toMatch(/^no: You already have/);
  const key = /^SHRUB\w+/.exec(tool("make", "for", "me"))[0], id = readKey(pub, key).id;
  expect(key).toHaveLength(127);
  expect(readFileSync(at("home/licences.csv"), "utf8")).toContain(`${id},`);
  expect(tool("check", key)).toContain(`Number ${id}, given`);
  expect(tool("check", key.replace(/.{3}$/, "777"))).toMatch(/^no: That isn't one/);
  expect(tool("end", key)).toContain(id);
  expect(readFileSync(at("ended.txt"), "utf8")).toBe(`# list\n${id}\n`);
  expect(tool("check", key)).toContain("ended");
});
