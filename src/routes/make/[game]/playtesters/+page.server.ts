import { error, redirect } from "@sveltejs/kit";
import { GameError } from "../../../../features/games/games.ts";
import { eligible, playtests, showOf } from "../../../../features/playtest/playtest.ts";
import { isOff } from "../../../../lib/hidden.ts";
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
    const { room, friends } = await playtests(root).inviteRoom(
      event.params.game,
      userId,
      event.locals.person?.userId,
      showOf(event.url),
    );
    return { fullBleed: true, menu: false, room, friends: isOff(root, "friends") ? [] : friends };
  } catch (cause) {
    if (cause instanceof GameError) error(404);
    throw cause;
  }
};
