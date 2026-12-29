import { GameError } from "../../features/games/games.ts";
import { switches } from "../../features/staff/staff.ts";
import { asked } from "../../lib/words/asked.ts";
import { pickSiteWords } from "../../lib/words/site/index.ts";

/**
 * Stops a game or a new version from being sent while staff have new games off, with the words its maker reads. A send that
 * fetches files first asks again in its own transaction, `db`, as fetching them can take minutes.
 */
export async function newGamesOpen(db?: Parameters<typeof switches>[0]): Promise<void> {
  if (!(await switches(db)).new_games) throw new GameError(pickSiteWords(asked()).closed.newGames, 409);
}
