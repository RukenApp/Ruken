import { systemClock, type Clock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import { addDays, finalFrom, startOf, type Month } from "../calendar.ts";
import { asksAbout, payState, type PayState } from "../pay-state.ts";
import { CUSTODIAN } from "./incoming.ts";
import type { LedgerTx } from "./ledger.ts";
import { payeesOf, peopleOwed, type PaydayPerson } from "./payday.ts";
import { markWay } from "./ways.ts";

// Who can be paid and who can't, what somebody should look at before a payday, and the question whether a new wallet is really theirs.
// Of a bank or a wallet it reads only when it was saved and which kind it is.

/** The first moment of the 14 days before a month's 10th. A wallet saved since then is new to its payday. */
const newSince = (month: Month) => startOf(addDays(finalFrom(month), -14));

/** Someone who is owed money, or owes it when `cents` is below zero. */
export interface OwedPerson {
  userId: string; cents: number; state: PayState;
  /** They never went through the provider's check. */
  unchecked: boolean;
  /** Their wallet is new, and they can still be asked whether it is theirs. */
  ask: boolean;
  /** Their account is gone, so nobody is left to pay. */
  gone: boolean;
}

/** Which of these accounts are gone. What they were owed is still owed. */
export async function goneOf(ids: readonly string[]): Promise<Set<string>> {
  const rows = await prisma().user.findMany({ where: { id: { in: [...ids] }, status: "deleted" }, select: { id: true } });
  return new Set([...rows.map(({ id }) => id), ...ids.filter(id => id === CUSTODIAN)]);
}

/** Everyone who is owed money from final months or owes it, those with the most first, as a month's payday finds them now. */
export async function everyoneOwed(month: Month, clock: Clock = systemClock): Promise<OwedPerson[]> {
  const people = (await peopleOwed(prisma(), clock)).filter(({ owedCents }) => owedCents), gone = await goneOf(people.map(({ userId }) => userId)), since = newSince(month);
  return people.map((person): OwedPerson => ({
    userId: person.userId, cents: Number(person.owedCents), state: payState(person, month), unchecked: person.check === "none", gone: gone.has(person.userId), ask: (asksAbout(person)?.addedAt ?? new Date(0)) >= since,
  })).sort((a, b) => b.cents - a.cents || (a.userId < b.userId ? -1 : 1));
}

/** Everyone whose money is held, with how much of it, the most first. It isn't in what they are owed. */
export async function everyoneHeld(): Promise<{ userId: string; cents: number }[]> {
  const rows = await prisma().moneyHoldPart.groupBy({ by: ["userId"], where: { hold: { state: "held" } }, _sum: { cents: true } });
  return rows.map(({ userId, _sum }) => ({ userId, cents: _sum.cents ?? 0 })).filter(({ cents }) => cents > 0).sort((a, b) => b.cents - a.cents || (a.userId < b.userId ? -1 : 1));
}

/** A wallet that is new to this payday. `first`: they never had another way. */
export interface NewWallet { userId: string; addedAt: Date; first: boolean; ask: boolean }
/** Those of a payday's list whose wallet was saved in the 14 days before the 10th and who never said that it is theirs, the newest first. */
export async function newWallets(month: Month, people: readonly PaydayPerson[], clock: Clock = systemClock): Promise<NewWallet[]> {
  const ways = await prisma().payoutWay.findMany({
    where: { id: { in: people.flatMap(({ wayId }) => wayId ?? []) }, kind: "usdc", addedAt: { gte: newSince(month) }, confirmedAt: null }, orderBy: [{ addedAt: "desc" }, { id: "asc" }], select: { id: true, userId: true, addedAt: true },
  });
  const whose = await payeesOf(ways.map(({ userId }) => userId), clock);
  return ways.map(({ id, userId, addedAt }) => {
    const person = whose.get(userId);
    return { userId, addedAt, first: person?.ways.length === 1, ask: !!person && asksAbout(person)?.id === id };
  });
}

/** Those of a payday's list who get over five times what they last got, the most first. Someone who never got any isn't one of them. */
export async function bigPays(people: readonly PaydayPerson[]): Promise<{ userId: string; cents: number }[]> {
  const listed = people.filter(({ wayId }) => wayId);
  const rows = await prisma().$queryRaw<{ userId: string; cents: number }[]>`
    SELECT DISTINCT ON (p."userId") p."userId", coalesce(p."sentCents", p."cents") AS "cents" FROM "Payout" p JOIN "PayRun" r ON r."id" = p."runId"
    WHERE r."kind" = 'makers' AND p."userId" = ANY(${listed.map(({ userId }) => userId)}) AND p."state" IN ('sent', 'paid')
    ORDER BY p."userId", p."createdAt" DESC, p."id" DESC`;
  const last = new Map(rows.map(({ userId, cents }) => [userId, cents]));
  return listed.flatMap(({ userId, owedCents }) => {
    const before = last.get(userId);
    return before !== undefined && owedCents > BigInt(before) * 5n ? [{ userId, cents: Number(owedCents) }] : [];
  }).sort((a, b) => b.cents - a.cents || (a.userId < b.userId ? -1 : 1));
}

/**
 * Asks someone whether their newest wallet is theirs. They aren't paid on it until they say yes. `asked`: they were asked about it before. `over`: there is no wallet they
 * could say yes about. In the ledger's turn, like everything that marks a way.
 */
export async function askAboutWallet(tx: LedgerTx, userId: string, at: Date, clock: Clock = systemClock): Promise<"missing" | "asked" | "over" | null> {
  const person = (await payeesOf([userId], clock, tx)).get(userId), way = person && asksAbout(person);
  if (!person) return "missing";
  if (way) return await markWay(tx, way.id, { confirmAskedAt: at }) ? null : "over";
  const [newest] = person.ways;
  return newest?.kind === "usdc" && newest.confirmAskedAt ? "asked" : "over";
}
