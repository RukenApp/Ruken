import { systemClock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { createRateLimiter } from "../../../lib/server/rate-limit.ts";
import { decided, type Decider } from "../../actions/actions.ts";
import { REPORT_LIMITS } from "../../games/games.ts";
import { appendRecord, callVerdict, chicagoDay } from "../../record/record.ts";
import { gate } from "../gates.ts";
import type { SeenPost } from "../ports.ts";
import type { ReportAnswer } from "../reports.ts";
import { clipIdOf, harmHides, type OpenHarm, type PostReport } from "../states.ts";
import { turn } from "./channels.ts";
import { tellCreator } from "./notices.ts";
import { openHarmOn, postForCase, seenPosts } from "./posts.ts";

type Tx = Prisma.TransactionClient;
type Case = NonNullable<Awaited<ReturnType<typeof postForCase>>>;
type Said = { reason: PostReport; note: string | null };

export async function reportLimit(userId: string, clock = systemClock) {
  const limiter = createRateLimiter(prisma(), clock);
  for (const { name, rule } of REPORT_LIMITS.rules) {
    const result = await limiter.hit(`api:report:${name}:${userId}`, rule);
    if (!result.allowed) return result;
  }
  return { allowed: true } as const;
}

// A hidden post has no new SeenPost. Its reporter may still correct their own open report.
export async function openReportOf(root: Parameters<typeof gate>[0], userId: string, postId: string) {
  const row = await prisma().creatorReport.findFirst({
    where: { userId, postId, closedAt: null },
    select: { id: true },
  });
  if (!row) return null;
  const post = await postForCase(prisma(), postId, false);
  return post && gate(root, "/api/creators/posts/[post=id]/report", post.kind)
    ? { reportId: row.id, post: postId }
    : null;
}

export function reportPost(
  userId: string,
  seen: SeenPost | NonNullable<Awaited<ReturnType<typeof openReportOf>>>,
  said: Said,
  clock = systemClock,
) {
  return prisma().$transaction(async (tx): Promise<"kept" | "answered" | "own" | "told" | "missing"> => {
    const { post: postId } = seen;
    const post = await postForCase(tx, postId);
    if (!post || post.state === "deleted") return "missing";
    if (post.creatorUserId === userId) return "own";
    const mine = await tx.creatorReport.findMany({ where: { userId, postId } });
    if ("reportId" in seen && !mine.some(row => row.id === seen.reportId && !row.closedAt)) return "answered";
    const child = mine.find(row => row.reason === "child"),
      other = mine.find(row => row.reason !== "child");
    // A lone harm report can be corrected. A new harm report beside an ordinary one has its own row.
    const previous = said.reason === "child" ? child : (other ?? (child?.closedAt ? undefined : child));
    if (previous?.closedAt) return "answered";
    if (!["shown", "live", "ended"].includes(post.state)) return "missing";
    if (said.reason === "child" && child && !child.closedAt && other && !other.closedAt) return "told";
    const changedAt = new Date(clock.epochMs());
    if (previous) await tx.creatorReport.update({ where: { id: previous.id }, data: { ...said, changedAt } });
    else await tx.creatorReport.create({ data: { userId, postId, ...said, madeAt: changedAt, changedAt } });
    return "kept";
  });
}

const whose = (post: Case) => ({
  writer: post.creatorUserId,
  maker: post.game.makerUserId,
  reporters: post.reports.map(row => row.userId),
});
const stopped = (tx: Tx, postId: string) => tx.streamsStopped.findFirst({ where: { postId, endedAt: null } });

async function pendingAppeal(tx: Tx, post: Case) {
  return (
    post.kind === "clip" &&
    !!post.downAt &&
    !!(await tx.appeal.count({
      where: {
        subjectKind: "fan_clip",
        subjectId: post.id + "." + post.downAt.getTime(),
        decidedAt: null,
      },
    }))
  );
}

export async function putBack(tx: Tx, postId: string, downAt: Date, now: Date) {
  const post = await postForCase(tx, postId);
  if (post?.state !== "taken_down" || post.downAt?.getTime() !== downAt.getTime()) return false;
  await tx.creatorPost.update({
    where: { id: postId },
    data: {
      state: post.kind === "clip" ? "shown" : "ended",
      why: null,
      downAt: null,
      downById: null,
    },
  });
  await tx.creatorReport.updateMany({
    where: { postId, closedAt: downAt, closedAs: "taken_down" },
    data: { closedAs: "left_up" },
  });
  if (post.kind === "clip")
    await tellCreator(tx, post.creatorUserId, { kind: "shown", postId, gameId: post.gameId }, now);
  return true;
}

export function answerReport(by: Decider, postId: string, answer: ReportAnswer, clock = systemClock) {
  return prisma().$transaction(async (tx): Promise<"done" | "missing" | "changed" | "own"> => {
    const before = await postForCase(tx, postId, false);
    if (!before) return "missing";
    await turn(tx, before.creatorUserId);
    const post = await postForCase(tx, postId);
    if (!post || !(await tx.creatorReport.count({ where: { postId } }))) return "missing";
    const back = "putBack" in answer,
      why = "takeDown" in answer ? answer.takeDown : undefined;
    if (back ? post.state !== "taken_down" : !post.reports.length || !["shown", "live", "ended"].includes(post.state))
      return "changed";
    if (by.job !== "owner" && post.creatorUserId === by.actorId) return "own";
    const press = await decided(tx, by, whose(post));
    if (!press) return "own";
    const last = why
      ? await tx.creatorReport.findFirst({
          where: { postId, closedAt: { not: null } },
          orderBy: { closedAt: "desc" },
          select: { closedAt: true },
        })
      : null;
    const at = new Date(Math.max(clock.epochMs(), last?.closedAt ? +last.closedAt + 1 : 0)),
      userId = post.creatorUserId;
    if (back) {
      if (await pendingAppeal(tx, post)) return "changed";
      if (!post.downAt || !(await putBack(tx, postId, post.downAt, at))) return "changed";
    } else {
      if (why) {
        await tx.creatorPost.update({
          where: { id: postId },
          data: { state: "taken_down", why, downById: by.actorId, downAt: at },
        });
        await tellCreator(tx, userId, { kind: "taken_down", why, postId, gameId: post.gameId }, at);
        if (post.kind === "stream") {
          await tx.liveStream.updateMany({ where: { postId, endedAt: null }, data: { endedAt: at } });
          if (!(await stopped(tx, postId))) {
            await tx.streamsStopped.create({ data: { userId, postId, at } });
            await tellCreator(tx, userId, { kind: "streams_stopped", postId }, at);
          }
        }
      }
      await tx.creatorReport.updateMany({
        where: { postId, closedAt: null },
        data: { closedAt: at, closedAs: why ? "taken_down" : "left_up" },
      });
    }
    await appendRecord(tx, {
      actor: "person",
      ...press,
      at,
      room: "reports",
      subjectKind: post.kind === "clip" ? "fan_clip" : "stream",
      subjectId: postId,
      action: back ? "report.put_back" : why ? "report.take_down" : "report.leave_up",
      why,
    });
    return "done";
  });
}

export function letChannelOn(by: Decider, postId: string, clock = systemClock) {
  return prisma().$transaction(async (tx): Promise<"on" | "others" | "locked" | "none"> => {
    const first = await postForCase(tx, postId, false);
    if (first?.kind !== "stream") return "none";
    const userId = first.creatorUserId;
    await turn(tx, userId);
    const post = await postForCase(tx, postId);
    if (!post || (by.job !== "owner" && post.creatorUserId === by.actorId)) return "none";
    const stop = await stopped(tx, postId);
    if (!stop) return "none";
    if (post.state === "locked") return "locked";
    const press = await decided(tx, by, whose(post));
    if (!press) return "none";
    const at = new Date(clock.epochMs());
    const ended = await tx.streamsStopped.updateMany({
      where: { postId, at: stop.at, endedAt: null },
      data: { endedAt: at, endedById: by.actorId },
    });
    if (!ended.count) return "none";
    await appendRecord(tx, {
      actor: "person",
      ...press,
      at,
      room: "reports",
      subjectKind: "stream",
      subjectId: postId,
      action: "streams.on",
    });
    if (await tx.streamsStopped.count({ where: { userId, endedAt: null } })) return "others";
    await tellCreator(tx, userId, { kind: "streams_on" }, at);
    return "on";
  });
}

export const fanDecisionSql =
  () => Prisma.sql`EXISTS (SELECT 1 FROM "CreatorPost" p JOIN "FanClip" c ON c."postId" = p.id
  WHERE p.kind = 'clip' AND p."creatorUserId" = a."userId" AND p.id = split_part(a."subjectId", '.', 1)
  AND (p.state = 'taken_down' AND floor(extract(epoch FROM p."downAt") * 1000)::bigint::text = split_part(a."subjectId", '.', 2)
    OR p.state = 'sent_back' AND c."encodedAt" IS NOT NULL AND a."subjectId" = p.id || '.' || c.round))`;

export const fanMakerSql =
  () => Prisma.sql`(SELECT g."makerUserId" FROM "CreatorPost" p JOIN "Game" g ON g.id = p."gameId"
  WHERE p.state = 'taken_down' AND p.id = split_part(a."subjectId", '.', 1))`;

export async function creatorCases() {
  const db = prisma();
  const reports = await db.creatorReport.findMany({
    where: { closedAt: null },
    orderBy: { madeAt: "asc" },
    select: {
      postId: true,
      madeAt: true,
      reason: true,
      post: { select: { kind: true, game: { select: { name: true } } } },
    },
  });
  const stops = await db.streamsStopped.findMany({
    where: { endedAt: null, post: { state: { not: "locked" } } },
    select: { postId: true, at: true, post: { select: { kind: true, game: { select: { name: true } } } } },
  });
  const rows = new Map<
    string,
    { id: string; kind: Case["kind"]; game: string; since: Date; count: number; harm: boolean }
  >();
  for (const { postId: id, at, post } of stops)
    rows.set(id, { id, kind: post.kind, game: post.game.name, since: at, count: 0, harm: false });
  for (const { postId: id, madeAt, reason, post } of reports) {
    const row = rows.get(id) ?? { id, kind: post.kind, game: post.game.name, since: madeAt, count: 0, harm: false };
    if (!row.count) row.since = madeAt;
    row.count++;
    row.harm ||= reason === "child";
    rows.set(id, row);
  }
  return [...rows.values()].sort((a, b) => Number(b.harm) - Number(a.harm) || +a.since - +b.since);
}

// Reconstruct the guard at submission from retained answers. Never count a repeat on an answered post.
async function priorHides(userId: string, id: string, before: Date) {
  const [row] = await prisma().$queryRaw<{ n: number; harm: OpenHarm[] }[]>(Prisma.sql`
    SELECT count(DISTINCT r."postId")::int AS n, ${openHarmOn(Prisma.sql`ARRAY[${id}]::text[]`)} AS harm FROM "CreatorReport" r JOIN "CreatorPost" p ON p.id = r."postId"
    WHERE p."creatorUserId" = ${userId} AND p.id <> ${id} AND r.reason = 'child' AND r."madeAt" < ${before}
      AND NOT EXISTS (SELECT 1 FROM "CreatorReport" b WHERE b."postId" = p.id AND b.reason = 'child'
        AND b."closedAt" < r."madeAt" AND b."closedAs" <> 'gone')
      AND (SELECT b."closedAs" FROM "CreatorReport" b WHERE b."userId" = r."userId" AND b.reason = 'child'
        AND b."closedAt" < r."madeAt" AND b."closedAs" <> 'gone' ORDER BY b."closedAt" DESC, b.id DESC LIMIT 1) IS DISTINCT FROM 'left_up'`);
  return { prior: row?.n ?? 0, hiding: harmHides(row?.harm ?? []) };
}

/** How many of the accounts that reported it were made today, and the most that signed in from one address. */
function alikeIn(users: { createdAt: Date; sessions: { ipAddress: string | null }[] }[], clock: typeof systemClock) {
  const day = chicagoDay(new Date(clock.epochMs())).day,
    addresses = new Map<string, number>();
  // Signed-out or deleted sessions aren't retained. Count each account once at each remaining address.
  for (const { sessions } of users)
    for (const ip of new Set(sessions.map(session => session.ipAddress)))
      if (ip) addresses.set(ip, (addresses.get(ip) ?? 0) + 1);
  return {
    today: users.filter(user => chicagoDay(user.createdAt).day === day).length,
    same: Math.max(0, ...addresses.values()),
  };
}

/** What our AI said of a clip, if it looked. */
async function clipVerdict(id: string, round: number) {
  const look = await prisma().aiLook.findUnique({
    where: { kind_thingId: { kind: "fan_clip", thingId: clipIdOf(id, round) } },
    select: { aiCallId: true },
  });
  return look?.aiCallId ? callVerdict(look.aiCallId) : null;
}

export async function creatorCase(root: Parameters<typeof seenPosts>[0], id: string, clock = systemClock) {
  const db = prisma(),
    post = await postForCase(db, id, false);
  if (!post) return null;
  const stop = await stopped(db, id);
  const rows = await db.creatorReport.findMany({
    where: { postId: id },
    orderBy: { madeAt: "asc" },
    select: {
      reason: true,
      note: true,
      madeAt: true,
      closedAt: true,
      userId: true,
      user: {
        select: { createdAt: true, sessions: { where: { ipAddress: { not: null } }, select: { ipAddress: true } } },
      },
    },
  });
  if (!rows.length && !stop) return null;
  const open = rows.filter(row => !row.closedAt),
    reports = open.length ? open : rows;
  const accounts = new Map(reports.map(row => [row.userId, row.user])),
    { today, same } = alikeIn([...accounts.values()], clock);
  const seen = (await seenPosts(root, "reports", [id], clock)).get(id);
  const harm = open.find(row => row.reason === "child");
  const { prior, hiding } = harm ? await priorHides(post.creatorUserId, id, harm.madeAt) : { prior: 0, hiding: false };
  const creator = await db.user.findUniqueOrThrow({ where: { id: post.creatorUserId }, select: { name: true } });
  const days = await db.postDay.aggregate({ where: { postId: id }, _sum: { watched: true } });
  const ai = post.clip ? await clipVerdict(id, post.clip.round) : null;
  const size = post.clip?.sizes.toSorted((a, b) => a - b)[0];
  return {
    video: seen?.round && size ? `/media/fan/${id}/${seen.round}/${size}.mp4` : null,
    caption: seen ? (post.clip?.says ?? null) : null,
    id,
    kind: post.kind,
    game: post.game.name,
    state: post.state,
    name: creator.name,
    watched: Number(days._sum.watched ?? 0),
    whose: whose(post),
    round: post.clip?.round ?? null,
    stream: seen?.state === "live" ? (post.stream?.channel?.name ?? null) : null,
    place: post.stream?.place ?? null,
    appealed: await pendingAppeal(db, post),
    stopped: !!stop,
    open: !!open.length,
    today,
    accounts: accounts.size,
    same,
    prior,
    ai,
    hiding,
    reports: reports.map(({ reason, note }) => ({ reason, note })),
  };
}
