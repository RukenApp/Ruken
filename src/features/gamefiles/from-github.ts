import { systemClock } from "../../lib/clock.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { maySendFor } from "../accounts/accounts.ts";
import {
  GITHUB,
  GameError,
  gamesBy,
  gamesRepository,
  hasAgreed,
  hasChanges,
  isWhole,
  recordClips,
  type Hand,
  type StillOpen,
} from "../games/games.ts";
import { refusalFor } from "./files-check.ts";
import { gameFilesOf } from "./service.ts";
import { endGitHubSend, gameFilesRepository, githubGames, holdsGitHubSend, sawCommit } from "./repository.ts";

/** How many games one hour asks GitHub about, how many it sends, and how long it goes on starting new ones. */
const LOOKS = 200,
  SENDS = 5,
  GOES_ON_MS = 5 * 60_000;

/**
 * Sends the new files of live games for a check by themselves, where an Owner turned that on (slice 4b). Each commit is sent at most once.
 * Nothing goes while anything else in the game waits, because a send takes all of that along and nobody would have looked at it.
 */
export async function sendFromGitHub(
  root: Pick<AppRoot, "auth" | "github" | "files">,
  stillOpen: StillOpen & (() => Promise<void>),
  clock = systemClock,
) {
  await stillOpen();
  const began = clock.epochMs();
  let sent = 0;
  for (const row of await githubGames(LOOKS)) {
    if (sent >= SENDS || clock.epochMs() - began > GOES_ON_MS) break;
    const turn: Turn = { sha: row.seen ?? "", isSent: false };
    try {
      await sendNewest(root, row, turn, stillOpen, clock);
    } catch (error) {
      console.error(
        "github:send",
        error instanceof GameError ? error.status : error instanceof Error ? error.name : typeof error,
      );
    } finally {
      await sawCommit(row.id, row.makerId, turn.sha, new Date(clock.epochMs())).catch(() => {});
    }
    if (turn.isSent) sent++;
  }
  return sent;
}

/** What became of one game: the commit that needs no other look, and whether its files were sent. It is filled in on the way, so what stops halfway keeps what was done. */
type Turn = { sha: string; isSent: boolean };

/** Sends the newest files of one game, when they are new and nothing else in the game waits. */
async function sendNewest(
  root: Pick<AppRoot, "auth" | "github" | "files">,
  { id, slug, makerId, byId, since, seen }: Awaited<ReturnType<typeof githubGames>>[number],
  turn: Turn,
  stillOpen: StillOpen & (() => Promise<void>),
  clock: typeof systemClock,
) {
  // Whoever turned it on must still be an Owner, and here.
  const may = await maySendFor(clock, byId, makerId);
  if (may === "never") await endGitHubSend(makerId, byId);
  if (may !== "yes") return;
  const hand: Hand = {
    personId: byId,
    edits: false,
    helper: GITHUB,
    ...(byId === makerId && { own: true as const }),
  };
  const files = gameFilesOf(root),
    games = gamesBy(hand),
    game = await games.gameForMaker(slug, makerId);
  if (!game || game.state !== "live" || game.pendingSince || game.toFix.length || hasChanges(game)) return;
  // What can't be sent isn't copied for nothing. The page of the keys says it when the agreement is why.
  if (!(await hasAgreed(gamesRepository(), makerId))) return;
  const newest = await files.newest(game);
  if (!newest || newest.sha === seen) return;
  const have = game.livePullId && (await gameFilesRepository().scanned(game.livePullId))?.commitSha;
  // What was there before it was turned on waits for someone to send it.
  if (have === newest.sha || (!seen && Date.parse(newest.at) <= +since)) {
    turn.sha = newest.sha;
    return;
  }
  await recordClips(root.files, id);
  const ready = await games.gameForMaker(slug, makerId);
  if (!ready || !isWhole(ready, clock)) return;
  turn.isSent = true;
  // Written down first, so files that stop the whole job aren't tried again every hour. What only failed is put back (`sendFromGitHub`).
  await sawCommit(id, makerId, newest.sha, new Date(clock.epochMs()));
  try {
    // As it was before anybody was asked, so what someone changed since stops it.
    await files.pull(
      game,
      async tx => {
        await stillOpen(tx);
        if (!(await holdsGitHubSend(tx, makerId, byId))) throw new GameError("GitHub was turned off", 409);
      },
      true,
    );
  } catch (error) {
    // Files that can't be used are said on the game's own page, and aren't tried again until there are newer ones. Anything else can be put right.
    if (
      !(error instanceof GameError) ||
      error.status !== 400 ||
      refusalFor((await games.gameForMaker(slug, makerId))?.pullProblem ?? "") !== error.message
    )
      throw error;
  }
  turn.sha = newest.sha;
}
