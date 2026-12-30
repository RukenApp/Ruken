import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";

/** How it went. With `sign-in`, whoever this page was opened for isn't signed in any more. */
export type Forgot = "gone" | "sign-in" | "failed";

/** Whose events a page's no deletes, by the server's `eventsMark`. Nobody's while they are signed out, or while Ruken keeps none. */
type Whose = string | null | undefined;
/** One for each account, so what is owed to one is never asked for another. */
const owed = (whose: string) => "rk_events_owed:" + whose;

/** Asks the browser's own storage. One that keeps nothing asks only once. */
function stored<T>(ask: (storage: Storage) => T): T | undefined {
  try {
    return ask(localStorage);
  } catch {
    return undefined;
  }
}

/**
 * Has the server delete what games told us happened while this person played, up to when they `said` no. Until it has, this
 * browser remembers when that was, and the next visit asks again.
 */
export async function forgetEvents(whose: Whose, said = Date.now()): Promise<Forgot> {
  if (!whose) return "gone";
  stored(storage => storage.setItem(owed(whose), String(said)));
  try {
    // It goes on when the page closes. It says how long ago the no was, because this device's clock can be wrong.
    const { status } = await fetch("/api/me/events", {
      method: "DELETE",
      keepalive: true,
      signal: AbortSignal.timeout(WAIT_BUDGET_MS),
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ whose, ago: Date.now() - said }),
    });
    if (status !== 204) return status === 401 ? "sign-in" : "failed";
  } catch {
    return "failed";
  }
  // A newer no, said in another tab meanwhile, is still owed.
  stored(storage => {
    if (storage.getItem(owed(whose)) === String(said)) storage.removeItem(owed(whose));
  });
  return "gone";
}

/** Asks again for what an earlier visit left undone. It was promised, so a yes said since doesn't call it off, and what that yes allowed stays. */
export async function forgetOwed(whose: Whose) {
  const said = whose && stored(storage => storage.getItem(owed(whose)));
  if (said) await forgetEvents(whose, Number(said));
}
