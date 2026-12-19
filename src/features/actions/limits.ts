import type { RateLimiter } from "../../lib/server/rate-limit.ts";

export function actionLimit(limiter: RateLimiter, userId: string) {
  return limiter.hit(`api:actions:${userId}`, { max: 300, windowMs: 60 * 60_000 });
}
