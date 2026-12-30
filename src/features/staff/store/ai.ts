import type { Clock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import type { Decided } from "../../../lib/server/ai-decisions.ts";
import { createRateLimiter } from "../../../lib/server/rate-limit.ts";
import { whole } from "../../../lib/whole.ts";
import { isAdultOn } from "../../accounts/accounts.ts";
import { decided, type Decider, type HiddenResult, type Whose } from "../../actions/actions.ts";
import { DECISION_MS, whoseGame, type createChecks } from "../../checks/checks.ts";
import { lockedAmong, lockedWriter } from "../../childsafety/childsafety.ts";
import { whoseAnswer } from "../../gethelp/gethelp.ts";
import { holdHidden, waitingAmong, waitsForCase } from "../../looks/looks.ts";
import { whosePage } from "../../profiles/profiles.ts";
import {
  aiBudget,
  answerSpotCheck,
  appendRecord,
  lockAiLimit,
  newestActor,
  setAiLimit,
  settle,
  startAgain,
  tell,
  type AiHold,
  type SpotCheck,
  type Stopped,
} from "../../record/record.ts";
import { decideHiddenReview, hideReview, whoseReview, whoseReviews } from "../../reviews/reviews.ts";
import { decideHiddenTalk, hideTalk, whosePost, whosePosts } from "../../talks/talks.ts";
import { hidesFor, turnsDownFor } from "../finding.ts";
import type { PostKind } from "../views.ts";
import { stillOnStaff, type Presser } from "./access.ts";
import { hiddenIds, type AdultsAmong, type OpenCase } from "./reads.ts";

type Tx = Prisma.TransactionClient;

/** Whether something staff can turn off is on. No row means nobody ever turned it off. */
export const isOn = async (name: "ai_game_check" | "ai_auto_hide" | "ai_send_back", db: Tx = prisma()) =>
  !(await db.staffSwitch.findUnique({ where: { name }, select: { off: true } }))?.off;

/** Says who is an adult to what the staff AI reads through, which may see no birthday. */
export const adultsBy =
  (clock: Clock): AdultsAmong =>
  async userIds =>
    new Set(
      (await prisma().user.findMany({ where: { id: { in: userIds } }, select: { id: true, adultOn: true } }))
        .filter(({ adultOn }) => isAdultOn(adultOn, clock))
        .map(({ id }) => id),
    );

const isReview = (kind: PostKind): kind is "review" | "answer" => kind === "review" || kind === "answer";
const talkOf = (kind: PostKind, id: string) => (kind === "talk" ? { talkId: id } : { replyId: id });
/** Everyone a post is about, from the feature that keeps it. */
const whoseHidden = (kind: PostKind, id: string, db: Tx = prisma()): Promise<Whose> =>
  isReview(kind) ? whoseReview(kind, id, db) : whosePost(talkOf(kind, id), db);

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

/** Keeps that the AI was asked about one case and gave no answer we could use. It counts as all that was set aside for it. */
export const keepNoAnswer = (
  { purpose, kind, id }: Pick<OpenCase, "purpose" | "kind" | "id">,
  adapter: string,
  hold: AiHold,
  at: Date,
) =>
  prisma().$transaction(tx =>
    settle(tx, hold, {
      at,
      port: "decisions",
      adapter,
      purpose,
      subjectKind: kind,
      subjectId: id,
      costMicros: hold.micros,
    }),
  );

/**
 * Keeps what the AI answered about one case, with its line. What it was asked is not kept. A reported post it is sure is bad is
 * then hidden until a person looks, and a game that is an obvious no goes back to its maker. Either is a step of its own, so
 * the call and its cost stay when it goes wrong, and the case waits for a person. Answers whether it did one.
 */
export async function keepFinding(
  { purpose, kind, id, since }: Pick<OpenCase, "purpose" | "kind" | "id" | "since">,
  adapter: string,
  hold: AiHold,
  found: Decided,
  at: Date,
  { turnDown }: Pick<ReturnType<typeof createChecks>, "turnDown">,
): Promise<boolean> {
  const { verdict, sure, saw, costMicros } = found,
    about = { subjectKind: kind, subjectId: id };
  const aiCallId = await prisma().$transaction(async tx => {
    const callId = await settle(tx, hold, {
      at,
      port: "decisions",
      adapter,
      purpose,
      ...about,
      verdict,
      sure,
      costMicros,
      answer: saw || undefined,
    });
    await appendRecord(tx, {
      actor: "ai",
      at,
      action: "ai.decide",
      room: purpose === "game" ? "games" : "reports",
      ...about,
      aiCallId: callId,
    });
    return callId;
  });
  const no = turnsDownFor(purpose, found);
  // A decision can wait for the ones on a whole decision day, as a person's does.
  if (no)
    return prisma().$transaction(async tx => (await isOn("ai_send_back", tx)) && turnDown(tx, id, at, no, aiCallId), {
      timeout: DECISION_MS,
    });
  const reason = hidesFor(purpose, found),
    post = kind as PostKind;
  return (
    !!reason &&
    (await prisma().$transaction(async tx => {
      if (!(await isOn("ai_auto_hide", tx))) return false;
      const userId = isReview(post)
        ? await hideReview(tx, post, id, since, reason, at)
        : await hideTalk(tx, talkOf(post, id), since, reason, at);
      if (userId) await holdHidden(tx, { kind: post, thingId: id, personId: userId }, reason, aiCallId, at);
      return !!userId;
    }))
  );
}

/** The most posts of one kind that one look at Held shows. */
export const MOST_POSTS = 100;
const mark = { hiddenAt: true, hiddenById: true, changedAt: true, user: { select: { name: true } } } as const,
  written = { ...mark, words: true } as const;
const on = { select: { name: true } } as const;

/** These posts as they are now, by kind and id, each with everyone it is about and what it answers. One that is gone isn't here. */
export async function postsNow(posts: { kind: PostKind; id: string }[]) {
  const ids = (...kinds: PostKind[]) => ({
    id: { in: posts.flatMap(({ kind, id }) => (kinds.includes(kind) ? [id] : [])) },
  });
  const reviews = await prisma().playerReview.findMany({
    where: ids("review", "answer"),
    select: { id: true, ...written, game: on, answer: { select: written } },
  });
  const talks = await prisma().talk.findMany({
    where: ids("talk"),
    select: { id: true, ...mark, title: true, body: true, game: on },
  });
  const replies = (
    await prisma().talkReply.findMany({
      where: ids("reply"),
      select: {
        id: true,
        ...written,
        parent: { select: { words: true } },
        talk: { select: { title: true, game: on } },
      },
    })
  ).filter(row => whole(row, "talk"));
  const whose = new Map([
    ...(await whoseReviews(posts.flatMap(({ kind, id }) => (isReview(kind) ? [{ kind, id }] : [])))),
    ...(await whosePosts(posts.flatMap(({ kind, id }) => (isReview(kind) ? [] : [{ kind, id }])))),
  ]);
  return new Map(
    posts.flatMap(({ kind, id: postId }) => {
      const review = reviews.find(({ id }) => id === postId),
        talk = talks.find(({ id }) => id === postId),
        reply = replies.find(({ id }) => id === postId);
      const post =
        kind === "review"
          ? review
          : kind === "answer"
            ? review?.answer && { ...review.answer, game: review.game }
            : kind === "talk"
              ? talk && { ...talk, words: talk.body }
              : reply && { ...reply, game: reply.talk.game };
      const key = kind + " " + postId,
        people = whose.get(key);
      // Each is read on its own, so one deleted in between is left out here.
      return people && whole(post, "user")
        ? [
            [
              key,
              {
                whose: people,
                name: post.user.name,
                game: post.game.name,
                title: kind === "talk" ? talk!.title : null,
                words: post.words,
                to:
                  kind === "answer"
                    ? review!.words
                    : kind === "reply"
                      ? (reply!.parent?.words ?? reply!.talk.title)
                      : null,
                changedAt: post.changedAt,
                hiddenAt: post.hiddenAt,
                hiddenById: post.hiddenById,
              },
            ] as const,
          ]
        : [];
    }),
  );
}

/** Who wrote a post that only the Owner decides on: it has a case, also once it is deleted, or it waits for one, which `writer` is for. */
export const writerOfLocked = async (post: { kind: PostKind; id: string }, writer?: string) =>
  (await lockedWriter(post)) ??
  (writer && (await waitsForCase({ kind: post.kind, thingId: post.id }, prisma())) ? writer : undefined);

/** Whether somebody on staff ever took this post down, or kept it hidden. The record says so, also once the post is deleted. */
export const tookDown = async ({ kind, id }: { kind: PostKind; id: string }) =>
  (await newestActor(prisma(), { subjectKind: kind, subjectId: id }, ["report.post.take_down", "held.keep_hidden"])) ===
  "person";

/** The posts the AI hid and nobody has decided, the longest wait first, each with everyone it is about. One its writer has deleted since is left out. */
export async function hiddenPosts() {
  const rows = await prisma().heldPost.findMany({
    where: { id: { in: (await hiddenIds(MOST_POSTS)).map(({ id }) => id) } },
    orderBy: [{ hiddenAt: "asc" }, { id: "asc" }],
    select: { id: true, kind: true, postId: true, aiCallId: true, hiddenAt: true },
  });
  const posts = await postsNow(rows.map(({ kind, postId: id }) => ({ kind, id })));
  return rows.flatMap(({ kind, postId, ...row }) => {
    const post = posts.get(kind + " " + postId);
    // One decided since the rows were read is left out too.
    if (!post?.hiddenAt || post.hiddenById) return [];
    const { whose, name, game, title, words, changedAt } = post;
    return [{ ...row, kind, postId, whose, name, game, title, words, changedAt }];
  });
}

/** Undoes all that its transaction did: somebody locked the post before that held it, and its case isn't there yet. */
class LockWaits extends Error {}
/** A person's decision on a post the AI hid, which its writer is told, with the reason when it stays hidden. It is the only way to put one back, and only while its row here is open. */
export const decideHidden = (id: string, by: Decider, keep: boolean, at: Date) =>
  prisma()
    .$transaction(async (tx): Promise<HiddenResult> => {
      await tx.$queryRaw`SELECT id FROM "HeldPost" WHERE id = ${id} FOR UPDATE`;
      const row = await tx.heldPost.findUnique({
        where: { id },
        select: { kind: true, postId: true, decidedAt: true },
      });
      if (!row || row.decidedAt || (await waitsForCase({ kind: row.kind, thingId: row.postId }, tx))) return "gone";
      const { kind, postId } = row;
      const result = isReview(kind)
        ? await decideHiddenReview(tx, by, kind, postId, keep, at)
        : await decideHiddenTalk(tx, by, talkOf(kind, postId), keep, at);
      if (typeof result === "string") return result;
      // Only now is the post held, so a lock that came first shows.
      if (await waitsForCase({ kind, thingId: postId }, tx)) throw new LockWaits();
      await tx.heldPost.update({
        where: { id },
        data: { decision: keep ? "kept_hidden" : "put_back", decidedAt: at, decidedById: by.actorId },
      });
      await tell(tx, {
        userId: result.writer,
        at,
        ...(keep ? { kind: "message_taken_down", reason: result.reason } : { kind: "post_back" }),
      });
      return result;
    })
    .catch((cause: unknown): HiddenResult => {
      if (cause instanceof LockWaits) return "gone";
      throw cause;
    });

type Judged = Pick<SpotCheck, "purpose" | "subjectKind" | "subjectId">;
/** What the AI judged, as it is now. When a game or page changed is `lastChanges`' to say. `reported` is whether a report on a game is still open. */
export type Thing = {
  kind: "game" | "page" | "maker" | "player" | PostKind;
  name: string;
  words: string;
  changedAt?: Date;
  slug?: string;
  state?: string;
  reported?: boolean;
  handle?: string;
};
const lines = (...said: (string | null)[]) => said.filter(Boolean).join("\n");
/** The things these calls were about, by kind and id. One that was deleted has none, and nor does a post or a message that the Owner has a case about, or is to get one about. */
export async function judgedThings(calls: Judged[], db: Tx = prisma()): Promise<Map<string, Thing>> {
  const post = { words: true, changedAt: true } as const;
  const idsOf = (...kinds: string[]) =>
    calls.flatMap(({ subjectKind, subjectId }) => (subjectId && kinds.includes(subjectKind ?? "") ? [subjectId] : []));
  const posts = idsOf("review", "answer", "talk", "reply", "message"),
    locked = new Set([...(await lockedAmong(posts, db)), ...(await waitingAmong(posts, db))]);
  const ids = (...kinds: string[]) => ({ in: [...new Set(idsOf(...kinds))].filter(id => !locked.has(id)) });
  const games = await db.game.findMany({
    where: { id: ids("game") },
    select: {
      id: true,
      name: true,
      slug: true,
      state: true,
      oneLine: true,
      about: true,
      reports: { select: { userId: true }, take: 1 },
    },
  });
  const pages = await db.makerPage.findMany({
    where: { userId: ids("page") },
    select: { userId: true, name: true, handle: true, oneLine: true, links: { select: { title: true, url: true } } },
  });
  const reviews = await db.playerReview.findMany({
    where: { id: ids("review", "answer") },
    select: { id: true, ...post, game: on, answer: { select: post } },
  });
  const talks = await db.talk.findMany({
    where: { id: ids("talk") },
    select: { id: true, title: true, body: true, changedAt: true, game: on },
  });
  const replies = (
    await db.talkReply.findMany({
      where: { id: ids("reply") },
      select: { id: true, ...post, talk: { select: { game: on } } },
    })
  ).filter(row => whole(row, "talk"));
  const messages = (
    await db.helpMessage.findMany({
      where: { id: ids("message") },
      select: { id: true, words: true, fromMaker: true, thread: { select: { game: on } } },
    })
  ).filter(row => whole(row, "thread"));
  return new Map<string, Thing>([
    ...games.map(({ id, oneLine, about, reports, ...game }): [string, Thing] => [
      "game " + id,
      { kind: "game", words: lines(oneLine, about), reported: !!reports.length, ...game },
    ]),
    ...pages.map(({ userId, oneLine, links, ...page }): [string, Thing] => [
      "page " + userId,
      { kind: "page", words: lines(oneLine, ...links.map(({ title, url }) => title + " " + url)), ...page },
    ]),
    ...reviews.flatMap(({ id, words, changedAt, game: { name }, answer }): [string, Thing][] => [
      ["review " + id, { kind: "review", name, words: words ?? "", changedAt }],
      ...(answer ? [["answer " + id, { kind: "answer", name, ...answer }] as [string, Thing]] : []),
    ]),
    ...talks.map(({ id, title, body, changedAt, game: { name } }): [string, Thing] => [
      "talk " + id,
      { kind: "talk", name, words: lines(title, body), changedAt },
    ]),
    ...replies.map(
      ({
        id,
        talk: {
          game: { name },
        },
        ...reply
      }): [string, Thing] => ["reply " + id, { kind: "reply", name, ...reply }],
    ),
    ...messages.map(
      ({
        id,
        words,
        fromMaker,
        thread: {
          game: { name },
        },
      }): [string, Thing] => ["message " + id, { kind: fromMaker ? "maker" : "player", name, words }],
    ),
  ]);
}

/** Everyone a call was about, from the feature that keeps the thing. */
export async function whoseJudged({ purpose, subjectKind, subjectId: id }: Judged, db: Tx = prisma()): Promise<Whose> {
  if (!id) return NOBODYS;
  switch (subjectKind) {
    case "game":
      return (await whoseGame(db, { id }))[purpose === "game" ? "check" : "down"];
    case "page":
      return whosePage(id, db);
    case "message":
      return whoseAnswer(id, db);
    default:
      return whoseHidden(subjectKind as PostKind, id, db);
  }
}
/** Of a thing that was deleted nobody can say whose it was. */
export const NOBODYS: Whose = { writer: "", reporters: [] };

/** Money in the record is in cents, and the budget is in micros. */
export const MICROS_IN_A_CENT = 10_000;
const byline = ({ userId, job }: Presser) => ({ actor: "person" as const, actorId: userId, job });

/**
 * Keeps whether a person agreed with one of the week's five calls. 404 when it is none of them or was about something of their
 * own, and 409 when someone has said already.
 */
export const keepCheck = (
  by: Decider,
  call: SpotCheck,
  { agreed, why, seed, at }: { agreed: boolean; why?: string; seed: string; at: Date },
) =>
  prisma().$transaction(async tx => {
    const press = await decided(tx, by, (await judgedThings([call], tx)).size ? await whoseJudged(call, tx) : NOBODYS);
    if (!press) return 404;
    const aiCallId = call.id,
      result = await answerSpotCheck(tx, { aiCallId, checkedById: press.actorId, agreed, seed, now: at });
    if (typeof result === "number") return result;
    await appendRecord(tx, {
      actor: "person",
      ...press,
      at,
      action: "ai.spot_check",
      room: "ai",
      aiCallId,
      why,
      detail: { agreed },
    });
    return 200;
  });

/** Takes its turn at the limit, so a second change sees the first. Answers whether it is still the one the person saw, in cents. */
export async function limitIs(tx: Tx, was: number, at: Date): Promise<boolean> {
  // With no limit yet there is no row to wait for.
  await lockAiLimit(tx);
  await tx.$queryRaw`SELECT month FROM "AiBudget" ORDER BY month DESC LIMIT 1 FOR UPDATE`;
  return (await aiBudget(at, tx)).limitMicros === was * MICROS_IN_A_CENT;
}
/** Changes the limit from the one the person saw, or answers false. */
export async function changeLimit(
  tx: Tx,
  changedById: string,
  { cents, was, at }: { cents: number; was: number; at: Date },
): Promise<boolean> {
  if (!(await limitIs(tx, was, at))) return false;
  await setAiLimit(tx, { limitMicros: cents * MICROS_IN_A_CENT, changedById, now: at });
  return true;
}
/** Starts again what stopped itself. 409 when it has started already, or stopped for something else since. */
export const keepAgain = (by: Presser, what: Stopped, at: Date) =>
  prisma().$transaction(async tx => {
    if (!(await stillOnStaff(tx, by))) return 404;
    if (!(await startAgain(tx, what))) return 409;
    await appendRecord(tx, { ...byline(by), at, action: "ai.again", room: "ai", detail: { what } });
    return 200;
  });
/** Sets what the AI may cost in a month. 409 when the limit is no longer the one the person saw. */
export const keepLimit = (by: Presser, { cents, was, at }: { cents: number; was: number; at: Date }) =>
  prisma().$transaction(async tx => {
    if (!(await stillOnStaff(tx, by))) return 404;
    if (!(await changeLimit(tx, by.userId, { cents, was, at }))) return 409;
    await appendRecord(tx, { ...byline(by), at, action: "ai.limit", room: "ai", detail: { cents, was } });
    return 200;
  });
