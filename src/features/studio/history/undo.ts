import { forOwner, GameError, gamesBy, lineIn, ownGameOr404, updatesOf, type Hand } from "../../games/games.ts";
import { makingAchievements } from "../../kit/kit.ts";
import { makingExtras } from "../../store/store.ts";
import { systemClock } from "../../../lib/clock.ts";
import { asked } from "../../../lib/words/asked.ts";
import { pickHistoryWords } from "../../../lib/words/history/index.ts";
import type { AppRoot } from "../../../lib/server/root.ts";

/** Undoes one line of a maker's history, wherever what it changed is kept. An Owner's alone. `makerId` is whose history it is, and `hand` who asks. */
export async function undoLine(
  files: AppRoot["files"],
  makerId: string,
  hand: Hand | undefined,
  id: number,
  clock = systemClock,
): Promise<{ atOnce: boolean }> {
  const wrong = pickHistoryWords(asked()).wrong,
    line = Number.isInteger(id) && id > 0 && id < 2 ** 31 ? await lineIn(makerId, id) : null;
  if (!line) throw new GameError(wrong.closed, 404);
  const game = await ownGameOr404(gamesBy(hand, clock), line.slug, makerId);
  forOwner(game);
  if (line.what === "updates") return updatesOf(game, clock).undo(line.id);
  if (line.what === "extra") {
    if (!files) throw new GameError(wrong.closed, 404);
    return makingExtras(files, game, clock).undo(line.id);
  }
  if (line.what === "achievement") return makingAchievements(game, { clock }).undo(line.id);
  return gamesBy(hand, clock).undo(game.slug, game.makerUserId, line.id);
}
