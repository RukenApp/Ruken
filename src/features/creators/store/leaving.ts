import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { lookGoesOn } from "../../record/record.ts";
import { clipIdOf } from "../states.ts";
import type { LockPost } from "./posts.ts";

export const unlink = (unlinkedAt: Date) => ({ unlinkedAt, goneAt: null, askedAt: null, answer: null });

/**
 * The purge has the person. Hold their posts before their page and before checking the looks. A claim skips a held
 * look. A lease or a saved harm answer that got there first keeps everything until the next purge.
 */
export async function closeCreator(tx: Prisma.TransactionClient, userId: string, now: Date, lock: LockPost): Promise<string[] | "waits"> {
  await tx.$queryRaw`SELECT id FROM "CreatorPost" WHERE "creatorUserId" = ${userId} ORDER BY id FOR NO KEY UPDATE`;
  await tx.$queryRaw`SELECT "thingId" FROM "AiLook" WHERE "personId" = ${userId} AND kind = 'fan_clip' AND state = 'waiting' ORDER BY "thingId" FOR UPDATE`;
  if (await lookGoesOn(tx, userId, now)) return "waits";

  const own = { creatorUserId: userId };
  const reported = await tx.creatorPost.findMany({
    where: { ...own, state: { notIn: ["locked", "deleted"] }, reports: { some: { reason: "child", closedAt: null } } },
    select: { id: true }, orderBy: { id: "asc" },
  });
  for (const { id } of reported) await lock(tx, id, now);

  // Read again after locking. Include previously deleted clips so a failed file deletion is retried.
  const rows = await tx.creatorPost.findMany({ where: own, select: { id: true, kind: true, state: true, clip: { select: { uploads: true } } } });
  const locked = rows.filter(p => p.state === "locked").map(p => ({ postId: p.id, at: now }));
  if (locked.length) await tx.lockedPostDeleted.createMany({ data: locked, skipDuplicates: true });
  const clips = rows.filter(p => p.kind === "clip" && p.state !== "locked").map(p => p.id);
  const streams = rows.filter(p => p.kind === "stream").map(p => p.id);
  if (clips.length) {
    await tx.creatorPost.updateMany({ where: { id: { in: clips }, state: { not: "deleted" } }, data: { state: "deleted" } });
    await tx.fanClip.updateMany({ where: { postId: { in: clips } }, data: { says: null } });
    await tx.creatorReport.updateMany({ where: { postId: { in: clips }, closedAt: null }, data: { closedAt: now, closedAs: "gone" } });
  }
  if (streams.length) {
    await tx.creatorPost.updateMany({ where: { ...own, state: "live" }, data: { state: "ended" } });
    await tx.liveStream.updateMany({ where: { postId: { in: streams }, endedAt: null }, data: { endedAt: now } });
    await tx.liveStream.updateMany({ where: { postId: { in: streams } }, data: { title: null, watching: null } });
  }
  await tx.aiLook.updateMany({ where: { personId: userId, kind: "fan_clip", state: "waiting" },
    data: { state: "skipped", doneAt: now, leaseUntil: null } });
  await tx.postDay.deleteMany({ where: { postId: { in: rows.filter(p => p.state !== "locked").map(p => p.id) } } });
  await tx.creatorChannel.updateMany({ where: { userId, unlinkedAt: null }, data: unlink(now) });
  await tx.channelAsk.deleteMany({ where: { userId } });
  await tx.creatorMark.deleteMany({ where: { userId } });
  await tx.creatorNotice.deleteMany({ where: { userId } });
  await tx.creatorReport.updateMany({ where: { userId, closedAt: null }, data: { note: null } });
  await tx.creatorReport.deleteMany({ where: { userId, closedAt: { not: null } } });
  // Even a deleted post may have a case for an earlier upload. Its stills wait for that case.
  const cases = await tx.childSafetyCase.findMany({ where: { uploaderId: userId, kind: "fan_clip", notHarmAt: null,
    OR: [{ reportedAt: null }, { settledAt: null }] }, select: { subjectId: true } });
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
