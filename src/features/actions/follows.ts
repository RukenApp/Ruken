import type { ActionRepository, Player } from "./ports.ts";

export async function followMaker(repo: ActionRepository, viewer: Player, id: string, handle: string, on: boolean) {
  const maker = await repo.maker(handle);
  return maker ? repo.save(viewer, id, { kind: "follow-maker", makerId: maker.userId, on }) : (404 as const);
}
