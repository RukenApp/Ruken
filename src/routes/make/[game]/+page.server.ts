import { redirect } from "@sveltejs/kit";
import { createChecks } from "../../../features/checks/checks.ts";
import { firstUnanswered } from "../../../features/games/games.ts";
import { roomGame } from "../../../features/studio/studio.ts";
import { owned } from "../studio.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const { game, games, userId } = await owned(event, event.params.game);
  if (game.state === "draft") {
    const next = firstUnanswered(game) ?? (await games.hasAgreed(userId) ? "check" : "agreement");
    redirect(303, "/make/" + game.slug + "/" + next);
  }
  const checks = createChecks(event.locals.root);
  const { accepted, reason, waiting, fixes, byAi, look } = await checks.makerState(userId, game.slug);
  return { menu: false, game: roomGame(game), accepted, reason, waiting, fixes, byAi, look };
};
