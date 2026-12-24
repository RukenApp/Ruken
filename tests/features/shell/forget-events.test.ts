import { afterAll, beforeEach, expect, it, spyOn } from "bun:test";
import { forgetEvents, forgetOwed } from "../../../src/features/shell/forget-events.ts";

const before = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
const asked: string[] = [];
let kept = new Map<string, string>(), answer: () => Promise<Response>;
const ends = (status: number) => async () => new Response(null, { status });
const fetched = spyOn(globalThis, "fetch").mockImplementation((async (_: string, { body }: RequestInit) => {
  asked.push(JSON.parse(body as string).whose);
  return answer();
}) as unknown as typeof fetch);
const storage = (value: () => object) => Object.defineProperty(globalThis, "localStorage", { configurable: true, get: value });

beforeEach(() => {
  asked.length = 0;
  kept = new Map();
  answer = ends(204);
  storage(() => ({ getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => kept.set(key, value), removeItem: (key: string) => kept.delete(key) }));
});
afterAll(() => {
  fetched.mockRestore();
  if (before) Object.defineProperty(globalThis, "localStorage", before);
  else Reflect.deleteProperty(globalThis, "localStorage");
});

it("asks again on the next visit until the events are gone, and then no more", async () => {
  await forgetOwed("one");
  expect(asked).toEqual([]);
  for (const [status, how] of [[503, "failed"], [401, "sign-in"]] as const) {
    answer = ends(status);
    expect(await forgetEvents("one")).toBe(how);
  }
  answer = () => Promise.reject(new Error("no connection"));
  expect(await forgetEvents("one")).toBe("failed");
  // It fails once more, and then it works.
  await forgetOwed("one");
  answer = ends(204);
  await forgetOwed("one");
  expect(asked).toHaveLength(5);
  await forgetOwed("one");
  expect(asked).toHaveLength(5);
  expect(kept.size).toBe(0);
});

it("never asks for another account than the one it is owed to", async () => {
  answer = ends(503);
  await forgetEvents("one");
  answer = ends(204);
  await forgetOwed("two");
  await forgetOwed(null);
  expect(await forgetEvents("two")).toBe("gone");
  expect(asked).toEqual(["one", "two"]);
  await forgetOwed("one");
  expect(asked).toEqual(["one", "two", "one"]);
});

it("asks nothing where there is nothing to delete, and once where the browser keeps nothing", async () => {
  expect([await forgetEvents(null), await forgetEvents(undefined), asked]).toEqual(["gone", "gone", []]);
  storage(() => { throw new DOMException("Blocked", "SecurityError"); });
  answer = ends(503);
  expect(await forgetEvents("one")).toBe("failed");
  await forgetOwed("one");
  answer = ends(204);
  expect(await forgetEvents("one")).toBe("gone");
  expect(asked).toEqual(["one", "one"]);
});
