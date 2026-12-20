import { pageActions } from "../../../features/actions/actions.ts";
import { playedSecondsOf } from "../../../features/play/play.ts";
import { reviewsOf, reviewRepository } from "../../../features/reviews/reviews.ts";

export async function reviewsSlot(slug: string, { viewer }: App.Locals) {
  const game = viewer && await reviewRepository().game(viewer, slug);
  const seconds = game && viewer ? (await playedSecondsOf(viewer.userId, game.id)).seconds : 0;
  const maker = !!viewer && !!(await pageActions(slug, viewer.userId))?.own;
  const result = await reviewsOf(viewer, slug, { sort: "helpful", cursor: null });
  return result && { ...result, slug, draftKey: viewer ? viewer.userId + ":" + slug : undefined, seconds, maker, signedIn: !!viewer };
}
