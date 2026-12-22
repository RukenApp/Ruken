import type { Answer, Decider, Player } from "../actions/actions.ts";

export type Sort = "busy" | "newest" | "maker";
export type Post = { talkId: string } | { replyId: string };
export type Topic = { title: string; body: string | null };
export type Reason = "not_for_kids" | "hateful" | "scam" | "private_info" | "other";
export type Report = { reason: Reason; note: string | null };
export type Decision = { version: string } & (
  { action: "leave"; reason: null } | { action: "take-down"; reason: Reason }
);
export type Change =
  | { kind: "start"; gameId: string; topic: Topic }
  | { kind: "reply"; talkId: string; words: string; under: string | null }
  | { kind: "edit-talk"; talkId: string; topic: Topic }
  | { kind: "edit-reply"; replyId: string; words: string }
  | { kind: "delete"; post: Post }
  | { kind: "like"; post: Post; on: boolean }
  | { kind: "report"; gameId?: string; post: Post; report: Report | null }
  | { kind: "pin" | "closed"; gameId: string; talkId: string; on: boolean }
  | { kind: "moderate"; post: Post; decision: Decision; by: Decider };

export interface TalkRepository {
  game(viewer: Player, slug: string): Promise<{ id: string } | null>;
  save(viewer: Player, id: string, change: Change): Promise<Answer>;
}
