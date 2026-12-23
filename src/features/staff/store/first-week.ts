import { systemClock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { appendRecord, blot, recordLines, type Press, type RecordLine, type StaffJob } from "../../record/record.ts";
import { lockStanding, stillOnStaff, type Presser, type TeamRefusal } from "../repository.ts";
import type { PracticeCall, PracticePost } from "../rooms/first-week.browser.ts";

// A first week: the calls someone else looks over, and the past cases a new person practises on. The record keeps the
// calls, and only `record` reads that table, so the lines come from there.

type Tx = Prisma.TransactionClient;

/** The calls that wait to be looked over in a first week: every decision about a game, a post, a held thing or a member. */
export const CALLS: readonly string[] = [
  "game.let_in", "game.send_back", "game.take_down", "report.game.leave_up", "report.game.take_down", "report.post.leave_up", "report.post.take_down",
  "report.message.leave_up", "report.message.take_down", "report.page.leave_up", "report.page.take_down", "held.show", "held.keep_out",
  "account.strike", "account.hold", "account.lift", "appeal.change", "appeal.keep", "refund.done",
];
const MOST_PAGES = 20;

/** What someone else said about a call. `by` is null when they left. */
export interface Look { by: string | null; agreed: boolean; why: string | null }

/** Every call someone made, newest first and up to 1,000, with what was said about it. */
export async function callsOf(userId: string): Promise<{ line: RecordLine; look: Look | null }[]> {
  const lines: RecordLine[] = [];
  for (let page = 0, cursor: string | null = null; page < MOST_PAGES; page++) {
    const read: Awaited<ReturnType<typeof recordLines>> = await recordLines({ see: { own: userId }, any: { actions: [...CALLS] }, cursor });
    lines.push(...read!.lines);
    cursor = read!.next;
    if (!cursor) break;
  }
  const db = prisma(), looks = await db.staffLookOver.findMany({ where: { recordId: { in: lines.map(({ id }) => id) } } });
  const people = await db.user.findMany({ where: { id: { in: looks.map(({ byId }) => byId) }, status: { not: "deleted" } }, select: { id: true, name: true } });
  return lines.map(line => {
    const look = looks.find(({ recordId }) => recordId === line.id);
    return { line, look: look ? { by: people.find(({ id }) => id === look.byId)?.name ?? null, agreed: look.agreed, why: look.why } : null };
  });
}

/** These lines of the record. */
export const linesCalled = async (ids: string[]) => (await recordLines({ see: "every", ids }))!.lines;

/** One call that someone on staff made, or null. */
export async function callOf(id: string): Promise<RecordLine & { actorId: string } | null> {
  const [line] = await linesCalled([id]);
  return line?.actor === "person" && line.actorId && CALLS.includes(line.action) ? { ...line, actorId: line.actorId } : null;
}

/** Says whether a call was right. It changes nothing else: a different call is made from the case. */
export async function lookOver(tx: Tx, at: Date, by: Press, call: { id: string; actorId: string }, agreed: boolean, touch: (job: StaffJob) => boolean): Promise<TeamRefusal | null> {
  const now = await lockStanding(tx, call.actorId);
  if (!now || !touch(now.job)) return "missing";
  if (!now.firstWeek) return "changed";
  // The call is the key, so of two people at once the second is told that someone was first.
  const { count } = await tx.staffLookOver.createMany({ skipDuplicates: true, data: { recordId: call.id, byId: by.actorId, agreed, why: blot(by.why, at), at } });
  if (!count) return "changed";
  await appendRecord(tx, { actor: "person", ...by, at, action: "staff.look_over", room: "people", subjectKind: "account", subjectId: call.actorId, detail: { agreed, call: call.id } });
  return null;
}

/** The address of each of these games that still has a case to open. */
export async function openCases(ids: string[]): Promise<Map<string, string>> {
  const games = await prisma().game.findMany({ where: { id: { in: ids }, state: { in: ["live", "waiting", "taken_off", "sent_back"] } }, select: { id: true, slug: true } });
  return new Map(games.map(({ id, slug }) => [id, slug]));
}

/** The past calls worth practising on, and what the team's call was. Any other is about something a person can't be shown again. */
const TEAM_CALLS: Record<string, PracticeCall> = {
  "game.let_in": "accept", "game.send_back": "send_back", "report.post.leave_up": "leave", "report.post.take_down": "take_down",
};
const GAME_CALLS = ["game.let_in", "game.send_back"], POST_CALLS = ["report.post.leave_up", "report.post.take_down"];

/** A past case, with the team's call. The call never goes to a screen before the person has made theirs. */
export interface PastCase { id: string; team: PracticeCall; line: RecordLine; about: { kind: "game"; slug: string } | PracticePost }

/** What was written, or a game as it was called on, for the cases that are still as the team left them. */
async function asTheyWere(lines: RecordLine[], userId: string): Promise<PastCase[]> {
  const db = prisma(), of = (...kinds: string[]) => ({ in: lines.flatMap(({ subjectKind, subjectId }) => kinds.includes(subjectKind!) ? [subjectId!] : []) });
  const game = { select: { name: true, makerUserId: true } }, post = { id: true, userId: true, changedAt: true, hiddenAt: true };
  const [games, reviews, talks, replies] = await Promise.all([
    db.game.findMany({ where: { id: of("game"), pendingSince: null, OR: [{ state: "live" }, { state: "sent_back", changedAt: null }] }, select: { id: true, slug: true, state: true, makerUserId: true } }),
    db.playerReview.findMany({ where: { id: of("review", "answer") }, select: { ...post, stars: true, words: true, game, answer: true } }),
    db.talk.findMany({ where: { id: of("talk") }, select: { ...post, title: true, body: true, game } }),
    db.talkReply.findMany({ where: { id: of("reply") }, select: { ...post, words: true, talk: { select: { game } } } }),
  ]);
  return lines.flatMap((line): PastCase[] => {
    const { id, subjectId, subjectKind: kind } = line, team = TEAM_CALLS[line.action]!, is = (row: { id: string }) => row.id === subjectId;
    if (kind === "game") {
      const found = games.find(is);
      return found && found.makerUserId !== userId && (found.state === "live") === (team === "accept") ? [{ id, team, line, about: { kind, slug: found.slug } }] : [];
    }
    // Changed since, or hidden or put back by someone else: the team's call was about something else.
    const still = (row: { userId: string; changedAt: Date; hiddenAt: Date | null }, { makerUserId }: { makerUserId: string }) =>
      row.userId !== userId && makerUserId !== userId && row.changedAt.toISOString() <= line.at && !!row.hiddenAt === (team === "take_down");
    const review = reviews.find(is), talk = talks.find(is), reply = replies.find(is);
    const about: PracticePost | null = kind === "review" && review?.words && still(review, review.game) ? { kind, game: review.game.name, stars: review.stars, words: review.words }
      : kind === "answer" && review?.answer && still(review.answer, review.game) ? { kind, game: review.game.name, words: review.answer.words }
      : kind === "talk" && talk && still(talk, talk.game) ? { kind, game: talk.game.name, title: talk.title, words: talk.body ?? "" }
      : kind === "reply" && reply && still(reply, reply.talk.game) ? { kind, game: reply.talk.game.name, words: reply.words } : null;
    return about ? [{ id, team, line, about }] : [];
  });
}

/** The answers someone gave in practice, in the order they gave them. */
export const answersOf = (userId: string) =>
  prisma().staffPractice.findMany({ where: { userId }, orderBy: [{ at: "asc" }, { caseRef: "asc" }], select: { caseRef: true, call: true, teamCall: true } });

/**
 * Up to `most` past cases someone hasn't answered, newest first. Each is another person's call, and nobody practises on the
 * calls of someone who is still learning, or on anything of their own.
 */
export async function pastCases(userId: string, can: { games: boolean; posts: boolean }, answered: string[], most: number): Promise<PastCase[]> {
  const actions = [...can.games ? GAME_CALLS : [], ...can.posts ? POST_CALLS : []], cases: PastCase[] = [], seen = new Set<string>();
  if (!actions.length || most <= 0) return [];
  const learning = (await prisma().staffMember.findMany({ where: { aloneAt: null }, select: { userId: true } })).map(one => one.userId);
  for (let page = 0, cursor: string | null = null; page < 5 && cases.length < most; page++) {
    const read: Awaited<ReturnType<typeof recordLines>> = await recordLines({ see: "every", any: { actions }, cursor });
    // Only the last call about a thing is the team's.
    const last = read!.lines.filter(({ subjectKind, subjectId }) => {
      const thing = subjectKind + " " + subjectId, first = !!subjectId && !seen.has(thing);
      seen.add(thing);
      return first;
    });
    cases.push(...await asTheyWere(last.filter(({ id, actorId }) => actorId && actorId !== userId && !learning.includes(actorId) && !answered.includes(id)), userId));
    cursor = read!.next;
    if (!cursor) break;
  }
  return cases.slice(0, most);
}

/**
 * Keeps one practice answer and its line, and nothing else. False when this person has answered it before, and 404 when they
 * lost their place on staff while the answer came in.
 */
export const keepAnswer = (by: Presser, { id, team }: PastCase, call: PracticeCall) => prisma().$transaction(async tx => {
  if (!await stillOnStaff(tx, by)) return 404;
  const at = new Date(systemClock.epochMs()), { userId, job } = by;
  const { count } = await tx.staffPractice.createMany({ skipDuplicates: true, data: { userId, caseRef: id, call, teamCall: team, at } });
  if (count) await appendRecord(tx, { actor: "person", actorId: userId, job, doneAlone: false, at, action: "practice.call", room: "practice", detail: { same: call === team } });
  return !!count;
});
