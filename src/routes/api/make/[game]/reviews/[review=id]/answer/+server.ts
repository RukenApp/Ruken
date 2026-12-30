import type { RequestHandler } from "./$types";
import { match } from "../../../../../../../params/id.ts";
import { command, empty } from "../../../../../../../features/actions/actions.ts";
import { slugProblem } from "../../../../../../../features/games/games.ts";
import { andLook } from "../../../../../../../features/looks/looks.ts";
import { answerReview, readAnswer, reviewRepository } from "../../../../../../../features/reviews/reviews.ts";
import { signedIn } from "../../../../../../../lib/server/from-here.ts";

export const PUT: RequestHandler = signedIn(async ({ request, locals, params }, viewer) => {
  if (slugProblem(params.game) || !match(params.review)) return empty(404);
  return command(request, readAnswer, (id, input) =>
    andLook(
      locals.root,
      viewer.userId,
      answerReview(reviewRepository(undefined, locals.root.looker), viewer, id, params.game, params.review, input),
    ),
  );
});
