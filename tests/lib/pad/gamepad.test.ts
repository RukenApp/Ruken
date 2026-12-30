import { padConnected } from "../../../src/lib/pad/pad-focus.ts";
import { describe, expect, it } from "bun:test";
import {
  MENU_HOLD_MS,
  REPEAT_AFTER_MS,
  REPEAT_EVERY_MS,
  pressesAt,
  type PadMemory,
  type PadPress,
  type PadReading,
} from "../../../src/lib/pad/gamepad.ts";

/** A pad in the standard layout with these buttons held and the left stick at `stick`. */
function pad(held: number[] = [], stick: [number, number] = [0, 0]): PadReading {
  return {
    buttons: Array.from({ length: 17 }, (_, index) => ({ pressed: held.includes(index) })),
    axes: [...stick, 0, 0],
  };
}

/** Holds `reading` from 0 ms to `until`, looking every 16 ms as a screen's frames do, and lists what counted. */
function hold(reading: PadReading, until: number): { at: number; press: PadPress }[] {
  let memory: PadMemory = {};
  let view: number | null = null;
  const counted: { at: number; press: PadPress }[] = [];
  for (let at = 0; at <= until; at += 16) {
    const read = pressesAt([reading], memory, view, at);
    memory = read.memory;
    view = read.viewSince;
    for (const press of read.presses) counted.push({ at, press });
  }
  return counted;
}

describe("pressesAt", () => {
  it.each([
    [0, "press"],
    [1, "back"],
    [4, "tabBack"],
    [5, "tabNext"],
    [12, "up"],
    [13, "down"],
    [14, "left"],
    [15, "right"],
    // Intended differences from V1 (spec criterion 6): the middle button opens the gamepad help card (owner
    // 2026-12-06 00:28 UTC) and the back triggers step along the menu bar (00:34 UTC).
    [16, "help"],
    [6, "menuBack"],
    [7, "menuNext"],
    // X and Menu answer only the gamepad keyboard (join.html `.pk-hints`): delete a letter, and Done.
    [2, "erase"],
    [9, "done"],
  ] as const)("button %i counts as %j once when it goes down", (button, press) => {
    const counted = hold(pad([button]), 200);
    expect(counted).toEqual([{ at: 0, press }]);
  });

  it("does not count a button again while it stays down", () => {
    expect(hold(pad([0]), 3000)).toHaveLength(1);
  });

  it("repeats a held direction after a pause, then steadily, like a held key", () => {
    const times = hold(pad([13]), 1000).map(one => one.at);
    expect(times[0]).toBe(0);
    expect(times[1]).toBeGreaterThanOrEqual(REPEAT_AFTER_MS);
    expect(times[1]).toBeLessThan(REPEAT_AFTER_MS + 16);
    for (let i = 2; i < times.length; i++) {
      const gap = (times[i] ?? 0) - (times[i - 1] ?? 0);
      expect(gap).toBeGreaterThanOrEqual(REPEAT_EVERY_MS);
      expect(gap).toBeLessThan(REPEAT_EVERY_MS + 16);
    }
  });

  it.each([
    [[0, -0.9], "up"],
    [[0, 0.9], "down"],
    [[-0.9, 0], "left"],
    [[0.9, 0], "right"],
  ] as const)("the left stick pushed to %j counts as %j", (stick, press) => {
    expect(hold(pad([], [stick[0], stick[1]]), 0)).toEqual([{ at: 0, press }]);
  });

  it.each([
    [-0.9, "scrollUp"],
    [0.9, "scrollDown"],
  ] as const)(
    "the right stick pushed to %j counts as %j, and keeps counting while held (owner 2026-12-06 14:33 UTC)",
    (y, press) => {
      const reading: PadReading = { buttons: pad().buttons, axes: [0, 0, 0, y] };
      const counted = hold(reading, 1000);
      expect(counted[0]).toEqual({ at: 0, press });
      expect(counted.length).toBeGreaterThan(2);
      expect(counted.every(one => one.press === press)).toBe(true);
    },
  );

  it("leaves a stick that leans less than half way alone", () => {
    expect(hold(pad([], [0.4, -0.4]), 1000)).toEqual([]);
  });

  it("counts View as the menu bar when it goes down (owner 2026-12-06 00:28 UTC), and as the menu over a game once held for a second, each once", () => {
    const counted = hold(pad([8]), 3000);
    expect(counted).toHaveLength(2);
    expect(counted[0]).toEqual({ at: 0, press: "menuBar" });
    expect(counted[1]?.press).toBe("menu");
    expect(counted[1]?.at).toBeGreaterThanOrEqual(MENU_HOLD_MS);
  });

  it("forgets a short press of View as the menu over a game", () => {
    let memory: PadMemory = {};
    let view: number | null = null;
    for (const [at, reading, presses] of [
      [0, pad([8]), ["menuBar"]],
      [500, pad(), []],
      [600, pad([8]), ["menuBar"]],
      [1200, pad([8]), []],
    ] as const) {
      const read = pressesAt([reading], memory, view, at);
      memory = read.memory;
      view = read.viewSince;
      expect(read.presses).toEqual([...presses]);
    }
  });

  it("counts two pads as one", () => {
    const read = pressesAt([pad([0]), pad([1])], {}, null, 0);
    expect(read.presses.sort()).toEqual(["back", "press"]);
  });
});

it("handles a browser without the gamepad API", () => {
  expect(padConnected()).toBe(false);
});
