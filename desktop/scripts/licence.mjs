// The seller's tool for licence keys. Run it from desktop/ on your own PC:
//
//   node scripts/licence.mjs setup          once: makes the pair of keys that all licences are signed with
//   node scripts/licence.mjs make [note]    a licence to give away (for you, a tester, a prize)
//   node scripts/licence.mjs check KEY      whose it is: its number, when it was made, whether it has ended
//   node scripts/licence.mjs end KEY        ends it (a refund, or a key passed around)
//
// The private key and the list of licences you made are kept in a folder of your own (.study-shrub, in your
// user folder), never in this repo. Back that folder up somewhere safe and show it to nobody: whoever has the
// private key can make licences, and without it you can't make any that the app accepts.
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { makeKey, makePair, publicIn, readKey } from "./licence-core.mjs";

const HOME = process.env.STUDY_SHRUB_HOME ?? join(homedir(), ".study-shrub");
const PRIVATE = join(HOME, "licence-private.key"), MADE = join(HOME, "licences.csv");
const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const PUBLIC = process.env.STUDY_SHRUB_PUBLIC ?? here("../licence/public.key"), ENDED = process.env.STUDY_SHRUB_ENDED ?? here("../../licences/ended.txt");

const stop = (why) => { console.error(why); process.exit(1); };
const inApp = () => publicIn(readFileSync(PUBLIC, "utf8"));
const [what, ...rest] = process.argv.slice(2);

if (what === "setup") {
  if (existsSync(PRIVATE)) stop(`You already have a private key (${PRIVATE}). Making another would end every licence made with it, so nothing was changed.`);
  if (inApp()) stop("The app already has a public key, made with a private key that isn't on this PC. Get your backup of it. Nothing was changed.");
  const pair = makePair();
  mkdirSync(HOME, { recursive: true });
  writeFileSync(PRIVATE, pair.private + "\n", { flag: "wx", mode: 0o600 });
  writeFileSync(PUBLIC, readFileSync(PUBLIC, "utf8").trimEnd() + "\n" + pair.public + "\n");
  console.log(`Done.\nPrivate key: ${PRIVATE}\n  Back it up now, and never share it.\nPublic key: added to ${PUBLIC}\n  Commit that file.`);
} else if (what === "make") {
  if (!existsSync(PRIVATE)) stop("There's no private key on this PC yet. Run setup first.");
  const pk = readFileSync(PRIVATE, "utf8").trim();
  if (makePair(Buffer.from(pk, "hex")).public !== inApp()) stop("Your private key doesn't belong to the public key in the app, so the app would refuse this licence. Nothing was made.");
  const made = makeKey(pk, { given: true });
  if (!existsSync(MADE)) writeFileSync(MADE, "number,made,note\n", { mode: 0o600 });
  appendFileSync(MADE, `${made.id},${new Date().toISOString().slice(0, 10)},"${rest.join(" ").replace(/"/g, "'")}"\n`);
  console.log(`${made.key}\n\nIts number is ${made.id}, noted in ${MADE}`);
} else if (what === "check" || what === "end") {
  const pub = inApp();
  if (!pub) stop("The app has no public key yet. Run setup first.");
  const k = readKey(pub, rest.join(""));
  if (!k) stop("That isn't one of your licence keys.");
  const list = readFileSync(ENDED, "utf8"), over = list.split("\n").some((l) => l.split(/\s/)[0] === k.id);
  if (what === "end" && !over) {
    writeFileSync(ENDED, `${list.trimEnd()}\n${k.id}\n`);
    console.log(`${k.id} is on the list now. It ends once licences/ended.txt is on the main branch.`);
  } else console.log(`Number ${k.id}, ${k.given ? "given" : "bought"}, made ${k.made.toISOString().slice(0, 10)}${over ? ", ended" : ""}`);
} else stop("Use: setup, make [note], check KEY or end KEY. The top of this file says what each does.");
