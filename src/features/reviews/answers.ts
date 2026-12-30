import { postText } from "./rules.ts";
import type { Player } from "../actions/actions.ts";
import type { ReviewRepository } from "./ports.ts";

export function readAnswer(fields: Record<string, unknown>) {
  const words = postText(fields.words, 1000);
  return words && Object.keys(fields).length === 1 ? { words } : null;
}

export function answerReview(
  repo: ReviewRepository,
  viewer: Player,
  id: string,
  game: string,
  reviewId: string,
  input: { words: string },
) {
  return repo.save(viewer, id, { kind: "answer", game, reviewId, words: input.words });
}
