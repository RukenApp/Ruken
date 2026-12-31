// The one wait budget (spec section 8): how long anything may load or save before it says it failed and offers Try
// again. Screens and tests read it from here only.
export const WAIT_BUDGET_MS = 10_000;

/** The signal for a request that gives up when the wait budget is over. The time starts now. */
export const waitBudget = () => AbortSignal.timeout(WAIT_BUDGET_MS);

/**
 * The signal for a request that has the wait budget and can also be left: it aborts when `leaving` does, or when the budget
 * is over. `AbortSignal.any` does the same, but the oldest browsers Ruken is built for don't have it (Safari 16.4,
 * Chrome 111, Firefox 114).
 */
export function waitOrLeave(leaving: AbortSignal): AbortSignal {
  const either = new AbortController();
  for (const signal of [leaving, waitBudget()]) {
    const stop = () => {
      either.abort(signal.reason);
    };
    if (signal.aborted) stop();
    else signal.addEventListener("abort", stop, { once: true });
  }
  return either.signal;
}

/**
 * `fetch` that gives up after `ms`. The time starts with each request, not when this is called. Pass it to `send` when an
 * answer can take longer than the wait budget.
 */
export const fetchWithin = (ms: number) =>
  ((url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(ms) })) as typeof fetch;

/** `fetch` that gives up when the wait budget is over: what a screen loads and saves with. */
export const timedFetch = fetchWithin(WAIT_BUDGET_MS);

/** The two clock calls the machines use, so tests can move time by hand. */
export interface Clock {
  setTimeout(run: () => void, ms: number): unknown;
  clearTimeout(id: unknown): void;
}

export const realClock: Clock = {
  setTimeout: (run, ms) => globalThis.setTimeout(run, ms),
  clearTimeout: id => globalThis.clearTimeout(id as ReturnType<typeof setTimeout>),
};
