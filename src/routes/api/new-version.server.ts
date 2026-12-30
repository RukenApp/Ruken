import { gameFilesOf } from "../../features/gamefiles/gamefiles.ts";
import {
  GameError,
  gamesBy,
  hasChanges,
  mergedAnswers,
  mustBeWhole,
  ownGameOr404,
  recordClips,
  text,
  updatesOf,
  type MakerGame,
} from "../../features/games/games.ts";
import { asked, inAsked } from "../../lib/words/asked.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { pickVersionWords } from "../../lib/words/versions/index.ts";
import { newGamesOpen } from "./new-games.server.ts";

const media = inAsked(language => pickMakerWords(language).media);

/**
 * Sends a live game's newest files for a check: what is newest on GitHub, or the .zip that is already here. With `post`, the
 * news waits with them and goes on the game's page when they go out, and it names the version too. Without one, and with nothing newer on
 * GitHub, only what else changed in the game is sent. Says whether files went.
 * Nobody is shown what else changed here, so in a studio it stops while someone else's work waits.
 */
export async function sendVersion({ root }: App.Locals, game: MakerGame, post?: unknown) {
  await newGamesOpen();
  const news = post && typeof post === "object" ? (post as Record<string, unknown>) : null,
    games = gamesBy(game.hand),
    { slug, makerUserId } = game;
  if (news) {
    // Said before anything is sent, so a post that can't go up stops nothing halfway.
    const title = text(news.title).trim(),
      body = text(news.body).trim();
    if (!title || [...title].length > 60) throw new GameError(media.title);
    if (!body || [...body].length > 500) throw new GameError(media.body);
  }
  if (game.hand) await games.mustLook(game);
  await recordClips(root.files, game.id);
  const files = gameFilesOf(root),
    newFiles = !!game.pendingPullId && game.pendingPullId !== game.livePullId;
  // What waits as it is has all of it already, so it isn't sent twice.
  const waits = !!game.pendingSince && !game.pullProblem && !game.toFix.length;
  const changes = async () => {
    if (!waits) await games.sendLiveChanges(slug, makerUserId, root.files, game.hand && game.changedAt);
  };
  // Pressed again after the answer got lost, it doesn't become a second version, and its news doesn't go up twice.
  const fromGitHub = !!{ ...game, ...mergedAnswers(game) }.repoFullName;
  if (fromGitHub) {
    if (!(await files.sentAlready(game))) {
      if (!news && (await files.sendSame(game, newGamesOpen, changes))) return newFiles;
      mustBeWhole(await ownGameOr404(games, slug, makerUserId));
      await files.pull(game, newGamesOpen, true);
    }
  } else {
    if (!newFiles && (news || !hasChanges(game)))
      throw new GameError(pickVersionWords(asked()).send.needZip, 400, "files");
    if (!(await files.settle(game, newGamesOpen, true))) await changes();
  }
  if (!news) return newFiles || fromGitHub;
  const title = text(news.title).trim(),
    body = text(news.body).trim(),
    updates = updatesOf(game);
  if (!(await updates.list()).some(post => post.waiting && post.title === title && post.body === body))
    await updates.save({ title, body });
  await games.nameVersion(slug, makerUserId, title);
  return true;
}
