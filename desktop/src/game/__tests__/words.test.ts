import { expect, test } from "vitest";
import { withArticle } from "../view";

test("found things read as a person would say them", () => {
  expect(withArticle("copper trowel")).toBe("a copper trowel");
  expect(withArticle("uncommon oak hoe")).toBe("an uncommon oak hoe");
  expect(withArticle("heirloom watering can")).toBe("an heirloom watering can");
  expect(withArticle("heirloom glass shears")).toBe("heirloom glass shears");
  expect(withArticle("apple blossom")).toBe("an apple blossom");
});
