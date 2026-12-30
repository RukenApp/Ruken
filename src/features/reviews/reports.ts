import { REPORT_LIMITS } from "../games/games.ts";
import type { RateLimiter } from "../../lib/server/rate-limit.ts";
import { postText } from "./rules.ts";
import type { Decider, Player } from "../actions/actions.ts";
import type { PostKind, ReviewRepository } from "./ports.ts";

const reasons = ["not_for_kids", "hateful", "scam", "private_info", "other"] as const;
export function readPostReport({ reason, note, ...extra }: Record<string, unknown>) {
  const found = reasons.find(value => value === reason);
  if (!found || Object.keys(extra).length) return null;
  const text = postText(note, 500);
  if (note != null && !text && !(typeof note === "string" && !note.trim())) return null;
  return { reason: found, note: text };
}

export function readDecision({ action, version, reason, ...extra }: Record<string, unknown>) {
  if (Object.keys(extra).length || typeof version !== "string") return null;
  if (action === "leave-up" && reason == null) return { action, version, reason: null } as const;
  const found = reasons.find(value => value === reason);
  return action === "take-down" && found ? ({ action, version, reason: found } as const) : null;
}

export async function reportLimit(limiter: RateLimiter, userId: string) {
  for (const { name, rule } of REPORT_LIMITS.rules) {
    const result = await limiter.hit(`api:report:${name}:${userId}`, rule);
    if (!result.allowed) return result;
  }
  return { allowed: true } as const;
}

export function moderateReview(
  repo: ReviewRepository,
  viewer: Player,
  id: string,
  post: PostKind,
  reviewId: string,
  decision: NonNullable<ReturnType<typeof readDecision>>,
  by: Decider,
) {
  return repo.save(viewer, id, { kind: "moderate-review", post, reviewId, decision, by });
}
