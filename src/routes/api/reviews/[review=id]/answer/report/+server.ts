import type { RequestHandler } from "./$types";
import { command, empty, keyed } from "../../../../../../features/actions/actions.ts";
import { readPostReport, reviewRepository } from "../../../../../../features/reviews/reviews.ts";
import { match } from "../../../../../../params/id.ts";
import { signedIn } from "../../../../../../lib/server/from-here.ts";

export const PUT: RequestHandler = signedIn(async ({ request, params }, viewer) => {
  if (!match(params.review)) return empty(404);
  return command(request, readPostReport, (id, input) =>
    reviewRepository().save(viewer, id, {
      kind: "report-review",
      reviewId: params.review,
      post: "answer",
      report: input,
    }),
  );
});

export const DELETE: RequestHandler = signedIn(async ({ request, params }, viewer) => {
  if (!match(params.review)) return empty(404);
  return keyed(request, id =>
    reviewRepository().save(viewer, id, {
      kind: "report-review",
      reviewId: params.review,
      post: "answer",
      report: null,
    }),
  );
});
