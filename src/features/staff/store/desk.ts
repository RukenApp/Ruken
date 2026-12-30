import { DELETION_WAIT_DAYS } from "../../../lib/account-rules.ts";
import { systemClock } from "../../../lib/clock.ts";
import { creatorCases, heldClips } from "../../creators/creators.ts";
import { prisma } from "../../../lib/server/db.ts";
import { createRateLimiter, type RateLimitResult } from "../../../lib/server/rate-limit.ts";
import { whole } from "../../../lib/whole.ts";
import { WAITING } from "../../profiles/profiles.ts";
import {
  appendRecord,
  recordAiCall,
  recordLines,
  settle,
  type AiHold,
  type FreeAiCall,
  type RecordLine,
} from "../../record/record.ts";
import { stillOnStaff, type Presser } from "./access.ts";
import { hiddenPosts } from "./ai.ts";
import { notOnCards, waitingCare, waitingFlags } from "./reads.ts";

// What the Desk says waits (staff spec, section 7.1), and what somebody asked the staff AI there (section 6.4).

/** How many things wait, and since when the oldest has, when that is known. */
export interface Count {
  n: number;
  since: string | null;
}
export function countOf(waits: (Date | string)[]): Count {
  const [oldest] = waits.map(at => new Date(at).toISOString()).sort();
  return { n: waits.length, since: oldest ?? null };
}

/** What is reported and not decided, as the Reports room lists it: one for each thing, however many people reported it. */
export async function reportsWaiting(): Promise<Count> {
  const db = prisma(),
    active = { user: { status: "active" as const } },
    up = { hiddenAt: null, ...active },
    _min = { madeAt: true } as const;
  const review = { ...up, game: { state: "live" as const, livePullId: { not: null } } };
  const things = await Promise.all([
    db.gameReport.groupBy({ by: ["gameId"], _min }),
    db.pageReport.groupBy({ by: ["pageUserId"], where: { page: { makerPage: { isNot: null } } }, _min }),
    db.reviewReport.groupBy({ by: ["reviewId"], where: { ...active, onAnswer: false, review }, _min }),
    db.reviewReport.groupBy({
      by: ["reviewId"],
      where: { ...active, onAnswer: true, review: { ...review, answer: { is: up } } },
      _min,
    }),
    db.talkReport.groupBy({ by: ["talkId"], where: { ...active, talk: { is: up } }, _min }),
    db.talkReport.groupBy({
      by: ["replyId"],
      where: { ...active, reply: { is: { ...up, talk: up, OR: [{ parentId: null }, { parent: up }] } } },
      _min,
    }),
    db.helpReport.groupBy({ by: ["messageId"], where: { ...active, message: { hiddenAt: null } }, _min }),
  ]);
  return countOf([
    ...things.flat().map(({ _min: { madeAt } }) => madeAt!),
    ...(await creatorCases()).filter(row => row.count > 0).map(row => row.since),
  ]);
}

/** The pictures, banners and links that wait for a person, the posts the AI hid until one looks, and what it isn't sure about. */
export async function heldWaiting(): Promise<Count> {
  const { _count, _min } = await prisma().mediaCheck.aggregate({
    where: { state: { in: [...WAITING] }, ...(await notOnCards()) },
    _count: true,
    _min: { at: true },
  });
  const posts = countOf([
      ...(await hiddenPosts()).map(({ hiddenAt }) => hiddenAt),
      ...(await heldClips()).map(({ at }) => at),
      ...(await waitingFlags()).map(({ at }) => at),
    ]),
    dates = [_min.at, posts.since].filter(at => at !== null);
  return { n: _count + posts.n, since: countOf(dates).since };
}

/** Who may want to hurt themselves. They come before all the rest, so they have a row of their own. */
export const careWaiting = async (): Promise<Count> => countOf((await waitingCare()).map(({ at }) => at));

/** Each question can cost money, so a person asks 30 in an hour (staff spec, decision 19). */
export const askLimit = (userId: string): Promise<RateLimitResult> =>
  createRateLimiter(prisma(), systemClock).hit("api:staff:ask:" + userId, { max: 30, windowMs: 3_600_000 });

/**
 * Keeps a question and its answer, with its line. Answers false for someone who left staff meanwhile: their words are not
 * kept, but a call that was made still counts towards the month. `paid` is what was set aside for it and what it cost, or null when nobody was asked.
 */
export const keepQuestion = (
  by: Presser,
  call: { at: Date; adapter: string; question: string; answer?: string },
  paid: { hold: AiHold; costMicros: number } | null,
) =>
  prisma().$transaction(async tx => {
    const writer = { port: "writer", purpose: "ask", askedById: by.userId } as const;
    const keep = (row: FreeAiCall) =>
      paid ? settle(tx, paid.hold, { ...row, costMicros: paid.costMicros }) : recordAiCall(tx, row);
    if (!(await stillOnStaff(tx, by))) {
      if (paid) await keep({ ...writer, at: call.at, adapter: call.adapter });
      return false;
    }
    const aiCallId = await keep({ ...writer, ...call });
    await appendRecord(tx, {
      actor: "person",
      actorId: by.userId,
      job: by.job,
      at: call.at,
      action: "ai.ask",
      room: "desk",
      aiCallId,
    });
    return true;
  });

// What the Owner alone is told, and when they are away (staff spec, section 7.3 and decisions 5 and 19).

/** This many looks at personal details in an hour is told to the Owner. A person is stopped at 60. */
export const MANY_LOOKS = 30;
/** Every line of these actions since `from`, the newest first. */
export async function linesSince(actions: string[], from: Date): Promise<RecordLine[]> {
  const lines: RecordLine[] = [],
    start = from.toISOString();
  for (let cursor: string | null = null; ;) {
    const page: Awaited<ReturnType<typeof recordLines>> = await recordLines({ see: "every", any: { actions }, cursor });
    lines.push(...page!.lines.filter(({ at }) => at >= start));
    cursor = page!.next;
    if (!cursor || page!.lines.at(-1)!.at < start) return lines;
  }
}

/** Whether an account should have been gone for over a day, and waits because something they wrote could harm a child and has no case yet. */
export const purgeWaits = async (now: Date) =>
  (
    await prisma().$queryRaw<unknown[]>`SELECT 1 FROM "DeletionRequest" r
  JOIN "AiLook" l ON l."personId" = r."userId" AND (l."scores" -> 'harm') IS NOT NULL
  WHERE r."cancelledAt" IS NULL AND r."purgedAt" IS NULL AND r."purgeAfter" <= ${now} AND r."requestedAt" < ${new Date(+now - (DELETION_WAIT_DAYS + 1) * 86_400_000)} LIMIT 1`
  ).length > 0;

const LEAD = { job: "lead", endedAt: null, pausedAt: null } as const;
/** The Owner's time away, unless it is over. `cover` is null once that person is no longer a Lead at work. */
export async function ownerAway(now: Date) {
  const db = prisma(),
    row = await db.staffAway.findFirst({
      where: { until: { gt: now }, user: { staffMember: { is: { job: "owner", endedAt: null } } } },
      include: { user: { select: { name: true } } },
    });
  if (!whole(row, "user")) return null;
  const cover =
    row.coverId &&
    (await db.user.findFirst({
      where: { id: row.coverId, staffMember: { is: LEAD } },
      select: { id: true, name: true },
    }));
  return { userId: row.userId, name: row.user.name, from: row.fromAt, until: row.until, cover: cover || null };
}

/** Keeps when the Owner is away and who covers, or with null that they are back. What is so already writes nothing. */
export const keepAway = (by: Presser, away: { fromAt: Date; until: Date; coverId: string } | null) =>
  prisma().$transaction(async tx => {
    const { userId } = by;
    if (!(await stillOnStaff(tx, by, away?.coverId ?? userId))) return "missing" as const;
    if (away && !(await tx.staffMember.count({ where: { userId: away.coverId, ...LEAD } }))) return "cover" as const;
    const row = await tx.staffAway.findUnique({ where: { userId } });
    if (away ? row?.coverId === away.coverId && +row.fromAt === +away.fromAt && +row.until === +away.until : !row)
      return null;
    if (away) await tx.staffAway.upsert({ where: { userId }, create: { userId, ...away }, update: away });
    else await tx.staffAway.delete({ where: { userId } });
    await appendRecord(tx, {
      actor: "person",
      actorId: userId,
      job: by.job,
      at: new Date(systemClock.epochMs()),
      action: "owner.away",
      room: "owner",
      detail: { on: !!away },
    });
    return null;
  });
