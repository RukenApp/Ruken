import { systemClock } from "../../lib/clock.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { maySendFor } from "../accounts/accounts.ts";
import { GITHUB, GameError, gamesBy, hasChanges, recordClips, type Hand, type StillOpen } from "../games/games.ts";
import { gameFilesOf } from "./gamefiles.ts";
import { gameFilesRepository, githubGames, sawCommit, setGitHubSend } from "./repository.ts";

/** How many games one hour asks GitHub about, how many it sends, and how long it goes on starting new ones. */
const LOOKS = 200, SENDS = 5, GOES_ON_MS = 5 * 60_000;

/**
 * Sends the new files of live games for a check by themselves, where an Owner turned that on (slice 4b). Each commit is sent at most once.
 * Nothing goes while anything else in the game waits, because a send takes all of that along and nobody would have looked at it.
 */
export async function sendFromGitHub(root: Pick<AppRoot, "auth" | "github" | "files">, stillOpen: StillOpen & (() => Promise<void>), clock = systemClock) {
  await stillOpen();
  const files = gameFilesOf(root), began = clock.epochMs();
  let sent = 0;
  for (const { id, slug, makerId, byId, since, seen } of await githubGames(LOOKS)) {
    if (sent >= SENDS || clock.epochMs() - began > GOES_ON_MS) break;
    const now = () => new Date(clock.epochMs());
    let sha = seen ?? "";
    try {
      // Whoever turned it on must still be an Owner, and here.
      const may = await maySendFor(clock, byId, makerId);
      if (may === "never") await setGitHubSend(makerId, null, now());
      if (may !== "yes") continue;
      const hand: Hand = { personId: byId, edits: false, helper: GITHUB, ...byId === makerId && { own: true as const } };
      const games = gamesBy(hand), game = await games.gameForMaker(slug, makerId);
      if (!game || game.state !== "live" || game.pendingSince || game.toFix.length || hasChanges(game)) continue;
      const newest = await files.newest(game);
      if (!newest || newest.sha === seen) continue;
      const have = game.livePullId && (await gameFilesRepository().scanned(game.livePullId))?.commitSha;
      // What was there before it was turned on waits for someone to send it.
      if (have === newest.sha || !seen && Date.parse(newest.at) <= +since) {
        sha = newest.sha;
        continue;
      }
      sent++;
      await recordClips(root.files, id);
      try {
        await files.pull(game, stillOpen, true);
        sha = newest.sha;
      } catch (error) {
        // Files that can't be used are said on the game's own page, and aren't tried again until there are newer ones. Anything else can be put right.
        if (!(error instanceof GameError) || !(await games.gameForMaker(slug, makerId))?.pullProblem) throw error;
        sha = newest.sha;
      }
    } catch (error) {
      console.error("github:send", error instanceof GameError ? error.status : error instanceof Error ? error.name : typeof error);
    } finally {
      await sawCommit(id, sha, now()).catch(() => {});
    }
  }
  return sent;
}
