import { CALENDAR_ZONE } from "../../../lib/clock.ts";
import { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { addMonths, toMonth, type Month } from "../calendar.ts";
import { CREATOR_RULES, shareCreators, type BroughtPlayer, type CreatorShares, type PoolDeal } from "../creators.ts";
import type { StudioMonth } from "../month.ts";
import { dealsOf } from "./creator-pool.ts";
import { CUSTODIAN } from "./incoming.ts";
import type { LedgerTx } from "./ledger.ts";
import { COVERS, earns, REACHED, stood } from "./months.ts";
import { splitsOf } from "./shares.ts";

const SECONDS = 15 * 60, DAYS = 30;
// Even a larger payment cannot raise the $1.88 and $2.35 limits of a $9.99 month.
const MOST_POOL_CENTS = 470;

interface Reached extends BroughtPlayer {
  period: string;
  poolCents: number;
}

/**
 * Pick one charge per day before adding seconds. Even a charge still waiting for its fee can win. Only after finding the day
 * that crossed 15 minutes do we ask whether its charge reached the pool. Otherwise a different day or payment could win.
 * PlayDay has Chicago days, so day one is the day of the tap.
 */
function reachedBy(tx: LedgerTx, month: Month, makers: string[]) {
  return tx.$queryRaw<Reached[]>(Prisma.sql`
    WITH played AS (
      SELECT b."gameId", b."playerUserId", b."postId", g."makerUserId" AS "studioUserId", p."creatorUserId", p."kind"::text,
        d."day", d."seconds", paid.*, sum(d."seconds") OVER (PARTITION BY b."gameId", b."playerUserId" ORDER BY d."day") AS total
      FROM "PlayerBrought" b
      JOIN "Game" g ON g."id" = b."gameId" AND g."makerUserId" = ANY(${makers})
      JOIN "CreatorPost" p ON p."id" = b."postId" AND p."gameId" = b."gameId"
      JOIN "PlayDay" d ON d."userId" = b."playerUserId" AND d."gameId" = b."gameId"
        AND d."day" >= (b."at" AT TIME ZONE ${CALENDAR_ZONE})::date
        AND d."day" < (b."at" AT TIME ZONE ${CALENDAR_ZONE})::date + ${DAYS}::int
        AND d."day" < ${addMonths(month, 1) + "-01"}::date
      JOIN LATERAL (
        SELECT m."id" AS "moneyInId", ${REACHED} AS reached,
          m."makersCents" / CASE WHEN m."laterUntil" IS NULL THEN 1
            ELSE (m."laterUntil" - (c."periodStart" AT TIME ZONE ${CALENDAR_ZONE})::date + 30) / 31 END AS "poolCents"
        FROM "MembershipCharge" c LEFT JOIN "MoneyIn" m ON m."kind" = 'membership' AND m."sourceId" = c."id"
        WHERE ${COVERS} AND ${stood()}
          AND NOT EXISTS (SELECT FROM "MembershipRefund" r WHERE r."chargeId" = c."id")
        ORDER BY c."periodStart", c."id" LIMIT 1
      ) paid ON true
      WHERE p."shownAt" IS NOT NULL AND p."why" IS NULL AND p."state" IN ('shown', 'deleted', 'live', 'ended')
        AND g."makerUserId" NOT IN (p."creatorUserId", b."playerUserId") AND p."creatorUserId" <> b."playerUserId"
        AND NOT EXISTS (SELECT FROM "PlayerCounted" n WHERE n."gameId" = b."gameId" AND n."playerUserId" = b."playerUserId")
        AND NOT EXISTS (SELECT FROM "CreatorReport" r WHERE r."postId" = p."id" AND r."reason" = 'child' AND r."closedAt" IS NULL)
        AND NOT EXISTS (SELECT FROM "MoneyLeaving" l WHERE l."userId" = p."creatorUserId" AND l."lastDay" < d."day")
        AND ${earns(month)}
    )
    SELECT "gameId", "playerUserId", "postId", "studioUserId", "creatorUserId", "kind", "moneyInId", "poolCents",
      greatest(to_char("day", 'YYYY-MM'), reached) AS period
    FROM played WHERE total >= ${SECONDS} AND total - "seconds" < ${SECONDS} AND reached <= ${month}`);
}

/** Both limits follow the original payment across games and months, even if a later refund took some cents back. */
async function paymentsOf(tx: LedgerTx, rows: Reached[]) {
  const payments = new Map<string, { poolCents: bigint; broughtCents: Map<string, bigint> }>();
  for (const { moneyInId, poolCents } of rows) payments.set(moneyInId, { poolCents: BigInt(Math.min(poolCents, MOST_POOL_CENTS)), broughtCents: new Map() });
  if (!payments.size) return payments;
  const previous = await tx.$queryRaw<{ moneyInId: string; creatorUserId: string; cents: bigint }[]>`
    SELECT "moneyInId", "creatorUserId", sum("cents") AS cents FROM "PlayerCounted"
    WHERE "moneyInId" = ANY(${[...payments.keys()]}) GROUP BY "moneyInId", "creatorUserId"`;
  for (const { moneyInId, creatorUserId, cents } of previous) payments.get(moneyInId)!.broughtCents.set(creatorUserId, cents);
  return payments;
}

/** Under the final's ledger lock. A player who had to wait still needs a deal in their own month, and no share in it. */
export async function countPlayers(tx: LedgerTx, month: Month, studios: StudioMonth[], leftOut: ReadonlySet<string>, at: Date): Promise<CreatorShares> {
  const versions = await tx.poolVersion.findMany({ where: { fromPeriod: { lte: month }, percent: { gt: 0 }, studioUserId: { not: CUSTODIAN } },
    select: { studioUserId: true }, distinct: ["studioUserId"] });
  if (!versions.length) return { players: [], studios: [] };
  const deal = await dealsOf(versions.map(row => row.studioUserId), tx), deals = new Map<string, PoolDeal>();
  for (const { studioUserId } of versions) {
    const current = deal(studioUserId, month);
    if (current?.percent) deals.set(studioUserId, current);
  }
  if (!deals.size) return { players: [], studios: [] };
  const makers = [...deals.keys()], splits = await splitsOf(makers, tx), shares = new Map<string, Set<string>>();
  const rows = (await reachedBy(tx, month, makers)).filter(({ gameId, studioUserId, period, creatorUserId, playerUserId }) => {
    if (leftOut.has(gameId)) return false;
    const key = studioUserId + ":" + period;
    if (!shares.has(key)) {
      const own = toMonth(period);
      if (own !== month && !deal(studioUserId, own)?.percent) return false;
      shares.set(key, new Set(splits(studioUserId, own).map(({ userId }) => userId)));
    }
    const people = shares.get(key)!;
    return !people.has(creatorUserId) && !people.has(playerUserId);
  });
  const players = rows.map(({ gameId, playerUserId, creatorUserId, studioUserId, postId, kind, moneyInId }) =>
    ({ gameId, playerUserId, creatorUserId, studioUserId, postId, kind, moneyInId }));
  const shared = shareCreators({ studios, deals, players, payments: await paymentsOf(tx, rows) });
  if (shared.players.length) await tx.playerCounted.createMany({ data: shared.players.map(player => ({
    ...player, period: month, cents: Number(player.cents), rules: CREATOR_RULES, at,
  })) });
  return shared;
}
