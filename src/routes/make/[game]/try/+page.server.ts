import { error, redirect } from "@sveltejs/kit";
import { tries, tryPath } from "../../../../features/playtest/playtest.ts";
import { isOff } from "../../../../lib/hidden.ts";
import { owned } from "../../studio.server.ts";
import type { Actions, PageServerLoad } from "./$types";
import { needsFromHere } from "../../../../lib/server/from-here.ts";

export const actions: Actions = {
  /** A new link once the old one has stopped. `POST /api/v1/games/[game]/try` is its twin. */
  new: async event => {
    needsFromHere(event);
    const { game } = await owned(event, event.params.game);
    const links = tries(event.locals.root);
    if (!links.has(game)) error(404);
    await links.working(game);
    return { made: true };
  },
};

export const load: PageServerLoad = async event => {
  const { game } = await owned(event, event.params.game);
  const links = tries(event.locals.root);
  if (!links.has(game)) redirect(303, "/make/" + game.slug);
  const { token, until } = await links.linkOf(game);
  return {
    menu: "computer",
    slug: game.slug,
    name: game.name,
    link: event.url.origin + tryPath(token),
    stopped: !until,
    playtesters: !isOff(event.locals.root, "early") && links.toPlaytesters(game),
    studio: !!event.locals.studio,
  };
};
