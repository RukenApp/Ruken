import type { Player } from "../actions/actions.ts";
import { readSent } from "./repository.ts";

export async function sentBy(viewer: Player, read = readSent) {
  return (await read(viewer)).map(({ gameId, _count }) => ({ id: gameId, friends: _count }));
}
