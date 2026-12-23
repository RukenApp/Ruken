import { systemClock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import { createRateLimiter, type RateLimitResult } from "../../../lib/server/rate-limit.ts";
import { WAITING } from "../../profiles/profiles.ts";
import { appendRecord, recordAiCall } from "../../record/record.ts";
import { stillOnStaff, type Presser } from "./access.ts";
import { hiddenPosts } from "./ai.ts";

// What the Desk says waits (staff spec, section 7.1), and what somebody asked the staff AI there (section 6.4).

/** How many things wait, and since when the oldest has, when that is known. */
export interface Count { n: number; since: string | null }
export function countOf(waits: (Date | string)[]): Count {
  const [oldest] = waits.map(at => new Date(at).toISOString()).sort();
  return { n: waits.length, since: oldest ?? null };
}

/** What is reported and not decided, as the Reports room lists it: one for each thing, however many people reported it. */
export async function reportsWaiting(): Promise<Count> {
  const db = prisma(), active = { user: { status: "active" as const } }, up = { hiddenAt: null, ...active }, _min = { madeAt: true } as const;
  const review = { ...up, game: { state: "live" as const, livePullId: { not: null } } };
  const things = await Promise.all([
    db.gameReport.groupBy({ by: ["gameId"], _min }),
    db.pageReport.groupBy({ by: ["pageUserId"], where: { page: { makerPage: { isNot: null } } }, _min }),
    db.reviewReport.groupBy({ by: ["reviewId"], where: { ...active, onAnswer: false, review }, _min }),
    db.reviewReport.groupBy({ by: ["reviewId"], where: { ...active, onAnswer: true, review: { ...review, answer: { is: up } } }, _min }),
    db.talkReport.groupBy({ by: ["talkId"], where: { ...active, talk: { is: up } }, _min }),
    db.talkReport.groupBy({ by: ["replyId"], where: { ...active, reply: { is: { ...up, talk: up, OR: [{ parentId: null }, { parent: up }] } } }, _min }),
    db.helpReport.groupBy({ by: ["messageId"], where: { ...active, message: { hiddenAt: null } }, _min }),
  ]);
  return countOf(things.flat().map(({ _min: { madeAt } }) => madeAt!));
}

/** The pictures, banners and links that wait for a person, and the posts the AI hid until one looks. */
export async function heldWaiting(): Promise<Count> {
  const { _count, _min } = await prisma().mediaCheck.aggregate({ where: { state: { in: [...WAITING] } }, _count: true, _min: { at: true } });
  const posts = countOf((await hiddenPosts()).map(({ hiddenAt }) => hiddenAt)), dates = [_min.at, posts.since].filter(at => at !== null);
  return { n: _count + posts.n, since: countOf(dates).since };
}

/** Each question can cost money, so a person asks 30 in an hour (staff spec, decision 19). */
export const askLimit = (userId: string): Promise<RateLimitResult> =>
  createRateLimiter(prisma(), systemClock).hit("api:staff:ask:" + userId, { max: 30, windowMs: 3_600_000 });

/**
 * Keeps a question and its answer, with its line. Answers false for someone who left staff meanwhile: their words are not
 * kept, but a call that cost money still counts towards the month.
 */
export const keepQuestion = (by: Presser, call: { at: Date; adapter: string; question: string; answer?: string; costMicros: number }) => prisma().$transaction(async tx => {
  const writer = { port: "writer", purpose: "ask", askedById: by.userId } as const;
  if (!await stillOnStaff(tx, by)) {
    if (call.costMicros) await recordAiCall(tx, { ...writer, at: call.at, adapter: call.adapter, costMicros: call.costMicros });
    return false;
  }
  const aiCallId = await recordAiCall(tx, { ...writer, ...call });
  await appendRecord(tx, { actor: "person", actorId: by.userId, job: by.job, at: call.at, action: "ai.ask", room: "desk", aiCallId });
  return true;
});
