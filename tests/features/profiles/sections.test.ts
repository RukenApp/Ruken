import { expect, it } from "bun:test";
import { sectionOrder, standing, validSections } from "../../../src/features/profiles/sections.ts";

it("distinguishes standing order from an empty page and rejects duplicate or unknown sections", () => {
  expect(sectionOrder(null, true)).toEqual([...standing]);
  expect(sectionOrder([], true)).toEqual([]);
  expect(sectionOrder(["reviews", "games", "links"], false)).toEqual(["reviews", "links"]);
  expect(validSections([])).toBe(true);
  expect(validSections(standing)).toBe(true);
  for (const invalid of [null, "links", ["games", "games"], ["unknown"], [...standing, "reviews"]])
    expect(validSections(invalid)).toBe(false);
});
