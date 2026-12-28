import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
import type { NoticeKind } from "./kinds.ts";

export { isSoon, type NoticeChoices, type NoticeKind } from "./kinds.ts";

/** Answers whether it is on now. Throws when it didn't save. */
export async function savePick(kind: NoticeKind, on: boolean): Promise<boolean> {
  const response = await fetch("/api/notices", {
    method: "PUT", headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() }, body: JSON.stringify({ kind, on }),
    signal: AbortSignal.timeout(WAIT_BUDGET_MS),
  });
  if (!response.ok) throw new Error("Not saved");
  return (await response.json()).on;
}
