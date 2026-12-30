// A page's photo and banner: the new one that waits, the one that shows, and the files they leave.
import { prisma } from "../../../lib/server/db.ts";
import { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { endCards, lookedAtNow } from "../../record/record.ts";
import { heldBack, WAITING } from "../checks.ts";
import { isPhotoKey } from "../photo.ts";
import type { RefusalReason } from "../ports.ts";
import { extras, lockAnyPage, openTakedown, type PictureKind } from "./rows.ts";

export const waiting = { in: [...WAITING] };

/** A file that is no longer used, and its row's id when the row can go once the file has. */
export type Unused = { key: string; id?: string };

/**
 * Out of use, by nobody's decision: private until `forgetPictures` is told its file is gone. One that was up keeps when it
 * went, which says that its file was stored.
 */
export const retired = { state: "refused", why: null, decidedById: null } as const;

/** Puts a picture on a page the caller has locked, or none, and answers the key of the old one. */
async function putOn(
  tx: Prisma.TransactionClient,
  userId: string,
  pageId: string,
  kind: PictureKind,
  key: string | null,
): Promise<string | null> {
  if (kind === "photo") {
    const { photoKey } = await tx.makerPage.findUniqueOrThrow({ where: { userId }, select: { photoKey: true } });
    await tx.makerPage.update({ where: { userId }, data: { photoKey: key } });
    return photoKey;
  }
  const { bannerKey } = await extras(tx, pageId);
  await tx.$executeRaw`INSERT INTO "PageExtra" ("pageId", "bannerKey", "changedAt")
    VALUES (${pageId}, ${key}, NOW()) ON CONFLICT ("pageId")
    DO UPDATE SET "bannerKey" = EXCLUDED."bannerKey", "changedAt" = NOW()`;
  return bannerKey;
}
/** Ends what our AI asked staff about these pictures, as nobody has them up any more. Each goes by its check, and their page is held. */
export async function endLooks(tx: Prisma.TransactionClient, kind: PictureKind, keys: string[], at: Date) {
  const checks = await tx.mediaCheck.findMany({ where: { kind, key: { in: keys } }, select: { id: true } });
  for (const { id } of checks) await endCards(tx, { kind, thingId: id }, at);
}

/**
 * Puts a picture on a page the caller has locked, and answers the old one, whose file is deleted after the commit. A key
 * with no row is served to anyone, so while Ruken has the page down the old one keeps a row, refused by nobody.
 *
 * So does one that our AI looks at right now, or found possible harm to a child in. That one isn't answered: its file stays
 * until the look is over (`takenPictures`) or the Owner has it, so nobody can make harm go unseen by taking it away in time.
 */
export async function swapPicture(
  tx: Prisma.TransactionClient,
  userId: string,
  pageId: string,
  kind: PictureKind,
  key: string | null,
  at: Date,
): Promise<Unused[]> {
  const looked = await lookedAtNow(tx, userId, [kind], at),
    old = await putOn(tx, userId, pageId, kind, key);
  if (!old || old === key) return [];
  const check = await tx.mediaCheck.findUnique({ where: { kind_key: { kind, key: old } }, select: { id: true } }),
    stays = !!check && looked.has(check.id);
  await endLooks(tx, kind, [old], at);
  if (stays || (await openTakedown(tx, userId))) {
    const wasUp = { ...retired, decidedAt: at };
    const { id } = await tx.mediaCheck.upsert({
      where: { kind_key: { kind, key: old } },
      create: { ownerId: userId, kind, key: old, at, ...wasUp },
      update: wasUp,
      select: { id: true },
    });
    return stays ? [] : [{ key: old, id }];
  }
  await tx.mediaCheck.deleteMany({ where: { kind, key: old } });
  return [{ key: old }];
}

/**
 * Takes the pictures of a kind that aren't up out of use: all of them, or those sent before a newer one. A key with no
 * row is served to anyone, so the rows stay, refused by nobody, until `forgetPictures` is told their files are gone. One
 * whose check never ended may still be storing its file, so its row is left for its own upload to take away. One that our AI
 * still looks at keeps its file, as in `swapPicture`.
 */
export async function retire(
  tx: Prisma.TransactionClient,
  ownerId: string,
  kind: PictureKind,
  at: Date,
  before?: Date,
): Promise<Unused[]> {
  const looked = await lookedAtNow(tx, ownerId, [kind], at);
  const rows = await tx.mediaCheck.findMany({
    where: { ownerId, kind, state: { not: "shown" }, at: { lt: before } },
    select: { id: true, key: true, aiCallId: true, decidedAt: true, decidedById: true },
  });
  const wasUp = (row: (typeof rows)[number]) => row.decidedAt && !row.decidedById;
  await tx.mediaCheck.updateMany({
    where: { id: { in: rows.filter(row => !wasUp(row)).map(row => row.id) } },
    data: { ...retired, decidedAt: null },
  });
  await endLooks(
    tx,
    kind,
    rows.map(row => row.key),
    at,
  );
  return rows
    .filter(row => !looked.has(row.id))
    .map(row => (row.aiCallId || wasUp(row) ? { id: row.id, key: row.key } : { key: row.key }));
}

/** How many pictures that were taken away one run of the hourly job deletes. The rest wait an hour. */
const TAKEN_A_RUN = 100;
/**
 * The pictures that their owners took away whose files are still there, once no look at them goes on. A look that never ended is over when
 * its time is. One that holds possible harm to a child waits for its case, which takes the file. With an `id`, that one alone.
 */
export const takenPictures = (now: Date, id: string | null = null, db = prisma()) => db.$queryRaw<Required<Unused>[]>`
  SELECT m.id, m.key FROM "MediaCheck" m WHERE m.kind::text IN ('photo', 'banner') AND m.state = 'refused' AND m."decidedById" IS NULL AND m."decidedAt" IS NOT NULL
    AND (${id}::text IS NULL OR m.id = ${id}::text) AND NOT EXISTS (
      SELECT 1 FROM "AiLook" look WHERE look.kind = m.kind::text AND look."thingId" = m.id AND look.state = 'waiting'
        AND ((look.scores -> 'harm') IS NOT NULL OR look."leaseUntil" > ${now}::timestamptz))
  ORDER BY m."decidedAt", m.id LIMIT ${TAKEN_A_RUN}`;

/** Takes away the rows of retired pictures whose files are gone. One a person refused stays, to tell its owner. */
export async function forgetPictures(unused: Unused[], db = prisma()) {
  const ids = unused.flatMap(({ id }) => id ?? []);
  if (ids.length) await db.mediaCheck.deleteMany({ where: { id: { in: ids }, state: "refused", decidedById: null } });
}

/**
 * Takes a picture that is up off its page and keeps its check: hidden until a person says, or refused by one. It keeps the time it was
 * sent, as a case goes by that. Answers its key, whose file goes after the commit when it was refused, or null when it isn't up.
 */
export async function takeDownPicture(
  tx: Prisma.TransactionClient,
  id: string,
  how:
    | { state: "held"; aiCallId: string }
    | { state: "refused"; why: RefusalReason; decidedAt: Date; decidedById: string },
): Promise<string | null> {
  const check = await tx.mediaCheck.findFirst({
    where: { id, state: "shown", kind: { not: "link" } },
    select: { kind: true, key: true, ownerId: true },
  });
  if (!check) return null;
  const { key, ownerId } = check,
    kind = check.kind as PictureKind,
    pageId = await lockAnyPage(tx, ownerId);
  if (!pageId || (await picturesUp(ownerId, tx))[kind] !== key) return null;
  await putOn(tx, ownerId, pageId, kind, null);
  await tx.mediaCheck.update({ where: { id }, data: { why: null, decidedAt: null, decidedById: null, ...how } });
  return key;
}

/**
 * The owner's newest pictures that aren't up: one that waits, or else the last that was refused, which can have been sent before
 * another was. One refused by nobody is only waiting for its file to go.
 */
export async function newPictures(db: Prisma.TransactionClient, ownerId: string) {
  const rows = await db.mediaCheck.findMany({
    where: {
      ownerId,
      kind: { in: ["photo", "banner"] },
      OR: [{ state: waiting }, { state: "refused", decidedById: { not: null } }],
    },
    // Postgres puts one with no decision first.
    orderBy: [{ decidedAt: "desc" }, { at: "desc" }],
    select: { kind: true, key: true, state: true, why: true },
  });
  const of = (kind: PictureKind) => {
    const row = rows.find(row => row.kind === kind);
    const check = heldBack(row);
    return row && check ? { key: row.key, check } : null;
  };
  return { photo: of("photo"), banner: of("banner") };
}

/** Whose page this picture is on, when Ruken has that page down. A picture from before the checks has no row of its own. */
async function pictureOfDownPage(key: string) {
  const row = await prisma().pageTakedown.findFirst({
    where: {
      liftedAt: null,
      page: { makerPage: { is: { OR: [{ photoKey: key }, { extra: { is: { bannerKey: key } } }] } } },
    },
    select: { pageUserId: true },
  });
  return row?.pageUserId;
}

/**
 * Who may have a photo or banner by its key. `private` is one that isn't up, or is on a page Ruken took down, for its owner
 * and a staff session, and is never kept by a cache. Null is a missing key, for everyone else. A key with no check was up
 * before there were checks, unless it was ever locked: a lock takes the check away, so then it is nobody's, whatever page
 * it was on.
 */
export async function mediaAccess(
  key: string,
  viewerId: string | readonly string[] | null,
  isStaffSession: boolean,
  wasLocked = false,
): Promise<"public" | "private" | null> {
  const [check, downFor] = await Promise.all([
    prisma().mediaCheck.findUnique({
      where: { kind_key: { kind: isPhotoKey(key) ? "photo" : "banner", key } },
      select: { ownerId: true, state: true },
    }),
    pictureOfDownPage(key),
  ]);
  if (!check && wasLocked) return null;
  const ownerId = downFor ?? (check?.state === "shown" ? undefined : check?.ownerId);
  if (!ownerId) return "public";
  return isStaffSession || [viewerId].flat().includes(ownerId) ? "private" : null;
}

/** The key, kind and owner of a picture that waits, or that is up when `orUp` says so. Null for a link, which has no file, and for any other. */
export async function waitingPicture(id: string, orUp = false, db = prisma()) {
  const found = await db.mediaCheck.findFirst({
    where: { id, state: orUp ? { not: "refused" } : waiting, kind: { not: "link" } },
    select: { key: true, kind: true, ownerId: true },
  });
  return found && { ...found, kind: found.kind as PictureKind };
}

/** The keys of the photo and the banner on a person's page now. */
export async function picturesUp(ownerId: string, db: Prisma.TransactionClient = prisma()) {
  const page = await db.makerPage.findUnique({
    where: { userId: ownerId },
    select: { photoKey: true, extra: { select: { bannerKey: true } } },
  });
  return { photo: page?.photoKey ?? null, banner: page?.extra?.bannerKey ?? null };
}
