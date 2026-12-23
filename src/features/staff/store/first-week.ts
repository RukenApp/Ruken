import { systemClock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { heldAt } from "../../accounts/accounts.ts";
import { asksForNote, type Fix } from "../../checks/checks.ts";
import { appendRecord, blot, recordLines, type Press, type RecordLine, type StaffJob } from "../../record/record.ts";
import { lockStanding, stillOnStaff, type Presser, type TeamRefusal } from "../repository.ts";
import type { PracticeCall, PracticePost } from "../rooms/first-week.browser.ts";

// A first week: the calls someone else looks over, and the past cases a new person practises on. The record keeps the
// calls, and only `record` reads that table, so the lines come from there.

type Tx = Prisma.TransactionClient;

/**
 * The calls that wait to be looked over in a first week: every decision about a game, a post, a held thing or a member. A lock
 * of a picture says who locked it, as the Record does, and never shows or links to the picture.
 */
export const CALLS: readonly string[] = [
  "game.let_in", "game.send_back", "game.take_down", "report.game.leave_up", "report.game.take_down", "report.post.leave_up", "report.post.take_down",
  "report.message.leave_up", "report.message.take_down", "report.page.leave_up", "report.page.take_down", "held.show", "held.keep_out",
  "held.keep_hidden", "held.put_back",
  "account.strike", "account.hold", "account.lift", "account.ban", "ask.refuse", "appeal.change", "appeal.keep", "refund.done", "child_safety.lock",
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
export async function openGameCases(ids: string[]): Promise<Map<string, string>> {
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

/** The one reason to hide a post that says nothing personal, hateful or unfit for children is in it. */
const HARMLESS: readonly unknown[] = ["scam"];
/** What a game is sent back for when something in it isn't fit to show again. A reason whose note says what it was is left out too. */
const UNFIT = ["rude", "pornography", "not_allowed"];

const post = { userId: true, changedAt: true, hiddenAt: true, hiddenReason: true, user: { select: { status: true } } } as const;
type Post = Prisma.TalkGetPayload<{ select: typeof post }>;
interface Written { about: PracticePost; post: Post; /** What it was written under. */ over: Post[]; makerId: string }

/** What was written in each of these calls, as it is now. */
async function writtenIn(lines: RecordLine[]): Promise<Map<string, Written>> {
  const db = prisma(), of = (...kinds: string[]) => ({ in: lines.flatMap(({ subjectKind, subjectId }) => kinds.includes(subjectKind!) ? [subjectId!] : []) });
  const game = { select: { name: true, makerUserId: true } };
  const [reviews, talks, replies] = await Promise.all([
    db.playerReview.findMany({ where: { id: of("review", "answer") }, select: { ...post, id: true, stars: true, words: true, game, answer: { select: { ...post, words: true } } } }),
    db.talk.findMany({ where: { id: of("talk") }, select: { ...post, id: true, title: true, body: true, game } }),
    db.talkReply.findMany({ where: { id: of("reply") }, select: { ...post, id: true, words: true, parent: { select: post }, talk: { select: { ...post, game } } } }),
  ]);
  return new Map(lines.flatMap(({ id, subjectKind: kind, subjectId }): [string, Written][] => {
    const is = (row: { id: string }) => row.id === subjectId, review = reviews.find(is), talk = talks.find(is), reply = replies.find(is);
    if (kind === "review" && review?.words) return [[id, { about: { kind, game: review.game.name, stars: review.stars, words: review.words }, post: review, over: [], makerId: review.game.makerUserId }]];
    if (kind === "answer" && review?.answer) return [[id, { about: { kind, game: review.game.name, words: review.answer.words }, post: review.answer, over: [review], makerId: review.game.makerUserId }]];
    if (kind === "talk" && talk) return [[id, { about: { kind, game: talk.game.name, title: talk.title, words: talk.body ?? "" }, post: talk, over: [], makerId: talk.game.makerUserId }]];
    if (kind === "reply" && reply) return [[id, { about: { kind, game: reply.talk.game.name, words: reply.words }, post: reply, over: [reply.talk, ...reply.parent ? [reply.parent] : []], makerId: reply.talk.game.makerUserId }]];
    return [];
  }));
}
/** It says what it said when the call was made, and everyone who wrote it or what it is under is still here. */
const asItWas = ({ post, over }: Written, { at }: RecordLine) => post.changedAt.toISOString() <= at && [post, ...over].every(({ user }) => user.status === "active");

/** What was written, for each of these calls that was about a post. Null when it has changed since or its writer is leaving. */
export async function wordsOf(lines: RecordLine[]): Promise<Map<string, PracticePost | null>> {
  const calls = lines.filter(({ action }) => POST_CALLS.includes(action)), written = await writtenIn(calls);
  return new Map(calls.map(line => {
    const found = written.get(line.id);
    return [line.id, found && asItWas(found, line) ? found.about : null];
  }));
}

/** What was written, or a game as it was called on, for the cases that are still as the team left them and fit to show again. */
async function asTheyWere(lines: RecordLine[], userId: string): Promise<PastCase[]> {
  const now = new Date(systemClock.epochMs()), [games, written] = await Promise.all([
    prisma().game.findMany({ where: { id: { in: lines.flatMap(({ subjectKind, subjectId }) => subjectKind === "game" ? [subjectId!] : []) },
      state: { in: ["live", "sent_back"] }, pendingSince: null, changedAt: null, makerUserId: { not: userId }, maker: { status: "active", holds: { none: heldAt(now) } } }, select: { id: true, slug: true, state: true } }),
    writtenIn(lines),
  ]);
  // Nobody learns on what someone wrote who is suspended or gone.
  const writers = [...written.values()].flatMap(({ post, over }) => [post, ...over].map(one => one.userId));
  const held = new Set((await prisma().accountHold.findMany({ where: { ...heldAt(now), userId: { in: writers } }, select: { userId: true } })).map(one => one.userId));
  return lines.flatMap((line): PastCase[] => {
    const { id } = line, team = TEAM_CALLS[line.action]!;
    if (line.subjectKind === "game") {
      const found = games.find(row => row.id === line.subjectId);
      return found && (found.state === "live") === (team === "accept") && !Object.entries(line.detail ?? {}).some(([part, code]) => UNFIT.includes(String(code)) || asksForNote(part as Fix["part"], String(code))) ? [{ id, team, line, about: { kind: "game", slug: found.slug } }] : [];
    }
    const found = written.get(id);
    // Hidden or put back by someone else since: the team's call was about something else.
    return found && asItWas(found, line) && !!found.post.hiddenAt === (team === "take_down") && found.makerId !== userId
      && [found.post, ...found.over].every(({ userId: writer, hiddenAt, hiddenReason }) => writer !== userId && !held.has(writer) && (!hiddenAt || HARMLESS.includes(hiddenReason)))
      ? [{ id, team, line, about: found.about }] : [];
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
    // A call that someone looked over and didn't agree with is not the team's.
    const wrong = (await prisma().staffLookOver.findMany({ where: { agreed: false, recordId: { in: last.map(({ id }) => id) } }, select: { recordId: true } })).map(one => one.recordId);
    cases.push(...await asTheyWere(last.filter(({ id, actorId }) => actorId && actorId !== userId && !learning.includes(actorId) && !answered.includes(id) && !wrong.includes(id)), userId));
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
