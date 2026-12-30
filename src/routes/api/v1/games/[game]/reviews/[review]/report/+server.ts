import { readPostReport, reviewRepository } from "../../../../../../../../features/reviews/reviews.ts";
import { changePost } from "../../../../social.server.ts";

export const PUT = changePost(readPostReport, ({ game, event }, viewer, id, report) =>
  reviewRepository().save(viewer, id, {
    kind: "report-review",
    gameId: game.id,
    post: "review",
    reviewId: event.params.review!,
    report,
  }),
);
