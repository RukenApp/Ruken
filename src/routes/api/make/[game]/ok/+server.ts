import type { RequestHandler } from "./$types";
import { GameError } from "../../../../../features/games/games.ts";
import { makingAchievements } from "../../../../../features/kit/kit.ts";
import { makingLanguages } from "../../../../../features/languages/languages.ts";
import { asked } from "../../../../../lib/words/asked.ts";
import { pickMakerWords } from "../../../../../lib/words/maker/index.ts";
import { seenIn, sendGame } from "../../../send-game.server.ts";
import { bodyOf, makerRequest } from "../maker.server.ts";
import { signedIn } from "../../../../../lib/server/from-here.ts";

/**
 * What an Owner says to a change someone who can edit made: yes to the very version they looked at, which goes for a check, or back with why.
 * An achievement or a language is asked about by itself, and a yes to one is its own Send (`achievements/[award]/state`).
 */
export const POST: RequestHandler = signedIn(async ({ request, locals, params }) => {
  return makerRequest(params.game, locals, async (games, game) => {
    const { say, seen, mine, words, award, language } = await bodyOf(request),
      at = seenIn(seen);
    if (say === "yes" && at !== undefined) return sendGame(locals.root, games, game, at, { asked: true, mine });
    if (say !== "back") throw new GameError(pickMakerWords(asked()).questions.invalid);
    if (language !== undefined && typeof language !== "string")
      throw new GameError(pickMakerWords(asked()).questions.invalid);
    if (language !== undefined) return makingLanguages(game, locals.root).sendBackAsk(language, words);
    if (award === undefined) return games.sendBackAsk(game.slug, game.makerUserId, words);
    if (typeof award !== "string") throw new GameError(pickMakerWords(asked()).questions.invalid);
    return makingAchievements(game).sendBackAsk({ id: award }, words);
  });
});
