import { systemClock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { whole } from "../../../lib/whole.ts";
import { heldAt, selvesOf } from "../../accounts/accounts.ts";
import { asksForNote, type Fix } from "../../checks/checks.ts";
import { nativeName, type Pair } from "../../languages/languages.ts";
import { lockedAmong } from "../../childsafety/childsafety.ts";
import {
  appendRecord,
  blot,
  linesBy,
  recordLines,
  type Press,
  type RecordLine,
  type StaffJob,
} from "../../record/record.ts";
import { lockStanding, type TeamRefusal } from "./team.ts";
import { stillOnStaff, type Presser } from "./access.ts";
import type { CallWords, PracticeCall, PracticePost } from "../rooms/first-week.browser.ts";

// A first week: the calls someone else looks over, and the past cases a new person practises on. The record keeps the
// calls, and only `record` reads that table, so the lines come from there.

type Tx = Prisma.TransactionClient;

/** The calls that wait to be looked over in a first week: every decision about a game, a post, a held thing or a member. A lock is none, as only the Owner sees what is locked. */
export const CALLS: readonly string[] = [
  "game.let_in",
  "game.send_back",
  "game.take_down",
  "game.store_off",
  "game.store_on",
  "listing.accept",
  "listing.send_back",
  "report.game.leave_up",
  "report.game.take_down",
  "report.post.leave_up",
  "report.post.take_down",
  "report.leave_up",
  "report.take_down",
  "report.put_back",
  "streams.on",
  "report.message.leave_up",
  "report.message.take_down",
  "report.page.leave_up",
  "report.page.take_down",
  "held.show",
  "held.keep_out",
  "held.keep_hidden",
  "held.put_back",
  "held.seen",
  "held.care_write",
  "held.care_leave",
  "account.strike",
  "account.hold",
  "account.lift",
  "account.ban",
  "ask.refuse",
  "appeal.change",
  "appeal.keep",
  // The same call each time, whatever became of the money.
  "refund.done",
  "refund.also",
  "refund.refused",
];
const MOST_PAGES = 20;

/** What someone else said about a call. `by` is null when they left. */
export interface Look {
  by: string | null;
  agreed: boolean;
  why: string | null;
}

/** Every call someone made, newest first and up to 1,000, with what was said about it. */
export async function callsOf(userId: string): Promise<{ line: RecordLine; look: Look | null }[]> {
  const lines: RecordLine[] = [];
  for (let page = 0, cursor: string | null = null; page < MOST_PAGES; page++) {
    const read: Awaited<ReturnType<typeof recordLines>> = await recordLines({
      see: { own: userId },
      any: { actions: [...CALLS] },
      cursor,
    });
    lines.push(...read!.lines);
    cursor = read!.next;
    if (!cursor) break;
  }
  const db = prisma(),
    looks = await db.staffLookOver.findMany({ where: { recordId: { in: lines.map(({ id }) => id) } } });
  const people = await db.user.findMany({
    where: { id: { in: looks.map(({ byId }) => byId) }, status: { not: "deleted" } },
    select: { id: true, name: true },
  });
  return lines.map(line => {
    const look = looks.find(({ recordId }) => recordId === line.id);
    return {
      line,
      look: look
        ? { by: people.find(({ id }) => id === look.byId)?.name ?? null, agreed: look.agreed, why: look.why }
        : null,
    };
  });
}

/** These people's calls that nobody has looked over. */
export async function notLookedOver(people: string[]): Promise<{ by: string; at: Date }[]> {
  const lines = await linesBy(people, CALLS);
  const looked = await prisma().staffLookOver.findMany({
    where: { recordId: { in: lines.map(({ id }) => id) } },
    select: { recordId: true },
  });
  const done = new Set(looked.map(({ recordId }) => recordId));
  return lines.flatMap(({ id, at, actorId }) => (done.has(id) ? [] : [{ by: actorId!, at }]));
}

/** These lines of the record. */
export const linesCalled = async (ids: string[]) => (await recordLines({ see: "every", ids }))!.lines;

/** One call that someone on staff made, or null. */
export async function callOf(id: string): Promise<(RecordLine & { actorId: string }) | null> {
  const [line] = await linesCalled([id]);
  return line?.actor === "person" && line.actorId && CALLS.includes(line.action)
    ? { ...line, actorId: line.actorId }
    : null;
}

/** Says whether a call was right. It changes nothing else: a different call is made from the case. */
export async function lookOver(
  tx: Tx,
  at: Date,
  by: Press,
  call: { id: string; actorId: string },
  agreed: boolean,
  touch: (job: StaffJob) => boolean,
): Promise<TeamRefusal | null> {
  const now = await lockStanding(tx, call.actorId);
  if (!now || !touch(now.job)) return "missing";
  if (!now.firstWeek) return "changed";
  // The call is the key, so of two people at once the second is told that someone was first.
  const { count } = await tx.staffLookOver.createMany({
    skipDuplicates: true,
    data: { recordId: call.id, byId: by.actorId, agreed, why: blot(by.why, at), at },
  });
  if (!count) return "changed";
  await appendRecord(tx, {
    actor: "person",
    ...by,
    at,
    action: "staff.look_over",
    room: "people",
    subjectKind: "account",
    subjectId: call.actorId,
    detail: { agreed, call: call.id },
  });
  return null;
}

/** The address of the case each of these calls was about, for those that still open. `accounts`: whether accounts open too. */
export async function casesOf(lines: RecordLine[], accounts: boolean): Promise<Map<string, string>> {
  const db = prisma(),
    about = (...kinds: string[]) => ({
      in: lines.flatMap(({ subjectKind, subjectId }) => (kinds.includes(subjectKind!) ? [subjectId!] : [])),
    });
  const [games, people] = await Promise.all([
    db.game.findMany({
      where: { id: about("game"), state: { in: ["live", "waiting", "taken_off", "sent_back"] } },
      select: { id: true, slug: true },
    }),
    accounts
      ? db.user.findMany({ where: { id: about("page", "account"), status: { not: "deleted" } }, select: { id: true } })
      : [],
  ]);
  const locked = await lockedAmong(games.map(({ id }) => id));
  const opens = new Map([
    ...games.filter(({ id }) => !locked.has(id)).map(({ id, slug }) => [id, "/staff/games/" + slug] as const),
    // The seed's older accounts have no address: their ids aren't of an account's shape.
    ...people
      .filter(({ id }) => /^[a-z][a-z0-9]{23}$/.test(id))
      .map(({ id }) => [id, "/staff/accounts/" + id] as const),
  ]);
  return new Map(lines.flatMap(({ id, subjectId }) => (opens.has(subjectId!) ? [[id, opens.get(subjectId!)!]] : [])));
}

/** The past calls worth practising on, and what the team's call was. Any other is about something a person can't be shown again. */
const TEAM_CALLS: Record<string, PracticeCall> = {
  "game.let_in": "accept",
  "game.send_back": "send_back",
  "report.post.leave_up": "leave",
  "report.post.take_down": "take_down",
};
const GAME_CALLS = ["game.let_in", "game.send_back"],
  POST_CALLS = ["report.post.leave_up", "report.post.take_down"];

/** A past case, with the team's call. The call never goes to a screen before the person has made theirs. */
export interface PastCase {
  id: string;
  team: PracticeCall;
  line: RecordLine;
  about: { kind: "game"; slug: string } | PracticePost;
}

/** The one reason to hide a post that says nothing personal, hateful or unfit for children is in it. */
const HARMLESS: readonly unknown[] = ["scam"];
/** What a game is sent back for when something in it isn't fit to show again. A reason whose note says what it was is left out too. */
const UNFIT = ["rude", "pornography", "not_allowed"];

const postAt = (at: Date) =>
  ({
    userId: true,
    changedAt: true,
    hiddenAt: true,
    hiddenReason: true,
    user: { select: { status: true, holds: { where: heldAt(at), select: { id: true }, take: 1 } } },
  }) as const;
type Post = Prisma.TalkGetPayload<{ select: ReturnType<typeof postAt> }>;
interface Written {
  about: PracticePost;
  post: Post;
  /** What it was written under. */ over: Post[];
  makerId: string;
}

/** What was written in each of these calls, as it is now. */
async function writtenIn(lines: RecordLine[]): Promise<Map<string, Written>> {
  const db = prisma(),
    of = (...kinds: string[]) => ({
      in: lines.flatMap(({ subjectKind, subjectId }) => (kinds.includes(subjectKind!) ? [subjectId!] : [])),
    });
  const game = { select: { name: true, makerUserId: true } },
    post = postAt(new Date(systemClock.epochMs()));
  const [reviews, talks, replies] = await Promise.all([
    db.playerReview.findMany({
      where: { id: of("review", "answer") },
      select: { ...post, id: true, stars: true, words: true, game, answer: { select: { ...post, words: true } } },
    }),
    db.talk.findMany({ where: { id: of("talk") }, select: { ...post, id: true, title: true, body: true, game } }),
    db.talkReply.findMany({
      where: { id: of("reply") },
      select: { ...post, id: true, words: true, parent: { select: post }, talk: { select: { ...post, game } } },
    }),
  ]);
  return new Map(
    lines.flatMap(({ id, subjectKind: kind, subjectId }): [string, Written][] => {
      const is = (row: { id: string }) => row.id === subjectId,
        review = reviews.find(is),
        talk = talks.find(is),
        reply = replies.find(is);
      if (kind === "review" && review?.words)
        return [
          [
            id,
            {
              about: { kind, game: review.game.name, stars: review.stars, words: review.words },
              post: review,
              over: [],
              makerId: review.game.makerUserId,
            },
          ],
        ];
      if (kind === "answer" && review?.answer)
        return [
          [
            id,
            {
              about: { kind, game: review.game.name, words: review.answer.words },
              post: review.answer,
              over: [review],
              makerId: review.game.makerUserId,
            },
          ],
        ];
      if (kind === "talk" && talk)
        return [
          [
            id,
            {
              about: { kind, game: talk.game.name, title: talk.title, words: talk.body ?? "" },
              post: talk,
              over: [],
              makerId: talk.game.makerUserId,
            },
          ],
        ];
      if (kind === "reply" && whole(reply, "talk"))
        return [
          [
            id,
            {
              about: { kind, game: reply.talk.game.name, words: reply.words },
              post: reply,
              over: [reply.talk, ...(reply.parent ? [reply.parent] : [])],
              makerId: reply.talk.game.makerUserId,
            },
          ],
        ];
      return [];
    }),
  );
}
/** It says what it said when the call was made, and everyone who wrote it or what it is under is still here. */
const asItWas = ({ post, over }: Written, { at }: RecordLine) =>
  post.changedAt.toISOString() <= at &&
  [post, ...over].every(row => whole(row, "user") && row.user.status === "active");

/**
 * The extra, achievement, language or version each of these calls was about, and the names a lock could keep it out by. A yes deletes the draft
 * the line names, so the answer says whose code it was. Nothing once the maker changed it, or staff answered about it again.
 */
async function listingsIn(lines: RecordLine[]): Promise<Map<string, { about: CallWords; names: string[] }>> {
  const ids = lines.flatMap(({ subjectKind, subjectId }) =>
    ["extra", "achievement", "language", "edition"].includes(subjectKind!) ? [subjectId!] : [],
  );
  if (!ids.length) return new Map();
  const db = prisma(),
    asked = await db.listingCheck.findMany({
      where: { listingId: { in: ids }, game: { maker: { status: "active" } } },
      select: {
        kind: true,
        listingId: true,
        gameId: true,
        code: true,
        decision: true,
        note: true,
        at: true,
        game: { select: { name: true } },
      },
    });
  const rows = await listingRows(asked, ids);
  return new Map(
    lines.flatMap(({ id, subjectKind, subjectId, at }): [string, { about: CallWords; names: string[] }][] => {
      const check = asked.find(
        one => one.kind === subjectKind && one.listingId === subjectId && one.at.toISOString() === at,
      );
      if (!check) return [];
      const { kind, gameId, code, decision, note, game } = check;
      if (
        rows.answers.some(
          one =>
            one.gameId === gameId &&
            one.code === code &&
            one.kind === kind &&
            one.decision === decision &&
            one.at > check.at,
        )
      )
        return [];
      const { title, words, picture } = saidOf(check, rows);
      const about = { kind, game: game.name, title: title!, words: words!, ...(note && { note }) };
      return title && words ? [[id, { about, names: [gameId, ...(picture ? [picture] : [])] }]] : [];
    }),
  );
}

type Asked = { kind: string; listingId: string; gameId: string; code: string | null; decision: string };
type ListingRows = Awaited<ReturnType<typeof listingRows>>;

/** What these listings say now, by what each of them is. */
async function listingRows(asked: { gameId: string; code: string }[], ids: string[]) {
  const db = prisma(),
    where = { OR: asked.map(({ gameId, code }) => ({ gameId, code })) },
    returned = { ...where, state: "sent_back" } as const;
  const extra = { gameId: true, code: true, name: true, says: true, pictureKey: true } as const,
    award = { gameId: true, code: true, title: true, description: true } as const;
  const [answers, extras, awards, extraDrafts, awardDrafts, languages, languageDrafts, editions] = await Promise.all([
    db.listingCheck.findMany({ where, select: { kind: true, gameId: true, code: true, decision: true, at: true } }),
    db.gameExtra.findMany({ where, select: extra }),
    db.gameAchievement.findMany({ where, select: award }),
    db.extraDraft.findMany({ where: returned, select: extra }),
    db.achievementDraft.findMany({ where: returned, select: award }),
    db.gameLanguage.findMany({ where, select: { gameId: true, code: true, words: true } }),
    db.languageDraft.findMany({ where: returned, select: { gameId: true, code: true, lines: true } }),
    db.gameEdition.findMany({
      where: { id: { in: ids } },
      select: { id: true, name: true, line: true, state: true, liveName: true, liveLine: true },
    }),
  ]);
  return { answers, extras, awards, extraDrafts, awardDrafts, languages, languageDrafts, editions };
}

/** The words that a yes or a no was about: what players have, or what went back and its maker hasn't changed since. */
function saidOf(
  { kind, listingId, gameId, code, decision }: Asked,
  rows: ListingRows,
): { title?: string | null; words?: string | null; picture?: string | null } {
  const out = decision === "accepted",
    its = (row: { gameId: string; code: string | null }) => row.gameId === gameId && row.code === code;
  switch (kind) {
    case "extra": {
      const sold = (out ? rows.extras : rows.extraDrafts).find(its);
      return { title: sold?.name, words: sold?.says, picture: sold?.pictureKey };
    }
    case "achievement": {
      const earned = (out ? rows.awards : rows.awardDrafts).find(its);
      return { title: earned?.title, words: earned?.description };
    }
    case "language": {
      const spoken = out ? rows.languages.find(its)?.words : rows.languageDrafts.find(its)?.lines;
      return {
        title: spoken ? nativeName(code!) : null,
        words: (spoken as Pair[] | undefined)?.map(({ to }) => to).join("\n"),
      };
    }
    default: {
      // A version's yes is about what players have, and a no about what its maker hasn't changed since.
      const edition = rows.editions.find(one => one.id === listingId && (out || one.state === "sent_back"));
      return out
        ? { title: edition?.liveName, words: edition?.liveLine }
        : { title: edition?.name, words: edition?.line };
    }
  }
}

/**
 * What each of these calls was about, when there is no case to open: the words, or the page a picture is still on. Nothing
 * for what has changed since, is locked as harm to a child, or belongs to someone who is leaving. The card says the same for
 * each of those, as only the Owner may know that something is locked.
 */
export async function thingsOf(lines: RecordLine[]): Promise<Map<string, { post: CallWords } | { page: string }>> {
  const posts = lines.filter(({ subjectKind }) => ["review", "answer", "talk", "reply"].includes(subjectKind!)),
    db = prisma(),
    owner = { status: "active" } as const;
  const about = (...kinds: string[]) => ({
    in: lines.flatMap(({ subjectKind, subjectId }) => (kinds.includes(subjectKind!) ? [subjectId!] : [])),
  });
  const [written, listings, messages, checks] = await Promise.all([
    writtenIn(posts),
    listingsIn(lines),
    db.helpMessage.findMany({
      where: { id: about("message"), user: owner },
      select: { id: true, words: true, thread: { select: { game: { select: { name: true } } } } },
    }),
    db.mediaCheck.findMany({
      where: { id: about("photo", "banner", "link"), owner },
      select: {
        id: true,
        kind: true,
        key: true,
        state: true,
        decidedAt: true,
        owner: {
          select: {
            makerPage: {
              select: { handle: true, listed: true, photoKey: true, extra: { select: { bannerKey: true } } },
            },
          },
        },
      },
    }),
  ]);
  const locked = await lockedAmong([
    ...lines.flatMap(({ subjectId }) => subjectId ?? []),
    ...checks.map(({ key }) => key),
    ...[...listings.values()].flatMap(({ names }) => names),
  ]);
  const links = await db.pageLink.findMany({
    where: { id: { in: checks.flatMap(({ kind, key }) => (kind === "link" ? [key] : [])) } },
    select: { id: true, title: true, url: true },
  });
  return new Map(
    lines.flatMap((line): [string, { post: CallWords } | { page: string }][] => {
      const { id, subjectId } = line,
        post = written.get(id),
        listing = listings.get(id),
        message = messages.find(one => one.id === subjectId),
        check = checks.find(one => one.id === subjectId);
      if (locked.has(subjectId!) || (check && locked.has(check.key))) return [];
      if (post) return asItWas(post, line) ? [[id, { post: post.about }]] : [];
      if (listing) return listing.names.some(name => locked.has(name)) ? [] : [[id, { post: listing.about }]];
      if (whole(message, "thread"))
        return [[id, { post: { kind: "message", game: message.thread.game.name, words: message.words } }]];
      // Checked again since: the call was about something else.
      if (!whole(check, "owner") || check.decidedAt?.toISOString() !== line.at) return [];
      const link = links.find(one => check.kind === "link" && one.id === check.key),
        page = check.owner.makerPage;
      if (link) return [[id, { post: { kind: "link", title: link.title, words: link.url } }]];
      return check.state === "shown" && page?.listed && [page.photoKey, page.extra?.bannerKey].includes(check.key)
        ? [[id, { page: "/@" + page.handle }]]
        : [];
    }),
  );
}

/** What was written, or a game as it was called on, for the cases that are still as the team left them and fit to show again. */
async function asTheyWere(lines: RecordLine[], userId: string): Promise<PastCase[]> {
  const now = new Date(systemClock.epochMs()),
    selves = await selvesOf(userId),
    [games, written] = await Promise.all([
      prisma().game.findMany({
        where: {
          id: { in: lines.flatMap(({ subjectKind, subjectId }) => (subjectKind === "game" ? [subjectId!] : [])) },
          state: { in: ["live", "sent_back"] },
          pendingSince: null,
          changedAt: null,
          makerUserId: { notIn: [...selves] },
          maker: { status: "active", holds: { none: heldAt(now) } },
        },
        select: { id: true, slug: true, state: true, makerUserId: true },
      }),
      writtenIn(lines),
    ]);
  // Nothing locked is taught, nor anything else by someone who put up what is.
  const locked = await lockedAmong([
    ...lines.flatMap(({ subjectId }) => subjectId ?? []),
    ...games.map(({ makerUserId }) => makerUserId),
    ...[...written.values()].flatMap(({ post, over }) => [post, ...over].map(({ userId }) => userId)),
  ]);
  return lines.flatMap((line): PastCase[] => {
    const { id } = line,
      team = TEAM_CALLS[line.action]!;
    if (locked.has(line.subjectId!)) return [];
    if (line.subjectKind === "game") {
      const found = games.find(row => row.id === line.subjectId);
      return found &&
        !locked.has(found.makerUserId) &&
        (found.state === "live") === (team === "accept") &&
        !Object.entries(line.detail ?? {}).some(
          ([part, code]) => UNFIT.includes(String(code)) || asksForNote(part as Fix["part"], String(code)),
        )
        ? [{ id, team, line, about: { kind: "game", slug: found.slug } }]
        : [];
    }
    const found = written.get(id);
    // Hidden or put back by someone else since: the team's call was about something else.
    return found &&
      asItWas(found, line) &&
      !!found.post.hiddenAt === (team === "take_down") &&
      !selves.includes(found.makerId) &&
      [found.post, ...found.over].every(
        ({ userId: writer, hiddenAt, hiddenReason, user }) =>
          !selves.includes(writer) &&
          !locked.has(writer) &&
          !user.holds.length &&
          (!hiddenAt || HARMLESS.includes(hiddenReason)),
      )
      ? [{ id, team, line, about: found.about }]
      : [];
  });
}

/** The answers someone gave in practice, in the order they gave them. */
export const answersOf = (userId: string) =>
  prisma().staffPractice.findMany({
    where: { userId },
    orderBy: [{ at: "asc" }, { caseRef: "asc" }],
    select: { caseRef: true, call: true, teamCall: true },
  });

/**
 * Up to `most` past cases someone hasn't answered, newest first. Each is another person's call, and nobody practises on the
 * calls of someone who is still learning, or on anything of their own.
 */
export async function pastCases(
  userId: string,
  can: { games: boolean; posts: boolean },
  answered: string[],
  most: number,
): Promise<PastCase[]> {
  const actions = [...(can.games ? GAME_CALLS : []), ...(can.posts ? POST_CALLS : [])],
    cases: PastCase[] = [],
    seen = new Set<string>();
  if (!actions.length || most <= 0) return [];
  const team = new Map(
    (await prisma().staffMember.findMany({ select: { userId: true, aloneAt: true } })).map(one => [
      one.userId,
      one.aloneAt?.toISOString() ?? null,
    ]),
  );
  for (let page = 0, cursor: string | null = null; page < 5 && cases.length < most; page++) {
    const read: Awaited<ReturnType<typeof recordLines>> = await recordLines({ see: "every", any: { actions }, cursor });
    // Only the last call about a thing is the team's.
    const last = read!.lines.filter(({ subjectKind, subjectId }) => {
      const thing = subjectKind + " " + subjectId,
        first = !!subjectId && !seen.has(thing);
      seen.add(thing);
      return first;
    });
    const looks = new Map(
      (
        await prisma().staffLookOver.findMany({
          where: { recordId: { in: last.map(({ id }) => id) } },
          select: { recordId: true, agreed: true },
        })
      ).map(one => [one.recordId, one.agreed]),
    );
    // A call from a first week is the team's only once someone who looked it over agreed.
    const teams = ({ id, at, actorId }: RecordLine) => {
      const alone = team.get(actorId!);
      return alone !== null && (looks.get(id) ?? (alone === undefined || at >= alone));
    };
    cases.push(
      ...(await asTheyWere(
        last.filter(line => line.actorId && line.actorId !== userId && !answered.includes(line.id) && teams(line)),
        userId,
      )),
    );
    cursor = read!.next;
    if (!cursor) break;
  }
  return cases.slice(0, most);
}

/**
 * Keeps one practice answer and its line, and nothing else. False when this person has answered it before, and 404 when they
 * lost their place on staff while the answer came in.
 */
export const keepAnswer = (by: Presser, { id, team }: PastCase, call: PracticeCall) =>
  prisma().$transaction(async tx => {
    if (!(await stillOnStaff(tx, by))) return 404;
    const at = new Date(systemClock.epochMs()),
      { userId, job } = by;
    const { count } = await tx.staffPractice.createMany({
      skipDuplicates: true,
      data: { userId, caseRef: id, call, teamCall: team, at },
    });
    if (count)
      await appendRecord(tx, {
        actor: "person",
        actorId: userId,
        job,
        doneAlone: false,
        at,
        action: "practice.call",
        room: "practice",
        detail: { same: call === team },
      });
    return !!count;
  });
