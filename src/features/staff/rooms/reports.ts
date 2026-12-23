import { systemClock } from "../../../lib/clock.ts";
import { pickMakerWords } from "../../../lib/words/maker/index.ts";
import { validHandle } from "../../accounts/accounts.ts";
import { empty, keyed, ownOf, waitingSince } from "../../actions/actions.ts";
import { NOTE_LETTERS } from "../../checks/checks.ts";
import { GameError } from "../../games/games.ts";
import { caseForStaff, decide, readDecision as readHelpDecision, reported } from "../../gethelp/gethelp.ts";
import { bannerUrl, decidePage, photoUrl, readPageReport, reportedPage, reportedPages } from "../../profiles/profiles.ts";
import { recordLines } from "../../record/record.ts";
import { moderateReview, readDecision, reportedReviews, reviewCase, reviewRepository } from "../../reviews/reviews.ts";
import { moderatePost, postCase, reportedTalks, talkRepository } from "../../talks/talks.ts";
import { keepTaken } from "../repository.ts";
import type { ReportedPage, ReportedPost, ReportQueue, ReportRow } from "../views.ts";
import { ownFor, pressOf, tooMany } from "./record.ts";
import type { Access, PressRun } from "./shell.ts";

const words = pickMakerWords("en").checks;

/** A row before it is told who took it. `subject` names the thing in the record, and stays on the server. */
type Open = Omit<ReportRow, "taken"> & { subject: string };

/** Everything reported and not decided: the most reported first, then what waits longest. */
async function open({ checks, userId }: Access): Promise<Open[]> {
  const games = await checks.reportQueue(userId);
  const [pages, reviews, talks, help] = await Promise.all([reportedPages(), reportedReviews(userId), reportedTalks(userId), reported(userId)]);
  if (!reviews || !talks || !help) throw new GameError(words.missing, 404);
  const waiting = ({ count, since, version, own }: Pick<Open, "count" | "since" | "version" | "own">) => ({ count, since, version, own });
  const rows: Open[] = [
    ...games.map(game => ({ ...waiting(game), kind: "game" as const, id: game.slug, subject: game.id, title: game.name, about: null })),
    ...pages.map(page => ({ ...waiting({ ...page, ...waitingSince(page.reports), own: ownOf(page.userId, page.reports, userId) }),
      kind: "page" as const, id: page.handle, subject: page.userId, title: page.name, about: "@" + page.handle })),
    ...[...reviews, ...talks].map(post => ({ ...waiting(post), kind: post.kind, id: post.id, subject: post.id,
      title: post.words || ("stars" in post && post.stars ? { stars: post.stars } : ""), about: post.game.name })),
    ...help.map(answer => ({ ...waiting({ ...answer, version: "" }), kind: answer.from, id: answer.id, subject: answer.id, title: answer.words, about: answer.game })),
  ];
  // A thing and its reports are read one after the other, so one decided in between comes with none left.
  return rows.filter(({ count }) => count).sort((a, b) => b.count - a.count || (a.since < b.since ? -1 : a.since > b.since ? 1 : a.id < b.id ? -1 : 1));
}

/** What the record calls a kind of thing. The ones it calls the same as the queue does aren't here. */
const nameOf = ({ kind, subject }: Pick<Open, "kind" | "subject">) => (kind === "maker" || kind === "player" ? "message" : kind) + " " + subject;

/** Who took each thing last, since its oldest open report. The record keeps it, so an old case that was decided counts for nothing. */
async function takers(rows: Open[]) {
  const last = new Map<string, { actorId: string | null; name: string | null; at: string }>();
  const from = rows.map(({ since }) => since).sort()[0];
  for (let cursor: string | null = null; from;) {
    const page: Awaited<ReturnType<typeof recordLines>> = await recordLines({ see: "every", any: { actions: ["report.take"] }, cursor });
    for (const { subjectKind, subjectId, actorId, actorName: name, at } of page!.lines) {
      const key = subjectKind + " " + subjectId;
      if (at >= from && !last.has(key)) last.set(key, { actorId, name, at });
    }
    cursor = page!.next;
    if (!cursor || page!.lines.at(-1)!.at < from) break;
  }
  return (row: Open) => { const take = last.get(nameOf(row)); return take && take.at >= row.since ? take : null; };
}

export async function reportList(access: Access): Promise<ReportQueue> {
  const rows = await open(access), taker = await takers(rows);
  // Asked once: whether nobody else could decide what is this person's own.
  const alone = rows.some(({ own }) => own) && !await ownFor(access, "yours");
  return { now: systemClock.epochMs(), rows: rows.map(({ subject, ...row }) => {
    const take = taker({ subject, ...row });
    return { ...row, own: alone ? null : row.own, taken: take && (take.actorId === access.userId ? { you: true } : { you: false, name: take.name }) };
  }) };
}

/** Marks a report as this person's to look at. It stops nobody: whoever takes it last has it, and anyone may still decide. */
export const takeReport: PressRun = async (access, { kind, id }) => {
  if (typeof kind !== "string" || typeof id !== "string") return empty(400);
  const limited = await tooMany(access);
  if (limited) return limited;
  const rows = await open(access), row = rows.find(row => row.kind === kind && row.id === id);
  if (!row) return empty(404);
  if ((await takers([row]))(row)?.actorId === access.userId) return Response.json({ taken: true });
  const [subjectKind, subjectId] = nameOf(row).split(" ") as [string, string];
  return await keepTaken(pressOf(access), row.own, { at: new Date(systemClock.epochMs()), subjectKind, subjectId })
    ? Response.json({ taken: true }) : empty(404);
};

/** A page and its reports. A page with none left still opens, to say so. */
export async function pageCase(access: Access, handle: string): Promise<ReportedPage> {
  const page = validHandle(handle) ? await reportedPage(handle) : null;
  if (!page) throw new GameError(words.missing, 404);
  const { name, oneLine, photoKey, extra, links, listed, takenDown, version, reports } = page;
  return { handle, name, oneLine, photo: photoUrl(photoKey), banner: bannerUrl(extra?.bannerKey ?? null), listed, takenDown: !!takenDown, version,
    links: links.map(({ title, url }) => ({ title, url })), own: await ownFor(access, ownOf(page.userId, reports, access.userId)),
    reports: reports.map(({ reason, note, changedAt }) => ({ reason, note, changedAt })) };
}

export const decideReportedPage: PressRun = async (access, { do: action, reason: said, why, version }, { params }) => {
  if (typeof version !== "string" || (why !== undefined && (typeof why !== "string" || why.length > NOTE_LETTERS || why.includes("\0")))) return empty(400);
  const reason = readPageReport({ reason: said })?.reason, note = why?.trim() || undefined;
  if (action !== "leave-up" && (action !== "take-down" || !reason)) return empty(400);
  const limited = await tooMany(access);
  if (limited) return limited;
  const call = action === "leave-up" ? { do: "leave-up" as const, why: note } : { do: "take-down" as const, reason: reason!, why: note };
  const result = await decidePage(params.handle ?? "", pressOf(access), version, call);
  return result === "done" ? Response.json({ down: call.do === "take-down" }) : empty(result === "changed" ? 409 : 404);
};

export async function reportedPost(access: Access, kind: string, id: string): Promise<ReportedPost> {
  const { userId } = access;
  if (kind === "review" || kind === "answer") {
    const row = await reviewCase(userId, kind, id);
    if (row) return { ...row, own: await ownFor(access, row.own) };
  } else if (kind === "talk" || kind === "reply") {
    const row = await postCase(userId, kind === "talk" ? { talkId: id } : { replyId: id });
    if (row) return {
      kind, id, version: row.version, own: await ownFor(access, row.own), writer: row.user.name, game: row.game,
      ...("title" in row ? { title: row.title, words: row.body } : { words: row.words }),
      reports: row.reports.map(({ reason, note, changedAt }) => ({ reason, note, at: changedAt.toISOString() })),
    };
  }
  throw new GameError(words.missing, 404);
}

export async function report(access: Access) {
  const found = await access.checks.reported(access.userId, access.slug);
  return { ...found, own: await ownFor(access, found.own) };
}

export async function reportedAnswer(access: Access, id: string) {
  const found = await caseForStaff(access.userId, id);
  if (!found) throw new GameError(words.missing, 404);
  return { ...found, own: await ownFor(access, found.own) };
}

export const decideGameReports: PressRun = async (access, { version, ...body }) => {
  const { checks, userId, slug } = access;
  await checks.requireStaff(userId, true);
  if (typeof version !== "string") throw new GameError(words.changed, 409);
  if (body.do !== "leave-up" && body.do !== "take-down") throw new GameError(words.action);
  const limited = await tooMany(access);
  if (limited) return limited;
  return Response.json(await checks.resolveReports(pressOf(access), slug, version, body.do === "leave-up" ? { do: "leave-up" }
    : { do: "take-down", reason: typeof body.reason === "string" ? body.reason : "" }));
};

// These two carry a key of their own, so a press sent twice is one press.
export const decidePost: PressRun = async (access, fields, { request, params }) => {
  const decision = readDecision(fields), { kind, id = "" } = params, { viewer } = access, press = pressOf(access);
  if (!decision) return empty(400);
  return keyed(request, key => kind === "review" || kind === "answer"
    ? moderateReview(reviewRepository(), viewer, key, kind, id, decision, press)
    : moderatePost(talkRepository(), viewer, key, kind === "talk" ? { talkId: id } : { replyId: id },
      decision.action === "leave-up" ? { ...decision, action: "leave" } : decision, press));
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
