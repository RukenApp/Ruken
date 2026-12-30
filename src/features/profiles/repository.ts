import { actionLimit, decided, fingerprint, receipted, type Decider, type Whose } from "../actions/actions.ts";
import { activityWindows } from "./activity.ts";
import { apartSql, friendsSee, relationTo, setFriendsSee, type FriendsSee } from "../people/people.ts";
import { createHash, createHmac } from "node:crypto";
import { Prisma } from "../../lib/server/generated/prisma/client.ts";
import { prisma } from "../../lib/server/db.ts";
import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import { systemClock, type Clock } from "../../lib/clock.ts";
import { isAdultOn } from "../accounts/accounts.ts";
import { visibleAges, ladderFolderOf } from "../games/games.ts";
import {
  closeCase,
  everLocked,
  isAi,
  lastLock,
  MOVING,
  newId,
  openCase,
  reportCase,
  uploaderOf,
  wasTaken,
  type AiLock,
  type LockRoom,
} from "../childsafety/childsafety.ts";
import {
  appendRecord,
  blot,
  closeFlag,
  endCards,
  hiddenLabels,
  lookedAtNow,
  looksOn,
  recordAiCall,
  renewCard,
  staysHid,
  tell,
  wantLabelLook,
  wantLook,
} from "../record/record.ts";
import type { FileStore } from "../../lib/files/store.ts";
import type { Looker } from "../../lib/server/looker.ts";
import type { Finding } from "../../lib/server/picture-check.ts";
import { pickProfileWords } from "../../lib/words/profiles/index.ts";
import { heldBack, WAITING, type CheckState } from "./checks.ts";
import { MAX_LINKS, moveLink, type LinkInput } from "./links.ts";
import { isPhotoKey } from "./photo.ts";
import type {
  ActivityLine,
  FollowCursor,
  FollowTab,
  HidWords,
  PageCall,
  PageReport,
  PageResult,
  PersonTab,
  RefusalReason,
  Visitor,
} from "./ports.ts";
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

/**
 * Out of use, by nobody's decision: private until `forgetPictures` is told its file is gone. One that was up keeps when it
 * went, which says that its file was stored.
 */
const retired = { state: "refused", why: null, decidedById: null } as const;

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
async function endLooks(tx: Prisma.TransactionClient, kind: PictureKind, keys: string[], at: Date) {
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
async function swapPicture(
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
async function retire(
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
async function newPictures(db: Prisma.TransactionClient, ownerId: string) {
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

/** The links among these that aren't up. A link's row has the link's own id as its key. */
async function heldLinks(db: Prisma.TransactionClient, ids: string[]) {
  const rows = ids.length
    ? await db.mediaCheck.findMany({
        where: { kind: "link", key: { in: ids }, state: { not: "shown" } },
        select: { key: true, state: true, why: true },
      })
    : [];
  return new Map(rows.map(row => [row.key, heldBack(row)]));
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
    await tx.mediaCheck.update({
      where: { id },
      data: { state: reason ? "refused" : "shown", why: reason, decidedAt: at, decidedById: press.actorId },
    });
    await appendRecord(tx, {
      actor: "person",
      ...press,
      at,
      action: reason ? "held.keep_out" : "held.show",
      room: "held",
      subjectKind: kind,
      subjectId: id,
      ...(aiCallId && { aiCallId }),
      ...(reason && { detail: { reason } }),
    });
    const about = kind === "link" ? "link" : "picture";
    await tell(tx, reason ? { userId, at, kind: `${about}_refused`, reason } : { userId, at, kind: `${about}_back` });
    if (kind === "link") return { result: "done", unused: [] };
    // An older one still waiting must not come after this one.
    const unused = reason
      ? [{ key }]
      : [...(await swapPicture(tx, userId, pageId, kind, key, at)), ...(await retire(tx, userId, kind, at, check.at))];
    // One that our AI hid has a card as well. That comes last, as what they say of it can end the hiding.
    await closeFlag(
      tx,
      { kind, thingId: id, changedAt: new Date(0) },
      reason ? "kept_hidden" : "put_back",
      press.actorId,
      at,
    );
    return { result: "done", unused };
  });
}

/** A person's photo or banner, by the key of the one that was seen. A newer one in its place is not what was meant. */
export type SeenPicture = { ownerId: string; kind: PictureKind; key: string };

/**
 * A picture's check, and whether it is still up or waiting. One that is neither was refused, replaced, removed or locked, and
 * its file is gone or going. The purge refuses one that is up.
 */
export async function pictureNow({ ownerId, kind, key }: SeenPicture, db: Prisma.TransactionClient = prisma()) {
  const isUp = (await picturesUp(ownerId, db))[kind] === key,
    check = await db.mediaCheck.findUnique({ where: { kind_key: { kind, key } } });
  const waits = check?.ownerId === ownerId && WAITING.some(state => state === check.state);
  return { check, isUp, isThere: (isUp || waits) && check?.state !== "refused" };
}

/**
 * Leaves a picture to its case. It comes off the page when it is up, and its file is the case's now, so what the swap leaves
 * unused is not deleted. The check goes after the swap, which keeps a row for the old picture of a page Ruken took down.
 */
async function leaveToCase(
  tx: Prisma.TransactionClient,
  { ownerId, kind, key }: SeenPicture,
  pageId: string,
  isUp: boolean,
  at: Date,
) {
  if (isUp) await swapPicture(tx, ownerId, pageId, kind, null, at);
  else await endLooks(tx, kind, [key], at);
  await tx.mediaCheck.deleteMany({ where: { kind, key } });
}

/**
 * Locks a picture that could harm a child, whether it is up or still waits. It comes off the page, and its check leaves
 * this table for the case, so no other press, late answer, job or purge can find it to change or delete, and nobody is
 * served it. Its owner isn't told when a person locks it. When our AI takes one off the page they read what they do of anything it
 * hides, which hints at nothing. A person can't lock their own unless nobody else could, and our AI has none.
 *
 * Our AI also locks one that its owner took away while it looked, as `swapPicture` kept that. Such a one never goes back.
 */
export function lockMedia(
  seen: SeenPicture,
  by: Decider | AiLock,
  room: LockRoom,
  clock: Pick<Clock, "epochMs">,
  db = prisma(),
) {
  const { ownerId, kind, key } = seen;
  return db.$transaction(async (tx): Promise<{ result: "done"; caseId: string } | { result: "gone" | "own" }> => {
    const pageId = await lockAnyPage(tx, ownerId);
    if (!pageId) return { result: "gone" };
    const press = isAi(by) ? null : await pressOn(by, ownerId, tx);
    if (!press && !isAi(by)) return { result: "own" };
    const { check, isUp, isThere } = await pictureNow(seen, tx),
      at = new Date(clock.epochMs());
    const taken = !press && check?.state === "refused" && !check.decidedById && !!check.decidedAt;
    if (!isThere && !taken) return { result: "gone" };
    // A wrong call takes a picture off the page, and its new check can only say when it was locked, so an earlier case knows better.
    const earlier = await lastLock(key, tx);
    // One put up before there were checks has none, and nothing says when it was sent. Its id has to fit the address of a held
    // thing, for a wrong call.
    const subjectId = check?.id ?? newId(),
      aiCallId = isAi(by) ? by.aiCallId : (check?.aiCallId ?? null);
    const caseId = await openCase(tx, {
      kind,
      subjectId,
      key,
      sentAt: earlier ? earlier.sentAt : (check?.at ?? null),
      why: check?.why ?? null,
      aiCallId,
      wasUp: isUp || taken || !!earlier?.wasUp,
      uploaderId: ownerId,
      lockedAt: at,
      lockedById: press?.actorId ?? "ai",
      taken: taken ? "kept" : undefined,
    });
    await leaveToCase(tx, seen, pageId, isUp, at);
    await appendRecord(tx, {
      ...(press ? { actor: "person" as const, ...press } : { actor: "ai" as const }),
      at,
      action: "child_safety.lock",
      room,
      subjectKind: kind,
      subjectId,
      ...(aiCallId && { aiCallId }),
      detail: { case: caseId },
    });
    if (!press && isUp) await tell(tx, { userId: ownerId, kind: "post_hidden", at });
    return { result: "done", caseId };
  });
}

/**
 * Puts a picture locked by mistake back among those that wait, with its file. `kept` is one whose page went with its
 * account, or that its owner had taken away: it has nowhere to go back to, so its file stays locked until the case is cleared. `changed` is a page that isn't as
 * `pageGone` says it was shown. `already` is one whose file another case reported. `off` is a press by someone taken off staff
 * meanwhile. `startReturn` comes before it, and `again` asks for that once more.
 */
export function returnMedia(
  caseId: string,
  pageGone: boolean,
  by: Decider,
  files: FileStore,
  clock: Clock,
  db = prisma(),
) {
  return db.$transaction(async (tx): Promise<"back" | "kept" | "changed" | "gone" | "already" | "off" | "again"> => {
    const ownerId = await uploaderOf(caseId, tx);
    if (!ownerId) return "gone";
    const page = await lockAnyPage(tx, ownerId),
      pageId = (await wasTaken(caseId, tx)) ? undefined : page;
    if (!(await by.still(tx))) return "off";
    if (pageGone !== !pageId) return "changed";
    const closed = await closeCase(tx, caseId, files, by, new Date(clock.epochMs()), !!pageId);
    if (!closed) return "gone";
    if (typeof closed === "string") return closed;
    if (!pageId) return "kept";
    const { subjectId: id, kind, key, why, aiCallId, sentAt, lockedAt } = closed;
    await tx.mediaCheck.create({
      data: { id, ownerId, kind: kind as PictureKind, key, state: "held", why, aiCallId, at: sentAt ?? lockedAt },
    });
    return "back";
  }, MOVING);
}

/** Keeps the tip line's number. A picture that went back after a wrong call is taken from Held or from the page once more. */
export function reportMedia(caseId: string, number: string, by: Decider, clock: Clock, db = prisma()) {
  return db.$transaction(async (tx): Promise<"done" | "gone" | "off"> => {
    const ownerId = await uploaderOf(caseId, tx);
    if (!ownerId) return "gone";
    const pageId = await lockAnyPage(tx, ownerId);
    if (!(await by.still(tx))) return "off";
    const at = new Date(clock.epochMs()),
      found = await reportCase(tx, caseId, number, by, at);
    if (!found) return "gone";
    const seen = { ownerId, kind: found.kind as PictureKind, key: found.key };
    if (found.late && pageId) await leaveToCase(tx, seen, pageId, (await pictureNow(seen, tx)).isUp, at);
    return "done";
  }, MOVING);
}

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
    : "address:" + createHmac("sha256", secret).update(getClientAddress()).digest("hex");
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
          AND ${apartSql(viewer?.userId ?? null, other, true)} ${cursor} ${prefix}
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

/** Why Ruken took this page down, or null when it didn't or put it back since. */
async function openTakedown(db: Prisma.TransactionClient, pageUserId: string) {
  const row = await db.pageTakedown.findFirst({ where: { pageUserId, liftedAt: null }, select: { reason: true } });
  return row?.reason ?? null;
}

const reportedSelect = {
  id: true,
  userId: true,
  handle: true,
  name: true,
  oneLine: true,
  photoKey: true,
  listed: true,
  extra: { select: { bannerKey: true } },
  links: { where: { hidden: false }, orderBy: [...orderBy], select: { id: true, title: true, url: true } },
  user: {
    select: {
      pageReportsReceived: {
        orderBy: [{ changedAt: "desc" }, { id: "asc" }],
        select: { userId: true, reason: true, note: true, madeAt: true, changedAt: true },
      },
    },
  },
} satisfies Prisma.MakerPageSelect;

/** A page's own words and its reports, as staff decide on them. `version` moves with either, and holds no id of a reporter. */
function reportedOf({
  user: { pageReportsReceived: reports },
  ...page
}: Prisma.MakerPageGetPayload<{ select: typeof reportedSelect }>) {
  const version = createHash("sha256")
    .update(
      JSON.stringify([
        { ...page, userId: undefined },
        reports.map(({ reason, note, changedAt }) => [reason, note, changedAt]),
      ]),
    )
    .digest("hex");
  return { ...page, version, reports };
}

/** Every page with a report nobody has decided. */
export async function reportedPages(db = prisma()) {
  const pages = await db.makerPage.findMany({
    where: { user: { pageReportsReceived: { some: {} } } },
    select: reportedSelect,
  });
  return pages.map(reportedOf);
}

/** Whose case a page is: its owner's, and everyone's who reported it. */
export async function whosePage(pageUserId: string, db: Prisma.TransactionClient = prisma()): Promise<Whose> {
  const reports = await db.pageReport.findMany({ where: { pageUserId }, select: { userId: true } });
  return { writer: pageUserId, reporters: reports.map(({ userId }) => userId) };
}

/** One page as its case shows it, with the links that are up. */
export async function reportedPage(handle: string, db = prisma()) {
  const found = await db.makerPage.findUnique({ where: { handle }, select: reportedSelect });
  if (!found) return null;
  const page = reportedOf(found),
    held = await heldLinks(
      db,
      page.links.map(({ id }) => id),
    );
  return {
    ...page,
    links: page.links.filter(({ id }) => !held.has(id)),
    takenDown: await openTakedown(db, page.userId),
  };
}

/**
 * One person's decision on a reported page: the page, its reports, the line and the notices, in one transaction. Nothing
 * told or kept names the page or who reported it.
 */
export function decidePage(
  handle: string,
  by: Decider,
  version: string,
  call: PageCall,
  clock: Clock = systemClock,
  db = prisma(),
) {
  return db.$transaction(async (tx): Promise<PageResult> => {
    const found = await tx.makerPage.findUnique({ where: { handle }, select: { userId: true } });
    // The page goes with its account, which can be deleted while this waits for the lock.
    if (!found || !(await lockAnyPage(tx, found.userId))) return "missing";
    const { userId: pageUserId } = found;
    await tx.$queryRaw`SELECT id FROM "PageReport" WHERE "pageUserId" = ${pageUserId} ORDER BY id FOR UPDATE`;
    const { reports, ...page } = reportedOf(
      await tx.makerPage.findUniqueOrThrow({ where: { userId: pageUserId }, select: reportedSelect }),
    );
    const press = await decided(tx, by, await whosePage(pageUserId, tx));
    if (!press) return "missing";
    if (!reports.length || page.version !== version) return "changed";
    const at = new Date(clock.epochMs()),
      down = call.do === "take-down",
      why = call.why ? blot(call.why, at) : undefined;
    if (down) {
      await tx.makerPage.update({ where: { userId: pageUserId }, data: { listed: false } });
      if (!(await openTakedown(tx, pageUserId)))
        await tx.pageTakedown.create({
          data: { pageUserId, reason: call.reason, note: why, byId: press.actorId, at, wasUp: page.listed },
        });
    }
    const reporters = await tx.user.findMany({
      where: { id: { in: reports.map(({ userId }) => userId), not: pageUserId }, status: "active" },
      select: { id: true },
      orderBy: { id: "asc" },
    });
    await tx.pageReport.deleteMany({ where: { pageUserId } });
    await appendRecord(tx, {
      actor: "person",
      ...press,
      at,
      action: down ? "report.page.take_down" : "report.page.leave_up",
      room: "reports",
      subjectKind: "page",
      subjectId: pageUserId,
      why,
      detail: { reports: reports.length, ...(down && { reason: call.reason }) },
    });
    for (const { id: userId } of reporters)
      await tell(tx, { userId, at, kind: down ? "page_report_taken_down" : "page_report_left_up" });
    if (down) await tell(tx, { userId: pageUserId, at, kind: "page_taken_down", reason: call.reason });
    return "done";
  });
}

/**
 * Lifts Ruken's take-down of a page, in the transaction of the second look. The page is as its owner had it: up again, or still
 * off if they had taken it off. False when it was lifted by then.
 */
export async function undoTakedown(tx: Prisma.TransactionClient, id: string, by: string, at: Date): Promise<boolean> {
  const { count } = await tx.pageTakedown.updateMany({
    where: { id, liftedAt: null },
    data: { liftedAt: at, liftedById: by },
  });
  if (count && (await tx.pageTakedown.count({ where: { id, OR: [{ wasUp: true }, { wasUp: null }] } })))
    await tx.makerPage.updateMany({ where: { user: { pageTakedowns: { some: { id } } } }, data: { listed: true } });
  return count > 0;
}

/**
 * Takes back a no to a picture, a banner or a link, in the transaction of the second look. A link shows. A picture's file went
 * with the no, so its row goes out of use and its owner picks the picture again. False when it was no longer refused.
 */
export async function undoRefusal(tx: Prisma.TransactionClient, id: string, by: string, at: Date): Promise<boolean> {
  const no = { id, state: "refused" as const, decidedById: { not: null } };
  const { count: links } = await tx.mediaCheck.updateMany({
    where: { ...no, kind: "link" },
    data: { state: "shown", why: null, decidedAt: at, decidedById: by },
  });
  if (links) return true;
  return (await tx.mediaCheck.updateMany({ where: no, data: { ...retired, decidedAt: null } })).count > 0;
}

/**
 * Gives a link a new check, with its page held: hidden until a person says, refused or shown. The old one goes, and its id with it, so
 * nobody decides on the link from a list they opened before.
 */
export async function recheckLink(
  tx: Prisma.TransactionClient,
  { id: key, ownerId }: { id: string; ownerId: string },
  {
    state,
    at,
    ...rest
  }: {
    state: "held" | "refused" | "shown";
    at: Date;
    why?: RefusalReason;
    aiCallId?: string | null;
    decidedById?: string;
  },
): Promise<void> {
  await tx.mediaCheck.deleteMany({ where: { kind: "link", key } });
  await tx.mediaCheck.create({
    data: { ownerId, kind: "link", key, state, at, decidedAt: state === "held" ? null : at, ...rest },
  });
}

/** Puts these words where a person's name or their line is, with their page held. */
export async function setLabel(
  tx: Prisma.TransactionClient,
  userId: string,
  kind: "name" | "line",
  words: string,
): Promise<void> {
  await tx.makerPage.update({ where: { userId }, data: kind === "name" ? { name: words } : { oneLine: words } });
  if (kind === "name") await tx.user.update({ where: { id: userId }, data: { name: words } });
}
/** Takes a name or a line off everywhere. A line is empty then, and a name is `Player` and four digits, as everyone has one. */
export const clearLabel = (tx: Prisma.TransactionClient, userId: string, kind: "name" | "line") =>
  setLabel(
    tx,
    userId,
    kind,
    kind === "line"
      ? ""
      : pickProfileWords("en").standIn(1000 + (crypto.getRandomValues(new Uint32Array(1))[0]! % 9000)),
  );
/** Whether a person's name and their line are hidden, as they read it. A case of the Owner's changes nothing: one that waited still does, and one that staff took down stays down. */
async function labelsHid(userId: string, db: Prisma.TransactionClient): Promise<{ name: HidWords; line: HidWords }> {
  const hidden = await hiddenLabels(userId, db);
  const of = (kind: string) => {
    const mine = hidden.filter(label => label.kind === kind);
    return !mine.length ? null : mine.some(({ decidedById }) => decidedById) ? "down" : "waits";
  };
  return { name: of("name"), line: of("line") };
}
const LABELS = [
  ["name", "name"],
  ["line", "oneLine"],
  ["handle", "handle"],
] as const;

/** How far back `lookAtGrown` goes, so a job that didn't run for days misses nobody. */
const GROWN_MS = 7 * 86_400_000;
/**
 * Has what people put up before they turned 18 wait for a look, once they have: their photo, their banner and their links, which nobody else
 * saw and which never went to our AI. What was looked at already isn't asked about again. Nor is a picture from before there were checks.
 */
export async function lookAtGrown(looker: Pick<Looker, "name">, clock: Clock, db = prisma()): Promise<void> {
  if (looker.name === "off" || !(await looksOn(looker, db)).looks) return;
  const at = new Date(clock.epochMs());
  const people = await db.user.findMany({
    select: { id: true, adultOn: true },
    where: {
      status: "active",
      adultOn: { gte: new Date(at.getTime() - GROWN_MS), lte: at },
      makerPage: { isNot: null },
    },
  });
  for (const { id: personId } of people.filter(({ adultOn }) => isAdultOn(adultOn, clock)))
    await db.$transaction(async tx => {
      const pageId = await lockAnyPage(tx, personId);
      if (!pageId) return;
      const links = (await tx.pageLink.findMany({ where: { pageId }, select: { id: true } })).map(({ id }) => id),
        held = await heldLinks(tx, links);
      const pictures = await tx.mediaCheck.findMany({
        where: { ownerId: personId, kind: { in: ["photo", "banner"] }, state: "shown" },
        select: { id: true, kind: true },
      });
      const things = [
        ...pictures.map(({ id, kind }) => ({ kind: kind as string, thingId: id })),
        ...links.filter(id => !held.has(id)).map(thingId => ({ kind: "link", thingId })),
      ];
      const known = await tx.aiLook.findMany({
        where: { personId, thingId: { in: things.map(({ thingId }) => thingId) } },
        select: { thingId: true },
      });
      for (const thing of things)
        if (!known.some(({ thingId }) => thingId === thing.thingId))
          await wantLook(tx, looker, { ...thing, personId, at });
    });
}

export function editorRepository(userId: string, db = prisma(), clock = systemClock) {
  /** Has a picture or a link that is up wait for a look, when its owner is an adult: those of anyone younger never go to our AI. */
  async function lookIfAdult(
    tx: Prisma.TransactionClient,
    thing: { kind: PictureKind | "link"; thingId: string },
    looker: Pick<Looker, "name"> | undefined,
    at: Date,
  ) {
    const user = looker && (await tx.user.findUnique({ where: { id: userId }, select: { adultOn: true } }));
    if (looker && user && isAdultOn(user.adultOn, clock))
      await wantLook(tx, looker, { ...thing, personId: userId, at });
  }
  return {
    async read() {
      const { user, ...page } = await db.makerPage.findUniqueOrThrow({
        where: { userId },
        include: {
          links: { orderBy: [...orderBy] },
          user: { select: { _count: { select: { games: { where: { state: "live" } } } } } },
        },
      });
      const held = await heldLinks(
        db,
        page.links.map(link => link.id),
      );
      return {
        ...page,
        links: page.links.map(link => ({ ...link, check: held.get(link.id) ?? null })),
        maker: user._count.games > 0,
        ...(await extras(db, page.id)),
        fresh: await newPictures(db, userId),
        hid: await labelsHid(userId, db),
        takenDown: await openTakedown(db, userId),
      };
    },
    /** Puts the page back up, unless Ruken took it down. The lock keeps this from undoing a decision made at the same time. */
    putBack: () =>
      db.$transaction(async tx => {
        await lockPage(tx, userId);
        if (await openTakedown(tx, userId)) return false;
        await tx.makerPage.update({ where: { userId }, data: { listed: true } });
        return true;
      }),
    /**
     * The row of a picture about to be stored. It comes before its file, so no file is ever without one. Each is later
     * than the last by at least a millisecond, which says which of two sent at once is the newer.
     */
    addPicture: (kind: PictureKind, key: string) =>
      db.$transaction(async tx => {
        await lockPage(tx, userId);
        const last = await tx.mediaCheck.findFirst({
          where: { ownerId: userId, kind, state: { not: "shown" } },
          orderBy: { at: "desc" },
          select: { at: true },
        });
        const at = new Date(Math.max(clock.epochMs(), last ? last.at.getTime() + 1 : 0));
        return (
          await tx.mediaCheck.create({
            data: { ownerId: userId, kind, key, state: "checking", at },
            select: { id: true },
          })
        ).id;
      }),
    /**
     * Takes a picture that couldn't be stored out of use. The ones before it stay as they were. Answers whether its file
     * must stay: a person got there first, and it is up or was locked.
     */
    dropPicture: (id: string) =>
      db.$transaction(async tx => {
        await lockAnyPage(tx, userId);
        await tx.mediaCheck.updateMany({ where: { id, state: "checking" }, data: { state: "refused" } });
        return (
          (await tx.mediaCheck.findUnique({ where: { id }, select: { state: true } }))?.state === "shown" ||
          (await everLocked(id, tx))
        );
      }),
    clearPicture: (kind: PictureKind) =>
      db.$transaction(async tx => {
        const pageId = await lockPage(tx, userId),
          at = new Date(clock.epochMs());
        return [...(await retire(tx, userId, kind, at)), ...(await swapPicture(tx, userId, pageId, kind, null, at))];
      }),
    forget: (unused: Unused[]) => forgetPictures(unused, db),
    /**
     * Keeps what a check answered, and shows the thing only when it is fine. Answers the pictures it takes the place of.
     * When a newer picture or address, a removal or a person got there first, only the call is kept, and `lost` says a
     * picture's own file is unused too. With a `looker`, what shows waits for a look. What is held waits for a person.
     */
    settle: (id: string, kind: PictureKind | "link", adapter: string, found: Finding, looker?: Pick<Looker, "name">) =>
      db.$transaction(async tx => {
        // The account may have been deleted since, and its page with it.
        const pageId = await lockAnyPage(tx, userId);
        const at = new Date(clock.epochMs());
        const { verdict, sure, saw } = found;
        const aiCallId = await recordAiCall(tx, {
          at,
          port: kind === "link" ? "links" : "pictures",
          adapter,
          purpose: kind,
          subjectKind: kind,
          subjectId: id,
          verdict,
          sure,
          ...(saw && { answer: saw }),
        });
        const fine = verdict === "fine";
        const state: CheckState = fine ? "shown" : "held";
        const { count } = await tx.mediaCheck.updateMany({
          where: { id, state: "checking" },
          data: { state, aiCallId, why: saw || null, decidedAt: fine ? at : null },
        });
        if (kind === "link") {
          const link = count && fine ? await tx.mediaCheck.findUnique({ where: { id }, select: { key: true } }) : null;
          if (link) await lookIfAdult(tx, { kind, thingId: link.key }, looker, at);
          return { lost: false, unused: [] };
        }
        if (!count || !pageId) {
          // Someone decided before the check answered. The call still says that this upload has ended.
          await tx.mediaCheck.updateMany({ where: { id, aiCallId: null }, data: { aiCallId } });
          const now = await tx.mediaCheck.findUnique({ where: { id }, select: { state: true } });
          return { lost: now?.state !== "shown" && !(await everLocked(id, tx)), unused: [] };
        }
        const check = await tx.mediaCheck.findUniqueOrThrow({ where: { id }, select: { key: true, at: true } });
        const older = await retire(tx, userId, kind, at, check.at);
        if (!fine) return { lost: false, unused: older };
        const old = await swapPicture(tx, userId, pageId, kind, check.key, at);
        await lookIfAdult(tx, { kind, thingId: id }, looker, at);
        return { lost: false, unused: [...older, ...old] };
      }),
    sections: (sections: Section[]) => db.$executeRaw`
      INSERT INTO "PageExtra" ("pageId", sections, "changedAt")
      SELECT id, ${sections}::"PageSectionKind"[], NOW() FROM "MakerPage" WHERE "userId" = ${userId}
      ON CONFLICT ("pageId") DO UPDATE SET sections = EXCLUDED.sections, "changedAt" = NOW()`,
    free: async (handle: string) => !(await db.makerPage.count({ where: { handle, userId: { not: userId } } })),
    /** With a `looker`, a new name, line or address waits for a look. The same one again doesn't, and a name or a line that is hidden stays so. */
    async update(
      wanted: { name?: string; handle?: string; themeId?: number; oneLine?: string; listed?: boolean },
      handle?: string,
      looker?: Pick<Looker, "name">,
    ) {
      try {
        return await db.$transaction(async tx => {
          await lockAnyPage(tx, userId);
          const before = await tx.makerPage.findUnique({
            where: { userId },
            select: { name: true, oneLine: true, handle: true },
          });
          const data = { ...wanted };
          if (before && data.name !== undefined && (await staysHid(tx, userId, "name", data.name)))
            data.name = before.name;
          if (before && data.oneLine !== undefined && (await staysHid(tx, userId, "line", data.oneLine)))
            data.oneLine = before.oneLine;
          const result = await tx.makerPage.updateMany({ where: { userId, handle }, data });
          // Taken off by its owner while Ruken has it down, it stays off when that is lifted.
          if (result.count && data.listed === false)
            await tx.pageTakedown.updateMany({ where: { pageUserId: userId, liftedAt: null }, data: { wasUp: false } });
          if (result.count && data.name) await tx.user.update({ where: { id: userId }, data: { name: data.name } });
          for (const [kind, field] of result.count ? LABELS : [])
            if (data[field] !== undefined && data[field] !== before?.[field])
              await wantLabelLook(tx, looker, { kind, personId: userId, at: new Date(clock.epochMs()) });
          return result.count === 1;
        });
      } catch (error) {
        if (wanted.handle && error instanceof Error && "code" in error && error.code === "P2002") return false;
        throw error;
      }
    },
    hide: (id: string, hidden: boolean) =>
      db.pageLink.updateMany({ where: { id, page: { userId } }, data: { hidden } }),
    remove: (id: string) =>
      db.$transaction(async tx => {
        await lockPage(tx, userId);
        const removed = await tx.pageLink.deleteMany({ where: { id, page: { userId } } });
        if (removed.count) {
          await tx.mediaCheck.deleteMany({ where: { kind: "link", key: id } });
          await endCards(tx, { kind: "link", thingId: id }, new Date(clock.epochMs()));
        }
        return removed;
      }),
    /**
     * Adds a link, or changes the one with this id. A new address starts a check of its own, so an answer about the last
     * address can't show this one, and ends what our AI and staff said of the last one. Answers that check, or null when the address
     * is the same and what was decided stands. With a `looker`, a new title of a link that is up waits for a look. One that is held
     * gets another id, so nobody shows a title they never read.
     */
    saveLink: (link: LinkInput, id?: string, looker?: Pick<Looker, "name">) =>
      db.$transaction(async tx => {
        // The lock serializes inserts and reorders, so concurrent tabs cannot add a 31st link.
        const pageId = await lockPage(tx, userId);
        const links = await tx.pageLink.findMany({ where: { pageId }, orderBy: [...orderBy] });
        const before = links.find(row => row.id === id);
        if (id === undefined ? links.length >= MAX_LINKS : !before) return { saved: false, check: null } as const;
        const { id: key } = before
          ? await tx.pageLink.update({ where: { id: before.id }, data: link })
          : await tx.pageLink.create({ data: { pageId, ...link, position: (links.at(-1)?.position ?? -1) + 1 } });
        const about = { kind: "link", thingId: key } as const,
          at = new Date(clock.epochMs());
        if (before?.url === link.url) {
          if (before.title === link.title) return { saved: true, check: null } as const;
          if (!(await heldLinks(tx, [key])).size) await lookIfAdult(tx, about, looker, at);
          await tx.mediaCheck.updateMany({ where: { kind: "link", key, state: "held" }, data: { id: newId() } });
          await renewCard(tx, about, newId(), at);
          return { saved: true, check: null } as const;
        }
        await tx.mediaCheck.deleteMany({ where: { kind: "link", key } });
        if (before) await endCards(tx, about, at);
        const check = await tx.mediaCheck.create({
          data: { ownerId: userId, kind: "link", key, state: "checking", at },
          select: { id: true },
        });
        return { saved: true, check: check.id } as const;
      }),
    move: (id: string, direction: "up" | "down") =>
      db.$transaction(async tx => {
        const pageId = await lockPage(tx, userId);
        const links = await tx.pageLink.findMany({
          where: { pageId },
          orderBy: [...orderBy],
          select: { id: true, position: true },
        });
        const ids = links.map(link => link.id);
        if (!ids.includes(id)) return false;
        for (const [position, moved] of moveLink(ids, id, direction).entries()) {
          if (moved !== ids[position])
            await tx.pageLink.update({ where: { id: moved }, data: { position: links[position]!.position } });
        }
        return true;
      }),
  };
}

export async function saveFriendsSee(
  userId: string,
  id: string,
  change: { key: keyof FriendsSee; on: boolean },
  clock = systemClock,
) {
  const kind = "friends-see";
  const limit = async () => {
    const limiter = createRateLimiter(prisma(), clock);
    const action = await actionLimit(limiter, userId);
    return action.allowed ? limiter.hit("api:people:see:" + userId, { max: 30, windowMs: 60_000 }) : action;
  };
  return receipted(
    { userId, id, kind, limit, fingerprint: await fingerprint(kind, change) },
    (tx, now) => setFriendsSee(tx, userId, change.key, change.on, now),
    clock,
  );
}
