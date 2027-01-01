import { error, type RequestEvent } from "@sveltejs/kit";
import { withReasons } from "../../../../features/checks/checks.ts";
import { makingExtras } from "../../../../features/store/store.ts";
import { chicagoDayOf, systemClock } from "../../../../lib/clock.ts";
import { keepAs } from "../../page/editor.server.ts";
import { earnedPerExtra, editable, storeClosed } from "../../studio.server.ts";

/** What the screens about one extra of a maker's own game need. */
export async function extraPage(event: RequestEvent) {
  const game = await editable(event),
    rows = await makingExtras(event.locals.root.files, game).list();
  const [extra] = await withReasons(
    game,
    rows.filter(({ id }) => id === event.params.extra),
  );
  if (!extra) error(404);
  const [closed, yours] = await Promise.all([
    storeClosed(event.locals, game),
    earnedPerExtra(event.locals, game, [extra]),
  ]);
  return {
    menu: "computer",
    slug: game.slug,
    extra,
    yours: yours[extra.id],
    closed,
    inbox: event.url.searchParams.has("inbox"),
    keep: keepAs(event),
    today: chicagoDayOf(systemClock.epochMs()),
  };
}
