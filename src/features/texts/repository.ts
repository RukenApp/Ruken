import { chicagoDayOf, systemClock, type Clock } from "../../lib/clock.ts";
import { prisma } from "../../lib/server/db.ts";
import { Prisma } from "../../lib/server/generated/prisma/client.ts";
import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import type { TextLine } from "../../lib/server/text.ts";
import { fingerprint, receipted, type Player } from "../actions/actions.ts";
import { visibleAges } from "../games/games.ts";
import { untilSql } from "../playtest/playtest.ts";
import { apartSql } from "../people/people.ts";
import { TEXT_KINDS, type TextChoices, type TextKind } from "./kinds.ts";

const { sql } = Prisma;

/** A notice older than this is no news any more. Longer than a night, so one that waits for the morning still goes. */
const FRESH_MS = 2 * 86_400_000;
/** The most notices one run sends. The rest go an hour later. */
const MOST = 200;

/** Whether the newest choice of a kind is a yes. */
const saidYes = (person: Prisma.Sql, kind: Prisma.Sql) => sql`(SELECT c.yes FROM "TextChoice" c
  WHERE c."userId" = ${person} AND c.kind = ${kind} ORDER BY c.id DESC LIMIT 1) IS TRUE`;
/** Whether this line may text the account "u": no STOP stands from the number it has now. */
const notStopped = (line: TextLine) => sql`NOT EXISTS (SELECT 1 FROM "TextStop" s
  WHERE s."userId" = u.id AND s.line = ${line} AND s."phoneNumber" = u."phoneNumber")`;

/** Whether the account "u" may use Ruken: not leaving, not closed for good and not on a break we gave it. */
const welcome = (now: Date) => sql`u.status = 'active' AND NOT EXISTS (SELECT 1 FROM "AccountHold" h
  WHERE h."userId" = u.id AND h."liftedAt" IS NULL AND (h.until IS NULL OR h.until > ${now}))`;

export async function choicesOf(userId: string): Promise<TextChoices> {
  const [row] = await prisma().$queryRaw<{ on: TextKind[]; account: boolean; news: boolean }[]>(sql`
    SELECT array(SELECT kind::text FROM (SELECT DISTINCT ON (kind) kind, yes FROM "TextChoice"
        WHERE "userId" = u.id ORDER BY kind, id DESC) newest WHERE yes) AS "on",
      NOT ${notStopped("account")} AS account, NOT ${notStopped("news")} AS news
    FROM "User" u WHERE u.id = ${userId}`);
  return {
    on: Object.fromEntries(TEXT_KINDS.map(kind => [kind, !!row?.on.includes(kind)])) as TextChoices["on"],
    stopped: row?.account ? "account" : row?.news ? "news" : null,
  };
}

/** `shown` is every word the person read beside the switch. It is kept with a yes, and so is their time zone. */
export async function chooseText(
  { userId }: Player,
  id: string,
  { kind, on, zone }: { kind: TextKind; on: boolean; zone: string | null },
  shown: string,
  clock = systemClock,
) {
  return receipted(
    {
      userId,
      id,
      kind: "text-choice",
      fingerprint: await fingerprint("text-choice", { kind, on, zone }),
      limit: () => createRateLimiter(prisma(), clock).hit("api:texts:" + userId, { max: 30, windowMs: 60_000 }),
    },
    async (tx, at) => {
      await tx.textChoice.create({
        data: { userId, kind, yes: on, by: "settings", at, ...(on && { words: shown, zone }) },
      });
      return { result: { on } };
    },
    clock,
  );
}

/** Someone texted STOP to one of our numbers. It turns every notice off. A number that is no account's changes nothing. */
export async function heardStop(phoneNumber: string, line: TextLine, clock = systemClock) {
  const at = new Date(clock.epochMs());
  await prisma().$transaction(async tx => {
    // Held, so a STOP and a deletion of the account can't pass each other.
    const [user] = await tx.$queryRaw<
      { id: string }[]
    >`SELECT id FROM "User" WHERE "phoneNumber" = ${phoneNumber} FOR UPDATE`;
    if (!user) return;
    const stop = { phoneNumber, at };
    await tx.textStop.upsert({
      where: { userId_line: { userId: user.id, line } },
      create: { userId: user.id, line, ...stop },
      update: stop,
    });
    await tx.$executeRaw(sql`INSERT INTO "TextChoice" ("userId", kind, yes, by, at)
      SELECT ${user.id}, kind, false, 'stop', ${at} FROM (SELECT DISTINCT ON (kind) kind, yes FROM "TextChoice"
        WHERE "userId" = ${user.id} ORDER BY kind, id DESC) newest WHERE yes`);
  });
}

/** Someone texted START. The number can text them again, and they pick what in Settings. */
export async function heardStart(phoneNumber: string, line: TextLine) {
  await prisma().textStop.deleteMany({ where: { line, phoneNumber } });
}

/** Where the people who want a notice live, as the time zones their browsers gave. */
export async function zonesToText(): Promise<string[]> {
  const rows = await prisma().$queryRaw<{ zone: string }[]>`SELECT DISTINCT zone FROM "TextChoice" WHERE yes`;
  return rows.map(({ zone }) => zone);
}

export interface Due {
  userId: string;
  phoneNumber: string;
  kind: Exclude<TextKind, "answer">;
  key: string;
  game: string;
  slug: string;
  maker: string;
  extra: string | null;
  language: string | null;
}

/**
 * The notices nobody was texted yet, oldest first, for people whose zone is one of these. Each came after the person's yes, is about a
 * game they may see, and is from nobody they blocked or muted. New extras of one game make one text, about the newest.
 */
export async function dueTexts(
  zones: string[],
  { opensAt, clock = systemClock }: { opensAt: Date | null; clock?: Clock },
): Promise<Due[]> {
  if (!zones.length) return [];
  const now = new Date(clock.epochMs()),
    fresh = new Date(now.getTime() - FRESH_MS),
    today = chicagoDayOf(now.getTime());
  return prisma().$queryRaw<Due[]>(sql`
    WITH wanting AS (
      SELECT u.id, u."phoneNumber", u.language, c.kind, c.at FROM (
        SELECT DISTINCT ON ("userId", kind) * FROM "TextChoice" ORDER BY "userId", kind, id DESC
      ) c JOIN "User" u ON u.id = c."userId"
      WHERE c.yes AND c.zone = ANY(${zones}) AND ${welcome(now)} AND u."phoneNumber" IS NOT NULL AND u."phoneNumberVerified"
        AND u."adultOn" <= ${today}::date AND ${notStopped("news")}
    ), found(person, kind, key, game, extra, at) AS (
      SELECT w.id, w.kind, p.id, p."gameId", NULL, p."decidedAt"
      FROM wanting w JOIN "Playtester" p ON p."userId" = w.id AND p.state = 'in' AND p.via IN ('ask', 'invite')
      JOIN "Game" g ON g.id = p."gameId"
      WHERE w.kind = 'playtest' AND p."decidedAt" > w.at
        AND ${untilSql(now, opensAt)}
      UNION ALL
      SELECT w.id, w.kind, s.id, s.id, NULL, s."releasedAt"
      FROM wanting w JOIN "Wishlist" l ON l."userId" = w.id JOIN "Game" s ON s.id = l."gameId"
      WHERE w.kind = 'wishlist' AND s."releasedAt" > greatest(w.at, l."addedAt")
      UNION ALL
      (SELECT DISTINCT ON (w.id, e."gameId") w.id, w.kind, e."gameId" || ':' || e.id, e."gameId", e.name, e."createdAt"
      FROM wanting w JOIN "GameExtra" e ON e."createdAt" > w.at
      WHERE w.kind = 'extra' AND e."createdAt" BETWEEN ${fresh} AND ${now} AND e."offAt" IS NULL AND (e."lastDay" IS NULL OR e."lastDay" >= ${today}::date)
        AND EXISTS (SELECT 1 FROM "ExtraPurchase" b WHERE b."userId" = w.id AND b."gameId" = e."gameId")
        AND NOT EXISTS (SELECT 1 FROM "ExtraPurchase" b WHERE b."userId" = w.id AND b."extraId" = e.id)
        AND NOT EXISTS (SELECT 1 FROM "GameStoreOff" o WHERE o."gameId" = e."gameId")
        AND NOT EXISTS (SELECT 1 FROM "TextSent" t WHERE t."userId" = w.id AND t.kind = 'extra'
          AND starts_with(t.key, e."gameId" || ':') AND t."sentAt" >= e."createdAt")
      ORDER BY w.id, e."gameId", e."createdAt" DESC, e.id DESC)
    )
    SELECT f.person AS "userId", w."phoneNumber", f.kind::text AS kind, f.key, g.name AS game, g.slug, coalesce(m.name, u.name) AS maker, f.extra, w.language
    FROM found f JOIN wanting w ON w.id = f.person AND w.kind = f.kind
    JOIN "Game" g ON g.id = f.game JOIN "User" u ON u.id = g."makerUserId" LEFT JOIN "MakerPage" m ON m."userId" = u.id
    WHERE f.at BETWEEN ${fresh} AND ${now} AND g.state = 'live' AND g."ageRating" IN (${Prisma.join(visibleAges({ ageBand: "adult" }))})
      AND u.status = 'active' AND u.id <> f.person AND ${apartSql(sql`f.person`, sql`u.id`, true)}
      AND NOT EXISTS (SELECT 1 FROM "TextSent" t WHERE t."userId" = f.person AND t.kind = f.kind::text AND t.key = f.key)
    ORDER BY f.at, f.person, f.key LIMIT ${MOST}`);
}

/**
 * Keeps that this text went out, before it does. False when it did already, or when the person has said no or STOP since. The row
 * never changes, so a text that may have gone is never sent again.
 */
export async function claimText({ userId, phoneNumber, kind, key }: Due, clock = systemClock) {
  const at = new Date(clock.epochMs());
  return prisma().$transaction(async tx => {
    // Held first, so the insert reads what a STOP, a new number or a deletion that was being saved left behind.
    await tx.$queryRaw`SELECT 1 FROM "User" WHERE id = ${userId} FOR SHARE`;
    return (
      (await tx.$executeRaw(sql`
    INSERT INTO "TextSent" (id, "userId", kind, key, line, "sentAt")
    SELECT ${crypto.randomUUID()}, u.id, ${kind}, ${key}, 'news', ${at} FROM "User" u
    WHERE u.id = ${userId} AND ${welcome(at)} AND u."phoneNumber" = ${phoneNumber}
      AND ${saidYes(sql`u.id`, sql`${kind}::"NoticeTextKind"`)} AND ${notStopped("news")}
    ON CONFLICT ("userId", kind, key) DO NOTHING`)) === 1
    );
  });
}

/**
 * Keeps that somebody is texted about one of our own answers, before it goes. Answers the number it goes to and the language they picked, or null when they never asked
 * for it, said STOP to the number our own texts come from, or were texted about this answer already.
 */
export async function claimAnswer(
  userId: string,
  messageId: string,
  clock = systemClock,
): Promise<{ phoneNumber: string; language: string | null } | null> {
  const at = new Date(clock.epochMs());
  return prisma().$transaction(async tx => {
    await tx.$queryRaw`SELECT 1 FROM "User" WHERE id = ${userId} FOR SHARE`;
    const sent = await tx.$executeRaw(sql`
    INSERT INTO "TextSent" (id, "userId", kind, key, line, "sentAt")
    SELECT ${crypto.randomUUID()}, u.id, 'answer', ${messageId}, 'account', ${at} FROM "User" u
    WHERE u.id = ${userId} AND ${welcome(at)} AND u."phoneNumber" IS NOT NULL AND u."phoneNumberVerified" AND u."adultOn" <= ${chicagoDayOf(at.getTime())}::date
      AND ${saidYes(sql`u.id`, sql`'answer'::"NoticeTextKind"`)} AND ${notStopped("account")}
    ON CONFLICT ("userId", kind, key) DO NOTHING`);
    if (!sent) return null;
    const { phoneNumber, language } = await tx.user.findUniqueOrThrow({
      where: { id: userId },
      select: { phoneNumber: true, language: true },
    });
    return phoneNumber === null ? null : { phoneNumber, language };
  });
}
