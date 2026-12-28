import { redirect } from "@sveltejs/kit";
import { versionRows } from "../../../../features/studio/studio.ts";
import { owned } from "../../studio.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const { game, games, userId } = await owned(event, event.params.game);
  if (game.state !== "live") redirect(303, "/make/" + game.slug);
  return { menu: false, slug: game.slug, name: game.name, versions: versionRows(game.name, await games.versions(game.slug, userId)) };
};
