import { DELETION_WAIT_DAYS } from "../../../lib/account-rules.ts";
import { CALENDAR_ZONE, chicagoDayOf, systemClock, type Clock } from "../../../lib/clock.ts";
import { prisma, type PrismaClient } from "../../../lib/server/db.ts";
import { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { heldAt, isAdultOn, startPurge, stopSelling } from "../../accounts/accounts.ts";
import { addDays, addMonths, lastPaydayBy, monthOf, monthOfDay, startOf, toMonth, type Day } from "../calendar.ts";
import { MOST_DAYS, type LastPay } from "../last-pay.ts";
import { payState, unconfirmed, type PayState } from "../pay-state.ts";
import { rulesFor } from "../rules.ts";
import { lockLedger, type LedgerTx } from "./ledger.ts";
import { dropWaysOfLeaver, endIfLast, lossesOf, refusedTwice } from "./payday.ts";
import { COVERS, OF_NOW, REACHED, stood } from "./months.ts";
import { splitsOf } from "./shares.ts";

// Leaving. "Money owed is paid out first", so an account whose 14 days are over stays closed, and whole, until its last pay is out.
// Accounts is below money, so its purge is handed these functions by the job that runs it. scripts/seed-preview.ts loads this file
// with Node alone, so it may load nothing of the store or the games.

/**
 * What nobody can put right once they are signed out. An ID check that still runs isn't one: it can pass by itself. Nor is a suspension that
 * ends, or an 18th birthday, before the last payday of the wait: `stateBy` looks at both as they will be then.
 */
const NEVER: readonly PayState[] = ["suspended", "under-18", "no-way", "bank-no", "confirm", "check-no", "tax"];

/** Whether someone whose last day is `lastDay` can be paid before their wait is over, from the ways they have now. */
async function stateBy(db: LedgerTx, userId: string, clock: Clock, lastDay: Day): Promise<PayState> {
  const payday = startOf(lastPaydayBy(addDays(lastDay, MOST_DAYS - 1))),
    person = await db.payoutPerson.findUnique({ where: { userId }, select: { check: true, tax: true } });
  const { adultOn } = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { adultOn: true } });
  return payState(
    {
      // What is owed, what is on its way and the switch are asked apart.
      off: false,
      inFlight: false,
      owedCents: 1n,
      leaving: true,
      onHold: (await db.accountHold.count({ where: { userId, ...heldAt(payday) } })) > 0,
      under18: !isAdultOn(adultOn, { ...clock, epochMs: () => +payday }),
      ways: await db.payoutWay.findMany({
        where: { userId },
        select: { addedAt: true, refusedAt: true, confirmAskedAt: true, confirmedAt: true },
      }),
      check: person?.check ?? "none",
      tax: person?.tax ?? "none",
      refusedTwice: (await refusedTwice([userId], db)).has(userId),
    },
    monthOf(clock.epochMs()),
  );
}

/** What someone is owed from final months: what can be paid, below zero when they owe it back, and what is held while a person looks. */
async function owedTo(db: LedgerTx, userId: string) {
  const books = await db.journalLine.aggregate({
    where: { account: `maker:${userId}:payable` },
    _sum: { amount: true },
  });
  const held = await db.moneyHoldPart.aggregate({ where: { userId, hold: { state: "held" } }, _sum: { cents: true } });
  return { free: -(books._sum.amount ?? 0n), held: BigInt(held._sum.cents ?? 0) };
}

const lastFinal = (db: LedgerTx) =>
  db.ledgerPeriod.findFirst({ where: { state: "final" }, orderBy: { period: "desc" }, select: { period: true } });

/** The months after `final` in which a member who paid played a studio's games, up to a day. */
const playedIn = (db: LedgerTx, studios: string[], final: string, lastDay: Day) => db.$queryRaw<
  { studio: string; month: string }[]
>`
  SELECT DISTINCT g."makerUserId" AS "studio", to_char(d."day", 'YYYY-MM') AS "month" FROM "PlayDay" d JOIN "Game" g ON g."id" = d."gameId"
  WHERE g."makerUserId" = ANY(${studios}) AND to_char(d."day", 'YYYY-MM') > ${final} AND d."day" <= ${lastDay}::date AND EXISTS (SELECT 1 FROM "MembershipCharge" c WHERE c."userId" = d."userId"
    AND d."day" BETWEEN (c."periodStart" AT TIME ZONE 'America/Chicago')::date AND (c."periodEnd" AT TIME ZONE 'America/Chicago')::date
    AND NOT EXISTS (SELECT 1 FROM "MembershipRefund" r WHERE r."chargeId" = c."id"))`;

/**
 * Whether a month up to someone's last day isn't final yet, and in it their own studio was shared or a member who paid played its games.
 * Such a month still needs them as its maker: Ruken holds the games of someone who is gone, and those earn nothing for anyone.
 */
async function monthNeeds(db: LedgerTx, userId: string, lastDay: Day): Promise<boolean> {
  const final = await lastFinal(db),
    last = monthOfDay(lastDay);
  if ((await playedIn(db, [userId], final?.period ?? "", lastDay)).length) return true;
  const oldest = await db.splitVersion.findFirst({
    where: { studioUserId: userId },
    orderBy: { fromPeriod: "asc" },
    select: { fromPeriod: true },
  });
  if (!oldest) return false;
  const splits = await splitsOf([userId], db),
    first = toMonth(oldest.fromPeriod),
    next = final && addMonths(toMonth(final.period), 1);
  for (let month = next && next > first ? next : first; month <= last; month = addMonths(month, 1))
    if (splits(userId, month).some(share => share.userId !== userId)) return true;
  return false;
}

// Like the final, count each covered day once and use the payment on the day they crossed 15 minutes.
// A creator earns directly, so a null studio bypasses the split below.
const creatorMonths = (userId: string, lastDay: Day, final: string, month: string) => Prisma.sql`
  UNION ALL
  (SELECT NULL::text, period FROM (
    SELECT greatest(to_char(d.day, 'YYYY-MM'), paid.reached) AS period, d.seconds,
      sum(d.seconds) OVER (PARTITION BY b."gameId", b."playerUserId" ORDER BY d.day) AS total
    FROM "CreatorPost" p JOIN "PlayerBrought" b ON b."postId" = p.id AND b."gameId" = p."gameId"
    JOIN "PlayDay" d ON d."gameId" = b."gameId" AND d."userId" = b."playerUserId"
      AND d.day BETWEEN (b.at AT TIME ZONE ${CALENDAR_ZONE})::date AND (b.at AT TIME ZONE ${CALENDAR_ZONE})::date + 29
    CROSS JOIN LATERAL (
      SELECT coalesce(${REACHED}, greatest(to_char(m."laterUntil" + 1, 'YYYY-MM'), ${month})) AS reached FROM "MembershipCharge" c
      LEFT JOIN "MoneyIn" m ON m.kind = 'membership' AND m."sourceId" = c.id
      WHERE ${COVERS} AND ${stood()} AND NOT EXISTS (SELECT FROM "MembershipRefund" r WHERE r."chargeId" = c.id)
      ORDER BY c."periodStart", c.id LIMIT 1
    ) paid
    WHERE p."creatorUserId" = ${userId} AND d.day <= ${lastDay}::date
      AND NOT EXISTS (SELECT FROM "PlayerCounted" n WHERE n."gameId" = b."gameId" AND n."playerUserId" = b."playerUserId")
  ) played WHERE total >= 900 AND total - seconds < 900 AND period > ${final} LIMIT 1)`;

/** Whether a month that isn't final yet will bring someone money up to their last day. */
async function hasMoreComing(db: LedgerTx, userId: string, now: Date, lastDay: Day, pool: boolean): Promise<boolean> {
  const shared = await db.splitVersion.findMany({
    where: { shares: { some: { userId } } },
    distinct: ["studioUserId"],
    select: { studioUserId: true },
  });
  const studios = [...new Set([userId, ...shared.map(({ studioUserId }) => studioUserId)])];
  const final = await lastFinal(db),
    month = monthOf(+now),
    { fanMonths } = rulesFor(month);
  // What was sold and isn't in the books yet goes in the month that is open then, also when it was sold after their last day.
  const paid = await db.$queryRaw<{ studio: string | null; month: string }[]>(Prisma.sql`
    SELECT DISTINCT "studio", "month" FROM (
      SELECT m."makerUserId" AS "studio", m."period" AS "month" FROM "MoneyIn" m WHERE m."kind" = 'extra' AND m."makersCents" > 0
      UNION ALL
      SELECT p."makerUserId", ${month}::text FROM "ExtraPurchase" p
      WHERE NOT EXISTS (SELECT 1 FROM "MoneyIn" m WHERE m."kind" = 'extra' AND m."sourceId" = p."id")
      UNION ALL
      SELECT g."makerUserId", ${month}::text FROM "ExtraCheckout" c JOIN "GameExtra" e ON e."id" = c."extraId" JOIN "Game" g ON g."id" = e."gameId"
      WHERE c."state" = 'paying'
      UNION ALL
      SELECT l."makerUserId", l."period" FROM "StudioLine" l WHERE l."cents" > 0
      UNION ALL
      SELECT s."broughtByUserId", to_char(c."paidAt" AT TIME ZONE 'America/Chicago', 'YYYY-MM') FROM "MembershipStart" s
      JOIN "MembershipCharge" c ON c."userId" = s."userId"
      WHERE ${OF_NOW} AND c."paidAt" < ${startOf(addDays(lastDay, 1))} AND NOT EXISTS (SELECT 1 FROM "MembershipRefund" r WHERE r."chargeId" = c."id")
        AND c."paidAt" < (SELECT min(f."paidAt") FROM "MembershipCharge" f WHERE f."userId" = s."userId") + make_interval(months => ${fanMonths}::int)
    ) AS "all" WHERE "studio" = ANY(${studios}) AND "month" > ${final?.period ?? ""}
    ${pool ? creatorMonths(userId, lastDay, final?.period ?? "", month) : Prisma.empty}`);
  if (paid.some(row => row.studio === null)) return true;
  const earned = [...paid, ...(await playedIn(db, studios, final?.period ?? "", lastDay))];
  if (!earned.length) return false;

  const splits = await splitsOf(studios, db, [{ userId, lastDay }]);
  return earned.some(
    from => from.studio !== null && splits(from.studio, toMonth(from.month)).some(share => share.userId === userId),
  );
}

/**
 * Whether a payout has left and may still come back. Only the purge deletes a way. So a payout whose way is gone had its yes before, and one
 * that turns out to have been sent after all can't take that back.
 */
async function isUnderWay(db: LedgerTx, userId: string): Promise<boolean> {
  const ways = await db.payoutWay.findMany({ where: { userId }, select: { id: true } });
  return (
    (await db.payout.count({
      where: { userId, state: { in: ["sending", "sent"] }, wayId: { in: ways.map(({ id }) => id) } },
    })) > 0
  );
}

type State = Awaited<ReturnType<typeof stateBy>>;

/** What somebody has to do before their last pay can go, or null. A check that passes doesn't help someone whose tax form isn't done. */
function firstTodo(state: State, { check = "none", tax }: { check?: string; tax?: string }) {
  if (state === "no-way" || state === "bank-no") return "none";
  if (state === "confirm") return state;
  if (state === "tax" || (state === "checking" && tax !== "done")) return "tax";
  return state === "check-no" && check === "none" ? "check" : null;
}

/** How their last pay goes, or what keeps it. While they are suspended there is nothing they can do first. */
function wayOf(
  state: State,
  { payable, onHold, ...person }: { payable: boolean; onHold: boolean; check?: string; tax?: string },
  saved: LastPay["way"],
): LastPay["way"] {
  if (state === "under-18") return "young";
  const first = firstTodo(state, person);
  if (!payable || (first && onHold)) return "cant";
  if (first) return first;
  if (state === "checking") return state;
  return state === "ready" || state === "next-time" ? saved : "cant";
}

/** What the delete card says about someone's last pay. Null is today's card: money is off, or nothing is owed, on its way or still to come, and no month needs them. */
export async function lastPayOf(
  on: boolean,
  userId: string,
  clock: Clock = systemClock,
  db: PrismaClient = prisma(),
  pool = false,
): Promise<LastPay | null> {
  if (!on) return null;
  const now = new Date(clock.epochMs()),
    { free, held } = await owedTo(db, userId);
  // Once the 14 days are over, payday keeps back what open months already lost. One inside them pays all of it, so then the card names no sum.
  const lost = (await lossesOf(db, [userId])).get(userId) ?? 0n;
  const coming = free <= lost && (await hasMoreComing(db, userId, now, chicagoDayOf(+now), pool));
  const request = await db.deletionRequest.findFirst({
    where: { userId, cancelledAt: null, purgedAt: null },
    select: { purgeAfter: true },
  });
  const lastDay = request ? chicagoDayOf(+request.purgeAfter) : addDays(chicagoDayOf(+now), DELETION_WAIT_DAYS);
  const stays = (await monthNeeds(db, userId, lastDay)) || (await isUnderWay(db, userId)),
    none = free <= 0n && held <= 0n && !coming;
  if (none && !stays) return null;

  const state = await stateBy(db, userId, clock, lastDay);
  const onHold = (await db.accountHold.count({ where: { userId, ...heldAt(now) } })) > 0;
  const person = await db.payoutPerson.findUnique({ where: { userId }, select: { check: true, tax: true } });
  const split = await db.splitVersion.findFirst({
    where: { studioUserId: userId },
    orderBy: [{ fromPeriod: "desc" }, { at: "desc" }],
    select: { shares: { select: { userId: true } } },
  });
  const ways = await db.payoutWay.findMany({
    where: { userId, refusedAt: null },
    orderBy: { addedAt: "desc" },
    select: { kind: true, addedAt: true, refusedAt: true, confirmAskedAt: true, confirmedAt: true },
  });
  const saved = ways.find(way => !unconfirmed(way));
  // Money that is held, and money that only pays back what they owe or lost, may never be theirs. So the card promises neither. More that comes may still be, after a loss too.
  const payable = free > lost || (free >= 0n && coming);
  return {
    cents: free > 0n && !lost ? Number(free) : null,
    sharers: !!split?.shares.some(share => share.userId !== userId),
    // The purge's own reasons to say no.
    late: stays || (!NEVER.includes(state) && (free + held > 0n || coming)),
    way: none ? "nothing" : wayOf(state, { payable, onHold, ...person }, saved?.kind ?? "none"),
  };
}

/**
 * Take back open questions that name them. Their own share ask loses every part. In a pool question only their answer goes.
 * Other answers still count for a while, until `forgetAsks()` deletes them. An agreement that won the row stays.
 */
async function endAsks(tx: LedgerTx, userId: string, endedAt: Date) {
  const asks = await tx.$queryRaw<
    { id: string }[]
  >`SELECT a."id" FROM "ShareAsk" a WHERE a."state" = 'open' AND (a."studioUserId" = ${userId}
    OR EXISTS (SELECT 1 FROM "SharePart" p WHERE p."askId" = a."id" AND p."userId" = ${userId})) ORDER BY a."id" FOR UPDATE OF a`;
  const ids = asks.map(({ id }) => id);
  await tx.sharePart.deleteMany({ where: { askId: { in: ids }, OR: [{ userId }, { ask: { studioUserId: userId } }] } });
  await tx.shareAsk.updateMany({ where: { id: { in: ids } }, data: { state: "taken_back", endedAt } });

  // Lock in forgetAsks order. A last yes that won the row keeps its version and all its answers.
  const pools = await tx.$queryRaw<
    { id: string }[]
  >`SELECT a.id FROM "PoolAsk" a WHERE a.state = 'open' AND (a."studioUserId" = ${userId}
    OR EXISTS (SELECT FROM "PoolAnswer" p WHERE p."askId" = a.id AND p."userId" = ${userId})) ORDER BY a.id FOR UPDATE OF a`;
  if (!pools.length) return;
  const which = { in: pools.map(({ id }) => id) };
  await tx.poolAsk.updateMany({ where: { id: which }, data: { state: "taken_back", endedAt } });
  await tx.poolAnswer.deleteMany({ where: { askId: which, userId } });
}

const dayOf = (date: Date): Day => date.toISOString().slice(0, 10);

/** What the purge asks about someone's money. `on` is `moneyOn(root)`. */
export function leavers(on: boolean, clock: Clock = systemClock, db: PrismaClient = prisma(), pool = false) {
  const now = () => new Date(clock.epochMs());

  /** With no provider and nothing that names them, there is nothing to wait for. So it is in production until the owner turns one on. */
  const nothing = async (tx: LedgerTx, userId: string) =>
    !on &&
    !(await tx.moneyIn.count({ where: { makerUserId: userId } })) &&
    !(await tx.payout.count({ where: { userId } }));

  /** Whether someone has to wait for money that is owed, on its way or still to come. */
  async function waits(tx: LedgerTx, userId: string): Promise<boolean> {
    if (await nothing(tx, userId)) return false;
    const today = chicagoDayOf(+now()),
      left = await tx.moneyLeaving.findUnique({ where: { userId }, select: { lastDay: true } });
    // Nobody's last day is written down while money is off. The wait still ends, counted from the day they asked to leave.
    const asked =
      left || on
        ? null
        : await tx.deletionRequest.findFirst({
            where: { userId },
            orderBy: { requestedAt: "desc" },
            select: { requestedAt: true },
          });
    const from = left ? dayOf(left.lastDay) : asked ? chicagoDayOf(+asked.requestedAt) : today;
    if (today >= addDays(from, MOST_DAYS)) return false;
    // Whatever else is true of them.
    if (await isUnderWay(tx, userId)) return true;
    if (NEVER.includes(await stateBy(tx, userId, clock, from))) return false;
    const { free, held } = await owedTo(tx, userId);
    return free + held > 0n || hasMoreComing(tx, userId, now(), left ? from : today, pool);
  }

  /**
   * Whether the purge is held for a month that still needs them, whether or not they can be paid themselves. It too ends at 80 days. While
   * money is off no month goes final, so nothing is held. Only the first ask asks this, because play can still be added up after a yes.
   * A purge that began before and wrote no last day had its yes then, and keeps it when it comes back for a file that failed.
   */
  async function held(tx: LedgerTx, userId: string, begun: boolean): Promise<boolean> {
    if (!on) return false;
    const today = chicagoDayOf(+now()),
      left = await tx.moneyLeaving.findUnique({ where: { userId }, select: { lastDay: true } });
    if (!left) return !begun && monthNeeds(tx, userId, today);
    const lastDay = dayOf(left.lastDay);
    return today < addDays(lastDay, MOST_DAYS) && monthNeeds(tx, userId, lastDay);
  }

  /** Leaves out what was only listed, and deletes how they are paid and what they asked. From here on nobody can pay them. */
  async function finish(tx: LedgerTx, userId: string, endedAt: Date) {
    const runs = await tx.$queryRaw<{ id: string }[]>`SELECT r."id" FROM "PayRun" r
      WHERE EXISTS (SELECT 1 FROM "Payout" p WHERE p."runId" = r."id" AND p."userId" = ${userId} AND p."state" = 'ready') ORDER BY r."id" FOR UPDATE OF r`;
    await tx.payout.updateMany({
      where: { userId, state: "ready" },
      data: { state: "left_out", reason: "gone", endedAt },
    });
    for (const { id } of runs) await endIfLast(tx, id, endedAt);
    // What was refused on those lists is weighed by now, so the ways can go. Whoever learns what became of a payout that may still go again drops its way then.
    await dropWaysOfLeaver(tx, userId, endedAt);
    await tx.payoutPerson.deleteMany({ where: { userId } });
    await tx.statementQuestion.deleteMany({ where: { userId } });
    await tx.creatorQuestion.deleteMany({ where: { userId } });
  }

  return {
    /**
     * Whether a person whose 14 days are over can be deleted now. It is asked before anything of theirs goes. Either answer ends the asks that
     * name them and takes their extras out of the store. A no writes down their last day, and the next day's run asks again. A yes closes
     * their money here and now, before a file goes: with no way to be paid, a sale that still lands can't turn it into a no, today or on
     * the run that comes back for a file that failed.
     */
    mayGo: (userId: string): Promise<boolean> =>
      db.$transaction(
        async tx => {
          // A way to be paid goes before the first file too, so someone who saved one takes the whole path.
          if ((await nothing(tx, userId)) && !(await tx.payoutWay.count({ where: { userId } }))) return true;
          // Either answer is for good, so nobody may come back after it, not even by a sign-in that began while the 14 days still
          // ran. The purge holds the request before the ledger, and so does this.
          const request = await tx.deletionRequest.findFirst({
            where: { userId, cancelledAt: null, purgedAt: null },
            select: { id: true, requestedAt: true, purgeAfter: true },
          });
          if (!request || !(await startPurge(tx, request.id, now()))) return false;
          await lockLedger(tx);
          await endAsks(tx, userId, now());
          await stopSelling(tx, userId, now());
          // `startPurge` leaves 1 ms between the two. A preview's request always has that, so its first purge isn't held.
          if (
            !(await held(tx, userId, +request.purgeAfter - +request.requestedAt === 1)) &&
            !(await waits(tx, userId))
          ) {
            await finish(tx, userId, now());
            return true;
          }
          if (on)
            await tx.moneyLeaving.createMany({
              data: { userId, lastDay: new Date(chicagoDayOf(+now())), at: now() },
              skipDuplicates: true,
            });
          return false;
        },
        { maxWait: 10_000, timeout: 60_000 },
      ),

    /**
     * Asks again, now that nobody else can move money, and deletes what is personal. The purge calls it with only the account held,
     * FOR NO KEY UPDATE, and before it changes the email: until this has the ledger and the asks, others who hold them may still add a row
     * that names this person. False undoes the purge. What stays names an id with no name behind it: the books, statements, agreed shares, payouts and the last day.
     */
    async closeMoney(tx: LedgerTx, userId: string): Promise<boolean> {
      await lockLedger(tx);
      if (await waits(tx, userId)) return false;
      await endAsks(tx, userId, now());
      await finish(tx, userId, now());
      await tx.playerBrought.deleteMany({ where: { playerUserId: userId } });
      await tx.$executeRaw`DELETE FROM "PlayerBrought" b USING "CreatorPost" p WHERE b."postId" = p.id AND p."creatorUserId" = ${userId}`;
      return true;
    },
  };
}
