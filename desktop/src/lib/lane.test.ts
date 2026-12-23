import { expect, test } from "vitest";
import { lane } from "./lane";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

test("jobs run one at a time, in order, even when the first is the slowest", async () => {
  const run = lane(), log: string[] = [];
  const job = (name: string, ms: number) => run(async () => { log.push(`${name} starts`); await wait(ms); log.push(`${name} ends`); return name; });
  expect(await Promise.all([job("on", 30), job("off", 0), job("on again", 5)])).toEqual(["on", "off", "on again"]);
  expect(log).toEqual(["on starts", "on ends", "off starts", "off ends", "on again starts", "on again ends"]);
});

test("a job that fails says so, and doesn't hold up the next", async () => {
  const run = lane();
  const bad = run(async () => { throw new Error("no"); });
  const good = run(async () => "yes");
  await expect(bad).rejects.toThrow("no");
  expect(await good).toBe("yes");
});
