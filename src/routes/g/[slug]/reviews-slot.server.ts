import { pageActions } from "../../../features/actions/actions.ts";
import { playedSecondsOf } from "../../../features/play/play.ts";
import { reviewsOf, reviewRepository } from "../../../features/reviews/reviews.ts";

export async function reviewsSlot(slug: string, { viewer }: App.Locals) {
  const [seconds, actions, result] = await Promise.all([
    viewer ? secondsPlayed(viewer, slug) : 0,
    viewer && pageActions(slug, viewer),
    reviewsOf(viewer, slug, { sort: "helpful", cursor: null }),
  ]);
  return (
    result && {
      ...result,
      slug,
      draftKey: viewer ? viewer.userId + ":" + slug : undefined,
      seconds,
      maker: !!actions?.own,
      signedIn: !!viewer,
    }
  );
}

async function secondsPlayed(viewer: NonNullable<App.Locals["viewer"]>, slug: string) {
  const game = await reviewRepository().game(viewer, slug);
  return game ? (await playedSecondsOf(viewer.userId, game.id)).seconds : 0;
}
