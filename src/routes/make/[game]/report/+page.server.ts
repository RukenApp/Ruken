import { error } from "@sveltejs/kit";
import { gameFilesOf } from "../../../../features/gamefiles/gamefiles.ts";
import { testPlayPullId } from "../../../../features/games/games.ts";
import { roomGame } from "../../../../features/studio/studio.ts";
import { owned } from "../../studio.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const { game, userId } = await owned(event, event.params.game);
  const pull = testPlayPullId(game);
  const report = pull && (await gameFilesOf(event.locals.root).makerReport(userId, pull));
  if (!report) error(404);
  return { menu: "computer", game: roomGame(game), report };
};
