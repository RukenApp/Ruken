import { systemClock, type Clock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import { addDays, finalFrom, startOf, type Month } from "../calendar.ts";
import { asksAbout, isListed, payState, wayFor, type PayState } from "../pay-state.ts";
import { goneOf } from "./incoming.ts";
import type { LedgerTx } from "./ledger.ts";
import { payeesOf, peopleOwed, type OnList, type PersonOwed } from "./payday.ts";
import { markWay } from "./ways.ts";

// Who can be paid and who can't, what somebody should look at before a payday, and the question whether a new wallet is really theirs.
// Of a bank or a wallet it reads only when it was saved and which kind it is.

/** The first moment of the 14 days before a month's 10th. A wallet saved since then is new to its payday. */
const newSince = (month: Month) => startOf(addDays(finalFrom(month), -14));

/** Someone who is owed money, or owes it when `cents` is below zero. */
export interface OwedPerson {
  userId: string;
  cents: number;
  state: PayState;
  /** They never went through the provider's check. */
  unchecked: boolean;
  /** Their wallet is new, this payday goes to it, and they can still be asked whether it is theirs. */
  ask: boolean;
  /** What this payday goes to, when their new wallet came too late for it. An answer about that one changes nothing now. */
  still: "bank" | "usdc" | null;
  /** Their account is gone, so nobody is left to pay. */
  gone: boolean;
}

function newWalletOf(person: PersonOwed, month: Month): Pick<OwedPerson, "ask" | "still"> {
  const way = asksAbout(person),
    due = wayFor(person.ways, month);
  if (!way || way.addedAt < newSince(month)) return { ask: false, still: null };
  return {
    ask: way.id === due?.id,
    still: due && way.id !== due.id && isListed(payState(person, month)) ? due.kind : null,
  };
}

/** Which of these accounts are gone. What they were owed is still owed. */
export const leftOf = async (ids: readonly string[]): Promise<Set<string>> => new Set(await goneOf(prisma(), ids));

/** Everyone who is owed money from final months or owes it, those with the most first, as a month's payday finds them now. */
export async function everyoneOwed(month: Month, clock: Clock = systemClock): Promise<OwedPerson[]> {
  const people = (await peopleOwed(prisma(), clock)).filter(({ owedCents }) => owedCents),
    gone = await leftOf(people.map(({ userId }) => userId));
  return people
    .map((person): OwedPerson => ({
      userId: person.userId,
      cents: Number(person.owedCents),
      state: payState(person, month),
      unchecked: person.check === "none",
      gone: gone.has(person.userId),
      ...newWalletOf(person, month),
    }))
    .sort((a, b) => b.cents - a.cents || (a.userId < b.userId ? -1 : 1));
}

/** Everyone whose money is held, with how much of it, the most first. It isn't in what they are owed. */
export async function everyoneHeld(pool = false): Promise<{ userId: string; cents: number; creatorCents?: number }[]> {
  const rows = await prisma().$queryRaw<{ userId: string; cents: number; creator: number }[]>`
    SELECT p."userId", sum(p.cents)::int AS cents, coalesce(sum(p.cents) FILTER (WHERE c."holdId" IS NOT NULL), 0)::int AS creator
    FROM "MoneyHoldPart" p JOIN "MoneyHold" h ON h.id = p."holdId" LEFT JOIN "CreatorHold" c ON c."holdId" = h.id
    WHERE h.state = 'held' GROUP BY p."userId" HAVING sum(p.cents) > 0 ORDER BY cents DESC, p."userId"`;
  return rows.map(({ creator, ...row }) => (pool && creator ? { ...row, creatorCents: creator } : row));
}

/**
 * A wallet that is new to this payday, with its owner's own address if they have a page. `first`: they never had another way. `not` is why they can't be asked about it, or null when they can. `newer`: they
 * saved something else since, and on their page they can only say yes to that. `confirm`: they were asked already.
 */
export interface NewWallet {
  userId: string;
  handle: string | null;
  addedAt: Date;
  first: boolean;
  not: "newer" | "leaving" | Extract<PayState, "confirm" | "suspended" | "under-18"> | null;
}
/** Those of a payday's list whose wallet was saved in the 14 days before the 10th and who never said that it is theirs, the newest first. */
export async function newWallets(
  month: Month,
  people: readonly OnList[],
  clock: Clock = systemClock,
): Promise<NewWallet[]> {
  const ways = await prisma().payoutWay.findMany({
    where: {
      id: { in: people.flatMap(({ wayId }) => wayId ?? []) },
      kind: "usdc",
      addedAt: { gte: newSince(month) },
      confirmedAt: null,
      refusedAt: null,
    },
    orderBy: [{ addedAt: "desc" }, { id: "asc" }],
    select: { id: true, userId: true, addedAt: true, user: { select: { makerPage: { select: { handle: true } } } } },
  });
  const whose = await payeesOf(
    ways.map(({ userId }) => userId),
    clock,
  );
  return ways.flatMap(({ id, userId, addedAt, user: { makerPage } }): NewWallet[] => {
    const person = whose.get(userId);
    if (!person) return [];
    const not =
      person.ways[0]?.id !== id
        ? "newer"
        : asksAbout(person)
          ? null
          : person.onHold
            ? "suspended"
            : person.under18
              ? "under-18"
              : person.leaving
                ? "leaving"
                : "confirm";
    return [{ userId, handle: makerPage?.handle ?? null, addedAt, first: person.ways.length === 1, not }];
  });
}

/** Those of a payday's list who get over five times what they last got, the most first. Someone who never got any isn't one of them. */
export async function bigPays(people: readonly OnList[]): Promise<{ userId: string; cents: number }[]> {
  const listed = people.filter(({ wayId }) => wayId);
  const rows = await prisma().$queryRaw<{ userId: string; cents: number }[]>`
    SELECT DISTINCT ON (p."userId") p."userId", coalesce(p."sentCents", p."cents") AS "cents" FROM "Payout" p JOIN "PayRun" r ON r."id" = p."runId"
    WHERE r."kind" = 'makers' AND p."userId" = ANY(${listed.map(({ userId }) => userId)}) AND p."state" IN ('sent', 'paid')
    ORDER BY p."userId", p."createdAt" DESC, p."id" DESC`;
  const last = new Map(rows.map(({ userId, cents }) => [userId, cents]));
  return listed
    .flatMap(({ userId, owedCents }) => {
      const before = last.get(userId);
      return before !== undefined && owedCents > BigInt(before) * 5n ? [{ userId, cents: Number(owedCents) }] : [];
    })
    .sort((a, b) => b.cents - a.cents || (a.userId < b.userId ? -1 : 1));
}

/** Whether a month's payday pays someone as things are now, or why not. */
export async function payStateOf(userId: string, month: Month, clock: Clock = systemClock): Promise<PayState> {
  const person = (await payeesOf([userId], clock)).get(userId);
  return person ? payState(person, month) : "nothing";
}

/**
 * Asks someone whether their newest wallet is theirs, when a month's payday goes to it. They aren't paid on it until they say yes. `asked`: they were asked about it before. `over`: there is no wallet they
 * could say yes about. `bank` and `usdc`: that payday goes to this one all the same, so nobody is asked. In the ledger's turn, like everything that marks a way.
 */
export async function askAboutWallet(
  tx: LedgerTx,
  userId: string,
  month: Month,
  at: Date,
  clock: Clock = systemClock,
): Promise<"missing" | "asked" | "over" | "bank" | "usdc" | null> {
  const person = (await payeesOf([userId], clock, tx)).get(userId),
    way = person && asksAbout(person),
    due = person && wayFor(person.ways, month);
  if (!person) return "missing";
  if (way && way.id !== due?.id) return due && isListed(payState(person, month)) ? due.kind : "over";
  if (way) return (await markWay(tx, way.id, { confirmAskedAt: at })) ? null : "over";
  const [newest] = person.ways;
  return newest?.kind === "usdc" && newest.confirmAskedAt ? "asked" : "over";
}
