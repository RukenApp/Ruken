// Command: anything that saves (components.md section 9; spec section 11, "Command, with an idempotency key").
import { pageQueue } from "./command-queue.ts";
import { define } from "./machine.ts";
import { pressedAs } from "./account.ts";
import { WAIT_BUDGET_MS, realClock, type Clock } from "./budget.ts";

export const command = define("idle", {
  idle: { signedOut: "askSignIn", tap: "sending", queue: "queued" },
  queued: { dispatch: "sending" },
  askSignIn: { close: "idle" },
  sending: { yes: "done", no: "failed" },
  failed: { retry: "sending", queue: "queued" },
  done: { settle: "idle", undo: "undoing" },
  undoing: { yes: "idle", no: "undoFailed" },
  // An undo that did not go through says so with Try again; when its Toast leaves, the save stands.
  undoFailed: { retry: "undoing", settle: "done" },
});

export type CommandState = keyof typeof command.table;

export interface CommandOptions {
  /** Makes the id the server uses to ignore a repeat of the same save. */
  newId?: () => string;
  /** Whether there is an account; a signed-out tap asks to sign in first (the one guard, map README). */
  signedIn?: () => boolean;
  /** The clock the wait budget runs on (tests inject one). */
  clock?: Clock;
  /** How long a save may go unanswered before it is failed (spec section 9: no spinner without an end). */
  budget?: number;
  queue?: typeof pageQueue;
}

/**
 * Runs a save through the Command machine. The id is made once per tap and kept through Try again, so the server
 * never saves it twice. The screen moves to done only on the server's yes, and to failed when no answer comes within
 * the wait budget. After `leave` (the screen has gone) the save still finishes on the server, but nothing is told to
 * the gone screen; `pendingId` keeps the id for its answer.
 */
export function startCommand(send: (id: string) => Promise<boolean>, options: CommandOptions = {}) {
  const machine = command.create();
  const newId = options.newId ?? (() => crypto.randomUUID());
  const clock = options.clock ?? realClock;
  const budget = options.budget ?? WAIT_BUDGET_MS;
  let id: string | null = null;
  let left = false;
  let cancelTimer: (() => void) | undefined;

  function go(event: "tap" | "retry") {
    const mine = id!;
    function run(queued: boolean) {
      return new Promise<void>(resolve => {
        let finished = false;
        const timer = clock.setTimeout(() => answer(false), budget);
        if (!queued) cancelTimer = () => clock.clearTimeout(timer);
        function answer(yes: boolean) {
          if (finished) return;
          finished = true;
          clock.clearTimeout(timer);
          resolve();
          if (!left) machine.send(yes ? "yes" : "no");
        }
        try {
          send(mine).then(answer, () => answer(false));
        } catch {
          answer(false);
        }
      });
    }
    const queued = (options.queue ?? pageQueue).defer(() => {
      if (!left) machine.send("dispatch");
      return run(true);
    });
    machine.send(queued ? "queue" : event);
    if (!queued) void run(false);
  }

  return {
    machine,
    get pendingId() {
      return id;
    },
    tap(): void {
      if (left || !machine.can("tap")) return;
      if (options.signedIn !== undefined && !options.signedIn()) {
        machine.send("signedOut");
        return;
      }
      id = newId();
      pressedAs(id);
      go("tap");
    },
    retry(): void {
      if (left || machine.state !== "failed") return;
      go("retry");
    },
    leave(): void {
      left = true;
      cancelTimer?.();
    },
  };
}
