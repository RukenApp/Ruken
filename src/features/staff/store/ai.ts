import type { Clock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import type { Finding } from "../../../lib/server/picture-check.ts";
import { createRateLimiter } from "../../../lib/server/rate-limit.ts";
import type { Decider, HiddenResult } from "../../actions/actions.ts";
import { DECISION_MS, type createChecks } from "../../checks/checks.ts";
import { appendRecord, recordAiCall, tell } from "../../record/record.ts";
import { decideHiddenReview, hideReview, whoseReviews } from "../../reviews/reviews.ts";
import { decideHiddenTalk, hideTalk, whosePosts } from "../../talks/talks.ts";
import { hidesFor, turnsDownFor } from "../finding.ts";
import type { PostKind } from "../views.ts";
import { hiddenIds, type OpenCase } from "./reads.ts";

type Tx = Prisma.TransactionClient;

/** Whether something staff can turn off is on. No row means nobody ever turned it off. */
export const isOn = async (name: "ai_game_check" | "ai_auto_hide" | "ai_send_back", db: Tx = prisma()) =>
  !(await db.staffSwitch.findUnique({ where: { name }, select: { off: true } }))?.off;

const isReview = (kind: PostKind): kind is "review" | "answer" => kind === "review" || kind === "answer";
const talkOf = (kind: PostKind, id: string) => kind === "talk" ? { talkId: id } : { replyId: id };

const TURN = "api:staff-ai";
/**
 * Does the staff AI's work, unless a run is at it already: then null. A run that broke off is forgotten after 15 minutes. It is
 * a row, as Hyperdrive takes the connection back between transactions and a lock in Postgres would go with it.
 */
export async function inTurn<T>(clock: Clock, work: () => Promise<T>): Promise<T | null> {
  if (!(await createRateLimiter(prisma(), clock).hit(TURN, { max: 1, windowMs: 15 * 60_000 })).allowed) return null;
  try {
    return await work();
  } finally {
    await prisma().rateLimit.deleteMany({ where: { key: TURN } });
  }
}

/** Keeps that the AI was asked about one case and gave no answer we could use. */
export const keepNoAnswer = ({ purpose, kind, id }: Pick<OpenCase, "purpose" | "kind" | "id">, adapter: string, at: Date) =>
  prisma().$transaction(tx => recordAiCall(tx, { at, port: "decisions", adapter, purpose, subjectKind: kind, subjectId: id, costMicros: 0 }));

/**
 * Keeps what the AI answered about one case, with its line. What it was asked is not kept. A reported post it is sure is bad is
 * then hidden until a person looks, and a game that is an obvious no goes back to its maker. Either is a step of its own, so
 * the call and its cost stay when it goes wrong, and the case waits for a person. Answers whether it did one.
 */
export async function keepFinding({ purpose, kind, id, since }: Pick<OpenCase, "purpose" | "kind" | "id" | "since">, adapter: string, found: Finding, at: Date,
  { turnDown }: Pick<ReturnType<typeof createChecks>, "turnDown">): Promise<boolean> {
  const { verdict, sure, saw, costMicros } = found, about = { subjectKind: kind, subjectId: id };
  const aiCallId = await prisma().$transaction(async tx => {
    const callId = await recordAiCall(tx, { at, port: "decisions", adapter, purpose, ...about, verdict, sure, costMicros, answer: saw || undefined });
    await appendRecord(tx, { actor: "ai", at, action: "ai.decide", room: purpose === "game" ? "games" : "reports", ...about, aiCallId: callId });
    return callId;
  });
  const no = turnsDownFor(purpose, found);
  // A decision can wait for the ones on a whole decision day, as a person's does.
  if (no) return prisma().$transaction(async tx => await isOn("ai_send_back", tx) && turnDown(tx, id, at, no, aiCallId), { timeout: DECISION_MS });
  const reason = hidesFor(purpose, found), post = kind as PostKind;
  return !!reason && await prisma().$transaction(async tx => {
    if (!await isOn("ai_auto_hide", tx)) return false;
    const userId = isReview(post) ? await hideReview(tx, post, id, since, reason, at) : await hideTalk(tx, talkOf(post, id), since, reason, at);
    if (!userId) return false;
    await tx.heldPost.create({ data: { kind: post, postId: id, aiCallId, hiddenAt: at } });
    await appendRecord(tx, { actor: "system", at, action: "post.hide", room: "held", ...about, aiCallId, detail: { reason } });
    await tell(tx, { userId, kind: "post_hidden", reason, at });
    return true;
  });
}

/** The most hidden posts one look at Held shows. */
const MOST_HIDDEN = 100;
const hidden = { hiddenAt: true, hiddenById: true, user: { select: { name: true } } } as const, written = { ...hidden, words: true } as const;
const on = { select: { name: true } } as const;

/** The posts the AI hid and nobody has decided, the longest wait first, each with everyone it is about. One its writer has deleted since is left out. */
export async function hiddenPosts() {
  const rows = await prisma().heldPost.findMany({ where: { id: { in: (await hiddenIds(MOST_HIDDEN)).map(({ id }) => id) } }, orderBy: [{ hiddenAt: "asc" }, { id: "asc" }],
    select: { id: true, kind: true, postId: true, aiCallId: true, hiddenAt: true } });
  const ids = (...kinds: PostKind[]) => ({ id: { in: rows.filter(({ kind }) => kinds.includes(kind)).map(({ postId }) => postId) } });
  const reviews = await prisma().playerReview.findMany({ where: ids("review", "answer"), select: { id: true, ...written, game: on, answer: { select: written } } });
  const talks = await prisma().talk.findMany({ where: ids("talk"), select: { id: true, ...hidden, title: true, body: true, game: on } });
  const replies = await prisma().talkReply.findMany({ where: ids("reply"), select: { id: true, ...written, talk: { select: { game: on } } } });
  const posts = rows.map(({ kind, postId: id }) => ({ kind, id }));
  const whose = new Map([...await whoseReviews(posts.flatMap(({ kind, id }) => isReview(kind) ? [{ kind, id }] : [])),
    ...await whosePosts(posts.flatMap(({ kind, id }) => isReview(kind) ? [] : [{ kind, id }]))]);
  return rows.flatMap(({ kind, postId, ...row }) => {
    const review = reviews.find(({ id }) => id === postId), talk = talks.find(({ id }) => id === postId), reply = replies.find(({ id }) => id === postId);
    const post = kind === "review" ? review : kind === "answer" ? review?.answer && { ...review.answer, game: review.game }
      : kind === "talk" ? talk && { ...talk, words: talk.body } : reply && { ...reply, game: reply.talk.game };
    const people = whose.get(kind + " " + postId);
    // Each is read on its own, so one deleted or decided in between is left out here.
    return people && post?.hiddenAt && !post.hiddenById
      ? [{ ...row, kind, whose: people, name: post.user.name, game: post.game.name, title: kind === "talk" ? talk!.title : null, words: post.words }] : [];
  });
}

/** A person's decision on a post the AI hid. It is the only way to put one back, and only while its row here is open. */
export const decideHidden = (id: string, by: Decider, keep: boolean, at: Date) => prisma().$transaction(async (tx): Promise<HiddenResult> => {
  await tx.$queryRaw`SELECT id FROM "HeldPost" WHERE id = ${id} FOR UPDATE`;
  const row = await tx.heldPost.findUnique({ where: { id }, select: { kind: true, postId: true, decidedAt: true } });
  if (!row || row.decidedAt) return "gone";
  const { kind, postId } = row;
  const result = isReview(kind) ? await decideHiddenReview(tx, by, kind, postId, keep, at) : await decideHiddenTalk(tx, by, talkOf(kind, postId), keep, at);
  if (typeof result === "string") return result;
  await tx.heldPost.update({ where: { id }, data: { decision: keep ? "kept_hidden" : "put_back", decidedAt: at, decidedById: by.actorId } });
  if (!keep) await tell(tx, { userId: result.writer, kind: "post_back", at });
  return result;
});
