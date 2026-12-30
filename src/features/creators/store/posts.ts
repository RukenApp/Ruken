import { systemClock, type Clock } from "../../../lib/clock.ts";
import type { FileStore } from "../../../lib/files/store.ts";
import { prisma, type PrismaClient } from "../../../lib/server/db.ts";
import { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { createRateLimiter } from "../../../lib/server/rate-limit.ts";
import { ageBand, heldAt, type Viewer } from "../../accounts/accounts.ts";
import { visibleAges } from "../../games/games.ts";
import { apartSql, notApart } from "../../people/people.ts";
import { chicagoDay } from "../../record/record.ts";
import type { ClipType } from "../files.ts";
import { EMPTY_DRAFT_MS, LIMITS, STOP_ENDED_BY, UPLOADS_A_DAY, UPLOADS_MOST } from "../limits.ts";
import type { PostState, SeenPost } from "../ports.ts";
import type { NoClip } from "../posts.ts";
import { afterLock, canSee, clipIdOf, factsOf, type Asker, type PostRows, type Why } from "../states.ts";
import { STREAMS_SWITCH } from "./settings.ts";

type Tx = Prisma.TransactionClient;
type Settle = (files: FileStore) => Promise<void>;
/**
 * Locks a post as possible harm to a child, in the transaction it is given, which holds the post. Only `childsafety` has one, and it is above
 * `creators`. It writes rows and returns the file move for after the delete commits. The hourly job tries again
 * what failed: a delete that takes longer, or fails, would tell its creator that somebody reported the clip. For the same reason it takes no
 * `MakerPage`, as `holdPage()` does, and no `User` `FOR UPDATE`: the post is held already, and a lock that holds a page and then waits for the post
 * would never end. Every other lock of a fan clip takes the post first (section 8.1 of the Slice 10a spec).
 */
export type LockPost = (tx: Tx, postId: string, now: Date) => Promise<void | Settle>;
/** Who posts, and whether somebody under 18 may. */
type Poster = Pick<Viewer, "userId" | "ageBand"> & { young: boolean };

/** While its post is one of these a clip can change, unless it was sent already. */
const OPEN: readonly PostState[] = ["draft", "sent_back", "failed"];

type Row = Omit<PostRows, "creator" | "game"> &
  PostRows["game"] & { creatorId: string; adultOn: Date | null; here: boolean; stopped: boolean };
/** Both showing and starting a post apply the same rule about a reporter's last answer and repeats. */
export const openHarmOn = (ids: Prisma.Sql) => Prisma.sql`coalesce((SELECT json_agg(json_build_object(
    'last', (SELECT b."closedAs" FROM "CreatorReport" b WHERE b."userId" = r."userId" AND b.reason = 'child' AND b."closedAs" <> 'gone'
      ORDER BY b."closedAt" DESC, b."id" DESC LIMIT 1),
    'again', EXISTS (SELECT 1 FROM "CreatorReport" b WHERE b."postId" = r."postId" AND b.reason = 'child' AND b."closedAs" <> 'gone')))
  FROM "CreatorReport" r WHERE r.reason = 'child' AND r."closedAt" IS NULL AND r."postId" = ANY(${ids})), '[]')`;
/**
 * These posts as whoever asks may see them. One that isn't in the answer isn't there for them. All that says so is read here, in one question, for
 * clips and streams alike, as a clip that plays longer than its address is good asks it for each piece.
 */
export async function seenPosts(
  root: Parameters<typeof factsOf>[0],
  asker: Asker,
  ids: readonly string[],
  clock = systemClock,
): Promise<ReadonlyMap<string, SeenPost>> {
  const now = new Date(clock.epochMs());
  const rows = await prisma().$queryRaw<Row[]>(Prisma.sql`
    SELECT p.id, p.kind, p.state, p."creatorUserId" AS "creatorId", u."adultOn", g."makerUserId" AS "makerId", coalesce(g."ageRating", 'age_18') AS "ageRating",
      EXISTS (SELECT 1 FROM "LockedPostDeleted" d WHERE d."postId" = p.id) AS gone,
      CASE WHEN c."cameAt" IS NOT NULL THEN c.round END AS round, c."encodedAt" IS NOT NULL AS encoded, l."seenAt",
      p.kind = 'stream' AND EXISTS (SELECT 1 FROM "StaffSwitch" w WHERE w.name = ${STREAMS_SWITCH} AND w.off) AS "switchedOff",
      p.kind = 'stream' AND EXISTS (SELECT 1 FROM "StreamsStopped" t WHERE t."userId" = p."creatorUserId" AND t."endedAt" IS NULL) AS stopped,
      u.status = 'active' AND NOT EXISTS (SELECT 1 FROM "AccountHold" h WHERE h."userId" = u.id AND h."liftedAt" IS NULL
        AND (h.until IS NULL OR h.until > ${now}::timestamptz)) AS here,
      -- One that was accepted and comes out later isn't out.
      g.state = 'live' AND g."livePullId" IS NOT NULL AND (g."releasedAt" IS NULL OR g."releasedAt" <= ${now}::timestamptz) AS out,
      NOT EXISTS (SELECT 1 FROM "FanClipsOff" f WHERE f."gameId" = g.id) AS "takesPosts",
      NOT ${apartSql(Prisma.sql`p."creatorUserId"`, Prisma.sql`g."makerUserId"`)} AS apart,
      -- Only staff see a post for this, so it is asked for them alone.
      ${asker === "reports"}::boolean AND (EXISTS (SELECT 1 FROM "CreatorReport" r WHERE r."postId" = p.id)
        OR p.state = 'waiting' AND EXISTS (SELECT 1 FROM "AiFlag" f WHERE f.kind = 'fan_clip' AND f."decidedAt" IS NULL AND f."thingId" = p.id || '.' || c.round)
        OR p.state = 'sent_back' AND EXISTS (SELECT 1 FROM "Appeal" a WHERE a."subjectKind" = 'fan_clip' AND a."decidedAt" IS NULL AND a."subjectId" = p.id || '.' || c.round)) AS reported,
      -- One about any stream of theirs hides them all.
      ${openHarmOn(Prisma.sql`CASE WHEN p.kind = 'stream'
          THEN ARRAY(SELECT o.id FROM "CreatorPost" o WHERE o."creatorUserId" = p."creatorUserId" AND o.kind = 'stream') ELSE ARRAY[p.id] END`)} AS harm
    FROM "CreatorPost" p JOIN "User" u ON u.id = p."creatorUserId" JOIN "Game" g ON g.id = p."gameId"
      LEFT JOIN "FanClip" c ON c."postId" = p.id LEFT JOIN "LiveStream" l ON l."postId" = p.id
    WHERE p.id = ANY(${[...ids]}::text[])`);
  return new Map(
    rows.flatMap(({ creatorId, adultOn, here, stopped, makerId, ageRating, out, takesPosts, apart, ...post }) => {
      const seen = canSee(
        asker,
        factsOf(
          root,
          {
            ...post,
            creator: { id: creatorId, ageBand: ageBand(adultOn, clock), here, stopped },
            game: { makerId, ageRating, out, takesPosts, apart },
          },
          clock,
        ),
      );
      return seen ? [[post.id, seen] as const] : [];
    }),
  );
}

/**
 * The person's turn, and then everybody's: always in this order, and before any post. So two tabs can't both be the fifth of a day, nor two
 * people the hundredth.
 */
async function takeTurns(tx: Tx, userId: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`fan-clips:${userId}`}, 0))`;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended('fan-clips', 0))`;
}

/** The game this person can post a clip of now, or why they can't: section 3.1 of the Slice 10a spec. */
async function gameFor(
  tx: Tx,
  { userId, ageBand, young }: Poster,
  where: { slug: string } | { id: string },
  now: Date,
): Promise<{ id: string } | { problem: NoClip }> {
  const person = await tx.user.findFirst({
    where: { id: userId, status: "active", holds: { none: heldAt(now) } },
    select: { adultOn: true },
  });
  if (!person) return { problem: "game" };
  if (!person.adultOn || (ageBand !== "adult" && !young)) return { problem: "age" };
  const game = await tx.game.findFirst({
    // One that was accepted and comes out later isn't out, also for whoever tests it.
    where: {
      ...where,
      state: "live",
      livePullId: { not: null },
      OR: [{ releasedAt: null }, { releasedAt: { lte: now } }],
      ageRating: { in: visibleAges({ ageBand }) },
      maker: notApart(userId),
    },
    select: { id: true, fanClipsOff: { select: { gameId: true } } },
  });
  return !game ? { problem: "game" } : game.fanClipsOff ? { problem: "off" } : { id: game.id };
}

type Counts = Record<"atOnce" | "hour" | "day" | "kept" | "everybody" | "newPeople", number> & {
  ours: boolean;
  shown: boolean;
};
/**
 * What counts for each limit of section 3.5 now. A clip in the place of another counts as a new one, and the first of a post doesn't count
 * twice. `sending` is a draft that is being sent or given back, which isn't counted among the drafts then. Everybody waits while this reads, so
 * it reads no table whole.
 */
export async function countsOf(tx: Tx, userId: string, now: Date, sending = ""): Promise<Counts> {
  const today = chicagoDay(now).from,
    hour = new Date(now.getTime() - 60 * 60_000),
    fresh = new Date(now.getTime() - EMPTY_DRAFT_MS);
  const since = hour < today ? hour : today;
  const [counts] = await tx.$queryRaw<Counts[]>`
    WITH mine AS (
      SELECT "createdAt" AS "at" FROM "CreatorPost" WHERE "creatorUserId" = ${userId} AND "kind" = 'clip' AND "createdAt" >= ${since}::timestamptz
      UNION ALL
      SELECT s."at" FROM "FanClipSent" s JOIN "CreatorPost" p ON p."id" = s."postId"
      WHERE p."creatorUserId" = ${userId} AND s."at" >= ${since}::timestamptz
        AND EXISTS (SELECT FROM "FanClipSent" b WHERE b."postId" = s."postId" AND b."round" < s."round")
    ), everybody AS (
      SELECT (SELECT p."creatorUserId" FROM "CreatorPost" p WHERE p."id" = s."postId") AS "who"
      FROM "FanClipSent" s WHERE s."at" >= ${today}::timestamptz
      UNION ALL
      SELECT p."creatorUserId" FROM "CreatorPost" p JOIN "FanClip" c ON c."postId" = p."id"
      WHERE p."state" = 'draft' AND p."createdAt" >= ${today}::timestamptz AND p."id" <> ${sending}
        AND (c."cameAt" IS NOT NULL OR p."createdAt" > ${fresh}::timestamptz)
    ), shown AS (
      SELECT DISTINCT "creatorUserId" AS "who" FROM "CreatorPost"
      WHERE "kind" = 'clip' AND "shownAt" IS NOT NULL AND "creatorUserId" IN (SELECT "who" FROM everybody UNION SELECT ${userId}::text)
    )
    SELECT
      (SELECT count(*) FROM "CreatorPost" WHERE "creatorUserId" = ${userId} AND "kind" = 'clip' AND "state" IN ('making', 'waiting'))::int AS "atOnce",
      (SELECT count(*) FROM mine WHERE "at" > ${hour}::timestamptz)::int AS "hour",
      (SELECT count(*) FROM mine WHERE "at" >= ${today}::timestamptz)::int AS "day",
      (SELECT count(*) FROM "CreatorPost" p WHERE p."creatorUserId" = ${userId} AND p."kind" = 'clip' AND p."state" <> 'deleted'
        AND NOT EXISTS (SELECT FROM "LockedPostDeleted" l WHERE l."postId" = p."id"))::int AS "kept",
      (SELECT count(*) FROM everybody)::int AS "everybody",
      (SELECT count(*) FROM everybody WHERE "who" NOT IN (SELECT "who" FROM shown))::int AS "newPeople",
      EXISTS (SELECT FROM "CreatorNotice" WHERE "userId" = ${userId} AND "kind" = 'failed' AND "why" = 'ours' AND "at" >= ${today}::timestamptz) AS "ours",
      EXISTS (SELECT FROM shown WHERE "who" = ${userId}) AS "shown"`;
  return counts!;
}
/** The limit that one more clip would go over. `adds`: it counts as a new one of theirs. `keeps`: it is one more post. */
function overLimit(now: Counts, { adds, keeps }: { adds: boolean; keeps: boolean }): NoClip | null {
  if (now.atOnce >= LIMITS.atOnce) return "at_once";
  if (keeps && now.kept >= LIMITS.kept) return "kept";
  // The first of a day that failed and was our fault takes one off their five.
  if (adds && now.day - Number(now.ours) >= LIMITS.aDay) return "day";
  if (adds && now.hour >= LIMITS.anHour) return "hour";
  return now.everybody >= LIMITS.everybodyADay || (!now.shown && now.newPeople >= LIMITS.newPeopleADay) ? "busy" : null;
}

/** Makes a draft. Their empty one for the same file and game is given back instead while it still has its place, so a second press uses up nothing. */
export const addDraft = (
  poster: Poster,
  { game, bytes, type }: { game: string; bytes: number; type: string },
  now: Date,
) =>
  prisma().$transaction(async tx => {
    await takeTurns(tx, poster.userId);
    const found = await gameFor(tx, poster, { slug: game }, now);
    if ("problem" in found) return found;
    const empty = await tx.creatorPost.findFirst({
      where: {
        creatorUserId: poster.userId,
        gameId: found.id,
        kind: "clip",
        state: "draft",
        createdAt: { gt: new Date(now.getTime() - EMPTY_DRAFT_MS) },
        clip: { uploads: 0, type, bytes },
      },
      orderBy: { createdAt: "desc" },
      select: { id: true },
    });
    const problem = overLimit(await countsOf(tx, poster.userId, now, empty?.id), { adds: !empty, keeps: !empty });
    if (problem) return { problem };
    return (
      empty ??
      tx.creatorPost.create({
        data: {
          kind: "clip",
          state: "draft",
          creatorUserId: poster.userId,
          gameId: found.id,
          createdAt: now,
          clip: { create: { type, bytes } },
        },
        select: { id: true },
      })
    );
  });

/** A clip of this person's as it is now, held until the transaction ends. Null when they have no such clip, or have deleted it. */
async function holdOwn(tx: Tx, userId: string, postId: string) {
  const [held] = await tx.$queryRaw<{ state: PostState; gameId: string; sentAt: Date | null }[]>`
    SELECT "state"::text AS "state", "gameId", "sentAt" FROM "CreatorPost"
    WHERE "id" = ${postId} AND "creatorUserId" = ${userId} AND "kind" = 'clip' AND "state" <> 'deleted' FOR NO KEY UPDATE`;
  // The rest is read once it is held, or it could be from before the wait.
  if (!held || (await tx.lockedPostDeleted.count({ where: { postId } }))) return null;
  const { round, cameAt, type } = await tx.fanClip.findUniqueOrThrow({
    where: { postId },
    select: { round: true, cameAt: true, type: true },
  });
  const sent = (await tx.fanClipSent.count({ where: { postId, round } })) > 0;
  return {
    ...held,
    round,
    type: type as ClipType,
    isHere: cameAt !== null,
    isOpen: OPEN.includes(held.state) && !sent,
  };
}

/** Keeps the words of a clip that wasn't sent yet, and sends it with them. The words stay when it can't be sent now. */
export const saveClip = (
  poster: Poster,
  postId: string,
  { says, send }: { says: string | null; send: boolean },
  now: Date,
) =>
  prisma().$transaction(
    async (tx): Promise<"kept" | "missing" | "changed" | { problem: NoClip } | { round: number; type: ClipType }> => {
      if (send) await takeTurns(tx, poster.userId);
      const own = await holdOwn(tx, poster.userId, postId);
      if (!own) return "missing";
      if (!own.isOpen) return "changed";
      await tx.fanClip.update({ where: { postId }, data: { says } });
      if (!send) return "kept";
      if (!own.isHere) return "changed";
      const found = await gameFor(tx, poster, { id: own.gameId }, now);
      if ("problem" in found) return found;
      // A draft counted as theirs when it was made. One in the place of another counts now.
      const problem = overLimit(await countsOf(tx, poster.userId, now, postId), {
        adds: own.state !== "draft",
        keeps: false,
      });
      if (problem) return { problem };
      // Each time it is sent is later than the last, whatever the clock says.
      const at = new Date(Math.max(now.getTime(), (own.sentAt?.getTime() ?? 0) + 1));
      await tx.fanClipSent.create({ data: { postId, round: own.round, at } });
      await tx.creatorPost.update({ where: { id: postId }, data: { state: "making", sentAt: at, why: null } });
      return { round: own.round, type: own.type };
    },
  );

/**
 * Deletes a clip of theirs, and says which of its files go: all, all but what our AI looked at, or none, as its case needs them.
 * Null when there is nothing to delete. One that somebody reported as possible harm to a child, with no answer yet, is locked first, and all
 * of it or nothing is saved: the database refuses the row below for a clip that `lock` left unlocked.
 */
export const dropOwn = (userId: string, postId: string, lock: LockPost, now: Date) =>
  prisma().$transaction(async (tx): Promise<"all" | "but_look" | "none" | Settle | null> => {
    const own = await holdOwn(tx, userId, postId);
    if (!own) return null;
    const open = { postId, closedAt: null },
      harm = own.state !== "locked" && (await tx.creatorReport.count({ where: { ...open, reason: "child" } })) > 0;
    if (harm || own.state === "locked") {
      const settle = harm ? await lock(tx, postId, now) : undefined;
      await tx.lockedPostDeleted.create({ data: { postId, at: now } });
      return typeof settle === "function" ? settle : "none";
    }
    await tx.creatorPost.update({ where: { id: postId }, data: { state: "deleted" } });
    await tx.fanClip.update({ where: { postId }, data: { says: null } });
    if (own.state === "waiting")
      await tx.aiFlag.updateMany({
        where: { kind: "fan_clip", thingId: clipIdOf(postId, own.round), decidedAt: null },
        data: { decision: "gone", decidedAt: now },
      });
    await tx.creatorReport.updateMany({ where: open, data: { closedAt: now, closedAs: "gone" } });
    // Once anything of it was sent, a look or a lock can still be open, also of a clip that another took the place of. The sweep knows when none is.
    return own.state === "draft" ? "all" : "but_look";
  });

/** The clips that nobody sent for a day: a draft since it was made, and a new one in the place of another since it was here. */
export async function unsentSince(before: Date): Promise<{ id: string; userId: string }[]> {
  const drafts = await prisma().$queryRaw<{ id: string; userId: string }[]>`
    SELECT "id", "creatorUserId" AS "userId" FROM "CreatorPost" WHERE "state" = 'draft' AND "createdAt" < ${before}::timestamptz ORDER BY "id" LIMIT 1000`;
  const again = await prisma().$queryRaw<{ id: string; userId: string }[]>`
    SELECT p."id", p."creatorUserId" AS "userId" FROM "CreatorPost" p JOIN "FanClip" c ON c."postId" = p."id"
    WHERE p."state" IN ('sent_back', 'failed') AND c."cameAt" < ${before}::timestamptz
      AND NOT EXISTS (SELECT FROM "FanClipSent" s WHERE s."postId" = c."postId" AND s."round" = c."round")
    ORDER BY p."id" LIMIT 1000`;
  return [...drafts, ...again];
}
/** Lets go of one of those, and answers the folder of its files. A draft goes whole. Any other keeps its words and its state, and only its new file goes. */
export const dropUnsent = (userId: string, postId: string, before: Date) =>
  prisma().$transaction(async tx => {
    const own = await holdOwn(tx, userId, postId);
    if (!own?.isOpen) return null;
    if (own.state === "draft") {
      await tx.creatorPost.update({ where: { id: postId }, data: { state: "deleted" } });
      await tx.fanClip.update({ where: { postId }, data: { says: null } });
      return `fan/${postId}/`;
    }
    // Another one can have come meanwhile, which has its own day.
    const { count } = await tx.fanClip.updateMany({
      where: { postId, cameAt: { lt: before } },
      data: { cameAt: null },
    });
    return count ? `fan/${postId}/${own.round}/` : null;
  });

/** Adds one to a post's day. */
export async function addToDay(postId: string, what: "watched" | "played", now: Date): Promise<void> {
  const one = { watched: Number(what === "watched"), played: Number(what === "played") };
  await prisma().$executeRaw`
    INSERT INTO "PostDay" ("postId", "day", "watched", "played") VALUES (${postId}, ${chicagoDay(now).day}::date, ${one.watched}, ${one.played})
    ON CONFLICT ("postId", "day") DO UPDATE SET "watched" = "PostDay"."watched" + EXCLUDED."watched", "played" = "PostDay"."played" + EXCLUDED."played"`;
}

/** The post comes first, before its case or files. Never copy a stream title into a case. */
export async function postForCase(tx: Tx, id: string, hold = true) {
  if (hold) await tx.$queryRaw`SELECT id FROM "CreatorPost" WHERE id = ${id} FOR NO KEY UPDATE`;
  return tx.creatorPost.findUnique({
    where: { id },
    select: {
      id: true,
      state: true,
      kind: true,
      gameId: true,
      creatorUserId: true,
      why: true,
      shownAt: true,
      sentAt: true,
      lockedAt: true,
      downAt: true,
      downById: true,
      game: { select: { name: true, makerUserId: true } },
      deletedWhileLocked: { select: { at: true } },
      reports: { where: { closedAt: null }, select: { userId: true, reason: true } },
      clip: { select: { type: true, round: true, encodedAt: true, sizes: true, says: true } },
      stream: {
        select: {
          place: true,
          startedAt: true,
          seenAt: true,
          endedAt: true,
          channel: { select: { name: true, placeUserId: true } },
        },
      },
    },
  });
}

type HeldPost = NonNullable<Awaited<ReturnType<typeof postForCase>>>;

/** The post is held. A stream that was taken down may already have a stop of its own. */
export async function toLock(tx: Tx, post: HeldPost, now: Date) {
  const { id: postId, creatorUserId: userId } = post;
  await tx.creatorPost.update({ where: { id: postId }, data: { state: "locked", lockedAt: now } });
  if (post.kind === "clip") {
    await tx.fanClip.update({ where: { postId }, data: { encodedAt: null } });
    if (post.clip)
      await tx.aiFlag.updateMany({
        where: { kind: "fan_clip", thingId: clipIdOf(postId, post.clip.round), decidedAt: null },
        data: { decision: "locked", decidedAt: now },
      });
  } else {
    await tx.liveStream.updateMany({ where: { postId, endedAt: null }, data: { endedAt: now } });
    if (!(await tx.streamsStopped.count({ where: { postId, endedAt: null } })))
      await tx.streamsStopped.create({ data: { postId, userId, at: now } });
  }
  await tx.creatorReport.updateMany({ where: { postId, closedAt: null }, data: { closedAt: now, closedAs: "locked" } });
}

export type RestOfLook = { to: "shown" } | { to: "sent_back"; why: Why };

/** Only a clip never shown or sent back needs the rest of the look. Keep earlier reasons and dates. */
export async function fromLock(tx: Tx, post: HeldPost, rest: RestOfLook, now: Date): Promise<PostState> {
  const state = afterLock({ ...post, gone: !!post.deletedWhileLocked }, rest.to);
  const { id: postId } = post;
  await tx.creatorPost.update({
    where: { id: postId, state: "locked" },
    data: {
      state,
      lockedAt: null,
      ...(state === "shown" && !post.shownAt && { shownAt: now }),
      ...(state === "sent_back" && !post.why && rest.to === "sent_back" && { why: rest.why }),
    },
  });
  if (post.clip)
    await tx.fanClip.update({
      where: { postId },
      data: state === "deleted" ? { says: null } : { failed: null, tries: 0 },
    });
  if (post.deletedWhileLocked) {
    if (state === "ended")
      await tx.streamsStopped.updateMany({
        where: { postId, endedAt: null },
        data: { endedAt: now, endedById: STOP_ENDED_BY },
      });
    await tx.postDay.deleteMany({ where: { postId } });
  }
  await tx.creatorReport.updateMany({
    where: { postId, closedAs: "locked", closedAt: post.lockedAt },
    data: { closedAs: "left_up" },
  });
  return state;
}

/**
 * The number of the clip that is here and of the upload that began last, of a post of theirs that takes a file now. It holds the post, so
 * nothing sends, locks or deletes it meanwhile.
 */
async function takesFile(tx: Tx, userId: string, postId: string) {
  const [post] = await tx.$queryRaw<
    { id: string }[]
  >`SELECT "id" FROM "CreatorPost" WHERE "id" = ${postId} AND "creatorUserId" = ${userId}
    AND "kind" = 'clip' AND "state" IN ('draft', 'sent_back', 'failed') FOR NO KEY UPDATE`;
  return post ? tx.fanClip.findUnique({ where: { postId }, select: { round: true, uploads: true } }) : null;
}

/**
 * The number of an upload that starts now, which no other gets. `missing`: there is no such post of theirs that takes a file. `most`: this post
 * had all its twenty. `day`: five of it began today. Both are asked once the post is known to be theirs, so nobody can use up what another has.
 */
export const startUpload = (userId: string, postId: string, clock: Clock) =>
  prisma().$transaction(async (tx): Promise<number | "missing" | "most" | "day"> => {
    const clip = await takesFile(tx, userId, postId);
    if (!clip) return "missing";
    if (clip.uploads >= UPLOADS_MOST) return "most";
    const key = `api:fan-clip:${postId}:${chicagoDay(new Date(clock.epochMs())).day}`;
    if (
      !(await createRateLimiter(tx as PrismaClient, clock).hit(key, { max: UPLOADS_A_DAY, windowMs: 24 * 60 * 60_000 }))
        .allowed
    )
      return "day";
    const { uploads } = await tx.fanClip.update({
      where: { postId },
      data: { uploads: { increment: 1 } },
      select: { uploads: true },
    });
    return uploads;
  });

/**
 * Puts a file that is whole in its post. Null when the post takes none any more, or another upload began since, and then nothing changes.
 * `before` is the number of the clip whose place it takes, or 0, and `sent` says that it was sent once, so our AI looked at it or still can.
 */
export const keepUpload = (
  userId: string,
  postId: string,
  { round, type, bytes }: { round: number; type: string; bytes: number },
  now: Date,
) =>
  prisma().$transaction(async tx => {
    const clip = await takesFile(tx, userId, postId);
    if (clip?.uploads !== round) return null;
    const before = clip.round;
    await tx.fanClip.update({
      where: { postId },
      data: {
        round,
        type,
        bytes,
        cameAt: now,
        failed: null,
        width: null,
        height: null,
        durationMs: null,
        sizes: [],
        encodedAt: null,
        tries: 0,
      },
    });
    return { before, sent: (await tx.fanClipSent.count({ where: { postId, round: before } })) > 0 };
  });
