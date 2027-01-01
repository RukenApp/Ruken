import { feedOf } from "../../../../features/feed/feed.ts";
import { editorValues, roomGame } from "../../../../features/studio/studio.ts";
import { editable } from "../../studio.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const game = await editable(event);
  const params = event.url.searchParams;
  if (game.state === "draft" && !params.has("page"))
    return { menu: false, initial: editorValues(game), onechange: params.has("onechange"), returnTo: "/check" };
  return {
    menu: "computer",
    game: roomGame(game),
    fromPage: params.has("page") || !params.has("onechange"),
    hint: game.state === "live" && (await feedOf(event.locals.root).clipHint(game.id)),
  };
};
