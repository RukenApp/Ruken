import { actionLimit, decided, fingerprint, receipted, type Decider } from "../actions/actions.ts";
import { activityWindows } from "./activity.ts";
import { apartSql, friendsSee, relationTo, setFriendsSee, type FriendsSee } from "../people/people.ts";
import { createHmac } from "node:crypto";
import { Prisma } from "../../lib/server/generated/prisma/client.ts";
import { prisma } from "../../lib/server/db.ts";
import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import { systemClock, type Clock } from "../../lib/clock.ts";
import { visibleAges, ladderFolderOf } from "../games/games.ts";
import { closeCase, everLocked, lastLock, lockEnds, MOVING, openCase, uploaderOf } from "../childsafety/childsafety.ts";
import { appendRecord, recordAiCall, tell } from "../record/record.ts";
import type { FileStore } from "../../lib/files/store.ts";
import type { Finding } from "../../lib/server/picture-check.ts";
import { heldBack, WAITING, type CheckState } from "./checks.ts";
import { MAX_LINKS, moveLink, type LinkInput } from "./links.ts";
import { isPhotoKey } from "./photo.ts";
import type { ActivityLine, FollowCursor, FollowTab, PageReport, PersonTab, RefusalReason, Visitor } from "./ports.ts";
import type { Section } from "./sections.ts";

// Prisma list fields collapse SQL NULL into []. Keep the standing order distinct from hiding everything.
async function extras(db: Prisma.TransactionClient, pageId: string) {
  const [row] = await db.$queryRaw<{ bannerKey: string | null; sections: Section[] | null }[]>`
    SELECT "bannerKey", sections::text[] AS sections FROM "PageExtra" WHERE "pageId" = ${pageId}`;
  return row ?? { bannerKey: null, sections: null };
}

type PictureKind = "photo" | "banner";
const waiting = { in: [...WAITING] };

/** A file that is no longer used, and its row's id when the row can go once the file has. */
type Unused = { key: string; id?: string };

async function lockAnyPage(tx: Prisma.TransactionClient, userId: string) {
  const [page] = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "MakerPage" WHERE "userId" = ${userId} FOR UPDATE`;
  return page?.id;
}

/** Every change to what a page shows takes this lock first, so two at once go one after the other. */
async function lockPage(tx: Prisma.TransactionClient, userId: string) {
  const id = await lockAnyPage(tx, userId);
  if (!id) throw new Error("Missing page");
  return id;
}

/** Puts a picture on a page the caller has locked, and answers the old one, whose file is deleted after the commit. */
async function swapPicture(tx: Prisma.TransactionClient, userId: string, pageId: string, kind: PictureKind, key: string | null): Promise<Unused[]> {
  let old: string | null;
  if (kind === "photo") {
    ({ photoKey: old } = await tx.makerPage.findUniqueOrThrow({ where: { userId }, select: { photoKey: true } }));
    await tx.makerPage.update({ where: { userId }, data: { photoKey: key } });
  } else {
    ({ bannerKey: old } = await extras(tx, pageId));
    await tx.$executeRaw`INSERT INTO "PageExtra" ("pageId", "bannerKey", "changedAt")
      VALUES (${pageId}, ${key}, NOW()) ON CONFLICT ("pageId")
      DO UPDATE SET "bannerKey" = EXCLUDED."bannerKey", "changedAt" = NOW()`;
  }
  if (old && old !== key) await tx.mediaCheck.deleteMany({ where: { kind, key: old } });
  return old && old !== key ? [{ key: old }] : [];
}

/**
 * Takes the pictures of a kind that aren't up out of use: all of them, or those sent before a newer one. A key with no
 * row is served to anyone, so the rows stay, refused by nobody, until `forgetPictures` is told their files are gone. One
 * whose check never ended may still be storing its file, so its row is left for its own upload to take away.
 */
async function retire(tx: Prisma.TransactionClient, ownerId: string, kind: PictureKind, before?: Date): Promise<Unused[]> {
  const rows = await tx.mediaCheck.findMany({
    where: { ownerId, kind, state: { not: "shown" }, at: { lt: before } }, select: { id: true, key: true, aiCallId: true } });
  await tx.mediaCheck.updateMany({ where: { id: { in: rows.map(row => row.id) } },
    data: { state: "refused", why: null, decidedAt: null, decidedById: null } });
  return rows.map(({ id, key, aiCallId }) => aiCallId ? { id, key } : { key });
}

/** Takes away the rows of retired pictures whose files are gone. One a person refused stays, to tell its owner. */
export async function forgetPictures(unused: Unused[], db = prisma()) {
  const ids = unused.flatMap(({ id }) => id ?? []);
  if (ids.length) await db.mediaCheck.deleteMany({ where: { id: { in: ids }, state: "refused", decidedById: null } });
}

/** The owner's newest pictures that aren't up. One refused by nobody is only waiting for its file to go. */
async function newPictures(db: Prisma.TransactionClient, ownerId: string) {
  const rows = await db.mediaCheck.findMany({
    where: { ownerId, kind: { in: ["photo", "banner"] }, OR: [{ state: waiting }, { state: "refused", decidedById: { not: null } }] },
    orderBy: { at: "desc" }, select: { kind: true, key: true, state: true, why: true },
  });
  const of = (kind: PictureKind) => {
    const row = rows.find(row => row.kind === kind);
    const check = heldBack(row);
    return row && check ? { key: row.key, check } : null;
  };
  return { photo: of("photo"), banner: of("banner") };
}

/** The links among these that aren't up. A link's row has the link's own id as its key. */
async function heldLinks(db: Prisma.TransactionClient, ids: string[]) {
  const rows = ids.length ? await db.mediaCheck.findMany({
    where: { kind: "link", key: { in: ids }, state: { not: "shown" } }, select: { key: true, state: true, why: true },
  }) : [];
  return new Map(rows.map(row => [row.key, heldBack(row)]));
}

/**
 * Who may have a photo or banner by its key. `private` is one that isn't up, for its owner and a staff session, and is
 * never kept by a cache. Null is a missing key, for everyone else.
 */
export async function mediaAccess(key: string, viewerId: string | null, isStaffSession: boolean): Promise<"public" | "private" | null> {
  const check = await prisma().mediaCheck.findUnique({
    where: { kind_key: { kind: isPhotoKey(key) ? "photo" : "banner", key } }, select: { ownerId: true, state: true },
  });
  if (!check || check.state === "shown") return "public";
  return isStaffSession || check.ownerId === viewerId ? "private" : null;
}

/**
 * Whether a lock shuts this key for everyone. A picture found not to be harm has its check again and is read as any other.
 * With no page to go back to it has none, and stays shut.
 */
export async function shutByLock(key: string, db = prisma()) {
  const ends = await lockEnds(key);
  return ends.includes(null) || ends.length > 0 && !await db.mediaCheck.count({ where: { key, kind: { not: "link" } } });
}

/** The key, kind and owner of a picture that waits. Null for a link, which has no file, and for anything that no longer waits. */
export async function waitingPicture(id: string, db = prisma()) {
  const found = await db.mediaCheck.findFirst({ where: { id, state: waiting, kind: { not: "link" } }, select: { key: true, kind: true, ownerId: true } });
  return found && { ...found, kind: found.kind as PictureKind };
}

/** The keys of the photo and the banner on a person's page now. */
export async function picturesUp(ownerId: string, db: Prisma.TransactionClient = prisma()) {
  const page = await db.makerPage.findUnique({ where: { userId: ownerId }, select: { photoKey: true, extra: { select: { bannerKey: true } } } });
  return { photo: page?.photoKey ?? null, banner: page?.extra?.bannerKey ?? null };
}

/** The press as its line names it, or null when it is this person's own and someone else could decide it. */
export const pressOn = (by: Decider, ownerId: string, db: Prisma.TransactionClient = prisma()) =>
  decided(db, by, { writer: ownerId, reporters: [] });

/** One person's decision, its line, its notice and the swap, in one transaction, and the files it leaves unused. */
export function decideMedia(id: string, by: Decider, reason: RefusalReason | null, clock: Clock, db = prisma()) {
  return db.$transaction(async (tx): Promise<{ result: "done" | "gone" | "own"; unused: Unused[] }> => {
    const found = await tx.mediaCheck.findUnique({ where: { id }, select: { ownerId: true } });
    if (!found) return { result: "gone", unused: [] };
    const { ownerId: userId } = found;
    // The page goes with its account, which can be deleted while this waits for the lock.
    const pageId = await lockAnyPage(tx, userId);
    if (!pageId) return { result: "gone", unused: [] };
    const press = await pressOn(by, userId, tx);
    if (!press) return { result: "own", unused: [] };
    const check = await tx.mediaCheck.findFirst({ where: { id, state: waiting } });
    if (!check) return { result: "gone", unused: [] };
    const { kind, key, aiCallId } = check;
    const at = new Date(clock.epochMs());
    await tx.mediaCheck.update({ where: { id },
      data: { state: reason ? "refused" : "shown", why: reason, decidedAt: at, decidedById: press.actorId } });
    await appendRecord(tx, { actor: "person", ...press, at, action: reason ? "held.keep_out" : "held.show", room: "held",
      subjectKind: kind, subjectId: id, ...aiCallId && { aiCallId }, ...reason && { detail: { reason } } });
    const about = kind === "link" ? "link" : "picture";
    await tell(tx, reason ? { userId, at, kind: `${about}_refused`, reason } : { userId, at, kind: `${about}_back` });
    if (kind === "link") return { result: "done", unused: [] };
    // An older one still waiting must not come after this one.
    return { result: "done", unused: reason ? [{ key }]
      : [...await swapPicture(tx, userId, pageId, kind, key), ...await retire(tx, userId, kind, check.at)] };
  });
}

/** Where a lock was pressed, for its line. */
export type LockRoom = "held" | "find" | "reports";
/** A person's photo or banner, by the key of the one that was seen. A newer one in its place is not what was meant. */
export type SeenPicture = { ownerId: string; kind: PictureKind; key: string };

/**
 * A picture's check, and whether it is still up or waiting. One that is neither was refused, replaced, removed or locked, and
 * its file is gone or going. The purge refuses one that is up.
 */
export async function pictureNow({ ownerId, kind, key }: SeenPicture, db: Prisma.TransactionClient = prisma()) {
  const isUp = (await picturesUp(ownerId, db))[kind] === key, check = await db.mediaCheck.findUnique({ where: { kind_key: { kind, key } } });
  const waits = check?.ownerId === ownerId && WAITING.some(state => state === check.state);
  return { check, isUp, isThere: (isUp || waits) && check?.state !== "refused" };
}

/**
 * Locks a picture that could harm a child, whether it is up or still waits. It comes off the page, and its check leaves
 * this table for the case, so no other press, late answer, job or purge can find it to change or delete, and nobody is
 * served it. Its owner isn't told.
 */
export function lockMedia(seen: SeenPicture, by: Decider, room: LockRoom, clock: Clock, db = prisma()) {
  const { ownerId, kind, key } = seen;
  return db.$transaction(async (tx): Promise<{ result: "done"; caseId: string } | { result: "gone" | "own" }> => {
    const pageId = await lockAnyPage(tx, ownerId);
    if (!pageId) return { result: "gone" };
    const press = await pressOn(by, ownerId, tx);
    if (!press) return { result: "own" };
    const { check, isUp, isThere } = await pictureNow(seen, tx), at = new Date(clock.epochMs());
    if (!isThere) return { result: "gone" };
    // A wrong call takes a picture off the page, and its new check can only say when it was locked, so an earlier case knows better.
    const earlier = await lastLock(key, tx);
    // One put up before there were checks has none, and nothing says when it was sent.
    const subjectId = check?.id ?? crypto.randomUUID().replaceAll("-", ""), aiCallId = check?.aiCallId ?? null;
    const caseId = await openCase(tx, { kind, subjectId, key, sentAt: earlier ? earlier.sentAt : check?.at ?? null, why: check?.why ?? null, aiCallId,
      wasUp: isUp || !!earlier?.wasUp, uploaderId: ownerId, lockedAt: at, lockedById: press.actorId });
    // Its file is the case's now, so what the swap leaves unused is not deleted.
    if (isUp) await swapPicture(tx, ownerId, pageId, kind, null);
    await tx.mediaCheck.deleteMany({ where: { kind, key } });
    await appendRecord(tx, { actor: "person", ...press, at, action: "child_safety.lock", room, subjectKind: kind, subjectId,
      ...aiCallId && { aiCallId }, detail: { case: caseId } });
    return { result: "done", caseId };
  });
}

/**
 * Puts a picture locked by mistake back among those that wait, with its file. `kept` is one whose page went with its
 * account: it has nowhere to go back to, so its file stays locked. `off` is a press by someone taken off staff meanwhile.
 * `startReturn` comes before it, and `again` asks for that once more.
 */
export function returnMedia(caseId: string, by: Decider, files: FileStore, clock: Clock, db = prisma()) {
  return db.$transaction(async (tx): Promise<"back" | "kept" | "gone" | "off" | "again"> => {
    const ownerId = await uploaderOf(caseId, tx);
    if (!ownerId) return "gone";
    const pageId = await lockAnyPage(tx, ownerId);
    if (!await by.still(tx)) return "off";
    const closed = await closeCase(tx, caseId, files, by, new Date(clock.epochMs()), !!pageId);
    if (!closed) return "gone";
    if (closed === "again") return "again";
    if (!pageId) return "kept";
    const { subjectId: id, kind, key, why, aiCallId, sentAt, lockedAt } = closed;
    await tx.mediaCheck.create({ data: { id, ownerId, kind: kind as PictureKind, key, state: "held", why, aiCallId, at: sentAt ?? lockedAt } });
    return "back";
  }, MOVING);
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
    newPictures: (userId: string) => newPictures(db, userId),
    heldLinks: (ids: string[]) => heldLinks(db, ids),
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

export function editorRepository(userId: string, db = prisma(), clock = systemClock) {
  return {
    async read() {
      const { user, ...page } = await db.makerPage.findUniqueOrThrow({ where: { userId }, include: {
        links: { orderBy: [...orderBy] }, user: { select: { _count: { select: { games: { where: { state: "live" } } } } } },
      } });
      const held = await heldLinks(db, page.links.map(link => link.id));
      return { ...page, links: page.links.map(link => ({ ...link, check: held.get(link.id) ?? null })),
        maker: user._count.games > 0, ...await extras(db, page.id), fresh: await newPictures(db, userId) };
    },
    /**
     * The row of a picture about to be stored. It comes before its file, so no file is ever without one. Each is later
     * than the last by at least a millisecond, which says which of two sent at once is the newer.
     */
    addPicture: (kind: PictureKind, key: string) => db.$transaction(async tx => {
      await lockPage(tx, userId);
      const last = await tx.mediaCheck.findFirst({
        where: { ownerId: userId, kind, state: { not: "shown" } }, orderBy: { at: "desc" }, select: { at: true } });
      const at = new Date(Math.max(clock.epochMs(), last ? last.at.getTime() + 1 : 0));
      return (await tx.mediaCheck.create({ data: { ownerId: userId, kind, key, state: "checking", at }, select: { id: true } })).id;
    }),
    /**
     * Takes a picture that couldn't be stored out of use. The ones before it stay as they were. Answers whether its file
     * must stay: a person got there first, and it is up or was locked.
     */
    dropPicture: (id: string) => db.$transaction(async tx => {
      await lockAnyPage(tx, userId);
      await tx.mediaCheck.updateMany({ where: { id, state: "checking" }, data: { state: "refused" } });
      return (await tx.mediaCheck.findUnique({ where: { id }, select: { state: true } }))?.state === "shown" || await everLocked(id, tx);
    }),
    clearPicture: (kind: PictureKind) => db.$transaction(async tx => {
      const pageId = await lockPage(tx, userId);
      return [...await retire(tx, userId, kind), ...await swapPicture(tx, userId, pageId, kind, null)];
    }),
    forget: (unused: Unused[]) => forgetPictures(unused, db),
    /**
     * Keeps what a check answered, and shows the thing only when it is fine. Answers the pictures it takes the place of.
     * When a newer picture or address, a removal or a person got there first, only the call is kept, and `lost` says a
     * picture's own file is unused too.
     */
    settle: (id: string, kind: PictureKind | "link", adapter: string, found: Finding) => db.$transaction(async tx => {
      // The account may have been deleted since, and its page with it.
      const pageId = await lockAnyPage(tx, userId);
      const at = new Date(clock.epochMs());
      const { verdict, sure, saw, costMicros } = found;
      const aiCallId = await recordAiCall(tx, { at, port: kind === "link" ? "links" : "pictures", adapter, purpose: kind, subjectKind: kind,
        subjectId: id, verdict, sure, costMicros, ...saw && { answer: saw } });
      const fine = verdict === "fine";
      const state: CheckState = fine ? "shown" : "held";
      const { count } = await tx.mediaCheck.updateMany({ where: { id, state: "checking" },
        data: { state, aiCallId, why: saw || null, decidedAt: fine ? at : null } });
      if (kind === "link") return { lost: false, unused: [] };
      if (!count || !pageId) {
        // Someone decided before the check answered. The call still says that this upload has ended.
        await tx.mediaCheck.updateMany({ where: { id, aiCallId: null }, data: { aiCallId } });
        const now = await tx.mediaCheck.findUnique({ where: { id }, select: { state: true } });
        return { lost: now?.state !== "shown" && !await everLocked(id, tx), unused: [] };
      }
      const check = await tx.mediaCheck.findUniqueOrThrow({ where: { id }, select: { key: true, at: true } });
      const older = await retire(tx, userId, kind, check.at);
      return { lost: false, unused: fine ? [...older, ...await swapPicture(tx, userId, pageId, kind, check.key)] : older };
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
    hide: (id: string, hidden: boolean) => db.pageLink.updateMany({ where: { id, page: { userId } }, data: { hidden } }),
    remove: (id: string) => db.$transaction(async tx => {
      await lockPage(tx, userId);
      const removed = await tx.pageLink.deleteMany({ where: { id, page: { userId } } });
      if (removed.count) await tx.mediaCheck.deleteMany({ where: { kind: "link", key: id } });
      return removed;
    }),
    /**
     * Adds a link, or changes the one with this id. A new address starts a check of its own, so an answer about the last
     * address can't show this one. Answers that check, or null when the address is the same and what was decided stands.
     */
    saveLink: (link: LinkInput, id?: string) => db.$transaction(async tx => {
      // The lock serializes inserts and reorders, so concurrent tabs cannot add a 31st link.
      const pageId = await lockPage(tx, userId);
      const links = await tx.pageLink.findMany({ where: { pageId }, orderBy: [...orderBy] });
      const before = links.find(row => row.id === id);
      if (id === undefined ? links.length >= MAX_LINKS : !before) return { saved: false, check: null } as const;
      const { id: key } = before ? await tx.pageLink.update({ where: { id: before.id }, data: link })
        : await tx.pageLink.create({ data: { pageId, ...link, position: (links.at(-1)?.position ?? -1) + 1 } });
      if (before?.url === link.url) return { saved: true, check: null } as const;
      await tx.mediaCheck.deleteMany({ where: { kind: "link", key } });
      const check = await tx.mediaCheck.create({
        data: { ownerId: userId, kind: "link", key, state: "checking", at: new Date(clock.epochMs()) }, select: { id: true } });
      return { saved: true, check: check.id } as const;
    }),
    move: (id: string, direction: "up" | "down") => db.$transaction(async tx => {
      const pageId = await lockPage(tx, userId);
      const links = await tx.pageLink.findMany({ where: { pageId }, orderBy: [...orderBy], select: { id: true, position: true } });
      const ids = links.map(link => link.id);
      if (!ids.includes(id)) return false;
      for (const [position, moved] of moveLink(ids, id, direction).entries()) {
        if (moved !== ids[position]) await tx.pageLink.update({ where: { id: moved }, data: { position: links[position]!.position } });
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
