import { GameError } from "../../features/games/games.ts";
import { switches } from "../../features/staff/staff.ts";
import { pickSiteWords } from "../../lib/words/site/index.ts";

/** Stops a game or a new version from being sent while staff have new games off, with the words its maker reads. */
export async function newGamesOpen(): Promise<void> {
  if (!(await switches()).new_games) throw new GameError(pickSiteWords("en").closed.newGames, 409);
}
