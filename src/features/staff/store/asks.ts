import { systemClock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import { createRateLimiter, type RateLimitResult, type RateLimitRule } from "../../../lib/server/rate-limit.ts";

/** Strikes, suspensions and lifts together. */
const STANDING: RateLimitRule = { max: 60, windowMs: 3_600_000 };
/** Counts one against this person's hour. */
export const takeStanding = (userId: string): Promise<RateLimitResult> =>
  createRateLimiter(prisma(), systemClock).hit("api:staff:standing:" + userId, STANDING);
