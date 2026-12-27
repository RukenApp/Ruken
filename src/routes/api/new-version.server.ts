import { gameFilesOf } from "../../features/gamefiles/gamefiles.ts";
import { createGames, GameError, mergedAnswers, recordClips, text, updatesOf, type MakerGame } from "../../features/games/games.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { pickVersionWords } from "../../lib/words/versions/index.ts";
import { newGamesOpen } from "./new-games.server.ts";

const { media } = pickMakerWords("en");

/**
 * Sends a live game's newest files for a check: what is newest on GitHub, or the .zip that is already here. With `post`, the
 * news waits with them and goes on the game's page when they go out, and it names the version too.
 */
export async function sendVersion({ root }: App.Locals, game: MakerGame, post?: unknown) {
  await newGamesOpen();
  const news = post && typeof post === "object" ? post as Record<string, unknown> : null, games = createGames(), { slug, makerUserId } = game;
  if (news) {
    // Said before anything is sent, so a post that can't go up stops nothing halfway.
    const title = text(news.title).trim(), body = text(news.body).trim();
    if (!title || [...title].length > 60) throw new GameError(media.title);
    if (!body || [...body].length > 500) throw new GameError(media.body);
  }
  await recordClips(root.files, game.id);
  if ({ ...game, ...mergedAnswers(game) }.repoFullName) await gameFilesOf(root).pull(game, newGamesOpen, true);
  else {
    if (!game.pendingPullId || game.pendingPullId === game.livePullId) throw new GameError(pickVersionWords("en").send.needZip, 400, "files");
    await games.sendLiveChanges(slug, makerUserId, root.files);
  }
  if (!news) return;
  await updatesOf(game).save({ title: news.title, body: news.body });
  await games.nameVersion(slug, makerUserId, text(news.title).trim());
}
