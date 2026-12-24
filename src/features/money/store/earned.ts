import { prisma } from "../../../lib/server/db.ts";
import { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { monthOf, toMonth, type Month } from "../calendar.ts";
import { shareOut } from "../sums.ts";
import { splitsOf } from "./shares.ts";

// What a game's extras made one person, for the Store room and Numbers: their own part of each posted sale, after fees and tax.
// Someone with no share in a month gets no amount of it, also when it is their own game.

type Game = { id: string; makerUserId: string };
/** From `start`, and before `end`. */
interface Days { start: Date; end: Date }

/** What each extra made its studio in a month. A payment given back counts in the month it went back, as on a statement. */
const madeBy = ({ id, makerUserId }: Game, days?: Days) => prisma().$queryRaw<{ extraId: string; period: string; cents: bigint }[]>(Prisma.sql`
  WITH sales AS (SELECT "id", "sourceId", "period", "makersCents", "at" FROM "MoneyIn" WHERE "kind" = 'extra' AND "gameId" = ${id} AND "makerUserId" = ${makerUserId})
  SELECT p."extraId", m."period", sum(m."cents")::bigint AS "cents" FROM (
    SELECT "sourceId", "period", "makersCents" AS "cents", "at" FROM sales
    UNION ALL
    SELECT s."sourceId", b."period", CASE WHEN b."kind" = 'reversed' THEN b."makersCents" ELSE -b."makersCents" END, b."at"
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
  const [made, part] = await Promise.all([madeBy(game), shareIn(game.makerUserId, userId)]), all: Record<string, number> = {};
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

/** What a game's extras made this person in these days. Null for someone who has no share in it, in those days or now. */
export async function earnedIn(game: Game, userId: string, { start, end, before }: Days & { before: Date | null }): Promise<Earned | null> {
  const [now, then, part] = await Promise.all([madeBy(game, { start, end }), before ? madeBy(game, { start: before, end: start }) : [], shareIn(game.makerUserId, userId)]);
  const mine = (made: typeof now) => made.map(({ period, cents }) => part(toMonth(period), cents)).filter(cents => cents !== null);
  const [parts, earlier] = [mine(now), mine(then)], sum = (all: number[]) => all.reduce((a, b) => a + b, 0);
  if (!parts.length && part(monthOf(end.getTime()), 0n) === null) return null;
  const cents = sum(parts), was = sum(earlier);
  return { cents, change: was > 0 ? Math.round(100 * (cents - was) / was) : null };
}
