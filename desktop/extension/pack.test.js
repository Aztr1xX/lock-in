// What goes to the store: everything the add-on uses, nothing it doesn't, and what the listing says.
import { expect, test } from "vitest";
import { addonFiles } from "../scripts/pack-addon.mjs";

const files = new Map(addonFiles());
const manifest = JSON.parse(files.get("manifest.json").toString());

test("the store's manifest has no key, and a name and description that fit", () => {
  expect(manifest.key).toBeUndefined();
  expect(manifest.name.length).toBeLessThanOrEqual(75);
  expect(manifest.description.length).toBeLessThanOrEqual(132);
});

test("only what the privacy answers explain is asked for", () => {
  expect(manifest.permissions).toEqual(["nativeMessaging", "alarms", "storage"]);
  expect(manifest.host_permissions).toEqual(["https://www.youtube.com/*", "https://m.youtube.com/*"]);
});

test("every file is there, and no tests", () => {
  expect([...files.keys()]).toEqual([
    "background.js", "icons/128.png", "icons/16.png", "icons/32.png", "icons/48.png", "judge.js", "manifest.json",
    "popup.html", "popup.js", "welcome.html", "welcome.js", "words.json", "youtube.css", "youtube.js",
  ]);
});
