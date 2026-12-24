import { error, type RequestEvent } from "@sveltejs/kit";
import { withReasons } from "../../../../features/checks/checks.ts";
import { makingExtras } from "../../../../features/store/store.ts";
import { chicagoDayOf, systemClock } from "../../../../lib/clock.ts";
import { editable, storeClosed } from "../../studio.server.ts";

/** What the screens about one extra of a maker's own game need. */
export async function extraPage(event: RequestEvent) {
  const game = await editable(event), rows = await makingExtras(event.locals.root.files, game).list();
  const [extra] = await withReasons(game, rows.filter(({ id }) => id === event.params.extra));
  if (!extra) error(404);
  return { menu: false, slug: game.slug, extra, closed: await storeClosed(event.locals, game), inbox: event.url.searchParams.has("inbox"), today: chicagoDayOf(systemClock.epochMs()) };
}
