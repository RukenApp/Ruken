import type { Decider, Player } from "../actions/actions.ts";
import type { Decision, Post, Report, TalkRepository } from "./ports.ts";
import { clean } from "./rules.ts";

const reasons = ["not_for_kids", "hateful", "scam", "private_info", "other"] as const;
export function readReport(fields: Record<string, unknown>) {
  const reason = reasons.find(value => value === fields.reason);
  const note = clean(fields.note, 500);
  return Object.keys(fields).length === 2 &&
    reason &&
    (note || fields.note === null || (typeof fields.note === "string" && !fields.note.trim()))
    ? { reason, note }
    : null;
}

export function reportPost(repo: TalkRepository, viewer: Player, id: string, post: Post, report: Report | null) {
  return repo.save(viewer, id, { kind: "report", post, report });
}

export function moderatePost(
  repo: TalkRepository,
  viewer: Player,
  id: string,
  post: Post,
  decision: Decision,
  by: Decider,
) {
  return repo.save(viewer, id, { kind: "moderate", post, decision, by });
}
