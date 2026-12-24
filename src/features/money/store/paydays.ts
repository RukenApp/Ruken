import { chicagoDayOf, systemClock, type Clock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import type { PayoutState, PayRunState, PayoutWayKind } from "../../../lib/server/generated/prisma/client.ts";
import { addMonths, monthOf, paydayOf, toMonth, type Day, type Month } from "../calendar.ts";
import { rulesFor } from "../rules.ts";
import { closedMonths, monthDue } from "./desk.ts";
import { listOf, whoIsPaid, type AgreedList, type PaydayPerson } from "./payday.ts";

// What the staff's payday page reads. Nothing here writes, and of a bank or a wallet it reads only its kind and its last four.

/** The kind of the ask for a payday. */
export const PAYDAY_ASK = "money_payday";

/** One list of a payday, in cents. `tally` has how many payouts of it stand where, with what was sent of those that were. */
export interface PaydayRun {
  id: string; month: Month; day: Day; state: PayRunState; count: number; cents: number; hash: string; why: string | null; askId: string; byId: string; at: Date; endedAt: Date | null;
  tally: Partial<Record<PayoutState, { n: number; cents: number }>>;
}
/** Every list, the newest payday first and its newest list first, or only the one that goes with an ask. */
export async function paydayRuns(askId?: string): Promise<PaydayRun[]> {
  const runs = await prisma().payRun.findMany({ where: { kind: "makers", askId }, orderBy: [{ period: "desc" }, { createdAt: "desc" }, { id: "desc" }] });
  const sums = await prisma().payout.groupBy({ by: ["runId", "state"], where: { runId: { in: runs.map(({ id }) => id) } }, _count: { _all: true }, _sum: { sentCents: true } });
  return runs.map(({ id, period, startsOn, state, count, totalCents, listHash, why, askId, createdById, createdAt, endedAt }) => ({
    id, month: toMonth(period), day: startsOn.toISOString().slice(0, 10), state, count, cents: Number(totalCents), hash: listHash, why, askId, byId: createdById, at: createdAt, endedAt,
    tally: Object.fromEntries(sums.filter(({ runId }) => runId === id).map(({ state, _count, _sum }) => [state, { n: _count._all, cents: _sum.sentCents ?? 0 }])),
  }));
}

/** One person on a list. `way` is null when it was deleted with their account. */
export interface ListedPay { userId: string; cents: number; state: PayoutState; reason: string | null; way: { kind: PayoutWayKind; last4: string } | null }
const waysWith = async (ids: readonly string[]) =>
  new Map((await prisma().payoutWay.findMany({ where: { id: { in: [...ids] } }, select: { id: true, kind: true, last4: true } })).map(({ id, ...way }) => [id, way]));
/** Everyone on a list, those who get the most first. What was sent can be less than what was listed. */
export async function payoutsOn(runId: string): Promise<ListedPay[]> {
  const rows = await prisma().payout.findMany({ where: { runId }, orderBy: [{ cents: "desc" }, { id: "asc" }], select: { userId: true, cents: true, sentCents: true, state: true, reason: true, wayId: true } });
  const ways = await waysWith(rows.map(({ wayId }) => wayId));
  return rows.flatMap(({ userId, cents, sentCents, state, reason, wayId }) => userId ? [{ userId, cents: sentCents ?? cents, state, reason, way: ways.get(wayId) ?? null }] : []);
}

/** What a month's payday comes to as things are now: everyone it looks at, the list it would have, and those on that. */
export interface PaydayNow { people: PaydayPerson[]; list: AgreedList; listed: ListedPay[]; heldCents: number; leastCents: number }
export async function paydayNow(month: Month, clock: Clock = systemClock): Promise<PaydayNow> {
  const people = await whoIsPaid(prisma(), month, clock), ways = await waysWith(people.flatMap(({ wayId }) => wayId ?? []));
  const held = await prisma().journalLine.aggregate({ where: { account: { startsWith: "held:" } }, _sum: { amount: true } });
  return {
    people, list: listOf(month, people), heldCents: -Number(held._sum.amount ?? 0n), leastCents: Number(rulesFor(month).leastCents),
    listed: people.flatMap(({ userId, owedCents, wayId }): ListedPay[] => wayId ? [{ userId, cents: Number(owedCents), state: "ready", reason: null, way: ways.get(wayId) ?? null }] : []).sort((a, b) => b.cents - a.cents),
  };
}

/** The newest final month, whose payday is the one there is, with the day it went final. Null while none is final. `next` is the month that has to be final before the payday after it. */
export async function paydayMonth(clock: Clock = systemClock): Promise<{ final: { month: Month; day: Day; on: Day | null } | null; next: Month }> {
  const months = await closedMonths(), last = months.find(({ state }) => state === "final"), now = new Date(clock.epochMs());
  return {
    final: last ? { month: last.month, day: paydayOf(last.month), on: last.finalAt && chicagoDayOf(last.finalAt.getTime()) } : null,
    next: last ? addMonths(last.month, 1) : months.findLast(({ state }) => state === "closed")?.month ?? await monthDue(now) ?? monthOf(now.getTime()),
  };
}

/** Each payout that was refused on a list of the newest final month that then stopped, with when the provider was last asked about it. A new list would try the same people again. */
export async function refusedBefore(): Promise<{ id: string; userId: string | null; reason: string | null; askedAt: Date | null }[]> {
  const last = await prisma().ledgerPeriod.findFirst({ where: { state: "final" }, orderBy: { period: "desc" }, select: { period: true } });
  if (!last) return [];
  const rows = await prisma().payout.findMany({ where: { state: "failed", run: { kind: "makers", period: last.period, state: "stopped" } }, orderBy: { id: "asc" },
    select: { id: true, userId: true, reason: true, calls: { where: { what: "find", answer: { not: "down" } }, orderBy: { at: "desc" }, take: 1, select: { at: true } } } });
  return rows.map(({ id, userId, reason, calls }) => ({ id, userId, reason, askedAt: calls[0]?.at ?? null }));
}
