import { gameFilesOf } from "../../../../../features/gamefiles/gamefiles.ts";
import { recordClips } from "../../../../../features/games/games.ts";
import type { RequestHandler } from "./$types";
import { newGamesOpen } from "../../../new-games.server.ts";
import { makerRequest } from "../maker.server.ts";

export const POST: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403 });
  const { viewer } = locals;
  if (!viewer) return new Response(null, { status: 401 });
  const { userId } = viewer;
  const slug = params.game;
  const files = locals.root?.files;
  return makerRequest(slug, userId, async (games, game) => {
    await newGamesOpen();
    if (!["draft", "sent_back", "taken_off", "live"].includes(game.state)) return games.sendForReview(slug, userId);
    await gameFilesOf(locals.root).settle(game, newGamesOpen);
    if (game.state === "live" && !game.heldAnswers?.files && !game.pendingPullId &&
        (game.heldAnswers || game.heldBannerKey || game.hasHeldMedia))
      return games.sendLiveChanges(slug, userId, files);
    // Files that came in a .zip are here already.
    if (!(game.heldAnswers?.files ?? game).repoFullName)
      return game.state === "live" ? games.sendLiveChanges(slug, userId, files) : games.sendForReview(slug, userId, files);
    if (files) await recordClips(files, game.id);
    await gameFilesOf(locals.root).pull(game, newGamesOpen, true);
  });
};
