// ask-guard.mjs OUT CMD: sends the Guard one command, with its control key, and writes the answer to OUT.
// scripts/smoke-callers.ps1 runs it as different programs and people.
import { readFileSync, writeFileSync } from "node:fs";
import { createConnection } from "node:net";
import { join } from "node:path";

const [out, cmd] = process.argv.slice(2);
const more = cmd === "block" ? { hosts: ["example.com"], minutes: 1 } : cmd === "addon" ? { id: "1", browser: "Chrome", private_ok: true } : {};
const say = (r) => { writeFileSync(out, JSON.stringify(r)); process.exit(0); };
setTimeout(() => say({ ok: false, error: "no answer" }), 20_000);
try {
  const key = readFileSync(join(process.env.ProgramFiles, "Lock In Guard", "data", "control.key"), "utf8").trim();
  let text = "";
  createConnection(47822, "127.0.0.1").on("error", (e) => say({ ok: false, error: String(e) }))
    .on("data", (d) => (text += d)).on("end", () => say({ ...JSON.parse(text), readKey: true }))
    .write(JSON.stringify({ cmd, key, ...more }) + "\n");
} catch (e) { say({ ok: false, error: String(e) }); }
