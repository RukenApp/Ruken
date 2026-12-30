import type { RequestHandler } from "./$types";
import { match } from "../../../../../../../params/id.ts";
import { command, empty, readSwitch } from "../../../../../../../features/actions/actions.ts";
import { slugProblem } from "../../../../../../../features/games/games.ts";
import { makerTalk, talkRepository } from "../../../../../../../features/talks/talks.ts";
import { signedIn } from "../../../../../../../lib/server/from-here.ts";

export const PUT: RequestHandler = signedIn(async ({ request, params }, viewer) => {
  if (slugProblem(params.game) || !match(params.talk)) return empty(404);
  return command(request, readSwitch, async (id, on) => {
    const repo = talkRepository();
    const game = await repo.game(viewer, params.game);
    return game ? makerTalk(repo, viewer, id, game.id, params.talk, "closed", on) : 404;
  });
});
