import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";

/** Has the server delete what games told us happened while this person played. Whether nothing is left: a signed-out person has nothing there. */
export async function forgetEvents(signedIn: boolean): Promise<boolean> {
  try {
    // It goes on when the page closes.
    const { status } = await fetch("/api/me/events", { method: "DELETE", keepalive: true, signal: AbortSignal.timeout(WAIT_BUDGET_MS) });
    return status === 204 || (status === 401 && !signedIn);
  } catch {
    return false;
  }
}
