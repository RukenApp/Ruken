import { apartOf, apartSql, notApart } from "../people/people.ts";
import { systemClock } from "../../lib/clock.ts";
import { prisma } from "../../lib/server/db.ts";
import { Prisma } from "../../lib/server/generated/prisma/client.ts";
import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import type { SendLimits } from "../../lib/server/root.ts";
import { actionLimit, fingerprint, receipted, type Answer, type Player } from "../actions/actions.ts";
import { visibleAges } from "../games/games.ts";
import { friendFace } from "./friends.ts";
import { sendLimit } from "./limits.ts";
import type { Friend, Send } from "./ports.ts";
import { groupSends } from "./your-turn.ts";

export async function friendsOf(userId: string, clock = systemClock) {
  const rows = await prisma().$queryRaw<(Friend & { adultOn: Date | null })[]>(Prisma.sql`
    SELECT p.handle, p.name, p."photoKey", u."adultOn"
    FROM "MakerFollow" a
    JOIN "MakerFollow" b ON b."makerId" = a."followerId" AND b."followerId" = a."makerId"
    JOIN "User" u ON u.id = a."makerId"
    JOIN "MakerPage" p ON p."userId" = u.id
    WHERE a."followerId" = ${userId} AND u.id <> ${userId} AND u.status = 'active' AND p.listed
      AND NOT EXISTS (SELECT 1 FROM "Studio" s WHERE s."userId" = u.id)
      AND ${apartSql(userId, Prisma.sql`u.id`)}
    ORDER BY GREATEST(a."followedAt", b."followedAt") DESC, p.handle LIMIT 200`);
  return rows.map(row => friendFace(row, clock));
}

/** Their friends: people who follow them back. A studio is nobody's friend. */
function mutual(userId: string) {
  return {
    ...notApart(userId),
    status: "active" as const,
    studio: null,
    id: { not: userId },
    followers: { some: { followerId: userId } },
    follows: { some: { makerId: userId } },
  };
}

export function friendOf(userId: string, handle: string) {
  return prisma().makerPage.findFirst({
    where: { handle, listed: true, user: mutual(userId) },
    select: { userId: true },
  });
}

function gameOf(tx: Prisma.TransactionClient, viewer: Player, slug: string) {
  return tx.game.findFirst({
    where: { slug, state: "live", livePullId: { not: null }, ageRating: { in: visibleAges(viewer) } },
    select: { id: true },
  });
}

async function recipients(tx: Prisma.TransactionClient, userId: string, to: string[]) {
  // Serialize with a block by either endpoint, then recheck mutual follows.
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId}
    OR id IN (SELECT "userId" FROM "MakerPage" WHERE handle = ANY(${to}::text[]))
    ORDER BY id FOR NO KEY UPDATE`;
  return tx.makerPage.findMany({
    where: { handle: { in: to }, listed: true, user: mutual(userId) },
    select: { userId: true },
    orderBy: { userId: "asc" },
  });
}

export async function sendTalk(
  viewer: Player,
  id: string,
  talkId: string,
  to: string[],
  limits: () => Promise<SendLimits>,
  clock = systemClock,
) {
  const { userId } = viewer;
  const { muted } = await apartOf(userId);
  return receipted(
    {
      userId,
      id,
      kind: "talk-send",
      fingerprint: await fingerprint("talk-send", { talk: talkId, to }),
      limit: async () => sendLimit(createRateLimiter(prisma(), clock), userId, await limits(), to.length),
    },
    async (tx, now) => {
      const talk = await tx.talk.findFirst({
        where: {
          id: talkId,
          hiddenAt: null,
          user: { status: "active", ...notApart(userId), id: { notIn: [...muted] } },
          game: { state: "live", livePullId: { not: null }, ageRating: { in: visibleAges(viewer) } },
        },
        select: { id: true },
      });
      if (!talk) return 404;
      const friends = await recipients(tx, userId, to);
      if (friends.length !== to.length) return 403;
      const created = await tx.talkSend.createManyAndReturn({
        data: friends.map(friend => ({ fromId: userId, toId: friend.userId, talkId, sentAt: now })),
        skipDuplicates: true,
        select: { id: true },
      });
      return { result: { sent: friends.length }, undo: { type: "talk_send", ids: created.map(row => row.id) } };
    },
    clock,
  );
}

export async function sendGame(
  viewer: Player,
  id: string,
  { game, to }: Send,
  limits: () => Promise<SendLimits>,
  clock = systemClock,
) {
  const { userId } = viewer;
  return receipted(
    {
      userId,
      id,
      kind: "send",
      fingerprint: await fingerprint("send", { game, to }),
      limit: async () => sendLimit(createRateLimiter(prisma(), clock), userId, await limits(), to.length),
    },
    async (tx, now) => {
      const target = await gameOf(tx, viewer, game);
      if (!target) return 404;
      const friends = await recipients(tx, userId, to);
      if (friends.length !== to.length) return 403;
      const created = await tx.gameSend.createManyAndReturn({
        data: friends.map(friend => ({ fromId: userId, toId: friend.userId, gameId: target.id, sentAt: now })),
        skipDuplicates: true,
        select: { id: true },
      });
      return { result: { sent: friends.length }, undo: { type: "send", ids: created.map(row => row.id) } };
    },
    clock,
  );
}

export async function removeFromYourTurn(viewer: Player, id: string, game: string, clock = systemClock) {
  const { userId } = viewer;
  return receipted(
    { userId, id, kind: "remove", fingerprint: await fingerprint("remove", { game }) },
    async (tx, now) => {
      const target = await gameOf(tx, viewer, game);
      if (!target) return 404;
      const gameId = target.id;
      // Serialize even the first removal, when there is no previous cutoff to lock.
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR NO KEY UPDATE`;
      if (!(await tx.gameSend.count({ where: { gameId, toId: userId } }))) return 404;
      const where = { userId_gameId: { userId, gameId } };
      const previous = await tx.yourTurnRemoval.findUnique({ where });
      await tx.yourTurnRemoval.upsert({
        where,
        create: { userId, gameId, removedAt: now },
        update: { removedAt: now },
      });
      return {
        result: { removed: true },
        undo: { type: "remove", gameId, removedAt: previous?.removedAt.toISOString() ?? null },
      };
    },
    clock,
  );
}

export async function markSeen(userId: string, clock = systemClock): Promise<Answer> {
  const db = prisma();
  const limit = await actionLimit(createRateLimiter(db, clock), userId);
  if (!limit.allowed) return { limited: limit.retryAfterSeconds };
  await db.gameSend.updateMany({ where: { toId: userId, seenAt: null }, data: { seenAt: new Date(clock.epochMs()) } });
  return { result: { seen: true } };
}

export async function hasUnseen(userId: string, gameIds: string[]) {
  if (!gameIds.length) return false;
  const { muted } = await apartOf(userId);
  const [row] = await prisma().$queryRaw<{ unseen: boolean }[]>(Prisma.sql`
    SELECT EXISTS (
      SELECT 1 FROM "GameSend" s
      JOIN "User" u ON u.id = s."fromId" AND u.status = 'active'
      JOIN "MakerPage" p ON p."userId" = u.id AND p.listed
      LEFT JOIN "YourTurnRemoval" r ON r."userId" = s."toId" AND r."gameId" = s."gameId"
      WHERE s."toId" = ${userId} AND s."seenAt" IS NULL AND s."gameId" = ANY(${gameIds}::text[])
        AND ${apartSql(userId, Prisma.sql`u.id`)} AND u.id <> ALL(${[...muted]}::text[])
        AND (r."removedAt" IS NULL OR s."sentAt" > r."removedAt")
    ) AS unseen`);
  return row!.unseen;
}

export async function yourTurn(userId: string, clock = systemClock) {
  const db = prisma();
  const rows = await db.gameSend.findMany({
    where: {
      toId: userId,
      from: {
        status: "active",
        ...notApart(userId),
        id: { notIn: [...(await apartOf(userId)).muted] },
        makerPage: { listed: true },
      },
    },
    select: {
      gameId: true,
      sentAt: true,
      seenAt: true,
      from: { select: { adultOn: true, makerPage: { select: { handle: true, name: true, photoKey: true } } } },
    },
    orderBy: [{ sentAt: "desc" }, { id: "desc" }],
  });
  const removals = await db.yourTurnRemoval.findMany({ where: { userId }, select: { gameId: true, removedAt: true } });
  return groupSends(
    rows.map(({ from, ...row }) => ({
      ...row,
      from: friendFace({ ...from.makerPage!, adultOn: from.adultOn }, clock),
    })),
    removals,
  );
}

export const readSent: import("./ports.ts").ReadSent = async viewer => {
  const rows = await prisma().gameSend.groupBy({
    by: ["gameId"],
    where: { fromId: viewer.userId, game: { state: "live", ageRating: { in: visibleAges(viewer) } } },
    _count: true,
    orderBy: [{ _max: { sentAt: "desc" } }, { gameId: "asc" }],
  });
  return rows;
};
