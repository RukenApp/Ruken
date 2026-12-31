import { gameFilesOf } from "../../../../../../features/gamefiles/gamefiles.ts";
import { GameError } from "../../../../../../features/games/games.ts";
import { pickMakerWords } from "../../../../../../lib/words/maker/index.ts";
import { needsMine } from "../../../../send-game.server.ts";
import { newGamesOpen } from "../../../../new-games.server.ts";
import { gameProblem, problem, readJson } from "../../../api.server.ts";
import { onGame } from "../../game-call.server.ts";
import { liveSend, readGame, unanswered } from "../../game-view.server.ts";

const {
  questions: words,
  studio: { theirs: mine },
} = pickMakerWords("en");

export const POST = onGame(async ({ service, game, userId, event }) => {
  // From someone who can edit it goes to an Owner first.
  if (game.hand?.edits) return void (await service.askOwner(game.slug, userId, event.locals.root.files));
  await newGamesOpen();
  // In a studio others change it too, so this sends the version that has nobody else's work in it.
  const seen = game.hand && game.changedAt;
  if (game.hand) await service.mustLook(game);
  const said = (await readJson(event.request)) ?? {};
  const settled = () => gameFilesOf(event.locals.root).settle(game, newGamesOpen, true);
  try {
    if (game.state === "live") {
      const action = liveSend(await readGame(game.slug, userId));
      if (action !== "again")
        return gameProblem(
          new GameError("That game can't be sent again right now."),
          action === "new_version" ? { next: "update" } : {},
        );
      if (await settled()) return;
      await service.sendLiveChanges(game.slug, userId, event.locals.root.files, seen);
    } else if (game.state === "draft" || game.state === "sent_back") {
      if (game.state === "draft" && !(await service.hasAgreed(userId))) throw new GameError(words.agreement);
      await needsMine(service, game, said.mine);
      if (await settled()) return;
      await service.sendForReview(game.slug, userId, event.locals.root.files, seen);
    } else return problem(400, "That game can't be sent right now.");
  } catch (error) {
    if (!(error instanceof GameError)) throw error;
    return gameProblem(error, {
      ...(error.message === words.agreement && { agreement: true }),
      // The command line asks the person, and sends their yes.
      ...(error.message === mine.needed && { mine: { ask: mine.ask } }),
      ...(error.message === words.unfinished && (await unanswered(game.slug, userId, error.question))),
    });
  }
});
