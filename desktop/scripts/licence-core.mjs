// Makes and checks licence keys. The app's own reader is licence/src/key.rs; the two agree on
// licence/tests/keys.txt. Kept apart from the tool (licence.mjs) so that whatever the shop calls after a
// sale can use the same few lines, whoever takes the payments.
import { createPrivateKey, createPublicKey, randomBytes, sign, verify } from "node:crypto";

const HEAD = "SHRUB", DIGITS = "0123456789ABCDEFGHJKMNPQRSTVWXYZ", CONTEXT = Buffer.from("study-shrub licence 1\n");
const DAY = 86_400_000, FIRST_DAY = Date.UTC(2020, 0, 1);
const DER = { private: Buffer.from("302e020100300506032b657004220420", "hex"), public: Buffer.from("302a300506032b6570032100", "hex") };

export function encode(bytes) {
  let out = "", hold = 0, bits = 0;
  for (const b of bytes) {
    hold = (hold << 8) | b; bits += 8;
    while (bits >= 5) { bits -= 5; out += DIGITS[(hold >> bits) & 31]; }
    hold &= (1 << bits) - 1;
  }
  return bits ? out + DIGITS[(hold << (5 - bits)) & 31] : out;
}
function decode(text) {
  const out = []; let hold = 0, bits = 0;
  for (const c of text) {
    const v = DIGITS.indexOf(c);
    if (v < 0) return null;
    hold = (hold << 5) | v; bits += 5;
    if (bits >= 8) { bits -= 8; out.push(hold >> bits); }
    hold &= (1 << bits) - 1;
  }
  return Buffer.from(out);
}

/** A new pair, as 64 letters and digits each. The private one makes keys; the public one goes in the app. */
export function makePair(seed = randomBytes(32)) {
  const priv = createPrivateKey({ key: Buffer.concat([DER.private, seed]), format: "der", type: "pkcs8" });
  return { private: seed.toString("hex"), public: createPublicKey(priv).export({ format: "der", type: "spki" }).subarray(-32).toString("hex") };
}

/** One licence key. `given`: not bought (for you, a tester, a prize). */
export function makeKey(privateHex, { given = false, now = Date.now(), id = randomBytes(8) } = {}) {
  if (!/^[0-9a-f]{64}$/.test(privateHex)) throw new Error("That isn't a private key.");
  const what = Buffer.alloc(12);
  what[0] = 1; what[1] = given ? 1 : 0;
  what.writeUInt16BE(Math.floor((now - FIRST_DAY) / DAY), 2);
  id.copy(what, 4);
  const priv = createPrivateKey({ key: Buffer.concat([DER.private, Buffer.from(privateHex, "hex")]), format: "der", type: "pkcs8" });
  return { id: encode(id), key: HEAD + encode(Buffer.concat([what, sign(null, Buffer.concat([CONTEXT, what]), priv)])) };
}

/** What a key says, or null if it isn't one of ours. */
export function readKey(publicHex, text) {
  const bytes = decode(text.replace(/[^0-9a-z]/gi, "").toUpperCase().replace(new RegExp(`^${HEAD}`), "").replace(/O/g, "0").replace(/[IL]/g, "1"));
  if (bytes?.length !== 76 || bytes[0] !== 1) return null;
  const what = bytes.subarray(0, 12), pub = createPublicKey({ key: Buffer.concat([DER.public, Buffer.from(publicHex, "hex")]), format: "der", type: "spki" });
  if (!verify(null, Buffer.concat([CONTEXT, what]), pub, bytes.subarray(12))) return null;
  return { id: encode(what.subarray(4)), given: what[1] === 1, made: new Date(FIRST_DAY + what.readUInt16BE(2) * DAY) };
}

/** The public key in licence/public.key, or null while it has none. */
export const publicIn = (file) => file.split("\n").map((l) => l.trim()).find((l) => /^[0-9a-f]{64}$/.test(l)) ?? null;
