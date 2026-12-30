import { redirect } from "@sveltejs/kit";
import { owned } from "../../studio.server.ts";
import type { Actions, PageServerLoad } from "./$types";
import { needsFromHere } from "../../../../lib/server/from-here.ts";

export const load: PageServerLoad = async event => {
  const { game } = await owned(event, event.params.game);
  return { menu: false, slug: game.slug };
};

export const actions: Actions = {
  default: async event => {
    needsFromHere(event);
    const { games, userId } = await owned(event, event.params.game);
    await games.recordAgreement(userId);
    redirect(303, "/make/" + event.params.game + "/check");
  },
};
