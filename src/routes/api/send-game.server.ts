import { gameFilesOf } from "../../features/gamefiles/gamefiles.ts";
import {
  askedOf,
  asksMine,
  GameError,
  mustBeWhole,
  ownGameOr404,
  recordClips,
  type gamesBy,
  type MakerGame,
} from "../../features/games/games.ts";
import { asked as theirs } from "../../lib/words/asked.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { pickChangesWords } from "../../lib/words/changes/index.ts";
import { newGamesOpen } from "./new-games.server.ts";

/** Read in a terminal or by a helper, so it is English like the rest of what those read. */
const ONLY_A_PERSON = "Only a person can say whose game this is. Send it once yourself, on ruken.io/make.";

/** Stops a game nobody said is theirs. A press or a command that says so in the same go is kept, unless a helper's key sent it. */
export async function needsMine(games: Pick<ReturnType<typeof gamesBy>, "sayMine">, game: MakerGame, said: unknown) {
  if (!asksMine(game)) return;
  if (game.hand?.helper !== undefined) throw new GameError(ONLY_A_PERSON, 403);
  if (said !== true) throw new GameError(pickMakerWords(theirs()).studio.theirs.needed);
  await games.sayMine(game.slug, game.makerUserId);
}

/**
 * Sends a game, or what changed in one that is live, for a check. From someone who can edit it goes to an Owner first. `seen` is when it last
 * changed as an Owner's page showed it, so nothing is sent that they didn't see: `send` asks again under the game's lock, and so does a copy
 * of its files, which starts from this very version. With `asked` it comes from
 * the page that shows what is new, the one place where an Owner sends someone else's work. `mine` is true when they say the game is theirs.
 */
export async function sendGame(
  root: App.Locals["root"],
  games: ReturnType<typeof gamesBy>,
  game: MakerGame,
  seen?: Date | null,
  { asked = false, mine }: { asked?: boolean; mine?: unknown } = {},
) {
  const { slug, makerUserId: userId } = game,
    files = root?.files;
  if (game.hand?.edits) return games.askOwner(slug, userId, files);
  await newGamesOpen();
  if (seen !== undefined && +(seen ?? 0) !== +(game.changedAt ?? 0))
    throw new GameError(pickChangesWords(theirs()).wrong.changed, 409);
  if (asked) {
    if (!(await askedOf(game))?.waits) throw new GameError(pickChangesWords(theirs()).wrong.gone, 409);
  } else if (game.hand) {
    await games.mustLook(game);
    seen = game.changedAt;
  }
  await needsMine(games, game, mine);
  if (!["draft", "sent_back", "taken_off", "live"].includes(game.state)) return games.sendForReview(slug, userId);
  // One that is off goes back with the files players had, as its own button does.
  if (game.state === "taken_off")
    return (await gameFilesOf(root).settle(game, newGamesOpen, true)) ? undefined : games.putBack(slug, userId, seen);
  // Files that came in a .zip are here already. A new copy, for new websites, goes in the step that sends it.
  if (await gameFilesOf(root).settle(game, newGamesOpen, true)) return;
  if (game.state === "live" && changesWithoutFiles(game)) return games.sendLiveChanges(slug, userId, files, seen);
  if (!(game.heldAnswers?.files ?? game).repoFullName)
    return game.state === "live"
      ? games.sendLiveChanges(slug, userId, files, seen)
      : games.sendForReview(slug, userId, files, seen);
  if (files) await recordClips(files, game.id);
  if (game.state === "live") {
    if (await gameFilesOf(root).sendSame(game, newGamesOpen, () => games.sendLiveChanges(slug, userId, files, seen)))
      return;
    mustBeWhole(await ownGameOr404(games, slug, userId));
  }
  await gameFilesOf(root).pull(game, newGamesOpen, true);
}

/** Whether all that waits on a live game is answers or pictures. */
const changesWithoutFiles = (game: MakerGame) =>
  !game.heldAnswers?.files && !game.pendingPullId && (game.heldAnswers || game.heldBannerKey || game.hasHeldMedia);

/** When a game last changed, as a page or a terminal sends back what it showed. Undefined for anything else. */
export function seenIn(said: unknown): Date | null | undefined {
  if (said === null) return null;
  const at = typeof said === "string" ? new Date(said) : undefined;
  return at && !Number.isNaN(+at) ? at : undefined;
}
