import { prisma } from "../../lib/server/db.ts";
import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import { systemClock, type Clock } from "../../lib/clock.ts";
import { visibleAges, ladderFolderOf } from "../games/games.ts";
import { MAX_LINKS, moveLink, type LinkInput } from "./links.ts";
import type { PageReport, Visitor } from "./ports.ts";

const published = { listed: true, userId: { not: "ruken-custodian" } };
const orderBy = [{ position: "asc" }, { id: "asc" }] as const;
const owner = { select: { adultOn: true } } as const;

export function profileRepository(clock: Clock = systemClock, db = prisma()) {
  return {
    page: (handle: string) => db.makerPage.findFirst({
      where: { handle, ...published },
      select: { id: true, userId: true, user: owner, name: true, oneLine: true, photoKey: true, themeId: true,
        links: { where: { hidden: false }, orderBy: [...orderBy], select: { id: true, kind: true, url: true, title: true } } },
    }),
    visit: (id: string) => db.makerPage.updateMany({ where: { id, ...published }, data: { views: { increment: 1 } } }),
    async tiles(makerUserId: string, viewer: Visitor) {
      const now = new Date(clock.epochMs());
      const games = await db.game.findMany({
        where: { makerUserId, state: "live", OR: [{ releasedAt: null }, { releasedAt: { lte: now } }],
          ageRating: { in: visibleAges(viewer) } },
        orderBy: [{ releasedAt: "desc" }, { slug: "asc" }],
        select: { name: true, slug: true,
          clips: { where: { encodedAt: { not: null }, ladder: { isEmpty: false } },
            orderBy: [{ shape: "asc" }, { position: "asc" }], take: 1, select: { key: true } },
          pictures: { orderBy: { position: "asc" }, take: 1, select: { key: true } } },
      });
      return games.map(({ name, slug, clips, pictures }) => ({
        name, slug, poster: clips[0] ? "/media/" + ladderFolderOf(clips[0].key) + "poster.jpg"
          : pictures[0] ? "/media/" + pictures[0].key : null,
      }));
    },
    link: (id: string) => db.pageLink.findUnique({
      where: { id, hidden: false, page: published },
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
    read: () => db.makerPage.findUniqueOrThrow({ where: { userId }, include: { links: { orderBy: [...orderBy] } } }),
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
