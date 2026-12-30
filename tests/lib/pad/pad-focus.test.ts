import { expect, it } from "bun:test";
import { clearing, covered, onScreen } from "../../../src/lib/pad/pad-focus.ts";

it("can reach controls scrolled out of a fixed dialog without treating the dialog as an overlay", () => {
  const rect = (top: number, height: number) => ({ top, bottom: top + height, left: 0, right: 200 });
  const dialog = {
    position: "fixed",
    parentElement: null,
    contains: () => true,
    getBoundingClientRect: () => rect(50, 400),
  };
  const list = {
    parentElement: dialog,
    overflowY: "auto",
    scrollTop: 100,
    scrollHeight: 600,
    clientHeight: 200,
    getBoundingClientRect: () => rect(150, 200),
  };
  const button = (top: number) =>
    ({
      parentElement: list,
      contains: () => false,
      getBoundingClientRect: () => rect(top, 40),
    }) as unknown as Element;
  let hit: object | null = null;
  const globals = {
    innerHeight: 500,
    innerWidth: 320,
    document: { elementFromPoint: () => hit },
    getComputedStyle: (element: object) => ({ overflowX: "visible", overflowY: "visible", ...element }),
  };
  const saved = Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const);
  try {
    for (const [key, value] of Object.entries(globals))
      Object.defineProperty(globalThis, key, { configurable: true, value });
    for (const top of [90, 360]) {
      expect(onScreen(button(top))).toBe(false);
      expect(covered(button(top))).toBe(false);
    }
    hit = dialog;
    expect(onScreen(button(200))).toBe(true);
    expect(clearing(button(360))).toBe(0);
    // The sticky actions are a sibling of the scrolling body.
    hit = {
      position: "sticky",
      parentElement: dialog,
      contains: () => false,
      getBoundingClientRect: () => rect(350, 100),
    };
    expect(onScreen(button(360))).toBe(false);
    expect(clearing(button(360))).toBe(0);
    expect(covered(button(360))).toBe(false);
    hit = { ...dialog, contains: () => false };
    expect(onScreen(button(200))).toBe(false);
    expect(covered(button(200))).toBe(true);
  } finally {
    for (const [key, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
});
