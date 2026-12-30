import { systemClock, type Clock } from "../../lib/clock.ts";
import type { FileStore } from "../../lib/files/store.ts";
import { decided, type Decider } from "../actions/actions.ts";
import {
  afterLock,
  clipIdOf,
  fromLock,
  originalOf,
  postForCase,
  toLock,
  type ClipType,
  type LockPost,
  type RestOfLook,
} from "../creators/creators.ts";
import { appendRecord, type Press } from "../record/record.ts";
import type { AiLock } from "./ports.ts";
import {
  closeCase,
  closeWords,
  creatorCase,
  creatorRead,
  creatorTransaction,
  openCase,
  reportCase,
} from "./repository.ts";

type Tx = Parameters<LockPost>[0];
type Post = NonNullable<Awaited<ReturnType<typeof postForCase>>>;
type Source = { by: "ai"; aiCallId: string | null } | { by: "system" } | { by: "person"; press: Press };

/** The post is held. No store work here: deletion must answer just as it does for any other clip. */
async function lock(tx: Tx, post: Post, source: Source, at: Date) {
  const { id, clip, stream, creatorUserId: uploaderId } = post;
  const subjectId = clip ? clipIdOf(id, clip.round) : id;
  const key = clip ? originalOf(id, clip.round, clip.type as ClipType) : `words/stream/${id}.txt`;
  const aiCallId = source.by === "ai" ? source.aiCallId : null;
  const answers = stream
    ? [
        stream.place,
        stream.channel?.name,
        stream.channel?.placeUserId,
        stream.startedAt?.toISOString(),
        stream.seenAt.toISOString(),
        (stream.endedAt ?? at).toISOString(),
      ]
        .filter(Boolean)
        .join("\n")
    : null;
  await toLock(tx, post, at);
  const caseId = await openCase(tx, {
    kind: clip ? "fan_clip" : "words",
    subjectId,
    key,
    sentAt: post.sentAt ?? post.shownAt,
    why: null,
    aiCallId,
    wasUp: post.state === "shown" || post.state === "live",
    uploaderId,
    lockedAt: at,
    lockedById: source.by === "person" ? source.press.actorId : source.by,
    post: { game: post.game.name, address: "/c/" + id, answers },
  });
  const actor = source.by === "person" ? { actor: "person" as const, ...source.press } : { actor: source.by };
  await appendRecord(tx, {
    ...actor,
    at,
    action: "child_safety.lock",
    room: source.by === "person" ? "reports" : "child_safety",
    subjectKind: clip ? "fan_clip" : "stream",
    subjectId,
    ...(aiCallId && { aiCallId }),
    detail: { case: caseId },
  });
  return caseId;
}

/** A late warning about a replaced or deleted upload goes to lockTaken instead. */
export function lockFanClip(subjectId: string, uploaderId: string, { aiCallId }: AiLock, at: Date) {
  return creatorTransaction(async (tx): Promise<{ result: "done"; caseId: string } | { result: "gone" }> => {
    const post = await postForCase(tx, subjectId.split(".")[0]!);
    if (
      !post?.clip ||
      post.creatorUserId !== uploaderId ||
      clipIdOf(post.id, post.clip.round) !== subjectId ||
      (post.state !== "waiting" && post.state !== "failed")
    )
      return { result: "gone" };
    return { result: "done", caseId: await lock(tx, post, { by: "ai", aiCallId }, at) };
  });
}

/** The purge and delete both open the case under the post lock. */
export async function lockReported(tx: Tx, postId: string, at: Date) {
  const post = await postForCase(tx, postId);
  if (!post || post.state === "locked" || post.state === "deleted") return;
  if (!post.reports.some(one => one.reason === "child")) throw new Error("Missing open child report");
  return lock(tx, post, { by: "system" }, at);
}

/** A staff press must name the upload they saw and an open report. The owner can act directly. */
export function lockCreatorPost(
  id: string,
  round: number | null,
  by: Decider,
  postLockSince: string | null,
  clock: Clock = systemClock,
  requireReport = false,
) {
  return creatorTransaction(
    async (tx): Promise<{ result: "done"; caseId: string } | { result: "off" | "gone" | "own" }> => {
      if (by.job !== "owner" && !postLockSince) return { result: "off" };
      const post = await postForCase(tx, id);
      if (!post || (post.kind === "clip" && !post.clip) || (post.clip?.round ?? null) !== round)
        return { result: "gone" };
      if (
        !["shown", "sent_back", "taken_down", "live", "ended"].includes(post.state) ||
        ((requireReport || by.job !== "owner") && !post.reports.length)
      )
        return { result: "gone" };
      const press = await decided(tx, by, {
        writer: post.creatorUserId,
        maker: post.game.makerUserId,
        reporters: post.reports.map(one => one.userId),
      });
      if (!press) return { result: "own" };
      return { result: "done", caseId: await lock(tx, post, { by: "person", press }, new Date(clock.epochMs())) };
    },
  );
}

export type Rest = (scores: unknown) => RestOfLook;
type Result = "gone" | "changed" | "off" | "already" | "again" | "kept" | "back" | { encode: string };

async function restOf(tx: Tx, post: Post, thingId: string, rest: Rest): Promise<RestOfLook> {
  if (post.clip && !post.deletedWhileLocked && !post.shownAt && !post.why) {
    const look = await tx.aiLook.findUnique({
      where: { kind_thingId: { kind: "fan_clip", thingId } },
      select: { scores: true },
    });
    return rest(look?.scores);
  }
  return { to: "sent_back", why: "unsure" };
}

/** The confirmation and the press use the same rule. The press checks for deletion again. */
export function fanDestination(id: string, rest: Rest) {
  return creatorRead(async tx => {
    const about = await creatorCase(tx, id, false);
    if (!about?.post) return "deleted" as const;
    const { post, found } = about;
    const answer = await restOf(tx, post, found.subjectId, rest);
    return afterLock({ ...post, gone: !!post.deletedWhileLocked }, answer.to);
  });
}

export function restorePost(id: string, gone: boolean, by: Decider, files: FileStore, rest: Rest, at: Date) {
  return creatorTransaction(async (tx): Promise<Result> => {
    const about = await creatorCase(tx, id);
    if (!about || about.found.reportedAt || about.found.notHarmAt) return "gone";
    const { found, post } = about;
    if (!(await by.still(tx))) return "off";
    const back = !!post && !post.deletedWhileLocked;
    if (gone === back || (post && post.state !== "locked")) return "changed";
    if (found.kind === "words") {
      // The stream has only one version. A late report of it stands across later cases.
      if (await tx.childSafetyCase.count({ where: { key: found.key, reportedAt: { not: null } } })) return "already";
      if (!found.settledAt || !(await closeWords(tx, id, by, at, back))) return "gone";
    } else {
      const closed = await closeCase(tx, id, files, by, at, back);
      if (!closed) return "gone";
      if (typeof closed === "string") return closed;
    }
    if (!post) return "kept";
    await fromLock(tx, post, await restOf(tx, post, found.subjectId, rest), at);
    return !back ? "kept" : post.clip ? { encode: found.key } : "back";
  });
}

/** A late report keeps its own copy. It never locks a replacement in the same post. */
export function reportCreatorCase(id: string, number: string, by: Decider, at: Date) {
  return creatorTransaction(async (tx): Promise<"done" | "gone" | "off"> => {
    const about = await creatorCase(tx, id);
    if (!about) return "gone";
    if (!(await by.still(tx))) return "off";
    const found = await reportCase(tx, id, number, by, at);
    if (!found) return "gone";
    if (found.late && about.post && about.post.state !== "locked") await toLock(tx, about.post, at);
    return "done";
  });
}
