import type { Clock } from "../../lib/clock.ts";
import type { FileStore } from "../../lib/files/store.ts";
import { prisma } from "../../lib/server/db.ts";
import { Prisma } from "../../lib/server/generated/prisma/client.ts";
import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import { isOldEnough } from "../accounts/accounts.ts";
import { lockWords, MOVING } from "../childsafety/childsafety.ts";
import { chicagoDay, lastDone, LOOK_LASTS_MS, looksOn, recordAiCall, restLooks, settle, type AiHold, type NewAiCall } from "../record/record.ts";
import { hideReview } from "../reviews/reviews.ts";
import { hideTalk } from "../talks/talks.ts";
import type { Said } from "./levels.ts";
import type { Word } from "./ports.ts";
import type { Thing } from "./questions.ts";

// The rows that wait for a look, what may be sent of a post, and what an answer does to it (AI moderation spec, sections 2 to 5).
// Locks are taken in one order: accounts, the post, its `AiLook`, its flag. Money is counted in transactions of its own.

type Tx = Prisma.TransactionClient;
/** The posts that are looked at. The other kinds come with their own units, and nothing takes a row of theirs before that. */
const POSTS = ["review", "answer", "talk", "reply"] as const;
export type PostKind = (typeof POSTS)[number];
/** A row that one run has for now. `round` tells whether the post was changed since. */
export type Row = {
  kind: PostKind; thingId: string; personId: string; round: number; tries: number; said: string | null; scores: Prisma.JsonValue; aiCallId: string | null;
};
/** What a row keeps of an answer. `said` is the fingerprint of what was sent, or null when the same words must be looked at again. */
export type Kept = { said: string | null; scores: Said; aiCallId: string | null };

const MINUTE = 60_000, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
/** Longer than any look takes. A row whose Worker stopped is free again after it. */
const LEASE_MS = 2 * MINUTE;
/** A day, and an hour for the hourly job to come round. What waited longer closes as not looked at. */
const WAITS_MS = 25 * HOUR;
/** How long an answer, and a flag that was decided, are kept. */
const KEPT_MS = 90 * DAY;
/** How many posts of one person are looked at in a day. */
const A_DAY = 60;
const after = (now: Date, ms: number) => new Date(now.getTime() + ms), before = (now: Date, ms: number) => after(now, -ms);
/** The row as it was taken: not changed since, and not closed by another run. */
const still = ({ kind, thingId, round }: Row) => ({ kind, thingId, round, state: "waiting" });

/** Takes the row that has waited longest, for two minutes, and never one that another run has. `lateMs` keeps to those that late. */
export async function claim(now: Date, { personId = null, lateMs = 0 }: { personId?: string | null; lateMs?: number } = {}): Promise<Row | null> {
  const [row] = await prisma().$queryRaw<Row[]>`
    UPDATE "AiLook" SET "leaseUntil" = ${after(now, LEASE_MS)}::timestamptz WHERE ("kind", "thingId") = (
      SELECT "kind", "thingId" FROM "AiLook"
      WHERE "state" = 'waiting' AND "dueAt" <= ${before(now, lateMs)}::timestamptz AND "at" > ${before(now, WAITS_MS)}::timestamptz
        AND ("leaseUntil" IS NULL OR "leaseUntil" <= ${now}::timestamptz) AND "kind" = ANY(${[...POSTS]}::text[])
        AND (${personId}::text IS NULL OR "personId" = ${personId}::text)
      ORDER BY "dueAt" LIMIT 1 FOR UPDATE SKIP LOCKED)
    RETURNING "kind", "thingId", "personId", "round", "tries", "said", "scores", "aiCallId"`;
  return row ?? null;
}

const person = { select: { status: true, adultOn: true, countryCode: true, regionCode: true } } as const;
const game = { select: { name: true, ageRating: true, genres: true } } as const;
const own = { changedAt: true, hiddenAt: true, user: person } as const;
type Written = { hiddenAt: Date | null; user: Prisma.UserGetPayload<typeof person> };
type Post = Written & {
  wrote: string; changedAt: Date; game: Prisma.GameGetPayload<typeof game>;
  /** For a reply: its talk, and the reply that it is under. */
  talk?: Written & { title: string; body: string | null };
  under?: Written & { words: string } | null;
};

/** A post as it is now, with whoever wrote each part of what would be sent. */
async function postOf(db: Tx, kind: PostKind, id: string): Promise<Post | null> {
  if (kind === "review") {
    const row = await db.playerReview.findUnique({ where: { id }, select: { ...own, words: true, game } });
    return row && { ...row, wrote: row.words ?? "" };
  }
  if (kind === "answer") {
    const row = await db.reviewAnswer.findUnique({ where: { reviewId: id }, select: { ...own, words: true, review: { select: { game } } } });
    return row && { ...row, wrote: row.words, game: row.review.game };
  }
  if (kind === "talk") {
    const row = await db.talk.findUnique({ where: { id }, select: { ...own, title: true, body: true, game } });
    return row && { ...row, wrote: [row.title, row.body ?? ""].join("\n").trim() };
  }
  const row = await db.talkReply.findUnique({ where: { id }, select: { ...own, words: true,
    talk: { select: { title: true, body: true, hiddenAt: true, user: person, game } }, parent: { select: { words: true, hiddenAt: true, user: person } } } });
  return row && { ...row, wrote: row.words, game: row.talk.game, under: row.parent };
}

/** Takes the account a card will name before its post. One on its way out is left alone, as in `holdTold`: its purge takes the post first. */
const holdWriter = (tx: Tx, id: string) => tx.$queryRaw`SELECT id FROM "User" WHERE id = ${id} AND status = 'active' FOR KEY SHARE`;

/** Whether a person on staff left these same words up, or put them back. */
async function wasLeftUp(db: Tx, { kind, thingId: id }: Row, changedAt: Date) {
  for (const action of ["report.post.leave_up", "held.put_back"]) {
    const at = await lastDone(db, action, { kind, id });
    if (at && at >= changedAt) return true;
  }
  return false;
}

/**
 * What to send about a post, or null when nothing may be: it is gone, hidden or empty, a person left it up, or its writer left or
 * is below the lowest age where they live. A reply goes without the talk's or the other reply's words when that is true of those.
 */
export async function read(row: Row, clock: Clock): Promise<{ thing: Thing; changedAt: Date } | null> {
  const db = prisma(), post = await postOf(db, row.kind, row.thingId);
  const mayGo = ({ hiddenAt, user }: Written) => !hiddenAt && user.status === "active" && isOldEnough(user, clock);
  if (!post || !post.wrote.trim() || !mayGo(post) || await wasLeftUp(db, row, post.changedAt)) return null;
  const { wrote, changedAt, talk, under, game: { name, ageRating, genres } } = post, around = talk && mayGo(talk) ? talk : null;
  return { changedAt, thing: {
    kind: row.kind, wrote, game: { name, ages: ageRating ? ageRating.replace("age_", "") + " and up" : "", kinds: genres.map(genre => genre.replaceAll("_", " ")) },
    ...talk && { talk: { title: around?.title ?? "", answers: (under ? mayGo(under) && under.words : around?.body) || "" } },
  } };
}

/** Whether staff once decided that a post with just these words stays up. */
export const wereLeftUp = async (print: string) =>
  await prisma().aiFlag.count({ where: { said: print, decision: { in: ["left_up", "put_back"] } } }) > 0;

/** What was said of just these words before: on this row, or on another one in the last 30 days. */
export async function saidBefore({ said, scores, aiCallId }: Row, print: string, now: Date): Promise<Kept | null> {
  if (said === print) return { said, scores: scores as unknown as Said, aiCallId };
  const other = await prisma().aiLook.findFirst({ where: { said: print, doneAt: { gt: before(now, LOOK_LASTS_MS) } }, orderBy: { doneAt: "desc" },
    select: { scores: true, aiCallId: true } });
  // The fingerprint stays on the row whose look it was, so an answer can't be passed on for longer than that.
  return other && { said: null, scores: other.scores as unknown as Said, aiCallId: other.aiCallId };
}

/** Counts one of this person's looks for the day, and says whether there was one left. */
export async function mayLookAt(personId: string, clock: Clock) {
  const { day } = chicagoDay(new Date(clock.epochMs()));
  return (await createRateLimiter(prisma(), clock).hit(`api:look:${day}:${personId}`, { max: A_DAY, windowMs: DAY })).allowed;
}

/** Leaves a look for the next day. Staff get one card a day about whoever posted that much. */
export const putOff = (row: Row, now: Date) => prisma().$transaction(async tx => {
  const { from, to } = chicagoDay(now), { personId } = row, card = { kind: "person", thingId: personId };
  await holdWriter(tx, personId);
  await tx.aiLook.updateMany({ where: still(row), data: { dueAt: to, leaseUntil: null } });
  if (!await tx.aiFlag.count({ where: { ...card, at: { gte: from } } }))
    await tx.aiFlag.createMany({ skipDuplicates: true, data: { ...card, personId, reason: "flood", wouldHide: false, at: now } });
});

/** Tries a look again in an hour. */
export const later = (row: Row, now: Date) =>
  prisma().aiLook.updateMany({ where: still(row), data: { tries: { increment: 1 }, dueAt: after(now, HOUR), leaseUntil: null } });

/** Stops every look until a person ends that, and lets go of this one. */
export const rest = (row: Row, why: "money" | "key", now: Date) => prisma().$transaction(async tx => {
  await restLooks(tx, why, now);
  await tx.aiLook.updateMany({ where: still(row), data: { leaseUntil: null } });
});

/** Ends a look that found nothing to act on. */
export const close = (row: Row, state: "done" | "gave_up" | "skipped", now: Date) =>
  prisma().aiLook.updateMany({ where: still(row), data: { state, doneAt: now, leaseUntil: null } });

/** Counts a call, and keeps its answer on the row until it is acted on, so a Worker that stops between the two asks nothing twice. */
export const count = (row: Row, hold: AiHold | null, call: NewAiCall, answer?: Pick<Kept, "said" | "scores">) => prisma().$transaction(async tx => {
  const aiCallId = hold ? await settle(tx, hold, call) : await recordAiCall(tx, call);
  if (answer) await tx.aiLook.updateMany({ where: still(row), data: { ...answer, aiCallId } });
  return aiCallId;
});

/** Undoes all that its transaction did. The row still waits then, and is read again. */
class Undone extends Error {}
const TABLE: Record<PostKind, Prisma.Sql> = {
  review: Prisma.sql`"PlayerReview"`, answer: Prisma.sql`"PlayerReview"`, talk: Prisma.sql`"Talk"`, reply: Prisma.sql`"TalkReply"`,
};

/**
 * Does what an answer asks for, once it holds every lock, and only when the post is as it was read. An edit, a deletion or a
 * person's decision always wins. What isn't fine gets a card for staff and stays up. Only possible harm to a child is hidden: its
 * words go to the Owner's room, whose alone it is, so it gets no card and its writer isn't told.
 */
export async function finish(row: Row, files: FileStore, answer: { changedAt: Date; print: string; word: Word; kept: Kept }, at: Date): Promise<void> {
  const { kind, thingId, personId } = row, { changedAt, print, word, kept } = answer, harm = word.say === "owner";
  try {
    await prisma().$transaction(async tx => {
      if (!harm) await holdWriter(tx, personId);
      else if (kind === "review" || kind === "answer") await hideReview(tx, kind, thingId, changedAt, "other", at, true);
      else await hideTalk(tx, kind === "talk" ? { talkId: thingId } : { replyId: thingId }, changedAt, "other", at, true);
      await tx.$queryRaw(Prisma.sql`SELECT id FROM ${TABLE[kind]} WHERE id = ${thingId} FOR UPDATE`);
      const post = await postOf(tx, kind, thingId), leftUp = await wasLeftUp(tx, row, changedAt);
      const { count } = await tx.aiLook.updateMany({ where: still(row), data: { ...kept, state: "done", doneAt: at, leaseUntil: null } });
      // The hide above came before anyone could know these, so it goes too.
      if (!count || leftUp && harm || !(await looksOn(tx)).looks) throw new Undone();
      if (!post || post.changedAt.getTime() !== changedAt.getTime() || leftUp) return;
      const { aiCallId } = kept;
      if (word.say === "owner") return lockWords(tx, files, { kind, id: thingId, words: post.wrote, sentAt: changedAt, writerId: personId, aiCallId }, at);
      if ("reason" in word && !post.hiddenAt) await tx.aiFlag.createMany({ skipDuplicates: true,
        data: { kind, thingId, personId, aiCallId, reason: word.reason, wouldHide: word.say === "bad", said: print, at } });
    }, MOVING);
  } catch (problem) {
    if (!(problem instanceof Undone)) throw problem;
  }
}

/** Closes what waited too long. Nobody looked at it. */
export const closeOld = (now: Date) => prisma().aiLook.updateMany({
  where: { state: "waiting", kind: { in: [...POSTS] }, at: { lte: before(now, WAITS_MS) }, OR: [{ leaseUntil: null }, { leaseUntil: { lte: now } }] },
  data: { state: "gave_up", doneAt: now, leaseUntil: null } });

/** Deletes what is past its 90 days, and closes the cards of posts that are gone. */
export async function tidy(now: Date) {
  const old = { lt: before(now, KEPT_MS) };
  await prisma().aiLook.deleteMany({ where: { doneAt: old } });
  await prisma().aiFlag.deleteMany({ where: { decidedAt: old } });
  await prisma().$executeRaw`
    UPDATE "AiFlag" flag SET "decision" = 'changed', "decidedAt" = ${now}::timestamptz WHERE "decidedAt" IS NULL AND (
      "kind" = 'review' AND NOT EXISTS (SELECT 1 FROM "PlayerReview" post WHERE post."id" = flag."thingId")
      OR "kind" = 'answer' AND NOT EXISTS (SELECT 1 FROM "ReviewAnswer" post WHERE post."reviewId" = flag."thingId")
      OR "kind" = 'talk' AND NOT EXISTS (SELECT 1 FROM "Talk" post WHERE post."id" = flag."thingId")
      OR "kind" = 'reply' AND NOT EXISTS (SELECT 1 FROM "TalkReply" post WHERE post."id" = flag."thingId"))`;
}
