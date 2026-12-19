import type { Player } from "../actions/actions.ts";
import type { Post, TalkRepository } from "./ports.ts";

export function likePost(repo: TalkRepository, viewer: Player, id: string, post: Post, on: boolean) {
  return repo.save(viewer, id, { kind: "like", post, on });
}
