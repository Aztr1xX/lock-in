// Makes the zip the Chrome Web Store takes from ../extension: no tests, and no "key" in the
// manifest, which is only there to give the unpacked add-on a fixed id and is refused by the store.
//
//   npm run pack:addon            writes target/study-shrub-companion-<version>.zip
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { crc32, deflateRawSync } from "node:zlib";
import { fileURLToPath } from "node:url";

const EXT = resolve(import.meta.dirname, "../extension");
const LEFT_OUT = ["judge.test.js", "judge-cases.json", "pack.test.js"];

/** What goes in the zip: [name, contents], in a fixed order. */
export function addonFiles() {
  const names = readdirSync(EXT, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .map((f) => join(f.parentPath, f.name).slice(EXT.length + 1).replaceAll("\\", "/"))
    .filter((n) => !LEFT_OUT.includes(n));
  return names.sort().map((n) => {
    const data = readFileSync(join(EXT, n));
    if (n !== "manifest.json") return [n, data];
    const { key, ...manifest } = JSON.parse(data.toString());
    return [n, Buffer.from(JSON.stringify(manifest, null, 2) + "\n")];
  });
}

/** A plain zip. Every file gets the same date, so the same files always make the same zip. */
export function zip(files) {
  const DATE = 0x5c21; // 1 January 2026
  const parts = [], index = [];
  let at = 0;
  for (const [name, data] of files) {
    const n = Buffer.from(name), packed = deflateRawSync(data, { level: 9 });
    const h = Buffer.alloc(26); // the part both headers share
    h.writeUInt16LE(20, 0); h.writeUInt16LE(0x800, 2); h.writeUInt16LE(8, 4); h.writeUInt16LE(DATE, 8);
    h.writeUInt32LE(crc32(data), 10); h.writeUInt32LE(packed.length, 14); h.writeUInt32LE(data.length, 18); h.writeUInt16LE(n.length, 22);
    const local = Buffer.concat([Buffer.from("PK\x03\x04", "latin1"), h, n, packed]);
    const rest = Buffer.alloc(14);
    rest.writeUInt32LE(at, 10);
    index.push(Buffer.concat([Buffer.from("PK\x01\x02\x14\x00", "latin1"), h, rest, n]));
    parts.push(local);
    at += local.length;
  }
  const dir = Buffer.concat(index), end = Buffer.alloc(22);
  end.write("PK\x05\x06", 0, "latin1");
  end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, dir, end]);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const files = addonFiles(), { version } = JSON.parse(files.find(([n]) => n === "manifest.json")[1].toString());
  const out = resolve(import.meta.dirname, `../target/study-shrub-companion-${version}.zip`);
  mkdirSync(join(out, ".."), { recursive: true });
  writeFileSync(out, zip(files));
  console.log(`${out}\n${files.map(([n]) => `  ${n}`).join("\n")}`);
}
