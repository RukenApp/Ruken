import { CALENDAR_ZONE, chicagoDayOf, systemClock, type Clock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { notApart } from "../../people/people.ts";
import { toMonth } from "../calendar.ts";
import { fanEnds, type Fans } from "../fans.ts";
import { hasSplitPage, makes } from "./shares.ts";

// Who a maker's link belongs to, and what a maker is told of the fans it brought. No answer from here says who a fan is.

/**
 * The maker someone would join from at this address, or null when their joining would count for nobody: the address is nobody's, the
 * maker has no game out or their page is down, one of the two blocked the other, it is their own link, or they were a member before.
 * The name is the one that stands with the maker's games, for anyone to see.
 */
export async function bringing(handle: string, visitorId: string | null, clock: Clock = systemClock): Promise<{ userId: string; name: string } | null> {
  const db = prisma(), out = hasSplitPage(clock);
  const maker = await db.user.findFirst({ where: { ...out, makerPage: { ...out.makerPage, handle }, ...notApart(visitorId) }, select: { id: true, makerPage: { select: { name: true } } } });
  if (!maker || maker.id === visitorId) return null;
  if (visitorId !== null && !await db.user.count({ where: { id: visitorId, premiumMembership: null, membershipStarts: { none: {} } } })) return null;
  return { userId: maker.id, name: maker.makerPage!.name };
}

/** What one maker sees of their fans. Null for someone who makes no games and brought nobody. */
export async function fansOf(makerUserId: string, clock: Clock = systemClock): Promise<Fans | null> {
  const db = prisma();
  const maker = await db.user.findFirst({ where: { id: makerUserId, status: "active", OR: [{ games: makes }, { broughtMembershipStarts: { some: {} } }] },
    select: { name: true, makerPage: { select: { name: true, handle: true } } } });
  if (!maker) return null;
  const works = await db.user.count({ where: { ...hasSplitPage(clock), id: makerUserId } });
  // One row for each day on which fans of theirs paid for the first time, and one for those who never paid. Only someone's first
  // membership counts, and never the maker's own, as in the month's own sums.
  const firsts = await db.$queryRaw<{ day: string | null; fans: number }[]>(Prisma.sql`
    SELECT f."day", count(*)::int AS "fans" FROM (
      SELECT (SELECT to_char(min(c."paidAt") AT TIME ZONE ${CALENDAR_ZONE}, 'YYYY-MM-DD') FROM "MembershipCharge" c WHERE c."userId" = s."userId") AS "day"
      FROM "MembershipStart" s WHERE s."broughtByUserId" = ${makerUserId} AND s."userId" <> ${makerUserId}
        AND NOT EXISTS (SELECT 1 FROM "MembershipStart" b WHERE b."userId" = s."userId" AND (b."startedAt", b."id") < (s."startedAt", s."id"))
    ) f GROUP BY f."day"`);
  const made = await db.studioLine.groupBy({ by: ["period"], where: { makerUserId, kind: { in: ["fan", "fan_back"] } }, _sum: { cents: true }, orderBy: { period: "desc" } });

  const today = chicagoDayOf(clock.epochMs()), all = (rows: { fans: number }[]) => rows.reduce((sum, { fans }) => sum + fans, 0);
  const paid = firsts.flatMap(({ day, fans }) => day ? [{ day: fanEnds(day), fans }] : []);
  return {
    studio: maker.makerPage?.name || maker.name, handle: works ? maker.makerPage?.handle ?? null : null, count: all(firsts),
    months: made.map(({ period, _sum }) => ({ month: toMonth(period), cents: _sum.cents ?? 0 })),
    ends: paid.map(({ day }) => day).filter(day => day > today).sort()[0] ?? null,
    ended: all(paid.filter(({ day }) => day <= today)),
  };
}
