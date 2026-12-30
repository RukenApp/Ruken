import { prisma } from "../../../lib/server/db.ts";
import { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { monthOf, toMonth, type Month } from "../calendar.ts";
import { shareOut } from "../sums.ts";
import { splitsOf } from "./shares.ts";

// What a game's extras made one person, for the Store room and Numbers: their own part of each posted sale, after fees and tax.
// Someone with no share in a month gets no amount of it, also when it is their own game.

type Game = { id: string; makerUserId: string };
/** From `start`, and before `end`. */
interface Days {
  start: Date;
  end: Date;
}

/** What each extra made its studio in a month, and how many were sold. A payment given back counts in the month it went back, as on a statement. */
const madeBy = ({ id, makerUserId }: Game, days?: Days) =>
  prisma().$queryRaw<{ extraId: string; period: string; cents: bigint; sold: number }[]>(Prisma.sql`
  WITH sales AS (SELECT "id", "sourceId", "period", "makersCents", "at" FROM "MoneyIn" WHERE "kind" = 'extra' AND "gameId" = ${id} AND "makerUserId" = ${makerUserId})
  SELECT p."extraId", m."period", sum(m."cents")::bigint AS "cents", sum(m."sold")::int AS "sold" FROM (
    SELECT "sourceId", "period", "makersCents" AS "cents", "at", 1 AS "sold" FROM sales
    UNION ALL
    SELECT s."sourceId", b."period", CASE WHEN b."kind" = 'reversed' THEN b."makersCents" ELSE -b."makersCents" END, b."at", 0
    FROM "MoneyBack" b JOIN sales s ON s."id" = b."moneyInId"
  ) m JOIN "ExtraPurchase" p ON p."id" = m."sourceId"
  ${days ? Prisma.sql`WHERE m."at" >= ${days.start} AND m."at" < ${days.end}` : Prisma.empty}
  GROUP BY p."extraId", m."period"`);

/** Someone's part of what a studio made in a month, or null when they have no share in it. */
async function shareIn(makerUserId: string, userId: string) {
  const sharesOf = await splitsOf([makerUserId]);
  return (month: Month, cents: bigint) => {
    const shares = new Map(sharesOf(makerUserId, month).map(share => [share.userId, BigInt(share.percent)]));
    return shares.has(userId) ? Number(shareOut(cents, shares).get(userId)) : null;
  };
}

/** What each extra of a game made this person so far, by the extra's id. One that has no posted sale yet isn't in it. */
export async function earnedByExtra(game: Game, userId: string): Promise<Record<string, number>> {
  const [made, part] = await Promise.all([madeBy(game), shareIn(game.makerUserId, userId)]),
    all: Record<string, number> = {};
  for (const { extraId, period, cents } of made) {
    const mine = part(toMonth(period), cents);
    if (mine !== null) all[extraId] = (all[extraId] ?? 0) + mine;
  }
  return all;
}

export interface Earned {
  cents: number;
  /** In percent, over the same time before. Null when nothing was made then, or when there is no time before. */
  change: number | null;
}

/**
 * What a game's extras made this person in these days. Null for someone who has no share in it, in those days or now, and for a game
 * whose first sale isn't counted yet. A month is shared once, as its statement does it: an extra at a time, one person would get every odd cent.
 */
export async function earnedIn(
  game: Game,
  userId: string,
  { start, end, before }: Days & { before: Date | null },
): Promise<Earned | null> {
  const [now, then, part, sold] = await Promise.all([
    madeBy(game, { start, end }),
    before ? madeBy(game, { start: before, end: start }) : [],
    shareIn(game.makerUserId, userId),
    prisma().moneyIn.findFirst({
      where: { kind: "extra", gameId: game.id, makerUserId: game.makerUserId },
      select: { id: true },
    }),
  ]);
  if (!sold) return null;
  const mine = (made: typeof now) =>
    [...Map.groupBy(made, ({ period }) => period)]
      .map(([period, extras]) =>
        part(
          toMonth(period),
          extras.reduce((all, { cents }) => all + cents, 0n),
        ),
      )
      .filter(cents => cents !== null);
  const [parts, earlier] = [mine(now), mine(then)],
    sum = (all: number[]) => all.reduce((a, b) => a + b, 0);
  if (!parts.length && part(monthOf(end.getTime()), 0n) === null) return null;
  const cents = sum(parts),
    was = sum(earlier);
  return { cents, change: was > 0 ? Math.round((100 * (cents - was)) / was) : null };
}

/** What made the money: each extra with a sale or a payment given back in these days, the most first, and members' play time. */
export interface MadeBy {
  extras: { id: string; name: string; cents: number; sold: number }[];
  /** This game's part of the members' pool, of the months that were made final in these days. Null when none was. */
  pool: number | null;
}

/**
 * What each thing in a game made this person in these days, for the Money card in Numbers. Null when nothing did, or they have no share.
 * An extra at a time, so with a shared studio the rows can be a cent off from `earnedIn`.
 */
export async function madeIn(game: Game, userId: string, { start, end }: Days): Promise<MadeBy | null> {
  const [sales, months, part] = await Promise.all([
    madeBy(game, { start, end }),
    prisma().poolShare.findMany({
      where: {
        kind: "play",
        gameId: game.id,
        makerUserId: game.makerUserId,
        poolRun: { sharedAt: { gte: start, lt: end } },
      },
      select: { period: true, amountCents: true },
    }),
    shareIn(game.makerUserId, userId),
  ]);
  const extras = new Map<string, { cents: number; sold: number }>();
  for (const { extraId, period, cents, sold } of sales) {
    const mine = part(toMonth(period), cents),
      so = extras.get(extraId) ?? { cents: 0, sold: 0 };
    if (mine !== null) extras.set(extraId, { cents: so.cents + mine, sold: so.sold + sold });
  }
  const pool = months
    .map(({ period, amountCents }) => part(toMonth(period), amountCents))
    .filter(cents => cents !== null);
  if (!extras.size && !pool.length) return null;
  const names = await prisma().gameExtra.findMany({
    where: { id: { in: [...extras.keys()] } },
    select: { id: true, name: true },
  });
  return {
    extras: names
      .map(extra => ({ ...extra, ...extras.get(extra.id)! }))
      .sort((a, b) => b.cents - a.cents || (a.id < b.id ? -1 : 1)),
    pool: pool.length ? pool.reduce((all, cents) => all + cents, 0) : null,
  };
}
