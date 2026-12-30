import { systemClock, type Clock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import {
  Prisma,
  type PayRunState,
  type PayoutState,
  type PayoutWayKind,
} from "../../../lib/server/generated/prisma/client.ts";
import { FIRST_FEE_CENTS, rukenReady, type RukenBooks, type RukenReady, type Reserve } from "../cash-out.ts";
import { LOOK_DAYS } from "../looks.ts";
import type { Way } from "../ports.ts";
import type { LedgerTx } from "./ledger.ts";
import { notSaved } from "./ways.ts";

// Ruken's own money: how much of it can go, what the owner keeps back, and where it goes. The list it goes on is in payday.ts, with everyone else's.
// No answer from here holds an address or a token, but for the one that is about to be sent to and the one a second person has to read.

/** What makers are owed, whether or not it is shared out yet. */
const MAKERS = Prisma.sql`("account" LIKE 'studios:%' OR "account" LIKE 'pool:premium:%' OR "account" LIKE 'maker:%' OR "account" LIKE 'held:%')`;
/** A payout `p` that failed or came back, and about which nobody answered the last time. */
const SILENT = Prisma.sql`p."state" IN ('failed', 'returned') AND (SELECT c."answer" FROM "PayoutCall" c WHERE c."payoutId" = p."id" AND c."what" = 'find' ORDER BY c."at" DESC LIMIT 1) = 'down'`;
/**
 * Everything the sum needs, in one statement, so a payment that is posted meanwhile is in all of it or in none. Each account that is someone else's counts by itself and never below zero. A
 * studio that lost money in a month that isn't final hides behind the others in that month's one account, so what it lost is put back there first: the others are still owed all of theirs.
 * What it lost, and whoever is below zero, is `owing`. A closed account counts like any other, whether it is owed something or owes.
 *
 * While nobody answers about a maker's payout that failed or came back, it can have gone after all. What its maker would owe then is `owing` too: all of it that they aren't owed any more, as once they were
 * paid again. What they are still owed stays theirs meanwhile. So but for the fee, no answer ever makes less ready than there is without one.
 *
 * `fees` is for this cash-out, for everyone who is owed, on a list or not, and for each payout that was sent and has no fee in the books yet.
 */
export async function rukenBooks(tx: LedgerTx = prisma()): Promise<RukenBooks> {
  const [row] = await tx.$queryRaw<{ [part in keyof RukenBooks]: bigint }[]>(Prisma.sql`
    WITH line AS (
      SELECT l."account", l."amount", e."period", coalesce(p."state" = 'final', false) AS "final",
        l."account" LIKE 'platform:revenue:%' AS "revenue", l."account" = 'platform:costs' AS "cost", e."kind" = 'payout_cost' AS "fee"
      FROM "JournalLine" l JOIN "JournalEntry" e ON e."id" = l."entryId" LEFT JOIN "LedgerPeriod" p ON p."period" = e."period"
    ), open AS (
      SELECT greatest(sum("amount"), 0) AS "cents" FROM line WHERE NOT "final" AND ("revenue" OR "cost") GROUP BY "period"
    ), below AS (
      SELECT 'studios:' || made."month" AS "account", -sum(made."cents") AS "cents" FROM (
        SELECT "makerUserId" AS "studio", "period" AS "month", "makersCents" AS "cents" FROM "MoneyIn"
        UNION ALL SELECT "makerUserId", "period", "cents" FROM "StudioLine"
      ) made WHERE made."studio" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "LedgerPeriod" p WHERE p."period" = made."month" AND p."state" = 'final')
      GROUP BY made."studio", made."month" HAVING sum(made."cents") < 0
    ), owed AS (
      SELECT one."account", greatest(sum(one."cents"), 0) AS "cents", greatest(-sum(one."cents"), 0) AS "owing" FROM (SELECT "account", -"amount" AS "cents" FROM line UNION ALL SELECT "account", "cents" FROM below) one
      WHERE ${MAKERS} OR "account" IN ('tax:owed', 'membership:later', 'payouts:sending') GROUP BY one."account"
    ), silent AS (
      SELECT 'maker:' || p."userId" || ':payable' AS "account", sum(p."sentCents") AS "cents" FROM "Payout" p WHERE p."userId" IS NOT NULL AND ${SILENT} GROUP BY p."userId"
    )
    SELECT coalesce((SELECT -sum("amount") FROM line WHERE "final" AND "revenue"), 0)::bigint AS "earned",
      coalesce((SELECT sum("amount") FROM line WHERE "final" AND "cost"), 0)::bigint AS "spent",
      coalesce((SELECT sum("cents") FROM open), 0)::bigint AS "lost",
      coalesce((SELECT sum("amount") FROM line WHERE "account" = 'platform:drawn'), 0)::bigint AS "drawn",
      (coalesce((SELECT sum("owing") FROM owed WHERE ${MAKERS}), 0) + coalesce((SELECT sum("cents") FROM below), 0)
        + coalesce((SELECT sum(greatest(silent."cents" - coalesce(owed."cents", 0), 0)) FROM silent LEFT JOIN owed ON owed."account" = silent."account"), 0))::bigint AS "owing",
      coalesce((SELECT sum("amount") FROM line WHERE "account" = 'coinflow:held'), 0)::bigint AS "held",
      coalesce((SELECT sum("cents") FROM owed WHERE ${MAKERS}), 0)::bigint AS "makers",
      coalesce((SELECT "cents" FROM owed WHERE "account" = 'membership:later'), 0)::bigint AS "later",
      coalesce((SELECT sum("cents") FROM owed WHERE "account" IN ('tax:owed', 'payouts:sending')), 0)::bigint AS "rest",
      (coalesce((SELECT max("amount") FROM line WHERE "fee" AND "cost"), ${FIRST_FEE_CENTS}::bigint) * (1 + (SELECT count(*) FROM owed WHERE "account" LIKE 'maker:%' AND "cents" > 0)
        + (SELECT count(*) FROM "Payout" p WHERE p."state" IN ('sending', 'sent') AND NOT EXISTS (SELECT 1 FROM "JournalEntry" e WHERE e."idempotencyKey" = 'payout:' || p."id" || ':cost'))))::bigint AS "fees"`);
  return row!;
}

/** What the owner keeps back now, and nothing while nobody ever said. */
export async function reserveNow(tx: LedgerTx = prisma()): Promise<Reserve> {
  const row = await tx.rukenReserve.findFirst({
    orderBy: [{ at: "desc" }, { id: "desc" }],
    select: { costsCents: true, backCents: true },
  });
  return row ?? { costsCents: 0n, backCents: 0n };
}
/** Always later than the one before it, so the newest is the last one saved also when two servers' clocks differ. */
const after = (before: { at: Date } | null, now: Date) =>
  new Date(Math.max(now.getTime(), before ? before.at.getTime() + 1 : 0));
/** Keeps another amount back from now on. Only under the ledger's lock. */
export async function keepBack(
  tx: LedgerTx,
  { costsCents, backCents }: Reserve,
  byId: string,
  now: Date,
): Promise<void> {
  const before = await tx.rukenReserve.findFirst({ orderBy: { at: "desc" }, select: { at: true } });
  await tx.rukenReserve.create({ data: { costsCents, backCents, byId, at: after(before, now) } });
}

/** What Ruken could cash out now, with everything it is made of. A page has no answer of the provider's, and a press does. */
export async function readyNow(
  tx: LedgerTx = prisma(),
  heardCents: bigint | null = null,
): Promise<{ books: RukenBooks; reserve: Reserve; ready: RukenReady }> {
  const books = await rukenBooks(tx),
    reserve = await reserveNow(tx);
  return { books, reserve, ready: rukenReady(books, reserve, heardCents) };
}

/** Where Ruken's money can go, as staff see it. */
export interface RukenPlace {
  id: string;
  kind: PayoutWayKind;
  last4: string;
  network: string | null;
}
/** The newest of each kind, the bank first. No older one is ever paid again. */
export async function rukenPlaces(tx: LedgerTx = prisma()): Promise<RukenPlace[]> {
  const newest = (kind: PayoutWayKind) =>
    tx.rukenWay.findFirst({
      where: { kind },
      orderBy: [{ at: "desc" }, { id: "desc" }],
      select: { id: true, kind: true, last4: true, network: true },
    });
  return [await newest("bank"), await newest("usdc")].flatMap(way => way ?? []);
}
/** What to send to, or null once the owner chose another place of that kind. */
export async function rukenWay(tx: LedgerTx, id: string): Promise<Way | null> {
  if (!(await rukenPlaces(tx)).some(way => way.id === id)) return null;
  const { token, address, network } = await tx.rukenWay.findUniqueOrThrow({
    where: { id },
    select: { token: true, address: true, network: true },
  });
  return token ? { bank: token } : address && network ? { usdc: address, network } : null;
}
/** A place the owner asked for, and its last four. An ask keeps it until its yes. */
export type NewPlace = Way & { last4: string };
/** Sends Ruken's money there from now on. A cash-out that was agreed to before goes nowhere then. Only under the ledger's lock. */
export async function changePlace(tx: LedgerTx, place: NewPlace, byId: string, now: Date): Promise<void> {
  const before = await tx.rukenWay.findFirst({ orderBy: { at: "desc" }, select: { at: true } });
  const to =
    "bank" in place
      ? { kind: "bank" as const, token: place.bank }
      : { kind: "usdc" as const, address: place.usdc, network: place.network };
  await tx.rukenWay.create({ data: { ...to, last4: place.last4, byId, at: after(before, now) } }).catch(notSaved);
}

/**
 * `off`: there is no provider. `down`: it doesn't answer, or didn't when it was last asked about a cash-out that never arrived. `odd`: it answered about another payout, so nobody knows what it sent. `old`: what it holds was heard too long ago.
 * `open`: a cash-out waits or is on its way. `way`: the owner chose another place, or there is none. `less`: less is ready. `over`: it isn't waiting for this any more. `own`: whoever asked can't say yes too.
 */
export type CashOutProblem = "off" | "down" | "odd" | "old" | "open" | "way" | "less" | "over" | "own";
/** Nothing of the press is kept. `readyCents` comes with `less`. */
export class CashOutRefused extends Error {
  override readonly name = "CashOutRefused";
  // Written out, as in PaydayRefused, for the preview's seed.
  readonly problem: CashOutProblem;
  readonly readyCents: bigint;
  constructor(problem: CashOutProblem, readyCents = 0n) {
    super(problem);
    this.problem = problem;
    this.readyCents = readyCents;
  }
}

/** What the provider holds ready for Ruken, less what it will still bill, and when it said so. */
export interface HeldReady {
  readyCents: number;
  heardAt: Date;
}

/**
 * Each payout the provider answered about with another payout's number, the oldest first, or those of these `people`, or only the one with this `id`. Until a search explains it, or two people enter what the provider wrote about that very
 * answer, nobody knows what it sent and to whom. For one that is `sending` that can be the answer to a send or to a search, and whatever explains it moves it on, so while it is `sending` it isn't explained. For any
 * other the last search counts. What was written counts as `stillWritten()` has it: until the search says anything else than that same number.
 */
export const oddOnes = (tx: LedgerTx = prisma(), { people, id }: { people?: readonly string[]; id?: string } = {}) =>
  tx.$queryRaw<{ id: string; userId: string | null; state: PayoutState }[]>(Prisma.sql`
  SELECT p."id", p."userId", p."state" FROM "Payout" p
  WHERE ${people === undefined ? Prisma.sql`TRUE` : Prisma.sql`p."userId" = ANY(${[...people]})`} AND ${id === undefined ? Prisma.sql`TRUE` : Prisma.sql`p."id" = ${id}`} AND (
    EXISTS (SELECT 1 FROM "PayoutCall" was WHERE was."payoutId" = p."id" AND was."what" = 'find' AND was."answer" LIKE 'another:%' AND NOT EXISTS (
      SELECT 1 FROM "PayoutCall" later WHERE later."payoutId" = p."id" AND later."what" = 'find' AND later."answer" <> 'down' AND later."answer" NOT LIKE 'number:%' AND later."at" > was."at"
    ) AND NOT EXISTS (
      SELECT 1 FROM "PayoutCall" wrote WHERE wrote."payoutId" = p."id" AND wrote."what" = 'written' AND split_part(wrote."answer", ' ', 2) = was."answer" AND NOT EXISTS (
        SELECT 1 FROM "PayoutCall" since WHERE since."payoutId" = p."id" AND since."at" > wrote."at"
          AND (since."what" = 'written' OR since."what" = 'find' AND since."answer" NOT IN (was."answer", 'down') AND since."answer" NOT LIKE 'number:%'))
    ))
    OR p."state" = 'sending' AND EXISTS (SELECT 1 FROM "PayoutCall" said WHERE said."payoutId" = p."id" AND (said."what" = 'send' AND said."answer" LIKE 'sent:%' OR said."what" = 'find' AND said."answer" LIKE 'another:%'))
  )
  ORDER BY p."createdAt", p."id"`);
/** The same, as a page names them. `own` is a cash-out by Ruken. */
export const oddPayouts = async (tx?: LedgerTx): Promise<{ id: string; own: boolean }[]> =>
  (await oddOnes(tx)).map(({ id, userId }) => ({ id, own: userId === null }));

/** Whose payouts: Ruken's own cash-outs, every maker's, or these people's. */
type Whose = "ruken" | "makers" | readonly string[];
/**
 * Each payout that failed or came back and about which nobody answered the last time, the oldest first. For now nobody knows whether its money is really back, so its person, or the next cash-out, waits until somebody
 * says. Not one that was refused on a list of the newest final month that then stopped, unless something was written about it: no new list of that month starts before there is an answer about that. Once
 * there is a new one it counts like any other, so nothing is sent to its person while nobody answers.
 */
export const silentOnes = (whose: Whose, tx: LedgerTx = prisma()) =>
  tx.$queryRaw<{ id: string; userId: string | null }[]>(Prisma.sql`
  SELECT p."id", p."userId" FROM "Payout" p JOIN "PayRun" r ON r."id" = p."runId"
  WHERE ${whose === "ruken" ? Prisma.sql`p."userId" IS NULL` : whose === "makers" ? Prisma.sql`p."userId" IS NOT NULL` : Prisma.sql`p."userId" = ANY(${[...whose]})`} AND ${SILENT}
    AND (r."kind" <> 'makers' OR r."state" <> 'stopped' OR r."period" IS DISTINCT FROM (SELECT max(m."period") FROM "LedgerPeriod" m WHERE m."state" = 'final')
      OR EXISTS (SELECT 1 FROM "PayRun" since WHERE since."kind" = 'makers' AND since."period" = r."period" AND since."state" <> 'stopped')
      OR EXISTS (SELECT 1 FROM "PayoutCall" wrote WHERE wrote."payoutId" = p."id" AND wrote."what" = 'written'))
  ORDER BY p."createdAt", p."id"`);
/**
 * Each payout that never arrived and that the provider can still find, the oldest first: it is asked about once more right before its person's next list, and one of Ruken's own before the next cash-out. That is one that
 * ended in the last `LOOK_DAYS.back` days, and, however old, one with a written answer, one that nobody answered about, and one whose person was sent nothing since: its money goes out again only now.
 */
export async function notArrived(whose: "ruken" | "makers", clock: Clock = systemClock): Promise<string[]> {
  const silent = await silentOnes(whose),
    since = new Date(clock.epochMs() - LOOK_DAYS.back * 86_400_000),
    own = whose === "ruken";
  const rows = await prisma().$queryRaw<{ id: string }[]>(Prisma.sql`
    SELECT p."id" FROM "Payout" p WHERE p."userId" ${own ? Prisma.sql`IS NULL` : Prisma.sql`IS NOT NULL`} AND p."state" IN ('failed', 'returned') AND (
      p."endedAt" >= ${since} OR p."id" = ANY(${silent.map(({ id }) => id)}) OR EXISTS (SELECT 1 FROM "PayoutCall" wrote WHERE wrote."payoutId" = p."id" AND wrote."what" = 'written')
      OR NOT EXISTS (SELECT 1 FROM "Payout" went WHERE went."userId" ${own ? Prisma.sql`IS NULL` : Prisma.sql`= p."userId"`} AND went."state" IN ('sent', 'paid') AND went."sendingAt" > p."endedAt"))
    ORDER BY p."createdAt", p."id"`);
  return rows.map(({ id }) => id);
}
/** Why every cash-out has to wait for the provider, or null: an odd answer, or none about one of Ruken's own that never arrived. Silence about a maker's stops none, because `rukenBooks()` keeps back what that maker could owe. */
export async function cashOutWaits(tx: LedgerTx): Promise<"odd" | "down" | null> {
  if ((await oddPayouts(tx)).length) return "odd";
  return (await silentOnes("ruken", tx)).length ? "down" : null;
}
/**
 * What stops this much from going there, or null. It is asked before a cash-out is asked for, with the yes, and right before it is sent. What only has to wait comes last: one that couldn't go
 * anyway ends at once, and doesn't wait for the provider to explain itself.
 */
export async function cashOutStops(
  tx: LedgerTx,
  { cents, wayId }: { cents: number; wayId: string },
  heardCents: bigint | null,
): Promise<CashOutRefused | null> {
  if (!(await rukenWay(tx, wayId))) return new CashOutRefused("way");
  const {
    ready: { readyCents },
  } = await readyNow(tx, heardCents);
  if (readyCents < BigInt(cents)) return new CashOutRefused("less", readyCents);
  const waits = await cashOutWaits(tx);
  return waits && new CashOutRefused(waits);
}

/** The same of the one that waits for its second yes or to be sent, by its ask. A page has no answer of the provider's. */
export async function askStops(askId: string, heardCents: bigint | null): Promise<CashOutRefused | null> {
  const db = prisma(),
    payout = await db.payout.findFirst({
      where: { state: "ready", run: { kind: "ruken", askId, state: { in: ["asked", "approved"] } } },
      select: { cents: true, wayId: true },
    });
  return payout && cashOutStops(db, payout, heardCents);
}

/** One cash-out, in cents. `why` is why it ended with nothing sent, and `reason` why its payout wasn't. */
export interface CashOut {
  id: string;
  payoutId: string;
  askId: string;
  byId: string;
  at: Date;
  cents: number;
  state: PayRunState;
  payout: PayoutState;
  why: string | null;
  reason: string | null;
  way: { kind: PayoutWayKind; last4: string } | null;
  sentAt: Date | null;
  endedAt: Date | null;
  /** What the provider took for it, once it said so. */
  feeCents: number | null;
}
/** Every cash-out there was, the newest first, or only the one that goes with an ask. */
export async function cashOuts(askId?: string, most = 50): Promise<CashOut[]> {
  const db = prisma();
  const runs = await db.payRun.findMany({
    where: { kind: "ruken", askId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: most,
    include: { payouts: true },
  });
  const payouts = runs.flatMap(({ payouts }) => payouts),
    ways = await db.rukenWay.findMany({
      where: { id: { in: payouts.map(({ wayId }) => wayId) } },
      select: { id: true, kind: true, last4: true },
    });
  const fees = await db.journalLine.findMany({
    where: {
      account: "platform:costs",
      entry: { idempotencyKey: { in: payouts.map(({ id }) => `payout:${id}:cost`) } },
    },
    select: { amount: true, entry: { select: { idempotencyKey: true } } },
  });
  return runs.flatMap(({ id, askId, createdById, createdAt, state, why, endedAt, payouts: [payout] }): CashOut[] => {
    if (!payout) return [];
    const way = ways.find(way => way.id === payout.wayId),
      fee = fees.find(({ entry }) => entry.idempotencyKey === `payout:${payout.id}:cost`);
    return [
      {
        id,
        payoutId: payout.id,
        askId,
        byId: createdById,
        at: createdAt,
        cents: payout.sentCents ?? payout.cents,
        state,
        payout: payout.state,
        why,
        reason: payout.reason,
        way: way ? { kind: way.kind, last4: way.last4 } : null,
        sentAt: payout.sentAt,
        endedAt,
        feeCents: fee ? Number(fee.amount) : null,
      },
    ];
  });
}
