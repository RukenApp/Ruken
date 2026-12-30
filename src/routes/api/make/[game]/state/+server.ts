import { createChecks } from "../../../../../features/checks/checks.ts";
import {
  canPutBack,
  deleteRemoved,
  forOwner,
  GameError,
  setShowsPlayerCount,
  text,
  undoRemoval,
} from "../../../../../features/games/games.ts";
import { gameFilesOf } from "../../../../../features/gamefiles/gamefiles.ts";
import { inAsked } from "../../../../../lib/words/asked.ts";
import { pickMakerWords } from "../../../../../lib/words/maker/index.ts";
import type { RequestHandler } from "./$types";
import { newGamesOpen } from "../../../new-games.server.ts";
import { bodyOf, makerRequest } from "../maker.server.ts";

const words = inAsked(pickMakerWords);

export const POST: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403 });
  const { viewer } = locals;
  if (!viewer) return new Response(null, { status: 401 });
  const { userId } = viewer;
  const slug = params.game;
  return makerRequest(slug, locals, async (games, game) => {
    const { action, part, show, token } = await bodyOf(request);
    let keys: string[];
    switch (action) {
      case "undo":
        return undoRemoval(locals.root, game, text(token));
      // An Owner's news. It would be gone before one read it.
      case "seen":
        forOwner(game);
        return createChecks(locals.root).markAcceptedSeen(userId, slug);
      case "count":
        if (typeof show !== "boolean") throw new GameError(words.questions.invalid);
        return setShowsPlayerCount(game, show);
      case "take-off":
        keys = await games.takeOff(slug, userId);
        break;
      case "put-back":
        forOwner(game);
        // One that changed while it was off goes to a person again, so it is a game being sent.
        if (game.state === "taken_off" && !canPutBack(game)) {
          await newGamesOpen();
          await gameFilesOf(locals.root).settle(game, newGamesOpen);
        }
        return games.putBack(slug, userId);
      case "throw-away":
        keys = await games.throwAway(slug, userId);
        break;
      case "take-back-held":
        if (part !== undefined && (typeof part !== "string" || !part)) throw new GameError(words.questions.invalid);
        keys = await games.takeBackHeld(slug, userId, part);
        break;
      default:
        throw new GameError(words.questions.invalid);
    }
    await deleteRemoved(locals.root.files, keys);
  });
};
