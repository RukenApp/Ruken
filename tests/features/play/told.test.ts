import { expect, test } from "bun:test";
import { grownFrom, toldWhenReady } from "../../../src/features/play/told.ts";

const rest = { isKit: true, muted: false, owned: null, isPaused: false };

test("the kit always hears whether it is muted, and what this person owns once that was read", () => {
  expect(toldWhenReady(rest)).toEqual([{ type: "ruken:mute", muted: false }]);
  expect(toldWhenReady({ ...rest, owned: [] })).toEqual([
    { type: "ruken:mute", muted: false },
    { type: "ruken:owned", codes: [] },
  ]);
});
test("a game made without the kit hears only what isn't as it began", () => {
  const without = { ...rest, isKit: false, owned: ["moss"] };
  expect(toldWhenReady(without)).toEqual([]);
  expect(toldWhenReady({ ...without, muted: true })).toEqual([{ type: "ruken:mute", muted: true }]);
});
test("a game that is ready behind the menu hears last that it is paused", () => {
  expect(toldWhenReady({ ...rest, owned: ["moss"], isPaused: true }).at(-1)).toEqual({ type: "ruken:pause" });
});
test("the game's screen grows from the picture that was pressed", () => {
  const screen = { width: 400, height: 800 };
  expect(grownFrom({ left: 10, top: 20, width: 100, height: 200 }, screen)).toBe(
    "translate(10px, 20px) scale(0.25, 0.25)",
  );
  expect(grownFrom({ left: 10, top: 20, width: 0, height: 200 }, screen)).toBeUndefined();
});
