import { chicagoDayOf, systemClock, type Clock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import type { PayoutState, PayRunState, PayoutWayKind } from "../../../lib/server/generated/prisma/client.ts";
import { addMonths, monthOf, paydayOf, toMonth, type Day, type Month } from "../calendar.ts";
import { lastSaid, mayHaveArrived, movesWritten, type Asked, type Searched, type Written } from "../looks.ts";
import { rulesFor } from "../rules.ts";
import { notArrived } from "./cash-out.ts";
import { closedMonths, monthDue } from "./desk.ts";
import { unexplained } from "./looks.ts";
import { listOf, unsettled, whoIsPaid, type AgreedList, type OnList, type PaydayPerson } from "./payday.ts";

// What the staff's payday page reads. Nothing here writes, and of a bank or a wallet it reads only its kind and its last four.

/** One list of a payday, in cents. `tally` has how many payouts of it stand where, with what was sent of those that were. */
export interface PaydayRun {
  id: string;
  month: Month;
  day: Day;
  state: PayRunState;
  count: number;
  cents: number;
  hash: string;
  why: string | null;
  askId: string;
  byId: string;
  at: Date;
  endedAt: Date | null;
  tally: Partial<Record<PayoutState, { n: number; cents: number }>>;
}
/** Every list, the newest payday first and its newest list first, or only the one that goes with an ask. */
export async function paydayRuns(askId?: string): Promise<PaydayRun[]> {
  const runs = await prisma().payRun.findMany({
    where: { kind: "makers", askId },
    orderBy: [{ period: "desc" }, { createdAt: "desc" }, { id: "desc" }],
  });
  const sums = await prisma().payout.groupBy({
    by: ["runId", "state"],
    where: { runId: { in: runs.map(({ id }) => id) } },
    _count: { _all: true },
    _sum: { sentCents: true },
  });
  return runs.map(
    ({ id, period, startsOn, state, count, totalCents, listHash, why, askId, createdById, createdAt, endedAt }) => ({
      id,
      month: toMonth(period),
      day: startsOn.toISOString().slice(0, 10),
      state,
      count,
      cents: Number(totalCents),
      hash: listHash,
      why,
      askId,
      byId: createdById,
      at: createdAt,
      endedAt,
      tally: Object.fromEntries(
        sums
          .filter(({ runId }) => runId === id)
          .map(({ state, _count, _sum }) => [state, { n: _count._all, cents: _sum.sentCents ?? 0 }]),
      ),
    }),
  );
}

/** One person on a list. `way` is null when it was deleted with their account, and `id` for one that has no payout yet. */
export interface ListedPay {
  id: string | null;
  userId: string;
  cents: number;
  state: PayoutState;
  reason: string | null;
  way: { kind: PayoutWayKind; last4: string } | null;
}
const waysWith = async (ids: readonly string[]) =>
  new Map(
    (
      await prisma().payoutWay.findMany({
        where: { id: { in: [...ids] } },
        select: { id: true, kind: true, last4: true },
      })
    ).map(({ id, ...way }) => [id, way]),
  );
/** Everyone on a list, those who get the most first. What was sent can be less than what was listed. */
export async function payoutsOn(runId: string): Promise<ListedPay[]> {
  const rows = await prisma().payout.findMany({
    where: { runId },
    orderBy: [{ cents: "desc" }, { id: "asc" }],
    select: { id: true, userId: true, cents: true, sentCents: true, state: true, reason: true, wayId: true },
  });
  const ways = await waysWith(rows.map(({ wayId }) => wayId));
  return rows.flatMap(({ id, userId, cents, sentCents, state, reason, wayId }) =>
    userId ? [{ id, userId, cents: sentCents ?? cents, state, reason, way: ways.get(wayId) ?? null }] : [],
  );
}

/** Who a list that was asked for would pay, and how. Things can stand otherwise by now, and a yes is about this. */
export const agreedOn = async (runId: string): Promise<OnList[]> =>
  (
    await prisma().payout.findMany({
      where: { runId },
      orderBy: { id: "asc" },
      select: { userId: true, cents: true, wayId: true },
    })
  ).flatMap(({ userId, cents, wayId }) => (userId ? [{ userId, owedCents: BigInt(cents), wayId }] : []));

/** What a month's payday comes to as things are now: everyone it looks at, the list it would have, and those on that. */
export interface PaydayNow {
  people: PaydayPerson[];
  list: AgreedList;
  listed: ListedPay[];
  heldCents: number;
  leastCents: number;
}
export async function paydayNow(month: Month, clock: Clock = systemClock): Promise<PaydayNow> {
  const people = await whoIsPaid(prisma(), month, clock),
    ways = await waysWith(people.flatMap(({ wayId }) => wayId ?? []));
  const held = await prisma().journalLine.aggregate({
    where: { account: { startsWith: "held:" } },
    _sum: { amount: true },
  });
  return {
    people,
    list: listOf(month, people),
    heldCents: Number(-(held._sum.amount ?? 0n)),
    leastCents: Number(rulesFor(month).leastCents),
    listed: people
      .flatMap(({ userId, owedCents, wayId }): ListedPay[] =>
        wayId
          ? [{ id: null, userId, cents: Number(owedCents), state: "ready", reason: null, way: ways.get(wayId) ?? null }]
          : [],
      )
      .sort((a, b) => b.cents - a.cents),
  };
}

/** The newest final month, whose payday is the one there is, with the day it went final. Null while none is final. `next` is the month that has to be final before the payday after it. */
export async function paydayMonth(
  clock: Clock = systemClock,
): Promise<{ final: { month: Month; day: Day; on: Day | null } | null; next: Month }> {
  const months = await closedMonths(),
    last = months.find(({ state }) => state === "final"),
    now = new Date(clock.epochMs());
  return {
    final: last
      ? { month: last.month, day: paydayOf(last.month), on: last.finalAt && chicagoDayOf(last.finalAt.getTime()) }
      : null,
    next: last
      ? addMonths(last.month, 1)
      : (months.findLast(({ state }) => state === "closed")?.month ?? (await monthDue(now)) ?? monthOf(now.getTime())),
  };
}

/** How long one stays on the page after its written answer was entered. */
const ENTERED_MS = 14 * 864e5;
/** A payout that somebody asks the provider about. `lost`: nobody can explain it now. `can` has each written answer that could be entered for it. `userId` is null for a cash-out by Ruken. */
export interface LostPayout {
  id: string;
  userId: string | null;
  cents: number;
  state: Asked;
  reason: string | null;
  sentAt: Date;
  lost: boolean;
  can: Written[];
}
/** Every payout nobody can explain, those whose written answer was entered in the last 14 days, and `picked`, the oldest first. With `alone` only `picked`. `of` leaves out the others' or Ruken's own. */
export async function lostPayouts(
  { picked, alone, of }: { picked?: string; alone?: boolean; of?: "makers" | "ruken" },
  clock: Clock = systemClock,
): Promise<LostPayout[]> {
  const lost = new Map((await unexplained(clock, alone ? picked : undefined)).map(({ id, odd }) => [id, odd])),
    entered = { what: "written", at: { gte: new Date(clock.epochMs() - ENTERED_MS) } } as const,
    one = picked === undefined ? [] : [{ id: picked }];
  const rows = await prisma().payout.findMany({
    where: {
      run: { kind: of },
      state: { in: ["sending", "sent", "paid", "failed", "returned"] },
      OR: alone ? one : [{ id: { in: [...lost.keys()] } }, { calls: { some: entered } }, ...one],
    },
    orderBy: [{ sendingAt: "asc" }, { id: "asc" }],
    select: {
      id: true,
      userId: true,
      sentCents: true,
      cents: true,
      state: true,
      reason: true,
      sendingAt: true,
      createdAt: true,
      calls: { orderBy: { at: "asc" }, select: { what: true, answer: true, at: true } },
    },
  });
  return rows.map(
    ({ id, userId, sentCents, cents, state: stands, reason, sendingAt, createdAt, calls }): LostPayout => {
      const state = stands as Asked,
        isLost = lost.has(id),
        after = mayHaveArrived(state, calls);
      return {
        id,
        userId,
        cents: sentCents ?? cents,
        state,
        reason,
        sentAt: sendingAt ?? createdAt,
        lost: isLost,
        // As `writtenProblem()` has it: a return at any time for a `paid` one, because the search may never show it, and that one arrived after all.
        can: (["arrived", "never-sent", "came-back"] as const).filter(
          said =>
            (said === "arrived" && after) ||
            (movesWritten(state, said, lost.get(id)) && (isLost || (state === "paid" && said === "came-back"))),
        ),
      };
    },
  );
}

/** What the search said last of each of these payouts, and whether we have a number for it. */
export async function searchedOf(ids: readonly string[]): Promise<(id: string) => Searched> {
  const rows = await prisma().payout.findMany({
    where: { id: { in: [...ids] } },
    select: {
      id: true,
      providerId: true,
      calls: { orderBy: { at: "asc" }, select: { what: true, answer: true, at: true } },
    },
  });
  const said = new Map(
    rows.map(({ id, providerId, calls }) => [id, { search: lastSaid(calls), held: providerId !== null }]),
  );
  return id => said.get(id) ?? { search: null, held: false };
}

/**
 * Each payout to ask about before a list of the newest final month, with when the provider last said something about it. First those that were refused or came back on a list of that month that then stopped, as `again`: a new
 * list is there to pay the same people again. Then the others of `notArrived()`, as `alone`: when nobody answers about one, only its own person waits. Last those of `unsettled()`: nobody knows what became of one, so its
 * person is on no list as it is, and it is asked about each time.
 */
export async function refusedBefore(clock: Clock = systemClock): Promise<
  {
    id: string;
    userId: string | null;
    reason: string | null;
    askedAt: Date | null;
    again: boolean;
    alone: boolean;
    unsettled: boolean;
  }[]
> {
  const last = await prisma().ledgerPeriod.findFirst({
    where: { state: "final" },
    orderBy: { period: "desc" },
    select: { period: true },
  });
  if (!last) return [];
  const open = new Set((await unsettled()).map(({ id }) => id));
  const rows = await prisma().payout.findMany({
    where: {
      OR: [
        { state: { in: ["failed", "returned"] }, run: { kind: "makers", period: last.period, state: "stopped" } },
        { id: { in: [...open, ...(await notArrived("makers", clock))] } },
      ],
    },
    orderBy: { id: "asc" },
    select: {
      id: true,
      userId: true,
      reason: true,
      run: { select: { period: true, state: true } },
      calls: {
        where: { OR: [{ what: "written" }, { what: "find", answer: { not: "down" } }] },
        orderBy: { at: "desc" },
        select: { what: true, at: true },
      },
    },
  });
  const turn = ({ alone, unsettled }: { alone: boolean; unsettled: boolean }) => (unsettled ? 2 : alone ? 1 : 0);
  return rows
    .map(({ id, userId, reason, run, calls }) => {
      const again = run.period === last.period && run.state === "stopped",
        said = calls.find(({ what }) => what === "find");
      return {
        id,
        userId,
        reason,
        askedAt: said && !open.has(id) ? said.at : null,
        again,
        alone: !again || calls.some(({ what }) => what === "written"),
        unsettled: open.has(id),
      };
    })
    .sort((a, b) => turn(a) - turn(b));
}
