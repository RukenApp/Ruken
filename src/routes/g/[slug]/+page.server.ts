import { systemClock } from "../../../lib/clock.ts";
import { playtests } from "../../../features/playtest/playtest.ts";
import { feedViewer, withBadges } from "../../feed/viewer.server.ts";
import { feedOf } from "../../../features/feed/feed.ts";
import { checkResult, themeEditor } from "../../../features/games/games.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals, params, parent, url }) => {
  const { game } = await parent();
  const adult = game.state === "ready" && game.age === "age_18";
  const result = adult && locals.viewer && url.searchParams.has("checked") ? await checkResult(locals.viewer) : undefined;
  const editor = game.state === "ready" && locals.viewer && url.searchParams.get("edit") === "1"
    ? await themeEditor(params.slug, locals.viewer.userId) : null;
  const first = !editor && game.state === "ready" && !adult ? await feedOf(locals.root).pageForSlug(params.slug, ...await feedViewer(locals)) : null;
  const now = new Date(systemClock.epochMs());
  const soon = game.state === "ready" && !!game.released && game.released > now;
  const [look, behind] = await Promise.all([
    game.state === "ready" ? playtests(locals.root).viewOf(params.slug, locals.viewer) : null,
    first && withBadges(first, locals),
  ]);
  return { editor, first: behind, result, look, soon };
};
