import { actionLimit, fingerprint, receipted } from "../actions/actions.ts";
import { activityWindows } from "./activity.ts";
import { apartSql, friendsSee, relationTo, setFriendsSee, type FriendsSee } from "../people/people.ts";
import { createHmac } from "node:crypto";
import { Prisma } from "../../lib/server/generated/prisma/client.ts";
import { prisma } from "../../lib/server/db.ts";
import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import { systemClock, type Clock } from "../../lib/clock.ts";
import { visibleAges, ladderFolderOf } from "../games/games.ts";
import { MAX_LINKS, moveLink, type LinkInput } from "./links.ts";
import type { ActivityLine, FollowCursor, FollowTab, PageReport, PersonTab, Visitor } from "./ports.ts";
import type { Section } from "./sections.ts";

// Prisma list fields collapse SQL NULL into []. Keep the standing order distinct from hiding everything.
async function extras(db: Prisma.TransactionClient, pageId: string) {
  const [row] = await db.$queryRaw<{ bannerKey: string | null; sections: Section[] | null }[]>`
    SELECT "bannerKey", sections::text[] AS sections FROM "PageExtra" WHERE "pageId" = ${pageId}`;
  return row ?? { bannerKey: null, sections: null };
}

export const MAX_ITEM_OFFSET = 2000;
const memberReads = { max: 120, windowMs: 60_000 };
const guestReads = { max: 30, windowMs: 60_000 };

export function itemLimit(viewer: Visitor, getClientAddress: () => string, secret: string, read: "items" | "follows" = "items") {
  const key = viewer ? "user:" + viewer.userId : "address:" + createHmac("sha256", secret).update(getClientAddress()).digest("hex");
  return profileRepository().limiter.hit("api:pages:" + read + ":" + key, viewer ? memberReads : guestReads);
}

const published = { listed: true, user: { status: "active" as const }, userId: { not: "ruken-custodian" } };
const orderBy = [{ position: "asc" }, { id: "asc" }] as const;
const owner = { select: { adultOn: true } } as const;

function readable(viewer: Visitor) {
  return viewer ? { userId: published.userId, OR: [{ ...published }, { userId: viewer.userId }] } : published;
}

function audience(viewer: Visitor) {
  return {
    adultOn: true, status: true,
    followers: { where: { followerId: viewer?.userId ?? "" }, select: { id: true } },
    follows: { where: { makerId: viewer?.userId ?? "" }, select: { id: true } },
  } as const;
}

const tileSelect = {
  name: true, slug: true,
  clips: { where: { encodedAt: { not: null }, ladder: { isEmpty: false } },
    orderBy: [{ shape: "asc" }, { position: "asc" }], take: 1, select: { key: true } },
  pictures: { orderBy: { position: "asc" }, take: 1, select: { key: true } },
} satisfies Prisma.GameSelect;

function tile({ name, slug, clips, pictures }: Prisma.GameGetPayload<{ select: typeof tileSelect }>) {
  return { name, slug, poster: clips[0] ? "/media/" + ladderFolderOf(clips[0].key) + "poster.jpg"
    : pictures[0] ? "/media/" + pictures[0].key : null };
}

export function profileRepository(clock: Clock = systemClock, db = prisma()) {
  const visible = (viewer: Visitor) => ({
    state: "live" as const, OR: [{ releasedAt: null }, { releasedAt: { lte: new Date(clock.epochMs()) } }],
    ageRating: { in: visibleAges(viewer) },
  });
  return {
    relationTo,
    audience: (handle: string, viewer: Visitor) => db.makerPage.findFirst({
      where: { handle, ...readable(viewer) },
      select: { userId: true, listed: true, user: { select: audience(viewer) } },
    }),
    extras: (id: string) => extras(db, id),
    page: (handle: string, viewer: Visitor) => db.makerPage.findFirst({
      where: { handle, ...readable(viewer) },
      select: { id: true, listed: true, userId: true, name: true, oneLine: true, photoKey: true, themeId: true,
        user: { select: { ...audience(viewer),
          _count: { select: {
            followers: { where: { follower: { status: "active" } } },
            follows: { where: { maker: { status: "active" } } },
            games: { where: { state: "live" } },
            playerReviews: { where: { hiddenAt: null, game: visible(viewer) } } } },
        } },
        links: { where: { hidden: false }, orderBy: [...orderBy], select: { id: true, kind: true, url: true, title: true } } },
    }),
    visit: (id: string) => db.makerPage.updateMany({ where: { id, ...published }, data: { views: { increment: 1 } } }),
    async tiles(makerUserId: string, viewer: Visitor) {
      const games = await db.game.findMany({
        where: { makerUserId, ...visible(viewer) },
        orderBy: [{ releasedAt: "desc" }, { slug: "asc" }], select: tileSelect,
      });
      return games.map(tile);
    },
    async activity(userId: string, viewer: NonNullable<Visitor>) {
      if (userId !== viewer.userId && (await relationTo(userId, viewer.userId)).restricted) return [];
      const show = await friendsSee(userId);
      const lines: ActivityLine[] = [];
      const { recent, week } = activityWindows(clock);
      const where = { userId, game: visible(viewer) };
      const game = { select: tileSelect };
      const current = show.playing && await db.playSession.findFirst({
        where: { ...where, beats: { some: { receivedAt: recent } } },
        orderBy: [{ startedAt: "desc" }, { id: "desc" }], select: { game, gameId: true },
      });
      if (current) lines.push({ kind: "playing", ...tile(current.game) });
      if (show.played) {
        const sessions = await db.playSession.groupBy({
          by: ["gameId"], where: { ...where, startedAt: week, gameId: current ? { not: current.gameId } : undefined },
          orderBy: [{ _max: { startedAt: "desc" } }, { gameId: "asc" }], take: 3,
        });
        const games = await db.game.findMany({ where: { ...visible(viewer), id: { in: sessions.map(s => s.gameId) } },
          select: { ...tileSelect, id: true } });
        for (const session of sessions) {
          const played = games.find(g => g.id === session.gameId);
          if (played) lines.push({ kind: "played", ...tile(played) });
        }
      }
      if (show.earned) {
        const award = await db.playerAchievement.findFirst({
          where: { userId, earnedAt: week, achievement: { hidden: false, retired: false, game: visible(viewer) } },
          orderBy: [{ earnedAt: "desc" }, { id: "desc" }], select: { achievement: { select: { game, title: true } } },
        });
        if (award) lines.push({ kind: "earned", title: award.achievement.title, ...tile(award.achievement.game) });
      }
      return lines;
    },
    async follows(userId: string, viewer: Visitor, tab: FollowTab, q: string, after: FollowCursor | null) {
      const maker = Prisma.sql`f."makerId"`, follower = Prisma.sql`f."followerId"`;
      const [owner, other] = tab === "followers" ? [maker, follower] : [follower, maker];
      const following = viewer ? Prisma.sql`EXISTS (SELECT 1 FROM "MakerFollow" mine
        WHERE mine."followerId" = ${viewer.userId} AND mine."makerId" = ${other})` : Prisma.sql`NULL::boolean`;
      const cursor = after ? Prisma.sql`AND (f."followedAt", ${other}) < (${after.followedAt}, ${after.otherId})` : Prisma.empty;
      const prefix = q ? Prisma.sql`AND (starts_with(lower(p.handle), ${q}) OR
        starts_with(lower(regexp_replace(regexp_replace(normalize(p.name, NFD), '[\u0300-\u036f]', '', 'g'), '[[:space:]]+', ' ', 'g')), ${q}))` : Prisma.empty;
      // Probe both unique keys per edge. Plain joins can scan all accounts or pages for a popular list.
      return db.$queryRaw<(FollowCursor & { handle: string; name: string; photoKey: string | null;
        adultOn: Date | null; following: boolean | null })[]>(Prisma.sql`
        SELECT f."followedAt", ${other} AS "otherId", p.handle, p.name, p."photoKey", u."adultOn", ${following} AS following
        FROM "MakerFollow" f JOIN LATERAL (
          SELECT id, "adultOn" FROM "User" WHERE id = ${other} AND status = 'active' LIMIT 1
        ) u ON true JOIN LATERAL (
          SELECT handle, name, "photoKey" FROM "MakerPage" WHERE "userId" = u.id AND listed LIMIT 1
        ) p ON true
        WHERE ${owner} = ${userId} AND u.id <> 'ruken-custodian'
          AND ${apartSql(viewer?.userId ?? null, other, true)} ${cursor} ${prefix}
        ORDER BY f."followedAt" DESC, ${other} DESC LIMIT 21`);
    },
    async items(userId: string, viewer: Visitor, tab: PersonTab, skip: number) {
      const size = 20;
      const where = { userId, game: visible(viewer) };
      const range = { skip, take: size + 1, orderBy: [{ madeAt: "desc" as const }, { id: "desc" as const }] };
      const game = { select: tileSelect };
      const items = tab === "reposts"
        ? (await db.gameMark.findMany({ ...range, where: { ...where, kind: "repost" }, select: { game } }))
          .map(row => tile(row.game))
        : (await db.playerReview.findMany({ ...range, where: { ...where, hiddenAt: null }, select: { game, stars: true, words: true } }))
          .map(row => ({ ...tile(row.game), review: { stars: row.stars, text: row.words ?? "" } }));
      return { items: items.slice(0, size), next: items.length > size && skip + size <= MAX_ITEM_OFFSET ? skip + size : null };
    },
    link: (id: string, viewer: Visitor) => db.pageLink.findUnique({
      where: { id, hidden: false, page: readable(viewer) },
      select: { url: true, page: { select: { userId: true, user: owner } } },
    }),
    tap: (id: string, url: string) => db.pageLink.updateMany({
      where: { id, url, hidden: false, page: published }, data: { taps: { increment: 1 } },
    }),
    target: (handle: string) => db.makerPage.findFirst({ where: { handle, ...published }, select: { userId: true } }),
    limiter: createRateLimiter(db, clock),
    mine: (userId: string, pageUserId: string) => db.pageReport.findUnique({
      where: { userId_pageUserId: { userId, pageUserId } }, select: { reason: true, note: true },
    }),
    save(userId: string, pageUserId: string, input: PageReport) {
      const changedAt = new Date(clock.epochMs());
      return db.pageReport.upsert({
        where: { userId_pageUserId: { userId, pageUserId } },
        create: { userId, pageUserId, ...input, madeAt: changedAt, changedAt }, update: { ...input, changedAt },
      });
    },
    withdraw: (userId: string, pageUserId: string) => db.pageReport.deleteMany({ where: { userId, pageUserId } }),
  };
}

export async function reportedPages(db = prisma()) {
  const pages = await db.makerPage.findMany({
    where: { user: { pageReportsReceived: { some: {} } } },
    select: { handle: true, name: true, user: { select: { pageReportsReceived: {
      orderBy: { changedAt: "desc" }, select: { reason: true, note: true, changedAt: true },
    } } } },
  });
  return pages.map(({ handle, name, user }) => ({ handle, name, reports: user.pageReportsReceived }))
    .sort((a, b) => b.reports.length - a.reports.length);
}

export function editorRepository(userId: string, db = prisma()) {
  return {
    async read() {
      const { user, ...page } = await db.makerPage.findUniqueOrThrow({ where: { userId }, include: {
        links: { orderBy: [...orderBy] }, user: { select: { _count: { select: { games: { where: { state: "live" } } } } } },
      } });
      return { ...page, maker: user._count.games > 0, ...await extras(db, page.id) };
    },
    banner: (key: string | null) => db.$transaction(async tx => {
      const [page] = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "MakerPage" WHERE "userId" = ${userId} FOR UPDATE`;
      if (!page) throw new Error("Missing page");
      const old = await extras(tx, page.id);
      await tx.$executeRaw`INSERT INTO "PageExtra" ("pageId", "bannerKey", "changedAt")
        VALUES (${page.id}, ${key}, NOW()) ON CONFLICT ("pageId")
        DO UPDATE SET "bannerKey" = EXCLUDED."bannerKey", "changedAt" = NOW()`;
      return old.bannerKey;
    }),
    sections: (sections: Section[]) => db.$executeRaw`
      INSERT INTO "PageExtra" ("pageId", sections, "changedAt")
      SELECT id, ${sections}::"PageSectionKind"[], NOW() FROM "MakerPage" WHERE "userId" = ${userId}
      ON CONFLICT ("pageId") DO UPDATE SET sections = EXCLUDED.sections, "changedAt" = NOW()`,
    free: async (handle: string) => !await db.makerPage.count({ where: { handle, userId: { not: userId } } }),
    async update(data: { name?: string; handle?: string; themeId?: number; oneLine?: string; listed?: boolean }, handle?: string) {
      try {
        return await db.$transaction(async tx => {
          const result = await tx.makerPage.updateMany({ where: { userId, handle }, data });
          if (result.count && data.name) await tx.user.update({ where: { id: userId }, data: { name: data.name } });
          return result.count === 1;
        });
      } catch (error) {
        if (data.handle && error instanceof Error && "code" in error && error.code === "P2002") return false;
        throw error;
      }
    },
    photo: (photoKey: string | null) => db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "MakerPage" WHERE "userId" = ${userId} FOR UPDATE`;
      const old = await tx.makerPage.findUniqueOrThrow({ where: { userId }, select: { photoKey: true } });
      await tx.makerPage.update({ where: { userId }, data: { photoKey } });
      return old.photoKey;
    }),
    editLink: (id: string, data: LinkInput | { hidden: boolean }) =>
      db.pageLink.updateMany({ where: { id, page: { userId } }, data }),
    remove: (id: string) => db.pageLink.deleteMany({ where: { id, page: { userId } } }),
    // Serialize inserts and reorders on the page so concurrent tabs cannot add a 31st link.
    arrange: (change: LinkInput | { id: string; direction: "up" | "down" }) => db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "MakerPage" WHERE "userId" = ${userId} FOR UPDATE`;
      const page = await tx.makerPage.findUniqueOrThrow({ where: { userId }, select: {
        id: true, links: { orderBy: [...orderBy], select: { id: true, position: true } },
      } });
      if ("direction" in change) {
        const ids = page.links.map(link => link.id);
        if (!ids.includes(change.id)) return false;
        const moved = moveLink(ids, change.id, change.direction);
        for (const [position, id] of moved.entries()) {
          if (id !== ids[position]) await tx.pageLink.update({ where: { id }, data: { position: page.links[position]!.position } });
        }
      } else {
        if (page.links.length >= MAX_LINKS) return false;
        await tx.pageLink.create({ data: { pageId: page.id, ...change, position: (page.links.at(-1)?.position ?? -1) + 1 } });
      }
      return true;
    }),
  };
}

export async function saveFriendsSee(userId: string, id: string, change: { key: keyof FriendsSee; on: boolean }, clock = systemClock) {
  const kind = "friends-see";
  const limit = async () => {
    const limiter = createRateLimiter(prisma(), clock);
    const action = await actionLimit(limiter, userId);
    return action.allowed ? limiter.hit("api:people:see:" + userId, { max: 30, windowMs: 60_000 }) : action;
  };
  return receipted({ userId, id, kind, limit, fingerprint: await fingerprint(kind, change) },
    (tx, now) => setFriendsSee(tx, userId, change.key, change.on, now), clock);
}
