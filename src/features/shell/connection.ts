// The shell's connection (spec slice 1, edge case "slow or failed network"): on, or off with the No connection card.
// It goes off when the browser says the network has gone or a fetch fails; Try again asks the app once, and only an
// answer brings it back on, so the card never claims a connection it has not seen. A try that finds nothing, or no
// answer within the wait budget, says Still no connection.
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
export function startConnection(check: () => Promise<boolean>, clock: Clock = realClock) {
  const machine = connection.create();
  let attempt = 0;

  return {
    get state() {
      return machine.state;
    },
    subscribe: machine.subscribe,
    /** The network has gone, or a fetch failed. */
    lost(): void {
      if (machine.can("lost")) machine.send("lost");
    },
    /** Try again. */
    retry(): void {
      if (!machine.can("retry")) return;
      machine.send("retry");
      const mine = ++attempt;
      const settle = (event: "back" | "failed") => {
        if (mine !== attempt || machine.state !== "trying") return;
        clock.clearTimeout(timer);
        machine.send(event);
      };
      const timer = clock.setTimeout(() => settle("failed"), WAIT_BUDGET_MS);
      check().then(
        (answered) => settle(answered ? "back" : "failed"),
        () => settle("failed"),
      );
    },
  };
}
