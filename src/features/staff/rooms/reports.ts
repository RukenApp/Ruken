import { pickMakerWords } from "../../../lib/words/maker/index.ts";
import { empty, keyed } from "../../actions/actions.ts";
import { GameError } from "../../games/games.ts";
import { caseForStaff, decide, readDecision as readHelpDecision, reported, whoseAnswer } from "../../gethelp/gethelp.ts";
import { reportedPages } from "../../profiles/profiles.ts";
import { moderateReview, readDecision, reportedReviews, reviewCase, reviewRepository, whoseReview } from "../../reviews/reviews.ts";
import { moderatePost, postCase, reportedTalks, talkRepository, whosePost } from "../../talks/talks.ts";
import type { ReportedPost } from "../views.ts";
import { ownFor, pressOf, restOf, TAKES_DOWN, tooMany } from "./record.ts";
import type { Access, PressRun } from "./shell.ts";

const words = pickMakerWords("en").checks;

export async function reportList({ checks, userId }: Access) {
  const games = (await checks.reports(userId)).map(({ game, name, count }) => ({ game, name, count }));
  const [pages, reviews, talks, help] = await Promise.all([reportedPages(), reportedReviews(userId), reportedTalks(userId), reported(userId)]);
  if (!reviews || !talks || !help) throw new GameError(words.missing, 404);
  return { games, pages, reviews, talks, help };
}

export async function reportedPost(access: Access, kind: string, id: string): Promise<ReportedPost> {
  const { userId } = access;
  if (kind === "review" || kind === "answer") {
    const row = await reviewCase(userId, kind, id);
    if (row) return { ...row, own: await ownFor(access, await whoseReview(kind, id)) };
  } else if (kind === "talk" || kind === "reply") {
    const post = kind === "talk" ? { talkId: id } : { replyId: id }, row = await postCase(userId, post);
    if (row) return {
      kind, id, version: row.version, own: await ownFor(access, await whosePost(post)), writer: row.user.name, game: row.game,
      ...("title" in row ? { title: row.title, words: row.body } : { words: row.words }),
      reports: row.reports.map(({ reason, note, changedAt }) => ({ reason, note, at: changedAt.toISOString() })),
    };
  }
  throw new GameError(words.missing, 404);
}

export async function report(access: Access) {
  const { checks, userId, slug } = access, found = await checks.reported(userId, slug), whose = await checks.whoseGame(userId, slug);
  const own = await ownFor(access, whose), down = await ownFor(access, whose, TAKES_DOWN), up = found.state !== "taken_down";
  return { ...found, own, rest: up && !own ? restOf(down) : null, canRemove: up && !down };
}

export async function reportedAnswer(access: Access, id: string) {
  const found = await caseForStaff(access.userId, id);
  if (!found) throw new GameError(words.missing, 404);
  return { ...found, own: await ownFor(access, await whoseAnswer(id)) };
}

export const decideGameReports: PressRun = async (access, { version, ...body }) => {
  const { checks, userId, slug } = access;
  await checks.requireStaff(userId, true);
  if (typeof version !== "string") throw new GameError(words.changed, 409);
  if (body.do !== "leave-up" && body.do !== "take-down") throw new GameError(words.action);
  const limited = await tooMany(access);
  if (limited) return limited;
  const press = pressOf(access, body.do === "take-down" ? TAKES_DOWN : undefined);
  return Response.json(await checks.resolveReports(press, slug, version, body.do === "leave-up" ? { do: "leave-up" }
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
