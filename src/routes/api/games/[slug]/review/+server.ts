import type { RequestHandler } from "./$types";
import { command, empty, keyed } from "../../../../../features/actions/actions.ts";
import { readReview, reviewRepository, saveReview } from "../../../../../features/reviews/reviews.ts";
import { slugProblem } from "../../../../../features/games/games.ts";
import { andLook } from "../../../../../features/looks/looks.ts";
import { signedIn } from "../../../../../lib/server/from-here.ts";

export const PUT: RequestHandler = signedIn(async ({ request, locals, params }, viewer) => {
  if (slugProblem(params.slug)) return empty(404);
  return command(request, readReview, (id, input) =>
    andLook(
      locals.root,
      viewer.userId,
      saveReview(reviewRepository(undefined, locals.root.looker), viewer, id, params.slug, input),
    ),
  );
});

export const DELETE: RequestHandler = signedIn(async ({ request, params }, viewer) => {
  if (slugProblem(params.slug)) return empty(404);
  return keyed(request, id => saveReview(reviewRepository(), viewer, id, params.slug, null));
});
