import { redirect } from "@sveltejs/kit";
import { gameFilesOf } from "../../../../../features/gamefiles/gamefiles.ts";
import { newVersion } from "../../../../../features/studio/studio.ts";
import { owned } from "../../../studio.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const { game, games, userId } = await owned(event, event.params.game);
  if (game.state !== "live") redirect(303, "/make/" + game.slug);
  const [versions, git] = await Promise.all([
    games.versions(game.slug, userId),
    gameFilesOf(event.locals.root)
      .newest(game)
      .catch(() => "failed" as const),
  ]);
  const zip = game.heldAnswers?.files?.zipName;
  return {
    menu: false,
    slug: game.slug,
    name: game.name,
    ...newVersion(game.name, versions),
    git: git && git !== "failed" ? { title: git.title, at: git.at } : git,
    // One that already waits for a check doesn't count, as the next one takes its place, and neither does one that was sent back.
    zip: zip && !game.pendingSince && game.pendingPullId && !game.toFix.includes("files") ? { name: zip } : null,
  };
};
