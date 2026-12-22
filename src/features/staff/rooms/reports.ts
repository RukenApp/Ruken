import { pickMakerWords } from "../../../lib/words/maker/index.ts";
import { empty, keyed } from "../../actions/actions.ts";
import { GameError } from "../../games/games.ts";
import { decide, readDecision as readHelpDecision, reported } from "../../gethelp/gethelp.ts";
import { reportedPages } from "../../profiles/profiles.ts";
import { moderateReview, readDecision, reportedReviews, reviewCase, reviewRepository } from "../../reviews/reviews.ts";
import { moderatePost, postCase, reportedTalks, talkRepository } from "../../talks/talks.ts";
import type { ReportedPost } from "../views.ts";
import type { Access, PressRun } from "./shell.ts";

const words = pickMakerWords("en").checks;

export async function reportList({ checks, userId }: Access) {
  const games = (await checks.reports(userId)).map(({ game, name, count }) => ({ game, name, count }));
  const [pages, reviews, talks, help] = await Promise.all([reportedPages(), reportedReviews(userId), reportedTalks(userId), reported(userId)]);
  if (!reviews || !talks || !help) throw new GameError(words.missing, 404);
  return { games, pages, reviews, talks, help };
}

export async function reportedPost(userId: string, kind: string, id: string): Promise<ReportedPost> {
  if (kind === "review" || kind === "answer") {
    const row = await reviewCase(userId, kind, id);
    if (row) return row;
  } else if (kind === "talk" || kind === "reply") {
    const row = await postCase(userId, kind === "talk" ? { talkId: id } : { replyId: id });
    if (row) return {
      kind, id, version: row.version, writer: row.user.name,
      ...("title" in row ? { title: row.title, words: row.body, game: row.game } : { words: row.words, game: row.talk.game }),
      reports: row.reports.map(({ reason, note, changedAt }) => ({ reason, note, at: changedAt.toISOString() })),
    };
  }
  throw new GameError(words.missing, 404);
}

export const report = ({ checks, userId, slug }: Access) => checks.reported(userId, slug);

export const decideGameReports: PressRun = async ({ checks, userId, slug }, { version, ...body }) => {
  await checks.requireStaff(userId, true);
  if (typeof version !== "string") throw new GameError(words.changed, 409);
  if (body.do !== "leave-up" && body.do !== "take-down") throw new GameError(words.action);
  return Response.json(await checks.resolveReports(userId, slug, version, body.do === "leave-up" ? { do: "leave-up" }
    : { do: "take-down", reason: typeof body.reason === "string" ? body.reason : "" }));
};

// These two carry a key of their own, so a press sent twice is one press.
export const decidePost: PressRun = async ({ viewer }, fields, { request, params }) => {
  const decision = readDecision(fields), { kind, id = "" } = params;
  if (!decision) return empty(400);
  return keyed(request, key => kind === "review" || kind === "answer"
    ? moderateReview(reviewRepository(), viewer, key, kind, id, decision)
    : moderatePost(talkRepository(), viewer, key, kind === "talk" ? { talkId: id } : { replyId: id },
      decision.action === "leave-up" ? { ...decision, action: "leave" } : decision));
};

export const decideHelp: PressRun = async ({ userId }, fields, { request, params }) => {
  const input = readHelpDecision(fields);
  if (!input) return empty(400);
  return keyed(request, async key => {
    const answer = await decide(userId, key, params.message ?? "", input.decision, input.reason);
    if (answer === 400) throw new Error("this decision was read above");
    return answer;
  });
};
