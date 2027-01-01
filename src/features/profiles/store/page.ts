// A page as others see it.
import { createHmac } from "node:crypto";
import { type Clock, systemClock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { createRateLimiter, placeOf } from "../../../lib/server/rate-limit.ts";
import { ladderFolderOf, visibleAges } from "../../games/games.ts";
import { apartSql, askersOf, friendsSee, relationTo } from "../../people/people.ts";
import { activityWindows } from "../activity.ts";
import type { ActivityLine, FollowCursor, FollowTab, PageReport, PersonTab, Visitor } from "../ports.ts";
import { newPictures } from "./pictures.ts";
import { extras, heldLinks, lockAnyPage, openTakedown, orderBy } from "./rows.ts";

export const MAX_ITEM_OFFSET = 2000;
const memberReads = { max: 120, windowMs: 60_000 };
const guestReads = { max: 30, windowMs: 60_000 };

export function itemLimit(
  viewer: Visitor,
  getClientAddress: () => string,
  secret: string,
  read: "items" | "follows" = "items",
) {
  const key = viewer
    ? "user:" + viewer.userId
    : "address:" + createHmac("sha256", secret).update(placeOf(getClientAddress())).digest("hex");
  return profileRepository().limiter.hit("api:pages:" + read + ":" + key, viewer ? memberReads : guestReads);
}

const published = { listed: true, user: { status: "active" as const }, userId: { not: "ruken-custodian" } };
const owner = { select: { adultOn: true } } as const;

function readable(viewer: Visitor) {
  return viewer ? { userId: published.userId, OR: [{ ...published }, { userId: viewer.userId }] } : published;
}

function audience(viewer: Visitor) {
  return {
    adultOn: true,
    status: true,
    followers: { where: { followerId: viewer?.userId ?? "" }, select: { id: true } },
    follows: { where: { makerId: viewer?.userId ?? "" }, select: { id: true } },
  } as const;
}

const tileSelect = {
  name: true,
  slug: true,
  clips: {
    where: { encodedAt: { not: null }, ladder: { isEmpty: false } },
    orderBy: [{ shape: "asc" }, { position: "asc" }],
    take: 1,
    select: { key: true },
  },
  pictures: { orderBy: { position: "asc" }, take: 1, select: { key: true } },
} satisfies Prisma.GameSelect;

function tile({ name, slug, clips, pictures }: Prisma.GameGetPayload<{ select: typeof tileSelect }>) {
  return {
    name,
    slug,
    poster: clips[0]
      ? "/media/" + ladderFolderOf(clips[0].key) + "poster.jpg"
      : pictures[0]
        ? "/media/" + pictures[0].key
        : null,
  };
}

export function profileRepository(clock: Clock = systemClock, db = prisma()) {
  const visible = (viewer: Visitor) => ({
    state: "live" as const,
    OR: [{ releasedAt: null }, { releasedAt: { lte: new Date(clock.epochMs()) } }],
    ageRating: { in: visibleAges(viewer) },
  });
  return {
    relationTo,
    audience: (handle: string, viewer: Visitor) =>
      db.makerPage.findFirst({
        where: { handle, ...readable(viewer) },
        select: { userId: true, listed: true, user: { select: audience(viewer) } },
      }),
    extras: (id: string) => extras(db, id),
    newPictures: (userId: string) => newPictures(db, userId),
    heldLinks: (ids: string[]) => heldLinks(db, ids),
    page: (handle: string, viewer: Visitor) =>
      db.makerPage.findFirst({
        where: { handle, ...readable(viewer) },
        select: {
          id: true,
          listed: true,
          userId: true,
          name: true,
          oneLine: true,
          photoKey: true,
          themeId: true,
          user: {
            select: {
              ...audience(viewer),
              _count: {
                select: {
                  followers: { where: { follower: { status: "active" } } },
                  follows: { where: { maker: { status: "active" } } },
                  games: { where: { state: "live" } },
                  playerReviews: { where: { hiddenAt: null, game: visible(viewer) } },
                },
              },
            },
          },
          links: {
            where: { hidden: false },
            orderBy: [...orderBy],
            select: { id: true, kind: true, url: true, title: true },
          },
        },
      }),
    // A visit and a tap are counted by hand, as Prisma would call the page and the link changed. Each answers how many it found.
    visit: (id: string) => db.$executeRaw`UPDATE "MakerPage" p SET views = views + 1 FROM "User" u
      WHERE p.id = ${id} AND p.listed AND u.id = p."userId" AND u.status = 'active' AND u.id <> ${published.userId.not}`,
    async tiles(makerUserId: string, viewer: Visitor) {
      const games = await db.game.findMany({
        where: { makerUserId, ...visible(viewer) },
        orderBy: [{ releasedAt: "desc" }, { slug: "asc" }],
        select: tileSelect,
      });
      return games.map(tile);
    },
    async activity(userId: string, viewer: NonNullable<Visitor>, earns: boolean) {
      if (userId !== viewer.userId && (await relationTo(userId, viewer.userId)).restricted) return [];
      const show = await friendsSee(userId);
      const lines: ActivityLine[] = [];
      const { recent, week } = activityWindows(clock);
      const where = { userId, game: visible(viewer) };
      const game = { select: tileSelect };
      const current =
        show.playing &&
        (await db.playSession.findFirst({
          where: { ...where, beats: { some: { receivedAt: recent } } },
          orderBy: [{ startedAt: "desc" }, { id: "desc" }],
          select: { game, gameId: true },
        }));
      if (current) lines.push({ kind: "playing", ...tile(current.game) });
      if (show.played) {
        const sessions = await db.playSession.groupBy({
          by: ["gameId"],
          where: { ...where, startedAt: week, gameId: current ? { not: current.gameId } : undefined },
          orderBy: [{ _max: { startedAt: "desc" } }, { gameId: "asc" }],
          take: 3,
        });
        const games = await db.game.findMany({
          where: { ...visible(viewer), id: { in: sessions.map(s => s.gameId) } },
          select: { ...tileSelect, id: true },
        });
        for (const session of sessions) {
          const played = games.find(g => g.id === session.gameId);
          if (played) lines.push({ kind: "played", ...tile(played) });
        }
      }
      if (show.earned && earns) {
        const award = await db.playerAchievement.findFirst({
          where: { userId, earnedAt: week, achievement: { hidden: false, retired: false, game: visible(viewer) } },
          orderBy: [{ earnedAt: "desc" }, { id: "desc" }],
          select: { achievement: { select: { game, title: true } } },
        });
        if (award) lines.push({ kind: "earned", title: award.achievement.title, ...tile(award.achievement.game) });
      }
      return lines;
    },
    async follows(userId: string, viewer: Visitor, tab: FollowTab, q: string, after: FollowCursor | null) {
      const maker = Prisma.sql`f."makerId"`,
        follower = Prisma.sql`f."followerId"`;
      const [owner, other] = tab === "followers" ? [maker, follower] : [follower, maker];
      const following = viewer
        ? Prisma.sql`EXISTS (SELECT 1 FROM "MakerFollow" mine
        WHERE mine."followerId" = ${viewer.userId} AND mine."makerId" = ${other})`
        : Prisma.sql`NULL::boolean`;
      const cursor = after
        ? Prisma.sql`AND (f."followedAt", ${other}) < (${after.followedAt}, ${after.otherId})`
        : Prisma.empty;
      const prefix = q
        ? Prisma.sql`AND (starts_with(lower(p.handle), ${q}) OR
        starts_with(lower(regexp_replace(regexp_replace(normalize(p.name, NFD), '[\u0300-\u036f]', '', 'g'), '[[:space:]]+', ' ', 'g')), ${q}))`
        : Prisma.empty;
      // Probe both unique keys per edge. Plain joins can scan all accounts or pages for a popular list.
      return db.$queryRaw<
        (FollowCursor & {
          handle: string;
          name: string;
          photoKey: string | null;
          adultOn: Date | null;
          following: boolean | null;
        })[]
      >(Prisma.sql`
        SELECT f."followedAt", ${other} AS "otherId", p.handle, p.name, p."photoKey", u."adultOn", ${following} AS following
        FROM "MakerFollow" f JOIN LATERAL (
          SELECT id, "adultOn" FROM "User" WHERE id = ${other} AND status = 'active' LIMIT 1
        ) u ON true JOIN LATERAL (
          SELECT handle, name, "photoKey" FROM "MakerPage" WHERE "userId" = u.id AND listed LIMIT 1
        ) p ON true
        WHERE ${owner} = ${userId} AND u.id <> 'ruken-custodian'
          AND ${apartSql(askersOf(viewer), other, true)} ${cursor} ${prefix}
        ORDER BY f."followedAt" DESC, ${other} DESC LIMIT 21`);
    },
    async items(userId: string, viewer: Visitor, tab: PersonTab, skip: number) {
      const size = 20;
      const where = { userId, game: visible(viewer) };
      const range = { skip, take: size + 1, orderBy: [{ madeAt: "desc" as const }, { id: "desc" as const }] };
      const game = { select: tileSelect };
      const items =
        tab === "reposts"
          ? (await db.gameMark.findMany({ ...range, where: { ...where, kind: "repost" }, select: { game } })).map(row =>
              tile(row.game),
            )
          : (
              await db.playerReview.findMany({
                ...range,
                where: { ...where, hiddenAt: null },
                select: { game, stars: true, words: true },
              })
            ).map(row => ({ ...tile(row.game), review: { stars: row.stars, text: row.words ?? "" } }));
      return {
        items: items.slice(0, size),
        next: items.length > size && skip + size <= MAX_ITEM_OFFSET ? skip + size : null,
      };
    },
    link: (id: string, viewer: Visitor) =>
      db.pageLink.findUnique({
        where: { id, hidden: false, page: readable(viewer) },
        select: { url: true, page: { select: { userId: true, user: owner } } },
      }),
    tap: (
      id: string,
      url: string,
    ) => db.$executeRaw`UPDATE "PageLink" l SET taps = taps + 1 FROM "MakerPage" p JOIN "User" u ON u.id = p."userId"
      WHERE l.id = ${id} AND l.url = ${url} AND NOT l.hidden AND p.id = l."pageId" AND p.listed AND u.status = 'active' AND u.id <> ${published.userId.not}`,
    target: (handle: string) => db.makerPage.findFirst({ where: { handle, ...published }, select: { userId: true } }),
    limiter: createRateLimiter(db, clock),
    mine: (userId: string, pageUserId: string) =>
      db.pageReport.findUnique({
        where: { userId_pageUserId: { userId, pageUserId } },
        select: { reason: true, note: true },
      }),
    /** Keeps a report on a page that is up, and answers whether it did. The lock keeps it from landing during a decision. */
    save: (userId: string, pageUserId: string, input: PageReport) =>
      db.$transaction(async tx => {
        await lockAnyPage(tx, pageUserId);
        if (!(await tx.makerPage.count({ where: { AND: [{ userId: pageUserId }, published] } }))) return false;
        const changedAt = new Date(clock.epochMs());
        await tx.pageReport.upsert({
          where: { userId_pageUserId: { userId, pageUserId } },
          create: { userId, pageUserId, ...input, madeAt: changedAt, changedAt },
          update: { ...input, changedAt },
        });
        return true;
      }),
    takenDown: (userId: string) => openTakedown(db, userId),
    withdraw: (userId: string, pageUserId: string) => db.pageReport.deleteMany({ where: { userId, pageUserId } }),
  };
}
