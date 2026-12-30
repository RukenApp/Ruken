import type { Player } from "../actions/actions.ts";
import { match } from "../../params/id.ts";
import type { TalkRepository } from "./ports.ts";
import { clean } from "./rules.ts";

export function readReply(fields: Record<string, unknown>) {
  const words = clean(fields.words, 2000),
    under = fields.under;
  return Object.keys(fields).length === 2 && words && (under === null || (typeof under === "string" && match(under)))
    ? { words, under }
    : null;
}

export function readEdit(fields: Record<string, unknown>) {
  return Object.keys(fields).length === 1 ? clean(fields.words, 2000) : null;
}

export function reply(
  repo: TalkRepository,
  viewer: Player,
  id: string,
  talkId: string,
  input: { words: string; under: string | null },
) {
  return repo.save(viewer, id, { kind: "reply", talkId, ...input });
}

export function editReply(repo: TalkRepository, viewer: Player, id: string, replyId: string, words: string) {
  return repo.save(viewer, id, { kind: "edit-reply", replyId, words });
}
