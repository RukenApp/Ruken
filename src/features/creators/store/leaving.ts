import { prisma } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { lookGoesOn } from "../../record/record.ts";
import {
  CHANNEL_GONE_MS,
  CHANNEL_KEPT_MS,
  LIVE_FOR_MS,
  NOTICE_KEPT_MS,
  STOP_ENDED_BY,
  STOP_KEPT_MS,
} from "../limits.ts";
import { clipIdOf } from "../states.ts";
import type { LockPost } from "./posts.ts";

export const unlink = (unlinkedAt: Date) => ({ unlinkedAt, goneAt: null, askedAt: null, answer: null });

/**
 * The purge has the person. Hold their posts before their page and before checking the looks. A claim skips a held
 * look. A lease or a saved harm answer that got there first keeps everything until the next purge.
 */
export async function closeCreator(
  tx: Prisma.TransactionClient,
  userId: string,
  now: Date,
  lock: LockPost,
): Promise<string[] | "waits"> {
  await tx.$queryRaw`SELECT id FROM "CreatorPost" WHERE "creatorUserId" = ${userId} ORDER BY id FOR NO KEY UPDATE`;
  await tx.$queryRaw`SELECT "thingId" FROM "AiLook" WHERE "personId" = ${userId} AND kind = 'fan_clip' AND state = 'waiting' ORDER BY "thingId" FOR UPDATE`;
  if (await lookGoesOn(tx, userId, now)) return "waits";

  const own = { creatorUserId: userId };
  const reported = await tx.creatorPost.findMany({
    where: { ...own, state: { notIn: ["locked", "deleted"] }, reports: { some: { reason: "child", closedAt: null } } },
    select: { id: true },
    orderBy: { id: "asc" },
  });
  // Purge commits the cases here. /jobs/sweep-commands settles their files after the transaction.
  for (const { id } of reported) await lock(tx, id, now);

  // Read again after locking. Include previously deleted clips so a failed file deletion is retried.
  const rows = await tx.creatorPost.findMany({
    where: own,
    select: { id: true, kind: true, state: true, clip: { select: { uploads: true } } },
  });
  const locked = rows.filter(p => p.state === "locked").map(p => ({ postId: p.id, at: now }));
  if (locked.length) await tx.lockedPostDeleted.createMany({ data: locked, skipDuplicates: true });
  const clips = rows.filter(p => p.kind === "clip" && p.state !== "locked").map(p => p.id);
  const streams = rows.filter(p => p.kind === "stream").map(p => p.id);
  if (clips.length) {
    await tx.creatorPost.updateMany({
      where: { id: { in: clips }, state: { not: "deleted" } },
      data: { state: "deleted" },
    });
    await tx.fanClip.updateMany({ where: { postId: { in: clips } }, data: { says: null } });
    await tx.creatorReport.updateMany({
      where: { postId: { in: clips }, closedAt: null },
      data: { closedAt: now, closedAs: "gone" },
    });
  }
  if (streams.length) {
    await tx.creatorPost.updateMany({ where: { ...own, state: "live" }, data: { state: "ended" } });
    await tx.liveStream.updateMany({ where: { postId: { in: streams }, endedAt: null }, data: { endedAt: now } });
    await tx.liveStream.updateMany({ where: { postId: { in: streams } }, data: { title: null, watching: null } });
  }
  await tx.aiLook.updateMany({
    where: { personId: userId, kind: "fan_clip", state: "waiting" },
    data: { state: "skipped", doneAt: now, leaseUntil: null },
  });
  await tx.postDay.deleteMany({ where: { postId: { in: rows.filter(p => p.state !== "locked").map(p => p.id) } } });
  await tx.creatorChannel.updateMany({ where: { userId, unlinkedAt: null }, data: unlink(now) });
  await tx.channelAsk.deleteMany({ where: { userId } });
  await tx.creatorMark.deleteMany({ where: { userId } });
  await tx.creatorNotice.deleteMany({ where: { userId } });
  await tx.creatorReport.updateMany({ where: { userId, closedAt: null }, data: { note: null } });
  await tx.creatorReport.deleteMany({ where: { userId, closedAt: { not: null } } });
  // Even a deleted post may have a case for an earlier upload. Its stills wait for that case.
  const cases = await tx.childSafetyCase.findMany({
    where: { uploaderId: userId, kind: "fan_clip", notHarmAt: null, OR: [{ reportedAt: null }, { settledAt: null }] },
    select: { subjectId: true },
  });
  const held = new Set(cases.map(c => c.subjectId));
  const apart = new Set(cases.map(c => c.subjectId.split(".")[0]));
  return rows.flatMap(({ id, state, clip }) => {
    if (!clip || state === "locked") return [];
    if (!apart.has(id)) return [`fan/${id}/`];
    const folders: string[] = [];
    for (let n = 1; n <= clip.uploads; n++) if (!held.has(clipIdOf(id, n))) folders.push(`fan/${id}/${n}/`);
    return folders;
  });
}

/** Clear the place's words on the first sweep after the stream ends, including one that simply faded away. */
export async function forgetOld(now: Date) {
  const db = prisma();
  await db.$executeRaw`
    UPDATE "LiveStream" SET title = NULL, watching = NULL WHERE "postId" IN (
      SELECT "postId" FROM "LiveStream" WHERE (title IS NOT NULL OR watching IS NOT NULL)
        AND ("endedAt" IS NOT NULL OR "seenAt" < ${new Date(+now - LIVE_FOR_MS)}::timestamptz)
      ORDER BY "seenAt", "postId" LIMIT 1000 FOR UPDATE SKIP LOCKED)`;
  await db.$executeRaw`DELETE FROM "ChannelAsk" WHERE id IN (
    SELECT id FROM "ChannelAsk" WHERE until <= ${now}::timestamptz ORDER BY until, id LIMIT 1000)`;
  await db.$executeRaw`DELETE FROM "CreatorNotice" WHERE id IN (
    SELECT id FROM "CreatorNotice" WHERE at <= ${new Date(+now - NOTICE_KEPT_MS)}::timestamptz ORDER BY at, id LIMIT 1000)`;
  // The author of a report may have gone before the case closed.
  await db.$executeRaw`DELETE FROM "CreatorReport" WHERE id IN (
    SELECT r.id FROM "CreatorReport" r JOIN "User" u ON u.id = r."userId"
    WHERE r."closedAt" IS NOT NULL AND u.status = 'deleted' ORDER BY r."closedAt", r.id LIMIT 1000)`;
}

/** A stop belongs to the post. Its channel may already have gone before the takedown. */
export async function endOldStops(now: Date) {
  await prisma().$executeRaw`
    WITH due AS MATERIALIZED (
      SELECT p.id FROM "CreatorPost" p JOIN "StreamsStopped" s ON s."postId" = p.id
      WHERE s."endedAt" IS NULL AND p.state <> 'locked'
        AND EXISTS (SELECT 1 FROM "DeletionRequest" d WHERE d."userId" = s."userId"
          AND d."purgedAt" <= ${new Date(+now - STOP_KEPT_MS)}::timestamptz)
      ORDER BY p.id LIMIT 1000 FOR UPDATE OF p SKIP LOCKED
    )
    UPDATE "StreamsStopped" SET "endedAt" = ${now}, "endedById" = ${STOP_ENDED_BY}
    WHERE "endedAt" IS NULL AND "postId" IN (SELECT id FROM due)`;
}

/** Holds that can last for months must not fill the first thousand places. Check again under the post locks. */
export const dueChannels = (now: Date) => prisma().$queryRaw<{ id: string }[]>`
  SELECT c.id FROM "CreatorChannel" c
  WHERE c."goneAt" <= ${new Date(+now - CHANNEL_GONE_MS)}::timestamptz
    OR c."unlinkedAt" <= ${new Date(+now - CHANNEL_KEPT_MS)}::timestamptz AND NOT EXISTS (
      SELECT FROM "LiveStream" l JOIN "CreatorPost" p ON p.id = l."postId" WHERE l."channelId" = c.id AND (
        p.state = 'locked' OR EXISTS (SELECT FROM "StreamsStopped" s WHERE s."postId" = p.id AND s."endedAt" IS NULL)
        OR EXISTS (SELECT FROM "CreatorReport" r WHERE r."postId" = p.id AND r.reason = 'child' AND r."closedAt" IS NULL)))
  ORDER BY coalesce(c."unlinkedAt", c."goneAt"), c.id LIMIT 1000`;

/** One channel per transaction. A busy post, a new stream or a new yes leaves it alone until the next sweep. */
export const sweepChannel = (id: string, now: Date) =>
  prisma().$transaction(async tx => {
    const posts = await tx.$queryRaw<{ id: string; state: string }[]>`
    SELECT p.id, p.state::text FROM "CreatorPost" p JOIN "LiveStream" l ON l."postId" = p.id
    WHERE l."channelId" = ${id} ORDER BY p.id FOR UPDATE OF p SKIP LOCKED`;
    const ids = posts.map(p => p.id);
    const stops = await tx.$queryRaw<{ postId: string }[]>`
    SELECT "postId" FROM "StreamsStopped" WHERE "postId" = ANY(${ids}::text[]) AND "endedAt" IS NULL ORDER BY "postId" FOR UPDATE`;
    const streams = await tx.$queryRaw<{ postId: string }[]>`
    SELECT "postId" FROM "LiveStream" WHERE "channelId" = ${id} AND "postId" = ANY(${ids}::text[]) ORDER BY "postId" FOR UPDATE`;
    const [channel] = await tx.$queryRaw<{ goneAt: Date | null; unlinkedAt: Date | null }[]>`
    SELECT "goneAt", "unlinkedAt" FROM "CreatorChannel" WHERE id = ${id} FOR UPDATE SKIP LOCKED`;
    if (
      !channel ||
      streams.length !== posts.length ||
      streams.length !== (await tx.liveStream.count({ where: { channelId: id } }))
    )
      return;
    if (!channel.unlinkedAt) {
      if (!channel.goneAt || +channel.goneAt > +now - CHANNEL_GONE_MS) return;
      await tx.creatorPost.updateMany({ where: { id: { in: ids }, state: "live" }, data: { state: "ended" } });
      await tx.liveStream.updateMany({
        where: { channelId: id, endedAt: null },
        data: { endedAt: now, title: null, watching: null },
      });
      await tx.creatorChannel.update({ where: { id }, data: unlink(now) });
      return;
    }
    if (+channel.unlinkedAt > +now - CHANNEL_KEPT_MS || stops.length || posts.some(p => p.state === "locked")) return;
    if (await tx.creatorReport.count({ where: { postId: { in: ids }, reason: "child", closedAt: null } })) return;
    await tx.liveStream.updateMany({ where: { channelId: id }, data: { channelId: null, startedAt: null } });
    await tx.creatorChannel.delete({ where: { id } });
  });

/** The listing comes first. Upload numbers never repeat, so an abandoned folder cannot become current after this read. */
export async function abandoned(uploads: { id: string; round: number }[]) {
  const rows = uploads.map(({ id, round }) => ({ id, round, subject: clipIdOf(id, round) }));
  return prisma().$queryRaw<{ id: string; round: number }[]>`
    SELECT f.id, f.round FROM jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) AS f(id text, round int, subject text)
    LEFT JOIN "CreatorPost" p ON p.id = f.id LEFT JOIN "FanClip" c ON c."postId" = p.id
    WHERE (c."postId" IS NULL OR p.state = 'deleted' OR (
      (c.round <> f.round OR c."cameAt" IS NULL)
      AND NOT (p.state IN ('draft','sent_back','failed') AND f.round = c.uploads AND c.uploads > c.round)))
    AND NOT EXISTS (SELECT FROM "AiLook" a WHERE a.kind = 'fan_clip' AND a."thingId" = f.subject AND a.state = 'waiting')
    AND NOT EXISTS (SELECT FROM "ChildSafetyCase" k WHERE k.kind = 'fan_clip' AND k."subjectId" = f.subject
      AND k."notHarmAt" IS NULL AND (k."reportedAt" IS NULL OR k."settledAt" IS NULL))`;
}
