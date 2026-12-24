import { captureException } from "@sentry/sveltekit";
import { makingAchievements, reportsOpen } from "../../../../features/kit/kit.ts";
import { makingExtras } from "../../../../features/store/store.ts";
import { kitSetUp } from "../../../../features/studio/studio.ts";
import { editable, storeClosed } from "../../studio.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const game = await editable(event), { root } = event.locals, { slug, name } = game;
  const open = reportsOpen(root), page = { menu: false, slug, name, awards: open && event.url.searchParams.has("achievements") };
  try {
    // N2b turns on Events for Numbers here, with `open ? await signalsFor(game.id) : null`. Until then the play page passes no stat
    // or event on and a maker can list none, so the page has no row for them.
    const signals = null;
    const [extras, closed, awards] = await Promise.all([makingExtras(root.files, game).list(), storeClosed(event.locals, game),
      open ? makingAchievements(game).list() : null]);
    return { ...page, kit: kitSetUp({ extras, closed, awards, signals }) };
  } catch (cause) {
    captureException(cause);
    return { ...page, kit: null };
  }
};
