import type { RequestHandler } from "./$types";
import { slugProblem } from "../../../../../../features/games/games.ts";
import {
  empty,
  actionRepository,
  command,
  readSwitch,
  isMark,
  mark,
} from "../../../../../../features/actions/actions.ts";
import { signedIn } from "../../../../../../lib/server/from-here.ts";

export const PUT: RequestHandler = signedIn(async ({ request, params }, viewer) => {
  if (slugProblem(params.slug)) return empty(404);
  const { kind } = params;
  if (!isMark(kind)) return empty(404);
  return command(request, readSwitch, (id, on) => mark(actionRepository(), viewer, id, params.slug, kind, on));
});
