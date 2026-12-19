import type { RequestHandler } from "./$types";
import { empty, noStore } from "../../../../../features/actions/actions.ts";
import { slugProblem } from "../../../../../features/games/games.ts";
import { readPage, reviewsOf } from "../../../../../features/reviews/reviews.ts";

export const GET: RequestHandler = async ({ params, url, locals }) => {
  if (slugProblem(params.slug)) return empty(404);
  const page = readPage(url.searchParams);
  if (!page) return empty(400);
  const result = await reviewsOf(locals.viewer, params.slug, page);
  return result ? Response.json(result, { headers: noStore }) : empty(404);
};
