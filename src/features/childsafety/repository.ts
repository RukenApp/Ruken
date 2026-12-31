import { systemClock, type Clock } from "../../lib/clock.ts";
import type { FileStore } from "../../lib/files/store.ts";
import { prisma } from "../../lib/server/db.ts";
import type { Prisma } from "../../lib/server/generated/prisma/client.ts";
import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import { decided, type Decider } from "../actions/actions.ts";
import { clipIdOf, fanHoldOf, postForCase } from "../creators/creators.ts";
import {
  deleteLadderOf,
  dropClipLook,
  fileIdOf,
  gameOfFile,
  holdGame,
  holdGameOf,
  isClipKey,
  ladderFolderOf,
  lookFolderOf,
  roomFor,
} from "../games/games.ts";
import { appendRecord, takeFile, tell, wasShown, type GameFrom, type Press } from "../record/record.ts";
import { bringBack, keepLocked, keepWords, quarantine } from "./move.ts";
import type { AiLock, CaseRow, LockRoom, PostFacts, SafetyCase, SafetyFacts, SafetyKind, Taken } from "./ports.ts";

// The cases of what could harm a child (staff spec, section 5.5). Nothing here deletes one, and the database refuses to. What
// was copied about the person is cleared 7 days after a wrong call, and the database refuses that any sooner or for another case.

type Tx = Prisma.TransactionClient;
/** A move reads and writes a whole file inside its transaction. */
export const MOVING = { maxWait: 10_000, timeout: 60_000 };
/** How long a wrong call can still turn out to be reported before it is cleared. The database holds to it too. */
const CLEARS_AFTER_MS = 7 * 86400_000;
/** How many cases one run of the hourly job clears. Each can move a whole file, and the rest wait an hour. */
const CLEARS_A_RUN = 20;
/** The job is hourly, so one that last ran longer ago than this was away: the Worker was rolled back, or the job was down. */
const AWAY_MS = 2 * 3600_000;
/**
 * When the job last ran is one row of `RateLimit`, kept 100 years ahead. Better Auth deletes the rows there whose time is over a
 * day ago, which this one's would be once the job had been away for a day: just when it is needed.
 */
const LAST_RUN = "job:child-safety",
  AHEAD_MS = 100n * 365n * 86400_000n;
const open = { reportedAt: null, notHarmAt: null };
export const isAi = (by: Decider | AiLock): by is AiLock => !("actorId" in by);
/** What a game's file is called in its case. */
const GAME_KINDS = ["clip", "game_picture"] as const satisfies readonly SafetyKind[];
export const isGameFile = (kind: string | null) => GAME_KINDS.some(one => one === kind);
const line = ({ actorId, job, doneAlone }: Press, at: Date, action: string, id: string) => ({
  actor: "person" as const,
  actorId,
  job,
  doneAlone,
  at,
  action,
  room: "child_safety",
  subjectKind: "child_safety",
  subjectId: id,
});

/** How many sign-ins a case copies, the newest first. */
const SIGN_INS = 50;
async function factsOf(tx: Tx, userId: string): Promise<SafetyFacts> {
  const user = await tx.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      name: true,
      phoneNumber: true,
      email: true,
      emailVerified: true,
      paperEmail: true,
      adultOn: true,
      countryCode: true,
      regionCode: true,
      createdAt: true,
      makerPage: { select: { handle: true } },
      sessions: {
        orderBy: { updatedAt: "desc" },
        take: SIGN_INS,
        select: { ipAddress: true, userAgent: true, createdAt: true, updatedAt: true },
      },
    },
  });
  return {
    name: user.name,
    handle: user.makerPage?.handle ?? null,
    phone: user.phoneNumber,
    email: user.emailVerified ? user.email : null,
    paidWith: user.paperEmail,
    adultOn: user.adultOn?.toISOString().slice(0, 10) ?? null,
    country: user.countryCode,
    region: user.regionCode,
    joined: user.createdAt.toISOString(),
    // A sign-in is kept as "phone|IL, US": the kind of device and roughly where.
    signIns: user.sessions.map(({ ipAddress, userAgent, createdAt, updatedAt }) => ({
      ip: ipAddress,
      from: (userAgent ?? "").replace("|", ", "),
      at: createdAt.toISOString(),
      seen: updatedAt.toISOString(),
    })),
  };
}

/** What a case still holds about the person: null once it was cleared. */
const copied = (facts: Prisma.JsonValue) => (Object.keys(facts as SafetyFacts).length ? (facts as SafetyFacts) : null);
/** Whether there is no file to move, open or put back (`openTaken`). */
const isLost = ({ facts }: { facts: Prisma.JsonValue }) => copied(facts)?.taken === "lost";
/** Whether its owner took this away before it was locked. */
export const wasTaken = async (id: string, db: Tx) =>
  !!copied((await db.childSafetyCase.findUnique({ where: { id }, select: { facts: true } }))?.facts ?? {})?.taken;

/**
 * An id of our own making, for a thing or a case that needs one before its row is there. It has no digits, as the record refuses an
 * id that could be a phone number.
 */
export const newId = () =>
  crypto
    .randomUUID()
    .replaceAll("-", "")
    .slice(0, 24)
    .replace(/\d/g, digit => "ghijklmnop"[Number(digit)]!);

/** Writes the case, in the transaction that takes the thing out of every other press's reach. */
export async function openCase(
  tx: Tx,
  {
    post,
    from,
    taken,
    ...locked
  }: {
    id?: string;
    kind: SafetyKind;
    subjectId: string;
    key: string;
    sentAt: Date | null;
    why: string | null;
    aiCallId: string | null;
    wasUp: boolean;
    uploaderId: string;
    lockedAt: Date;
    lockedById: string;
    lockedKey?: string;
    settledAt?: Date;
    post?: PostFacts;
    from?: GameFrom;
    taken?: SafetyFacts["taken"];
  },
): Promise<string> {
  const lockedKey =
    locked.lockedKey ?? `locked/${crypto.randomUUID().replaceAll("-", "")}.${locked.key.split(".").at(-1)}`;
  const { id } = await tx.childSafetyCase.create({
    select: { id: true },
    data: {
      ...locked,
      lockedKey,
      facts: {
        ...(await factsOf(tx, locked.uploaderId)),
        ...(post && { post }),
        ...(from && { from }),
        ...(taken && { taken }),
      },
    },
  });
  return id;
}

const wordsKey = ({ kind, id }: { kind: string; id: string }) => `words/${kind}/${id}.txt`;

/**
 * Locks what somebody wrote in a post, once it is hidden. `keepWords` put the copy at `lockedKey` before this transaction began,
 * so a case always has one, and deleting the post or the account leaves it. `wasUp` is false when the post said something else, or was
 * gone, before it could be hidden: the case then has only the copy and holds nothing. `at` is when the post was hidden, which is how
 * "not harm" knows its own hide. Our AI locks them, or `by` is a person: the Owner, whose report took the words along that the post
 * has by now, or whoever on staff pressed the lock. That press has its own line already, which names the case as `caseId`. The
 * writer's page is held (`holdPage`), as for every lock.
 */
export async function lockWords(
  tx: Tx,
  post: {
    kind: string;
    id: string;
    lockedKey: string;
    sentAt: Date;
    writerId: string;
    aiCallId: string | null;
    wasUp?: boolean;
    place?: PostFacts;
    by?: string;
    caseId?: string;
  },
  at: Date,
): Promise<void> {
  const { kind, id: subjectId, lockedKey, sentAt, writerId, aiCallId, wasUp = true, place, by, caseId } = post;
  const id = await openCase(tx, {
    id: caseId,
    kind: "words",
    subjectId,
    key: wordsKey(post),
    lockedKey,
    sentAt,
    why: null,
    aiCallId,
    wasUp,
    uploaderId: writerId,
    lockedAt: at,
    lockedById: by ?? "ai",
    settledAt: at,
    post: place,
  });
  if (!caseId)
    await appendRecord(tx, {
      actor: by ? "system" : "ai",
      at,
      action: "child_safety.lock",
      room: "child_safety",
      subjectKind: kind,
      subjectId,
      ...(aiCallId && { aiCallId }),
      detail: { case: id },
    });
}

const kindIn = (key: string) => key.split("/")[1]!;
/** The post that a case about words is about, who wrote it, which call it was, and its copy and when it was locked. Null for a case about a picture. */
export async function lockedPost(caseId: string, db: Tx = prisma()) {
  const found = await db.childSafetyCase.findUnique({
    where: { id: caseId },
    select: {
      kind: true,
      key: true,
      lockedKey: true,
      subjectId: true,
      uploaderId: true,
      aiCallId: true,
      lockedAt: true,
    },
  });
  if (found?.kind !== "words" || streamCase(found.key)) return null;
  const { key, lockedKey, subjectId: id, uploaderId: writerId, aiCallId, lockedAt } = found;
  return { kind: kindIn(key), id, writerId, aiCallId, lockedKey, lockedAt };
}

/** The cases with a copy of this post's words whose name ends so. A case keeps that name for good, so one that was cleared counts too. */
export const copiesOf = (post: { kind: string; id: string }, ending: string, db: Tx = prisma()) =>
  db.childSafetyCase.findMany({
    where: { key: wordsKey(post), lockedKey: { endsWith: ending } },
    select: { lockedKey: true, lockedById: true, wasUp: true, reportedAt: true, notHarmAt: true },
  });

/**
 * The posts that said something else by the time their words were locked, while that case is open or reported: nothing holds one if
 * it says those words again. Nor does anything hold a name, a line or a link, as whoever picks a new one is free to pick the old one
 * after it. A page's address is never hidden, so there is nothing to do for one. By one writer, or by everyone.
 */
export const postsNotHeld = async (writerId?: string) =>
  (
    await prisma().childSafetyCase.findMany({
      distinct: ["key"],
      where: {
        kind: "words",
        notHarmAt: null,
        uploaderId: writerId,
        OR: [{ wasUp: false }, ...["name", "line", "link"].map(kind => ({ key: { startsWith: `words/${kind}/` } }))],
        NOT: [{ key: { startsWith: "words/handle/" } }, { key: { startsWith: "words/stream/" } }],
      },
      select: { key: true, subjectId: true, uploaderId: true },
    })
  ).map(({ key, subjectId, uploaderId }) => ({ kind: kindIn(key), id: subjectId, writerId: uploaderId }));

/**
 * Whether another case was reported that holds this post, or that has the same words of it, whose copy ends so. Then the post stays
 * down, whatever the Owner says of this one.
 */
export const reportedToo = async (caseId: string, post: { kind: string; id: string }, ending: string, db: Tx) =>
  (await db.childSafetyCase.count({
    where: {
      key: wordsKey(post),
      id: { not: caseId },
      reportedAt: { not: null },
      OR: [{ wasUp: true }, { lockedKey: { endsWith: ending } }],
    },
  })) > 0;

/** Whether a case stands that holds this post, as it said those words when they were locked. Only the Owner decides on the post then. */
export const wordsLocked = async (post: { kind: string; id: string }, db: Tx) =>
  (await lockedAmong([wordsKey(post)], db)).size > 0;
/** Who wrote a post that such a case holds, also once it is deleted. */
export const lockedWriter = async (post: { kind: string; id: string }, db: Tx = prisma()) =>
  (
    await db.childSafetyCase.findFirst({
      where: { key: wordsKey(post), notHarmAt: null, wasUp: true },
      select: { uploaderId: true },
    })
  )?.uploaderId;

/** Whether the check with this id was ever locked. */
export const everLocked = async (subjectId: string, db: Tx) =>
  (await db.childSafetyCase.count({ where: { subjectId } })) > 0;

/** When each lock of the file at this key ended, as a wrong call. Null is one that stands. */
export const lockEnds = async (key: string, db: Tx = prisma()) =>
  (await db.childSafetyCase.findMany({ where: { key }, select: { notHarmAt: true } })).map(
    ({ notHarmAt }) => notHarmAt,
  );

/** What the newest case about the file at this key says of it from before that lock. Null when it was never locked. */
export const lastLock = (key: string, db: Tx) =>
  db.childSafetyCase.findFirst({
    where: { key },
    orderBy: { lockedAt: "desc" },
    select: { wasUp: true, sentAt: true },
  });

/**
 * Of these ids and keys, those a lock that stands is about: a thing, its file, or whoever put it up. A post that already said
 * something else when its old words were locked isn't among them: staff look after what it says now.
 */
export async function lockedAmong(names: string[], db: Tx = prisma()): Promise<Set<string>> {
  const any = { in: names },
    rows = await db.childSafetyCase.findMany({
      select: { kind: true, wasUp: true, subjectId: true, key: true, uploaderId: true },
      where: { notHarmAt: null, OR: [{ subjectId: any }, { key: any }, { uploaderId: any }] },
    });
  return new Set(
    rows
      .flatMap(({ kind, wasUp, subjectId, key, uploaderId }) =>
        kind === "words" && !wasUp ? [uploaderId] : [subjectId, key, uploaderId],
      )
      .filter(name => names.includes(name)),
  );
}

/** Whether a lock stands on the file at any of these keys. */
export const isLocked = async (keys: string[], db: Tx = prisma()) =>
  (await db.childSafetyCase.findMany({ where: { key: { in: keys }, notHarmAt: null }, take: 1, select: { id: true } }))
    .length > 0;

export const uploaderOf = async (id: string, db: Tx) =>
  (await db.childSafetyCase.findUnique({ where: { id }, select: { uploaderId: true } }))?.uploaderId;

/** Holds a case until the transaction ends, so its file is moved by one press or job at a time. */
async function hold(tx: Tx, id: string) {
  await tx.$queryRaw`SELECT id FROM "ChildSafetyCase" WHERE id = ${id} FOR UPDATE`;
  return tx.childSafetyCase.findUnique({ where: { id } });
}
/** Throws once the transaction has run out of time and no longer holds the case. */
const stillHeld = (tx: Tx) => async () => {
  await tx.$queryRaw`SELECT 1`;
};

/**
 * Says that an open case's file is on the move, in a commit of its own, before it is copied back. Whatever then stops the
 * answer, the hourly job finds the case and takes the second copy away. Nothing is written for someone taken off staff (`off`), or
 * for someone who never opened the picture of a case that waits, so they can't know that it isn't harm (`unseen`). With no file left
 * there is nothing to open, and the case has to end all the same.
 */
export const startReturn = (id: string, by: Decider, db = prisma()) =>
  db.$transaction(async (tx): Promise<"done" | "off" | "unseen"> => {
    if (!(await by.still(tx))) return "off";
    // One that has an answer says so itself, after this.
    const waits = await tx.childSafetyCase.findFirst({ where: { id, ...open }, select: { facts: true } });
    if (waits && isLost(waits)) return "done";
    if (waits && !(await wasShown(tx, id, by.actorId))) return "unseen";
    await tx.childSafetyCase.updateMany({
      where: { id, ...open, kind: { not: "words" }, settledAt: { not: null } },
      data: { settledAt: null },
    });
    return "done";
  });

/** A case that waits for an answer, held. Null once it has one. */
async function unanswered(tx: Tx, id: string) {
  const found = await hold(tx, id);
  return found && !found.reportedAt && !found.notHarmAt ? found : null;
}
/** Keeps that it isn't harm, and whether it went back where it was. */
async function keepNotHarm(tx: Tx, id: string, press: Press, at: Date, back: boolean) {
  await tx.childSafetyCase.update({
    where: { id },
    data: {
      notHarmAt: at,
      notHarmById: press.actorId,
      clearsAt: new Date(at.getTime() + CLEARS_AFTER_MS),
      settledAt: at,
    },
  });
  await appendRecord(tx, { ...line(press, at, "child_safety.not_harm", id), detail: { back } });
}

/**
 * Puts the file of a held case where no address serves it, and deletes the sizes made from a clip, which show the same thing. They go
 * first, as anyone is served those and the clip can take a while to move. They go once more after it, for what an encoder that was
 * still at it made meanwhile: it stops once the clip is gone.
 */
async function takeAway(
  files: FileStore,
  found: { kind: string; key: string; lockedKey: string; facts: Prisma.JsonValue },
  tx: Tx,
) {
  if (streamCase(found.key)) {
    const post = copied(found.facts)?.post;
    if (!post) throw new Error("Missing stream facts");
    await keepWords(files, found.lockedKey, [post.game, post.address, post.answers].join("\n"));
    return;
  }
  // Revoke signed reads before copying a potentially large video. Keep the source until the copy reads back.
  if (found.kind === "fan_clip") {
    await keepWords(files, fanHoldOf(found.key), "held");
    const original = await files.head(found.key);
    if (original) await keepLocked(files, found, stillHeld(tx));
    else if (!(await files.head(found.lockedKey))) {
      const folder = ladderFolderOf(found.key);
      const sizes = (await files.list(folder)).flatMap(name => {
        const size = /^(240|360|480|720|1080)\.mp4$/.exec(name.slice(folder.length));
        return size ? [Number(size[1])] : [];
      });
      if (!sizes.length) throw new Error("Missing fan clip");
      await keepLocked(files, { key: folder + Math.max(...sizes) + ".mp4", lockedKey: found.lockedKey }, stillHeld(tx));
    }
    await stillHeld(tx)();
    if (copied(found.facts)?.taken) {
      // An older upload's look stays until its case has an answer. No playable size stays with it.
      for (const key of await files.list(ladderFolderOf(found.key)))
        if (!key.startsWith(lookFolderOf(found.key))) await files.delete(key);
    } else await deleteLadderOf(files, found.key);
    if (original) {
      await stillHeld(tx)();
      await files.delete(found.key);
    }
    // The encoder may still be writing sizes from before this lock. Only a completed return can release playback.
    return;
  }
  const dropSizes = async () => {
    if (found.kind === "clip") await deleteLadderOf(files, found.key);
  };
  await dropSizes();
  await quarantine(files, found, stillHeld(tx));
  await dropSizes();
}

/**
 * Answers that it isn't harm, while nothing is reported. The locked copy is there, whole, before this answers, because a report
 * can still need it, and so is the file at its old key when there is somewhere to put it back. Nothing is cleared and the locked
 * copy stays: `clearCase` takes both once `clearsAt` has passed. `again` is a case that something settled since `startReturn`,
 * which has to come first once more. `already` is a file that another case reported, which never goes back.
 */
export async function closeCase(tx: Tx, id: string, files: FileStore, press: Press, at: Date, back: boolean) {
  const found = await unanswered(tx, id);
  if (!found) return null;
  if (await tx.childSafetyCase.count({ where: { key: found.key, reportedAt: { not: null } } })) return "already";
  if (back && found.settledAt) return "again";
  if (back) {
    if (found.kind === "fan_clip") await takeAway(files, found, tx);
    else await keepLocked(files, found, stillHeld(tx));
    await bringBack(files, found, stillHeld(tx));
  } else if (!isLost(found)) await takeAway(files, found, tx);
  await keepNotHarm(tx, id, press, at, back);
  return found;
}

/**
 * The same for what somebody wrote. No file moves: the words never left the post, so `back` is only whether it shows again, and
 * the locked copy stays where it is until `clearCase` takes it. One post can have a case for each thing it said, so a report of
 * another doesn't stop this. False for one that has an answer.
 */
export async function closeWords(tx: Tx, id: string, press: Press, at: Date, back: boolean): Promise<boolean> {
  if (!(await unanswered(tx, id))) return false;
  await keepNotHarm(tx, id, press, at, back);
  return true;
}

/**
 * Keeps the tip line's number, once. A wrong call can still get one until it is cleared. Then the case stands again, a picture's
 * file has to move again, and nothing of it is ever cleared. Who called it a mistake stays in the record.
 */
export async function reportCase(tx: Tx, id: string, reportNumber: string, press: Press, at: Date) {
  const found = await hold(tx, id),
    late = !!found?.notHarmAt;
  if (!found || found.reportedAt || (late && !(found.clearsAt && copied(found.facts)))) return null;
  await tx.childSafetyCase.update({
    where: { id },
    data: {
      reportNumber,
      reportedAt: at,
      reportedById: press.actorId,
      ...(late && {
        notHarmAt: null,
        notHarmById: null,
        clearsAt: null,
        ...(found.kind !== "words" && !isLost(found) && { settledAt: null }),
      }),
    },
  });
  await appendRecord(tx, { ...line(press, at, "child_safety.report", id), ...(late && { detail: { late } }) });
  return { ...found, late };
}

/** Finishes the move of the file of a case that stands. Doing it again changes nothing, and a wrong call is left as it is. */
export const settleCase = (id: string, files: FileStore, clock: Clock = systemClock, db = prisma()) =>
  db.$transaction(async tx => {
    const found = await hold(tx, id);
    if (!found || found.settledAt || found.notHarmAt) return;
    // One reported late has its copy already. A newer lock of the same file may not yet, so that move comes first.
    if (
      await tx.childSafetyCase.count({
        where: { key: found.key, lockedAt: { gt: found.lockedAt }, notHarmAt: null, settledAt: null },
      })
    )
      return;
    await takeAway(files, found, tx);
    await tx.childSafetyCase.update({ where: { id }, data: { settledAt: new Date(clock.epochMs()) } });
  }, MOVING);

/** Holds a person's page as a lock does, before any case about them, so no picture of theirs is locked or decided meanwhile. */
export const holdPage = (tx: Tx, userId: string) =>
  tx.$queryRaw<{ id: string }[]>`SELECT id FROM "MakerPage" WHERE "userId" = ${userId} FOR UPDATE`;
/** Holds a maker as every lock does (`clearCase`), whether or not they have a page. A game is held after it. */
async function holdMaker(tx: Tx, userId: string) {
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR KEY SHARE`;
  await holdPage(tx, userId);
}

/**
 * Locks a clip or a picture of a game that could harm a child, wherever it is in the game and whether or not players had it. In one
 * commit it is out of the game and its case is written, so nobody is served it before its file has moved. A clip's sizes are the first
 * thing that `settleCase` deletes, and once staff can lock a game's files the media route refuses them from this commit on. Its maker
 * hears nothing when a person locks it, or when nobody could see it yet. When our AI takes one from players they read what they do of
 * anything it hides. `own` is a game of their own, unless nobody else could, and `gone` a file that isn't in the game any more.
 */
export function lockGameFile(
  key: string,
  by: Decider | AiLock,
  room: LockRoom,
  clock: Pick<Clock, "epochMs"> = systemClock,
  db = prisma(),
) {
  return db.$transaction(async (tx): Promise<{ result: "done"; caseId: string } | { result: "gone" | "own" }> => {
    const uploaderId = (await gameOfFile(key, tx))?.makerUserId;
    if (!uploaderId) return { result: "gone" };
    await holdMaker(tx, uploaderId);
    const press = isAi(by) ? null : await decided(tx, by, { writer: uploaderId, reporters: [] });
    if (!press && !isAi(by)) return { result: "own" };
    const seen = await gameOfFile(key, tx);
    if (seen) await holdGame(tx, seen.id);
    // It may have been taken out, or locked, while this waited.
    if (!seen || !(await gameOfFile(key, tx))) return { result: "gone" };
    const at = new Date(clock.epochMs()),
      earlier = await lastLock(key, tx),
      { name, slug, isUp, sentAt, from } = await takeFile(tx, key, seen.id);
    const kind = isClipKey(key) ? "clip" : "game_picture",
      subjectId = fileIdOf(key),
      aiCallId = isAi(by) ? by.aiCallId : null;
    const caseId = await openCase(tx, {
      kind,
      subjectId,
      key,
      sentAt: earlier?.sentAt ?? sentAt,
      why: null,
      aiCallId,
      wasUp: isUp || !!earlier?.wasUp,
      uploaderId,
      lockedAt: at,
      lockedById: press?.actorId ?? "ai",
      post: { game: name, address: "/g/" + slug, answers: null },
      from,
    });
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
    if (!press && isUp) await tell(tx, { userId: uploaderId, kind: "post_hidden", at });
    return { result: "done", caseId };
  });
}

export const creatorRead = <T>(run: (db: Tx) => Promise<T>) => run(prisma());
/** Acquire the post before its case, including during repair and clearing. */
export const creatorTransaction = <T>(run: (tx: Tx) => Promise<T>) => prisma().$transaction(run, MOVING);
export const streamCase = (key: string) => key.startsWith("words/stream/");
type Subject = { kind: string; key: string; subjectId: string };
async function casePost(tx: Tx, found: Subject, hold = true) {
  if (found.kind !== "fan_clip" && !streamCase(found.key)) return null;
  const post = await postForCase(tx, found.subjectId.split(".")[0]!, hold);
  if (!post || post.state === "deleted") return null;
  if (post.clip) return clipIdOf(post.id, post.clip.round) === found.subjectId ? post : null;
  return post.stream && streamCase(found.key) ? post : null;
}
export async function creatorCase(tx: Tx, id: string, hold = true) {
  const found = await tx.childSafetyCase.findUnique({ where: { id } });
  if (!found || (found.kind !== "fan_clip" && !streamCase(found.key))) return null;
  const post = copied(found.facts)?.taken ? null : await casePost(tx, found, hold);
  return { found, post };
}

/**
 * Writes the case of something its owner took away before it was locked, with the copy that `keepTaken` made, or none. The maker is held,
 * and the game after them, so nobody puts it back or locks it meanwhile. They hear nothing: they took it away.
 */
export function openTaken(
  { kind, key, subjectId, uploaderId, sentAt, wasUp, post }: Taken,
  { aiCallId }: AiLock,
  copy: string | null,
  clock: Pick<Clock, "epochMs">,
  db = prisma(),
) {
  return db.$transaction(
    async (tx): Promise<{ result: "done"; caseId: string } | { result: "known" | "back"; caseId?: undefined }> => {
      await holdMaker(tx, uploaderId);
      if (isGameFile(kind) && (await holdGameOf(tx, key))) return { result: "back" };
      if (await tx.childSafetyCase.count({ where: { key } })) return { result: "known" };
      const at = new Date(clock.epochMs());
      const caseId = await openCase(tx, {
        kind,
        subjectId,
        key,
        sentAt,
        why: null,
        aiCallId,
        wasUp,
        uploaderId,
        lockedAt: at,
        lockedById: "ai",
        post,
        ...(copy ? { lockedKey: copy, taken: "kept" as const } : { settledAt: at, taken: "lost" as const }),
      });
      await appendRecord(tx, {
        actor: "ai",
        at,
        action: "child_safety.lock",
        room: "child_safety",
        subjectKind: kind,
        subjectId,
        ...(aiCallId && { aiCallId }),
        detail: { case: caseId },
      });
      return { result: "done", caseId };
    },
  );
}
/** Whether a case has this copy. */
export const isCopy = async (lockedKey: string, db = prisma()) =>
  (await db.childSafetyCase.count({ where: { lockedKey } })) > 0;

/**
 * Puts a game's file that was locked by mistake back in its game (`roomFor`). `kept` is one with no place to go back to. The other
 * answers are those of a picture (`returnMedia` in profiles), and `gone` says whether they were shown that there is no place.
 */
export function returnToGame(
  caseId: string,
  gone: boolean,
  by: Decider,
  files: FileStore,
  clock: Clock,
  db = prisma(),
) {
  return db.$transaction(async (tx): Promise<"back" | "kept" | "changed" | "gone" | "already" | "off" | "again"> => {
    const about = await tx.childSafetyCase.findUnique({
        where: { id: caseId },
        select: { uploaderId: true, key: true, facts: true },
      }),
      at = new Date(clock.epochMs());
    if (!about) return "gone";
    await holdMaker(tx, about.uploaderId);
    const from = copied(about.facts)?.from;
    if (from) await holdGame(tx, from.gameId);
    const put = from ? await roomFor(tx, about.key, from, at) : null;
    if (!(await by.still(tx))) return "off";
    if (gone !== !put) return "changed";
    const closed = await closeCase(tx, caseId, files, by, at, !!put);
    if (!closed) return "gone";
    if (typeof closed === "string") return closed;
    await put?.();
    return put ? "back" : "kept";
  }, MOVING);
}

/** Keeps the tip line's number for a game's file. One that went back after a wrong call is taken out of the game once more. */
export function reportFromGame(caseId: string, number: string, by: Decider, clock: Clock, db = prisma()) {
  return db.$transaction(async (tx): Promise<"done" | "gone" | "off"> => {
    const uploaderId = await uploaderOf(caseId, tx);
    if (!uploaderId) return "gone";
    await holdMaker(tx, uploaderId);
    if (!(await by.still(tx))) return "off";
    const found = await reportCase(tx, caseId, number, by, new Date(clock.epochMs()));
    if (!found) return "gone";
    const game = found.late ? await gameOfFile(found.key, tx) : null;
    if (game) {
      await holdGame(tx, game.id);
      await takeFile(tx, found.key, game.id);
    }
    return "done";
  });
}

/**
 * Puts the file of a picture that went back where it belongs when it isn't there. A lock that lost its database while the store
 * was deleting the old file can have that delete land after the return. One that was refused, removed or locked since stays gone.
 * Its game is held for the question, as the purge of its maker holds it to delete the file.
 */
async function putBackMissing(
  tx: Tx,
  files: FileStore,
  found: Subject & { lockedKey: string; facts: Prisma.JsonValue },
) {
  if (found.kind === "fan_clip") {
    const post = await casePost(tx, found);
    if (!post?.clip || post.state === "locked" || copied(found.facts)?.taken) return false;
    if (post.clip.encodedAt) {
      // The encoder could have stopped after recording the sizes but before releasing the files.
      await dropClipLook(files, found.key);
      await files.delete(found.key);
      await files.delete(fanHoldOf(found.key));
      return false;
    }
    if (!(await files.head(found.key))) {
      await keepWords(files, fanHoldOf(found.key), "held");
      await bringBack(files, found, stillHeld(tx));
    }
    return true;
  }
  if (streamCase(found.key)) return false;
  if (
    !(await files.head(found.key)) &&
    ((await tx.mediaCheck.count({ where: { key: found.key, state: { not: "refused" } } })) ||
      (await holdGameOf(tx, found.key))) &&
    (await files.head(found.lockedKey))
  )
    await bringBack(files, found, stillHeld(tx));
  return false;
}

/** Looks after the picture of a wrong call that isn't cleared yet: while its locked copy is there, it can still be put back. */
export const mendReturn = (id: string, files: FileStore, db = prisma()) =>
  db.$transaction(async tx => {
    const ownerId = await uploaderOf(id, tx);
    if (!ownerId) return;
    await creatorCase(tx, id);
    await holdPage(tx, ownerId);
    const found = await hold(tx, id);
    if (found?.clearsAt && (copied(found.facts) || (found.kind === "fan_clip" && !found.settledAt)))
      await putBackMissing(tx, files, found);
  }, MOVING);

/**
 * Clears what a wrong call copied about the person once its 7 days are over, by the database's clock, and then deletes its locked
 * copy. It waits while any other case about the same person or the same file is open or reported. Their page is held first, or
 * their account when they have none, and then their cases, so none is opened or reported meanwhile: a case that isn't committed
 * yet can't be seen, only waited for.
 *
 * The file goes after the commit, so a case that can still be reported always has it. `settledAt` is empty from that commit until
 * the file is gone, and doing this again finishes one that stopped between.
 */
export async function clearCase(id: string, files: FileStore, clock: Clock = systemClock, db = prisma()) {
  const lockedKey = await db.$transaction(async tx => {
    const about = await tx.childSafetyCase.findUnique({ where: { id }, select: { uploaderId: true, key: true } });
    if (!about) return null;
    // Match purgeOne: hold the account before its creator posts and page, even when no page exists.
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${about.uploaderId} FOR UPDATE`;
    await creatorCase(tx, id);
    await holdPage(tx, about.uploaderId);
    const times = await tx.$queryRaw<{ id: string; due: boolean | null }[]>`
      SELECT id, "clearsAt" <= now() AS due FROM "ChildSafetyCase" WHERE "uploaderId" = ${about.uploaderId} OR key = ${about.key} ORDER BY id FOR UPDATE`;
    const cases = await tx.childSafetyCase.findMany({
      where: { OR: [{ uploaderId: about.uploaderId }, { key: about.key }] },
    });
    const found = cases.find(one => one.id === id);
    if (!found?.clearsAt) return null;
    if (!copied(found.facts)) {
      if (found.settledAt || (found.kind === "fan_clip" && (await putBackMissing(tx, files, found)))) return null;
      return found.lockedKey;
    }
    if (!times.find(one => one.id === id)?.due || cases.some(other => other.id !== id && !other.notHarmAt)) return null;
    // A slow encoder can keep the backup, never the person's details or the right to report late.
    const waitForSizes = await putBackMissing(tx, files, found);
    if (found.kind === "fan_clip" && !waitForSizes && !(await casePost(tx, found)))
      await files.delete(fanHoldOf(found.key));
    await tx.childSafetyCase.update({ where: { id }, data: { facts: {}, settledAt: null } });
    await appendRecord(tx, {
      actor: "system",
      at: new Date(clock.epochMs()),
      action: "child_safety.clear",
      room: "child_safety",
      subjectKind: "child_safety",
      subjectId: id,
    });
    return waitForSizes ? null : found.lockedKey;
  }, MOVING);
  if (!lockedKey) return;
  await files.delete(lockedKey);
  await db.childSafetyCase.updateMany({
    where: { id, settledAt: null },
    data: { settledAt: new Date(clock.epochMs()) },
  });
}

const rowOf = {
  id: true,
  kind: true,
  key: true,
  facts: true,
  lockedAt: true,
  reportedAt: true,
  notHarmAt: true,
} as const;
type Row = Prisma.ChildSafetyCaseGetPayload<{ select: typeof rowOf }>;
const shown = ({ id, kind, key, facts, lockedAt, reportedAt, notHarmAt }: Row): CaseRow => ({
  id,
  kind: kind as SafetyKind,
  ...(streamCase(key) && { stream: true as const }),
  name: copied(facts)?.name ?? null,
  lockedAt: lockedAt.toISOString(),
  reportedAt: reportedAt?.toISOString() ?? null,
  notHarmAt: notHarmAt?.toISOString() ?? null,
});

/** `off` is a press by someone taken off staff while it came in. It writes nothing. */
export function safetyRows(clock: Clock = systemClock, db = prisma()) {
  const at = () => new Date(clock.epochMs());
  return {
    /** Every case: those nobody answered first, the longest wait on top, then the newest. */
    async all() {
      const rows = await db.childSafetyCase.findMany({
        orderBy: [{ lockedAt: "desc" }, { id: "desc" }],
        select: rowOf,
      });
      const waits = rows.filter(row => !row.reportedAt && !row.notHarmAt).reverse();
      return [...waits, ...rows.filter(row => !waits.includes(row))].map(shown);
    },
    /** How many wait for a report, and since when. */
    async waiting() {
      const {
        _count: count,
        _min: { lockedAt },
      } = await db.childSafetyCase.aggregate({ where: open, _count: true, _min: { lockedAt: true } });
      return lockedAt && { count, since: lockedAt.toISOString() };
    },
    /** Those that wait for a report and the Owner wasn't emailed about. */
    untold: async () => {
      const waiting = await db.childSafetyCase.findMany({ where: open, select: { id: true } }),
        ids = waiting.map(({ id }) => id),
        told = await db.childSafetyTold.findMany({ where: { caseId: { in: ids } } });
      return ids.filter(id => !told.some(({ caseId }) => caseId === id));
    },
    markTold: (ids: string[], at: Date) =>
      db.childSafetyTold.createMany({ data: ids.map(caseId => ({ caseId, at })), skipDuplicates: true }),
    /** Those `settleCase` has something to do for. */
    unsettled: async () =>
      (await db.childSafetyCase.findMany({ where: { settledAt: null, notHarmAt: null }, select: { id: true } })).map(
        ({ id }) => id,
      ),
    /** Wrong calls that aren't cleared yet and whose picture went back and is still up or waiting, for `mendReturn`. A game's file is asked for in its game then. */
    returned: () => db.$queryRaw<{ id: string; key: string }[]>`
      SELECT c.id, c.key FROM "ChildSafetyCase" c LEFT JOIN "MediaCheck" m ON m.key = c.key AND m.kind::text = c.kind AND m.state <> 'refused'
      WHERE c."clearsAt" IS NOT NULL AND (c.facts <> '{}'::jsonb OR c.kind = 'fan_clip' AND c."settledAt" IS NULL)
        AND (m.id IS NOT NULL OR c.kind = 'fan_clip' OR c.kind = ANY(${GAME_KINDS}::text[]))`,
    /** What a case is about, or null when there is none. */
    kind: async (id: string) => {
      const found = await db.childSafetyCase.findUnique({ where: { id }, select: { kind: true, key: true } });
      return found && streamCase(found.key) ? "stream" : (found?.kind ?? null);
    },
    /** Those `clearCase` cleared and whose locked copy it didn't see gone. */
    halfCleared: async () =>
      (
        await db.childSafetyCase.findMany({
          where: { clearsAt: { not: null }, facts: { equals: {} }, settledAt: null },
          select: { id: true },
        })
      ).map(({ id }) => id),
    /**
     * Those `clearCase` has something to do for, the longest due first. Every one that is due gets the time of this run, and those
     * it answers a moment later, before they are tried. So one that fails goes behind the others, and one that waits for another
     * case takes nobody's place.
     *
     * Nobody can type a report's number while the Worker is rolled back. So the first run after the job was away gives every wrong
     * call that time back, due or not, and clears none. With nothing to say when it last ran, that is 7 days. A second run at the
     * same moment waits for the row, and then finds that the job was never away.
     */
    due: () =>
      db.$transaction(async tx => {
        const [run] = await tx.$queryRaw<{ last: bigint; at: bigint }[]>`
        INSERT INTO "RateLimit" (id, key, count, "lastRequest") VALUES (${crypto.randomUUID()}, ${LAST_RUN}, 1, 0)
        ON CONFLICT (key) DO UPDATE SET count = 1
        RETURNING "lastRequest" AS last, floor(extract(epoch FROM clock_timestamp()) * 1000)::bigint AS at`;
        const { last, at } = run!,
          away = last ? Number(at + AHEAD_MS - last) : CLEARS_AFTER_MS;
        await tx.rateLimit.update({ where: { key: LAST_RUN }, data: { lastRequest: at + AHEAD_MS } });
        await tx.$queryRaw`SELECT id FROM "ChildSafetyCase" WHERE "clearsAt" IS NOT NULL AND facts <> '{}'::jsonb ORDER BY id FOR UPDATE`;
        if (away > AWAY_MS) {
          await tx.$executeRaw`UPDATE "ChildSafetyCase" SET "clearsAt" = "clearsAt" + make_interval(secs => ${away / 1000}::float8)
          WHERE "clearsAt" IS NOT NULL AND facts <> '{}'::jsonb`;
          return [];
        }
        const rows = await tx.$queryRaw<{ id: string; waits: boolean }[]>`
        SELECT id, EXISTS (
          SELECT FROM "ChildSafetyCase" other WHERE other.id <> c.id AND other."notHarmAt" IS NULL AND (other."uploaderId" = c."uploaderId" OR other.key = c.key)) AS waits
        FROM "ChildSafetyCase" c WHERE "clearsAt" <= now() AND facts <> '{}'::jsonb ORDER BY "clearsAt", id`;
        const next = rows
          .filter(row => !row.waits)
          .slice(0, CLEARS_A_RUN)
          .map(({ id }) => id);
        await tx.$executeRaw`UPDATE "ChildSafetyCase" SET "clearsAt" = CASE WHEN id = ANY(${next}::text[]) THEN clock_timestamp() ELSE now() END
        WHERE id = ANY(${rows.map(({ id }) => id)}::text[]) AND "clearsAt" <= now()`;
        return next;
      }, MOVING),
    /** Writes down that the case was opened, and only then reads it. */
    async open(id: string, press: Press): Promise<SafetyCase | null> {
      if (!(await db.childSafetyCase.count({ where: { id } }))) return null;
      await appendRecord(db, line(press, at(), "child_safety.open", id));
      const found = await db.childSafetyCase.findUniqueOrThrow({ where: { id } });
      const names = await db.user.findMany({
        where: { id: { in: [found.lockedById, found.reportedById ?? found.lockedById] } },
        select: { id: true, name: true },
      });
      const nameOf = (userId: string | null) => names.find(({ id }) => id === userId)?.name ?? null;
      const from = copied(found.facts)?.from;
      const creator = found.kind === "fan_clip" || streamCase(found.key);
      const post = creator && (await casePost(db, found, false));
      const pageGone =
        !!copied(found.facts)?.taken ||
        (creator
          ? !post || !!post.deletedWhileLocked
          : isGameFile(found.kind)
            ? !(from && (await roomFor(db, found.key, from, at())))
            : !(await db.makerPage.count({ where: { userId: found.uploaderId } })));
      return {
        ...shown(found),
        pageGone,
        clearsAt: found.clearsAt?.toISOString() ?? null,
        uploaderId: found.uploaderId,
        sentAt: found.sentAt?.toISOString() ?? null,
        wasUp: found.wasUp,
        facts: copied(found.facts),
        type: found.lockedKey.split(".").at(-1)!,
        moving: !found.settledAt,
        reportNumber: found.reportNumber,
        byAi: found.lockedById === "ai",
        lockedBy: nameOf(found.lockedById),
        reportedBy: nameOf(found.reportedById),
      };
    },
    /** Where what this case holds could be, or null once the case is a wrong call. */
    places: async (id: string): Promise<string[] | null> => {
      const found = await db.childSafetyCase.findUnique({
        where: { id },
        select: { key: true, lockedKey: true, settledAt: true, notHarmAt: true },
      });
      if (!found || found.notHarmAt) return null;
      // The locked copy first: after a return that failed, the one at the old key can be a bad copy of it.
      return found.settledAt ? [found.lockedKey] : [found.lockedKey, found.key];
    },
    /** Writes down that it is shown, once its file has opened and before anyone sees it. `gone` once the case is a wrong call. */
    show: (id: string, by: Decider) =>
      db.$transaction(async (tx): Promise<"done" | "gone" | "off"> => {
        if (!(await by.still(tx))) return "off";
        if (!(await tx.childSafetyCase.count({ where: { id, notHarmAt: null } }))) return "gone";
        await appendRecord(tx, line(by, at(), "child_safety.show", id));
        return "done";
      }),
    /** Whether this case is about something this account sent, and was reported. A report is never taken back. */
    reported: async (id: string, uploaderId: string) =>
      (await db.childSafetyCase.count({ where: { id, uploaderId, reportedAt: { not: null } } })) > 0,
    limit: (userId: string) =>
      createRateLimiter(db, clock).hit("api:staff:child-safety:" + userId, { max: 60, windowMs: 60_000 }),
  };
}
