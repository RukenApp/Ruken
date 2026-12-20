import type { RequestHandler } from "./$types";
import { match } from "../../../../../../../params/id.ts";
import { command, empty, noStore, readSwitch } from "../../../../../../../features/actions/actions.ts";
import { slugProblem } from "../../../../../../../features/games/games.ts";
import { makerTalk, talkRepository } from "../../../../../../../features/talks/talks.ts";

export const PUT: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const viewer = locals.viewer;
  if (!viewer) return empty(401);
  if (slugProblem(params.game) || !match(params.talk)) return empty(404);
  return command(request, readSwitch, async (id, on) => {
    const repo = talkRepository();
    const game = await repo.game(viewer, params.game);
    return game ? makerTalk(repo, viewer, id, game.id, params.talk, "closed", on) : 404;
  });
};
