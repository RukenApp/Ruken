import { createChecks } from "../../../../../features/checks/checks.ts";
import { GameError, setShowsPlayerCount, text, undoRemoval } from "../../../../../features/games/games.ts";
import { pickMakerWords } from "../../../../../lib/words/maker/index.ts";
import type { RequestHandler } from "./$types";
import { bodyOf, makerRequest } from "../maker.server.ts";

const words = pickMakerWords("en");

export const POST: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403 });
  const { viewer } = locals;
  if (!viewer) return new Response(null, { status: 401 });
  const { userId } = viewer;
  const slug = params.game;
  return makerRequest(slug, userId, async (games, game) => {
    const { action, part, show, token } = await bodyOf(request);
    let keys: string[];
    switch (action) {
      case "undo": return undoRemoval(locals.root, game, text(token));
      case "seen": return createChecks(locals.root).markAcceptedSeen(userId, slug);
      case "count":
        if (typeof show !== "boolean") throw new GameError(words.questions.invalid);
        return setShowsPlayerCount(slug, userId, show);
      case "take-off": keys = await games.takeOff(slug, userId); break;
      case "put-back": return games.putBack(slug, userId);
      case "throw-away": keys = await games.throwAway(slug, userId); break;
      case "take-back-held":
        if (part !== undefined && (typeof part !== "string" || !part)) throw new GameError(words.questions.invalid);
        keys = await games.takeBackHeld(slug, userId, part);
        break;
      default: throw new GameError(words.questions.invalid);
    }
    for (const key of keys) {
      if (key.endsWith("/")) await locals.root.files.deleteAll(key);
      else await locals.root.files.delete(key);
    }
  });
};
