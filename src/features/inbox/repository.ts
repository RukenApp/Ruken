import { apartOf, apartSql, restrictedSql } from "../people/people.ts";
import { visibleReplySql } from "../talks/talks.ts";
import { chicagoDayOf, systemClock, type Clock } from "../../lib/clock.ts";
import type { Viewer } from "../accounts/accounts.ts";
import type { Hidden } from "../../lib/hidden.ts";
import { prisma } from "../../lib/server/db.ts";
import { Prisma } from "../../lib/server/generated/prisma/client.ts";
import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { fingerprint, receipted, type Player } from "../actions/actions.ts";
import { visibleAges } from "../games/games.ts";
import { untilSql } from "../playtest/playtest.ts";
import { gate, noticesOf } from "../creators/creators.ts";
import { encodeCursor, type Cursor, type InboxFilter, type InboxRow, type NoticeKind } from "./rows.ts";

type Options = {
  opensAt: Date | null;
  clock?: Clock;
  production?: boolean;
  since?: Parameters<typeof gate>[3];
  hides?: ReadonlySet<Hidden>;
};
const { sql } = Prisma;

/** What each hidden feature would have said here. It is all kept, and shows again once the feature does. */
const NEWS_OF: Partial<Record<Hidden, NoticeKind[]>> = {
  help: ["help_answer"],
  talks: ["talk_shared", "talk_reply", "talk_liked"],
  reviews: ["review_answer", "review_liked"],
  taste: ["parent_answer"],
  early: ["playtest", "wishlist_out"],
  store: ["refund"],
};

/** What an inbox is read with, from what runs this request. */
export const inboxOptions = ({ opensAt, auth, hides }: Pick<AppRoot, "opensAt" | "auth" | "hides">): Options => ({
  opensAt,
  production: auth.production,
  hides,
});

/** Someone who uses a studio counts themselves first, so they read no more by having studios, and use up no more of the team's. */
export async function inboxLimit(
  { userId, personId }: Pick<Viewer, "userId" | "personId">,
  action: "read" | "seen" | "alerts",
  clock = systemClock,
) {
  const limiter = createRateLimiter(prisma(), clock),
    hit = (id: string) =>
      limiter.hit(`api:inbox:${action}:${id}`, { max: action === "read" ? 120 : 30, windowMs: 60_000 });
  const own = await hit(personId ?? userId);
  return own.allowed && personId ? hit(userId) : own;
}

async function creatorRows(
  userId: string,
  root: { auth: { production: boolean } },
  clock: Clock,
  now: Date,
  since: Options["since"],
) {
  const clips = gate(root, "/studio/creator/clip/[post=id]", undefined, since, clock);
  const streams = gate(root, "/studio/creator/streams", undefined, since, clock);
  if (!clips && !streams) return Prisma.empty;
  const news = (await noticesOf(userId, clock)).filter(({ kind }) =>
    kind === "streams_on" || kind === "streams_stopped" ? streams : clips,
  );
  if (!news.length) return Prisma.empty;
  // Page and count the same events. A game's visibility today cannot erase an earlier decision.
  return sql`UNION ALL
    SELECT 'creator:' || c.id, 'creator', c.at, NULL, NULL, NULL, c.game->>'name', NULL,
      NULL, c.post, jsonb_strip_nulls(jsonb_build_object('event', c.kind, 'reason', c.why)), 1
    FROM jsonb_to_recordset(${JSON.stringify(news)}::jsonb)
      AS c(id text, kind text, at timestamptz, post text, game jsonb, why text)
    WHERE c.at <= ${now}`;
}

async function noticeRows(
  viewer: Player,
  { opensAt, clock = systemClock, production = true, since: gates, hides = new Set() }: Options,
  filter: InboxFilter = "everything",
) {
  const now = new Date(clock.epochMs());
  const since = new Date(now.getTime() - 90 * 86_400_000);
  const me = viewer.userId;
  // A studio's inbox is read by everyone who can edit there: who follows it, and news of the games it follows. The rest is each Owner's own.
  const told = viewer.personId ? sql`kind IN ('follower','game_update')` : sql`true`;
  const quiet = [...hides].flatMap(what => NEWS_OF[what] ?? []);
  const [creators, { muted }] = await Promise.all([
    filter === "everything" && !viewer.personId
      ? creatorRows(me, { auth: { production } }, clock, now, gates)
      : Prisma.empty,
    apartOf(me),
  ]);
  const allowed = (id: Prisma.Sql) => sql`${apartSql(me, id)} AND ${id} <> ALL(${[...muted]}::text[])`;
  // Keep candidate ids viewer-scoped. UNION deduplicates replies reaching us by both paths.
  const body = sql`
    WITH settings AS (
      SELECT coalesce(s."seenAt", 'epoch') AS "seenAt", coalesce(s."pingAnswers", true) AS answers,
        coalesce(s."pingLikes", false) AS likes, coalesce(s."pingUpdates", false) AS updates,
        coalesce(s."pingPlaytests", true) AS playtests, coalesce(s."pingWishlist", true) AS wishlist
      FROM "User" u LEFT JOIN "InboxState" s ON s."userId" = u.id
      WHERE u.id = ${me} AND u.status = 'active'
    ), topics AS NOT MATERIALIZED (
      SELECT t.* FROM "Talk" t JOIN "User" u ON u.id = t."userId" AND u.status = 'active'
      WHERE t."hiddenAt" IS NULL AND ${allowed(sql`t."userId"`)}
    ), replies AS NOT MATERIALIZED (
      SELECT r.* FROM "TalkReply" r
      LEFT JOIN "TalkReply" p ON p.id = r."parentId" AND p."talkId" = r."talkId"
      LEFT JOIN "User" author ON author.id = p."userId"
      WHERE r."hiddenAt" IS NULL AND (r."parentId" IS NULL OR
        (p."hiddenAt" IS NULL AND author.status = 'active' AND ${allowed(sql`author.id`)}))
    ), addressed AS (
      SELECT r.id FROM "Talk" t JOIN "TalkReply" r ON r."talkId" = t.id WHERE t."userId" = ${me}
        AND r."madeAt" BETWEEN ${since} AND ${now}
      UNION
      SELECT r.id FROM "TalkReply" p JOIN "TalkReply" r ON r."parentId" = p.id WHERE p."userId" = ${me}
        AND r."madeAt" BETWEEN ${since} AND ${now}
    ), followed_updates AS (
      SELECT a.id FROM "GameFollow" f JOIN "GameUpdate" a ON a."gameId" = f."gameId"
      WHERE f."userId" = ${me} AND NOT a.waiting AND a."publishedAt" <= ${now} AND a."publishedAt" > f."followedAt"
      UNION
      SELECT a.id FROM "MakerFollow" f JOIN "Game" g ON g."makerUserId" = f."makerId"
      JOIN "GameUpdate" a ON a."gameId" = g.id JOIN "UpdateTell" t ON t."updateId" = a.id
      WHERE f."followerId" = ${me} AND NOT a.waiting AND a."publishedAt" <= ${now} AND a."publishedAt" > f."followedAt"
    ), liked AS (
      SELECT t.id, t.id AS topic, false AS reply, l."userId", l."likedAt"
      FROM "Talk" t JOIN "TalkLike" l ON l."talkId" = t.id WHERE t."userId" = ${me}
      UNION ALL
      SELECT r.id, r."talkId", true, l."userId", l."likedAt"
      FROM replies r JOIN "TalkLike" l ON l."replyId" = r.id WHERE r."userId" = ${me}
    ), sources(kind, id, at, actor, game, target, extra, n) AS (
      SELECT 'talk_reply', r.id, r."madeAt", r."userId", t."gameId", t.id,
        jsonb_build_object('title', t.title, 'quote', left(r.words, 140)), 1
      FROM addressed a JOIN replies r ON r.id = a.id JOIN topics t ON t.id = r."talkId"
      LEFT JOIN "TalkReply" p ON p.id = r."parentId"
      WHERE ${visibleReplySql(me)}
      UNION ALL
      (SELECT DISTINCT ON (t.id) 'help_answer', t.id, m."madeAt", g."makerUserId", t."gameId", t.id,
        jsonb_build_object('quote', left(m.words, 140)), 1
      FROM "HelpThread" t JOIN "HelpMessage" m ON m."threadId" = t.id JOIN "Game" g ON g.id = t."gameId"
      WHERE t."userId" = ${me} AND m."fromMaker" AND m."hiddenAt" IS NULL
      ORDER BY t.id, m."madeAt" DESC, m.id DESC)
      UNION ALL
      -- A person's answer to a help chat. It names no actor, so blocking them can't hide what Ruken said.
      (SELECT DISTINCT ON (c.id) 'ruken_answer', c.id, m."madeAt", NULL, NULL, c.id,
        jsonb_strip_nulls(jsonb_build_object('quote', left(m.words, 140), 'by', CASE WHEN b.status = 'active' THEN split_part(btrim(b.name), ' ', 1) END)), 1
      FROM "RukenChat" c JOIN "RukenChatMessage" m ON m."chatId" = c.id LEFT JOIN "User" b ON b.id = m."byId"
      WHERE c."userId" = ${me} AND m.writer = 'person'
      ORDER BY c.id, m."madeAt" DESC, m.id DESC)
      UNION ALL
      SELECT 'review_answer', r.id, a."madeAt", a."userId", r."gameId", r.id,
        jsonb_build_object('stars', r.stars, 'quote', left(a.words, 140)), 1
      FROM "PlayerReview" r JOIN "ReviewAnswer" a ON a."reviewId" = r.id
      WHERE r."userId" = ${me} AND r."hiddenAt" IS NULL AND a."hiddenAt" IS NULL AND NOT ${restrictedSql(sql`r."userId"`, sql`a."userId"`)}
      UNION ALL
      SELECT 'review_liked', r.id, max(v."votedAt"), min(u.id), r."gameId", r.id, '{}', count(*)::int
      FROM "PlayerReview" r JOIN "ReviewVote" v ON v."reviewId" = r.id
      JOIN "User" u ON u.id = v."userId" AND u.status = 'active' AND u.id <> ${me} AND ${allowed(sql`u.id`)}
      WHERE r."userId" = ${me} AND r."hiddenAt" IS NULL AND v.helpful GROUP BY r.id
      UNION ALL
      SELECT 'talk_liked', l.id, max(l."likedAt"), min(u.id), t."gameId", t.id,
        jsonb_build_object('title', t.title, 'reply', l.reply), count(*)::int
      FROM liked l JOIN topics t ON t.id = l.topic
      JOIN "User" u ON u.id = l."userId" AND u.status = 'active' AND u.id <> ${me} AND ${allowed(sql`u.id`)}
      GROUP BY l.id, l.reply, t.id, t.title, t."gameId"
      UNION ALL
      SELECT 'follower', id, "followedAt", "followerId", NULL, NULL, '{}', 1
      FROM "MakerFollow" WHERE "makerId" = ${me}
      UNION ALL
      SELECT 'playtest', p.id, p."decidedAt", g."makerUserId", g.id, NULL, jsonb_build_object('via', p.via), 1
      FROM "Playtester" p JOIN "Game" g ON g.id = p."gameId"
      WHERE p."userId" = ${me} AND p.state = 'in' AND p.via IN ('ask', 'invite')
        AND ${untilSql(now, opensAt)}
      UNION ALL
      SELECT 'wishlist_out', w.id, g."releasedAt", NULL, g.id, NULL, '{}', 1
      FROM "Wishlist" w JOIN "Game" g ON g.id = w."gameId"
      WHERE w."userId" = ${me} AND g."releasedAt" > w."addedAt" AND g."releasedAt" <= ${now}
      UNION ALL
      SELECT 'game_update', a.id, a."publishedAt", g."makerUserId", g.id, a.id, jsonb_build_object('title', a.title), 1
      FROM followed_updates f JOIN "GameUpdate" a ON a.id = f.id JOIN "Game" g ON g.id = a."gameId"
      UNION ALL
      SELECT 'talk_shared', s.id, s."sentAt", s."fromId", t."gameId", t.id,
        jsonb_build_object('title', t.title), 1
      FROM "TalkSend" s JOIN topics t ON t.id = s."talkId"
      JOIN "MakerFollow" a ON a."followerId" = ${me} AND a."makerId" = s."fromId"
      JOIN "MakerFollow" b ON b."followerId" = s."fromId" AND b."makerId" = ${me}
      WHERE s."toId" = ${me}
      UNION ALL
      SELECT 'report_outcome', id, "decidedAt", NULL, NULL, NULL, jsonb_build_object('kind', kind, 'outcome', outcome), 1
      FROM "ReportOutcome" WHERE "userId" = ${me}
      UNION ALL
      SELECT 'refund', id, at, NULL, NULL, NULL, jsonb_build_object('cents', cents), 1 FROM "MembershipRefund" WHERE "userId" = ${me}
      UNION ALL
      -- A notice says "picture" for both. The banner's own check, decided in that moment, says which it was while it is kept.
      -- The strike given in that moment is what the person can ask us to look at again.
      -- What it decided about a studio goes to its Owners, from the day each became one.
      SELECT 'moderation', id, at, NULL, NULL, of, jsonb_strip_nulls(jsonb_build_object('told', kind, 'reason', reason, 'studio', (SELECT p.name FROM "MakerPage" p WHERE p."userId" = n.of), 'banner',
        CASE WHEN kind IN ('picture_refused', 'picture_back') AND EXISTS (SELECT 1 FROM "MediaCheck" c
          WHERE c."ownerId" = n."userId" AND c.kind = 'banner' AND c."decidedAt" = n.at) THEN true END,
        'strike', CASE WHEN kind IN ('strike', 'hold') THEN (SELECT k.id FROM "AccountStrike" k WHERE k."userId" = n."userId" AND k."givenAt" = n.at LIMIT 1) END)), 1
      FROM (SELECT m.*, NULL AS of FROM "ModerationNotice" m WHERE m."userId" = ${me} UNION ALL
        SELECT m.*, o."studioId" FROM "StudioMember" o JOIN "ModerationNotice" m ON m."userId" = o."studioId" AND m.at >= coalesce(o."handedAt", o."joinedAt")
        WHERE o."userId" = ${me} AND o.role = 'owner') n WHERE NOT studio
      UNION ALL
      -- The card that a person on staff answered with our message. The words it was about aren't said again.
      SELECT 'care', f.id, f."decidedAt", NULL, NULL, NULL, jsonb_build_object('country', u."countryCode"), 1
      FROM "AiFlag" f JOIN "User" u ON u.id = f."personId"
      WHERE f."personId" = ${me} AND f.kind = 'care' AND f.decision = 'wrote'
      UNION ALL
      (SELECT 'parent_answer', id, "answeredAt", NULL, NULL, NULL, jsonb_build_object('answer', answer), 1
       FROM "ParentAsk" WHERE "teenUserId" = ${me} AND "answeredAt" IS NOT NULL AND "revokedAt" IS NULL
       ORDER BY "answeredAt" DESC, id DESC LIMIT 1)
      UNION ALL
      SELECT 'studio_invite', i.id, i.at, i."byId", NULL, i."studioId", jsonb_build_object('studio', p.name), 1
      FROM "StudioInvite" i JOIN "User" s ON s.id = i."studioId" AND s.status = 'active' JOIN "MakerPage" p ON p."userId" = s.id
      -- The studio isn't on hold. Who asked must still be an Owner there, here and not on hold, and still a friend of someone under 18 (as in features/studios).
      JOIN "StudioMember" b ON b."studioId" = i."studioId" AND b."userId" = i."byId" AND b.role = 'owner'
      JOIN "User" a ON a.id = i."byId" AND a.status = 'active' JOIN "User" y ON y.id = i."userId"
      WHERE i."userId" = ${me} AND NOT EXISTS (SELECT 1 FROM "AccountHold" h WHERE h."userId" IN (i."byId", i."studioId") AND h."liftedAt" IS NULL AND (h.until IS NULL OR h.until > ${now}))
        AND (y."adultOn" <= ${chicagoDayOf(now.getTime())}::date OR 2 = (SELECT count(*) FROM "MakerFollow" f
          WHERE (f."followerId" = i."byId" AND f."makerId" = i."userId") OR (f."followerId" = i."userId" AND f."makerId" = i."byId")))
      UNION ALL
      SELECT 'studio_owner', o."studioId", o."handedAt", NULL, NULL, o."studioId", jsonb_build_object('studio', p.name), 1
      FROM "StudioMember" o JOIN "User" s ON s.id = o."studioId" AND s.status = 'active' JOIN "MakerPage" p ON p."userId" = s.id
      WHERE o."userId" = ${me} AND o.role = 'owner' AND o."handedAt" IS NOT NULL
    ), notices AS (
      SELECT kind || ':' || s.id AS key, kind, date_trunc('milliseconds', at) AS at,
        s.actor, u.name AS member, g."makerUserId" AS maker, g.name AS game, g.slug,
        u."adultOn", target AS "targetId", extra, n
      FROM sources s LEFT JOIN "User" u ON u.id = s.actor
      LEFT JOIN "Game" g ON g.id = s.game
      WHERE at BETWEEN ${since} AND ${now} AND kind <> ALL(${quiet}::text[]) AND ${told}
        AND (s.actor IS NULL OR (u.status = 'active' AND u.id <> ${me} AND ${allowed(sql`u.id`)}))
        AND (s.game IS NULL OR (g.state = 'live' AND g."ageRating" IN (${Prisma.join(visibleAges(viewer))})
          AND (kind IN ('playtest','wishlist_out','game_update') OR g."livePullId" IS NOT NULL)))
      ${creators}
    )`;
  return { body, now };
}

const answers = sql`kind IN ('talk_reply','review_answer','help_answer','ruken_answer')`;
const games = sql`kind IN ('playtest','wishlist_out','game_update')`;

export async function inboxPage(
  viewer: Player,
  options: Options,
  filter: InboxFilter = "everything",
  cursor: Cursor | null = null,
) {
  const { body, now } = await noticeRows(viewer, options, filter);
  const where = filter === "answers" ? answers : filter === "games" ? games : sql`true`;
  const before = cursor ? sql`AND (at, key) < (${new Date(cursor.at)}, ${cursor.key})` : Prisma.empty;
  type RecordRow = Omit<InboxRow, "at"> & { at: Date | null; seenAt: Date };
  const records = await prisma().$queryRaw<RecordRow[]>(sql`${body}
    SELECT "seenAt", key, kind, at, game, slug, "targetId", extra, n,
      CASE WHEN n = 1 THEN CASE WHEN actor = maker OR kind = 'studio_invite' THEN coalesce(p.name, member) ELSE member END END AS name,
      CASE WHEN n = 1 AND p.listed AND "adultOn" <= ${chicagoDayOf(now.getTime())}::date THEN p."photoKey" END AS "photoKey",
      CASE WHEN kind = 'follower' THEN '/@' || p.handle END AS href,
      -- Whether they follow back. Null is that they can't: the other has no page up, or one of the two blocked the other.
      CASE WHEN kind = 'follower' AND p.handle IS NOT NULL AND ${apartSql(viewer.personId ?? null, sql`actor`)} THEN EXISTS (
        SELECT 1 FROM "MakerFollow" back WHERE back."followerId" = ${viewer.userId} AND back."makerId" = actor) END AS following
    FROM settings LEFT JOIN (
      SELECT * FROM notices WHERE ${where} ${before} ORDER BY at DESC, key DESC LIMIT 21
    ) page ON true
    LEFT JOIN "MakerPage" p ON p."userId" = actor AND (p.listed OR kind = 'help_answer') AND actor <> 'ruken-custodian'
    ORDER BY at DESC, key DESC`);
  const rows = records
    .slice(0, 20)
    .flatMap(({ key, at, kind, name, photoKey, href, game, slug, targetId, n, extra, following }) =>
      at
        ? [
            {
              key,
              at: at.toISOString(),
              kind,
              name,
              photoKey,
              href,
              game,
              slug,
              targetId,
              n,
              extra,
              ...(kind === "follower" && { following }),
            },
          ]
        : [],
    );
  return {
    rows,
    next: records.length > 20 ? encodeCursor(rows[19]!) : null,
    asOf: now.toISOString(),
    seenAt: (records[0]?.seenAt ?? new Date(0)).toISOString(),
  };
}

export async function inboxNew(viewer: Player, options: Options) {
  const { body } = await noticeRows(viewer, options);
  const [row] = await prisma().$queryRaw<{ n: number }[]>(sql`${body}
    -- What a person is told of is their own choice. A studio has none, and is told of everything in its inbox.
    SELECT count(*)::int AS n FROM (
      SELECT 1 FROM notices CROSS JOIN settings WHERE at > "seenAt" AND (${!!viewer.personId} OR CASE
        WHEN ${answers} THEN answers
        WHEN kind = 'playtest' THEN playtests
        WHEN kind = 'wishlist_out' THEN wishlist
        WHEN kind = 'game_update' THEN updates
        WHEN kind IN ('parent_answer', 'report_outcome', 'talk_shared', 'moderation', 'refund', 'care', 'creator', 'studio_invite', 'studio_owner') THEN true
        ELSE likes END) LIMIT 100
    ) pinging`);
  return Math.min(99, row!.n);
}

export async function markSeen(viewer: Player, asOf: Date, clock = systemClock, studio = false) {
  const column = studio ? sql`"studioSeenAt"` : sql`"seenAt"`;
  const now = new Date(clock.epochMs());
  await prisma().$executeRaw(sql`
    INSERT INTO "InboxState" ("userId", ${column}, "changedAt")
    VALUES (${viewer.userId}, greatest('epoch'::timestamptz, least(${asOf}::timestamptz, ${now}::timestamptz)), ${now})
    ON CONFLICT ("userId") DO UPDATE SET
      ${column} = greatest("InboxState".${column}, excluded.${column}), "changedAt" = excluded."changedAt"
    WHERE "InboxState".${column} < excluded.${column}`);
}

export const ALERT_KINDS = ["answers", "playtests", "wishlist", "updates", "likes"] as const;
export type AlertKind = (typeof ALERT_KINDS)[number];
export type AlertChoices = Record<AlertKind, boolean>;
const columns = {
  answers: "pingAnswers",
  playtests: "pingPlaytests",
  wishlist: "pingWishlist",
  updates: "pingUpdates",
  likes: "pingLikes",
} as const;

export async function alerts({ userId }: Player): Promise<AlertChoices> {
  const state = await prisma().inboxState.findUnique({ where: { userId } });
  return {
    answers: state?.pingAnswers ?? true,
    playtests: state?.pingPlaytests ?? true,
    wishlist: state?.pingWishlist ?? true,
    updates: state?.pingUpdates ?? false,
    likes: state?.pingLikes ?? false,
  };
}

export async function setAlert({ userId }: Player, id: string, kind: AlertKind, on: boolean, clock = systemClock) {
  return receipted(
    {
      userId,
      id,
      kind: "alert",
      fingerprint: await fingerprint("alert", { kind, on }),
      limit: () => inboxLimit({ userId }, "alerts", clock),
    },
    async (tx, changedAt) => {
      // Database defaults supply the other choices on the first write.
      const update = { [columns[kind]]: on, changedAt };
      await tx.inboxState.upsert({ where: { userId }, create: { userId, ...update }, update });
      return { result: { on } };
    },
    clock,
  );
}
