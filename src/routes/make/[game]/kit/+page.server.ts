import { captureException } from "@sentry/sveltekit";
import { makingAchievements, makingSignals, reportsOpen } from "../../../../features/kit/kit.ts";
import { makingExtras } from "../../../../features/store/store.ts";
import { kitSetUp } from "../../../../features/studio/studio.ts";
import { isOff } from "../../../../lib/hidden.ts";
import { editable, storeClosed } from "../../studio.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const game = await editable(event),
    { root } = event.locals,
    { slug, name } = game;
  const open = reportsOpen(root),
    sells = !isOff(root, "store"),
    page = { menu: "computer", slug, name, awards: sells && open && event.url.searchParams.has("achievements") };
  try {
    // While no game may have an achievement, a stat or an event, the page has no row for them.
    const [extras, closed, awards, signals] = await Promise.all([
      sells ? makingExtras(root.files, game).list() : null,
      sells ? storeClosed(event.locals, game) : null,
      sells && open ? makingAchievements(game).list() : null,
      open ? makingSignals(game, open).list() : null,
    ]);
    return { ...page, kit: kitSetUp({ extras, closed, awards, signals }) };
  } catch (cause) {
    captureException(cause);
    return { ...page, kit: null };
  }
};
