import { answerReview, readAnswer, reviewRepository } from "../../../../../../../../features/reviews/reviews.ts";
import { changePost } from "../../../../social.server.ts";

export const PUT = changePost(readAnswer, ({ game, event }, viewer, id, input) =>
  answerReview(reviewRepository(), viewer, id, game.slug, event.params.review!, input));
