import { captureException } from "@sentry/sveltekit";
import { redirect } from "@sveltejs/kit";
import { createChecks } from "../../../features/checks/checks.ts";
import { askedOf, daysOf, firstUnanswered, weekOf } from "../../../features/games/games.ts";
import { makingAchievements, reportsOpen } from "../../../features/kit/kit.ts";
import { languageTally, makingLanguages } from "../../../features/languages/languages.ts";
import { eligible, tries } from "../../../features/playtest/playtest.ts";
import { pulseCard } from "../../../features/play/play.ts";
import { fanSetting } from "../../../features/creators/creators.ts";
import { makerReviewTally } from "../../../features/reviews/reviews.ts";
import { makingExtras } from "../../../features/store/store.ts";
import { awardTally, myEditions, roomGame, tally } from "../../../features/studio/studio.ts";
import { makerTalkTally } from "../../../features/talks/talks.ts";
import { owned, storeClosed } from "../studio.server.ts";
import { systemClock } from "../../../lib/clock.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const { game, games, userId } = await owned(event, event.params.game, "private, no-store");
  // They open nothing but its numbers and reviews, so an unfinished game has nothing for them yet.
  if (event.locals.studio?.role === "numbers") return { menu: false, looks: true as const, game: roomGame(game) };
  const edits = !!game.hand?.edits;
  if (game.state === "draft") {
    // Its files and the agreement are for an Owner, so someone who can edit goes past them. The check page says what is left.
    const next = edits
      ? (firstUnanswered({ ...game, hasFiles: true }) ?? "check")
      : (firstUnanswered(game) ?? ((await games.hasAgreed(userId)) ? "check" : "agreement"));
    redirect(303, "/make/" + game.slug + "/" + next);
  }
  const checks = createChecks(event.locals.root);
  const { accepted, reason, waiting, fixes, byAi, look } = await checks.makerState(userId, game.slug);
  // Its other rooms still open when the extras or the achievements can't be read.
  const failed = (cause: unknown) => {
    captureException(cause);
    return null;
  };
  const live = game.state === "live",
    since = daysOf("7d", null).start;
  const [asked, store, awards, languages, pulse, fans, versions, editions, week, reviews, talks] = await Promise.all([
    askedOf(game),
    edits
      ? undefined
      : Promise.all([makingExtras(event.locals.root.files, game).list(), storeClosed(event.locals, game)]).then(
          ([extras, closed]) => ({ ...tally(extras), closed }),
          failed,
        ),
    reportsOpen(event.locals.root) ? makingAchievements(game).list().then(awardTally, failed) : undefined,
    makingLanguages(game, event.locals.root).list().then(languageTally, failed),
    game.state === "live" && !edits
      ? pulseCard(event.locals.root, game.id).catch(cause => {
          failed(cause);
          return undefined;
        })
      : undefined,
    !edits && (game.state === "live" || game.state === "taken_off")
      ? fanSetting(event.locals.root, event.locals.viewer!, game.id).catch(cause => {
          failed(cause);
          return undefined;
        })
      : undefined,
    live && !edits ? games.versions(game.slug, userId).catch(failed) : null,
    live && !edits ? myEditions(game).catch(failed) : null,
    live
      ? weekOf([game.id]).then(
          weeks => weeks.get(game.id)?.played,
          cause => {
            failed(cause);
            return undefined;
          },
        )
      : undefined,
    live ? makerReviewTally(game.id, since).catch(failed) : null,
    live ? makerTalkTally(game, since).catch(failed) : null,
  ]);
  // Its try link and its versions are an Owner's, as its files are.
  const testing =
    game.state === "live" && !edits && eligible(game, new Date(systemClock.epochMs()), event.locals.root.opensAt);
  const trying =
    !edits && tries(event.locals.root).has(game) && (!!game.pendingPullId || game.state !== "live" || testing);
  return {
    menu: false,
    looks: false as const,
    trying,
    testing,
    game: roomGame(game),
    asked,
    accepted: edits ? null : accepted,
    reason,
    waiting,
    fixes,
    byAi,
    look,
    store,
    awards,
    languages,
    pulse,
    version: versions?.find(({ state }) => state === "live")?.label,
    editions: editions ?? [],
    played: week,
    reviews,
    talks,
    ...(fans && { fans }),
  };
};
