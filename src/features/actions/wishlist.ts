import type { ActionRepository, Player } from "./ports.ts";

export async function wishlist(repo: ActionRepository, viewer: Player, id: string, slug: string, on: boolean) {
  const game = await repo.game(viewer, slug);
  return game ? repo.save(viewer, id, { kind: "wishlist", gameId: game.id, on }) : (404 as const);
}

export function canWishlist(releasedAt: Date | null, now: Date, on: boolean) {
  return !on || (releasedAt !== null && releasedAt > now);
}
