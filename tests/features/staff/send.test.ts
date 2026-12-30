import { afterAll, beforeAll, expect, it } from "bun:test";
import { PRESSED } from "../../../src/features/staff/rooms/waiting.browser.ts";
import { send } from "../../../src/features/staff/send.ts";

const had = Object.getOwnPropertyDescriptor(globalThis, "window"),
  page = new EventTarget();
beforeAll(() => {
  Object.defineProperty(globalThis, "window", { value: page, configurable: true });
});
afterAll(() => {
  if (had) Object.defineProperty(globalThis, "window", had);
  else Reflect.deleteProperty(globalThis, "window");
});

it("says so when a staff press changed what waits, or somebody else was first, and not when it failed", async () => {
  let said = 0;
  page.addEventListener(PRESSED, () => {
    said++;
  });
  for (const [status, times] of [
    [200, 1],
    [204, 1],
    [409, 1],
    [400, 0],
    [429, 0],
    [503, 0],
  ] as const) {
    said = 0;
    const answer = new Response(null, { status });
    expect(await send("/api/staff/asks", { method: "PUT" }, (async () => answer) as unknown as typeof fetch)).toBe(
      answer,
    );
    expect(said, String(status)).toBe(times);
  }
});
