import { error, redirect } from "@sveltejs/kit";
import { GameError } from "../../../../features/games/games.ts";
import { eligible, playtests } from "../../../../features/playtest/playtest.ts";
import { systemClock } from "../../../../lib/clock.ts";
import { owned } from "../../studio.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const { game, userId } = await owned(event, event.params.game, "private, no-store"),
    { root } = event.locals;
  // An old link to this room, once its game is out, leads to the game's own room.
  if (game.state === "live" && !eligible(game, new Date(systemClock.epochMs()), root.opensAt))
    redirect(303, "/make/" + game.slug);
  try {
    return {
      fullBleed: true,
      menu: false,
      ...(await playtests(root).inviteRoom(event.params.game, userId, event.locals.person?.userId)),
    };
  } catch (cause) {
    if (cause instanceof GameError) error(404);
    throw cause;
  }
};
