import type { RequestHandler } from "./$types";
import { command, empty, keyed, noStore } from "../../../../../features/actions/actions.ts";
import { readReview, reviewRepository, saveReview } from "../../../../../features/reviews/reviews.ts";
import { slugProblem } from "../../../../../features/games/games.ts";
import { andLook } from "../../../../../features/looks/looks.ts";

export const PUT: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const viewer = locals.viewer;
  if (!viewer) return empty(401);
  if (slugProblem(params.slug)) return empty(404);
  return command(request, readReview, (id, input) =>
    andLook(
      locals.root,
      viewer.userId,
      saveReview(reviewRepository(undefined, locals.root.looker), viewer, id, params.slug, input),
    ),
  );
};

export const DELETE: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const viewer = locals.viewer;
  if (!viewer) return empty(401);
  if (slugProblem(params.slug)) return empty(404);
  return keyed(request, id => saveReview(reviewRepository(), viewer, id, params.slug, null));
};
