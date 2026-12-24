import { systemClock, type Clock } from "../../lib/clock.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { moneyOn, takingsOf } from "./adapters.ts";
import { postPayments, postRefunds, type Counted, type MoneyDay } from "./store/incoming.ts";

/** What /jobs/money does each day, in this order. A refund waits for its payment, so payments are first. */
const STEPS: Record<string, (day: MoneyDay) => Promise<Counted>> = { payments: postPayments, refunds: postRefunds };

/** Each step runs on its own: one that fails is named in `failed`, and the next still runs. While money is off, nothing is asked at all. */
export async function runMoneyDay(root: Pick<AppRoot, "auth">, clock: Clock = systemClock) {
  if (!moneyOn(root)) return { idle: true as const };
  const day: MoneyDay = { takings: takingsOf(root), now: new Date(clock.epochMs()) };
  const did: Record<string, Counted> = {}, failed: string[] = [];
  for (const [name, step] of Object.entries(STEPS)) {
    try {
      const counted = did[name] = await step(day);
      if (counted.failed) failed.push(name);
    } catch (error) {
      console.error(`The money job's ${name} stopped: ${error instanceof Error ? error.name : "unknown"}`);
      failed.push(name);
    }
  }
  return { did, failed };
}
