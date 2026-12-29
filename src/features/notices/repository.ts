import { CALENDAR_ZONE, chicagoDayOf, systemClock, type Clock } from "../../lib/clock.ts";
import { prisma } from "../../lib/server/db.ts";
import { Prisma } from "../../lib/server/generated/prisma/client.ts";
import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import { maskedEmail } from "../accounts/accounts.ts";
import { fingerprint, receipted, type Player } from "../actions/actions.ts";
import { apartSql } from "../people/people.ts";
import { NOTICE_KINDS, SOON, type NoticeChoices, type NoticeKind } from "./kinds.ts";

const { sql } = Prisma;

/** What happened longer ago than this is no news any more. Longer than a day, so what is told once a day still goes when a job was missed. */
const FRESH_MS = 2 * 86_400_000;
/** What is still being saved may say a moment that has passed, so the newest minute waits for the next hour. */
const SETTLE_MS = 60_000;
/** Resend sends 100 emails a UTC day for free, and sign-in codes are among them. This many are for news, so a busy day never keeps anyone out. */
const MOST_A_DAY = { max: 40, windowMs: 86_400_000 };
/** What is told once a day goes from this hour on, in Chicago. */
const DAILY_FROM = 9;

/** The kinds that are on for the account "u", whose choices are "n". */
const wants = sql`array_remove(ARRAY[${Prisma.join(NOTICE_KINDS.map(kind => sql`CASE WHEN coalesce(n.${Prisma.raw(`"${kind}"`)}, ${kind !== "talks"}) THEN ${kind}::text END`))}], NULL)`;
/** Whether the account "u" may be emailed: someone of 18 or over at an address they proved, not leaving, not closed for good and not on a break we gave them. */
const reachable = (now: Date) => sql`u.status = 'active' AND u."emailVerified" AND u."adultOn" <= ${chicagoDayOf(now.getTime())}::date AND NOT EXISTS (
  SELECT 1 FROM "AccountHold" h WHERE h."userId" = u.id AND h."liftedAt" IS NULL AND (h.until IS NULL OR h.until > ${now}))`;
/** Written out, because the news is grouped by it and two parameters are never the same to Postgres. */
const soon = sql`h.kind IN (${Prisma.raw(SOON.map(kind => `'${kind}'`).join(", "))})`;
const ownsStudio = sql`EXISTS (SELECT 1 FROM "StudioMember" m WHERE m."userId" = u.id AND m.role = 'owner')`;

export async function noticesOf(userId: string, { sells }: { sells: boolean }): Promise<NoticeChoices> {
  const [row] = await prisma().$queryRaw<{ on: NoticeKind[]; email: string | null; owns: boolean }[]>(sql`
    SELECT ${wants} AS "on", CASE WHEN u."emailVerified" THEN u.email END AS email, ${ownsStudio} AS owns
    FROM "User" u LEFT JOIN "MakerNotices" n ON n."userId" = u.id WHERE u.id = ${userId}`);
  return {
    on: Object.fromEntries(NOTICE_KINDS.map(kind => [kind, !!row?.on.includes(kind)])) as NoticeChoices["on"],
    // Only an Owner of a studio has a team to hear about, and nobody has sales while nothing can be bought.
    offered: NOTICE_KINDS.filter(kind => kind === "oks" || kind === "team" ? row?.owns : kind !== "sales" || sells),
    email: row?.email ? maskedEmail(row.email) : null,
  };
}

export async function pickNotice({ userId }: Player, id: string, { kind, on }: { kind: NoticeKind; on: boolean }, clock: Clock = systemClock) {
  return receipted({
    userId, id, kind: "maker-notice", fingerprint: await fingerprint("maker-notice", { kind, on }),
    limit: () => createRateLimiter(prisma(), clock).hit("api:notices:" + userId, { max: 30, windowMs: 60_000 }),
  }, async (tx, changedAt) => {
    const picked = { [kind]: on, changedAt };
    await tx.makerNotices.upsert({ where: { userId }, create: { userId, ...picked }, update: picked });
    return { result: { on } };
  }, clock);
}

/** What happened to one game, or to a studio when `slug` is null, and how often. `maker` is the studio, or null for their own games. */
export interface News { kind: NoticeKind; maker: string | null; name: string; slug: string | null; n: number }
/** Someone with news, and what their row said when it was read. `soon` and `daily`: whether the news has any of that. */
export interface Due {
  userId: string; email: string; language: string | null; news: News[]; soon: boolean; daily: boolean; until: Date;
  was: { soonAt: Date | null; dailyAt: Date | null; changedAt: Date | null };
}

/** The start of today's daily news, as a row holds it, or null before it. The job runs on the hour, and what it sent then says a minute earlier. */
function dailyFrom(clock: Clock) {
  const now = clock.now(), from = now.toZonedDateTimeISO(CALENDAR_ZONE).startOfDay().with({ hour: DAILY_FROM }).toInstant();
  return now.epochMilliseconds < from.epochMilliseconds ? null : new Date(from.epochMilliseconds - SETTLE_MS);
}

/**
 * Everyone with news they were not told yet, about their own games and the studios they own, whoever waited longest first. It never holds a
 * player's words or name. Nothing is told that is hidden, or from someone they blocked or who left, or from before `since`.
 */
export async function dueNews(since: Date | null, clock: Clock = systemClock): Promise<Due[]> {
  const now = clock.epochMs(), until = new Date(now - SETTLE_MS), day = dailyFrom(clock);
  const oldest = new Date(Math.max(now - FRESH_MS, since?.getTime() ?? 0));
  const within = (at: Prisma.Sql) => sql`${at} > ${oldest} AND ${at} <= ${until}`;
  type Row = News & { userId: string; email: string; language: string | null; soon: boolean; soonAt: Date | null; dailyAt: Date | null; changedAt: Date | null };
  const rows = await prisma().$queryRaw<Row[]>(sql`
    WITH person AS (
      SELECT u.id, u.email, u.language, n."soonAt", n."dailyAt", n."changedAt", ${wants} AS wants
      FROM "User" u LEFT JOIN "MakerNotices" n ON n."userId" = u.id
      WHERE ${reachable(new Date(now))} AND (${ownsStudio} OR EXISTS (SELECT 1 FROM "Game" g WHERE g."makerUserId" = u.id))
    ), side(person, maker, studio, since) AS (
      SELECT p.id, p.id, NULL, NULL::timestamptz FROM person p
      UNION ALL
      SELECT m."userId", m."studioId", m."studioId", coalesce(m."handedAt", m."joinedAt") FROM "StudioMember" m
      JOIN person p ON p.id = m."userId" JOIN "User" s ON s.id = m."studioId" AND s.status = 'active' WHERE m.role = 'owner'
    ), happened(kind, maker, game, writer, at) AS (
      SELECT 'help', g."makerUserId", g.id, t."userId", m."madeAt" FROM "HelpThread" t JOIN "Game" g ON g.id = t."gameId"
      JOIN LATERAL (SELECT "fromMaker", "madeAt" FROM "HelpMessage" WHERE "threadId" = t.id AND ("fromMaker" OR "hiddenAt" IS NULL)
        ORDER BY "madeAt" DESC, id DESC LIMIT 1) m ON NOT m."fromMaker"
      WHERE t.state = 'open' AND t."lastAt" > ${oldest} AND ${within(sql`m."madeAt"`)}
      UNION ALL
      -- As the Studio inbox tells it. What Ruken decided about a studio itself, such as a strike or its page, is not about a report.
      SELECT CASE WHEN n.kind IN ('message_report_left_up', 'message_report_taken_down', 'page_report_left_up', 'page_report_taken_down') THEN 'reports' ELSE 'checks' END, n."userId", NULL, NULL, n.at FROM "ModerationNotice" n
      WHERE (n.studio OR EXISTS (SELECT 1 FROM "Studio" s WHERE s."userId" = n."userId")) AND ${within(sql`n.at`)}
      UNION ALL
      -- A decision that waits for its day is told when it goes out.
      SELECT 'checks', g."makerUserId", g.id, NULL, d.at FROM (
        SELECT "gameId", "decidedAt" AS at FROM "GameReview" WHERE "goesOutOn" IS NULL
        UNION ALL SELECT r."gameId", o."createdAt" FROM "DecisionOutcome" o JOIN "GameReview" r ON r.id = o."reviewId" WHERE o.result = 'applied'
        UNION ALL SELECT "gameId", at FROM "ListingCheck") d JOIN "Game" g ON g.id = d."gameId" WHERE ${within(sql`d.at`)}
      UNION ALL
      SELECT 'oks', g."makerUserId", g.id, a."byId", a.at FROM "OwnerAsk" a JOIN "Game" g ON g.id = a."gameId" WHERE a.words IS NULL AND ${within(sql`a.at`)}
      UNION ALL
      SELECT 'reviews', g."makerUserId", g.id, r."userId", r."madeAt" FROM "PlayerReview" r JOIN "Game" g ON g.id = r."gameId" WHERE r."hiddenAt" IS NULL AND ${within(sql`r."madeAt"`)}
      UNION ALL
      SELECT 'sales', b."makerUserId", b."gameId", NULL, b."boughtAt" FROM "ExtraPurchase" b WHERE ${within(sql`b."boughtAt"`)}
      UNION ALL
      SELECT 'team', m."studioId", NULL, m."userId", m."joinedAt" FROM "StudioMember" m JOIN "Studio" s ON s."userId" = m."studioId"
      WHERE m."joinedAt" > s."startedAt" AND ${within(sql`m."joinedAt"`)}
      UNION ALL
      SELECT 'talks', g."makerUserId", g.id, t."userId", t."madeAt" FROM "Talk" t JOIN "Game" g ON g.id = t."gameId" WHERE t."hiddenAt" IS NULL AND ${within(sql`t."madeAt"`)}
    )
    SELECT p.id AS "userId", p.email, p.language, p."soonAt", p."dailyAt", p."changedAt", ${soon} AS soon,
      h.kind, s.studio AS maker, coalesce(g.name, page.name, made.name) AS name, g.slug, count(*)::int AS n
    FROM happened h JOIN side s ON s.maker = h.maker AND (s.since IS NULL OR h.at > s.since)
    JOIN person p ON p.id = s.person AND h.kind = ANY(p.wants)
    JOIN "User" made ON made.id = h.maker LEFT JOIN "MakerPage" page ON page."userId" = h.maker
    LEFT JOIN "Game" g ON g.id = h.game LEFT JOIN "User" w ON w.id = h.writer
    WHERE g.state IS DISTINCT FROM 'thrown_away' AND h.at > coalesce(CASE WHEN ${soon} THEN p."soonAt" ELSE p."dailyAt" END, 'epoch')
      AND (${soon} OR ${day}::timestamptz IS NOT NULL AND (p."dailyAt" IS NULL OR p."dailyAt" < ${day}::timestamptz))
      AND (h.writer IS NULL OR w.status = 'active' AND w.id <> p.id AND ${apartSql(sql`p.id`, sql`w.id`)})
    GROUP BY p.id, p.email, p.language, p."soonAt", p."dailyAt", p."changedAt", h.kind, s.studio, h.maker, page.name, made.name, h.game, g.name, g.slug
    ORDER BY min(min(h.at)) OVER (PARTITION BY p.id), p.id, array_position(${[...NOTICE_KINDS]}::text[], h.kind), name, g.slug`);
  const people = new Map<string, Due>();
  for (const { userId, email, language, soon, soonAt, dailyAt, changedAt, ...news } of rows) {
    const one = people.get(userId) ?? { userId, email, language, news: [], soon: false, daily: false, until, was: { soonAt, dailyAt, changedAt } };
    one.news.push(news);
    one[soon ? "soon" : "daily"] = true;
    people.set(userId, one);
  }
  return [...people.values()];
}

/** Whether one more email about news may go today. */
export const roomForNews = async (clock: Clock = systemClock) =>
  (await createRateLimiter(prisma(), clock).hit("mail:maker-notices:" + new Date(clock.epochMs()).toISOString().slice(0, 10), MOST_A_DAY)).allowed;

/**
 * Keeps that they are told, before the email goes. False when someone else told them, or when they picked something, changed their
 * address, are leaving or were paused since the news was read. Then the next hour looks again.
 */
export async function claimNews({ userId, email, soon, daily, until, was }: Due, clock: Clock = systemClock) {
  return prisma().$transaction(async tx => {
    // Held first, so the insert reads what a deletion or a new address that was being saved left behind.
    await tx.$queryRaw`SELECT 1 FROM "User" WHERE id = ${userId} FOR SHARE`;
    return await tx.$executeRaw(sql`
      INSERT INTO "MakerNotices" ("userId", "soonAt", "dailyAt")
      SELECT u.id, ${soon ? until : was.soonAt}::timestamptz, ${daily ? until : was.dailyAt}::timestamptz FROM "User" u
      WHERE u.id = ${userId} AND u.email = ${email} AND ${reachable(new Date(clock.epochMs()))}
      ON CONFLICT ("userId") DO UPDATE SET "soonAt" = excluded."soonAt", "dailyAt" = excluded."dailyAt"
      WHERE "MakerNotices"."soonAt" IS NOT DISTINCT FROM ${was.soonAt}::timestamptz AND "MakerNotices"."dailyAt" IS NOT DISTINCT FROM ${was.dailyAt}::timestamptz
        AND "MakerNotices"."changedAt" IS NOT DISTINCT FROM ${was.changedAt}::timestamptz`) === 1;
  });
}

/** The email surely didn't go, so the news waits for the next hour. */
export async function unclaimNews({ userId, soon, daily, until, was }: Due) {
  await prisma().makerNotices.updateMany({
    where: { userId, ...soon && { soonAt: until }, ...daily && { dailyAt: until } }, data: { soonAt: was.soonAt, dailyAt: was.dailyAt },
  });
}
