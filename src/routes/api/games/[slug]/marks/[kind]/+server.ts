import type { RequestHandler } from "./$types";
import { slugProblem } from "../../../../../../features/games/games.ts";
import {
  empty,
  noStore,
  actionRepository,
  command,
  readSwitch,
  isMark,
  mark,
} from "../../../../../../features/actions/actions.ts";

export const PUT: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const viewer = locals.viewer;
  if (!viewer) return empty(401);
  if (slugProblem(params.slug)) return empty(404);
  const { kind } = params;
  if (!isMark(kind)) return empty(404);
  return command(request, readSwitch, (id, on) => mark(actionRepository(), viewer, id, params.slug, kind, on));
};
