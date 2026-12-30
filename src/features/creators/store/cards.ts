import { chicagoDayOf, systemClock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { ageBand } from "../../accounts/accounts.ts";
import { apartSql } from "../../people/people.ts";
import { gate, SINCE } from "../gates.ts";
import { LIMITS, LIVE_FOR_MS } from "../limits.ts";
import type { Place, PostCard, PostKind, PostState, SignedPost } from "../ports.ts";
import { canSee, factsOf, type Asker, type OpenHarm, type PostRows } from "../states.ts";
import { STREAMS_SWITCH } from "./settings.ts";

/**
 * Which posts are wanted. `games`: of each, who is live and the newest clips, `most` of either. `people`: what these people show since then.
 * `person`: all of one creator's.
 */
type Wanted =
  | { posts: readonly string[] }
  | { games: readonly string[]; most: number }
  | { people: readonly string[]; since: Date; most: number }
  | { person: string };
/** The newest streams of one creator that are read. They can have 20 a day. */
const STREAMS_OF_ONE = 50;

/** How often the clips on a profile were watched. Only the posts this reader can open reach the count. */
export async function watchedOf(clips: readonly SignedPost[]): Promise<ReadonlyMap<string, number>> {
  if (!clips.length) return new Map();
  const days = await prisma().postDay.groupBy({
    by: ["postId"],
    where: { postId: { in: clips.map(clip => clip.post) } },
    _sum: { watched: true },
  });
  return new Map(days.map(day => [day.postId, day._sum.watched ?? 0]));
}

type Row = Pick<PostRows, "id" | "gone" | "round" | "seenAt" | "encoded" | "reported" | "switchedOff"> &
  Pick<PostRows["game"], "makerId" | "ageRating" | "out" | "takesPosts" | "apart"> & {
    kind: PostKind;
    state: PostState;
    shownAt: Date | null;
    harm: OpenHarm[];
    creatorId: string;
    adultOn: Date | null;
    here: boolean;
    stopped: boolean;
    creatorName: string;
    handle: string | null;
    photoKey: string | null;
    following: boolean;
    gameId: string;
    slug: string;
    gameName: string;
    says: string | null;
    durationMs: number | null;
    sizes: number[] | null;
    wide: boolean;
    place: Place | null;
    channel: string | null;
    startedAt: Date | null;
    endedAt: Date | null;
    title: string | null;
    watching: number | null;
  } & PostCard["marks"];

/**
 * Posts with what their cards show, the newest first, and only those that whoever asks can see. It is one question, whatever is wanted. What
 * surely nobody sees is left out as it looks for the newest, so that it doesn't take the place of others. Who sees the rest only `canSee()` says.
 */
export async function cardsOf(
  root: Parameters<typeof factsOf>[0],
  asker: Asker,
  wanted: Wanted,
  clock = systemClock,
): Promise<PostCard[]> {
  const now = new Date(clock.epochMs()),
    fresh = new Date(now.getTime() - LIVE_FOR_MS),
    person = asker === "reports" ? null : asker,
    me = person?.userId ?? null;
  const here = Prisma.sql`(u."status" = 'active' AND NOT EXISTS (SELECT FROM "AccountHold" h
    WHERE h."userId" = u."id" AND h."liftedAt" IS NULL AND (h."until" IS NULL OR h."until" > ${now}::timestamptz)))`;
  const left = person ? [...person.apart.apart, ...person.apart.muted] : [];
  // Match harmHides before LIMIT, including repeat reports and a reporter whose last was left up.
  const others = Prisma.sql`p."creatorUserId" <> ALL(${left}::text[])
    AND EXISTS (SELECT FROM "User" u WHERE u."id" = p."creatorUserId" AND ${here}
      AND (p."kind" = 'clip' AND ${gate(root, "young", undefined, SINCE, clock)}::boolean OR u."adultOn" <= ${chicagoDayOf(clock.epochMs())}::date))
    AND ${apartSql(Prisma.sql`p."creatorUserId"`, Prisma.sql`game."makerUserId"`)}
    AND NOT EXISTS (SELECT FROM harm h WHERE h."last" IS DISTINCT FROM 'left_up' AND NOT h."again"
      AND (p."kind" = 'clip' AND h."postId" = p."id"
        OR p."kind" = 'stream' AND h."kind" = 'stream' AND h."creatorUserId" = p."creatorUserId"))`;
  const newest = Prisma.sql`ORDER BY p."shownAt" DESC, p."id"`;
  const which =
    "posts" in wanted
      ? Prisma.sql`SELECT unnest(${[...new Set(wanted.posts)]}::text[]) AS "id"`
      : "games" in wanted
        ? Prisma.sql`
      SELECT o."id" FROM unnest(${[...new Set(wanted.games)]}::text[]) AS a("gameId") JOIN "Game" game ON game."id" = a."gameId" CROSS JOIN LATERAL (
        (SELECT p."id" FROM "CreatorPost" p JOIN "LiveStream" s ON s."postId" = p."id"
          WHERE p."gameId" = a."gameId" AND p."state" = 'live' AND s."seenAt" >= ${fresh}::timestamptz AND ${others} ${newest} LIMIT ${wanted.most}::int)
        UNION ALL
        (SELECT p."id" FROM "CreatorPost" p JOIN "FanClip" c ON c."postId" = p."id"
          WHERE p."gameId" = a."gameId" AND p."state" = 'shown' AND c."encodedAt" IS NOT NULL AND ${others} ${newest} LIMIT ${wanted.most}::int)) o`
        : "people" in wanted
          ? Prisma.sql`
      SELECT p."id" FROM "CreatorPost" p JOIN "Game" game ON game."id" = p."gameId" LEFT JOIN "LiveStream" s ON s."postId" = p."id" LEFT JOIN "FanClip" c ON c."postId" = p."id"
      WHERE game."ageRating" <> 'age_18' AND p."creatorUserId" = ANY(${[...new Set(wanted.people)]}::text[]) AND p."shownAt" >= ${wanted.since}::timestamptz AND ${others}
        AND (p."state" = 'shown' AND c."encodedAt" IS NOT NULL OR p."state" = 'live' AND s."seenAt" >= ${fresh}::timestamptz)
      ${newest} LIMIT ${wanted.most}::int`
          : Prisma.sql`
      (SELECT p."id" FROM "CreatorPost" p WHERE p."creatorUserId" = ${wanted.person} AND p."kind" = 'clip' AND p."state" <> 'deleted'
        ORDER BY p."createdAt" DESC, p."id" LIMIT ${LIMITS.kept}::int)
      UNION ALL
      (SELECT p."id" FROM "CreatorPost" p WHERE p."creatorUserId" = ${wanted.person} AND p."kind" = 'stream' ORDER BY p."createdAt" DESC, p."id" LIMIT ${STREAMS_OF_ONE}::int)`;
  const rows = await prisma().$queryRaw<Row[]>(Prisma.sql`
    WITH harm AS MATERIALIZED (
      SELECT r."postId", o."kind", o."creatorUserId",
        (SELECT a."closedAs" FROM "CreatorReport" a WHERE a."userId" = r."userId" AND a."reason" = 'child' AND a."closedAs" <> 'gone'
          ORDER BY a."closedAt" DESC, a."id" DESC LIMIT 1) AS "last",
        EXISTS (SELECT FROM "CreatorReport" b WHERE b."postId" = r."postId" AND b."reason" = 'child' AND b."closedAs" <> 'gone') AS "again"
      FROM "CreatorReport" r JOIN "CreatorPost" o ON o."id" = r."postId" WHERE r."reason" = 'child' AND r."closedAt" IS NULL
    ), wanted AS (${which})
    SELECT p."id", p."kind"::text AS "kind", p."state"::text AS "state", p."shownAt",
      EXISTS (SELECT FROM "LockedPostDeleted" d WHERE d."postId" = p."id") AS "gone",
      -- For a stream, a report of any of its creator's.
      COALESCE((SELECT json_agg(json_build_object('last', h."last", 'again', h."again")) FROM harm h
        WHERE CASE WHEN p."kind" = 'clip' THEN h."postId" = p."id" ELSE h."kind" = 'stream' AND h."creatorUserId" = p."creatorUserId" END), '[]') AS "harm",
      -- Only staff see a post for this, so it is asked for them alone.
      ${asker === "reports"}::boolean AND EXISTS (SELECT FROM "CreatorReport" r WHERE r."postId" = p."id") AS "reported",
      EXISTS (SELECT FROM "StaffSwitch" w WHERE w."name" = ${STREAMS_SWITCH} AND w."off") AS "switchedOff",
      CASE WHEN c."cameAt" IS NOT NULL THEN c."round" END AS "round", c."encodedAt" IS NOT NULL AS "encoded",
      c."says", c."durationMs", c."sizes", COALESCE(c."width" > c."height", false) AS "wide",
      s."place", s."seenAt", s."endedAt", s."title", s."watching",
      CASE WHEN n."unlinkedAt" IS NULL THEN n."name" END AS "channel", CASE WHEN n."unlinkedAt" IS NULL THEN s."startedAt" END AS "startedAt",
      p."creatorUserId" AS "creatorId", u."adultOn", ${here} AS "here",
      EXISTS (SELECT FROM "StreamsStopped" t WHERE t."userId" = p."creatorUserId" AND t."endedAt" IS NULL) AS "stopped",
      COALESCE(m."name", u."name") AS "creatorName", CASE WHEN m."listed" THEN m."handle" END AS "handle", CASE WHEN m."listed" THEN m."photoKey" END AS "photoKey",
      m."listed" IS TRUE AND EXISTS (SELECT FROM "MakerFollow" f WHERE f."followerId" = ${me}::text AND f."makerId" = p."creatorUserId") AS "following",
      g."id" AS "gameId", g."slug", g."name" AS "gameName", g."makerUserId" AS "makerId", COALESCE(g."ageRating", 'age_18')::text AS "ageRating",
      g."state" = 'live' AND g."livePullId" IS NOT NULL AND (g."releasedAt" IS NULL OR g."releasedAt" <= ${now}::timestamptz) AS "out",
      NOT EXISTS (SELECT FROM "FanClipsOff" x WHERE x."gameId" = g."id") AS "takesPosts",
      NOT ${apartSql(Prisma.sql`p."creatorUserId"`, Prisma.sql`g."makerUserId"`)} AS "apart",
      k.*
    FROM wanted JOIN "CreatorPost" p ON p."id" = wanted."id" JOIN "User" u ON u."id" = p."creatorUserId" JOIN "Game" g ON g."id" = p."gameId"
      LEFT JOIN "MakerPage" m ON m."userId" = u."id" LEFT JOIN "FanClip" c ON c."postId" = p."id"
      LEFT JOIN "LiveStream" s ON s."postId" = p."id" LEFT JOIN "CreatorChannel" n ON n."id" = s."channelId"
      CROSS JOIN LATERAL (
        SELECT count(*) FILTER (WHERE v."kind" = 'like')::int AS "likes", count(*) FILTER (WHERE v."kind" = 'save')::int AS "saves",
          count(*) FILTER (WHERE v."kind" = 'repost')::int AS "reposts",
          EXISTS (SELECT FROM "CreatorMark" mine WHERE mine."userId" = ${me}::text AND mine."postId" = p."id" AND mine."kind" = 'like') AS "liked",
          EXISTS (SELECT FROM "CreatorMark" mine WHERE mine."userId" = ${me}::text AND mine."postId" = p."id" AND mine."kind" = 'save') AS "saved",
          EXISTS (SELECT FROM "CreatorMark" mine WHERE mine."userId" = ${me}::text AND mine."postId" = p."id" AND mine."kind" = 'repost') AS "reposted"
        FROM "CreatorMark" v WHERE v."postId" = p."id") k
    ORDER BY COALESCE(p."shownAt", p."createdAt") DESC, p."id"`);
  return rows.flatMap(row => {
    const seen = canSee(
      asker,
      factsOf(
        root,
        {
          id: row.id,
          kind: row.kind,
          state: row.state,
          gone: row.gone,
          round: row.round,
          seenAt: row.seenAt,
          encoded: row.encoded,
          harm: row.harm,
          reported: row.reported,
          switchedOff: row.switchedOff,
          creator: { id: row.creatorId, ageBand: ageBand(row.adultOn, clock), here: row.here, stopped: row.stopped },
          game: {
            makerId: row.makerId,
            ageRating: row.ageRating,
            out: row.out,
            takesPosts: row.takesPosts,
            apart: row.apart,
          },
        },
        clock,
      ),
    );
    if (!seen) return [];
    const live = seen.state === "live",
      { likes, saves, reposts, liked, saved, reposted } = row;
    return [
      {
        seen,
        at: row.shownAt,
        game: { id: row.gameId, slug: row.slug, name: row.gameName },
        marks: { likes, saves, reposts, liked, saved, reposted },
        creator: {
          id: row.creatorId,
          name: row.creatorName,
          handle: row.handle,
          photoKey: seen.nicknameOnly ? null : row.photoKey,
          following: row.following,
        },
        about:
          row.place === null
            ? { says: row.says, durationMs: row.durationMs, sizes: row.sizes ?? [], wide: row.wide }
            : {
                place: row.place,
                channel: row.channel,
                startedAt: row.startedAt,
                // One that nobody ended was over when it was last seen on the air. What its place said of it is only for while it is live.
                endedAt: live ? null : (row.endedAt ?? row.seenAt),
                title: live ? row.title : null,
                watching: live ? row.watching : null,
              },
      },
    ];
  });
}
