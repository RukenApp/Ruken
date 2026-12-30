import { apartOf, apartSql, notApart, restrictedSql } from "../people/people.ts";
import { systemClock, type Clock } from "../../lib/clock.ts";
import { prisma } from "../../lib/server/db.ts";
import { Prisma } from "../../lib/server/generated/prisma/client.ts";
import type { Looker } from "../../lib/server/looker.ts";
import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import { whole } from "../../lib/whole.ts";
import { isTheirs, isAdultOn, selvesOf, staffRolesOf, voicesOf } from "../accounts/accounts.ts";
import {
  actionLimit,
  decided,
  decideReported,
  fingerprint,
  hiddenAs,
  holdTold,
  ownOf,
  receipted,
  recordOutcomes,
  waitingSince,
  type Decider,
  type HiddenResult,
  type Player,
  type Refusal,
  type Result,
  type Whose,
} from "../actions/actions.ts";
import { mayReadReports } from "../checks/checks.ts";
import { wordsLocked } from "../childsafety/childsafety.ts";
import { REPORT_LIMITS, visibleAges } from "../games/games.ts";
import { playedSecondsOf } from "../play/play.ts";
import { appendRecord, closeFlag, wantLook } from "../record/record.ts";
import type { Change, Post, Reason, Sort, TalkRepository } from "./ports.ts";
import { mayPost, pageSize } from "./rules.ts";

type Tx = Prisma.TransactionClient;
type Reader = Player | null;
const active = { status: "active" } as const;
const visible = { user: active, hiddenAt: null };
const parentInView = { OR: [{ parentId: null }, { parent: visible }] };
const replyInView = { ...visible, ...parentInView };

function live(viewer: Reader) {
  return { state: "live" as const, livePullId: { not: null }, ageRating: { in: visibleAges(viewer) } };
}

const gameFields = { id: true, makerUserId: true, slug: true, name: true } as const;

async function audience(viewer: Reader) {
  const id = viewer?.userId ?? null;
  const { muted } = await apartOf(id);
  return { ...active, ...notApart(id), id: { notIn: [...muted] } };
}

const { sql } = Prisma;

// In both the thread and inbox queries t is the topic, r the reply and p its optional parent.
export function visibleReplySql(reader: string | null) {
  const starter = sql`t."userId"`,
    writer = sql`r."userId"`,
    parent = sql`p."userId"`;
  return sql`((r."userId" IS NOT DISTINCT FROM ${reader}::text OR (
    NOT ${restrictedSql(starter, writer)} AND NOT ${restrictedSql(parent, writer)}))
    AND (p."userId" IS NOT DISTINCT FROM ${reader}::text OR NOT ${restrictedSql(starter, parent)}))`;
}

function countedReplies(reader: string | null, page?: string[]) {
  return sql`FROM "TalkReply" r JOIN "User" w ON w.id = r."userId"
    LEFT JOIN "TalkReply" p ON p.id = r."parentId" LEFT JOIN "User" a ON a.id = p."userId"
    ${page ? sql`JOIN "Talk" t ON t.id = r."talkId" WHERE r."talkId" = ANY(${page}::text[])` : sql`WHERE r."talkId" = t.id`}
      AND w.status = 'active' AND r."hiddenAt" IS NULL
      AND (r."parentId" IS NULL OR (p."hiddenAt" IS NULL AND a.status = 'active'))
      AND ${visibleReplySql(reader)}`;
}

async function replyScope(db: Tx, viewer: Reader, user: Prisma.UserWhereInput, talkId: string, target: string) {
  const hidden = await db.$queryRaw<{ id: string }[]>(sql`
    SELECT r.id FROM "TalkReply" r JOIN "Talk" t ON t.id = r."talkId"
    LEFT JOIN "TalkReply" p ON p.id = r."parentId"
    WHERE t.id = ${talkId} AND r.id = ${target}
      AND NOT ${visibleReplySql(viewer?.userId ?? null)}`);
  const id = { notIn: hidden.map(row => row.id) };
  return { user, id, OR: [{ parentId: null }, { parent: { user, hiddenAt: null } }] };
}

async function limit(change: Change, userId: string, clock: Clock) {
  const limiter = createRateLimiter(prisma(), clock);
  const bucket = change.kind === "start" ? "talk" : change.kind;
  if (bucket !== "talk" && bucket !== "reply" && bucket !== "report") return actionLimit(limiter, userId);
  const hour = 3600000;
  const limits =
    bucket === "report"
      ? REPORT_LIMITS.rules
      : [
          { name: "hour", rule: { max: bucket === "talk" ? 5 : 30, windowMs: hour } },
          { name: "day", rule: { max: bucket === "talk" ? 20 : 200, windowMs: hour * 24 } },
        ];
  for (const { name, rule } of limits) {
    const hit = await limiter.hit(`api:${bucket}:${name}:${userId}`, rule);
    if (!hit.allowed) return hit;
  }
  return { allowed: true } as const;
}

// The play reader uses the request connection. Finish it before opening the receipt transaction.
async function playedGame(viewer: Player, change: Change) {
  if (change.kind !== "start" && change.kind !== "reply") return null;
  const target =
    change.kind === "start" ? { id: change.gameId } : { talks: { some: { id: change.talkId, ...visible } } };
  const game = await prisma().game.findFirst({ where: { ...live(viewer), ...target }, select: gameFields });
  if (!game || isTheirs(viewer, game.makerUserId)) return null;
  return { gameId: game.id, ...(await playedSecondsOf(viewer.userId, game.id)) };
}

/** What saves words is given the `looker` that will look at them. Without one, nothing is written down to look at. */
export function talkRepository(
  clock = systemClock,
  nextId?: () => string,
  looker: Pick<Looker, "name"> = { name: "off" },
): TalkRepository {
  return {
    game: (viewer, slug) => prisma().game.findFirst({ where: { slug, ...live(viewer) }, select: { id: true } }),
    async save(viewer, id, change) {
      const { userId } = viewer;
      if (change.kind === "moderate" && !mayReadReports(await staffRolesOf(userId))) return 404;
      let played: Awaited<ReturnType<typeof playedGame>> = null;
      const bypass = change.kind === "moderate" || change.kind === "pin" || change.kind === "closed";
      const user = bypass ? active : await audience(viewer);
      const kind = "talk-" + change.kind;
      // Who pressed is not part of what was asked, so a job that changes between two tries is still one press.
      const asked =
        change.kind === "moderate" ? { kind: change.kind, post: change.post, decision: change.decision } : change;
      return receipted(
        {
          userId,
          id,
          kind,
          fingerprint: await fingerprint(kind, asked),
          limit: async () => {
            const result = await limit(change, userId, clock);
            if (result.allowed) played = await playedGame(viewer, change);
            return result;
          },
        },
        (tx, now) => apply({ tx, viewer, now, played, user, looker, nextId }, change),
        clock,
      );
    },
  };
}

/** Closes a post's reports, tells who made them, and answers how many. One taken down closes those on the replies under it too. */
async function closeReports(tx: Tx, post: Post, down: boolean, writer: string, now: Date) {
  const replyId = "replyId" in post ? post.replyId : null;
  const where = down ? { OR: [post, { reply: "talkId" in post ? post : { parentId: replyId } }] } : post;
  const reports = await tx.talkReport.findMany({
    where,
    select: { userId: true, replyId: true, reply: { select: { userId: true } } },
  });
  const primary = new Set(reports.filter(r => r.replyId === replyId).map(r => r.userId));
  await recordOutcomes(tx, [...primary], replyId ? "reply" : "talk", down ? "taken_down" : "left_up", now, writer);
  if (down) {
    const others = reports.filter(r => r.replyId && !primary.has(r.userId) && r.userId !== r.reply?.userId);
    await recordOutcomes(
      tx,
      others.map(r => r.userId),
      "reply",
      "taken_down",
      now,
    );
  }
  return (await tx.talkReport.deleteMany({ where })).count;
}

/** Holds everyone a decision on a post may tell, before the post is locked, and answers whose it was then. */
async function holdPeople(tx: Tx, post: Post) {
  const [kind, id] = keyOf(post),
    whose = (await whosePosts([{ kind, id }], tx)).get(kind + " " + id);
  if (whose) await holdTold(tx, whose);
  return whose;
}

const talkOf = async (tx: Tx, post: Post) =>
  "talkId" in post
    ? post.talkId
    : (await tx.talkReply.findUnique({ where: { id: post.replyId }, select: { talkId: true } }))?.talkId;

/** Locks a post and those it tells, unless it tells nobody, its talk before a reply as everywhere here, and answers the talk's id. */
async function lockPost(tx: Tx, post: Post, tells = true) {
  if (tells) await holdPeople(tx, post);
  const talkId = await talkOf(tx, post);
  if (!talkId) return null;
  await tx.$queryRaw`SELECT id FROM "Talk" WHERE id = ${talkId} FOR UPDATE`;
  if ("replyId" in post) await tx.$queryRaw`SELECT id FROM "TalkReply" WHERE id = ${post.replyId} FOR UPDATE`;
  return talkId;
}

/** Marks a post hidden, or not. A talk counts the replies that show. */
async function mark(
  tx: Tx,
  post: Post,
  talkId: string,
  data: { hiddenAt?: Date | null; hiddenById?: string | null; hiddenReason?: Reason | null },
) {
  if ("talkId" in post) return void (await tx.talk.update({ where: { id: talkId }, data }));
  await tx.talkReply.update({ where: { id: post.replyId }, data });
  await recount(tx, talkId);
}

/**
 * Hides a reported topic or reply until a person looks, and answers who wrote it. It hides nothing, and answers null, once it is
 * hidden already, its words have changed since `changedAt`, or no report on it from before `at`, when the AI read it, is open. A
 * person who left it up closed those, so a newer one is for a person. What a look at a new post found needs no report (`found`),
 * and is hidden wherever its game or its writer stands by now. Then the caller has held the accounts it needs, and knows what
 * staff said of the post.
 */
export async function hideTalk(
  tx: Tx,
  post: Post,
  changedAt: Date,
  reason: Reason,
  at: Date,
  found = false,
): Promise<string | null> {
  const talkId = await lockPost(tx, post, !found),
    select = { userId: true, changedAt: true } as const,
    reports = { some: { user: active, madeAt: { lte: at } } };
  if (!talkId) return null;
  const shown =
    "talkId" in post
      ? await tx.talk.findFirst({
          where: { id: talkId, ...(found ? { hiddenAt: null } : { ...visible, reports }) },
          select,
        })
      : await tx.talkReply.findFirst({
          where: { id: post.replyId, ...(found ? { hiddenAt: null } : { ...replyInView, talk: visible, reports }) },
          select,
        });
  if (!shown || +shown.changedAt !== +changedAt) return null;
  await mark(tx, post, talkId, { hiddenAt: at, hiddenById: null, hiddenReason: reason });
  return shown.userId;
}

/**
 * A person's decision on a post nobody but the AI has hidden: it stays hidden, as if they had taken it down, or it shows again.
 * Either way its reports close. While the Owner has a case about its words, it is theirs alone: `gone`. The caller holds its open
 * row in Held, and nothing else may call this. Answers who wrote it, and why it was hidden.
 */
export async function decideHiddenTalk(
  tx: Tx,
  by: Decider,
  post: Post,
  keep: boolean,
  at: Date,
): Promise<HiddenResult> {
  const [kind, thingId] = keyOf(post),
    talkId = await lockPost(tx, post),
    select = { userId: true, changedAt: true, hiddenAt: true, hiddenById: true, hiddenReason: true } as const;
  const found =
    talkId &&
    ("talkId" in post
      ? await tx.talk.findUnique({ where: { id: talkId }, select })
      : await tx.talkReply.findUnique({ where: { id: post.replyId }, select }));
  if (!talkId || !found || !found.hiddenAt || found.hiddenById || (await wordsLocked({ kind, id: thingId }, tx)))
    return "gone";
  const press = await decided(tx, by, await whosePost(post, tx));
  if (!press) return "own";
  await mark(tx, post, talkId, keep ? { hiddenById: by.actorId } : { hiddenAt: null, hiddenReason: null });
  const reports = await closeReports(tx, post, keep, found.userId, at);
  await closeFlag(tx, { kind, thingId, changedAt: found.changedAt }, keep ? "kept_hidden" : "put_back", by.actorId, at);
  await appendRecord(tx, {
    actor: "person",
    ...press,
    at,
    action: keep ? "held.keep_hidden" : "held.put_back",
    room: "held",
    subjectKind: kind,
    subjectId: thingId,
    detail: { reports, ...(keep && { reason: found.hiddenReason! }) },
  });
  return { writer: found.userId, reason: found.hiddenReason! };
}

async function recount(tx: Tx, talkId: string) {
  const rows = await tx.talkReply.aggregate({
    where: { talkId, ...replyInView },
    _count: true,
    _max: { madeAt: true },
  });
  await tx.talk.update({ where: { id: talkId }, data: { replyCount: rows._count, lastReplyAt: rows._max.madeAt } });
}

/** What every change to a talk is made with. */
interface Turn {
  tx: Tx;
  viewer: Player;
  now: Date;
  played: Awaited<ReturnType<typeof playedGame>>;
  /** Whose posts this person can see. */
  user: Prisma.UserWhereInput;
  looker: Pick<Looker, "name">;
  nextId?: () => string;
}
type Effect = Refusal | { result: Result };
type Of<Kind extends Change["kind"]> = Extract<Change, { kind: Kind }>;

const lookAt = ({ tx, looker, viewer, now }: Turn, kind: "talk" | "reply", thingId: string) =>
  wantLook(tx, looker, { kind, thingId, personId: viewer.userId, at: now });
/** Whether this person may write under a game: they played it long enough, or it is theirs. */
const mayWriteOn = ({ viewer, played }: Turn, game: { id: string; makerUserId: string }) =>
  mayPost(isTheirs(viewer, game.makerUserId), played?.gameId === game.id ? played.seconds : 0);

const isSetting = (change: Change): change is Of<"pin" | "closed"> => change.kind === "pin" || change.kind === "closed";

async function apply(turn: Turn, change: Change): Promise<Effect> {
  const { tx, viewer } = turn;
  const writer = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM "User" WHERE id = ${viewer.userId} AND status = 'active' FOR SHARE`;
  if (!writer.length) return 404;
  if (change.kind === "start") return startTalk(turn, change);
  const found = await lockTalk(turn, change);
  if (!found) return 404;
  if (isSetting(change)) return setTalk(turn, found, change);
  if (change.kind === "reply") return replyTo(turn, found, change);
  const post = await lockTarget(turn, found, change);
  if (!post) return 404;
  if (change.kind === "like") return like(turn, post, change);
  if (change.kind === "report") return report(turn, post, change);
  if (change.kind === "moderate") return moderate(turn, post, change);
  if (post.userId !== viewer.userId) return 403;
  return change.kind === "delete" ? remove(turn, post) : edit(turn, post, change);
}

async function startTalk(turn: Turn, { gameId, topic }: Of<"start">): Promise<Effect> {
  const { tx, viewer, now, nextId } = turn,
    game = await tx.game.findFirst({ where: { id: gameId, ...live(viewer) }, select: gameFields });
  if (!game) return 404;
  if (!mayWriteOn(turn, game)) return 403;
  const result = await tx.talk.create({
    data: { id: nextId?.(), gameId: game.id, userId: viewer.userId, ...topic, madeAt: now, changedAt: now },
    select: { id: true },
  });
  await lookAt(turn, "talk", result.id);
  return { result };
}

/** Locks the talk a change is about, and answers it as it is then. Nothing when this person can't reach it. */
async function lockTalk({ tx, viewer, user }: Turn, change: Exclude<Change, { kind: "start" }>) {
  const { userId } = viewer,
    post = "post" in change ? change.post : change;
  // Always lock the talk before a reply, matching account deletion. Recheck visibility after waiting.
  const replyId = "replyId" in post ? post.replyId : null;
  const talkId = await talkOf(tx, post);
  if (!talkId) return null;
  const held = change.kind === "moderate" ? await holdPeople(tx, change.post) : undefined;
  await tx.$queryRaw`SELECT id FROM "Talk" WHERE id = ${talkId} FOR UPDATE`;
  const talk = await tx.talk.findFirst({
    where: {
      id: talkId,
      user: active,
      OR: [{ user }, ...(change.kind === "report" ? [{ game: { makerUserId: userId } }] : [])],
      ...(change.kind !== "moderate" && { game: live(viewer) }),
    },
    select: {
      userId: true,
      gameId: true,
      game: { select: gameFields },
      closedAt: true,
      pinnedAt: true,
      changedAt: true,
      hiddenAt: true,
    },
  });
  // One that was taken down is still its writer's to delete.
  if (!talk || (talk.hiddenAt && (replyId || change.kind !== "delete" || talk.userId !== userId))) return null;
  if (change.kind === "report" && change.gameId && change.gameId !== talk.gameId) return null;
  return { talk, talkId, replyId, held, maker: talk.game.makerUserId === userId };
}
type Found = NonNullable<Awaited<ReturnType<typeof lockTalk>>>;

async function setTalk(
  { tx, now }: Turn,
  { talk, talkId, maker }: Found,
  change: Of<"pin" | "closed">,
): Promise<Effect> {
  if (!maker || talk.gameId !== change.gameId) return 404;
  const field = change.kind === "pin" ? "pinnedAt" : "closedAt";
  await tx.talk.update({ where: { id: talkId }, data: { [field]: change.on ? (talk[field] ?? now) : null } });
  return { result: { on: change.on } };
}

async function replyTo(turn: Turn, { talk, talkId }: Found, { under, words }: Of<"reply">): Promise<Effect> {
  const { tx, viewer, now, user, nextId } = turn;
  const parent =
    under &&
    (await tx.talkReply.findFirst({
      where: { id: under, talkId, ...replyInView, AND: await replyScope(tx, viewer, user, talkId, under) },
      select: { id: true, parentId: true },
    }));
  if (under && !parent) return 404;
  if (talk.closedAt) return 409;
  if (!mayWriteOn(turn, talk.game)) return 403;
  const parentId = parent ? (parent.parentId ?? parent.id) : null;
  const result = await tx.talkReply.create({
    data: { id: nextId?.(), talkId, userId: viewer.userId, parentId, words, madeAt: now, changedAt: now },
    select: { id: true },
  });
  await recount(tx, talkId);
  await lookAt(turn, "reply", result.id);
  return { result };
}

/** The post a change is about: the talk, or one of its replies, which is locked after it. */
async function lockTarget(
  { tx, viewer, user }: Turn,
  { talk, talkId, replyId, held, maker }: Found,
  change: { kind: Change["kind"] },
) {
  if (!replyId) return { ...talk, talkId, replyId, held };
  // Staff see every reply, and so does the maker who reports one.
  const all = change.kind === "moderate" || (maker && change.kind === "report"),
    scope = all ? parentInView : await replyScope(tx, viewer, user, talkId, replyId);
  await tx.$queryRaw`SELECT id FROM "TalkReply" WHERE id = ${replyId} FOR UPDATE`;
  const reply = await tx.talkReply.findFirst({
    where: { id: replyId, talkId, user: active, AND: scope },
    select: { userId: true, changedAt: true, hiddenAt: true },
  });
  if (!reply || (reply.hiddenAt && (change.kind !== "delete" || reply.userId !== viewer.userId))) return null;
  return { ...reply, talkId, replyId, held };
}
type Target = NonNullable<Awaited<ReturnType<typeof lockTarget>>>;

async function like({ tx, viewer, now }: Turn, { talkId, replyId }: Target, { post, on }: Of<"like">): Promise<Effect> {
  const where = { ...post, userId: viewer.userId };
  if (on) await tx.talkLike.createMany({ data: [{ ...where, likedAt: now }], skipDuplicates: true });
  else await tx.talkLike.deleteMany({ where });
  const likeCount = await tx.talkLike.count({ where: { ...post, user: active } });
  if (replyId) await tx.talkReply.update({ where: { id: replyId }, data: { likeCount } });
  else await tx.talk.update({ where: { id: talkId }, data: { likeCount } });
  return { result: { on, likeCount } };
}

async function report(
  { tx, viewer: { userId }, now }: Turn,
  target: Target,
  { post, report }: Of<"report">,
): Promise<Effect> {
  if (target.userId === userId) return 403;
  const { talkId, replyId } = target,
    where = { ...post, userId };
  if (!report) await tx.talkReport.deleteMany({ where });
  else
    await tx.talkReport.upsert({
      where: replyId ? { userId_replyId: { userId, replyId } } : { userId_talkId: { userId, talkId } },
      create: { ...where, ...report, madeAt: now, changedAt: now },
      update: { ...report, changedAt: now },
      select: { id: true },
    });
  return { result: { reported: !!report } };
}

async function moderate({ tx, now }: Turn, target: Target, { post, decision, by }: Of<"moderate">): Promise<Effect> {
  const [kind, thingId] = keyOf(post);
  return decideReported(tx, {
    by,
    decision,
    at: now,
    post: { kind, thingId, userId: target.userId, changedAt: target.changedAt },
    held: target.held,
    whose: await whosePost(post, tx),
    reports: () => tx.talkReport.count({ where: { ...post, user: active } }),
    hide: data => mark(tx, post, target.talkId, data),
    close: down => closeReports(tx, post, down, target.userId, now),
  });
}

async function remove({ tx }: Turn, { talkId, replyId }: Target): Promise<Effect> {
  if (replyId) {
    await tx.talkReply.delete({ where: { id: replyId } });
    await recount(tx, talkId);
  } else await tx.talk.delete({ where: { id: talkId } });
  return { result: { deleted: true } };
}

async function edit(
  turn: Turn,
  { talkId, replyId, ...post }: Target,
  change: Of<"edit-talk" | "edit-reply">,
): Promise<Effect> {
  const { tx, now } = turn,
    changedAt = new Date(Math.max(now.getTime(), post.changedAt.getTime() + 1));
  if (change.kind === "edit-talk")
    await tx.talk.update({ where: { id: talkId }, data: { ...change.topic, changedAt } });
  else await tx.talkReply.update({ where: { id: change.replyId }, data: { words: change.words, changedAt } });
  await lookAt(turn, replyId ? "reply" : "talk", replyId ?? talkId);
  return { result: { changed: true } };
}

function fields(viewer: Reader) {
  return {
    id: true,
    madeAt: true,
    changedAt: true,
    hiddenAt: true,
    hiddenById: true,
    likeCount: true,
    userId: true,
    user: {
      select: {
        name: true,
        adultOn: true,
        makerPage: { select: { listed: true, name: true, handle: true, photoKey: true } },
      },
    },
    likes: { where: { userId: viewer?.userId ?? "", user: active }, select: { id: true } },
  } as const;
}
type Row = Prisma.TalkGetPayload<{ select: ReturnType<typeof fields> }>;

/** A topic or a reply with nothing in it, for one we are still checking. */
const unsaid = <T extends object>(row: T): T => ({
  ...row,
  ...("title" in row && { title: "", body: null }),
  ...("words" in row && { words: "" }),
});

function show<T extends Row>(
  { user, userId, likes, hiddenAt, hiddenById, ...row }: T,
  viewer: Reader,
  makerId: string,
  clock: Clock,
) {
  const page = user.makerPage?.listed ? user.makerPage : null,
    hidden = hiddenAs({ hiddenAt, hiddenById });
  return {
    ...(hidden === "checking" ? unsaid(row) : row),
    hidden,
    liked: likes.length > 0,
    mine: viewer?.userId === userId,
    writer: {
      name: page?.name ?? user.name,
      handle: page?.handle ?? null,
      maker: makerId === userId,
      photoKey: page && isAdultOn(user.adultOn, clock) ? page.photoKey : null,
    },
  };
}

const topic = { title: true, body: true, pinnedAt: true, closedAt: true, replyCount: true, lastReplyAt: true } as const;
function next(offset: number, length: number) {
  return length > pageSize ? btoa(String(offset + pageSize)) : null;
}

/** What a game's room list says of its talks. `fresh` was started by a player since a moment, and neither its maker nor anyone on the maker's team said anything in it yet. */
export async function makerTalkTally({ id: gameId, makerUserId }: { id: string; makerUserId: string }, since: Date) {
  const team = { in: await voicesOf(makerUserId) };
  const [count, fresh] = await Promise.all([
    prisma().talk.count({ where: { gameId, ...visible } }),
    prisma().talk.count({
      where: {
        gameId,
        ...visible,
        madeAt: { gte: since },
        NOT: { userId: team },
        closedAt: null,
        replies: { none: { userId: team } },
      },
    }),
  ]);
  return { count, fresh };
}

export function makerTalks(viewer: Reader, slug: string, sort: Sort, offset = 0, clock = systemClock) {
  return talkPage(viewer, slug, sort, offset, clock, true);
}

export function talksOf(viewer: Reader, slug: string, sort: Sort, offset = 0, clock = systemClock) {
  return talkPage(viewer, slug, sort, offset, clock, false);
}

async function talkPage(viewer: Reader, slug: string, sort: Sort, offset: number, clock: Clock, studio: boolean) {
  const db = prisma();
  const reader = studio ? null : (viewer?.userId ?? null);
  const [game, { muted }] = await Promise.all([
    db.game.findFirst({ where: { slug, ...live(viewer) }, select: gameFields }),
    apartOf(reader),
  ]);
  if (!game) return null;
  const makerId = game.makerUserId;
  if (studio && viewer?.userId !== makerId) return null;
  // Busy needs only the newest eligible timestamp per topic, using the (talkId, madeAt) index.
  const last =
    studio || sort !== "busy"
      ? sql`t."lastReplyAt"`
      : sql`(
    SELECT r."madeAt" ${countedReplies(reader)} ORDER BY r."madeAt" DESC LIMIT 1
  )`;
  const where = { gameId: game.id, ...readable(studio ? null : viewer), ...(sort === "maker" && { userId: makerId }) };
  // Busy orders by the start time when there are no replies. Prisma cannot order by COALESCE.
  const [total, ids] = await Promise.all([
    db.talk.count({ where }),
    db.$queryRaw<{ id: string }[]>(Prisma.sql`
    SELECT t.id FROM "Talk" t JOIN "User" u ON u.id = t."userId"
    WHERE t."gameId" = ${game.id} AND (t."hiddenAt" IS NULL OR t."userId" = ${reader}) AND u.status = 'active'
      AND ${apartSql(reader, Prisma.sql`u.id`)} AND u.id <> ALL(${[...muted]}::text[])
      AND (${sort !== "maker"} OR t."userId" = ${makerId})
    ORDER BY CASE WHEN ${sort === "busy"} THEN t."pinnedAt" END DESC NULLS LAST,
      CASE WHEN ${sort === "busy"} THEN COALESCE(${last}, t."madeAt") ELSE t."madeAt" END DESC,
      t.id DESC LIMIT ${pageSize + 1} OFFSET ${offset}`),
  ]);
  const shown = ids.slice(0, pageSize).map(r => r.id);
  const [rows, counts] = await Promise.all([
    db.talk.findMany({ where: { ...where, id: { in: shown } }, select: { ...fields(viewer), ...topic } }),
    studio ? null : replyCounts(shown, reader),
  ]);
  if (counts) adjustCounts(rows, counts);
  const order = ids.map(r => r.id);
  rows.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  return { total, talks: rows.map(row => show(row, viewer, makerId, clock)), next: next(offset, ids.length) };
}

// Restricted replies leave neither a number nor a timestamp behind. Ordinary
// blocks and mutes never affect stored aggregates. A talk we took down shows no replies.
type Counted = { id: string; replyCount: number; lastReplyAt: Date | null };
async function replyCounts(ids: string[], reader: string | null) {
  return ids.length
    ? prisma().$queryRaw<Counted[]>(sql`
    SELECT r."talkId" AS id, count(*)::int AS "replyCount", max(r."madeAt") AS "lastReplyAt"
    ${countedReplies(reader, ids)} GROUP BY r."talkId"`)
    : [];
}
function adjustCounts(rows: (Counted & { hiddenAt: Date | null })[], counts: Counted[]) {
  const byId = new Map(counts.map(row => [row.id, row]));
  for (const row of rows) {
    const result = row.hiddenAt ? undefined : byId.get(row.id);
    row.replyCount = result?.replyCount ?? 0;
    row.lastReplyAt = result?.lastReplyAt ?? null;
  }
}

/** What nobody took down, and a writer's own that we did, so they can ask us to look again. */
function readable(viewer: Reader) {
  return viewer ? { user: active, OR: [{ hiddenAt: null }, { userId: viewer.userId }] } : visible;
}

export async function thread(viewer: Reader, id: string, clock = systemClock) {
  const row = await prisma().talk.findFirst({
    where: { id, ...readable(viewer), user: await audience(viewer), game: live(viewer) },
    select: { ...fields(viewer), ...topic, game: { select: gameFields } },
  });
  if (!row) return null;
  adjustCounts([row], await replyCounts([row.id], viewer?.userId ?? null));
  const { game, ...post } = row;
  return { game: { slug: game.slug, name: game.name }, ...show(post, viewer, game.makerUserId, clock) };
}

export async function repliesOf(
  viewer: Reader,
  talkId: string,
  offset = 0,
  under: string | null = null,
  clock = systemClock,
) {
  const db = prisma();
  const user = await audience(viewer);
  const talk = await db.talk.findFirst({
    where: { id: talkId, ...visible, user, game: live(viewer) },
    select: { game: { select: gameFields } },
  });
  if (!talk) return null;
  if (under) {
    const scope = await replyScope(db, viewer, user, talkId, under);
    if (!(await db.talkReply.count({ where: { talkId, id: under, parentId: null, ...visible, AND: scope } })))
      return null;
  }
  // Bound the root page and each child preview separately, after filtering.
  const reader = viewer?.userId ?? null;
  const eligible = sql`SELECT r.id FROM "TalkReply" r JOIN "Talk" t ON t.id = r."talkId"
    JOIN "User" w ON w.id = r."userId" LEFT JOIN "TalkReply" p ON p.id = r."parentId"
    WHERE r."talkId" = ${talkId} AND w.status = 'active' AND (r."hiddenAt" IS NULL OR w.id = ${reader})
      AND (r."parentId" IS NULL OR p."hiddenAt" IS NULL)
      AND ${apartSql(reader, sql`w.id`)} AND w.id <> ALL(${user.id.notIn}::text[])
      AND ${visibleReplySql(reader)}`;
  const order = sql`ORDER BY r."madeAt", r.id LIMIT ${pageSize + 1}`;
  const ids = await db.$queryRaw<{ root: string; child: string | null }[]>(sql`
    SELECT roots.id AS root, children.id AS child
    FROM (${eligible} AND ${under ? sql`r."parentId" = ${under}` : sql`r."parentId" IS NULL`}
      ${order} OFFSET ${offset}) roots
    LEFT JOIN LATERAL (${eligible} AND r."parentId" = roots.id ${order}) children ON true`);
  const roots = [...new Set(ids.map(row => row.root))];
  const children = ids.flatMap(row => (row.child ? [row.child] : []));
  const select = { ...fields(viewer), words: true, parentId: true } as const;
  const orderBy = [{ madeAt: "asc" }, { id: "asc" }] satisfies Prisma.TalkReplyOrderByWithRelationInput[];
  const rows = await db.talkReply.findMany({
    where: { talkId, parentId: under, ...readable(viewer), id: { in: roots }, talk: visible },
    orderBy,
    take: pageSize + 1,
    select: {
      ...select,
      children: {
        where: { talkId, ...readable(viewer), id: { in: children }, parent: visible },
        orderBy,
        select,
        take: pageSize + 1,
      },
    },
  });
  const maker = talk.game.makerUserId;
  return {
    next: next(offset, rows.length),
    replies: rows.slice(0, pageSize).map(({ children, ...row }) => ({
      ...show(row, viewer, maker, clock),
      children: children.slice(0, pageSize).map(child => show(child, viewer, maker, clock)),
      next: next(0, children.length),
    })),
  };
}

const reports = {
  where: { user: active },
  select: { reason: true, note: true, changedAt: true },
  orderBy: { changedAt: "desc" },
} as const;

/** Shows a talk or a reply that was taken down, in the transaction of the second look, which holds its row. */
export async function undoHiddenPost(tx: Tx, post: Post) {
  const data = { hiddenAt: null, hiddenById: null, hiddenReason: null };
  if ("replyId" in post) {
    const { talkId } = await tx.talkReply.update({ where: { id: post.replyId }, data, select: { talkId: true } });
    await recount(tx, talkId);
  } else await tx.talk.update({ where: { id: post.talkId }, data });
}

/**
 * Everyone each post is about, by its kind and id. One that is gone isn't here. Taking a post down closes the reports on the
 * replies under it, so those count too.
 */
export async function whosePosts(
  posts: { kind: "talk" | "reply"; id: string }[],
  db: Tx = prisma(),
): Promise<Map<string, Whose>> {
  const ids = (of: "talk" | "reply") => ({ id: { in: posts.filter(({ kind }) => kind === of).map(({ id }) => id) } });
  const reports = { select: { userId: true } },
    game = { select: { makerUserId: true } },
    each = { id: true, userId: true, reports } as const;
  const under = { where: { reports: { some: {} } }, select: { userId: true, reports } } as const;
  const talks = await db.talk.findMany({ where: ids("talk"), select: { ...each, game, replies: under } });
  const replies = (
    await db.talkReply.findMany({
      where: ids("reply"),
      select: { ...each, talk: { select: { game } }, children: under },
    })
  ).filter(row => whole(row, "talk"));
  const whose = (
    { userId: writer, reports }: (typeof talks)[number] | (typeof replies)[number],
    below: (typeof talks)[number]["replies"],
    maker: string,
  ): Whose => ({
    writer,
    reporters: [...reports, ...below.flatMap(reply => reply.reports)].map(({ userId }) => userId),
    maker,
    under: below.map(({ userId }) => userId),
  });
  return new Map([
    ...talks.map(talk => ["talk " + talk.id, whose(talk, talk.replies, talk.game.makerUserId)] as const),
    ...replies.map(reply => ["reply " + reply.id, whose(reply, reply.children, reply.talk.game.makerUserId)] as const),
  ]);
}
const keyOf = (post: Post) =>
  "talkId" in post ? (["talk", post.talkId] as const) : (["reply", post.replyId] as const);
export async function whosePost(post: Post, db?: Tx): Promise<Whose> {
  const [kind, id] = keyOf(post);
  const whose = (await whosePosts([{ kind, id }], db)).get(kind + " " + id);
  if (!whose) throw new Error("the " + kind + " is gone");
  return whose;
}

export async function postCase(userId: string, post: Post) {
  if (!mayReadReports(await staffRolesOf(userId))) return null;
  const select = { reports, changedAt: true, userId: true, user: { select: { name: true } } } as const;
  const from = { select: { name: true, slug: true } };
  if ("talkId" in post) {
    const row = await prisma().talk.findFirst({
      where: { id: post.talkId, ...visible },
      select: { ...select, title: true, body: true, game: from },
    });
    if (!row?.reports.length) return null;
    return { ...row, version: row.changedAt.toISOString() };
  }
  const row = await prisma().talkReply.findFirst({
    where: { id: post.replyId, ...replyInView, talk: visible },
    select: { ...select, words: true, talk: { select: { game: from } } },
  });
  if (!whole(row, "talk") || !row.reports.length) return null;
  return { ...row, game: row.talk.game, version: row.changedAt.toISOString() };
}

export async function reportedTalks(userId: string) {
  if (!mayReadReports(await staffRolesOf(userId))) return null;
  const reported = { reports: { some: { user: active } } };
  const game = { select: { name: true, slug: true, makerUserId: true } },
    selves = await selvesOf(userId),
    mine = { in: [...selves] };
  // Taking a post down closes the reports on the replies under it, so theirs there make it their own too (`whosePost`).
  const under = {
    where: { reports: { some: {} }, OR: [{ userId: mine }, { reports: { some: { userId: mine } } }] },
    select: { userId: true, reports: { where: { userId: mine }, select: { userId: true } } },
  };
  const each = {
    id: true,
    userId: true,
    changedAt: true,
    reports: { where: { user: active }, select: { userId: true, madeAt: true } },
  };
  const talks = await prisma().talk.findMany({
    where: { ...visible, ...reported },
    select: { ...each, title: true, game, replies: under },
  });
  const replies = (
    await prisma().talkReply.findMany({
      where: { ...replyInView, talk: visible, ...reported },
      select: { ...each, words: true, talk: { select: { game } }, children: under },
    })
  ).filter(row => whole(row, "talk"));
  const row = (
    kind: "talk" | "reply",
    { id, userId: writer, changedAt, reports }: (typeof talks)[number] | (typeof replies)[number],
    words: string,
    { makerUserId, ...game }: (typeof talks)[number]["game"],
    below: (typeof talks)[number]["replies"],
  ) => ({
    kind,
    id,
    words,
    game,
    ...waitingSince(reports),
    version: changedAt.toISOString(),
    own: ownOf(
      {
        writer,
        reporters: [...reports, ...below.flatMap(reply => reply.reports)].map(report => report.userId),
        maker: makerUserId,
        under: below.map(reply => reply.userId),
      },
      selves,
    ),
  });
  return [
    ...talks.map(talk => row("talk", talk, talk.title, talk.game, talk.replies)),
    ...replies.map(reply =>
      row("reply", reply, [...reply.words].slice(0, 80).join(""), reply.talk.game, reply.children),
    ),
  ];
}
