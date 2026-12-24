import { error } from "@sveltejs/kit";
import { withReasons } from "../../../../../features/checks/checks.ts";
import { makingExtras } from "../../../../../features/store/store.ts";
import { editable } from "../../../studio.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const game = await editable(event), rows = await makingExtras(event.locals.root.files, game).list();
  const [extra] = await withReasons(game, rows.filter(({ id }) => id === event.params.extra));
  if (!extra) error(404);
  return { menu: false, slug: game.slug, extra, inbox: event.url.searchParams.has("inbox") };
};
