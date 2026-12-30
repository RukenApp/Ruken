import { gameFilesOf } from "../../../../../features/gamefiles/gamefiles.ts";
import { isWhole, ownGameOr404 } from "../../../../../features/games/games.ts";
import { systemClock } from "../../../../../lib/clock.ts";
import { newGamesOpen } from "../../../new-games.server.ts";
import type { RequestHandler } from "./$types";
import { bodyOf, makerRequest } from "../maker.server.ts";

export const POST: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403 });
  const { viewer } = locals;
  if (!viewer) return new Response(null, { status: 401 });
  const { userId } = viewer;
  const slug = params.game;
  return makerRequest(slug, locals, async (games, was) => {
    const input = await bodyOf(request);
    // New files for a game that waits go to a person as they are.
    if (input.question === "files" && was.pendingSince) await newGamesOpen();
    const saved = await games.answers(slug, userId, input);
    if (input.question === "files") {
      const game = await ownGameOr404(games, slug, userId);
      // While a change waits in a game that isn't whole, only what it is made with was saved. Its files stay.
      if (game.state !== "live" || !game.pendingSince || isWhole(game, systemClock))
        await gameFilesOf(locals.root).refresh(game, newGamesOpen);
    }
    return saved;
  });
};
