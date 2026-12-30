import { expect, it } from "bun:test";
import { commandQueue } from "../../../src/lib/machines/command-queue.ts";
import { startCommand } from "../../../src/lib/machines/command.ts";
import { fakeClock } from "../../support/clock.ts";

function network() {
  let connected = false;
  const events = new EventTarget();
  const queue = commandQueue(
    () => connected,
    resume => events.addEventListener("online", resume, { once: true }),
  );
  return {
    queue,
    set(online: boolean) {
      connected = online;
      if (online) events.dispatchEvent(new Event("online"));
    },
  };
}

it("gives each queued tap its full wait budget, drains in order and retries with the original id", async () => {
  const net = network();
  const clock = fakeClock();
  let n = 0;
  const sent: string[] = [];
  const make = () =>
    startCommand(
      id => {
        sent.push(id);
        return sent.length === 1 ? new Promise<boolean>(() => {}) : Promise.resolve(true);
      },
      { queue: net.queue, newId: () => String(++n), clock, budget: 10 },
    );
  const first = make(),
    second = make();
  first.tap();
  first.tap();
  first.retry();
  second.tap();
  clock.advance(100);
  expect(first.machine.state).toBe("queued");
  expect(first.pendingId).toBe("1");
  expect(second.pendingId).toBe("2");
  expect(clock.waiting()).toBe(0);
  net.set(true);
  net.set(true);
  clock.advance(9);
  expect(first.machine.state).toBe("sending");
  expect(sent).toEqual(["1"]);
  net.set(false);
  clock.advance(1);
  await Promise.resolve();
  expect(first.machine.state).toBe("failed");
  first.retry();
  expect(first.machine.state).toBe("queued");
  expect(second.machine.state).toBe("queued");
  net.set(true);
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
  expect(sent).toEqual(["1", "2", "1"]);
  expect(second.machine.state).toBe("done");
  expect(first.machine.state).toBe("done");
  expect(clock.waiting()).toBe(0);
});

it("still delivers a queued tap after leaving, without notifying the old screen or blocking later taps", async () => {
  const net = network();
  const clock = fakeClock();
  const sent: string[] = [];
  const first = startCommand(
    id => {
      sent.push(id);
      throw new Error("offline");
    },
    { queue: net.queue, newId: () => "a", clock },
  );
  const next = startCommand(
    id => {
      sent.push(id);
      return Promise.resolve(true);
    },
    { queue: net.queue, newId: () => "b", clock },
  );
  first.tap();
  first.leave();
  next.tap();
  net.set(true);
  await Promise.resolve();
  await Promise.resolve();
  expect(sent).toEqual(["a", "b"]);
  expect(first.machine.state).toBe("queued");
  expect(next.machine.state).toBe("done");
});
