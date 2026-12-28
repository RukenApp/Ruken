import { gameFilesOf } from "../../features/gamefiles/gamefiles.ts";
import { GameError, recordClips, type gamesBy, type MakerGame } from "../../features/games/games.ts";
import { pickChangesWords } from "../../lib/words/changes/index.ts";
import { newGamesOpen } from "./new-games.server.ts";

/**
 * Sends a game, or what changed in one that is live, for a check. From someone who can edit it goes to an Owner first. `seen` is when it last
 * changed as an Owner's page showed it, so nothing is sent that they didn't see: `send` asks again under the game's lock, and so does a copy
 * of its files, which starts from this very version.
 */
export async function sendGame(root: App.Locals["root"], games: ReturnType<typeof gamesBy>, game: MakerGame, seen?: Date | null) {
  const { slug, makerUserId: userId } = game, files = root?.files;
  if (game.hand?.edits) return games.askOwner(slug, userId, files);
  await newGamesOpen();
  if (seen !== undefined && +(seen ?? 0) !== +(game.changedAt ?? 0)) throw new GameError(pickChangesWords("en").wrong.changed, 409);
  if (!["draft", "sent_back", "taken_off", "live"].includes(game.state)) return games.sendForReview(slug, userId);
  if (game.state === "live" && !game.heldAnswers?.files && !game.pendingPullId &&
      (game.heldAnswers || game.heldBannerKey || game.hasHeldMedia))
    return games.sendLiveChanges(slug, userId, files, seen);
  if (!game.repoFullName && !game.heldAnswers?.files) return games.sendForReview(slug, userId, files, seen);
  if (files) await recordClips(files, game.id);
  await gameFilesOf(root).pull(game, newGamesOpen, true);
}

/** When a game last changed, as a page or a terminal sends back what it showed. Undefined for anything else. */
export function seenIn(said: unknown): Date | null | undefined {
  if (said === null) return null;
  const at = typeof said === "string" ? new Date(said) : undefined;
  return at && !Number.isNaN(+at) ? at : undefined;
}
