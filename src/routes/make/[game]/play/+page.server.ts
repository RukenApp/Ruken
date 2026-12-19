import { error } from "@sveltejs/kit";
import { checkResult, contentMarks, type ContentAnswers } from "../../../../features/games/games.ts";
import { playerFor } from "../../../../features/play/play.ts";
import { owned } from "../../studio.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const { game } = await owned(event, event.params.game);
  const play = await playerFor(event.locals.root).startPlay({
    slug: game.slug, viewer: event.locals.viewer, clientAddress: event.getClientAddress(),
  });
  if ("refused" in play && play.refused === "age-check" && event.locals.viewer) {
    const initial = event.url.searchParams.has("checked") ? await checkResult(event.locals.viewer) : undefined;
    const marks = game.contentAnswers ? contentMarks("age_18", game.contentAnswers as ContentAnswers) : [];
    return { menu: false, fullBleed: true, slug: game.slug, gate: { marks, initial } };
  }
  if ("refused" in play) error(play.refused === "busy" ? 429 : play.refused === "unavailable" ? 503 : 404);
  return { menu: false, fullBleed: true, slug: game.slug, play };
};
