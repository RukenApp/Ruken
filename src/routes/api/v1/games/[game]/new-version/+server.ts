import { gameFilesOf } from "../../../../../../features/gamefiles/gamefiles.ts";
import { GameError, recordClips } from "../../../../../../features/games/games.ts";
import { newGamesOpen } from "../../../../new-games.server.ts";
import { gameProblem, problem } from "../../../api.server.ts";
import { onGame } from "../../game-call.server.ts";
import { liveSend, readGame } from "../../game-view.server.ts";

export const POST = onGame(async ({ service, game, userId, event }) => {
  await newGamesOpen();
  const refused = "That game can't be sent right now.";
  if (game.state !== "live") return problem(400, refused);
  const action = liveSend(await readGame(game.slug, userId));
  if (action !== "new_version") return gameProblem(new GameError(refused), action === "again" ? { next: "send" } : {});
  if (game.hand) await service.mustLook(game);
  try {
    await recordClips(event.locals.root.files, game.id);
    await gameFilesOf(event.locals.root).pull(game, newGamesOpen, true);
  } catch (error) {
    const repo = game.heldAnswers?.files?.repoFullName ?? game.repoFullName;
    if (error instanceof GameError && error.status === 403 && repo)
      return problem(400, `Ruken can't see your game on GitHub any more. Press Change next to ${repo} to add it again.`);
    throw error;
  }
});
