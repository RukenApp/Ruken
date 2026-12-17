// The shell's connection (spec slice 1, edge case "slow or failed network"): it goes off when the browser says the
// network is gone or a fetch fails, Try again asks the app once, and only an answer brings it back on. A try with no
// answer in the wait budget says Still no connection.
import { describe, expect, it } from "bun:test";
import { WAIT_BUDGET_MS } from "../../../src/lib/machines/budget.ts";
import { connection, startConnection } from "../../../src/features/shell/connection.ts";
import { fakeClock } from "../../support/clock.ts";

const settle = () => new Promise((done) => queueMicrotask(() => done(undefined)));

describe("the connection", () => {
  it("starts on, and goes off when the network goes", () => {
    const watch = startConnection(async () => true);
    expect(watch.state).toBe("on");
    watch.lost();
    expect(watch.state).toBe("off");
  });

  it("comes back on when Try again gets an answer", async () => {
    const watch = startConnection(async () => true);
    watch.lost();
    watch.retry();
    expect(watch.state).toBe("trying");
    await settle();
    await settle();
    expect(watch.state).toBe("on");
  });

  it("says still when Try again gets no answer", async () => {
    const watch = startConnection(async () => false);
    watch.lost();
    watch.retry();
    await settle();
    await settle();
    expect(watch.state).toBe("still");
    watch.retry();
    expect(watch.state).toBe("trying");
  });

  it("says still when a try takes longer than the wait budget, and ignores its late answer", async () => {
    const clock = fakeClock();
    let answer: (yes: boolean) => void = () => {};
    const watch = startConnection(() => new Promise((done) => (answer = done)), clock as never);
    watch.lost();
    watch.retry();
    clock.advance(WAIT_BUDGET_MS);
    expect(watch.state).toBe("still");
    answer(true);
    await settle();
    expect(watch.state).toBe("still");
  });

  it("losing the network again while off changes nothing", () => {
    const watch = startConnection(async () => true);
    watch.lost();
    watch.lost();
    expect(watch.state).toBe("off");
  });

  it("draws only these four states", () => {
    expect(Object.keys(connection.table).sort()).toEqual(["off", "on", "still", "trying"]);
  });
});

it("aborts a retry at the deadline or when the frame leaves", () => {
  for (const leave of [false, true]) {
    const clock = fakeClock();
    const signals: AbortSignal[] = [];
    const watch = startConnection((signal) => {
      signals.push(signal);
      return new Promise(() => {});
    }, clock as never);
    watch.lost();
    watch.retry();
    expect(signals[0]?.aborted).toBe(false);
    if (leave) watch.stop();
    else clock.advance(WAIT_BUDGET_MS);
    expect(signals[0]?.aborted).toBe(true);
    expect(clock.waiting()).toBe(0);
  }
});
