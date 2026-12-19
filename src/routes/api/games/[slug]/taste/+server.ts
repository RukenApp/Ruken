import type { RequestHandler } from "./$types";
import { slugProblem } from "../../../../../features/games/games.ts";
import { empty, noStore, gameTaste } from "../../../../../features/actions/actions.ts";

export const GET: RequestHandler = async ({ locals, params }) => {
  const viewer = locals.viewer;
  if (!viewer) return empty(401);
  if (slugProblem(params.slug)) return empty(404);
  const card = await gameTaste(viewer, params.slug);
  return card ? Response.json(card, { headers: noStore }) : empty(404);
};
