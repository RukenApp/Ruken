import { expect, it } from "bun:test";
import { heard, typedHandle } from "../../../src/features/money/shares.ts";

it.each([
  ["@PixelFern", "pixelfern"],
  ["  pixelfern ", "pixelfern"],
  ["pixel-fern", "pixel-fern"],
  ["@", ""],
])("reads the address %j as %j", (typed, handle) => {
  expect(typedHandle(typed)).toBe(handle);
});

it("tells only the asker, and the person themselves, of a no", () => {
  expect([heard("yes", true), heard("no", true), heard(null, true)]).toEqual(["yes", "no", "waiting"]);
  expect([heard("yes", false), heard("no", false), heard(null, false)]).toEqual(["yes", "waiting", "waiting"]);
});
