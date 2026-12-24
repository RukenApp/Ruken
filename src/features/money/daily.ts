import { systemClock, type Clock } from "../../lib/clock.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { moneyOn, takingsOf } from "./adapters.ts";
import type { Takings } from "./ports.ts";
import { postPayments, postRefunds, releaseLater, type Counted, type MoneyDay } from "./store/incoming.ts";
import { closeMonths } from "./store/months.ts";
import { rollUpPlay } from "./store/play-days.ts";

type Step = (day: MoneyDay) => Promise<Counted>;
/**
 * What /jobs/money does each day, in this order. A refund waits for its payment, so payments are first. A month closes last, when all
 * that was known of it is posted.
 */
const ASKING: Record<string, Step> = { payments: postPayments, refunds: postRefunds };
const STEPS: Record<string, Step> = { ...ASKING, later: releaseLater, play: rollUpPlay, months: closeMonths };

/**
 * Cloudflare gives the money job and the purge after it 15 minutes together, so this one begins nothing after 8. What asks the
 * provider begins nothing after 5, so that play is still added up when the provider is slow.
 */
const LIMITS = { runMs: 8 * 60_000, askMs: 5 * 60_000, callMs: 20_000 };

/** The provider took too long. Nothing is known, so nothing is posted, and it is asked again the next day. */
class NoAnswer extends Error {
  override readonly name = "NoAnswer";
}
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
 * Each step runs on its own: one that fails, or finds something that doesn't fit the books, is named in `failed`, and the next still
 * runs. While money is off, nothing is asked at all.
 */
export async function runMoneyDay(root: Pick<AppRoot, "auth">, clock: Clock = systemClock, takings: Takings = takingsOf(root), { runMs, askMs, callMs } = LIMITS) {
  if (!moneyOn(root)) return { idle: true as const };
  const began = clock.epochMs();
  const day = { takings: { ...takings, costs: payment => within(takings.costs(payment), callMs) }, now: new Date(began) } satisfies Partial<MoneyDay>;
  const did: Record<string, Counted> = {}, failed: string[] = [];
  for (const [name, step] of Object.entries(STEPS)) {
    try {
      const counted = did[name] = await step({ ...day, hasTime: () => clock.epochMs() - began < (name in ASKING ? askMs : runMs) });
      if (counted.failed || counted.odd.length) failed.push(name);
    } catch (error) {
      console.error(`The money job's ${name} stopped: ${error instanceof Error ? error.name : "unknown"}`);
      failed.push(name);
    }
  }
  return { did, failed };
}
