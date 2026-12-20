import { systemClock, type Clock } from "../../lib/clock.ts";
import { prisma } from "../../lib/server/db.ts";
import { Prisma } from "../../lib/server/generated/prisma/client.ts";
import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import { fingerprint, receipted, type Player, type Answer, type Result } from "../actions/actions.ts";
import { isAdultOn } from "../accounts/accounts.ts";
import { visibleAges } from "../games/games.ts";
import { studioCursor, type Show, type StudioRow, type StudioPage, fiveInRow, offered, threadState, type OfferedTopic, type Thread } from "./rules.ts";

type Tx = Prisma.TransactionClient;
const hour = 3600_000;
const limits = { hourly: 3, daily: 10, game: 30, write: 20, state: 20 };
const visible = (viewer: Player) => ({
  state: "live" as const, livePullId: { not: null }, ageRating: { in: visibleAges(viewer) },
});
const owned = (viewer: Player, id: string) => ({ id, userId: viewer.userId, game: visible(viewer) });

export async function openThreadId(viewer: Player, slug: string) {
  const thread = await prisma().helpThread.findFirst({
    where: { userId: viewer.userId, state: "open", game: { slug, ...visible(viewer) } }, select: { id: true },
  });
  return thread?.id ?? null;
}

// The same lock covers creation, closing and reopening, including two different fixed threads.
async function lockMember(tx: Tx, userId: string) {
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR NO KEY UPDATE`;
}

export async function ask(viewer: Player, id: string, slug: string, topic: OfferedTopic, words: string,
  clock = systemClock): Promise<Answer> {
  const { userId } = viewer;
  const query = { where: { slug, ...visible(viewer) }, select: { id: true, makerUserId: true } };
  const game = await prisma().game.findFirst(query);
  if (!game) return 404;
  if (game.makerUserId === userId) return 403;
  const gameId = game.id;
  const kind = "help-ask";
  const limiter = createRateLimiter(prisma(), clock);
  async function limit() {
    const hourly = await limiter.hit("api:help:ask:h:" + userId, { max: limits.hourly, windowMs: hour });
    if (!hourly.allowed) return hourly;
    const day = await limiter.hit("api:help:ask:d:" + userId, { max: limits.daily, windowMs: 24 * hour });
    return day.allowed ? limiter.hit("api:help:ask:g:" + gameId, { max: limits.game, windowMs: hour }) : day;
  }
  return receipted({ userId, id, kind, limit, fingerprint: await fingerprint(kind, { slug, topic, words }) },
    async (tx, now) => {
      await lockMember(tx, userId);
      const current = await tx.game.findFirst(query);
      if (current?.id !== gameId) return 404;
      if (current.makerUserId === userId) return 403;
      const key = "h" + crypto.randomUUID().replaceAll("-", "").slice(0, 23);
      const [created] = await tx.$queryRaw<{ id: string }[]>`
        INSERT INTO "HelpThread" (id, "gameId", "userId", topic, state, "madeAt", "lastAt")
        VALUES (${key}, ${gameId}, ${userId}, ${topic}::"HelpTopic", 'open', ${now}, ${now})
        ON CONFLICT ("userId", "gameId") WHERE state = 'open' DO NOTHING RETURNING id`;
      if (!created) {
        const existing = await tx.helpThread.findFirstOrThrow({ where: { userId, gameId, state: "open" }, select: { id: true } });
        return { result: { threadId: existing.id, existing: true } };
      }
      await tx.helpMessage.create({ data: { threadId: created.id, userId, fromMaker: false, words, madeAt: now } });
      return { result: { threadId: created.id, existing: false } };
    }, clock);
}

export async function threadForAsker(viewer: Player, id: string, clock = systemClock): Promise<Thread | null> {
  const row = await prisma().helpThread.findFirst({
    where: owned(viewer, id),
    select: { state: true, topic: true, game: { select: { name: true, slug: true,
      pictures: { take: 1, orderBy: { position: "asc" }, select: { key: true } },
      maker: { select: { name: true, adultOn: true, makerPage: { select: { name: true, listed: true, photoKey: true } } } } } },
      messages: { orderBy: [{ madeAt: "asc" }, { id: "asc" }],
        select: { id: true, madeAt: true, fromMaker: true, words: true, hiddenAt: true } } },
  });
  if (!row) return null;
  const { name, slug, maker, pictures } = row.game;
  const picture = pictures[0] ? "/media/" + pictures[0].key : undefined;
  const page = maker.makerPage;
  const photo = page?.listed && page.photoKey && isAdultOn(maker.adultOn, clock) ? "/media/" + page.photoKey : undefined;
  const state = threadState(row.state, row.messages.at(-1), clock);
  return { id, game: { name, slug, picture }, photo, maker: page?.name ?? maker.name, topic: offered(row.topic) ?? "other",
    state, waiting: state === "waiting", messages: row.messages.map(({ hiddenAt, words, ...message }) =>
      ({ ...message, hidden: hiddenAt !== null, words: hiddenAt === null ? words : null })) };
}

async function lockedThread(tx: Tx, viewer: Player, threadId: string) {
  await lockMember(tx, viewer.userId);
  await tx.$queryRaw`SELECT id FROM "HelpThread" WHERE id = ${threadId} AND "userId" = ${viewer.userId} FOR UPDATE`;
  return tx.helpThread.findFirst({ where: owned(viewer, threadId), select: { state: true, gameId: true } });
}

function memberLimit(action: "write" | "state", userId: string, clock: Clock) {
  return () => createRateLimiter(prisma(), clock).hit("api:help:" + action + ":" + userId,
    { max: limits[action], windowMs: hour });
}

class StreakLimit extends Error {}

export async function write(viewer: Player, id: string, threadId: string, words: string, clock = systemClock): Promise<Answer> {
  const { userId } = viewer, kind = "help-write";
  try {
    return await receipted({ userId, id, kind, limit: memberLimit("write", userId, clock),
      fingerprint: await fingerprint(kind, { threadId, words }) }, async (tx, now) => {
      const thread = await lockedThread(tx, viewer, threadId);
      if (!thread) return 404;
      if (thread.state === "fixed") return 409;
      const last = await tx.helpMessage.findMany({ where: { threadId }, select: { fromMaker: true },
        orderBy: [{ madeAt: "desc" }, { id: "desc" }], take: 5 });
      if (fiveInRow(last)) throw new StreakLimit();
      const message = await tx.helpMessage.create({ data: { threadId, userId, fromMaker: false, words, madeAt: now } });
      await tx.helpThread.update({ where: { id: threadId }, data: { lastAt: now } });
      return { result: { messageId: message.id } };
    }, clock);
  } catch (error) {
    if (error instanceof StreakLimit) return { limited: hour / 1000 };
    throw error;
  }
}

export async function setState(viewer: Player, id: string, threadId: string, state: "fixed" | "open",
  clock = systemClock): Promise<Answer> {
  const { userId } = viewer, kind = "help-state";
  return receipted({ userId, id, kind, limit: memberLimit("state", userId, clock),
    fingerprint: await fingerprint(kind, { threadId, state }) }, async (tx, now): Promise<404 | { result: Result }> => {
    const thread = await lockedThread(tx, viewer, threadId);
    if (!thread) return 404;
    const fixed = state === "fixed";
    if (!fixed && thread.state === "fixed") {
      const open = await tx.helpThread.findFirst({ where: { userId, gameId: thread.gameId, state: "open" }, select: { id: true } });
      if (open) return { result: { threadId: open.id, existing: true } };
    }
    if (thread.state !== state)
      await tx.helpThread.update({ where: { id: threadId }, data: { state, fixedAt: fixed ? now : null } });
    return { result: { fixed } };
  }, clock);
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
      SELECT "fromMaker", words FROM "HelpMessage" WHERE "threadId" = t.id
      ORDER BY "madeAt" DESC, id DESC LIMIT 1
    ) m ON true
    WHERE g."makerUserId" = ${userId} AND (
      (t.state = 'open' AND NOT m."fromMaker") OR
      (t.state = 'fixed' AND t."fixedAt" BETWEEN ${since} AND ${now}))`;
}

export async function studioInboxCount(userId: string, clock = systemClock) {
  const [count] = await prisma().$queryRaw<{ n: number }[]>(sql`
    SELECT count(*)::int AS n FROM (${studioRows(userId, new Date(clock.epochMs()))}) r
    LEFT JOIN "InboxState" s ON s."userId" = ${userId}
    WHERE needs OR at > coalesce(s."studioSeenAt", 'epoch')`);
  return count!.n;
}

type ListOptions = { show?: Show; cursor?: Pick<StudioRow, "at" | "id"> | null; clock?: Clock };
export async function forMaker(userId: string, { show = "everything", cursor, clock = systemClock }: ListOptions = {}): Promise<StudioPage> {
  const now = new Date(clock.epochMs());
  const before = cursor ? sql`AND (at, id) < (${new Date(cursor.at)}, ${cursor.id})` : Prisma.empty;
  type Row = Omit<StudioRow, "at"> & { at: Date };
  const [maker, records] = await Promise.all([
    prisma().user.findUniqueOrThrow({ where: { id: userId }, select: { name: true, makerPage: { select: { name: true } } } }),
    prisma().$queryRaw<Row[]>(sql`
      SELECT id, at, player, game, quote FROM (${studioRows(userId, now)}) r
      WHERE (${show === "everything"} OR needs = ${show === "needs"}) ${before}
      ORDER BY at DESC, id DESC LIMIT 21`),
  ]);
  const rows = records.slice(0, 20).map(row => ({ ...row, at: row.at.toISOString() }));
  return { rows, next: records.length > 20 ? studioCursor(rows[19]!) : null,
    asOf: now.toISOString(), studio: maker.makerPage?.name ?? maker.name };
}

const summary = {
  id: true, topic: true, state: true, madeAt: true, lastAt: true, fixedAt: true,
  user: { select: { name: true, makerPage: { select: { name: true, listed: true } } } },
} as const;
function shownName(user: { name: string; makerPage: { name: string; listed: boolean } | null }) {
  return user.makerPage?.listed ? user.makerPage.name : user.name;
}

const latest = [{ madeAt: "desc" }, { id: "desc" }] satisfies Prisma.HelpMessageOrderByWithRelationInput[];
const makerScope = (userId: string, gameId?: string) => ({
  gameId, game: { makerUserId: userId }, user: { status: "active" as const },
});

export async function makerGame(userId: string, slug: string) {
  return prisma().game.findFirst({ where: { slug, makerUserId: userId }, select: { id: true } });
}

export async function forGame(userId: string, gameId: string) {
  const game = await prisma().game.findFirst({
    where: { id: gameId, makerUserId: userId },
    select: { helpThreads: { where: { user: { status: "active" } }, orderBy: [{ lastAt: "desc" }, { id: "desc" }],
      select: { ...summary, messages: { orderBy: latest, take: 1, select: { fromMaker: true, words: true, hiddenAt: true } } } } },
  });
  return game?.helpThreads.map(({ user, messages: [last], ...thread }) => ({
    ...thread, player: shownName(user), needsAnswer: thread.state === "open" && last?.fromMaker === false,
    quote: last && !last.hiddenAt ? [...last.words].slice(0, 140).join("") : null,
  })) ?? null;
}

type MakerOptions = { gameId?: string; clock?: Clock };
export async function threadForMaker(userId: string, id: string, { gameId }: MakerOptions = {}) {
  const row = await prisma().helpThread.findFirst({
    where: { id, ...makerScope(userId, gameId) },
    select: { ...summary, game: { select: { name: true, slug: true,
      maker: { select: { name: true, makerPage: { select: { name: true } } } } } },
      messages: { orderBy: [{ madeAt: "asc" }, { id: "asc" }],
        select: { id: true, madeAt: true, fromMaker: true, words: true, hiddenAt: true, hiddenReason: true } } },
  });
  if (!row) return null;
  const { user, game: { maker, ...game }, messages, ...thread } = row;
  return { ...thread, game, topic: offered(thread.topic) ?? "other" as const,
    studio: maker.makerPage?.name ?? maker.name, player: shownName(user),
    needsAnswer: thread.state === "open" && messages.at(-1)?.fromMaker === false,
    messages: messages.map(({ hiddenAt, words, ...message }) =>
      ({ ...message, hidden: hiddenAt !== null, words: hiddenAt ? null : words })) };
}

export async function answer(userId: string, id: string, threadId: string, words: string,
  { gameId, clock = systemClock }: MakerOptions = {}): Promise<Answer> {
  const kind = "help-answer";
  return receipted({ userId, id, kind, fingerprint: await fingerprint(kind, { gameId: gameId ?? null, threadId, words }),
    limit: () => createRateLimiter(prisma(), clock).hit("api:help:answer:" + userId, { max: 60, windowMs: hour }) },
  async (tx, now) => {
    await tx.$queryRaw`SELECT id FROM "HelpThread" WHERE id = ${threadId} FOR UPDATE`;
    const thread = await tx.helpThread.findFirst({ where: { id: threadId, ...makerScope(userId, gameId) }, select: { state: true } });
    if (!thread) return 404;
    if (thread.state === "fixed") return 409;
    const message = await tx.helpMessage.create({ data: { threadId, userId, fromMaker: true, words, madeAt: now } });
    await tx.helpThread.update({ where: { id: threadId }, data: { lastAt: now } });
    return { result: { messageId: message.id } };
  }, clock);
}
