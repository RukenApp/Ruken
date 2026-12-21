import { apartOf, apartSql, notApart } from "../people/people.ts";
import { systemClock, type Clock } from "../../lib/clock.ts";
import { prisma } from "../../lib/server/db.ts";
import { Prisma } from "../../lib/server/generated/prisma/client.ts";
import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import { isAdultOn, staffRolesOf } from "../accounts/accounts.ts";
import { actionLimit, fingerprint, receipted, recordOutcomes, type Player, type Refusal, type Result } from "../actions/actions.ts";
import { mayReadReports } from "../checks/checks.ts";
import { REPORT_LIMITS, visibleAges } from "../games/games.ts";
import { playedSecondsOf } from "../play/play.ts";
import type { Change, Post, Sort, TalkRepository } from "./ports.ts";
import { hiddenReplies } from "./visibility.ts";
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

async function restricted(viewer: Reader, scope: Prisma.Sql) {
  const rows = await prisma().$queryRaw<{ id: string; writer: string; starter: string; parent: string | null }[]>(Prisma.sql`
    SELECT r.id, r."userId" AS writer, t."userId" AS starter, p."userId" AS parent
    FROM "Talk" t JOIN "TalkReply" r ON r."talkId" = t.id
    LEFT JOIN "TalkReply" p ON p.id = r."parentId"
    WHERE ${scope}`);
  return [...await hiddenReplies(viewer?.userId ?? null, rows)];
}

async function replyScope(viewer: Reader, user: Prisma.UserWhereInput, talkId: string, target?: string) {
  const scope = target ? Prisma.sql`(r.id = ${target} OR r.id = (SELECT "parentId" FROM "TalkReply" WHERE id = ${target}))`
    : Prisma.sql`t.id = ${talkId}`;
  const id = { notIn: await restricted(viewer, scope) };
  return { user, id, OR: [{ parentId: null }, { parent: { user, id, hiddenAt: null } }] };
}

async function limit(change: Change, userId: string, clock: Clock) {
  const limiter = createRateLimiter(prisma(), clock);
  const bucket = change.kind === "start" ? "talk" : change.kind;
  if (bucket !== "talk" && bucket !== "reply" && bucket !== "report") return actionLimit(limiter, userId);
  const hour = 3600000;
  const limits = bucket === "report" ? REPORT_LIMITS.rules : [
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
  const target = change.kind === "start" ? { id: change.gameId } : { talks: { some: { id: change.talkId, ...visible } } };
  const game = await prisma().game.findFirst({ where: { ...live(viewer), ...target }, select: gameFields });
  if (!game || game.makerUserId === viewer.userId) return null;
  return { gameId: game.id, ...(await playedSecondsOf(viewer.userId, game.id)) };
}

export function talkRepository(clock = systemClock, nextId?: () => string): TalkRepository {
  return {
    game: (viewer, slug) => prisma().game.findFirst({ where: { slug, ...live(viewer) }, select: { id: true } }),
    async save(viewer, id, change) {
      const { userId } = viewer;
      if (change.kind === "moderate" && !mayReadReports(await staffRolesOf(userId))) return 404;
      let played: Awaited<ReturnType<typeof playedGame>> = null;
      const bypass = change.kind === "moderate" || change.kind === "pin" || change.kind === "closed";
      const user = bypass ? active : await audience(viewer);
      const target = change.kind === "reply" ? change.under : "post" in change && "replyId" in change.post
        ? change.post.replyId : change.kind === "edit-reply" ? change.replyId : null;
      let scope: Prisma.TalkReplyWhereInput = parentInView;
      if (target && !bypass) {
        const row = await prisma().talkReply.findUnique({ where: { id: target }, select: { talkId: true } });
        scope = row ? await replyScope(viewer, user, row.talkId, target) : { id: { in: [] } };
      }
      const kind = "talk-" + change.kind;
      return receipted({ userId, id, kind, fingerprint: await fingerprint(kind, change),
        limit: async () => {
          const result = await limit(change, userId, clock);
          if (result.allowed) played = await playedGame(viewer, change);
          return result;
        } },
      (tx, now) => apply(tx, viewer, change, now, played, user, scope, nextId), clock);
    },
  };
}

async function recount(tx: Tx, talkId: string) {
  const rows = await tx.talkReply.aggregate({ where: { talkId, ...replyInView }, _count: true, _max: { madeAt: true } });
  await tx.talk.update({ where: { id: talkId }, data: { replyCount: rows._count, lastReplyAt: rows._max.madeAt } });
}

async function apply(tx: Tx, viewer: Player, change: Change, now: Date, played: Awaited<ReturnType<typeof playedGame>>,
  user: Prisma.UserWhereInput, scope: Prisma.TalkReplyWhereInput, nextId?: () => string): Promise<Refusal | { result: Result }> {
  const { userId } = viewer;
  const dates = { madeAt: now, changedAt: now };
  const writer = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM "User" WHERE id = ${userId} AND status = 'active' FOR SHARE`;
  if (!writer.length) return 404;
  if (change.kind === "start") {
    const game = await tx.game.findFirst({ where: { id: change.gameId, ...live(viewer) }, select: gameFields });
    if (!game) return 404;
    if (!mayPost(game.makerUserId === userId, played?.gameId === game.id ? played.seconds : 0)) return 403;
    return { result: await tx.talk.create({ data: { id: nextId?.(), gameId: game.id, userId, ...change.topic, ...dates },
      select: { id: true } }) };
  }

  // Always lock the talk before a reply, matching account deletion. Recheck visibility after waiting.
  const post = "post" in change ? change.post : change;
  const replyId = "replyId" in post ? post.replyId : null;
  const talkId = "talkId" in post ? post.talkId : (await tx.talkReply.findUnique({
    where: { id: post.replyId }, select: { talkId: true },
  }))?.talkId;
  if (!talkId) return 404;
  await tx.$queryRaw`SELECT id FROM "Talk" WHERE id = ${talkId} FOR UPDATE`;
  const talk = await tx.talk.findFirst({
    where: { id: talkId, user, ...(change.kind !== "moderate" && { game: live(viewer) }) },
    select: { userId: true, gameId: true, game: { select: gameFields }, closedAt: true, pinnedAt: true,
      changedAt: true, hiddenAt: true } });
  if (!talk || talk.hiddenAt && (replyId || change.kind !== "delete" || talk.userId !== userId)) return 404;
  const maker = talk.game.makerUserId === userId;
  if (change.kind === "report" && change.gameId && change.gameId !== talk.gameId) return 404;
  if (change.kind === "pin" || change.kind === "closed") {
    if (!maker || talk.gameId !== change.gameId) return 404;
    const field = change.kind === "pin" ? "pinnedAt" : "closedAt";
    await tx.talk.update({ where: { id: talkId }, data: { [field]: change.on ? talk[field] ?? now : null } });
    return { result: { on: change.on } };
  }
  if (change.kind === "reply") {
    const parent = change.under && await tx.talkReply.findFirst({
      where: { id: change.under, talkId, ...replyInView, AND: scope }, select: { id: true, parentId: true },
    });
    if (change.under && !parent) return 404;
    if (talk.closedAt) return 409;
    if (!mayPost(maker, played?.gameId === talk.gameId ? played.seconds : 0)) return 403;
    const parentId = parent ? parent.parentId ?? parent.id : null;
    const result = await tx.talkReply.create({ data: { id: nextId?.(), talkId, userId, parentId, words: change.words, ...dates },
      select: { id: true } });
    await recount(tx, talkId);
    return { result };
  }

  let target: Pick<typeof talk, "userId" | "changedAt" | "hiddenAt"> = talk;
  if (replyId) {
    await tx.$queryRaw`SELECT id FROM "TalkReply" WHERE id = ${replyId} FOR UPDATE`;
    const reply = await tx.talkReply.findFirst({ where: { id: replyId, talkId, user: active, AND: scope },
      select: { userId: true, changedAt: true, hiddenAt: true } });
    if (!reply || reply.hiddenAt && (change.kind !== "delete" || reply.userId !== userId)) return 404;
    target = reply;
  }
  const own = userId === target.userId;
  if (change.kind === "like") {
    const where = { ...change.post, userId };
    if (change.on) await tx.talkLike.createMany({ data: [{ ...where, likedAt: now }], skipDuplicates: true });
    else await tx.talkLike.deleteMany({ where });
    const likeCount = await tx.talkLike.count({ where: { ...change.post, user: active } });
    if (replyId) await tx.talkReply.update({ where: { id: replyId }, data: { likeCount } });
    else await tx.talk.update({ where: { id: talkId }, data: { likeCount } });
    return { result: { on: change.on, likeCount } };
  }
  if (change.kind === "report") {
    if (own) return 403;
    const where = { ...change.post, userId };
    if (!change.report) await tx.talkReport.deleteMany({ where });
    else await tx.talkReport.upsert({
      where: replyId ? { userId_replyId: { userId, replyId } } : { userId_talkId: { userId, talkId } },
      create: { ...where, ...change.report, ...dates }, update: { ...change.report, changedAt: now }, select: { id: true },
    });
    return { result: { reported: !!change.report } };
  }
  if (change.kind === "moderate") {
    const { decision } = change;
    if (target.changedAt.toISOString() !== decision.version) return 409;
    if (!await tx.talkReport.count({ where: { ...change.post, user: active } })) return 404;
    const down = decision.action === "take-down";
    if (down) {
      const data = { hiddenAt: now, hiddenById: userId, hiddenReason: decision.reason };
      if (replyId) {
        await tx.talkReply.update({ where: { id: replyId }, data });
        await recount(tx, talkId);
      } else await tx.talk.update({ where: { id: talkId }, data });
    }
    const descendants = replyId ? { parentId: replyId } : { talkId };
    const where = down ? { OR: [change.post, { reply: descendants }] } : change.post;
    const reports = await tx.talkReport.findMany({ where, select: {
      userId: true, talkId: true, replyId: true, reply: { select: { userId: true } },
    } });
    const primary = new Set(reports.filter(r => replyId ? r.replyId === replyId : r.talkId === talkId).map(r => r.userId));
    await recordOutcomes(tx, [...primary], replyId ? "reply" : "talk", down ? "taken_down" : "left_up", now, target.userId);
    if (down) {
      const others = reports.filter(r => r.replyId && !primary.has(r.userId) && r.userId !== r.reply?.userId);
      await recordOutcomes(tx, others.map(r => r.userId), "reply", "taken_down", now);
    }
    await tx.talkReport.deleteMany({ where });
    return { result: { hidden: down } };
  }
  if (!own) return 403;
  if (change.kind === "delete") {
    if (replyId) {
      await tx.talkReply.delete({ where: { id: replyId } });
      await recount(tx, talkId);
    } else await tx.talk.delete({ where: { id: talkId } });
    return { result: { deleted: true } };
  }
  const changedAt = new Date(Math.max(now.getTime(), target.changedAt.getTime() + 1));
  if (change.kind === "edit-talk") await tx.talk.update({ where: { id: talkId }, data: { ...change.topic, changedAt } });
  if (change.kind === "edit-reply") await tx.talkReply.update({ where: { id: change.replyId }, data: { words: change.words, changedAt } });
  return { result: { changed: true } };
}

function fields(viewer: Reader) {
  return {
    id: true, madeAt: true, changedAt: true, hiddenAt: true, likeCount: true, userId: true,
    user: { select: { name: true, adultOn: true, makerPage: { select: { listed: true, name: true, handle: true, photoKey: true } } } },
    likes: { where: { userId: viewer?.userId ?? "", user: active }, select: { id: true } },
  } as const;
}
type Row = Prisma.TalkGetPayload<{ select: ReturnType<typeof fields> }>;

function show<T extends Row>({ user, userId, likes, hiddenAt, ...row }: T, viewer: Reader, makerId: string, clock: Clock) {
  const page = user.makerPage?.listed ? user.makerPage : null;
  return {
    ...row, hidden: !!hiddenAt, liked: likes.length > 0, mine: viewer?.userId === userId,
    writer: { name: page?.name ?? user.name, handle: page?.handle ?? null, maker: makerId === userId,
      photoKey: page && isAdultOn(user.adultOn, clock) ? page.photoKey : null },
  };
}

const topic = { title: true, body: true, pinnedAt: true, closedAt: true, replyCount: true, lastReplyAt: true } as const;
function next(offset: number, length: number) {
  return length > pageSize ? btoa(String(offset + pageSize)) : null;
}

export async function talksOf(viewer: Reader, slug: string, sort: Sort, offset = 0, clock = systemClock) {
  const db = prisma();
  const game = await db.game.findFirst({ where: { slug, ...live(viewer) }, select: gameFields });
  if (!game) return null;
  const makerId = game.makerUserId;
  const studio = viewer?.userId === makerId && import.meta.env?.SSR &&
    /^\/(make|api\/v1)\//.test((await import("$app/server")).getRequestEvent().url.pathname);
  const reader = studio ? null : viewer?.userId ?? null;
  const { muted } = await apartOf(reader);
  const hidden = !studio && sort === "busy" ? await restricted(viewer, Prisma.sql`t."gameId" = ${game.id}`) : [];
  const last = !hidden.length ? Prisma.sql`t."lastReplyAt"` : Prisma.sql`(
    SELECT max(r."madeAt") FROM "TalkReply" r JOIN "User" w ON w.id = r."userId"
    LEFT JOIN "TalkReply" p ON p.id = r."parentId" LEFT JOIN "User" a ON a.id = p."userId"
    WHERE r."talkId" = t.id AND w.status = 'active' AND r."hiddenAt" IS NULL AND r.id <> ALL(${hidden}::text[])
      AND (r."parentId" IS NULL OR (p."hiddenAt" IS NULL AND a.status = 'active' AND p.id <> ALL(${hidden}::text[])))
  )`;
  const where = { gameId: game.id, ...visible, ...(sort === "maker" && { userId: makerId }) };
  const total = await db.talk.count({ where });
  // Busy orders by the start time when there are no replies. Prisma cannot order by COALESCE.
  const ids = await db.$queryRaw<{ id: string }[]>(Prisma.sql`
    SELECT t.id FROM "Talk" t JOIN "User" u ON u.id = t."userId"
    WHERE t."gameId" = ${game.id} AND t."hiddenAt" IS NULL AND u.status = 'active'
      AND ${apartSql(reader, Prisma.sql`u.id`)} AND u.id <> ALL(${[...muted]}::text[])
      AND (${sort !== "maker"} OR t."userId" = ${makerId})
    ORDER BY CASE WHEN ${sort === "busy"} THEN t."pinnedAt" END DESC NULLS LAST,
      CASE WHEN ${sort === "busy"} THEN COALESCE(${last}, t."madeAt") ELSE t."madeAt" END DESC,
      t.id DESC LIMIT ${pageSize + 1} OFFSET ${offset}`);
  const rows = await db.talk.findMany({ where: { ...where, id: { in: ids.slice(0, pageSize).map(r => r.id) } },
    select: { ...fields(viewer), ...topic } });
  if (!studio && sort !== "busy") hidden.push(...await restricted(viewer, Prisma.sql`t.id = ANY(${rows.map(r => r.id)}::text[])`));
  if (hidden.length) await adjustCounts(rows, hidden);
  const order = ids.map(r => r.id);
  rows.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  return { total, talks: rows.map(row => show(row, viewer, makerId, clock)), next: next(offset, ids.length) };
}

// Restricted replies leave neither a number nor a timestamp behind. Ordinary
// blocks and mutes never affect stored aggregates.
async function adjustCounts(rows: { id: string; replyCount: number; lastReplyAt: Date | null }[], hidden: string[]) {
  const grouped = await prisma().talkReply.groupBy({ by: ["talkId"], where: {
    talkId: { in: rows.map(r => r.id) }, ...replyInView, id: { notIn: hidden }, NOT: { parentId: { in: hidden, not: null } },
  }, _count: true, _max: { madeAt: true } });
  for (const row of rows) {
    const group = grouped.find(g => g.talkId === row.id);
    row.replyCount = group?._count ?? 0;
    row.lastReplyAt = group?._max.madeAt ?? null;
  }
}

function readable(viewer: Reader) {
  return viewer ? { user: active, OR: [{ hiddenAt: null }, { userId: viewer.userId }] } : visible;
}

export async function thread(viewer: Reader, id: string, clock = systemClock) {
  const row = await prisma().talk.findFirst({ where: { id, ...readable(viewer), user: await audience(viewer), game: live(viewer) },
    select: { ...fields(viewer), ...topic, game: { select: gameFields } } });
  if (!row) return null;
  const hidden = await restricted(viewer, Prisma.sql`t.id = ${id}`);
  if (hidden.length) await adjustCounts([row], hidden);
  const { game, ...post } = row;
  return { game: { slug: game.slug, name: game.name }, ...show(post, viewer, game.makerUserId, clock),
    ...(post.hiddenAt && { replyCount: 0, lastReplyAt: null }) };
}

export async function repliesOf(viewer: Reader, talkId: string, offset = 0, under: string | null = null, clock = systemClock) {
  const db = prisma();
  const user = await audience(viewer);
  const talk = await db.talk.findFirst({ where: { id: talkId, ...visible, user, game: live(viewer) },
    select: { game: { select: gameFields } } });
  if (!talk) return null;
  const scope = await replyScope(viewer, user, talkId);
  if (under && !await db.talkReply.count({ where: { talkId, id: under, parentId: null, ...visible, AND: scope } })) return null;
  const select = { ...fields(viewer), words: true, parentId: true } as const;
  const orderBy = [{ madeAt: "asc" }, { id: "asc" }] satisfies Prisma.TalkReplyOrderByWithRelationInput[];
  const rows = await db.talkReply.findMany({
    where: { talkId, parentId: under, ...readable(viewer), AND: [scope, { talk: visible }] },
    orderBy, skip: offset, take: pageSize + 1,
    select: { ...select, children: { where: { talkId, ...readable(viewer), AND: scope, parent: visible }, orderBy, select, take: pageSize + 1 } },
  });
  const maker = talk.game.makerUserId;
  return { next: next(offset, rows.length), replies: rows.slice(0, pageSize).map(({ children, ...row }) => ({
    ...show(row, viewer, maker, clock), children: children.slice(0, pageSize).map(child => show(child, viewer, maker, clock)),
    next: next(0, children.length),
  })) };
}

const reports = { where: { user: active }, select: { reason: true, note: true, changedAt: true },
  orderBy: { changedAt: "desc" } } as const;

export async function postCase(userId: string, post: Post) {
  if (!mayReadReports(await staffRolesOf(userId))) return null;
  const select = { reports, changedAt: true, user: { select: { name: true } } } as const;
  const game = { select: { name: true, slug: true } };
  if ("talkId" in post) {
    const row = await prisma().talk.findFirst({ where: { id: post.talkId, ...visible },
      select: { ...select, title: true, body: true, game } });
    return row?.reports.length ? { ...row, version: row.changedAt.toISOString() } : null;
  }
  const row = await prisma().talkReply.findFirst({ where: { id: post.replyId, ...replyInView, talk: visible },
    select: { ...select, words: true, talk: { select: { game } } } });
  return row?.reports.length ? { ...row, version: row.changedAt.toISOString() } : null;
}

export async function reportedTalks(userId: string) {
  if (!mayReadReports(await staffRolesOf(userId))) return null;
  const reported = { reports: { some: { user: active } } };
  const count = { select: { reports: { where: { user: active } } } };
  const game = { select: { name: true, slug: true } };
  const talks = await prisma().talk.findMany({ where: { ...visible, ...reported },
    select: { id: true, title: true, game, _count: count } });
  const replies = await prisma().talkReply.findMany({ where: { ...replyInView, talk: visible, ...reported },
    select: { id: true, words: true, talk: { select: { game } }, _count: count } });
  return [
    ...talks.map(row => ({ kind: "talk" as const, id: row.id, words: row.title, game: row.game, count: row._count.reports })),
    ...replies.map(row => ({ kind: "reply" as const, id: row.id, words: [...row.words].slice(0, 80).join(""), game: row.talk.game, count: row._count.reports })),
  ];
}
