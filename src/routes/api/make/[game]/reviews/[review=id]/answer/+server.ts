import type { RequestHandler } from "./$types";
import { match } from "../../../../../../../params/id.ts";
import { command, empty, noStore } from "../../../../../../../features/actions/actions.ts";
import { slugProblem } from "../../../../../../../features/games/games.ts";
import { andLook } from "../../../../../../../features/looks/looks.ts";
import { answerReview, readAnswer, reviewRepository } from "../../../../../../../features/reviews/reviews.ts";

export const PUT: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const viewer = locals.viewer;
  if (!viewer) return empty(401);
  if (slugProblem(params.game) || !match(params.review)) return empty(404);
  return command(request, readAnswer, (id, input) =>
    andLook(
      locals.root,
      viewer.userId,
      answerReview(reviewRepository(undefined, locals.root.looker), viewer, id, params.game, params.review, input),
    ),
  );
};
