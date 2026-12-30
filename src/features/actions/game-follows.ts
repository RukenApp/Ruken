import type { ActionRepository, Player } from "./ports.ts";

export async function followGame(repo: ActionRepository, viewer: Player, id: string, slug: string, on: boolean) {
  const game = await repo.game(viewer, slug);
  return game ? repo.save(viewer, id, { kind: "follow-game", gameId: game.id, on }) : (404 as const);
}
