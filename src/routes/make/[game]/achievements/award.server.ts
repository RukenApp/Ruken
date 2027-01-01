import { error, type RequestEvent } from "@sveltejs/kit";
import { quietTeam } from "../../../../features/accounts/accounts.ts";
import { withReasons } from "../../../../features/checks/checks.ts";
import { makingAchievements, reportsOpen } from "../../../../features/kit/kit.ts";
import { keepAs } from "../../page/editor.server.ts";
import { editable } from "../../studio.server.ts";

/** The maker's own game. While production keeps nothing that players earn, Studio has no room for achievements. */
export async function awardGame(event: RequestEvent) {
  const game = await editable(event);
  if (!reportsOpen(event.locals.root)) error(404);
  return game;
}

/** What the screens about one achievement of a maker's own game need. */
export async function awardPage(event: RequestEvent) {
  const game = await awardGame(event),
    rows = await makingAchievements(game).list();
  const [award] = await withReasons(
    game,
    rows.filter(({ id }) => id === event.params.award),
  );
  if (!award) error(404);
  return {
    menu: "computer",
    slug: game.slug,
    award,
    off: game.state === "taken_off",
    edits: !!game.hand?.edits,
    quiet: await quietTeam(game.makerUserId),
    inbox: event.url.searchParams.has("inbox"),
    keep: keepAs(event),
  };
}
