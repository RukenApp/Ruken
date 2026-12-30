import type { RequestHandler } from "./$types";
import { slugProblem } from "../../../../../features/games/games.ts";
import { empty, noStore, command } from "../../../../../features/actions/actions.ts";
import { andLook } from "../../../../../features/looks/looks.ts";
import {
  talkRepository,
  readSort,
  offsetOf,
  talksOf,
  readTopic,
  startTalk,
} from "../../../../../features/talks/talks.ts";
import { signedIn } from "../../../../../lib/server/from-here.ts";

export const GET: RequestHandler = async ({ url, locals, params }) => {
  if (slugProblem(params.slug)) return empty(404);
  const sort = readSort(url.searchParams),
    offset = offsetOf(url.searchParams);
  if (!sort || offset === null) return empty(400);
  const data = await talksOf(locals.viewer, params.slug, sort, offset);
  return data ? Response.json(data, { headers: noStore }) : empty(404);
};

export const POST: RequestHandler = signedIn(async ({ request, locals, params }, viewer) => {
  if (slugProblem(params.slug)) return empty(404);
  return command(request, readTopic, (id, input) =>
    andLook(
      locals.root,
      viewer.userId,
      startTalk(talkRepository(undefined, undefined, locals.root.looker), viewer, id, params.slug, input),
    ),
  );
});
