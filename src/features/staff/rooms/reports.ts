import { systemClock } from "../../../lib/clock.ts";
import { pickMakerWords } from "../../../lib/words/maker/index.ts";
import { selvesOf, validHandle } from "../../accounts/accounts.ts";
import { empty, keyed, ownOf, waitingSince, type Whose } from "../../actions/actions.ts";
import { NOTE_LETTERS } from "../../checks/checks.ts";
import { GameError, isUrgent } from "../../games/games.ts";
import {
  caseForStaff,
  decide,
  readDecision as readHelpDecision,
  reported,
  whoseAnswer,
} from "../../gethelp/gethelp.ts";
import {
  bannerUrl,
  decidePage,
  photoUrl,
  readPageDownReason,
  reportedPage,
  reportedPages,
  whosePage,
} from "../../profiles/profiles.ts";
import { recordLines } from "../../record/record.ts";
import {
  moderateReview,
  readDecision,
  reportedReviews,
  reviewCase,
  reviewRepository,
  whoseReview,
} from "../../reviews/reviews.ts";
import { mayLockPosts } from "../../looks/looks.ts";
import { moderatePost, postCase, reportedTalks, talkRepository, whosePost } from "../../talks/talks.ts";
import {
  answerReport,
  creatorCase,
  creatorCases,
  letChannelOn,
  PERSON_WHY,
  streamsOf,
  type ReportAnswer,
} from "../../creators/creators.ts";
import { lockFanPost } from "../../childsafety/childsafety.ts";
import { shownOf } from "../case.ts";
import { may } from "../jobs.ts";
import {
  keepOpened,
  keepTaken,
  lastChanges,
  latest,
  postsNow,
  saidAtFirst,
  stillHere,
  tookDown,
  withWords,
  writerOfLocked,
} from "../repository.ts";
import type {
  GonePost,
  PostKind,
  ReportedCreator,
  ReportedPage,
  ReportedPost,
  ReportQueue,
  ReportRow,
} from "../views.ts";
import { findingFor, seriousFirst } from "./ai.ts";
import { mayLock, putUp } from "./child-safety.ts";
import { accountAddress } from "./find.browser.ts";
import { storeOf, storesOff, type StoreRoot } from "./games.ts";
import { ownFor, pressOf, restOf, TAKES_DOWN, tooMany } from "./record.ts";
import type { Access, PressRun } from "./shell.ts";

const words = pickMakerWords("en").checks;

/** A row before it is told who took it. `subject` names the thing in the record, and stays on the server. */
type Open = Omit<ReportRow, "taken"> & { subject: string };

/** Everything reported and not decided: the most reported first, then what waits longest. */
async function open({ checks, userId }: Access): Promise<Open[]> {
  const games = await checks.reportQueue(userId);
  const [pages, reviews, talks, help, selves] = await Promise.all([
    reportedPages(),
    reportedReviews(userId),
    reportedTalks(userId),
    reported(userId),
    selvesOf(userId),
  ]);
  if (!reviews || !talks || !help) throw new GameError(words.missing, 404);
  const waiting = ({ count, since, version, own }: Pick<Open, "count" | "since" | "version" | "own">) => ({
    count,
    since,
    version,
    own,
  });
  const rows: Open[] = [
    ...games.map(game => ({
      ...waiting(game),
      urgent: game.urgent,
      kind: "game" as const,
      id: game.slug,
      subject: game.id,
      title: game.name,
      about: null,
    })),
    ...pages.map(page => ({
      ...waiting({
        ...page,
        ...waitingSince(page.reports),
        own: ownOf({ writer: page.userId, reporters: page.reports.map(report => report.userId) }, selves),
      }),
      urgent: isUrgent(page.reports),
      kind: "page" as const,
      id: page.handle,
      subject: page.userId,
      title: page.name,
      about: "@" + page.handle,
    })),
    ...[...reviews, ...talks].map(post => ({
      ...waiting(post),
      kind: post.kind,
      id: post.id,
      subject: post.id,
      title: post.words || ("stars" in post && post.stars ? { stars: post.stars } : ""),
      about: post.game.name,
    })),
    ...help.map(answer => ({
      ...waiting({ ...answer, version: "" }),
      kind: answer.from,
      id: answer.id,
      subject: answer.id,
      title: answer.words,
      about: answer.game,
    })),
  ];
  // A thing and its reports are read one after the other, so one decided in between comes with none left.
  return rows
    .filter(({ count }) => count)
    .sort((a, b) => b.count - a.count || (a.since < b.since ? -1 : a.since > b.since ? 1 : a.id < b.id ? -1 : 1));
}

/** Everyone a case is about, read as its own decision reads them. */
function whoseOf({ checks, userId }: Access, { kind, id, subject }: Open): Promise<Whose> {
  switch (kind) {
    case "game":
      return checks.whoseGame(userId, id).then(({ down }) => down);
    case "page":
      return whosePage(subject);
    case "talk":
      return whosePost({ talkId: id });
    case "reply":
      return whosePost({ replyId: id });
    case "maker":
    case "player":
      return whoseAnswer(id);
    default:
      return whoseReview(kind, id);
  }
}

const isMessage = (kind: Open["kind"]) => kind === "maker" || kind === "player";
/** What the record calls a kind of thing. The ones it calls the same as the queue does aren't here. */
const nameOf = ({ kind, subject }: Pick<Open, "kind" | "subject">) =>
  (isMessage(kind) ? "message" : kind) + " " + subject;

/** What the AI is asked about one thing. An answer from before `since` was about something else. */
function aboutOf(row: Pick<Open, "kind" | "subject">, since: Date) {
  const [kind, id] = nameOf(row).split(" ") as [string, string];
  return { purpose: ["game", "page", "message"].includes(kind) ? "report" : "post", kind, id, since };
}
/**
 * A game or a page counts from its oldest report, or from its last change when that is later. A post counts from when its words
 * last changed, which is its version. A message in a help chat never changes.
 */
async function judgedSince(rows: Pick<Open, "kind" | "subject" | "since" | "version">[]) {
  const changes = await lastChanges(rows.map(({ kind, subject }) => ({ kind, id: subject })));
  return ({ kind, subject, since, version }: (typeof rows)[number]) =>
    isMessage(kind)
      ? new Date(0)
      : kind === "game" || kind === "page"
        ? latest(new Date(since), changes.get(kind + " " + subject))
        : new Date(version);
}
/** What the AI found on a page or a game. With no report left there is nothing to judge. */
async function foundOn(access: Access, thing: Pick<Open, "kind" | "subject">, reports: { madeAt: Date }[]) {
  if (!reports.length) return null;
  const row = { ...thing, since: waitingSince(reports).since, version: "" };
  return findingFor(access, aboutOf(row, (await judgedSince([row]))(row)));
}

/** Who took each thing last, since its oldest open report. The record keeps it, so an old case that was decided counts for nothing. */
async function takers(rows: Open[]) {
  const last = new Map<string, { actorId: string | null; name: string | null; at: string }>();
  const from = rows.map(({ since }) => since).sort()[0];
  for (let cursor: string | null = null; from;) {
    const page: Awaited<ReturnType<typeof recordLines>> = await recordLines({
      see: "every",
      any: { actions: ["report.take"] },
      cursor,
    });
    for (const { subjectKind, subjectId, actorId, actorName: name, at } of page!.lines) {
      const key = subjectKind + " " + subjectId;
      if (at >= from && !last.has(key)) last.set(key, { actorId, name, at });
    }
    cursor = page!.next;
    if (!cursor || page!.lines.at(-1)!.at < from) break;
  }
  return (row: Open) => {
    const take = last.get(nameOf(row));
    return take && take.at >= row.since ? take : null;
  };
}

/** What can't wait comes before everything else, in the order it already has. */
export const urgentFirst = <T extends { urgent?: boolean }>(rows: T[]) =>
  rows.toSorted((a, b) => Number(!!b.urgent) - Number(!!a.urgent));

export async function reportList(access: Access, root: StoreRoot): Promise<ReportQueue> {
  const found = await open(access),
    since = await judgedSince(found);
  const rows = urgentFirst(await seriousFirst(found, row => aboutOf(row, since(row)))),
    taker = await takers(rows);
  return {
    now: systemClock.epochMs(),
    creators: await creatorCases(),
    stores: await storesOff(access, root),
    rows: await Promise.all(
      rows.map(async ({ subject, ...row }) => {
        const open = { subject, ...row },
          take = taker(open);
        // Only for a case of their own does it matter who else could decide it.
        return {
          ...row,
          own: row.own && (await ownFor(access, await whoseOf(access, open))),
          taken: take && (take.actorId === access.userId ? { you: true } : { you: false, name: take.name }),
        };
      }),
    ),
  };
}

export async function reportedCreator(access: Access, locals: App.Locals, id: string): Promise<ReportedCreator> {
  const view = await creatorCase(locals.root, id);
  if (!view) throw new GameError(words.missing, 404);
  const { whose, stream, ...safe } = view;
  const place = view.place === "kick" ? "kick" : "twitch";
  const provider = stream && streamsOf(locals.root, place);
  const channel =
    provider && provider.name !== "off"
      ? provider.pages(stream!, new URL(locals.root.auth.baseURL).host).channel.href
      : null;
  const own =
    access.staff.job !== "owner" && (await selvesOf(access.userId)).includes(whose.writer)
      ? ("yours" as const)
      : await ownFor(access, whose);
  return {
    ...safe,
    place: view.place ? place : null,
    channel,
    own,
    account: accountOf(access, whose),
    mayLock: access.staff.job === "owner" || mayLockPosts(locals.root.looks),
  };
}

function creatorAnswer(
  body: Record<string, unknown>,
): ReportAnswer | { letOn: true } | { lock: true; round: number | null } | null {
  const keys = Object.keys(body).length,
    round = body.round;
  if (
    body.lock === true &&
    keys === 2 &&
    (round === null || (typeof round === "number" && Number.isSafeInteger(round) && round > 0))
  )
    return { lock: true, round } as const;
  if (keys !== 1) return null;
  if (body.letOn === true) return { letOn: true } as const;
  if (body.leaveUp === true) return { leaveUp: true } as const;
  if (body.putBack === true) return { putBack: true } as const;
  const takeDown = PERSON_WHY.find(value => value === body.takeDown);
  return takeDown ? { takeDown } : null;
}

export const decideCreator: PressRun = async (access, body, { locals, params }) => {
  const id = params.post!,
    answer = creatorAnswer(body);
  if (!answer) return empty(400);
  const limited = await tooMany(access);
  if (limited) return limited;
  const by = pressOf(access);
  if ("letOn" in answer) {
    const result = await letChannelOn(by, id);
    return result === "none" ? empty(404) : result === "locked" ? empty(409) : Response.json({ result });
  }
  if ("lock" in answer) {
    const result = await lockFanPost(id, answer.round, by, locals.root, systemClock, true);
    return empty(({ done: 204, waits: 202, gone: 409, own: 404, off: 404 } as const)[result]);
  }
  const result = await answerReport(by, id, answer);
  return empty(({ missing: 404, own: 404, changed: 409, done: 204 } as const)[result]);
};

/** Marks a report as this person's to look at. It stops nobody: whoever takes it last has it, and anyone may still decide. */
export const takeReport: PressRun = async (access, { kind, id }) => {
  if (typeof kind !== "string" || typeof id !== "string") return empty(400);
  const limited = await tooMany(access);
  if (limited) return limited;
  const rows = await open(access),
    row = rows.find(row => row.kind === kind && row.id === id);
  if (!row) return empty(404);
  if ((await takers([row]))(row)?.actorId === access.userId)
    return (await stillHere(access.staff)) ? Response.json({ taken: true }) : empty(404);
  const [subjectKind, subjectId] = nameOf(row).split(" ") as [string, string];
  return (await keepTaken(pressOf(access), await whoseOf(access, row), {
    at: new Date(systemClock.epochMs()),
    subjectKind,
    subjectId,
  }))
    ? Response.json({ taken: true })
    : empty(404);
};

/** Where the account of whoever wrote a reported thing opens, for someone who may look one up. It is never who reported it. */
export const accountOf = ({ staff }: Pick<Access, "staff">, { writer }: Pick<Whose, "writer">) =>
  may(staff.job, staff.ticks, "look_up") ? (accountAddress(writer) ?? null) : null;

/** A page and its reports. A page with none left still opens, to say so. */
export async function pageCase(access: Access, handle: string): Promise<ReportedPage> {
  const page = validHandle(handle) ? await reportedPage(handle) : null;
  if (!page) throw new GameError(words.missing, 404);
  const { name, oneLine, photoKey, extra, links, listed, takenDown, version, reports } = page,
    whose = await whosePage(page.userId);
  return {
    handle,
    name,
    account: accountOf(access, whose),
    oneLine,
    photo: photoUrl(photoKey),
    banner: bannerUrl(extra?.bannerKey ?? null),
    listed,
    takenDown: !!takenDown,
    version,
    links: links.map(({ title, url }) => ({ title, url })),
    own: await ownFor(access, whose),
    ai: await foundOn(access, { kind: "page", subject: page.userId }, reports),
    reports: reports.map(({ reason, note, changedAt }) => ({ reason, note, changedAt })),
    pictures: await putUp(access, page.userId),
    owner: access.staff.job === "owner",
  };
}

export const decideReportedPage: PressRun = async (access, { do: action, reason: said, why, version }, { params }) => {
  if (
    typeof version !== "string" ||
    (why !== undefined && (typeof why !== "string" || why.length > NOTE_LETTERS || why.includes("\0")))
  )
    return empty(400);
  const reason = readPageDownReason(said),
    note = why?.trim() || undefined;
  if (action !== "leave-up" && (action !== "take-down" || !reason)) return empty(400);
  const limited = await tooMany(access);
  if (limited) return limited;
  const call =
    action === "leave-up"
      ? { do: "leave-up" as const, why: note }
      : { do: "take-down" as const, reason: reason!, why: note };
  const result = await decidePage(params.handle ?? "", pressOf(access), version, call);
  return result === "done" ? Response.json({ down: call.do === "take-down" }) : empty(result === "changed" ? 409 : 404);
};

/**
 * A post that a person took down. While nobody can lock one it is for the Owner alone: staff send them its address when it could harm a child, and
 * they report it. After that it opens for whoever may decide on posts, to lock it, and says when it is locked already or was deleted. Someone on
 * staff who wrote it finds nothing here, as nobody tells a writer of a lock. The Owner knows of every lock. The record has everyone who read
 * one here, the Owner too.
 */
async function takenDown(access: Access, kind: PostKind, id: string): Promise<ReportedPost | GonePost | null> {
  const owner = access.staff.job === "owner",
    locks = mayLockPosts(access.looks);
  if (!owner && !locks) return null;
  const selves = await selvesOf(access.userId),
    post = (await postsNow([{ kind, id }])).get(kind + " " + id),
    wroteIt = (writer: string) => !owner && selves.includes(writer);
  if (post && (!post.hiddenAt || wroteIt(post.whose.writer))) return null;
  if (locks) {
    const writer = await writerOfLocked({ kind, id }, post?.whose.writer);
    if (writer && !wroteIt(writer)) return { kind, id, owner, gone: "locked" };
    if (!post) return (await tookDown({ kind, id })) ? { kind, id, owner, gone: "deleted" } : null;
  }
  if (!post?.hiddenById) return null;
  const own = locks ? await ownFor(access, post.whose) : null;
  await keepOpened(access.staff, { kind, id });
  return {
    kind,
    id,
    owner,
    locks,
    down: true,
    version: post.changedAt.toISOString(),
    account: accountOf(access, post.whose),
    own,
    ai: null,
    went: null,
    writer: post.name,
    game: { name: post.game },
    title: post.title ?? undefined,
    words: post.words,
    reports: [],
  };
}

export async function reportedPost(access: Access, kind: string, id: string): Promise<ReportedPost | GonePost> {
  const { userId } = access,
    owner = access.staff.job === "owner",
    locks = mayLockPosts(access.looks);
  if (kind === "review" || kind === "answer") {
    const row = await reviewCase(userId, kind, id),
      whose = row && (await whoseReview(kind, id));
    if (whose)
      return {
        ...row,
        owner,
        locks,
        account: accountOf(access, whose),
        own: await ownFor(access, whose),
        ai: await findingFor(access, aboutOf({ kind, subject: id }, new Date(row.version))),
        went: await saidAtFirst(kind, id, new Date(row.version)),
      };
  } else if (kind === "talk" || kind === "reply") {
    const post = kind === "talk" ? { talkId: id } : { replyId: id },
      row = await postCase(userId, post),
      whose = row && (await whosePost(post));
    if (whose)
      return {
        kind,
        id,
        owner,
        locks,
        version: row.version,
        account: accountOf(access, whose),
        own: await ownFor(access, whose),
        ai: await findingFor(access, aboutOf({ kind, subject: id }, row.changedAt)),
        went: await saidAtFirst(kind, id, row.changedAt),
        writer: row.user.name,
        game: row.game,
        ...("title" in row ? { title: row.title, words: row.body } : { words: row.words }),
        reports: row.reports.map(({ reason, note, changedAt }) => ({ reason, note, at: changedAt.toISOString() })),
      };
  }
  const down = await takenDown(access, kind as PostKind, id);
  if (down) return down;
  throw new GameError(words.missing, 404);
}

export async function report(access: Access, root: StoreRoot) {
  const { checks, userId, slug } = access,
    { id, page, ...found } = await checks.reported(userId, slug),
    { down: whose } = await checks.whoseGame(userId, slug);
  const own = await ownFor(access, whose),
    down = await ownFor(access, whose, TAKES_DOWN),
    up = found.state !== "taken_down";
  const lock = await mayLock(access, whose.writer),
    view = shownOf(page);
  return {
    ...found,
    ...(lock ? await withWords(view) : view),
    reports: found.reports.map(({ reason, note, changedAt }) => ({ reason, note, changedAt })),
    own,
    ai: await foundOn(access, { kind: "game", subject: id }, found.reports),
    rest: up && !own ? restOf(down) : null,
    canRemove: up && !down,
    lock,
    locks: mayLockPosts(access.looks),
    store: await storeOf(access, root, whose),
  };
}

export async function reportedAnswer(access: Access, id: string) {
  const found = await caseForStaff(access.userId, id);
  if (!found) throw new GameError(words.missing, 404);
  const whose = await whoseAnswer(id);
  return {
    ...found,
    account: accountOf(access, whose),
    own: await ownFor(access, whose),
    owner: access.staff.job === "owner",
    locks: mayLockPosts(access.looks),
    ai: await findingFor(access, aboutOf({ kind: found.from, subject: id }, new Date(0))),
  };
}

export const decideGameReports: PressRun = async (access, { version, ...body }) => {
  const { checks, userId, slug } = access;
  await checks.requireStaff(userId, true);
  if (typeof version !== "string") throw new GameError(words.changed, 409);
  if (body.do !== "leave-up" && body.do !== "take-down") throw new GameError(words.action);
  const limited = await tooMany(access);
  if (limited) return limited;
  const press = pressOf(access, body.do === "take-down" ? TAKES_DOWN : undefined);
  return Response.json(
    await checks.resolveReports(
      press,
      slug,
      version,
      body.do === "leave-up"
        ? { do: "leave-up" }
        : { do: "take-down", reason: typeof body.reason === "string" ? body.reason : "" },
    ),
  );
};

// These two carry a key of their own, so a press sent twice is one press.
export const decidePost: PressRun = async (access, fields, { request, params }) => {
  const decision = readDecision(fields),
    { kind, id = "" } = params,
    { viewer } = access,
    press = pressOf(access);
  if (!decision) return empty(400);
  return keyed(request, key =>
    kind === "review" || kind === "answer"
      ? moderateReview(reviewRepository(), viewer, key, kind, id, decision, press)
      : moderatePost(
          talkRepository(),
          viewer,
          key,
          kind === "talk" ? { talkId: id } : { replyId: id },
          decision.action === "leave-up" ? { ...decision, action: "leave" } : decision,
          press,
        ),
  );
};

export const decideHelp: PressRun = async (access, fields, { request, params }) => {
  const input = readHelpDecision(fields);
  if (!input) return empty(400);
  return keyed(request, async key => {
    const answer = await decide(pressOf(access), key, params.message ?? "", input.decision, input.reason);
    if (answer === 400) throw new Error("this decision was read above");
    return answer;
  });
};
