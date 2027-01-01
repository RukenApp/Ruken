import { systemClock } from "../../lib/clock.ts";
import { prisma } from "../../lib/server/db.ts";
import { Prisma } from "../../lib/server/generated/prisma/client.ts";
import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import { isAdultOn } from "../accounts/accounts.ts";
import { actionLimit, fingerprint, receipted } from "../actions/actions.ts";
import { notApart } from "../people/people.ts";
import { friendOf } from "../sends/sends.ts";
import { eligible } from "./eligible.ts";
import { visibleAges } from "../games/games.ts";
import type { Game, Person, PlaytestStore, TryStore } from "./ports.ts";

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

const personFields = {
  id: true,
  state: true,
  askedAt: true,
  decidedAt: true,
  user: {
    select: { adultOn: true, makerPage: { select: { name: true, handle: true, listed: true, photoKey: true } } },
  },
} as const;

function personOf(row: Prisma.PlaytesterGetPayload<{ select: typeof personFields }>, handles: boolean): Person {
  const { makerPage: page, adultOn } = row.user;
  return {
    id: row.id,
    ...(handles && { handle: page?.handle ?? null }),
    name: page?.name ?? null,
    photo: page?.listed && page.photoKey && isAdultOn(adultOn, systemClock) ? "/media/" + page.photoKey : null,
    at: (row.state === "asked" ? row.askedAt! : row.decidedAt!).toISOString(),
  };
}

export function playtestRepository(withHandles = false): PlaytestStore {
  const db = prisma();
  return {
    // One question, since a game's page asks it beside everything else. Prisma reads a relation with a second one.
    async game(slug, userId) {
      type Row = Omit<Game, "playtesters"> & {
        tester: Game["playtesters"][number]["state"] | null;
        takenBackAt: Date | null;
      };
      const [row] = await db.$queryRaw<Row[]>`
        SELECT g.id, g.slug, g.name, g."makerUserId", g.state::text, g."releasedAt", g."playtestAsking", g."ageRating"::text,
          p.state::text AS tester, p."takenBackAt"
        FROM "Game" g LEFT JOIN "Playtester" p ON p."gameId" = g.id AND p."userId" = ${userId ?? null}
        WHERE g.slug = ${slug}`;
      if (!row) return null;
      const { tester, takenBackAt, ...game } = row;
      return { ...game, playtesters: tester ? [{ state: tester, takenBackAt }] : [] };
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
    async people(gameId, by, show, handles = withHandles) {
      const [waiting, playing] = await Promise.all(
        (["asked", "in"] as const).map(async state => {
          const rows = await db.playtester.findMany({
            // An ask from someone who is apart from the maker isn't shown, and nothing tells either of them.
            where: { gameId, state, ...(state === "asked" && { AND: by.map(id => ({ user: notApart(id) })) }) },
            orderBy: [state === "asked" ? { askedAt: "desc" } : { decidedAt: "desc" }, { id: "desc" }],
            take: show + 1,
            select: personFields,
          });
          return { people: rows.slice(0, show).map(row => personOf(row, handles)), more: rows.length > show };
        }),
      );
      return {
        waiting: waiting!.people,
        playing: playing!.people,
        more: { waiting: waiting!.more, playing: playing!.more },
      };
    },
    async playingOf(gameId, handles) {
      const rows = await db.makerPage.findMany({
        where: { handle: { in: handles }, user: { playtests: { some: { gameId, state: "in" } } } },
        select: { handle: true },
      });
      return new Set(rows.map(row => row.handle!));
    },
    waiting: (gameId, by) =>
      db.playtester.count({ where: { gameId, state: "asked", AND: by.map(id => ({ user: notApart(id) })) } }),
    async idOf(gameId, handle, state, by) {
      const row = await db.playtester.findFirst({
        where: {
          gameId,
          state,
          user: { makerPage: { handle } },
          ...(state === "asked" && { AND: by.map(id => ({ user: notApart(id) })) }),
        },
        select: { id: true },
      });
      return row?.id ?? null;
    },
    async apart(userId, otherId) {
      return !(await db.user.count({ where: { id: otherId, ...notApart(userId) } }));
    },
    async decide(gameId, id, action, now) {
      if (action === "undo") {
        // Back to where the no or the stop found them. Someone who took back their ask since then stays as they are.
        await db.playtester.updateMany({
          where: { gameId, id, state: "declined", takenBackAt: null, askedAt: { not: null } },
          data: { state: "asked", decidedAt: null },
        });
        await db.playtester.updateMany({
          where: { gameId, id, state: "removed", decidedAt: { not: null } },
          data: { state: "in", noticeGoneAt: null },
        });
        return;
      }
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
      state: { in: ["asked", "in"] },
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
