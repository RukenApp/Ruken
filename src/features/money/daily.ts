import { systemClock, type Clock } from "../../lib/clock.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { moneyOn, takingsOf } from "./adapters.ts";
import type { Takings } from "./ports.ts";
import { postDisputes } from "./store/disputes.ts";
import { notSettled } from "./store/fixes.ts";
import { postPayments, postRefunds, type Counted, type MoneyDay } from "./store/incoming.ts";

/** What /jobs/money does each day, in this order. A refund and a dispute wait for their payment, so payments are first. */
const STEPS: Record<string, (day: MoneyDay) => Promise<Counted>> = { payments: postPayments, refunds: postRefunds, disputes: postDisputes };

/** Cloudflare gives the money job and the purge after it 15 minutes together, so this one begins nothing after 8. */
const LIMITS = { runMs: 8 * 60_000, callMs: 20_000 };

/** The provider took too long. Nothing is known, so nothing is posted, and it is asked again the next day. */
class NoAnswer extends Error {
  override readonly name = "NoAnswer";
}
export async function within<T>(answer: Promise<T>, ms = LIMITS.callMs): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new NoAnswer()), ms); });
  try {
    return await Promise.race([answer, late]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Each step runs on its own: one that fails, or finds something that doesn't fit the books, is named in `failed`, and the next still
 * runs. While money is off, nothing is asked at all.
 */
export async function runMoneyDay(root: Pick<AppRoot, "auth">, clock: Clock = systemClock, takings: Takings = takingsOf(root), { runMs, callMs } = LIMITS) {
  if (!moneyOn(root)) return { idle: true as const };
  const began = clock.epochMs();
  const day: MoneyDay = {
    takings: {
      ...takings, costs: payment => within(takings.costs(payment), callMs),
      disputes: since => within(takings.disputes(since), callMs), answer: (id, how) => within(takings.answer(id, how), callMs),
    },
    now: new Date(began), hasTime: () => clock.epochMs() - began < runMs,
  };
  const did: Record<string, Counted> = {}, failed: string[] = [];
  for (const [name, step] of Object.entries(STEPS)) {
    try {
      const counted = did[name] = await step(day);
      counted.odd = await notSettled(counted.odd);
      if (counted.failed || counted.odd.length) failed.push(name);
    } catch (error) {
      console.error(`The money job's ${name} stopped: ${error instanceof Error ? error.name : "unknown"}`);
      failed.push(name);
    }
  }
  return { did, failed };
}
