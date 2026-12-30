import type { RateLimiter, RateLimitResult } from "../../lib/server/rate-limit.ts";
import type { SendLimits } from "../../lib/server/root.ts";

export async function sendLimit(
  limiter: RateLimiter,
  userId: string,
  limits: SendLimits,
  by: number,
): Promise<RateLimitResult> {
  for (const { name, rule } of limits.rules) {
    const result = await limiter.hit(`api:send:${name}:${userId}`, rule, by);
    if (!result.allowed) return result;
  }
  return { allowed: true };
}
