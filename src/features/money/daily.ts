import { systemClock, type Clock } from "../../lib/clock.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { moneyOn, takingsOf } from "./adapters.ts";
import type { Takings } from "./ports.ts";
import { NoAnswer, postPayments, postRefunds, releaseLater, type Counted, type MoneyDay } from "./store/incoming.ts";
import { closeMonths } from "./store/months.ts";
import { rollUpPlay } from "./store/play-days.ts";

/**
 * What /jobs/money does each day, in this order, and the minute of the run after which a step begins nothing more. A refund waits for
 * its payment, so payments are first, and they leave refunds time of their own. The last three ask no provider, so they get their turn
 * also when it is slow, and a month closes when all that was known of it is posted. Cloudflare gives this job and the purge after it
 * 15 minutes together, so nothing begins after 8.
 */
const STEPS: readonly (readonly [name: string, step: (day: MoneyDay) => Promise<Counted>, until: number])[] = [
  ["payments", postPayments, 4], ["refunds", postRefunds, 6], ["later", releaseLater, 8], ["play", rollUpPlay, 8], ["months", closeMonths, 8],
];

/** How long the provider gets for one answer. This only stops waiting: a real adapter must cancel its own call by then, or the call keeps its connection. */
const CALL_MS = 20_000;
async function within<T>(answer: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new NoAnswer()), ms); });
  try {
    return await Promise.race([answer, late]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Each step runs on its own: one that fails, finds something that doesn't fit the books or leaves something for the next day is named
 * in `failed`, and the next still runs. While money is off, nothing is asked at all.
 */
export async function runMoneyDay(root: Pick<AppRoot, "auth">, clock: Clock = systemClock, takings: Takings = takingsOf(root), callMs = CALL_MS) {
  if (!moneyOn(root)) return { idle: true as const };
  const began = clock.epochMs(), now = new Date(began);
  const asked: Takings = { ...takings, costs: payment => within(takings.costs(payment), callMs) };
  const did: Record<string, Counted> = {}, failed: string[] = [], answered = new Set<string>();
  for (const [name, step, until] of STEPS) {
    try {
      const counted = did[name] = await step({ takings: asked, now, answered, hasTime: () => clock.epochMs() - began < until * 60_000 });
      if (counted.left) console.error(`The money job's ${name} left ${counted.left} for the next day`);
      if (counted.failed || counted.odd.length || counted.left) failed.push(name);
    } catch (error) {
      console.error(`The money job's ${name} stopped: ${error instanceof Error ? error.name : "unknown"}`);
      failed.push(name);
    }
  }
  return { did, failed };
}
