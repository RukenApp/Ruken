import { pageActions } from "../../../../../../features/actions/actions.ts";
import { gamePage, slugProblem } from "../../../../../../features/games/games.ts";
import { reportsOpen } from "../../../../../../features/kit/kit.ts";
import { reviewsOf } from "../../../../../../features/reviews/reviews.ts";
import { isOff } from "../../../../../../lib/hidden.ts";
import { reads } from "../../player.server.ts";

/** A game's page, as this person reads it. */
export const GET = reads(async ({ params, locals: { viewer, root } }) => {
  const slug = params.slug!;
  if (slugProblem(slug)) return null;
  const [page, mine, reviews] = await Promise.all([
    gamePage(slug, viewer),
    pageActions(slug, viewer),
    isOff(root, "reviews") ? null : reviewsOf(viewer, slug, { sort: "helpful", cursor: null }),
  ]);
  if (page.state !== "ready") return null;
  const {
    name,
    maker,
    line,
    about,
    age,
    marks,
    tags,
    controls,
    players,
    languages,
    released,
    week,
    versions,
    needsCheck,
    updates,
    achievements,
    more,
  } = page;
  return {
    slug,
    name,
    maker,
    handle: mine?.handle ?? null,
    line: line ?? null,
    about,
    age,
    marks,
    tags,
    controls,
    players,
    languages,
    released,
    week,
    needsCheck,
    versions: versions.map(version => version.name),
    updates: updates.slice(0, 3).map(({ title, body, date }) => ({ title, body, date })),
    // Nobody can earn one before its games may tell us, so none is shown, as on the page.
    achievements:
      !reportsOpen(root) || isOff(root, "store")
        ? []
        : achievements.map(({ title, description, earned }) => ({ title, description, earned })),
    more: more.map(game => ({ slug: game.slug, name: game.name })),
    reviews: reviews && { count: reviews.score.count, mean: reviews.score.mean },
    mine: mine && {
      own: mine.own,
      followsMaker: mine.following,
      followsGame: mine.updates,
      wishlisted: mine.wishlisted && !isOff(root, "early"),
      reposted: mine.reposted && !isOff(root, "reposts"),
    },
  };
}, "We can't find that game.");
