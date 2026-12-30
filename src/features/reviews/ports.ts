import type { Answer, Decider, Player } from "../actions/actions.ts";
import type { readPage, readReview } from "./rules.ts";
import type { readDecision, readPostReport } from "./reports.ts";
import type { readVote } from "./votes.ts";

export type ReviewInput = NonNullable<ReturnType<typeof readReview>>;
export type ReviewPage = NonNullable<ReturnType<typeof readPage>>;
export type PostKind = "review" | "answer";
export type ReportReason = NonNullable<ReturnType<typeof readPostReport>>["reason"];
export type ReviewChange =
  | { kind: "review"; gameId: string; input: ReviewInput | null }
  | { kind: "helpful"; reviewId: string; vote: NonNullable<ReturnType<typeof readVote>>["vote"] }
  | {
      kind: "report-review";
      gameId?: string;
      reviewId: string;
      post: PostKind;
      report: ReturnType<typeof readPostReport>;
    }
  | { kind: "answer"; reviewId: string; game: string; words: string }
  | {
      kind: "moderate-review";
      reviewId: string;
      post: PostKind;
      decision: NonNullable<ReturnType<typeof readDecision>>;
      by: Decider;
    };

export interface ReviewRepository {
  game(viewer: Player, slug: string): Promise<{ id: string } | null>;
  save(viewer: Player, id: string, change: ReviewChange): Promise<Answer>;
}

/** How a game's reviews moved in some days. A score needs three reviews, as on the game's page. All time has nothing new and nothing before. */
export type ScoreSince = { score: number | null; before: number | null; fresh: number | null; all: number };
