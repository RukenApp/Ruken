import { pickMakerWords } from "../../../lib/words/maker/index.ts";
import { GameError } from "../../games/games.ts";
import { reported } from "../../gethelp/gethelp.ts";
import { reportedPages } from "../../profiles/profiles.ts";
import { reportedReviews, reviewCase } from "../../reviews/reviews.ts";
import { postCase, reportedTalks } from "../../talks/talks.ts";
import type { ReportedPost } from "../views.ts";
import type { Access } from "./shell.ts";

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
