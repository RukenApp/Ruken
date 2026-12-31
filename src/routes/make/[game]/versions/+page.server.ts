import { redirect } from "@sveltejs/kit";
import { captureException } from "@sentry/sveltekit";
import { myEditions, versionRows } from "../../../../features/studio/studio.ts";
import { owned } from "../../studio.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const { game, games, userId } = await owned(event, event.params.game);
  if (game.state !== "live") redirect(303, "/make/" + game.slug);
  // Its own versions still show when the ones players pick can't be read.
  const [versions, editions] = await Promise.all([
    games.versions(game.slug, userId),
    myEditions(game).catch((cause: unknown) => {
      captureException(cause);
      return null;
    }),
  ]);
  return {
    menu: "computer",
    slug: game.slug,
    name: game.name,
    versions: versionRows(game.name, versions),
    editions,
    from: game.repoFullName ? game.repoBranch : undefined,
  };
};
