// The machines that run something: Loader's wait budget (spec section 9: no spinner without an end) and Command's
// device-made id and leaving mid-request (spec section 11; spec 2026-12-12 Edge cases). Clocks are injected.
import { describe, expect, it, spyOn } from "bun:test";
import { fakeClock } from "../../support/clock.ts";
import { startLoad } from "../../../src/lib/machines/loader.ts";
import { startCommand } from "../../../src/lib/machines/command.ts";
import { WAIT_BUDGET_MS, waitOrLeave } from "../../../src/lib/machines/budget.ts";

/** A promise a test settles by hand. */
function later<T>() {
  let settle!: (value: T) => void;
  let fail!: (why: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    settle = yes;
    fail = no;
  });
  return { promise, settle, fail };
}

const tick = () => new Promise((done) => setTimeout(done, 0));

describe("startLoad", () => {
  it("is ready when the fetch brings something, and empty when it brings nothing", async () => {
    const clock = fakeClock();
    const some = startLoad(() => Promise.resolve("some"), clock);
    const none = startLoad(() => Promise.resolve("none"), clock);
    await tick();
    expect(some.machine.state).toBe("ready");
    expect(none.machine.state).toBe("empty");
  });

  it("turns a fetch that never answers into failed after the one wait budget, then Try again starts over", async () => {
    const clock = fakeClock();
    const answers = [later<"some" | "none">(), later<"some" | "none">()];
    let call = 0;
    const load = startLoad(() => answers[call++]!.promise, clock);
    clock.advance(WAIT_BUDGET_MS - 1);
    expect(load.machine.state).toBe("loading");
    clock.advance(1);
    expect(load.machine.state).toBe("failed");
    // The late answer to the first try is not believed.
    answers[0]!.settle("some");
    await tick();
    expect(load.machine.state).toBe("failed");
    load.retry();
    expect(load.machine.state).toBe("loading");
    answers[1]!.settle("some");
    await tick();
    expect(load.machine.state).toBe("ready");
  });

  it("turns a fetch that fails into failed at once", async () => {
    const load = startLoad(() => Promise.reject(new Error("no network")), fakeClock());
    await tick();
    expect(load.machine.state).toBe("failed");
  });

  it("stops telling a screen that has gone, and stops its timer", async () => {
    const clock = fakeClock();
    const answer = later<"some" | "none">();
    const load = startLoad(() => answer.promise, clock);
    load.stop();
    answer.settle("some");
    await tick();
    clock.advance(WAIT_BUDGET_MS);
    expect(load.machine.state).toBe("loading");
    expect(clock.waiting()).toBe(0);
  });
});

describe("startCommand", () => {
  it("sends with an id made on the device and is done only on the server's yes", async () => {
    const yes = later<boolean>();
    const sent: string[] = [];
    let n = 0;
    const save = startCommand((id) => (sent.push(id), yes.promise), { newId: () => `id-${++n}` });
    save.tap();
    expect(save.machine.state).toBe("sending");
    await tick();
    expect(save.machine.state).toBe("sending");
    yes.settle(true);
    await tick();
    expect(save.machine.state).toBe("done");
    expect(sent).toEqual(["id-1"]);
  });

  it("keeps the same id when Try again sends a failed save again, so the server never saves it twice", async () => {
    const answers = [later<boolean>(), later<boolean>()];
    const sent: string[] = [];
    let call = 0;
    let n = 0;
    const save = startCommand((id) => (sent.push(id), answers[call++]!.promise), { newId: () => `id-${++n}` });
    save.tap();
    answers[0]!.settle(false);
    await tick();
    expect(save.machine.state).toBe("failed");
    save.retry();
    answers[1]!.settle(true);
    await tick();
    expect(save.machine.state).toBe("done");
    expect(sent).toEqual(["id-1", "id-1"]);
  });

  it("asks to sign in first when signed out, and sends nothing", () => {
    const sent: string[] = [];
    const save = startCommand((id) => (sent.push(id), Promise.resolve(true)), { signedIn: () => false });
    save.tap();
    expect(save.machine.state).toBe("askSignIn");
    expect(sent).toEqual([]);
  });

  it("leaving mid-request: the save still goes to the server, and the gone screen hears neither done nor failed", async () => {
    const yes = later<boolean>();
    const sent: string[] = [];
    const save = startCommand((id) => (sent.push(id), yes.promise), { newId: () => "kept" });
    const seen: string[] = [];
    save.machine.subscribe((state) => seen.push(state));
    save.tap();
    save.leave();
    yes.settle(true);
    await tick();
    expect(sent).toEqual(["kept"]);
    expect(seen).toEqual(["idle", "sending"]);
    expect(save.pendingId).toBe("kept");
  });

  it("turns a save that never answers into failed after the one wait budget, keeps its id, and does not believe a late answer", async () => {
    const clock = fakeClock();
    const answers = [later<boolean>(), later<boolean>()];
    const sent: string[] = [];
    let call = 0;
    const save = startCommand((id) => (sent.push(id), answers[call++]!.promise), { newId: () => "kept", clock });
    save.tap();
    clock.advance(WAIT_BUDGET_MS - 1);
    expect(save.machine.state).toBe("sending");
    clock.advance(1);
    expect(save.machine.state).toBe("failed");
    save.retry();
    answers[0]!.settle(true);
    await tick();
    expect(save.machine.state).toBe("sending");
    answers[1]!.settle(true);
    await tick();
    expect(save.machine.state).toBe("done");
    expect(sent).toEqual(["kept", "kept"]);
    expect(clock.waiting()).toBe(0);
  });

  it("treats a send that throws as failed", async () => {
    const save = startCommand(() => Promise.reject(new Error("offline")));
    save.tap();
    await tick();
    expect(save.machine.state).toBe("failed");
  });
});

describe("waitOrLeave, in a browser without AbortSignal.any", () => {
  /** Makes a signal with that function gone and the budget's own signal in the test's hands. */
  function make(leaving: AbortSignal) {
    const budget = new AbortController();
    const any = Object.getOwnPropertyDescriptor(AbortSignal, "any")!;
    const timeout = spyOn(AbortSignal, "timeout").mockReturnValue(budget.signal);
    Reflect.deleteProperty(AbortSignal, "any");
    try {
      return { signal: waitOrLeave(leaving), budget, waits: timeout.mock.calls };
    } finally {
      Object.defineProperty(AbortSignal, "any", any);
      timeout.mockRestore();
    }
  }

  it("stops when the screen goes", () => {
    const screen = new AbortController(), { signal } = make(screen.signal);
    expect(signal.aborted).toBe(false);
    screen.abort("gone");
    expect(signal).toMatchObject({ aborted: true, reason: "gone" });
  });

  it("stops when the wait budget is over, and says why", () => {
    const { signal, budget, waits } = make(new AbortController().signal);
    expect(waits).toEqual([[WAIT_BUDGET_MS]]);
    budget.abort("late");
    expect(signal).toMatchObject({ aborted: true, reason: "late" });
  });

  it("is already stopped for a screen that has gone", () => {
    expect(make(AbortSignal.abort("gone")).signal).toMatchObject({ aborted: true, reason: "gone" });
  });
});
