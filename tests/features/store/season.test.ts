import { expect, it } from "bun:test";
import { lastSeasonDay } from "../../../src/features/store/season.ts";

it("lets a season end 365 days on at most, over a leap day too", () => {
  expect(["2026-12-23", "2027-03-01", "2027-12-31"].map(lastSeasonDay)).toEqual([
    "2027-12-23",
    "2028-02-29",
    "2028-12-30",
  ]);
});
