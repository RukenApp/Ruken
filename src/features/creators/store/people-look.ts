import { prisma } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { decided, type Decider } from "../../actions/actions.ts";
import { appendRecord } from "../../record/record.ts";
import { clipIdOf, type PERSON_WHY } from "../states.ts";
import { tellCreator } from "./notices.ts";
import { postForCase } from "./posts.ts";

type Tx = Prisma.TransactionClient;
type Post = NonNullable<Awaited<ReturnType<typeof postForCase>>>;
type Reason = (typeof PERSON_WHY)[number];

/** A flag is about one upload. Never show a replacement or a post that left waiting. */
export function heldClips() {
  return prisma().$queryRaw<
    { id: string; at: Date; creator: string; name: string; game: string; caption: string | null; video: string }[]
  >`
    SELECT f.id, f.at, u.id AS creator, u.name, g.name AS game, c.says AS caption,
      '/media/fan/' || p.id || '/' || c.round || '/' || c.sizes[1] || '.mp4' AS video
    FROM "AiFlag" f JOIN "CreatorPost" p ON p.id = split_part(f."thingId", '.', 1) AND p.state = 'waiting'
    JOIN "FanClip" c ON c."postId" = p.id AND f."thingId" = p.id || '.' || c.round
    JOIN "User" u ON u.id = p."creatorUserId" AND f."personId" = u.id AND u.status = 'active' JOIN "Game" g ON g.id = p."gameId"
    WHERE f.kind = 'fan_clip' AND f."decidedAt" IS NULL AND c.sizes[1] IS NOT NULL
    ORDER BY f.at, f.id`;
}

/** Both callers hold the post and have checked the decision and the staff member. */
async function showClip(tx: Tx, post: Post, state: "waiting" | "sent_back", round: number, at: Date) {
  await tx.creatorPost.update({
    where: { id: post.id, state, clip: { round } },
    data: { state: "shown", why: null, shownAt: at },
  });
  await tellCreator(tx, post.creatorUserId, { kind: "shown", postId: post.id, gameId: post.gameId }, at);
}

export async function allowSentBack(tx: Tx, subjectId: string, at: Date) {
  const post = await postForCase(tx, subjectId.split(".")[0]!);
  if (post?.state !== "sent_back" || !post.clip?.encodedAt || clipIdOf(post.id, post.clip.round) !== subjectId)
    throw new Error("The appealed clip changed");
  await showClip(tx, post, "sent_back", post.clip.round, at);
}

const WAIT = 3 * 24 * 60 * 60 * 1000;
type Answer = { by: Decider; why: Reason | null } | { by: null; why: "unsure" };

export function answerHeldClip(id: string, { by, why }: Answer, at: Date) {
  return prisma().$transaction(async (tx): Promise<"gone" | "own" | "done"> => {
    const flag = await tx.aiFlag.findFirst({ where: { id, kind: "fan_clip", decidedAt: null } });
    if (!flag || (!by && flag.at.getTime() + WAIT > at.getTime())) return "gone";
    if (by?.actorId === flag.personId) return "own";
    const press = by && (await decided(tx, by, { writer: flag.personId, reporters: [] }));
    if (by && !press) return "own";
    const post = await postForCase(tx, flag.thingId.split(".")[0]!);
    const current =
      post?.state === "waiting" &&
      post.creatorUserId === flag.personId &&
      post.clip?.encodedAt &&
      clipIdOf(post.id, post.clip.round) === flag.thingId;
    const { count } = await tx.aiFlag.updateMany({
      where: { id, decidedAt: null },
      data: {
        decision: !current ? "gone" : why ? "sent_back" : "shown",
        decidedAt: at,
        decidedById: current ? press?.actorId : null,
      },
    });
    if (!count || !current || !post?.clip) return "gone";
    const postId = post.id,
      round = post.clip.round;
    if (why) {
      await tx.creatorPost.update({
        where: { id: postId, state: "waiting", clip: { round } },
        data: { state: "sent_back", why },
      });
      await tellCreator(tx, post.creatorUserId, { kind: "sent_back", why, postId, gameId: post.gameId }, at);
    } else await showClip(tx, post, "waiting", round, at);
    if (press)
      await appendRecord(tx, {
        actor: "person",
        ...press,
        at,
        room: "held",
        subjectKind: "fan_clip",
        subjectId: postId,
        action: why ? "held.keep_out" : "held.show",
        why: why ?? undefined,
      });
    return "done";
  });
}

/** The deadline starts when the AI asks. It survives a switch closing. */
export async function expireHeldClips(now: Date) {
  const due = await prisma().aiFlag.findMany({
    where: { kind: "fan_clip", decidedAt: null, at: { lte: new Date(now.getTime() - WAIT) } },
    orderBy: { at: "asc" },
    select: { id: true },
    take: 100,
  });
  for (const { id } of due) await answerHeldClip(id, { by: null, why: "unsure" }, now);
}
