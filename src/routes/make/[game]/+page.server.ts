import { captureException } from "@sentry/sveltekit";
import { redirect } from "@sveltejs/kit";
import { createChecks } from "../../../features/checks/checks.ts";
import { askedOf, daysOf, firstUnanswered, weekOf } from "../../../features/games/games.ts";
import { makingAchievements, reportsOpen } from "../../../features/kit/kit.ts";
import { languageTally, makingLanguages } from "../../../features/languages/languages.ts";
import { eligible, playtests, tries } from "../../../features/playtest/playtest.ts";
import { pulseCard } from "../../../features/play/play.ts";
import { fanSetting } from "../../../features/creators/creators.ts";
import { makerReviewTally } from "../../../features/reviews/reviews.ts";
import { makingExtras } from "../../../features/store/store.ts";
import { awardTally, myEditions, roomGame, tally } from "../../../features/studio/studio.ts";
import { makerTalkTally } from "../../../features/talks/talks.ts";
import { owned, storeClosed } from "../studio.server.ts";
import { isOff } from "../../../lib/hidden.ts";
import { systemClock } from "../../../lib/clock.ts";
import type { PageServerLoad } from "./$types";

type Owned = Awaited<ReturnType<typeof owned>>;

/** Its other rooms still open when one can't be read, and that one shows nothing. */
const failed = (cause: unknown) => {
  captureException(cause);
  return null;
};
const left = (cause: unknown) => {
  captureException(cause);
  return undefined;
};

/** The first question a draft still has. Its files and the agreement are for an Owner, so someone who can edit goes past them. The check page says what is left. */
async function nextStep(game: Owned["game"], games: Owned["games"], userId: string) {
  if (game.hand?.edits) return firstUnanswered({ ...game, hasFiles: true }) ?? "check";
  return firstUnanswered(game) ?? ((await games.hasAgreed(userId)) ? "check" : "agreement");
}

const storeRow = (locals: App.Locals, game: Owned["game"]) =>
  Promise.all([makingExtras(locals.root.files, game).list(), storeClosed(locals, game)]).then(
    ([extras, closed]) => ({ ...tally(extras), closed }),
    failed,
  );

/** Its extras and its achievements, unless the store is off. */
const shopOf = async (locals: App.Locals, game: Owned["game"], owns: boolean) =>
  isOff(locals.root, "store")
    ? ([undefined, undefined] as const)
    : Promise.all([
        owns ? storeRow(locals, game) : undefined,
        reportsOpen(locals.root) ? makingAchievements(game).list().then(awardTally, failed) : undefined,
      ]);

/** How many wait for an answer to playtest. */
const askersOf = async ({ root, person }: App.Locals, id: string, makerUserId: string, testing: boolean) =>
  !testing || isOff(root, "early")
    ? 0
    : playtests(root)
        .waitingOf({ id, makerUserId }, person?.userId ?? makerUserId)
        .catch(failed);

export const load: PageServerLoad = async event => {
  const { game, games, userId } = await owned(event, event.params.game, "private, no-store");
  // They open nothing but its numbers and reviews, so an unfinished game has nothing for them yet.
  if (event.locals.studio?.role === "numbers") return { menu: "computer", looks: true as const, game: roomGame(game) };
  const edits = !!game.hand?.edits;
  if (game.state === "draft") redirect(303, "/make/" + game.slug + "/" + (await nextStep(game, games, userId)));
  const checks = createChecks(event.locals.root);
  const { accepted, reason, waiting, fixes, byAi, look } = await checks.makerState(userId, game.slug);
  const live = game.state === "live",
    owns = !edits,
    { root } = event.locals,
    since = daysOf("7d", null).start;
  // Its try link, its versions and its playtesters are an Owner's, as its files are.
  const testing = live && owns && eligible(game, new Date(systemClock.epochMs()), root.opensAt);
  const [asked, [store, awards], languages, pulse, fans, versions, editions, played, reviews, talks, askers] =
    await Promise.all([
      askedOf(game),
      shopOf(event.locals, game, owns),
      makingLanguages(game, event.locals.root).list().then(languageTally, failed),
      live && owns ? pulseCard(event.locals.root, game.id).catch(left) : undefined,
      owns && (live || game.state === "taken_off")
        ? fanSetting(event.locals.root, event.locals.viewer!, game.id).catch(left)
        : undefined,
      live && owns ? games.versions(game.slug, userId).catch(failed) : null,
      live && owns ? myEditions(game).catch(failed) : null,
      live ? weekOf([game.id]).then(weeks => weeks.get(game.id)?.played, left) : undefined,
      live && !isOff(root, "reviews") ? makerReviewTally(game.id, since).catch(failed) : null,
      live && !isOff(root, "talks") ? makerTalkTally(game, since).catch(failed) : null,
      askersOf(event.locals, game.id, userId, testing),
    ]);
  const trying = owns && tries(event.locals.root).has(game) && (!!game.pendingPullId || !live || testing);
  return {
    menu: "computer",
    looks: false as const,
    trying,
    testing,
    askers,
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
    played,
    reviews,
    talks,
    ...(fans && { fans }),
  };
};
