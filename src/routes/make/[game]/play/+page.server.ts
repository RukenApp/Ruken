import { captureException } from "@sentry/sveltekit";
import { error } from "@sveltejs/kit";
import { checkResult, contentMarks, type ContentAnswers } from "../../../../features/games/games.ts";
import { makingAchievements, reportsOpen, testAwards } from "../../../../features/kit/kit.ts";
import { playerFor } from "../../../../features/play/play.ts";
import { makingExtras, testStore } from "../../../../features/store/store.ts";
import { owned } from "../../studio.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const { game } = await owned(event, event.params.game);
  const fromTry = event.url.searchParams.get("from") === "try";
  const play = await playerFor(event.locals.root).startPlay({
    slug: game.slug, viewer: event.locals.viewer, clientAddress: event.getClientAddress(),
  });
  if ("refused" in play && play.refused === "age-check" && event.locals.viewer) {
    const initial = event.url.searchParams.has("checked") ? await checkResult(event.locals.viewer) : undefined;
    const marks = game.contentAnswers ? contentMarks("age_18", game.contentAnswers as ContentAnswers) : [];
    return { menu: false, fullBleed: true, slug: game.slug, fromTry, gate: { marks, initial } };
  }
  if ("refused" in play) error(play.refused === "busy" ? 429 : play.refused === "unavailable" ? 503 : 404);
  const { root } = event.locals;
  // The game still plays when either can't be read.
  const none = (cause: unknown) => {
    captureException(cause);
    return [];
  };
  // Their extras to try, whether or not anyone can buy yet. Achievements wait for Privacy here too, as everywhere.
  const [extras, awards] = await Promise.all([
    makingExtras(root.files, game).list().catch(none), reportsOpen(root) ? makingAchievements(game).list().catch(none) : [],
  ]);
  return { menu: false, fullBleed: true, slug: game.slug, fromTry, play, store: testStore(extras), awards: testAwards(awards) };
};
