import { expect, it } from "bun:test";
import { EXTRA_PRICES, takeHome } from "../../../src/features/store/take-home.ts";

it("gives the twelve prices the approved picture draws, each with what the maker gets", () => {
  expect(EXTRA_PRICES.map(cents => [cents, takeHome(cents)])).toEqual([
    [99, 46],
    [199, 114],
    [299, 182],
    [399, 250],
    [499, 318],
    [699, 454],
    [999, 658],
    [1499, 998],
    [1999, 1338],
    [2499, 1678],
    [2999, 2018],
    [3999, 2698],
  ]);
});
