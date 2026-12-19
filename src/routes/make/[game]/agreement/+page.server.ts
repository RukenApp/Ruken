import { error, redirect } from "@sveltejs/kit";
import { owned } from "../../studio.server.ts";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const { game } = await owned(event, event.params.game);
  return { menu: false, slug: game.slug };
};

export const actions: Actions = {
  default: async event => {
    if (event.request.headers.get("origin") !== event.url.origin) error(403);
    const { games, userId } = await owned(event, event.params.game);
    await games.recordAgreement(userId);
    redirect(303, "/make/" + event.params.game + "/check");
  },
};
