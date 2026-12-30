// Loader: anything that fetches (components.md section 9). The wait budget turns a `loading` that never ends into
// `failed`, so there is no spinner without an end (spec section 9).
import { define } from "./machine.ts";
import { WAIT_BUDGET_MS, realClock, type Clock } from "./budget.ts";

export const loader = define("loading", {
  loading: { loaded: "ready", nothing: "empty", failed: "failed" },
  ready: { more: "loadingMore", end: "end" },
  empty: {},
  failed: { retry: "loading" },
  loadingMore: { loaded: "ready", failed: "moreFailed" },
  moreFailed: { retry: "loadingMore" },
  end: {},
});

export type LoaderState = keyof typeof loader.table;

/** What a fetch found: something to show, or nothing (the list's EmptyState). */
export type Found = "some" | "none";

/**
 * Runs a fetch through the Loader: ready or empty on its answer, failed on an error or when the wait budget runs out.
 * A late answer to a try that already failed is not believed. `stop` is for a screen that has gone.
 */
export function startLoad(fetch: () => Promise<Found>, clock: Clock = realClock, budget = WAIT_BUDGET_MS) {
  const machine = loader.create();
  let attempt = 0;
  let timer: unknown = null;
  let stopped = false;

  function run(): void {
    const mine = ++attempt;
    timer = clock.setTimeout(() => {
      if (mine === attempt && !stopped) machine.send("failed");
    }, budget);
    const settle = (event: "loaded" | "nothing" | "failed") => {
      if (mine !== attempt || stopped || machine.state !== "loading") return;
      clock.clearTimeout(timer);
      machine.send(event);
    };
    fetch().then(
      found => settle(found === "some" ? "loaded" : "nothing"),
      () => settle("failed"),
    );
  }

  run();
  return {
    machine,
    retry(): void {
      machine.send("retry");
      run();
    },
    stop(): void {
      stopped = true;
      clock.clearTimeout(timer);
    },
  };
}
