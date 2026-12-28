import { captureException } from "@sentry/sveltekit";
import { error } from "@sveltejs/kit";
import { gamePage } from "../../../features/games/games.ts";
import { reportsOpen } from "../../../features/kit/kit.ts";
import { pageIn, spokenFor } from "../../../features/languages/languages.ts";
import type { LayoutServerLoad } from "./$types";

/** The game's words in this person's language. A page whose translation can't be read is still a page, in English. */
async function inTheirs(slug: string, wanted: readonly string[]) {
  try {
    return await spokenFor(slug, wanted);
  } catch (cause) {
    captureException(cause);
    return null;
  }
}

export const load: LayoutServerLoad = async ({ locals, params, setHeaders, url, parent }) => {
  setHeaders({ "cache-control": "private, no-store" });
  // Recheck permissions on every inner page and provider return, even for the same slug.
  // Both at once, so nobody waits longer for a page in their language.
  const [game, language] = await Promise.all([gamePage(params.slug, locals.viewer), parent().then(({ languages }) => inTheirs(params.slug, languages))]);
  if (game.state === "missing") error(404);
  // Nobody can earn one yet, so none is shown.
  if (game.state === "ready" && !reportsOpen(locals.root)) game.achievements = [];
  if (game.state !== "ready") return { game, fullBleed: true, address: url.pathname };
  return { game: pageIn(game, language), fullBleed: true, address: url.pathname };
};
