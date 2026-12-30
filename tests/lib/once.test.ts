import { expect, it } from "bun:test";
import { once } from "../../src/lib/once.ts";

it("makes nothing until it is asked, and then only once, even when what it made is nothing", () => {
  let made = 0;
  const nothing = once(() => {
    made++;
    return undefined;
  });
  expect(made).toBe(0);
  expect([nothing(), nothing()]).toEqual([undefined, undefined]);
  expect(made).toBe(1);
});

it("tries again after it failed", () => {
  let tries = 0;
  const shaky = once(() => {
    if (!tries++) throw new Error("not yet");
    return "made";
  });
  expect(shaky).toThrow("not yet");
  expect(shaky()).toBe("made");
});
