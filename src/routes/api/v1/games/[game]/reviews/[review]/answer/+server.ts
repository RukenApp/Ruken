import { andLook } from "../../../../../../../../features/looks/looks.ts";
import { answerReview, readAnswer, reviewRepository } from "../../../../../../../../features/reviews/reviews.ts";
import { changePost } from "../../../../social.server.ts";

export const PUT = changePost(readAnswer, ({ game, event }, viewer, id, input) =>
  andLook(
    event.locals.root,
    viewer.userId,
    answerReview(
      reviewRepository(undefined, event.locals.root.looker),
      viewer,
      id,
      game.slug,
      event.params.review!,
      input,
    ),
  ),
);
