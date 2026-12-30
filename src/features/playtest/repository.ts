import { systemClock } from "../../lib/clock.ts";
import { prisma } from "../../lib/server/db.ts";
import { Prisma } from "../../lib/server/generated/prisma/client.ts";
import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import { actionLimit, fingerprint, receipted } from "../actions/actions.ts";
import { friendOf } from "../sends/sends.ts";
import { eligible } from "./eligible.ts";
import { visibleAges } from "../games/games.ts";
import type { PlaytestStore, TryStore } from "./ports.ts";

const fields = {
  id: true,
  slug: true,
  name: true,
  makerUserId: true,
  state: true,
  releasedAt: true,
  playtestAsking: true,
  ageRating: true,
} as const;

/** What `eligible` says of a game's day, for `g` in a query. */
export const untilSql = (now: Date, opensAt: Date | null) =>
  Prisma.sql`CASE WHEN g."releasedAt" IS NULL THEN ${opensAt === null || now < opensAt} ELSE g."releasedAt" > ${now} END`;

export async function inviteFriend(
  userId: string,
  id: string,
  slug: string,
  to: string,
  opensAt: Date | null,
  clock = systemClock,
  personId = userId,
) {
  const kind = "playtest-invite";
  let friend: { userId: string } | null = null;
  return receipted(
    {
      userId,
      id,
      kind,
      fingerprint: await fingerprint(kind, { slug, to }),
      // Finish request-connection reads before the receipt transaction takes the connection.
      limit: async () => {
        const check = await actionLimit(createRateLimiter(prisma(), clock), userId);
        if (check.allowed) friend = await friendOf(personId, to);
        return check;
      },
    },
    async (tx, now) => {
      const game = await tx.game.findUnique({ where: { slug }, select: fields });
      if (!game || game.makerUserId !== userId || !eligible(game, now, opensAt)) return 404;
      if (!friend) return 403;
      const key = { gameId: game.id, userId: friend.userId };
      const data = { state: "in", via: "invite", decidedAt: now } as const;
      const made = await tx.playtester.createMany({ data: [{ ...key, ...data }], skipDuplicates: true });
      if (!made.count) await tx.playtester.updateMany({ where: { ...key, state: { not: "in" } }, data });
      return { result: { invited: true } };
    },
    clock,
  );
}

export function playtestRepository(withHandles = false): PlaytestStore {
  const db = prisma();
  return {
    game(slug, userId) {
      return db.game.findUnique({
        where: { slug },
        select: {
          ...fields,
          playtesters: {
            where: { userId: { in: userId ? [userId] : [] } },
            select: { state: true, takenBackAt: true },
          },
        },
      });
    },
    async badges(ids, viewer, now, undated) {
      // A relation filter keeps this a single query, even on a personalised page.
      const rows = await db.game.findMany({
        where: {
          id: { in: ids },
          state: "live",
          playtestAsking: true,
          ageRating: { in: visibleAges(viewer) },
          OR: [{ releasedAt: { gt: now } }, ...(undated ? [{ releasedAt: null }] : [])],
          ...(viewer && {
            makerUserId: { notIn: [viewer.userId, ...(viewer.teams ?? []).map(team => team.id)] },
            playtesters: { none: { userId: viewer.userId, state: { in: ["in", "removed"] } } },
          }),
        },
        select: { id: true },
      });
      return rows.map(row => row.id);
    },
    async change(gameId, userId, action, now) {
      const key = { gameId, userId };
      if (action === "leave") {
        await db.playtester.deleteMany({ where: { ...key, state: "in" } });
      } else if (action === "withdraw") {
        const gone = await db.playtester.deleteMany({ where: { ...key, state: "asked" } });
        if (!gone.count)
          await db.playtester.updateMany({
            where: { ...key, state: "declined", takenBackAt: null },
            data: { takenBackAt: now },
          });
      } else if (action === "ask") {
        const made = await db.playtester.createMany({
          data: [{ ...key, state: "asked", via: "ask", askedAt: now }],
          skipDuplicates: true,
        });
        if (!made.count)
          await db.playtester.updateMany({
            where: { ...key, state: "declined", takenBackAt: { not: null } },
            data: { takenBackAt: null },
          });
      } else {
        const data = { state: "in", via: action, decidedAt: now } as const;
        const made = await db.playtester.createMany({ data: [{ ...key, ...data }], skipDuplicates: true });
        if (!made.count)
          await db.playtester.updateMany({
            where: { ...key, state: "asked" },
            data,
          });
      }
    },
    async people(gameId, handles = withHandles) {
      const rows = await db.playtester.findMany({
        where: { gameId, state: { in: ["asked", "in"] } },
        orderBy: [{ askedAt: "desc" }, { id: "desc" }],
        select: {
          id: true,
          state: true,
          askedAt: true,
          decidedAt: true,
          user: { select: { makerPage: { select: { name: true, handle: handles, listed: true, photoKey: true } } } },
        },
      });
      function people(state: "asked" | "in") {
        return rows
          .filter(row => row.state === state)
          .map(row => {
            const page = row.user.makerPage;
            return {
              id: row.id,
              ...(handles && { handle: page?.handle ?? null }),
              name: page?.name ?? null,
              photo: page?.listed && page.photoKey ? "/media/" + page.photoKey : null,
              at: (state === "asked" ? row.askedAt! : row.decidedAt!).toISOString(),
            };
          });
      }
      return { waiting: people("asked"), playing: people("in").sort((a, b) => b.at.localeCompare(a.at)) };
    },
    async decide(gameId, id, action, now) {
      await db.playtester.updateMany({
        where: { gameId, id, state: action === "stop" ? "in" : "asked" },
        data:
          action === "stop"
            ? { state: "removed", noticeGoneAt: now }
            : action === "yes"
              ? { state: "in", decidedAt: now, noticeAt: now }
              : { state: "declined", decidedAt: now },
      });
    },
    async link(gameId, rotate, now, token) {
      return db.$transaction(async tx => {
        // Serialise even the first creation, so two rotations archive both predecessors.
        await tx.$queryRaw`SELECT id FROM "Game" WHERE id = ${gameId} FOR UPDATE`;
        const where = { gameId };
        const old = await tx.playtestLink.findUnique({ where });
        if (old && !rotate) return old.token;
        if (old) await tx.playtestOldLink.create({ data: { gameId, token: old.token, replacedAt: now } });
        const data = { token, madeAt: now };
        await tx.playtestLink.upsert({ where, create: { gameId, ...data }, update: data });
        return token;
      });
    },
    async resolve(token) {
      const query = { where: { token }, select: { game: { select: fields } } };
      const current = await db.playtestLink.findUnique(query);
      const link = current ?? (await db.playtestOldLink.findUnique(query));
      return link && { game: { ...link.game, playtesters: [] }, active: !!current };
    },
  };
}

export const readPlaytests: import("./ports.ts").ReadPlaytests = async viewer => {
  const rows = await prisma().playtester.findMany({
    where: {
      userId: viewer.userId,
      game: { state: "live", ageRating: { in: visibleAges(viewer) } },
      OR: [{ state: "asked" }, { state: "in", via: { in: ["invite", "link"] } }],
    },
    select: { state: true, game: { select: { id: true, slug: true, name: true, state: true, releasedAt: true } } },
    orderBy: [{ decidedAt: "desc" }, { askedAt: "desc" }, { id: "asc" }],
  });
  return rows.map(({ state, game }) => ({ state: state === "in" ? "in" : "asked", game }));
};

export function tryRepository(): TryStore {
  const links = prisma().tryLink;
  return {
    linkOf: gameId => links.findUnique({ where: { gameId } }),
    async make(gameId, link, old) {
      if (old) await links.updateMany({ where: { gameId, token: old }, data: link });
      else await links.createMany({ data: { gameId, ...link }, skipDuplicates: true });
      return links.findUniqueOrThrow({ where: { gameId } });
    },
    find: token =>
      links.findUnique({
        where: { token },
        select: {
          madeAt: true,
          game: {
            select: {
              slug: true,
              makerUserId: true,
              state: true,
              releasedAt: true,
              ageRating: true,
              contentMarks: true,
              heldContentMarks: true,
            },
          },
        },
      }),
  };
}
