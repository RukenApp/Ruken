import { systemClock, type Clock } from "../../lib/clock.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { moneyOn, payoutsOf, takingsOf } from "./adapters.ts";
import type { Month } from "./calendar.ts";
import type { Down, Payouts, Takings } from "./ports.ts";
import { postDisputes } from "./store/disputes.ts";
import { notSettled } from "./store/fixes.ts";
import {
  countEach,
  NoAnswer,
  postPayments,
  postRefunds,
  releaseLater,
  type Counted,
  type MoneyDay,
} from "./store/incoming.ts";
import { keepLook, payoutsEnded } from "./store/looks.ts";
import { closeMonths, compareMonth, countMoves, hasClosed } from "./store/months.ts";
import { rollUpPlay } from "./store/play-days.ts";
import { alarm } from "../../lib/server/alarm.ts";

type Step = readonly [name: string, step: (day: MoneyDay) => Promise<Counted>, until: number];
/** The ones that post what is new. A month's check begins with them too. */
const POSTS: readonly Step[] = [
  ["payments", postPayments, 4],
  ["refunds", postRefunds, 6],
  ["disputes", postDisputes, 7],
  ["later", releaseLater, 8],
];
/**
 * What /jobs/money does each day, in this order, and the minute of the run after which a step begins nothing more. A refund and a
 * dispute wait for their payment, so payments are first, and each step leaves the next one time of its own. The last three here ask no
 * provider, so they get their turn also when it is slow, and a month closes when all that was known of it is posted. Cloudflare gives
 * this job and the purge after it 15 minutes together, so nothing begins after 8.
 */
const STEPS: readonly Step[] = [...POSTS, ["play", rollUpPlay, 8], ["months", closeMonths, 8]];
/** The steps where a fix settles what doesn't fit for good. A dispute can change after its fix, so `postDisputes()` says itself which are settled. */
const SETTLED = ["payments", "refunds"];

/** How long the provider gets for one answer. This only stops waiting: a real adapter must cancel its own call by then, or the call keeps its connection. */
const CALL_MS = 20_000;
export async function within<T>(answer: Promise<T>, ms = CALL_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new NoAnswer()), ms);
  });
  try {
    return await Promise.race([answer, late]);
  } finally {
    clearTimeout(timer);
  }
}

/** The provider, with so long for each answer. */
const timed = (takings: Takings, ms: number): Takings => ({
  ...takings,
  costs: payment => within(takings.costs(payment), ms),
  report: month => within(takings.report(month), ms),
  disputes: since => within(takings.disputes(since), ms),
  answer: (id, how) => within(takings.answer(id, how), ms),
});

/**
 * Each step runs on its own: one that fails, finds something that doesn't fit the books or leaves something for the next day is named
 * in `failed`, and the next still runs. Only `later` doesn't when `disputes` is named: a payment it would split could have a dispute
 * that isn't written down.
 */
async function runSteps(steps: readonly Step[], day: Omit<MoneyDay, "hasTime">, hasTime: (until: number) => boolean) {
  const did: Record<string, Counted> = {},
    failed: string[] = [];
  for (const [name, step, until] of steps) {
    if (name === "later" && failed.includes("disputes")) continue;
    try {
      const counted = (did[name] = await step({ ...day, hasTime: () => hasTime(until) }));
      if (SETTLED.includes(name)) counted.odd = await notSettled(counted.odd);
      if (counted.left) alarm(`The money job's ${name} left ${counted.left} for the next day`);
      if (counted.failed || counted.odd.length || counted.left) failed.push(name);
    } catch (error) {
      alarm(`The money job's ${name} stopped: ${error instanceof Error ? error.name : "unknown"}`);
      failed.push(name);
    }
  }
  return { did, failed };
}

/**
 * Asks once more about each payout that ended, for as many days as `LOOK_DAYS` says, because a bank can send money back days later and one that failed can turn out to
 * have gone. This is the last step, as nothing in the books waits for it. `posted` counts those that moved.
 */
const lookAtEnded =
  (payouts: Pick<Payouts, "find">, clock: Clock, callMs: number) =>
  async (day: MoneyDay): Promise<Counted> =>
    countEach(day, await payoutsEnded(clock), async ({ id }) => {
      const looked = await keepLook(
        id,
        await within(payouts.find(id), callMs).catch((): Down => ({ down: true })),
        clock,
      );
      if (looked === "down") throw new NoAnswer();
      return looked === "moved" ? "posted" : looked === "odd" ? "number" : "already";
    });

/** The whole job. While money is off, nothing is asked at all. */
export async function runMoneyDay(
  root: Pick<AppRoot, "auth">,
  clock: Clock = systemClock,
  takings: Takings = takingsOf(root),
  callMs = CALL_MS,
  payouts: Pick<Payouts, "find"> = payoutsOf(root),
) {
  if (!moneyOn(root)) return { idle: true as const };
  const began = clock.epochMs(),
    now = new Date(began);
  const { did, failed } = await runSteps(
    [...STEPS, ["payouts", lookAtEnded(payouts, clock, callMs), 8]],
    { takings: timed(takings, callMs), now, answered: new Map(), refundFees: new Map() },
    until => clock.epochMs() - began < until * 60_000,
  );
  // Written out, so that whoever reads the answer may ask for `failed` also when nothing was asked.
  return { did, failed };
}

/** How long a check posts what is new, because someone waits for it. With a payment left by then it can't say anything, and the next one goes on from there. */
const CHECK_MS = 60_000;

/**
 * Posts what is new, asks the provider what it has for a month that has closed, and writes down how that compares with the books.
 * Nothing is written when the provider can't say, also of a single payment. No lock is held while it is asked, so money can move
 * meanwhile. Then what it said is about another moment, and all of it is asked once more. When that happens twice it answers `moved`, and a later press can say.
 */
export async function checkMonth(
  root: Pick<AppRoot, "auth">,
  month: Month,
  byId: string,
  {
    clock = systemClock,
    takings = takingsOf(root),
    payouts = payoutsOf(root),
    callMs = CALL_MS,
  }: { clock?: Clock; takings?: Takings; payouts?: Pick<Payouts, "held">; callMs?: number } = {},
) {
  if (!moneyOn(root)) return { problem: "off" as const };
  if (!(await hasClosed(month))) return { problem: "open" as const };
  const began = clock.epochMs();
  for (let look = 0; look < 2; look++) {
    const day: Omit<MoneyDay, "hasTime"> = {
      takings: timed(takings, callMs),
      now: new Date(clock.epochMs()),
      answered: new Map(),
      refundFees: new Map(),
    };
    await runSteps(POSTS, day, () => clock.epochMs() - began < CHECK_MS);
    const moves = await countMoves();
    const said = await Promise.all([day.takings.report(month), within(payouts.held(), callMs)]).catch(
      (error: unknown) => {
        alarm(`The provider said nothing about a month: ${error instanceof Error ? error.name : "unknown"}`);
        return null;
      },
    );
    if (!said) return { problem: "down" as const };
    const [report, held] = said;
    if (!Array.isArray(report) || "down" in held) return { problem: "down" as const };
    const answer = await compareMonth(month, { report, held }, { ...day, moves }, byId, clock);
    if (answer !== "moved") return answer;
  }
  alarm("A month can't be checked: money moved both times the provider was asked");
  return { problem: "moved" as const };
}
