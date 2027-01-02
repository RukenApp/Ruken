import { loadAchievementsList, loadTranslated } from "../../../features/games/games.browser.ts";
import { loadPlaytestNotes } from "../../../features/playtest/playtest.browser.ts";
import type { PageLoad } from "./$types";

/** Not every game has these, and some are off on ruken.io (src/lib/hidden.ts). Each part's script comes only with a page that shows it. */
export const load: PageLoad = async ({ data, parent, untrack }) => {
  // The page's own come first: a studio in use has fewer.
  const { hides, translates } = { ...(await untrack(parent)), ...data };
  const [translated, notes, achievements, store, reviews, pickReviews, talks] = await Promise.all([
    translates ? loadTranslated() : null,
    data.tried || (data.look && data.look.action !== "none") ? loadPlaytestNotes() : null,
    hides.includes("store") ? null : loadAchievementsList(),
    data.storeTile ? import("./StoreSlot.svelte").then(part => part.default) : null,
    hides.includes("reviews") ? null : import("./ReviewsSlot.svelte").then(part => part.default),
    hides.includes("reviews") ? null : import("../../../lib/words/reviews/index.ts").then(part => part.pickReviewWords),
    hides.includes("talks") ? null : import("./TalksSlot.svelte").then(part => part.default),
  ]);
  return { ...data, translated, parts: { notes, achievements, store, reviews, pickReviews, talks } };
};
