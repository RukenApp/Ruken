import { afterEach, beforeEach, expect, jest, test } from "bun:test";
import { CLICK_MS, createRest, MOVES_MS, REST_MS } from "../../../src/features/play/rest.ts";

let at = 0;
const pass = (ms: number) => {
  at += ms;
  jest.advanceTimersByTime(ms);
};
/** A card that has just opened. */
const opened = () => {
  const heard: boolean[] = [],
    rest = createRest(
      next => heard.push(next),
      () => at,
    );
  rest.open();
  return { rest, isResting: () => heard.at(-1) };
};
beforeEach(() => {
  at = 0;
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
});

test("no press counts until a second has passed in which nobody did anything", () => {
  const { rest, isResting } = opened();
  pass(REST_MS - 1);
  expect(rest.counts(1)).toBe(false);
  pass(REST_MS - 1);
  expect(isResting()).toBe(true);
  pass(1);
  expect(isResting()).toBe(false);
  expect(rest.counts(1)).toBe(true);
  expect(rest.counts(0)).toBe(true);
});

test("a key, a finger and a held stick start that second again, but Escape doesn't", () => {
  for (const [event, again] of [
    [{ type: "keydown", key: "ArrowDown" }, true],
    [{ type: "pointerdown", buttons: 1 }, true],
    [{ type: "touchmove" }, true],
    [{ type: "keydown", key: "Escape" }, false],
  ] as const) {
    const { rest, isResting } = opened();
    pass(REST_MS - 1);
    rest.steer(event);
    pass(1);
    expect(isResting(), JSON.stringify(event)).toBe(again);
  }
});

test("a mouse that only moves counts as steering for three seconds, and a held one always", () => {
  const { rest, isResting } = opened();
  for (let waited = 0; waited < MOVES_MS; waited += 500) {
    pass(500);
    rest.steer({ type: "pointermove", buttons: 0 });
  }
  pass(500);
  rest.steer({ type: "pointermove", buttons: 0 });
  pass(500);
  expect(isResting()).toBe(false);
  rest.hold();
  pass(500);
  rest.steer({ type: "pointermove", buttons: 1 });
  pass(500);
  expect(isResting()).toBe(true);
});

test("letting go of a finger that went down too early presses nothing, and the next press counts", () => {
  const { rest } = opened();
  rest.down(1);
  pass(REST_MS);
  rest.up(1);
  expect(rest.counts(1)).toBe(false);
  expect(rest.counts(1)).toBe(true);
});

test("a key counts while a finger that came too early is still down", () => {
  const { rest } = opened();
  rest.down(1);
  pass(REST_MS);
  expect(rest.counts(0)).toBe(true);
  expect(rest.counts(1)).toBe(false);
});

test("a finger whose click never comes is forgotten", () => {
  const { rest } = opened();
  rest.down(1);
  pass(REST_MS);
  rest.up(1);
  pass(CLICK_MS);
  expect(rest.counts(1)).toBe(true);
});

test("once the card has gone every press counts, and nothing rests again by itself", () => {
  const { rest, isResting } = opened();
  rest.down(1);
  rest.end();
  expect(isResting()).toBe(false);
  expect(rest.counts(1)).toBe(true);
  pass(REST_MS);
  expect(isResting()).toBe(false);
});
