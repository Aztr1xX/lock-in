#!/usr/bin/env node
// Stands in for the Guard's helper in the add-on's click tests. The browser starts it. It writes
// down what the add-on says and passes on whatever state the test puts in state.json.
import { existsSync, readFileSync, watch, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = process.env.ADDON_TEST_DIR ?? dirname(fileURLToPath(import.meta.url));
const send = () => {
  const f = join(dir, "state.json");
  if (!existsSync(f)) return;
  const body = Buffer.from(readFileSync(f));
  if (!body.length) return; // caught halfway through a write
  const len = Buffer.alloc(4);
  len.writeUInt32LE(body.length);
  process.stdout.write(Buffer.concat([len, body]));
};
process.stdin.on("readable", () => {
  const len = process.stdin.read(4);
  const body = len && process.stdin.read(len.readUInt32LE());
  if (!body) return;
  writeFileSync(join(dir, "heard.json"), body);
  send();
  watch(dir, (_, name) => { if (name === "state.json") send(); });
});
process.stdin.on("end", () => process.exit());
