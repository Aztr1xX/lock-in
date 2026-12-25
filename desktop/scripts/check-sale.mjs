// Is there anything left to fill in before a version can be sold? Runs before one is built (see
// .github/workflows/desktop-release.yml), and any time by hand: npm run check:sale
import { existsSync, readFileSync } from "node:fs";
import { publicIn } from "./licence-core.mjs";
import { stampOf } from "./notices-stamp.mjs";

const shop = JSON.parse(readFileSync("shop.json", "utf8")), todo = [];
const PAGES = { buyUrl: "where people buy it", privacyUrl: "the privacy page", termsUrl: "the licence terms", helpUrl: "where people get help" };
for (const [k, what] of Object.entries(PAGES)) if (!/^https:\/\/[^\s/]+\.[^\s]+$/.test(shop[k] ?? "")) todo.push(`shop.json has no address for ${what} (${k}).`);
if (!publicIn(readFileSync("licence/public.key", "utf8"))) todo.push("There's no key pair for licences yet: node scripts/licence.mjs setup.");
if (!existsSync("public/notices.json") || JSON.parse(readFileSync("public/notices.json", "utf8")).stamp !== stampOf(readFileSync)) todo.push("The open-source notices are out of date: npm run notices.");
if (todo.length) { console.error(`Not ready to sell:\n${todo.map((t) => `- ${t}`).join("\n")}`); process.exit(1); }
console.log("Everything a version for sale needs is filled in.");
