import { CALENDAR_ZONE, chicagoDayOf, systemClock, type Clock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { heldAt } from "../../accounts/accounts.ts";
import { notApart } from "../../people/people.ts";
import { toMonth } from "../calendar.ts";
import { fanEnds, type Fans } from "../fans.ts";
import { OF_NOW } from "./months.ts";
import { hasSplitPage, makes } from "./shares.ts";

// Who a maker's link belongs to, and what a maker is told of the fans it brought. No answer from here says who a fan is.

/** Whose link works: a maker with a game out, whose page is up and who isn't kept out of Ruken now. */
const linkWorks = (clock: Clock) =>
  ({ ...hasSplitPage(clock), holds: { none: heldAt(new Date(clock.epochMs())) } }) satisfies Prisma.UserWhereInput;

/**
 * The maker someone would join from at this address, or null when their joining would count for nobody: the address is nobody's, the
 * maker's link doesn't work, one of the two blocked the other, it is their own link, or they were a member before.
 * The name is the one that stands with the maker's games, for anyone to see.
 */
export async function bringing(
  handle: string,
  visitorId: string | null,
  clock: Clock = systemClock,
): Promise<{ userId: string; name: string } | null> {
  const db = prisma(),
    works = linkWorks(clock);
  const maker = await db.user.findFirst({
    where: { ...works, makerPage: { ...works.makerPage, handle }, ...notApart(visitorId) },
    select: { id: true, makerPage: { select: { name: true } } },
  });
  if (!maker || maker.id === visitorId) return null;
  if (
    visitorId !== null &&
    !(await db.user.count({ where: { id: visitorId, premiumMembership: null, membershipStarts: { none: {} } } }))
  )
    return null;
  return { userId: maker.id, name: maker.makerPage!.name };
}

/** What one maker sees of their fans. Null for someone who makes no games: Money, where this is, doesn't open for them as a maker. */
export async function fansOf(makerUserId: string, clock: Clock = systemClock): Promise<Fans | null> {
  const db = prisma();
  const maker = await db.user.findFirst({
    where: { id: makerUserId, status: "active", games: makes },
    select: { name: true, makerPage: { select: { name: true, handle: true } } },
  });
  if (!maker) return null;
  const works = await db.user.count({ where: { ...linkWorks(clock), id: makerUserId } });
  // One row for each day on which fans of theirs paid for the first time, and one for those who never paid. Only someone's first
  // membership counts, and never the maker's own or one of V1's, as in the month's own sums.
  const firsts = await db.$queryRaw<{ day: string | null; fans: number }[]>(Prisma.sql`
    SELECT f."day", count(*)::int AS "fans" FROM (
      SELECT (SELECT to_char(min(c."paidAt") AT TIME ZONE ${CALENDAR_ZONE}, 'YYYY-MM-DD') FROM "MembershipCharge" c WHERE c."userId" = s."userId") AS "day"
      FROM "MembershipStart" s WHERE s."broughtByUserId" = ${makerUserId} AND s."userId" <> ${makerUserId} AND ${OF_NOW}
        AND NOT EXISTS (SELECT 1 FROM "MembershipStart" b WHERE b."userId" = s."userId" AND (b."startedAt", b."id") < (s."startedAt", s."id"))
    ) f GROUP BY f."day"`);
  // Only months with a statement, because a refund is in the open month at once, and that month isn't added up yet. A part that came
  // back with a dispute we won names no game, and one of a sale does.
  const final = (await db.statement.findMany({ where: { makerUserId }, select: { period: true } })).map(
    ({ period }) => period,
  );
  const made = await db.studioLine.groupBy({
    by: ["period"],
    where: {
      makerUserId,
      period: { in: final },
      OR: [{ kind: { in: ["fan", "fan_back"] } }, { kind: "dispute_back", gameId: null }],
    },
    _sum: { cents: true },
    orderBy: { period: "desc" },
  });

  const today = chicagoDayOf(clock.epochMs()),
    all = (rows: { fans: number }[]) => rows.reduce((sum, { fans }) => sum + fans, 0);
  const paid = firsts.flatMap(({ day, fans }) => (day ? [{ day: fanEnds(day), fans }] : []));
  return {
    studio: maker.makerPage?.name || maker.name,
    handle: works ? (maker.makerPage?.handle ?? null) : null,
    count: all(firsts),
    months: made.map(({ period, _sum }) => ({ month: toMonth(period), cents: _sum.cents ?? 0 })),
    ends:
      paid
        .map(({ day }) => day)
        .filter(day => day > today)
        .sort()[0] ?? null,
    ended: all(paid.filter(({ day }) => day <= today)),
  };
}
