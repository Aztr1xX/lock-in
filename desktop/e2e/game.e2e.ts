// The game around the studying: what opens when, one full screen a round, choices, seeds, pests.
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import type { Page } from "@playwright/test";
import { app, expect, open, phase, startRound, student, test, toBreak } from "./app";

const tabs = (page: Page) => page.getByRole("navigation").getByRole("button").evaluateAll((all) => all.map((b) => b.getAttribute("aria-label")!.split(",")[0]));
const goTo = (page: Page, tab: string) => page.getByRole("navigation").getByRole("button", { name: new RegExp(`^${tab}\\b`) }).click();
const finish = (page: Page) => app(page, ({ run }) => run.devFinish());

/** A brand new user with a gardener and a daisy in the ground. */
async function newUser(page: Page) {
  await open(page);
  await page.getByRole("button", { name: /Hi, Shrubert/ }).click();
  await page.getByRole("button", { name: "That's me" }).click();
  await page.getByRole("button", { name: "No camera" }).click();
  await page.getByRole("button", { name: "No, keep it closed" }).click();
  await page.getByRole("button", { name: "Look around first" }).click();
}

test("a new user has three tabs and no pest in the first rounds", async ({ page }) => {
  await newUser(page);
  expect(await tabs(page)).toEqual(["Home", "Garden", "Settings"]);
  for (let i = 0; i < 3; i++) {
    await startRound(page);
    await toBreak(page);
    await page.getByRole("button", { name: "Finish" }).click();
  }
  expect(await tabs(page)).toEqual(["Home", "Garden", "Settings"]);
  expect(await app(page, ({ store }) => store.game.pest)).toBeNull();
});

test("the first pest's trowel goes straight into your hand, and Gardener opens", async ({ page }) => {
  await newUser(page);
  await app(page, ({ store }) => { store.devChoice("devRaider"); store.devRounds([{ grade: "good", minutes: 25 }]); });
  expect(await tabs(page)).not.toContain("Gardener");
  await startRound(page);
  await finish(page);
  await page.getByRole("button", { name: /^Open the/ }).click({ timeout: 15_000 });
  await expect(page.getByText(/Already in your hand/)).toBeVisible();
  await page.getByRole("button", { name: "Carry on" }).click();
  await expect.poll(() => phase(page)).toBe("break");
  await page.getByRole("button", { name: "Finish" }).click();
  await goTo(page, "Gardener");
  await expect(page.getByText("Uncommon copper trowel").first()).toBeVisible();
  expect(await app(page, ({ store }) => store.game.items.find((i: any) => i.id === store.game.equipped.tool).rarity)).toBe("uncommon");
});

test("an ability is one of two, and swapping it is free from tomorrow", async ({ page }) => {
  await open(page, student(42));
  await startRound(page);
  await finish(page);
  await goToBreakOr(page, "Decide later");
  await page.getByRole("button", { name: "Finish" }).click();
  await goTo(page, "Gardener");
  await page.getByRole("tab", { name: /Abilities/ }).click();
  const before = await app(page, ({ store }) => store.game.nectar as number);
  await page.getByRole("button", { name: /^Pick Busy Bee/ }).click();
  await expect(page.getByText("Busy Bee is yours, from your next round.")).toBeVisible();
  expect(await app(page, ({ store }) => store.game.nectar)).toBe(before - 20);
  await page.getByRole("button", { name: /^Swap to Double Swing/ }).click();
  await expect(page.getByText("Double Swing starts tomorrow.")).toBeVisible();
  await expect(page.getByText("On until tomorrow")).toBeVisible();
  expect(await app(page, ({ store }) => store.game.nectar)).toBe(before - 20);
});

/** On to the break, going past a full screen by the button named. */
async function goToBreakOr(page: Page, name: string) {
  for (let i = 0; i < 40 && (await phase(page)) !== "break"; i++) {
    const b = page.getByRole("button", { name, exact: true });
    if (await b.isVisible()) await b.click({ timeout: 1000 }).catch(() => {});
    else await page.keyboard.press("Space");
    await page.waitForTimeout(250);
  }
  expect(await phase(page)).toBe("break");
}

test("a bloom offers three seeds, and one tap plants yours", async ({ page }) => {
  await open(page, student(3));
  await app(page, ({ store }) => { for (let i = 0; i < 12 && store.game.growing.need - store.game.growing.grown > 30; i++) store.devRounds([{ grade: "good", minutes: 10 }]); });
  const plants = await app(page, ({ store }) => store.game.garden.length as number);
  await startRound(page);
  await finish(page);
  await expect(page.getByText("What grows next?")).toBeVisible({ timeout: 15_000 });
  const seeds = page.locator(".moment").getByRole("button").filter({ hasText: /about \d+ rounds?/ });
  await expect(seeds).toHaveCount(3);
  const quick = seeds.filter({ hasText: "Quick" });
  const other = (await quick.count()) ? quick : seeds.filter({ hasText: "Slow" });
  const name = await other.locator("b").first().textContent();
  await other.click();
  await expect.poll(() => phase(page)).toBe("break");
  expect(await app(page, ({ store }) => store.game.garden.length)).toBe(plants + 1);
  await page.getByRole("button", { name: "Finish" }).click();
  await expect(page.locator(".home").getByText(name!, { exact: true }).first()).toBeVisible();
});

test("a pest that moves in is a card on the break, not a screen of its own", async ({ page }) => {
  await open(page, student(3));
  await app(page, ({ store }) => store.devChoice("devRaider"));
  await startRound(page);
  await toBreak(page);
  await expect(page.getByText(/ moved in$/)).toBeVisible();
  await page.getByRole("button", { name: "Details" }).click(); // one side panel at a time
  await expect(page.getByText(/ moved in$/)).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Finish" }).click();
  await expect(page.locator(".home").getByText("Growing slowly")).toBeVisible();
});

test("the moved over card shows once, and opens abilities", async ({ page }) => {
  await open(page, student(20));
  await expect(page.getByRole("heading", { name: "The garden got simpler" })).toBeVisible();
  await page.getByRole("button", { name: "See abilities" }).click();
  await expect(page.getByText("Busy Bee", { exact: true })).toBeVisible();
  await goTo(page, "Home");
  await expect(page.getByRole("heading", { name: "The garden got simpler" })).toHaveCount(0);
});

test("the map leads to a boss that comes by itself", async ({ page }) => {
  await open(page, student(42));
  await goTo(page, "Map");
  await expect(page.getByText("Your map", { exact: true })).toBeVisible();
  await expect(page.getByText(/You are here/)).toBeVisible();
  await expect(page.getByRole("button", { name: /challenge/i })).toHaveCount(0);
});

test("the map is one Tab stop, arrows walk the regions, and it counts them one way", async ({ page }) => {
  await open(page, student(42));
  await goTo(page, "Map");
  const regions = page.getByRole("group", { name: "Map of the garden lands" }).getByRole("button"), panel = page.getByRole("complementary", { name: "Region details" });
  await expect(regions).toHaveCount(8);
  expect(await regions.evaluateAll((all) => all.filter((x) => (x as unknown as SVGElement).tabIndex === 0).length)).toBe(1);
  await regions.first().click();
  await expect(panel.getByText("Region 1 of 8")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(panel.getByRole("heading", { name: "Orchard" })).toBeVisible();
  await expect(panel.getByRole("list").first().getByRole("listitem")).toHaveCount(12);
  // far past the last region there's a ninth place on the map, and it has a name instead of a number
  await app(page, ({ store }) => { for (let i = 0; i < 60 && store.game.region < 10; i++) store.devRounds(Array.from({ length: 12 }, () => ({ grade: "clean", minutes: 50 }))); });
  await expect(regions).toHaveCount(9);
  await expect(panel.getByRole("heading", { name: /^Wild lands \d+$/ })).toBeVisible();
  await expect(panel.getByText(/Region \d|of 8/)).toHaveCount(0);
  await expect(regions.filter({ hasText: "Mountain Greenhouse" })).toHaveCount(1);
});

test("the banner for a new region never covers that region", async ({ page }) => {
  await open(page, student(42));
  await goTo(page, "Map");
  const banner = page.getByRole("status").filter({ hasText: "The way to" });
  for (const region of [3, 4, 7, 9]) { // the bottom row, the first and last of the top row, and the wild lands above them
    // both are measured in the page as soon as the banner is drawn: it leaves again after a few seconds, which a slow machine can miss
    const [b, r] = await page.evaluate((to) => new Promise<[DOMRect, DOMRect]>((done, fail) => {
      const store = (window as any).__store, t = setTimeout(() => fail(new Error(`no banner for region ${to}`)), 8000);
      const seen = new MutationObserver(() => {
        const banner = [...document.querySelectorAll("[role=status]")].find((x) => x.textContent!.includes("The way to")), here = document.querySelector('[role=button][aria-label$=", you are here"]');
        if (!banner || !here) return;
        for (const a of banner.getAnimations()) a.finish(); // where it comes to rest, not where it slides in from
        clearTimeout(t); seen.disconnect(); done([banner.getBoundingClientRect().toJSON(), here.getBoundingClientRect().toJSON()]);
      });
      seen.observe(document.body, { childList: true, subtree: true });
      for (let i = 0; i < 400 && store.game.region < to; i++) store.devRounds([{ grade: "clean", minutes: 50 }]);
    }), region);
    expect(b.width * r.width).toBeGreaterThan(0);
    expect(b.x < r.x + r.width && r.x < b.x + b.width && b.y < r.y + r.height && r.y < b.y + b.height, `region ${region}`).toBe(false);
    await app(page, ({ store }) => store.markSeen(`map:${store.game.region}`)); // seen, as it is after a few seconds
    await expect(banner).toBeHidden(); // so the next one measured is the next region's
  }
});

test("Ascending asks twice, starts the level again and keeps both sides of a choice", async ({ page }) => {
  await open(page, student(42));
  await app(page, ({ store }) => {
    for (let i = 0; i < 60 && !(store.game.ascendReady && !store.game.pest); i++) {
      if (store.game.choice?.ready) store.choose("pick", { pair: store.game.choice.pair, side: "a" });
      store.devRounds(Array.from({ length: 12 }, () => ({ grade: "clean", minutes: 50 })));
    }
  });
  await goTo(page, "Map");
  await page.getByRole("button", { name: "See how it works" }).click();
  await expect(page.getByRole("button", { name: "Ascend", exact: true })).toBeDisabled();
  await page.getByRole("radio", { name: /Busy Bee and Double Swing/ }).click();
  await page.getByRole("button", { name: "Ascend", exact: true }).click();
  await page.getByRole("button", { name: "Yes, Ascend" }).click();
  expect(await app(page, ({ store }) => [store.game.level, store.game.ascensions, store.game.kept])).toEqual([1, 1, [0]]);
});

for (const [width, height] of [[720, 560], [1180, 800], [1280, 800], [1920, 1080]]) {
  test(`every ability price is readable at ${width} x ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page, student(42));
    await goTo(page, "Gardener");
    await page.getByRole("tab", { name: /Abilities/ }).click();
    await page.waitForTimeout(700); // the panels rise in
    const m = await page.evaluate(() => {
      const seen = (e: Element) => { const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!t && (e.contains(t) || t.contains(e)); };
      const box = (s: string) => document.querySelector(s)!.getBoundingClientRect();
      const prices = [...document.querySelectorAll(".pairs .price, .pairs .cost")];
      return { prices: prices.length, hidden: prices.filter((e) => !seen(e)).length, gap: box(".page header .seg").left - box("nav.nav").right, clear: box("nav.nav").left - box(".page header .lv").right };
    });
    expect(m.prices).toBeGreaterThanOrEqual(6);
    expect(m.hidden).toBe(0);
    expect(m.gap).toBeGreaterThan(0);
    expect(m.clear).toBeGreaterThan(0);
  });
}

// real shapes of 0.4.19 saves: opening one in the app keeps everything you had
test.describe("old saves", () => {
  test.use({ timezoneId: "UTC" }); // where they were made, so their study days fall on the same dates
  const at = (f: string) => new URL(`../src/game/__tests__/saves/${f}`, import.meta.url);
  const shown: Record<string, { now: number; level: number; plants: number; items: number; nectar: number; region: number; total: number }> = JSON.parse(readFileSync(at("expected.json"), "utf8"));
  for (const [name, was] of Object.entries(shown)) {
    test(`${name}: opens with everything still there`, async ({ page }) => {
      await page.clock.install({ time: was.now });
      await open(page, JSON.parse(gunzipSync(readFileSync(at(`${name}.json.gz`))).toString()));
      const g = await app(page, ({ store: { game: g } }) => ({ level: g.level, items: g.items.length, region: g.region, total: Math.round(g.totalMin), plants: g.garden.length as number, nectar: g.nectar as number, back: g.moved?.nectar ?? 0 }));
      expect(g).toMatchObject({ level: was.level, items: was.items, region: was.region, total: Math.round(was.total) });
      expect(g.plants).toBeGreaterThanOrEqual(was.plants); // growth a pest had stopped can finish one
      expect(g.nectar).toBeCloseTo(was.nectar + g.back, 0);
      await goTo(page, "Garden");
      await expect(page.getByText(new RegExp(`^${g.plants} plants?`)).first()).toBeVisible();
    });
  }
});

test("a first short round counts as a day of study", async ({ page }) => {
  const save = student(1);
  const at = Date.now() - 20 * 60_000;
  await open(page, { ...save, rounds: [{ id: "r1", start: at, end: at + 10 * 60_000, planned: 10, focused: 10, subject: "Maths", camera: false, ended: "done", deductions: [] }] });
  await expect(page.locator(".home .left").getByText("10 min", { exact: true })).toBeVisible();
});

test("each piece of gear says its rarity once", async ({ page }) => {
  await open(page, student(200));
  await goTo(page, "Gardener");
  const rows = await page.locator("button.item").allInnerTexts();
  expect(rows.length).toBeGreaterThan(1);
  for (const r of rows) for (const word of ["Uncommon", "Rare", "Heirloom"]) expect(r.match(new RegExp(word, "gi"))?.length ?? 0, r).toBeLessThan(2);
});

test("the seed book marks only what's really new", async ({ page }) => {
  await open(page, student(42));
  // daisies grown weeks ago aren't news, though this computer has never opened the book
  await goTo(page, "Garden");
  await page.getByRole("button", { name: /^Seed book/ }).click();
  await expect(page.getByRole("button", { name: /^Daisy: / })).toBeVisible();
  const lately = await app(page, ({ store }) => {
    const first = new Map<string, number>();
    for (const p of store.game.garden) if (!first.has(p.colour)) first.set(p.colour, p.finished);
    return [...first.values()].filter((t) => t > store.now - 86_400_000).length;
  });
  expect(await page.locator(".book .stamp").count()).toBeLessThanOrEqual(lately);
});
