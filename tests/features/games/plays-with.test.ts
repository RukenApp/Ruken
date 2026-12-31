import { expect, it } from "bun:test";
import { needsPad } from "../../../src/features/games/plays-with.ts";

// Whether someone can control a game with what is in front of them, or needs a gamepad first.

const phone = { mouse: false, pad: false };
const computer = { mouse: true, pad: false };

it("asks for a gamepad on a phone when a game has no touch controls, and on a computer when it has only a gamepad", () => {
  expect(needsPad(["gamepad", "keyboard_mouse"], phone)).toBe(true);
  expect(needsPad(["gamepad"], computer)).toBe(true);
  expect(needsPad(["gamepad"], phone)).toBe(true);
});

it("asks for nothing when they can already play", () => {
  expect(needsPad(["gamepad", "touch"], phone)).toBe(false);
  expect(needsPad(["gamepad", "keyboard_mouse"], computer)).toBe(false);
  expect(needsPad(["gamepad"], { ...phone, pad: true })).toBe(false);
  // A mouse does what a finger does.
  expect(needsPad(["gamepad", "touch"], computer)).toBe(false);
  expect(needsPad(["gamepad", "keyboard_mouse"], { ...phone, mouse: true })).toBe(false);
});

it("asks for nothing when a game doesn't say what it plays with", () => {
  expect(needsPad([], phone)).toBe(false);
});
