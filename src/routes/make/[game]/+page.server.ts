import { captureException } from "@sentry/sveltekit";
import { redirect } from "@sveltejs/kit";
import { createChecks } from "../../../features/checks/checks.ts";
import { firstUnanswered } from "../../../features/games/games.ts";
import { makingExtras } from "../../../features/store/store.ts";
import { roomGame, tally } from "../../../features/studio/studio.ts";
import { owned, storeClosed } from "../studio.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const { game, games, userId } = await owned(event, event.params.game);
  if (game.state === "draft") {
    const next = firstUnanswered(game) ?? (await games.hasAgreed(userId) ? "check" : "agreement");
    redirect(303, "/make/" + game.slug + "/" + next);
  }
  const checks = createChecks(event.locals.root);
  const { accepted, reason, waiting, fixes, byAi, look } = await checks.makerState(userId, game.slug);
  // Its other rooms still open when the extras can't be read.
  const store = await Promise.all([makingExtras(event.locals.root.files, game).list(), storeClosed(event.locals, game)])
    .then(([extras, closed]) => ({ ...tally(extras), closed }), cause => {
      captureException(cause);
      return null;
    });
  return { menu: false, game: roomGame(game), accepted, reason, waiting, fixes, byAi, look, store };
};
