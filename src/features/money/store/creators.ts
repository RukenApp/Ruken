import { randomBytes } from "node:crypto";
import { CALENDAR_ZONE } from "../../../lib/clock.ts";
import { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { addMonths, toMonth, type Month } from "../calendar.ts";
import {
  CREATOR_RULES,
  MOST_POOL_CENTS,
  creatorStatementOf,
  shareCreators,
  type BroughtPlayer,
  type CreatorShares,
  type PoolDeal,
  type TurnedPlayer,
} from "../creators.ts";
import { plain, sum, type StudioMonth } from "../month.ts";
import { postCreatorLines } from "./creator-lines.ts";
import { dealsOf } from "./creator-pool.ts";
import { CUSTODIAN } from "./incoming.ts";
import { hashOf, postEntries, type LedgerEntry, type LedgerLine, type LedgerTx } from "./ledger.ts";
import { COVERS, REACHED } from "./months.ts";
import { splitsOf } from "./shares.ts";

const SECONDS = 15 * 60,
  DAYS = 30;

interface Reached extends BroughtPlayer {
  period: string;
  poolCents: number;
}

/**
 * Pick one charge per day before adding seconds. Even a charge still waiting for its fee can win. Only after finding the day
 * that crossed 15 minutes do we ask whether its charge reached the pool. Otherwise a different day or payment could win.
 * PlayDay has Chicago days, so day one is the day of the tap.
 */
function reachedBy(tx: LedgerTx, month: Month, makers: string[], creator?: string) {
  return tx.$queryRaw<Reached[]>(Prisma.sql`
    -- As in seenPosts and harmHides. Decide once per report, even if thousands played through the post.
    WITH hidden AS MATERIALIZED (
      SELECT o.id, o.kind, o."creatorUserId" FROM "CreatorReport" r JOIN "CreatorPost" o ON o.id = r."postId"
      WHERE r.reason = 'child' AND r."closedAt" IS NULL
        AND NOT EXISTS (SELECT FROM "CreatorReport" b WHERE b."postId" = r."postId" AND b.reason = 'child' AND b."closedAs" <> 'gone')
        AND (SELECT b."closedAs" FROM "CreatorReport" b WHERE b."userId" = r."userId" AND b.reason = 'child' AND b."closedAs" <> 'gone'
          ORDER BY b."closedAt" DESC, b."id" DESC LIMIT 1) IS DISTINCT FROM 'left_up'
    ), back_now AS MATERIALIZED (
      SELECT DISTINCT ON ("moneyInId") "moneyInId", kind FROM "MoneyBack" ORDER BY "moneyInId", turn DESC
    ), back_month AS MATERIALIZED (
      SELECT DISTINCT ON ("moneyInId") "moneyInId", kind FROM "MoneyBack" WHERE period <= ${month} ORDER BY "moneyInId", turn DESC
    ), left_games AS MATERIALIZED (
      SELECT g.id, l."lastDay" FROM "Game" g
      LEFT JOIN "PoolShare" h ON h.period = ${month} AND h.kind = 'play' AND h."gameId" = g.id
      JOIN "MoneyLeaving" l ON l."userId" = coalesce(h."makerUserId", g."makerUserId")
    ), brought AS MATERIALIZED (
      SELECT b."gameId", b."playerUserId", b."postId", g."makerUserId" AS "studioUserId", p."creatorUserId", p.kind::text,
        (b.at AT TIME ZONE ${CALENDAR_ZONE})::date AS first_day
      FROM "PlayerBrought" b
      JOIN "Game" g ON g."id" = b."gameId" AND g."makerUserId" = ANY(${makers})
      JOIN "CreatorPost" p ON p."id" = b."postId" AND p."gameId" = b."gameId"
      WHERE ${creator ? Prisma.sql`p."creatorUserId" = ${creator} AND` : Prisma.empty} p."shownAt" IS NOT NULL AND p."why" IS NULL AND p."state" IN ('shown', 'deleted', 'live', 'ended')
        AND g."makerUserId" NOT IN (p."creatorUserId", b."playerUserId") AND p."creatorUserId" <> b."playerUserId"
        AND NOT EXISTS (SELECT FROM "PlayerCounted" n WHERE n."gameId" = b."gameId" AND n."playerUserId" = b."playerUserId")
        AND p.id NOT IN (SELECT id FROM hidden)
        AND (p.kind <> 'stream' OR p."creatorUserId" NOT IN (SELECT "creatorUserId" FROM hidden WHERE kind = 'stream'))
    ), charges AS MATERIALIZED (
      SELECT c.id, c."userId", c."periodStart", c."periodEnd", m.id AS "moneyInId", ${REACHED} AS reached,
        m."makersCents" / CASE WHEN m."laterUntil" IS NULL THEN 1
          ELSE (m."laterUntil" - (c."periodStart" AT TIME ZONE ${CALENDAR_ZONE})::date + 30) / 31 END AS "poolCents"
      FROM "MembershipCharge" c
      LEFT JOIN "MoneyIn" m ON m."kind" = 'membership' AND m."sourceId" = c."id"
      LEFT JOIN back_now bn ON bn."moneyInId" = m.id
      LEFT JOIN back_month bm ON bm."moneyInId" = m.id
      WHERE (bn.kind IS NULL OR bn.kind = 'reversed') AND (bm.kind IS NULL OR bm.kind = 'reversed')
        AND NOT EXISTS (SELECT FROM "MembershipRefund" r WHERE r."chargeId" = c.id)
        AND (c."periodEnd" AT TIME ZONE ${CALENDAR_ZONE})::date >= (SELECT min(first_day) FROM brought)
        AND (c."periodStart" AT TIME ZONE ${CALENDAR_ZONE})::date < ${addMonths(month, 1) + "-01"}::date
    ), covered AS (
      SELECT DISTINCT ON (b."gameId", b."playerUserId", d.day)
        b."gameId", b."playerUserId", b."postId", b."studioUserId", b."creatorUserId", b.kind,
        d.day, d.seconds, c."moneyInId", c.reached, c."poolCents"
      FROM brought b
      JOIN "PlayDay" d ON d."userId" = b."playerUserId" AND d."gameId" = b."gameId"
        AND d."day" >= (SELECT min("at") AT TIME ZONE ${CALENDAR_ZONE} FROM "PlayerBrought")::date
        AND d."day" >= b.first_day
        AND d."day" < b.first_day + ${DAYS}::int
        AND d."day" < ${addMonths(month, 1) + "-01"}::date
      JOIN charges c ON ${COVERS}
      WHERE NOT EXISTS (SELECT FROM "MoneyLeaving" l WHERE l."userId" = b."creatorUserId" AND l."lastDay" < d.day)
        AND NOT EXISTS (SELECT FROM left_games l WHERE l.id = d."gameId" AND l."lastDay" < d.day)
      ORDER BY b."gameId", b."playerUserId", d."day", c."periodStart", c."id"
    ), played AS (
      SELECT covered.*, sum("seconds") OVER (PARTITION BY "gameId", "playerUserId" ORDER BY "day") AS total
      FROM covered
    )
    SELECT "gameId", "playerUserId", "postId", "studioUserId", "creatorUserId", "kind", "moneyInId", "poolCents",
      greatest(to_char("day", 'YYYY-MM'), reached) AS period
    FROM played WHERE total >= ${SECONDS} AND total - "seconds" < ${SECONDS} AND reached <= ${month}`);
}

/** Both limits follow the original payment across games and months, even if a later refund took some cents back. */
async function paymentsOf(tx: LedgerTx, rows: Reached[]) {
  const payments = new Map<string, { poolCents: bigint; broughtCents: Map<string, bigint> }>();
  for (const { moneyInId, poolCents } of rows)
    payments.set(moneyInId, { poolCents: BigInt(Math.min(poolCents, MOST_POOL_CENTS)), broughtCents: new Map() });
  if (!payments.size) return payments;
  const previous = await tx.$queryRaw<{ moneyInId: string; creatorUserId: string; cents: bigint }[]>`
    SELECT "moneyInId", "creatorUserId", sum("cents") AS cents FROM "PlayerCounted"
    WHERE "moneyInId" = ANY(${[...payments.keys()]}) GROUP BY "moneyInId", "creatorUserId"`;
  for (const { moneyInId, creatorUserId, cents } of previous)
    payments.get(moneyInId)!.broughtCents.set(creatorUserId, cents);
  return payments;
}

/** The current count and the final use the same rules. A player who waited still needs a deal in their own month, and no share in it. */
async function eligible(tx: LedgerTx, month: Month, leftOut: ReadonlySet<string>, creator?: string) {
  const posts = creator
    ? await tx.creatorPost.findMany({
        where: { creatorUserId: creator, shownAt: { not: null } },
        select: { game: { select: { makerUserId: true } } },
        distinct: ["gameId"],
      })
    : null;
  const versions = await tx.poolVersion.findMany({
    where: {
      fromPeriod: { lte: month },
      percent: { gt: 0 },
      studioUserId: { not: CUSTODIAN, ...(posts && { in: posts.map(p => p.game.makerUserId) }) },
    },
    select: { studioUserId: true },
    distinct: ["studioUserId"],
  });
  const deals = new Map<string, PoolDeal>();
  if (!versions.length) return { rows: [], deals };
  const deal = await dealsOf(
    versions.map(row => row.studioUserId),
    tx,
  );
  for (const { studioUserId } of versions) {
    const current = deal(studioUserId, month);
    if (current?.percent) deals.set(studioUserId, current);
  }
  if (!deals.size) return { rows: [], deals };
  const makers = [...deals.keys()],
    splits = await splitsOf(makers, tx),
    shares = new Map<string, Set<string> | null>();
  const rows = (await reachedBy(tx, month, makers, creator)).filter(
    ({ gameId, studioUserId, period, creatorUserId, playerUserId }) => {
      if (leftOut.has(gameId)) return false;
      const key = studioUserId + ":" + period;
      if (!shares.has(key)) {
        const own = toMonth(period);
        shares.set(
          key,
          own !== month && !deal(studioUserId, own)?.percent
            ? null
            : new Set(splits(studioUserId, own).map(({ userId }) => userId)),
        );
      }
      const people = shares.get(key);
      return people && !people.has(creatorUserId) && !people.has(playerUserId);
    },
  );
  return { rows, deals };
}

export async function broughtSoFar(tx: LedgerTx, month: Month, creator: string): Promise<number | "few"> {
  const { rows } = await eligible(tx, month, new Set(), creator);
  return rows.length < 10 ? "few" : Math.floor(rows.length / 10) * 10;
}

async function countPlayers(
  tx: LedgerTx,
  month: Month,
  studios: StudioMonth[],
  leftOut: ReadonlySet<string>,
): Promise<CreatorShares> {
  const { rows, deals } = await eligible(tx, month, leftOut);
  if (!deals.size) return { players: [], studios: [] };
  const players = rows.map(({ gameId, playerUserId, creatorUserId, studioUserId, postId, kind, moneyInId }) => ({
    gameId,
    playerUserId,
    creatorUserId,
    studioUserId,
    postId,
    kind,
    moneyInId,
  }));
  return shareCreators({ studios, deals, players, payments: await paymentsOf(tx, rows) });
}

/** One studio can get money back even in a month when it made nothing, or after its deal ended. */
export async function payCreators(
  tx: LedgerTx,
  month: Month,
  studios: StudioMonth[],
  leftOut: ReadonlySet<string>,
  at: Date,
): Promise<StudioMonth[]> {
  // Keep the eligibility sort and the insert trigger's transition table in memory for this final.
  await tx.$executeRaw`SET LOCAL work_mem = '32MB'`;
  const shared = await countPlayers(tx, month, studios, leftOut);
  const players = [...shared.players].sort(
    (a, b) => a.gameId.localeCompare(b.gameId) || a.playerUserId.localeCompare(b.playerUserId),
  );
  if (players.length)
    await tx.$executeRaw`
    INSERT INTO "PlayerCounted" ("gameId", "playerUserId", "creatorUserId", "studioUserId", "postId", kind, "moneyInId", cents, period, rules, at)
    SELECT * FROM unnest(
      ${players.map(p => p.gameId)}::text[], ${players.map(p => p.playerUserId)}::text[], ${players.map(p => p.creatorUserId)}::text[],
      ${players.map(p => p.studioUserId)}::text[], ${players.map(p => p.postId)}::text[], ${players.map(p => p.kind)}::text[],
      ${players.map(p => p.moneyInId)}::text[], ${players.map(p => Number(p.cents))}::int[]
    ) AS player CROSS JOIN (VALUES (${month}::text, ${CREATOR_RULES}::int, ${at}::timestamptz)) AS batch`;
  await postCreatorLines(tx, month, at);
  // A hold already posted its own entry. Only its studio's statement needs the line.
  const lines = await tx.creatorLine.findMany({
    where: { period: month, kind: { not: "fake_pool" } },
    select: { studioUserId: true, creatorUserId: true, playerUserId: true, kind: true, cents: true },
  });
  if (!shared.players.length && !lines.length) return studios;

  const turns: TurnedPlayer[] = [],
    moves: { studioUserId: string; creatorUserId: string; cents: bigint }[] = [...shared.players];
  const back = new Map<string, bigint>();
  for (const { studioUserId, creatorUserId, playerUserId, kind, cents } of lines) {
    const amount = kind === "player_again" ? -BigInt(cents) : BigInt(cents);
    back.set(studioUserId, (back.get(studioUserId) ?? 0n) + amount);
    if (kind === "player_back" || kind === "player_again") {
      turns.push({ kind, creatorUserId, playerUserId, cents: BigInt(cents) });
      moves.push({ studioUserId, creatorUserId, cents: -amount });
    }
  }
  const entries = [...Map.groupBy(moves, row => row.studioUserId)].map(([studio, rows]): LedgerEntry => ({
    key: `creators:${month}:${studio}`,
    period: month,
    kind: "release",
    lines: [
      [`studios:${month}`, sum(rows.map(row => row.cents))],
      ...rows.map(({ creatorUserId, cents }): LedgerLine => [`maker:${creatorUserId}:payable`, -cents]),
    ],
  }));
  if (entries.length) await postEntries(tx, entries);

  const brought = Map.groupBy(shared.players, row => row.creatorUserId),
    turned = Map.groupBy(turns, row => row.creatorUserId);
  const people = new Set([...brought.keys(), ...turned.keys()]);
  if (people.size) {
    // Keep the 24-character route id shape. Pass JSON as text so the driver never interprets its arrays as SQL arrays.
    const statements = [...people].map(id => {
      const document = creatorStatementOf(id, month, brought.get(id) ?? [], turned.get(id));
      return {
        id: "c" + randomBytes(12).toString("hex").slice(1),
        creator: id,
        document: JSON.stringify(document),
        hash: hashOf(document),
      };
    });
    await tx.$executeRaw`
      INSERT INTO "CreatorStatement" (id, "creatorUserId", period, document, "totalsHash", at)
      SELECT id, creator, ${month}, body::jsonb, hash, ${at} FROM unnest(
        ${statements.map(s => s.id)}::text[], ${statements.map(s => s.creator)}::text[],
        ${statements.map(s => s.document)}::text[], ${statements.map(s => s.hash)}::text[]
      ) AS batch(id, creator, body, hash)`;
  }

  const months = new Map(studios.map(studio => [studio.makerUserId, studio]));
  for (const { makerUserId, percent, games, cents } of shared.studios) {
    if (!cents) continue;
    const studio = months.get(makerUserId)!;
    const creators = {
      percent,
      games: games.map(game => ({ gameId: game.gameId, madeCents: plain(game.madeCents), cents: plain(game.cents) })),
    };
    months.set(makerUserId, { ...studio, lines: [...studio.lines, { key: "creators", cents: -cents, creators }] });
  }
  for (const [makerUserId, cents] of back) {
    if (!cents) continue;
    const studio = months.get(makerUserId) ?? { makerUserId, lines: [], rules: new Set<number>() };
    months.set(makerUserId, { ...studio, lines: [...studio.lines, { key: "creators-back", cents }] });
  }
  return [...months.values()];
}
