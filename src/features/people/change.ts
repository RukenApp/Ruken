import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
import type { LimitKind } from "./ports.ts";

export type Change = { kind: LimitKind; on: boolean };

export async function changeLimit(handle: string, { kind, on }: Change, key: string) {
  const response = await fetch(`/api/people/${handle}/${kind}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", "Idempotency-Key": key },
    body: JSON.stringify({ on }),
    signal: AbortSignal.timeout(WAIT_BUDGET_MS),
  });
  if (!response.ok || (await response.json()).on !== on) throw new Error();
}
