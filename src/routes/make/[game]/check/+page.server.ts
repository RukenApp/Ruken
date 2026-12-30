import { fail, redirect } from "@sveltejs/kit";
import { createChecks } from "../../../../features/checks/checks.ts";
import { gameFilesOf } from "../../../../features/gamefiles/gamefiles.ts";
import { askedOf, GameError, recordClips, testPlayPullId } from "../../../../features/games/games.ts";
import { roomGame, summary } from "../../../../features/studio/studio.ts";
import { newGamesOpen } from "../../../api/new-games.server.ts";
import { seenIn } from "../../../api/send-game.server.ts";
import { owned } from "../../studio.server.ts";
import type { Actions, PageServerLoad } from "./$types";
import { needsFromHere } from "../../../../lib/server/from-here.ts";

export const actions: Actions = {
  /** Asks a different person to look at a game staff sent back or took down. `POST /api/v1/games/[game]/appeal` is its twin. */
  "look-again": async event => {
    needsFromHere(event);
    const { userId, game } = await owned(event, event.params.game);
    const form = await event.request.formData();
    try {
      await createChecks(event.locals.root).askAgain(
        userId,
        game.slug,
        form.get("words"),
        newGamesOpen,
        game.hand,
        form.has("seen") ? seenIn(form.get("seen") || null) : undefined,
      );
    } catch (e) {
      if (!(e instanceof GameError)) throw e;
      return fail(e.status, { problem: e.message });
    }
    return { asked: true };
  },
};

export const load: PageServerLoad = async event => {
  const owner = await owned(event, event.params.game);
  const { games, userId } = owner;
  let { game } = owner;
  const root = event.locals.root;
  if (!["draft", "waiting", "sent_back"].includes(game.state)) redirect(303, "/make/" + game.slug);
  if (game.clipCount && !game.encodedClips) {
    await recordClips(root.files, game.id);
    game = (await owned(event, game.slug)).game;
  }
  const pull = testPlayPullId(game);
  const [asked, agreed, acceptance, report] = await Promise.all([
    askedOf(game),
    games.hasAgreed(userId),
    createChecks(root).acceptance(),
    pull && gameFilesOf(root).makerReport(userId, pull),
  ]);
  return {
    menu: false,
    game: roomGame(game),
    asked,
    answers: summary(game),
    agreed,
    acceptance,
    report: report ? (report.unlistedHosts.length ? "found" : "clean") : null,
  };
};
