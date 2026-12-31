import { notApart } from "../people/people.ts";
import { systemClock, type Clock } from "../../lib/clock.ts";
import type { Hidden } from "../../lib/hidden.ts";
import { prisma } from "../../lib/server/db.ts";
import { Prisma } from "../../lib/server/generated/prisma/client.ts";
import type { Looker } from "../../lib/server/looker.ts";
import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import { whole } from "../../lib/whole.ts";
import {
  actionLimit,
  decided,
  hiddenAs,
  holdTold,
  ownOf,
  recordOutcomes,
  reportedSince,
  waitingSince,
  fingerprint,
  receipted,
  type Decider,
  type HiddenResult,
  type Whose,
  type Player,
  type Answer,
  type Result,
} from "../actions/actions.ts";
import { isTheirs, livesQuiet, selvesOf, staffRolesOf, isAdultOn } from "../accounts/accounts.ts";
import { REPORT_LIMITS, visibleAges } from "../games/games.ts";
import {
  readDecision,
  readReport,
  type AnswerCase,
  type HelpReportReason,
  studioCursor,
  type Show,
  type ListingNews,
  type StudioNotice,
  type StudioRow,
  type StudioPage,
  fiveInRow,
  offered,
  threadState,
  type OfferedTopic,
  type Thread,
} from "./rules.ts";
import { nativeName } from "../languages/languages.ts";
import { listingWhy, mayReadReports, type ListingKind } from "../checks/checks.ts";
import { lockedAmong, wordsLocked } from "../childsafety/childsafety.ts";
import { appendRecord, closeFlag, tell, wantLook } from "../record/record.ts";

type Tx = Prisma.TransactionClient;
type Looks = Pick<Looker, "name">;
const hour = 3600_000;
const limits = { hourly: 3, daily: 10, game: 30, write: 20, state: 20 };
const visible = (viewer: Player) => ({
  state: "live" as const,
  livePullId: { not: null },
  ageRating: { in: visibleAges(viewer) },
});
const owned = (viewer: Player, id: string) => ({ id, userId: viewer.userId, game: visible(viewer) });

export async function openThreadId(viewer: Player, slug: string) {
  const thread = await prisma().helpThread.findFirst({
    where: { userId: viewer.userId, state: "open", game: { slug, ...visible(viewer) } },
    select: { id: true },
  });
  return thread?.id ?? null;
}

/**
 * Whether no question can go between this player and whoever makes the game, as one of them lives where nobody sends or gets a
 * private message. A studio's makers are its Owners, who read and answer. Its own row says only where its founder lived then.
 */
async function apart(db: Tx | ReturnType<typeof prisma>, playerId: string | null, makerUserId: string) {
  return (
    (await db.user.count({
      where: {
        ...livesQuiet,
        OR: [
          ...(playerId ? [{ id: playerId }] : []),
          { id: makerUserId, studio: null },
          { studios: { some: { studioId: makerUserId, role: "owner" as const } } },
        ],
      },
    })) > 0
  );
}

/** Whether this game's page leaves out "Get help". */
export async function helpShut(viewer: Player | null, slug: string) {
  const game = await prisma().game.findUnique({ where: { slug }, select: { makerUserId: true } });
  return !!game && apart(prisma(), viewer?.userId ?? null, game.makerUserId);
}

// The same lock covers creation, closing and reopening, including two different fixed threads.
async function lockMember(tx: Tx, userId: string) {
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR NO KEY UPDATE`;
}

/** Keeps a message, which waits for a look while our AI reads them. Nobody can change one later. Answers its id. */
async function addMessage(
  tx: Tx,
  looker: Looks | undefined,
  message: { threadId: string; userId: string; fromMaker: boolean; words: string; madeAt: Date },
) {
  const { id } = await tx.helpMessage.create({ data: message, select: { id: true } });
  if (looker)
    await wantLook(tx, looker, { kind: "message", thingId: id, personId: message.userId, at: message.madeAt });
  return id;
}

export async function ask(
  viewer: Player,
  id: string,
  slug: string,
  topic: OfferedTopic,
  words: string,
  clock = systemClock,
  looker?: Looks,
): Promise<Answer> {
  const { userId } = viewer;
  const query = {
    where: { slug, ...visible(viewer), maker: { status: "active" as const, ...notApart(userId) } },
    select: { id: true, makerUserId: true },
  };
  const game = await prisma().game.findFirst(query);
  if (!game) return 404;
  if (isTheirs(viewer, game.makerUserId)) return 403;
  const gameId = game.id;
  const kind = "help-ask";
  const limiter = createRateLimiter(prisma(), clock);
  async function limit() {
    const hourly = await limiter.hit("api:help:ask:h:" + userId, { max: limits.hourly, windowMs: hour });
    if (!hourly.allowed) return hourly;
    const day = await limiter.hit("api:help:ask:d:" + userId, { max: limits.daily, windowMs: 24 * hour });
    return day.allowed ? limiter.hit("api:help:ask:g:" + gameId, { max: limits.game, windowMs: hour }) : day;
  }
  return receipted(
    { userId, id, kind, limit, fingerprint: await fingerprint(kind, { slug, topic, words }) },
    async (tx, now) => {
      await lockMember(tx, userId);
      const current = await tx.game.findFirst(query);
      if (current?.id !== gameId) return 404;
      if (isTheirs(viewer, current.makerUserId) || (await apart(tx, userId, current.makerUserId))) return 403;
      const key = "h" + crypto.randomUUID().replaceAll("-", "").slice(0, 23);
      const [created] = await tx.$queryRaw<{ id: string }[]>`
        INSERT INTO "HelpThread" (id, "gameId", "userId", topic, state, "madeAt", "lastAt")
        VALUES (${key}, ${gameId}, ${userId}, ${topic}::"HelpTopic", 'open', ${now}, ${now})
        ON CONFLICT ("userId", "gameId") WHERE state = 'open' DO NOTHING RETURNING id`;
      if (!created) {
        const existing = await tx.helpThread.findFirstOrThrow({
          where: { userId, gameId, state: "open" },
          select: { id: true },
        });
        return { result: { threadId: existing.id, existing: true } };
      }
      await addMessage(tx, looker, { threadId: created.id, userId, fromMaker: false, words, madeAt: now });
      return { result: { threadId: created.id, existing: false } };
    },
    clock,
  );
}

/** Whether a message is hidden, and whether that only waits for a person. */
const markOf = (message: { hiddenAt: Date | null; hiddenById: string | null }) => ({
  hidden: message.hiddenAt !== null,
  ...(hiddenAs(message) === "checking" && { checking: true as const }),
});

export async function threadForAsker(viewer: Player, id: string, clock = systemClock): Promise<Thread | null> {
  const row = await prisma().helpThread.findFirst({
    where: owned(viewer, id),
    select: {
      state: true,
      topic: true,
      game: {
        select: {
          name: true,
          slug: true,
          makerUserId: true,
          pictures: { take: 1, orderBy: { position: "asc" }, select: { key: true } },
          maker: {
            select: { name: true, adultOn: true, makerPage: { select: { name: true, listed: true, photoKey: true } } },
          },
        },
      },
      messages: {
        orderBy: [{ madeAt: "asc" }, { id: "asc" }],
        select: { id: true, madeAt: true, fromMaker: true, words: true, hiddenAt: true, hiddenById: true },
      },
    },
  });
  if (!row) return null;
  const { name, slug, maker, makerUserId, pictures } = row.game;
  const picture = pictures[0] ? "/media/" + pictures[0].key : undefined;
  const page = maker.makerPage;
  const photo =
    page?.listed && page.photoKey && isAdultOn(maker.adultOn, clock) ? "/media/" + page.photoKey : undefined;
  const state = threadState(row.state, lastOf(row.messages), clock),
    shut = await apart(prisma(), viewer.userId, makerUserId);
  return {
    id,
    game: { name, slug, picture },
    photo,
    maker: page?.name ?? maker.name,
    topic: offered(row.topic) ?? "other",
    state,
    waiting: state === "waiting" && !shut,
    ...(shut && { shut: true as const }),
    messages: row.messages.map(({ hiddenAt, hiddenById, words, ...message }) => ({
      ...message,
      ...markOf({ hiddenAt, hiddenById }),
      words: hiddenAt && message.fromMaker ? null : words,
    })),
  };
}

// A player's message that was taken down waits for no answer, so nothing counts it as the last one.
const counted = { OR: [{ fromMaker: true }, { hiddenAt: null }] };
const lastOf = <T extends { fromMaker: boolean; hiddenAt: Date | null }>(messages: T[]) =>
  messages.findLast(({ fromMaker, hiddenAt }) => fromMaker || !hiddenAt);

async function lockedThread(tx: Tx, viewer: Player, threadId: string) {
  await lockMember(tx, viewer.userId);
  await tx.$queryRaw`SELECT id FROM "HelpThread" WHERE id = ${threadId} AND "userId" = ${viewer.userId} FOR UPDATE`;
  return tx.helpThread.findFirst({
    where: owned(viewer, threadId),
    select: { state: true, gameId: true, game: { select: { makerUserId: true } } },
  });
}

function memberLimit(action: "write" | "state", userId: string, clock: Clock) {
  return () =>
    createRateLimiter(prisma(), clock).hit("api:help:" + action + ":" + userId, {
      max: limits[action],
      windowMs: hour,
    });
}

class StreakLimit extends Error {}

export async function write(
  viewer: Player,
  id: string,
  threadId: string,
  words: string,
  clock = systemClock,
  looker?: Looks,
): Promise<Answer> {
  const { userId } = viewer,
    kind = "help-write";
  try {
    return await receipted(
      {
        userId,
        id,
        kind,
        limit: memberLimit("write", userId, clock),
        fingerprint: await fingerprint(kind, { threadId, words }),
      },
      async (tx, now) => {
        const thread = await lockedThread(tx, viewer, threadId);
        if (!thread) return 404;
        if (await apart(tx, userId, thread.game.makerUserId)) return 403;
        if (thread.state === "fixed") return 409;
        const last = await tx.helpMessage.findMany({
          where: { threadId },
          select: { fromMaker: true },
          orderBy: [{ madeAt: "desc" }, { id: "desc" }],
          take: 5,
        });
        if (fiveInRow(last)) throw new StreakLimit();
        const messageId = await addMessage(tx, looker, { threadId, userId, fromMaker: false, words, madeAt: now });
        await tx.helpThread.update({ where: { id: threadId }, data: { lastAt: now } });
        return { result: { messageId } };
      },
      clock,
    );
  } catch (error) {
    if (error instanceof StreakLimit) return { limited: hour / 1000 };
    throw error;
  }
}

export async function setState(
  viewer: Player,
  id: string,
  threadId: string,
  state: "fixed" | "open",
  clock = systemClock,
): Promise<Answer> {
  const { userId } = viewer,
    kind = "help-state";
  return receipted(
    {
      userId,
      id,
      kind,
      limit: memberLimit("state", userId, clock),
      fingerprint: await fingerprint(kind, { threadId, state }),
    },
    async (tx, now): Promise<404 | { result: Result }> => {
      const thread = await lockedThread(tx, viewer, threadId);
      if (!thread) return 404;
      const fixed = state === "fixed";
      if (!fixed && thread.state === "fixed") {
        const open = await tx.helpThread.findFirst({
          where: { userId, gameId: thread.gameId, state: "open" },
          select: { id: true },
        });
        if (open) return { result: { threadId: open.id, existing: true } };
      }
      if (thread.state !== state)
        await tx.helpThread.update({ where: { id: threadId }, data: { state, fixedAt: fixed ? now : null } });
      return { result: { fixed } };
    },
    clock,
  );
}

const { sql } = Prisma;
function studioRows(userId: string, now: Date) {
  const since = new Date(now.getTime() - 30 * 24 * hour);
  return sql`
    SELECT t.id, coalesce(p.name, u.name) AS player, g.name AS game, t.state = 'open' AS needs,
      date_trunc('milliseconds', coalesce(t."fixedAt", t."lastAt")) AS at,
      CASE WHEN t.state = 'open' THEN left(m.words, 140) END AS quote
    FROM "HelpThread" t JOIN "Game" g ON g.id = t."gameId"
    JOIN "User" u ON u.id = t."userId" AND u.status = 'active'
    LEFT JOIN "MakerPage" p ON p."userId" = u.id AND p.listed
    LEFT JOIN LATERAL (
      SELECT "fromMaker", words FROM "HelpMessage" WHERE "threadId" = t.id AND ("fromMaker" OR "hiddenAt" IS NULL)
      ORDER BY "madeAt" DESC, id DESC LIMIT 1
    ) m ON true
    WHERE g."makerUserId" = ${userId} AND (
      -- One that can't go on needs nothing from them.
      (t.state = 'open' AND NOT m."fromMaker" AND (u."countryCode" = ANY(${livesQuiet.countryCode.in})) IS NOT TRUE
        -- The maker's side is the same for every question, so it is looked up once.
        AND NOT EXISTS (SELECT 1 FROM "User" q WHERE q.id = ${userId} AND q."countryCode" = ANY(${livesQuiet.countryCode.in}) AND NOT EXISTS (SELECT 1 FROM "Studio" WHERE "userId" = ${userId}))
        AND NOT EXISTS (SELECT 1 FROM "StudioMember" o JOIN "User" q ON q.id = o."userId" WHERE o."studioId" = ${userId} AND o.role = 'owner' AND q."countryCode" = ANY(${livesQuiet.countryCode.in}))) OR
      (t.state = 'fixed' AND t."fixedAt" BETWEEN ${since} AND ${now}))`;
}

/** How long the Studio inbox shows what Ruken decided. */
const newsSince = (now: Date) => new Date(now.getTime() - 90 * 24 * hour);

/** What Ruken told this maker, new or not. The hourly sweep deletes what is older. */
function studioNotices(userId: string, now: Date) {
  return sql`
    SELECT n.id, n.kind, n.at, n.at > coalesce(s."studioSeenAt", 'epoch') AS fresh, n.name FROM (
      SELECT id, kind::text, at, NULL AS name FROM "ModerationNotice"
      WHERE "userId" = ${userId} AND (studio OR EXISTS (SELECT 1 FROM "Studio" WHERE "userId" = ${userId}))
      UNION ALL
      -- Whoever started the studio didn't join it.
      SELECT md5(m."studioId" || ':' || m."userId"), 'joined', m."joinedAt", coalesce(p.name, u.name) FROM "StudioMember" m JOIN "Studio" t ON t."userId" = m."studioId"
      JOIN "User" u ON u.id = m."userId" AND u.status = 'active' LEFT JOIN "MakerPage" p ON p."userId" = u.id
      WHERE m."studioId" = ${userId} AND m."joinedAt" > t."startedAt"
    ) n LEFT JOIN "InboxState" s ON s."userId" = ${userId}
    WHERE n.at BETWEEN ${newsSince(now)} AND ${now}
    ORDER BY n.at DESC, n.id DESC LIMIT 100`;
}

/**
 * The answers about this maker's extras, achievements, languages and versions. Each is read from its check, which is kept with the decision, once and for
 * good, so no message can be lost or come twice, and no number of them is left out: a person at Ruken made each one. Its name is
 * the one it has now. A deleted one has only its code, also when the extra it would have changed, or a later one, has that code.
 * A language has the same name whatever became of it.
 */
function listingNews(userId: string, now: Date, hides?: ReadonlySet<Hidden>) {
  const quiet = hides?.has("store") ? ["extra", "achievement"] : [];
  return sql`
    SELECT c.id, 'listing' AS kind, c.at, c.at > coalesce(s."studioSeenAt", 'epoch') AS fresh, c.kind::text AS about, g.name AS game, g.slug,
      CASE WHEN g.state NOT IN ('taken_down', 'thrown_away') THEN CASE c.kind WHEN 'extra' THEN 'store/' || coalesce(x.id, xd."extraId", xd.id)
        WHEN 'language' THEN 'languages/' || coalesce(l.code, ld.code) 
        WHEN 'edition' THEN 'versions' || CASE WHEN e."goneAt" IS NULL THEN '/' || e.code ELSE '' END ELSE 'achievements/' || coalesce(a.id, ad."achievementId", ad.id) END END AS opens,
      c.decision = 'accepted' AS accepted, c.reasons, c.note,
      coalesce(xd.name, ad.title, e.name, CASE c.kind WHEN 'extra' THEN x.name WHEN 'achievement' THEN a.title END, c.code) AS name
    FROM "ListingCheck" c JOIN "Game" g ON g.id = c."gameId" LEFT JOIN "InboxState" s ON s."userId" = g."makerUserId"
    LEFT JOIN "ExtraDraft" xd ON xd.id = c."listingId" LEFT JOIN "AchievementDraft" ad ON ad.id = c."listingId" LEFT JOIN "GameEdition" e ON e.id = c."listingId"
    LEFT JOIN "GameExtra" x ON c.kind = 'extra' AND x."gameId" = c."gameId" AND x.code = c.code AND (x.id = c."listingId" OR c.decision = 'accepted')
    LEFT JOIN "GameAchievement" a ON c.kind = 'achievement' AND a."gameId" = c."gameId" AND a.code = c.code AND (a.id = c."listingId" OR c.decision = 'accepted')
    LEFT JOIN "GameLanguage" l ON c.kind = 'language' AND l."gameId" = c."gameId" AND l.code = c.code
    LEFT JOIN "LanguageDraft" ld ON c.kind = 'language' AND ld."gameId" = c."gameId" AND ld.code = c.code
    WHERE g."makerUserId" = ${userId} AND c.at BETWEEN ${newsSince(now)} AND ${now} AND c.kind::text <> ALL(${quiet}::text[])
    ORDER BY c.at DESC, c.id DESC`;
}

export async function studioInboxCount(userId: string, clock = systemClock, hides?: ReadonlySet<Hidden>) {
  const now = new Date(clock.epochMs());
  const [count] = await prisma().$queryRaw<{ n: number }[]>(sql`
    SELECT (SELECT count(*)::int FROM (${studioNotices(userId, now)}) n WHERE fresh)
      + (SELECT count(*)::int FROM (${listingNews(userId, now, hides)}) l WHERE fresh)
      + (SELECT count(*)::int FROM (${studioRows(userId, now)}) r WHERE NOT ${!!hides?.has("help")} AND (needs OR at > coalesce(s."studioSeenAt", 'epoch'))) AS n
    FROM "User" u LEFT JOIN "InboxState" s ON s."userId" = u.id
    WHERE u.id = ${userId} AND u.status = 'active'`);
  return count?.n ?? 0;
}

type ListOptions = {
  show?: Show;
  cursor?: Pick<StudioRow, "at" | "id"> | null;
  clock?: Clock;
  /** What is out of sight, which isn't told. */ hides?: ReadonlySet<Hidden>;
  /** Only what someone who can edit is told: what Ruken answered about the achievements and the languages. */ edits?: boolean;
};
export async function forMaker(
  userId: string,
  { show = "everything", cursor, clock = systemClock, edits = false, hides }: ListOptions = {},
): Promise<StudioPage> {
  const now = new Date(clock.epochMs());
  const before = cursor ? sql`AND (at, id) < (${new Date(cursor.at)}, ${cursor.id})` : Prisma.empty;
  type Row = Omit<StudioRow, "at"> & { at: Date };
  type News<T> = Omit<T, "at"> & { at: Date };
  type Checked = Omit<News<ListingNews>, "why"> & { about: ListingKind; reasons: string[]; note: string | null };
  // They are news, in a panel of their own, so only the first page has them.
  const quiet = show === "needs" || !!cursor;
  const [maker, records, told, checked] = await Promise.all([
    prisma().user.findUniqueOrThrow({
      where: { id: userId },
      select: { name: true, makerPage: { select: { name: true } } },
    }),
    edits || hides?.has("help")
      ? []
      : prisma().$queryRaw<Row[]>(sql`
      SELECT id, at, player, game, quote FROM (${studioRows(userId, now)}) r
      WHERE (${show === "everything"} OR needs = ${show === "needs"}) ${before}
      ORDER BY at DESC, id DESC LIMIT 21`),
    quiet || edits ? [] : prisma().$queryRaw<News<StudioNotice>[]>(studioNotices(userId, now)),
    quiet ? [] : prisma().$queryRaw<Checked[]>(listingNews(userId, now, hides)),
  ]);
  const rows = records.slice(0, 20).map(row => ({ ...row, at: row.at.toISOString() }));
  const answered = checked
    .filter(({ about }) => !edits || about === "achievement" || about === "language")
    .map(({ about, reasons, note, ...one }) => ({
      ...one,
      name: about === "language" ? nativeName(one.name) : one.name,
      why: one.accepted ? null : listingWhy(about, reasons, note, one.game),
    }));
  const news = told.map(({ name, ...one }) => (name ? { ...one, name } : one));
  const notices = [...news, ...answered]
    .sort((a, b) => +b.at - +a.at)
    .map(one => ({ ...one, at: one.at.toISOString() }));
  return {
    notices,
    rows,
    next: records.length > 20 ? studioCursor(rows[19]!) : null,
    asOf: now.toISOString(),
    studio: maker.makerPage?.name ?? maker.name,
  };
}

const summary = {
  id: true,
  topic: true,
  state: true,
  madeAt: true,
  lastAt: true,
  fixedAt: true,
  user: { select: { name: true, countryCode: true, makerPage: { select: { name: true, listed: true } } } },
} as const;
function shownName(user: { name: string; makerPage: { name: string; listed: boolean } | null }) {
  return user.makerPage?.listed ? user.makerPage.name : user.name;
}

const latest = [{ madeAt: "desc" }, { id: "desc" }] satisfies Prisma.HelpMessageOrderByWithRelationInput[];
const makerScope = (userId: string, gameId?: string) => ({
  gameId,
  game: { makerUserId: userId },
  user: { status: "active" as const },
});

export async function makerGame(userId: string, slug: string) {
  return prisma().game.findFirst({ where: { slug, makerUserId: userId }, select: { id: true } });
}

export async function forGame(userId: string, gameId: string) {
  const game = await prisma().game.findFirst({
      where: { id: gameId, makerUserId: userId },
      select: {
        helpThreads: {
          where: { user: { status: "active" } },
          orderBy: [{ lastAt: "desc" }, { id: "desc" }],
          select: {
            ...summary,
            messages: {
              where: counted,
              orderBy: latest,
              take: 1,
              select: { fromMaker: true, words: true, hiddenAt: true },
            },
          },
        },
      },
    }),
    shut = await apart(prisma(), null, userId);
  return (
    game?.helpThreads.map(({ user, messages: [last], ...thread }) => ({
      ...thread,
      player: shownName(user),
      needsAnswer:
        !shut &&
        !livesQuiet.countryCode.in.includes(user.countryCode ?? "") &&
        thread.state === "open" &&
        last?.fromMaker === false,
      quote: last && !last.hiddenAt ? [...last.words].slice(0, 140).join("") : null,
    })) ?? null
  );
}

type MakerOptions = { gameId?: string; clock?: Clock; looker?: Looks };
export async function threadForMaker(userId: string, id: string, { gameId }: MakerOptions = {}) {
  const row = await prisma().helpThread.findFirst({
    where: { id, ...makerScope(userId, gameId) },
    select: {
      ...summary,
      userId: true,
      game: {
        select: { name: true, slug: true, maker: { select: { name: true, makerPage: { select: { name: true } } } } },
      },
      messages: {
        orderBy: [{ madeAt: "asc" }, { id: "asc" }],
        select: {
          id: true,
          madeAt: true,
          fromMaker: true,
          words: true,
          hiddenAt: true,
          hiddenReason: true,
          hiddenById: true,
        },
      },
    },
  });
  if (!row) return null;
  const {
      user,
      userId: playerId,
      game: { maker, ...game },
      messages,
      ...thread
    } = row,
    shut = await apart(prisma(), playerId, userId);
  return {
    ...thread,
    game,
    topic: offered(thread.topic) ?? ("other" as const),
    studio: maker.makerPage?.name ?? maker.name,
    player: shownName(user),
    needsAnswer: !shut && thread.state === "open" && lastOf(messages)?.fromMaker === false,
    ...(shut && { shut: true as const }),
    // The reason is for whoever wrote it, once a person has decided.
    messages: messages.map(({ hiddenAt, hiddenReason, hiddenById, words, ...message }) => ({
      ...message,
      ...markOf({ hiddenAt, hiddenById }),
      ...(hiddenAt && !message.fromMaker
        ? { words: null, hiddenReason: null }
        : { words, hiddenReason: hiddenById && hiddenReason }),
    })),
  };
}

export async function answer(
  userId: string,
  id: string,
  threadId: string,
  words: string,
  { gameId, clock = systemClock, looker }: MakerOptions = {},
): Promise<Answer> {
  const kind = "help-answer";
  return receipted(
    {
      userId,
      id,
      kind,
      fingerprint: await fingerprint(kind, { gameId: gameId ?? null, threadId, words }),
      limit: () => createRateLimiter(prisma(), clock).hit("api:help:answer:" + userId, { max: 60, windowMs: hour }),
    },
    async (tx, now) => {
      await tx.$queryRaw`SELECT id FROM "HelpThread" WHERE id = ${threadId} FOR UPDATE`;
      const thread = await tx.helpThread.findFirst({
        where: { id: threadId, ...makerScope(userId, gameId) },
        select: { state: true, userId: true },
      });
      if (!thread) return 404;
      if (await apart(tx, thread.userId, userId)) return 403;
      if (thread.state === "fixed") return 409;
      const messageId = await addMessage(tx, looker, { threadId, userId, fromMaker: true, words, madeAt: now });
      await tx.helpThread.update({ where: { id: threadId }, data: { lastAt: now } });
      return { result: { messageId } };
    },
    clock,
  );
}

// Reports and decisions serialize on the message, including the first report when no report row exists.
async function lockAnswer(tx: Tx, messageId: string) {
  await tx.$queryRaw`SELECT id FROM "HelpMessage" WHERE id = ${messageId} FOR UPDATE`;
}

/** A player reports an answer they got, or a maker reports what a player wrote in one question about their game. */
export type Reporter = Player | { userId: string; gameId: string; threadId: string };

export async function report(
  by: Reporter,
  id: string,
  messageId: string,
  reason: unknown,
  note: unknown,
  clock = systemClock,
): Promise<Answer | 400> {
  const input = readReport({ reason, note });
  if (!input) return 400;
  const { userId } = by,
    kind = "help-report",
    asked = "gameId" in by && { gameId: by.gameId, threadId: by.threadId };
  async function limit() {
    const limiter = createRateLimiter(prisma(), clock);
    for (const { name, rule } of REPORT_LIMITS.rules) {
      const hit = await limiter.hit(`api:report:${name}:${userId}`, rule);
      if (!hit.allowed) return hit;
    }
    return { allowed: true } as const;
  }
  return receipted(
    { userId, id, kind, limit, fingerprint: await fingerprint(kind, { messageId, ...input, ...asked }) },
    async (tx, now) => {
      await lockAnswer(tx, messageId);
      const target = await tx.helpMessage.findFirst({
        where: {
          id: messageId,
          fromMaker: !asked,
          hiddenAt: null,
          thread:
            "gameId" in by ? { id: by.threadId, ...makerScope(userId, by.gameId) } : { userId, game: visible(by) },
        },
        select: { id: true },
      });
      if (!target) return 404;
      const update = { ...input, changedAt: now };
      await tx.helpReport.upsert({
        where: { userId_messageId: { userId, messageId } },
        update,
        create: { userId, messageId, madeAt: now, ...update },
      });
      return { result: { reported: true } };
    },
    clock,
  );
}

const active = { user: { status: "active" as const } };
const pending = { hiddenAt: null, reports: { some: active } };

const from = (fromMaker: boolean) => (fromMaker ? ("maker" as const) : ("player" as const));

export async function reported(userId: string) {
  if (!mayReadReports(await staffRolesOf(userId))) return null;
  const rows = await prisma().helpMessage.findMany({
    where: pending,
    orderBy: latest,
    select: {
      id: true,
      words: true,
      userId: true,
      fromMaker: true,
      thread: { select: { game: { select: { name: true } } } },
      reports: { where: active, select: { userId: true, madeAt: true } },
    },
  });
  const selves = await selvesOf(userId);
  return rows
    .filter(row => whole(row, "thread"))
    .map(({ id, words, userId: writer, fromMaker, thread, reports }) => ({
      id,
      from: from(fromMaker),
      words: [...words].slice(0, 140).join(""),
      game: thread.game.name,
      ...waitingSince(reports),
      own: ownOf(whose({ userId: writer, reports }), selves),
    }));
}

const people = { userId: true, reports: { select: { userId: true } } } as const;
const whose = ({ userId, reports }: Prisma.HelpMessageGetPayload<{ select: typeof people }>): Whose => ({
  writer: userId,
  reporters: reports.map(report => report.userId),
});
export const whoseAnswer = async (id: string, db: Prisma.TransactionClient = prisma()) =>
  whose(await db.helpMessage.findUniqueOrThrow({ where: { id }, select: people }));

export async function caseForStaff(userId: string, id: string): Promise<Omit<AnswerCase, "own" | "account"> | null> {
  if (!mayReadReports(await staffRolesOf(userId))) return null;
  const row = await prisma().helpMessage.findFirst({
    where: { id, ...pending },
    select: {
      words: true,
      madeAt: true,
      threadId: true,
      fromMaker: true,
      thread: {
        select: {
          user: { select: summary.user.select },
          game: {
            select: {
              name: true,
              slug: true,
              maker: { select: { name: true, makerPage: { select: { name: true } } } },
            },
          },
        },
      },
      reports: { where: active, select: { reason: true, note: true } },
    },
  });
  if (!whole(row, "thread") || !row.reports.length) return null;
  const {
    words,
    madeAt,
    threadId,
    reports,
    fromMaker,
    thread: {
      user,
      game: { maker, ...game },
    },
  } = row;
  const messages = await prisma().helpMessage.findMany({
    where: { threadId, OR: [{ madeAt: { lt: madeAt } }, { madeAt, id: { lt: id } }] },
    orderBy: [{ madeAt: "asc" }, { id: "asc" }],
    select: { id: true, fromMaker: true, words: true, madeAt: true, hiddenAt: true, hiddenById: true },
  });
  const locked = await lockedAmong(messages.map(message => message.id));
  const reasons = { hateful: 0, scam: 0, spam: 0, other: 0 };
  const notes: string[] = [];
  for (const report of reports) {
    reasons[report.reason]++;
    if (report.note) notes.push(report.note);
  }
  return {
    id,
    game,
    from: from(fromMaker),
    // Whoever wrote it, and never the other one, who reported it.
    by: fromMaker ? (maker.makerPage?.name ?? maker.name) : shownName(user),
    message: { words, madeAt },
    reasons,
    notes,
    // One that our AI hid is read in Held, and one that the Owner has a case about by them alone.
    before: messages.map(({ hiddenAt, hiddenById, words, ...message }) => ({
      ...message,
      ...markOf({ hiddenAt, hiddenById }),
      words: (hiddenAt && !hiddenById) || locked.has(message.id) ? null : words,
    })),
  };
}

/** Closes the reports on a message, and tells whoever made them what came of it. Answers how many there were. */
async function closeReports(tx: Tx, messageId: string, fromMaker: boolean, down: boolean, at: Date): Promise<number> {
  const reporters = await tx.helpReport.findMany({
    where: { messageId },
    select: { userId: true, user: { select: { status: true } } },
  });
  if (fromMaker)
    await recordOutcomes(
      tx,
      reporters.map(r => r.userId),
      "help_answer",
      down ? "taken_down" : "left_up",
      at,
    );
  else {
    for (const { userId, user } of reporters)
      if (user.status === "active")
        await tell(tx, { userId, at, kind: down ? "message_report_taken_down" : "message_report_left_up" });
  }
  await tx.helpReport.deleteMany({ where: { messageId } });
  return reporters.length;
}

export async function decide(
  by: Decider,
  id: string,
  messageId: string,
  decision: unknown,
  reason?: unknown,
  clock = systemClock,
): Promise<Answer | 400> {
  const userId = by.actorId;
  if (!mayReadReports(await staffRolesOf(userId))) return 404;
  const input = readDecision(reason === undefined ? { decision } : { decision, reason });
  if (!input) return 400;
  const kind = "help-decide";
  return receipted(
    {
      userId,
      id,
      kind,
      fingerprint: await fingerprint(kind, { messageId, decision: input.decision, reason: input.reason ?? null }),
      limit: () => actionLimit(createRateLimiter(prisma(), clock), userId),
    },
    async (tx, now) => {
      const before = await tx.helpMessage.findUnique({ where: { id: messageId }, select: people }),
        held = before ? whose(before) : undefined;
      if (held) await holdTold(tx, held);
      await lockAnswer(tx, messageId);
      const target = await tx.helpMessage.findFirst({
        where: { id: messageId, ...pending },
        select: { ...people, fromMaker: true, user: { select: { status: true } } },
      });
      const press = target && (await decided(tx, by, whose(target)));
      if (!press) return 404;
      if (reportedSince(held, whose(target))) return 409;
      const down = input.decision === "take_down";
      if (down)
        await tx.helpMessage.update({
          where: { id: messageId },
          data: { hiddenAt: now, hiddenReason: input.reason, hiddenById: userId },
        });
      const reports = await closeReports(tx, messageId, target.fromMaker, down, now);
      if (down && target.user.status === "active")
        await tell(tx, { userId: target.userId, at: now, kind: "message_taken_down", reason: input.reason });
      await appendRecord(tx, {
        actor: "person",
        ...press,
        at: now,
        action: down ? "report.message.take_down" : "report.message.leave_up",
        room: "reports",
        subjectKind: "message",
        subjectId: messageId,
        detail: { reports, ...(input.reason && { reason: input.reason }) },
      });
      return { result: { hidden: down } };
    },
    clock,
  );
}

/** Everyone a message is about, whether or not somebody reported it: its writer, and whoever it was written to. Undefined when it is gone. */
export async function whoseMessage(id: string, db: Tx = prisma()): Promise<Whose | undefined> {
  const row = await db.helpMessage.findUnique({
    where: { id },
    select: { ...people, thread: { select: { userId: true, game: { select: { makerUserId: true } } } } },
  });
  return whole(row, "thread")
    ? { ...whose(row), maker: row.thread.game.makerUserId, under: [row.thread.userId] }
    : undefined;
}
/** Hides a held message that is up, until a person looks. Answers who wrote it, or null when it hid nothing. */
export async function hideMessage(tx: Tx, id: string, reason: HelpReportReason, at: Date): Promise<string | null> {
  const { count } = await tx.helpMessage.updateMany({
    where: { id, hiddenAt: null },
    data: { hiddenAt: at, hiddenById: null, hiddenReason: reason },
  });
  return count ? (await tx.helpMessage.findUniqueOrThrow({ where: { id }, select: { userId: true } })).userId : null;
}
const SHOWN = { hiddenAt: null, hiddenById: null, hiddenReason: null };
/** Shows a held message again, as it was. */
export const undoHiddenMessage = (tx: Tx, id: string) => tx.helpMessage.update({ where: { id }, data: SHOWN });

/** Holds a message, after the accounts that a decision on it may tell. */
export async function holdMessage(tx: Tx, id: string): Promise<void> {
  const held = await whoseMessage(id, tx);
  if (held) await holdTold(tx, held);
  await lockAnswer(tx, id);
}
/**
 * A person's decision on a message that only our AI has hidden: it stays hidden, as if they had taken it down, or it shows again. Either
 * way its reports close. While the Owner has a case about its words it is theirs alone: `gone`. The caller holds it, and nothing but
 * its open card in Held may call this. Answers who wrote it, and why it was hidden.
 */
export async function decideHiddenMessage(
  tx: Tx,
  by: Decider,
  id: string,
  keep: boolean,
  at: Date,
): Promise<HiddenResult> {
  const about = await whoseMessage(id, tx);
  const found = await tx.helpMessage.findUnique({
    where: { id },
    select: { userId: true, fromMaker: true, madeAt: true, hiddenAt: true, hiddenById: true, hiddenReason: true },
  });
  if (!about || !found?.hiddenAt || found.hiddenById || (await wordsLocked({ kind: "message", id }, tx))) return "gone";
  const press = await decided(tx, by, about);
  if (!press) return "own";
  if (keep) await tx.helpMessage.update({ where: { id }, data: { hiddenById: press.actorId } });
  else await undoHiddenMessage(tx, id);
  const reports = await closeReports(tx, id, found.fromMaker, keep, at),
    reason = found.hiddenReason!;
  await closeFlag(
    tx,
    { kind: "message", thingId: id, changedAt: found.madeAt },
    keep ? "kept_hidden" : "put_back",
    press.actorId,
    at,
  );
  await appendRecord(tx, {
    actor: "person",
    ...press,
    at,
    action: keep ? "held.keep_hidden" : "held.put_back",
    room: "held",
    subjectKind: "message",
    subjectId: id,
    detail: { reports, ...(keep && { reason }) },
  });
  return { writer: found.userId, reason };
}
