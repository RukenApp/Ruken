import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";

/** How it went. With `sign-in`, whoever this page was opened for isn't signed in any more. */
export type Forgot = "gone" | "sign-in" | "failed";

/** Whose events a page's no deletes, by the server's `eventsMark`. Nobody's while they are signed out, or while Ruken keeps none. */
type Whose = string | null | undefined;
/** One for each account, so what is owed to one is never asked for another. */
const owed = (whose: string) => "rk_events_owed:" + whose;

/** Asks the browser's own storage. One that keeps nothing asks only once. */
function stored<T>(ask: (storage: Storage) => T): T | undefined {
  try { return ask(localStorage); } catch { return undefined; }
}

/**
 * Has the server delete what games told us happened while this person played. Until it has, this browser remembers that it is
 * owed, and the next visit asks again.
 */
export async function forgetEvents(whose: Whose): Promise<Forgot> {
  if (!whose) return "gone";
  stored(storage => storage.setItem(owed(whose), "1"));
  try {
    // It goes on when the page closes.
    const { status } = await fetch("/api/me/events", { method: "DELETE", keepalive: true, signal: AbortSignal.timeout(WAIT_BUDGET_MS),
      headers: { "content-type": "application/json" }, body: JSON.stringify({ whose }) });
    if (status !== 204) return status === 401 ? "sign-in" : "failed";
  } catch {
    return "failed";
  }
  stored(storage => storage.removeItem(owed(whose)));
  return "gone";
}

/** Asks again for what an earlier visit left undone. It was promised, so a yes said since doesn't call it off. */
export async function forgetOwed(whose: Whose) {
  if (whose && stored(storage => storage.getItem(owed(whose)))) await forgetEvents(whose);
}
