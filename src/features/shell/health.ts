// /health's answer (spec slice 1, criterion 2), read by the deploy and the uptime check: ok once the database answers
// a SELECT 1, failed with 503 when it refuses or gives no answer within the one wait budget.
import { realClock, WAIT_BUDGET_MS, type Clock } from "../../lib/machines/budget.ts";

export interface Health {
  status: 200 | 503;
  body: { ok: boolean; db: "ok" | "failed" };
}

export async function healthOf(askDatabase: () => Promise<unknown>, clock: Clock = realClock): Promise<Health> {
  let timer: unknown;
  const late = new Promise<never>((_, fail) => {
    timer = clock.setTimeout(() => fail(new Error("The database gave no answer.")), WAIT_BUDGET_MS);
  });
  try {
    await Promise.race([askDatabase(), late]);
    return { status: 200, body: { ok: true, db: "ok" } };
  } catch {
    return { status: 503, body: { ok: false, db: "failed" } };
  } finally {
    clock.clearTimeout(timer);
  }
}
