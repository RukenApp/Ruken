import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
import { send } from "../actions/actions.browser.ts";
import type { LabelKind, PostKind } from "./views.ts";

/**
 * Locks a post, a name, a line or a link that could harm a child, as it read when it was opened. `gone` is one that changed since, that was deleted, that the Owner
 * has already, or that somebody else decides on.
 */
export async function lockPost(post: { kind: PostKind | LabelKind; id: string; version: string }, room: "held" | "reports"): Promise<"locked" | "gone" | "limited" | "failed"> {
  const { kind, id, version } = post;
  try {
    const { ok, status } = await send("/api/staff/child-safety", { method: "POST", body: { kind, id, version, room } },
      ((url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(WAIT_BUDGET_MS) })) as typeof fetch);
    return ok ? "locked" : status === 404 || status === 409 ? "gone" : status === 429 ? "limited" : "failed";
  } catch { return "failed"; }
}
