import type { Player } from "../actions/actions.ts";
import type { Post, TalkRepository, Topic } from "./ports.ts";

export async function startTalk(repo: TalkRepository, viewer: Player, id: string, slug: string, topic: Topic) {
  const game = await repo.game(viewer, slug);
  return game ? repo.save(viewer, id, { kind: "start", gameId: game.id, topic }) : (404 as const);
}

export function editTalk(repo: TalkRepository, viewer: Player, id: string, talkId: string, topic: Topic) {
  return repo.save(viewer, id, { kind: "edit-talk", talkId, topic });
}

export function deletePost(repo: TalkRepository, viewer: Player, id: string, post: Post) {
  return repo.save(viewer, id, { kind: "delete", post });
}

export function makerTalk(
  repo: TalkRepository,
  viewer: Player,
  id: string,
  gameId: string,
  talkId: string,
  kind: "pin" | "closed",
  on: boolean,
) {
  return repo.save(viewer, id, { kind, gameId, talkId, on });
}
