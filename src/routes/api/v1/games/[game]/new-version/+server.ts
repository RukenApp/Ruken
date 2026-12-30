import { GameError } from "../../../../../../features/games/games.ts";
import { pickMakerWords } from "../../../../../../lib/words/maker/index.ts";
import { newGamesOpen } from "../../../../new-games.server.ts";
import { sendVersion } from "../../../../new-version.server.ts";
import { gameProblem, problem } from "../../../api.server.ts";
import { onGame } from "../../game-call.server.ts";
import { gameView, liveSend, readGame, unanswered } from "../../game-view.server.ts";

const {
  gameFiles: { notVisible },
  questions: { unfinished },
} = pickMakerWords("en");

export const POST = onGame(async ({ game, userId, event }) => {
  await newGamesOpen();
  const refused = "That game can't be sent right now.";
  if (game.state !== "live") return problem(400, refused);
  const action = liveSend(await readGame(game.slug, userId));
  if (action !== "new_version") return gameProblem(new GameError(refused), action === "again" ? { next: "send" } : {});
  try {
    const newFiles = await sendVersion(event.locals, game);
    return Response.json({ ...gameView(await readGame(game.slug, userId)), newFiles });
  } catch (error) {
    const repo = game.heldAnswers?.files?.repoFullName ?? game.repoFullName;
    if (error instanceof GameError && error.message === notVisible && repo)
      return problem(
        400,
        `Ruken can't see your game on GitHub any more. Press Change next to ${repo} to add it again.`,
      );
    if (error instanceof GameError && error.message === unfinished)
      return gameProblem(error, await unanswered(game.slug, userId, error.question));
    throw error;
  }
});
