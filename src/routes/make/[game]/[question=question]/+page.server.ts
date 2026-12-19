import { gameFilesOf } from "../../../../features/gamefiles/gamefiles.ts";
import { editorValues } from "../../../../features/studio/studio.ts";
import { chicagoDayOf, systemClock } from "../../../../lib/clock.ts";
import { owned } from "../../studio.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const { game, games, userId } = await owned(event, event.params.game);
  const { question } = event.params;
  return { menu: false, question, initial: editorValues(game), today: chicagoDayOf(systemClock.epochMs()),
    projects: question === "files" ? await gameFilesOf(event.locals.root).repositories(userId) : [],
    agreed: question === "when" && await games.hasAgreed(userId),
    onechange: event.url.searchParams.has("onechange") || game.state !== "draft" };
};
