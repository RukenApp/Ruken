import { afterEach, beforeEach, expect, jest, setSystemTime, test } from "bun:test";
import { untilOut } from "../../../src/features/games/until-out.ts";

const globals = globalThis as unknown as Record<string, unknown>,
  before = [globals.window, globals.document];
let window: EventTarget, document: EventTarget & { visibilityState: string };
beforeEach(() => {
  window = new EventTarget();
  document = Object.assign(new EventTarget(), { visibilityState: "visible" });
  Object.assign(globals, { window, document });
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
  setSystemTime();
  [globals.window, globals.document] = before;
});

const server = new Date("2027-01-01T17:00:00Z"),
  deadline = new Date("2027-01-01T17:02:30Z");
const settle = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};
function start(device: string, reach = () => Promise.resolve(true)) {
  setSystemTime(new Date(device));
  const said: string[] = [];
  let outs = 0;
  const stop = untilOut({
    deadline,
    server,
    tell: now => said.push(now.toISOString().slice(11, 19)),
    out: () => outs++,
    reach,
  });
  return { said, stop, outs: () => outs };
}

for (const device of ["2027-01-01T17:00:00Z", "2027-01-01T20:00:00Z", "2026-12-30T01:00:00Z"])
  test("counts by the server's clock on a device that says " + device, async () => {
    const { said, stop, outs } = start(device);
    expect(said).toEqual(["17:00:00"]);
    jest.advanceTimersByTime(149_000);
    await settle();
    expect(outs()).toBe(0);
    jest.advanceTimersByTime(1_000);
    await settle();
    expect(said).toEqual(["17:00:00", "17:00:30", "17:01:30", "17:02:30"]);
    expect(outs()).toBe(1);
    stop();
    jest.advanceTimersByTime(600_000);
    await settle();
    expect(outs()).toBe(1);
  });

test("counts from when the page was read, however late the counting starts", () => {
  setSystemTime(new Date("2027-01-01T17:00:40Z"));
  const said: string[] = [];
  untilOut({ deadline, server, read: server.getTime(), tell: now => said.push(now.toISOString().slice(11, 19)) })();
  expect(said).toEqual(["17:00:40"]);
});

test("waits for a lost connection to come back before it reads the page again", async () => {
  let there = false;
  const { stop, outs } = start("2027-01-01T17:00:00Z", () => Promise.resolve(there));
  jest.advanceTimersByTime(150_000);
  await settle();
  jest.advanceTimersByTime(15_000);
  await settle();
  expect(outs()).toBe(0);
  there = true;
  window.dispatchEvent(new Event("online"));
  await settle();
  expect(outs()).toBe(1);
  stop();
});

test("catches up when a phone that slept wakes", async () => {
  const { said, stop, outs } = start("2027-01-01T17:00:00Z");
  setSystemTime(new Date("2027-01-01T18:00:00Z"));
  document.dispatchEvent(new Event("visibilitychange"));
  await settle();
  expect([said.at(-1), outs()]).toEqual(["18:00:00", 1]);
  stop();
});

test("a request that never answers is given up, and left with the page", async () => {
  const real = globalThis.fetch;
  let signal: AbortSignal | null | undefined;
  globalThis.fetch = ((_: string, init?: RequestInit) => {
    signal = init?.signal;
    return new Promise((_, no) => signal?.addEventListener("abort", () => no(new Error("left"))));
  }) as unknown as typeof fetch;
  try {
    let outs = 0;
    setSystemTime(server);
    const stop = untilOut({ deadline: server, server, tell: () => {}, out: () => outs++ });
    expect(signal?.aborted).toBe(false);
    stop();
    await settle();
    expect([signal?.aborted, outs]).toEqual([true, 0]);
  } finally {
    globalThis.fetch = real;
  }
});
