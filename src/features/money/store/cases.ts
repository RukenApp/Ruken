import { chicagoDayOf } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import type {
  DisputeAnswer,
  MoneyDispute,
  MoneyDisputeState,
  MoneyInKind,
} from "../../../lib/server/generated/prisma/client.ts";
import { addMonths, startOf, type Month } from "../calendar.ts";
import type { LedgerTx } from "./ledger.ts";

// What the staff's room for refunds and disputes reads. Nothing here writes, and nothing says where anyone is paid.

/** A dispute with what it is about. `thing` is an extra's name, or null for a membership, and `gameId` is only an extra's. */
export interface DisputeCase {
  id: string;
  state: MoneyDisputeState;
  answer: DisputeAnswer | null;
  turn: number;
  cents: number;
  reason: string;
  openedAt: Date;
  respondBy: Date;
  answeredAt: Date | null;
  endedAt: Date | null;
  kind: MoneyInKind;
  thing: string | null;
  game: string | null;
  gameId: string | null;
  buyerId: string | null;
  paidAt: Date;
  /** Until when a membership payment was for. */ until: Date | null;
  makerUserId: string | null;
  moneyInId: string;
}

const WITH_PAYMENT = { moneyIn: true } as const;
async function casesOf(
  rows: (MoneyDispute & {
    moneyIn: { kind: MoneyInKind; sourceId: string; gameId: string | null; makerUserId: string | null; at: Date };
  })[],
  db: LedgerTx = prisma(),
): Promise<DisputeCase[]> {
  const ids = (kind: MoneyInKind) =>
    rows.filter(({ moneyIn }) => moneyIn.kind === kind).map(({ moneyIn }) => moneyIn.sourceId);
  const [sales, charges] = await Promise.all([
    db.extraPurchase.findMany({
      where: { id: { in: ids("extra") } },
      select: { id: true, userId: true, extra: { select: { name: true } }, game: { select: { name: true } } },
    }),
    db.membershipCharge.findMany({
      where: { id: { in: ids("membership") } },
      select: { id: true, userId: true, periodEnd: true },
    }),
  ]);
  return rows.map(
    ({ id, state, answer, turn, cents, reason, openedAt, respondBy, answeredAt, endedAt, moneyInId, moneyIn }) => {
      const { kind, sourceId, gameId, makerUserId, at } = moneyIn,
        sale = kind === "extra" ? sales.find(one => one.id === sourceId) : undefined,
        charge = kind === "membership" ? charges.find(one => one.id === sourceId) : undefined;
      return {
        id,
        state,
        answer,
        turn,
        cents,
        reason,
        openedAt,
        respondBy,
        answeredAt,
        endedAt,
        kind,
        thing: sale?.extra.name ?? null,
        game: sale?.game.name ?? null,
        gameId,
        buyerId: (sale ?? charge)?.userId ?? null,
        paidAt: at,
        until: charge?.periodEnd ?? null,
        makerUserId,
        moneyInId,
      };
    },
  );
}

/** How long one that ended stays on the list. */
const ENDED_MS = 90 * 864e5;
/** Every dispute that needs an answer, the first to answer first, then those the bank has, then what ended in the last 90 days, the newest first. */
export async function disputeCases(now: Date): Promise<DisputeCase[]> {
  const read = prisma().moneyDispute;
  const all = await Promise.all([
    read.findMany({ where: { state: "open" }, orderBy: [{ respondBy: "asc" }, { id: "asc" }], include: WITH_PAYMENT }),
    read.findMany({
      where: { state: "answered" },
      orderBy: [{ respondBy: "asc" }, { id: "asc" }],
      include: WITH_PAYMENT,
    }),
    read.findMany({
      where: { state: { in: ["won", "lost"] }, endedAt: { gte: new Date(now.getTime() - ENDED_MS) } },
      orderBy: [{ endedAt: "desc" }, { id: "asc" }],
      take: 100,
      include: WITH_PAYMENT,
    }),
  ]);
  return casesOf(all.flat());
}
export async function disputeCase(id: string, db: LedgerTx = prisma()): Promise<DisputeCase | null> {
  const row = await db.moneyDispute.findUnique({ where: { id }, include: WITH_PAYMENT });
  return row && (await casesOf([row], db))[0]!;
}
/** The disputes that still need Ruken's answer, by their ids. */
export const disputesToAnswer = async () =>
  (await prisma().moneyDispute.findMany({ where: { state: "open" }, select: { id: true } })).map(({ id }) => id);
/** What the bank's fee for a dispute was, as the books have it. */
export const disputeFee = async (id: string) =>
  Number(
    (
      await prisma().journalLine.findFirst({
        where: { entry: { idempotencyKey: `dispute:${id}:fee` }, account: "platform:costs" },
        select: { amount: true },
      })
    )?.amount ?? 0,
  );
/** Who brought the member of a membership payment, once its month is final and they got their part of it. */
export const broughtBy = async (moneyInId: string, db: LedgerTx = prisma()) =>
  (
    await db.studioLine.findUnique({
      where: { kind_refId: { kind: "fan", refId: moneyInId } },
      select: { makerUserId: true },
    })
  )?.makerUserId ?? null;

/** How long someone played a game, or any game, from the day of the first moment to the day of the last, in seconds. Days that aren't over yet aren't counted. */
export async function playedFrom(
  userId: string,
  gameId: string | null,
  from: Date,
  until: Date | null,
): Promise<number> {
  const day = (at: Date) => new Date(chicagoDayOf(at.getTime()));
  const {
    _sum: { seconds },
  } = await prisma().playDay.aggregate({
    where: { userId, ...(gameId && { gameId }), day: { gte: day(from), ...(until && { lte: day(until) }) } },
    _sum: { seconds: true },
  });
  return seconds ?? 0;
}

/** From when a month's days begin, and where they end. */
export const daysOf = (month: Month) => ({ from: startOf(`${month}-01`), until: startOf(`${addMonths(month, 1)}-01`) });
/** How many membership payments were given back in a month, and how much that was. */
export async function refundsIn(month: Month): Promise<{ n: number; cents: number }> {
  const { from, until } = daysOf(month),
    { _count, _sum } = await prisma().membershipRefund.aggregate({
      where: { at: { gte: from, lt: until } },
      _count: true,
      _sum: { cents: true },
    });
  return { n: _count, cents: _sum.cents ?? 0 };
}
