// The shell's connection (spec slice 1, edge case "slow or failed network"): on, or off with the No connection card.
// It goes off when the browser says the network has gone or a fetch fails; Try again asks the app once, and only an
// answer brings it back on, so the card never claims a connection it has not seen. A try that finds nothing, or no
// answer within the wait budget, says Still no connection.
import type { Snippet } from "svelte";
import type { AnalyticsEvent } from "./analytics.ts";
import { define } from "../../lib/machines/machine.ts";
import { realClock, WAIT_BUDGET_MS, type Clock } from "../../lib/machines/budget.ts";

export const connection = define("on", {
  on: { lost: "off" },
  off: { retry: "trying" },
  trying: { back: "on", failed: "still" },
  still: { retry: "trying" },
});

export type ConnectionState = keyof typeof connection.table;

/** Starts watching; `check` asks the app once and says whether any answer came. */
export function startConnection(check: (signal: AbortSignal) => Promise<boolean>, clock: Clock = realClock) {
  const machine = connection.create();
  let cancel: (() => void) | undefined;
  let stopped = false;

  return {
    get state() {
      return machine.state;
    },
    subscribe: machine.subscribe,
    /** The network has gone, or a fetch failed. */
    lost(): void {
      if (!stopped && machine.can("lost")) machine.send("lost");
    },
    stop(): void {
      stopped = true;
      cancel?.();
    },
    /** Try again. */
    retry(): void {
      if (stopped || !machine.can("retry")) return;
      machine.send("retry");
      const controller = new AbortController();
      const settle = (event: "back" | "failed") => {
        if (controller.signal.aborted || machine.state !== "trying") return;
        clock.clearTimeout(timer);
        cancel = undefined;
        machine.send(event);
      };
      const timer = clock.setTimeout(() => {
        settle("failed");
        controller.abort();
      }, WAIT_BUDGET_MS);
      cancel = () => {
        clock.clearTimeout(timer);
        controller.abort();
      };
      check(controller.signal).then(
        answered => settle(answered ? "back" : "failed"),
        () => settle("failed"),
      );
    },
  };
}

export const FRAME = Symbol("frame");
export interface FrameContext {
  readonly now: ConnectionState;
  back(): void;
  retry(): void;
  /** Opens the app's language card. */
  language(): void;
  /** The main menu, for a page that draws its own background to put in its own colours (PageMenu.svelte). */
  readonly menu?: Snippet | undefined;
  /** A page was asked for that Kit doesn't know of yet. No path: whatever was asked for is off. */
  onTheWay(path?: string): void;
  /** That page couldn't be asked for. */
  lost(path: string, again?: () => void): void;
  capture(event: AnalyticsEvent, id: string): void;
}
