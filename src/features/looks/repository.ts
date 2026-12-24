import { systemClock, type Clock } from "../../lib/clock.ts";
import type { FileStore } from "../../lib/files/store.ts";
import { prisma } from "../../lib/server/db.ts";
import { Prisma } from "../../lib/server/generated/prisma/client.ts";
import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { isOldEnough } from "../accounts/accounts.ts";
import type { Decider } from "../actions/actions.ts";
import { closeWords, holdPage, keepWords, lockedPost, lockWords, reportCase, wasNotHarm } from "../childsafety/childsafety.ts";
import { appendRecord, cameTo, chicagoDay, lastCalls, lastDone, lockAiLimit, looksOn, newestCall, otherSince, recordAiCall, restLooks, settle, type AiHold, type FreeAiCall } from "../record/record.ts";
import { hideReview, undoHidden } from "../reviews/reviews.ts";
import { hideTalk, undoHiddenPost } from "../talks/talks.ts";
import type { Said } from "./levels.ts";
import type { Back, Word } from "./ports.ts";
import type { Thing } from "./questions.ts";

// The rows that wait for a look, what may be sent of a post, and what an answer does to it (AI moderation spec, sections 2 to 5).
// Locks are taken in one order: accounts, the writer's page, the post, its `AiLook`, its flag. Money is counted in transactions of
// its own, and no file is read or written while anything is locked.

type Tx = Prisma.TransactionClient;
/** The posts that are looked at. The other kinds come with their own units, and nothing takes a row of theirs before that. */
const POSTS = ["review", "answer", "talk", "reply"] as const;
export type PostKind = (typeof POSTS)[number];
/** A row that one run has for now. `round` tells whether the post was changed since. */
export type Row = {
  kind: PostKind; thingId: string; personId: string; round: number; at: Date;
  /** How often it was taken, this time too. */
  tries: number;
  said: string | null; scores: Scores | null; aiCallId: string | null;
};
/**
 * Which words an answer is about. `print` is the fingerprint of all that was sent, and `words` that of what the member wrote alone.
 * Harm to a child goes by `words`: it is the same harm when the same words are saved again, or when something around them changes.
 */
type About = { print: string; words: string };
/** An answer as a row has it. `harm` is there while possible harm to a child waits to be acted on, and never after. After an edit it can be about older words, which `heldHarm` tells. */
type Scores = Said & { harm?: About };
/** What a row keeps of an answer. `said` is the fingerprint of what was sent, or null when the same words must be looked at again. */
export type Kept = { said: string | null; scores: Scores; aiCallId: string | null };
/** Whether a row waits with an answer of possible harm to a child. It is true or false for a row with no answer too. */
const HARM = Prisma.sql`("scores" -> 'harm') IS NOT NULL`;

const HOUR = 3600_000, DAY = 24 * HOUR;
/** A day, and an hour for the hourly job to come round. What waited longer with no answer closes as not looked at. */
const WAITS_MS = 25 * HOUR;
/** The same words need no second look for this long after the call about them. */
const LASTS_MS = 30 * DAY;
/** How long an answer, and a flag that was decided, are kept. */
const KEPT_MS = 90 * DAY;
/** How many posts of one person get a paid look in a day. No ordinary day comes near it, so what is past it is a flood. */
const A_DAY = { max: 200, windowMs: DAY };
/** What a paid look and a free one are called in the AI's calls. */
export const PAID = "look", FREE = "look_free";
/** The answers of a checker that is broken, or that changed, and of one that turns us away. */
const FAILED = ["later", "refused", "unread", "mistake"], SHUT = ["key", "money"], IN_A_ROW = 5, REST_MS = 10 * 60_000;
const after = (now: Date, ms: number) => new Date(now.getTime() + ms), before = (now: Date, ms: number) => after(now, -ms);
/** The row as it was taken: not changed since, and not closed by another run. */
const still = ({ kind, thingId, round }: { kind: string; thingId: string; round: number }) => ({ kind, thingId, round, state: "waiting" });

/**
 * Takes the row that has waited longest, and never one that another run has. `lateMs` keeps to those that late. It is taken for two
 * minutes, which is longer than a look, and for twice as long each time after, so one that always goes wrong comes round less and
 * less. One that may hold an answer is never too old. One that holds possible harm to a child is free again for each hourly job, and
 * `harmOnly` takes no other.
 */
export async function claim(now: Date, { personId = null, lateMs = 0, harmOnly = false }: { personId?: string | null; lateMs?: number; harmOnly?: boolean } = {}): Promise<Row | null> {
  const [row] = await prisma().$queryRaw<Row[]>(Prisma.sql`
    UPDATE "AiLook" SET "tries" = "tries" + 1,
      "leaseUntil" = ${now}::timestamptz + make_interval(mins => least((2 ^ least("tries" + 1, 10))::int, CASE WHEN ${HARM} THEN 50 ELSE 1024 END))
    WHERE ("kind", "thingId") = (
      SELECT "kind", "thingId" FROM "AiLook"
      WHERE "state" = 'waiting' AND "dueAt" <= ${before(now, lateMs)}::timestamptz AND ("at" > ${before(now, WAITS_MS)}::timestamptz OR "said" IS NOT NULL OR ${HARM})
        AND (${HARM} OR NOT ${harmOnly}::boolean) AND ("leaseUntil" IS NULL OR "leaseUntil" <= ${now}::timestamptz) AND "kind" = ANY(${[...POSTS]}::text[])
        AND (${personId}::text IS NULL OR "personId" = ${personId}::text)
      ORDER BY "dueAt" LIMIT 1 FOR UPDATE SKIP LOCKED)
    RETURNING "kind", "thingId", "personId", "round", "at", "tries", "said", "scores", "aiCallId"`);
  return row ?? null;
}
/** Whether a row waited so long that nobody is asked about it any more. */
export const isOld = ({ at }: Row, now: Date) => at <= before(now, WAITS_MS);

const person = { select: { status: true, adultOn: true, countryCode: true, regionCode: true } } as const;
const game = { select: { name: true, ageRating: true, genres: true, maker: person } } as const;
const own = { changedAt: true, hiddenAt: true, hiddenById: true, user: person } as const;
type Written = { hiddenAt: Date | null; user: Prisma.UserGetPayload<typeof person> };
type Post = Written & {
  wrote: string; changedAt: Date; hiddenById: string | null; game: Prisma.GameGetPayload<typeof game>;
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

/** Takes the writer's account before their post. One on its way out is left alone, as in `holdTold`: its purge takes the post first. */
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
 * is below the lowest age where they live. A reply goes without the talk's or the other reply's words when that is true of those,
 * and a game's name stays out when its maker is too young.
 */
export async function read(row: Row, clock: Clock): Promise<{ thing: Thing; wrote: string; changedAt: Date } | null> {
  const db = prisma(), post = await postOf(db, row.kind, row.thingId);
  const mayGo = ({ hiddenAt, user }: Written) => !hiddenAt && user.status === "active" && isOldEnough(user, clock);
  if (!post || !post.wrote.trim() || !mayGo(post) || await wasLeftUp(db, row, post.changedAt)) return null;
  const { wrote, changedAt, talk, under, game: { name, ageRating, genres, maker } } = post, around = talk && mayGo(talk) ? talk : null;
  return { changedAt, wrote, thing: {
    kind: row.kind, wrote, game: { name: isOldEnough(maker, clock) ? name : "", ages: ageRating ? ageRating.replace("age_", "") + " and up" : "", kinds: genres.map(genre => genre.replaceAll("_", " ")) },
    ...talk && { talk: { title: around?.title ?? "", answers: (under ? mayGo(under) && under.words : around?.body) || "" } },
  } };
}

/** How the name of a locked copy ends. It tells which words the copy is of, even when the copy is gone. */
const endOf = (words: string) => `-${words}.txt`;
/**
 * What was said of just these words, on any post, by a call in the last 30 days. The call's own time counts, so saving the words
 * again never makes that longer. `left_up` is when staff once let a post with just these words stay up, or the Owner said that they
 * aren't harm on this very post, whatever it said in between and whatever is around them now. On any other post the Owner's word
 * only ends that answer, and the checker is asked again.
 */
export async function saidBefore({ kind, thingId }: Row, { print, words }: About, now: Date): Promise<Kept | "left_up" | null> {
  const db = prisma();
  if (await db.aiFlag.count({ where: { said: print, decision: { in: ["left_up", "put_back"] } } })
    || await wasNotHarm({ kind, id: thingId }, endOf(words), db)) return "left_up";
  const rows = await db.aiLook.findMany({ where: { said: print }, select: { kind: true, thingId: true, scores: true, aiCallId: true } });
  const ids = rows.flatMap(({ aiCallId }) => aiCallId ?? []);
  const wrong = await db.childSafetyCase.findMany({ where: { aiCallId: { in: ids }, notHarmAt: { not: null } }, select: { aiCallId: true } });
  const call = await newestCall(ids.filter(id => !wrong.some(({ aiCallId }) => aiCallId === id)), before(now, LASTS_MS));
  const found = call && rows.find(({ aiCallId }) => aiCallId === call);
  // The fingerprint stays on the row whose look it was.
  return found ? { said: found.kind === kind && found.thingId === thingId ? print : null, scores: { ...found.scores as unknown as Scores, harm: undefined }, aiCallId: found.aiCallId } : null;
}

/** An answer to act on, and the words it is about. */
export type Answered = About & { changedAt: Date; wrote: string; word: Word; kept: Kept };
/** What a row that waits is given of an answer. Possible harm to a child is marked, so it can be acted on however much later. */
const waiting = ({ print, words, word, kept }: Answered) =>
  ({ ...kept, scores: { ...kept.scores, harm: word.say === "owner" ? { print, words } : undefined } });
/** Writes an answer that is known already on a row, before it is acted on. */
export const keep = (row: Row, answer: Answered) => prisma().aiLook.updateMany({ where: still(row), data: waiting(answer) });
/**
 * The possible harm to a child that a row holds, or null when it holds none, the post says something else by now, or the Owner said
 * that these words aren't harm. Nothing else matters: not how old the answer is, nor that the same words were saved again, nor what
 * was changed around them, nor whether the writer is leaving, nor that somebody else on staff left the post up. `printOf` makes the
 * fingerprint of what it says now.
 */
export async function heldHarm(row: Row, printOf: (wrote: string) => string): Promise<Answered | null> {
  const { kind, thingId: id, scores, said, aiCallId } = row, harm = scores?.harm;
  if (!scores || !harm) return null;
  const db = prisma(), post = await postOf(db, kind, id);
  if (!post || printOf(post.wrote) !== harm.words || await wasNotHarm({ kind, id }, endOf(harm.words), db)) return null;
  return { ...harm, changedAt: post.changedAt, wrote: post.wrote, word: { say: "owner" }, kept: { said, scores: { ...scores, harm: undefined }, aiCallId } };
}
/** Takes the mark of possible harm to a child off a row whose post says something else by now. The answer stays, for the same words elsewhere. */
export const unmark = (row: Row) => prisma().aiLook.updateMany({ where: still(row), data: { scores: { ...row.scores!, harm: undefined } } });
/** Takes an answer about other words off a row, which waits on without it. */
export const drop = (row: Row) => prisma().aiLook.updateMany({ where: still(row), data: { said: null, scores: Prisma.DbNull, aiCallId: null, leaseUntil: null } });

/** Whether this person has a paid look left today. A post counts once, however often it is tried. */
export async function mayPayFor({ personId, tries }: Row, clock: Clock) {
  const limiter = createRateLimiter(prisma(), clock), key = `api:look:${chicagoDay(new Date(clock.epochMs())).day}:${personId}`;
  return tries > 1 ? await limiter.count(key, A_DAY) <= A_DAY.max : (await limiter.hit(key, A_DAY)).allowed;
}

/** Gives staff one card a day about whoever posts more than that. */
export const tellOfFlood = ({ personId }: Row, now: Date) => prisma().$transaction(async tx => {
  const { from } = chicagoDay(now), card = { kind: "person", thingId: personId };
  await holdWriter(tx, personId);
  if (!await tx.aiFlag.count({ where: { ...card, at: { gte: from } } }))
    await tx.aiFlag.createMany({ skipDuplicates: true, data: { ...card, personId, reason: "flood", wouldHide: false, at: now } });
});

/** Tries a look again in an hour, then in two, in four and so on, and a last time once it has waited a day. */
export function later(row: Row, now: Date) {
  const next = after(now, HOUR * 2 ** (row.tries - 1)), last = after(row.at, DAY);
  return prisma().aiLook.updateMany({ where: still(row), data: { dueAt: now < last && last < next ? last : next, leaseUntil: null } });
}

/** Stops the paid looks until a person ends that, and lets go of this one, so the free checker takes it next. */
export const rest = (row: Row, why: "money" | "key", now: Date) => prisma().$transaction(async tx => {
  await restLooks(tx, why, now);
  await tx.aiLook.updateMany({ where: still(row), data: { leaseUntil: null } });
});

type Paid = { at: Date; answer: string | null; personId: string | null };
/** The newest paid looks, the newest first, and whose post each was about. */
async function lastPaid(db: Tx, take: number): Promise<Paid[]> {
  const calls = await lastCalls(db, PAID, take);
  const looks = await db.aiLook.findMany({ where: { OR: calls.map(({ subjectKind, subjectId }) => ({ kind: subjectKind ?? "", thingId: subjectId ?? "" })) },
    select: { kind: true, thingId: true, personId: true } });
  return calls.map(({ at, answer, subjectKind, subjectId }) =>
    ({ at, answer, personId: looks.find(({ kind, thingId }) => kind === subjectKind && thingId === subjectId)?.personId ?? null }));
}
/** What the checker said about a post, and not that it was slow or down. */
const abouts = (calls: Paid[]) => calls.filter(({ answer }) => answer !== "later");
/** Five in a row that gave us nothing. */
const useless = (calls: Paid[]) => calls.length === IN_A_ROW && calls.every(({ answer }) => answer && FAILED.includes(answer));
/** The same, when it is enough to rest. What was said about posts counts only for posts by more than one person, so nobody stops the looks alone. */
const failing = (calls: Paid[]) => useless(calls) && new Set(abouts(calls).map(({ personId }) => personId)).size !== 1;
/** Whether the paid looks rest: for 10 minutes after the last of five that failed. */
export async function isResting(now: Date) {
  const last = await lastPaid(prisma(), IN_A_ROW);
  return failing(last) && now.getTime() - last[0]!.at.getTime() < REST_MS;
}

/** How many looks since then came to nothing. One that is over can have done so too: the checker refused, or we couldn't read what it said. */
async function lookedInVain(since: Date) {
  const over = await prisma().aiLook.findMany({ where: { doneAt: { gte: since }, state: { in: ["gave_up", "skipped", "done"] } }, select: { state: true, aiCallId: true } });
  const nothing = await cameTo(prisma(), over.flatMap(({ state, aiCallId }) => state === "done" && aiCallId ? aiCallId : []), ["refused", "unread"]);
  return over.filter(({ state, aiCallId }) => state !== "done" || aiCallId && nothing.has(aiCallId)).length;
}

/** The looks since this day began in Chicago that gave an answer, in full or by the free checker, and the posts that nothing looked at. */
export async function looksToday(now: Date) {
  const { from } = chicagoDay(now), looks = (purpose: string) => otherSince(prisma(), purpose, { gte: from }, [...FAILED, ...SHUT]);
  const [paid, free, missed] = await Promise.all([looks(PAID), looks(FREE), lookedInVain(from)]);
  return { paid, free, missed };
}

/** Ends a look that found nothing to act on. */
export const close = (row: Row, state: "done" | "gave_up" | "skipped", now: Date) =>
  prisma().aiLook.updateMany({ where: still(row), data: { state, doneAt: now, leaseUntil: null } });

/**
 * Tells the Owner, whose Desk shows it for a day, and again a day later while it goes on. Five useless answers count once they are
 * about more than one person's posts. After that anyone's do, until the checker gives a useful one.
 */
async function tellOwner(tx: Tx, { at, answer }: FreeAiCall, aiCallId: string, paid: boolean) {
  const action = paid ? "ai.refused" : "ai.stopped", last = await lastDone(tx, action);
  if (last && last > before(at, DAY)) return;
  if (paid) {
    const five = await lastPaid(tx, IN_A_ROW);
    const goesOn = last && !await otherSince(tx, PAID, { gt: last }, [...FAILED, ...SHUT]);
    if (!useless(five) || !abouts(five).length || !failing(five) && !goesOn) return;
  }
  await appendRecord(tx, { actor: "ai", at, action, room: "ai", aiCallId, ...!paid && { detail: { why: answer! } } });
}

/** Counts a call, and keeps its answer on the row until it is acted on, so a Worker that stops between the two asks nothing twice. */
export const count = (row: Row, hold: AiHold | null, call: FreeAiCall, costMicros: number, answer?: Omit<Answered, "kept"> & { kept: Omit<Kept, "aiCallId"> }) => prisma().$transaction(async tx => {
  // With the free checker turned away too, by the same key or for the same credit, nothing new is looked at.
  const failed = call.answer && (hold ? FAILED : SHUT).includes(call.answer);
  // Two that fail at once are counted one after the other, so the fifth is always seen as the fifth.
  if (failed) await lockAiLimit(tx);
  const aiCallId = hold ? await settle(tx, hold, { ...call, costMicros }) : await recordAiCall(tx, call);
  if (answer) await tx.aiLook.updateMany({ where: still(row), data: waiting({ ...answer, kept: { ...answer.kept, aiCallId } }) });
  if (failed) await tellOwner(tx, call, aiCallId, !!hold);
  return aiCallId;
});

/** Where the copies of locked words are. No address serves it. */
const COPIES = "locked/words/";
/** One place for each look at each version of a post, so trying again never makes a second copy. */
const copyOf = ({ kind, thingId, round }: Row, { changedAt, words }: Answered) => `${COPIES}${kind}/${thingId}/${round}-${changedAt.getTime()}${endOf(words)}`;
/**
 * Takes away the copies that no case points to, once the look they were made for is over. A case is written in the commit that ends
 * its look, so after that none can still come: that is why the look is read first and the cases after it.
 */
async function dropCopies(files: FileStore, keys: string[]) {
  for (const key of keys) {
    const [kind = "", thingId = "", version = ""] = key.slice(COPIES.length).split("/");
    if (await prisma().aiLook.count({ where: still({ kind, thingId, round: Number.parseInt(version) }) })) continue;
    if (!await prisma().childSafetyCase.count({ where: { lockedKey: key } })) await files.delete(key);
  }
}

/** Undoes all that its transaction did. The row still waits then, and is read again. */
class Undone extends Error {}
const TABLE: Record<PostKind, Prisma.Sql> = {
  review: Prisma.sql`"PlayerReview"`, answer: Prisma.sql`"PlayerReview"`, talk: Prisma.sql`"Talk"`, reply: Prisma.sql`"TalkReply"`,
};
const talkOf = (kind: "talk" | "reply", id: string) => kind === "talk" ? { talkId: id } : { replyId: id };
/** Hides a post as possible harm to a child, unless it is hidden already or was changed since. */
const hideAsHarm = (tx: Tx, kind: PostKind, id: string, changedAt: Date, at: Date) => kind === "review" || kind === "answer"
  ? hideReview(tx, kind, id, changedAt, "other", at, true) : hideTalk(tx, talkOf(kind, id), changedAt, "other", at, true);

/**
 * Does what an answer asks for, once it holds every lock, and only when the post is as it was read. New words or a deletion always
 * win. What isn't fine gets a card for staff and stays up, unless a person left it up meanwhile. Only possible harm to a child is
 * hidden: its words go to the Owner's room, whose alone it is, so nobody else's decision ends it, it gets no card and its writer isn't
 * told. The switch stops new questions, and never that. What only needs a card waits for the switch.
 */
export async function finish(row: Row, { files, looker }: Pick<AppRoot, "files" | "looker">, answer: Answered, at: Date): Promise<void> {
  const { kind, thingId, personId } = row, { changedAt, wrote, print, word, kept } = answer, harm = word.say === "owner", lockedKey = copyOf(row, answer);
  // A store can be slow, so the copy is there, whole, before anything is locked. Until the case points to it, it is only a copy.
  if (harm) await keepWords(files, lockedKey, wrote);
  let locked = false;
  try {
    locked = await prisma().$transaction(async tx => {
      await holdWriter(tx, personId);
      if (harm) {
        await holdPage(tx, personId);
        await hideAsHarm(tx, kind, thingId, changedAt, at);
      }
      await tx.$queryRaw(Prisma.sql`SELECT id FROM ${TABLE[kind]} WHERE id = ${thingId} FOR UPDATE`);
      const post = await postOf(tx, kind, thingId), changed = post?.changedAt.getTime() !== changedAt.getTime();
      const { count } = await tx.aiLook.updateMany({ where: still(row), data: { ...kept, state: "done", doneAt: at, leaseUntil: null } });
      // The hide above came before anyone could know these, so it goes too.
      if (!count || !harm && !(await looksOn(looker, tx)).looks) throw new Undone();
      // The same words saved again meanwhile are the same harm, so the row is read again.
      if (harm && changed && post?.wrote === wrote) throw new Undone();
      if (!post || changed || !harm && await wasLeftUp(tx, row, changedAt)) return false;
      const { aiCallId } = kept;
      if (harm) await lockWords(tx, { kind, id: thingId, lockedKey, sentAt: changedAt, writerId: personId, aiCallId }, at);
      if ("reason" in word && !post.hiddenAt) await tx.aiFlag.createMany({ skipDuplicates: true,
        data: { kind, thingId, personId, aiCallId, reason: word.reason, wouldHide: word.say === "bad", said: print, at } });
      return harm;
    });
  } catch (problem) {
    if (!(problem instanceof Undone)) throw problem;
  }
  if (harm && !locked) await dropCopies(files, [lockedKey]);
}

/** What "not harm" does to a post now. It comes back only from the very hide that locked it, and never when staff took it down too. */
const backOf = (post: Post | null, lockedAt: Date): Back =>
  !post ? "kept" : !post.hiddenById && post.hiddenAt?.getTime() === lockedAt.getTime() ? "up" : "down";
/** The post that a case about words is about, and what "not harm" would do to it. Null for a case about a picture. */
export async function wordsCase(caseId: string): Promise<{ kind: PostKind; back: Back } | null> {
  const db = prisma(), about = await lockedPost(caseId, db);
  if (!about) return null;
  const kind = about.kind as PostKind;
  return { kind, back: backOf(await postOf(db, kind, about.id), about.lockedAt) };
}
/** Holds the post of a case, its talk before a reply as everywhere, and answers it as it is then. */
async function holdPost(tx: Tx, caseId: string) {
  const about = await lockedPost(caseId, tx);
  if (!about) return null;
  const kind = about.kind as PostKind, { id, lockedAt } = about;
  if (kind === "reply") await tx.$queryRaw`SELECT id FROM "Talk" WHERE id = (SELECT "talkId" FROM "TalkReply" WHERE id = ${id}) FOR UPDATE`;
  await tx.$queryRaw(Prisma.sql`SELECT id FROM ${TABLE[kind]} WHERE id = ${id} FOR UPDATE`);
  return { kind, id, lockedAt, post: await postOf(tx, kind, id) };
}

/**
 * Keeps the Owner's answer that a post isn't harm. It shows again as it was, with no page needed, unless staff took it down too.
 * Nothing in it changes and nobody is told. `gone` says whether they were shown that the post is deleted: when that has changed,
 * so does nothing here. The other answers are those of `returnMedia`.
 */
export const returnWords = (caseId: string, gone: boolean, by: Decider, clock: Clock = systemClock) =>
  prisma().$transaction(async (tx): Promise<Back | "changed" | "gone" | "already" | "off"> => {
    const about = await holdPost(tx, caseId);
    if (!about) return "gone";
    const { kind, id, post, lockedAt } = about, back = backOf(post, lockedAt);
    if (!await by.still(tx)) return "off";
    if (gone !== !post) return "changed";
    const closed = await closeWords(tx, caseId, by, new Date(clock.epochMs()), back === "up");
    if (closed !== "done") return closed ?? "gone";
    if (back === "up") await (kind === "review" || kind === "answer" ? undoHidden(tx, kind, id) : undoHiddenPost(tx, talkOf(kind, id)));
    return back;
  });

/** Keeps the number of a report the Owner made. After a wrong call it hides the post again, whatever it says by now. */
export const reportWords = (caseId: string, number: string, by: Decider, clock: Clock = systemClock) =>
  prisma().$transaction(async (tx): Promise<"done" | "gone" | "off"> => {
    const about = await holdPost(tx, caseId), at = new Date(clock.epochMs());
    if (!about) return "gone";
    if (!await by.still(tx)) return "off";
    const found = await reportCase(tx, caseId, number, by, at);
    if (!found) return "gone";
    if (found.late && about.post) await hideAsHarm(tx, about.kind, about.id, about.post.changedAt, at);
    return "done";
  });

/**
 * Closes what waited too long. Nobody looked at it. One that may hold an answer stays: a run finishes it, or closes it when that
 * answer was about other words. While the looks are off no run does, so it closes after 90 days. One that holds possible harm to a
 * child never closes here. `wakeLooks` takes the rows in the same order.
 */
export const closeOld = (now: Date) => prisma().$executeRaw(Prisma.sql`
  WITH old AS (
    SELECT "kind", "thingId" FROM "AiLook"
    WHERE "state" = 'waiting' AND "kind" = ANY(${[...POSTS]}::text[]) AND ("leaseUntil" IS NULL OR "leaseUntil" <= ${now}::timestamptz) AND NOT (${HARM})
      AND ("said" IS NULL AND "at" <= ${before(now, WAITS_MS)}::timestamptz OR "at" <= ${before(now, KEPT_MS)}::timestamptz)
    ORDER BY "kind", "thingId" FOR UPDATE)
  UPDATE "AiLook" look SET "state" = 'gave_up', "doneAt" = ${now}::timestamptz, "leaseUntil" = NULL
  FROM old WHERE look."kind" = old."kind" AND look."thingId" = old."thingId"`);

/** Deletes what is past its 90 days, closes the cards of posts that are gone, and takes away the copies that a look left behind. */
export async function tidy(files: FileStore, now: Date) {
  const old = { lt: before(now, KEPT_MS) };
  await prisma().aiLook.deleteMany({ where: { doneAt: old } });
  await prisma().aiFlag.deleteMany({ where: { decidedAt: old } });
  await prisma().$executeRaw`
    UPDATE "AiFlag" flag SET "decision" = 'changed', "decidedAt" = ${now}::timestamptz WHERE "decidedAt" IS NULL AND (
      "kind" = 'review' AND NOT EXISTS (SELECT 1 FROM "PlayerReview" post WHERE post."id" = flag."thingId")
      OR "kind" = 'answer' AND NOT EXISTS (SELECT 1 FROM "ReviewAnswer" post WHERE post."reviewId" = flag."thingId")
      OR "kind" = 'talk' AND NOT EXISTS (SELECT 1 FROM "Talk" post WHERE post."id" = flag."thingId")
      OR "kind" = 'reply' AND NOT EXISTS (SELECT 1 FROM "TalkReply" post WHERE post."id" = flag."thingId"))`;
  const copies = await files.list(COPIES);
  const cased = new Set((await prisma().childSafetyCase.findMany({ where: { lockedKey: { in: copies } }, select: { lockedKey: true } })).map(({ lockedKey }) => lockedKey));
  await dropCopies(files, copies.filter(key => !cased.has(key)));
}
