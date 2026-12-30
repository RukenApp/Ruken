import type { Player } from "../actions/actions.ts";
import type { ReviewInput, ReviewRepository } from "./ports.ts";

export async function saveReview(
  repo: ReviewRepository,
  viewer: Player,
  id: string,
  slug: string,
  input: ReviewInput | null,
) {
  const game = await repo.game(viewer, slug);
  return game ? repo.save(viewer, id, { kind: "review", gameId: game.id, input }) : (404 as const);
}
