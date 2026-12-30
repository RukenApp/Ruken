import { randomUUID } from "node:crypto";
import type { Clock } from "../clock.ts";
import type { PrismaClient } from "./db.ts";

/** At most `max` requests per fixed window of `windowMs`. */
export interface RateLimitRule {
  max: number;
  windowMs: number;
}

/**
 * How long a counter row is kept after its window started. Many keys are one-offs (a client address,
 * say), so better-auth deletes the older rows, its own and ours; authLimitsPlugin gives it this number.
 * A day is the longest window any rule uses; `hit` refuses a longer rule, because its counter could be
 * deleted while its window is still open.
 */
export const RATE_LIMIT_ROWS_KEPT_MS = 24 * 60 * 60_000;

export type RateLimitResult = { allowed: true } | { allowed: false; retryAfterSeconds: number };

export interface RateLimiter {
  /** Counts a whole batch against `key` and says whether it may go ahead. */
  hit(key: string, rule: RateLimitRule, by?: number): Promise<RateLimitResult>;
  /** How many requests `key` has counted in its current window, without counting one. 0 once the window has passed. */
  count(key: string, rule: RateLimitRule): Promise<number>;
}

/**
 * Fixed-window counters on the shared `RateLimit` table. better-auth uses the same table with its
 * own keys; ours start with `api:`. For our keys `lastRequest` holds the start of the current window
 * (epoch ms), not the time of the last request.
 *
 * One SQL statement does the whole check, so concurrent requests cannot both read "2 of 3" and both
 * go ahead: Postgres applies `ON CONFLICT DO UPDATE` to the row one request at a time.
 * - No row yet: insert the batch size with the window starting now.
 * - The window has ended: restart it at now with the batch size.
 * - Otherwise: add the batch size to the count.
 * Refused requests are counted too; that changes nothing, because the window start stays put.
 */
export function createRateLimiter(prisma: PrismaClient, clock: Clock): RateLimiter {
  return {
    async hit(key, rule, by = 1) {
      if (!Number.isSafeInteger(by) || by < 1) throw new RangeError("Invalid rate-limit increment");
      if (rule.windowMs > RATE_LIMIT_ROWS_KEPT_MS) {
        throw new Error(`a rate-limit window of ${String(rule.windowMs)} ms outlives the time counters are kept`);
      }
      const now = clock.epochMs();
      const windowEndedBefore = BigInt(now - rule.windowMs);
      const rows = await prisma.$queryRaw<{ count: number; lastRequest: bigint }[]>`
        INSERT INTO "RateLimit" (id, key, count, "lastRequest")
        VALUES (${randomUUID()}, ${key}, ${by}, ${BigInt(now)})
        ON CONFLICT (key) DO UPDATE SET
          count = CASE WHEN "RateLimit"."lastRequest" <= ${windowEndedBefore} THEN EXCLUDED.count ELSE "RateLimit".count + EXCLUDED.count END,
          "lastRequest" = CASE WHEN "RateLimit"."lastRequest" <= ${windowEndedBefore} THEN ${BigInt(now)} ELSE "RateLimit"."lastRequest" END
        RETURNING count, "lastRequest"`;
      const row = rows[0];
      if (row === undefined) throw new Error("rate limit upsert returned no row");
      if (row.count <= rule.max) return { allowed: true };
      const windowEndsAt = Number(row.lastRequest) + rule.windowMs;
      return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((windowEndsAt - now) / 1000)) };
    },

    async count(key, rule) {
      const row = await prisma.rateLimit.findUnique({
        where: { key },
        select: { count: true, lastRequest: true },
      });
      if (row === null || Number(row.lastRequest) <= clock.epochMs() - rule.windowMs) return 0;
      return row.count;
    },
  };
}

/**
 * One place on the internet, from a client address. A home or a phone has a whole /64 of IPv6 addresses to pick from, so those count
 * as one. An IPv4 address is itself, also when it is written as an IPv6 one.
 */
export function placeOf(address: string): string {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address);
  if (mapped) return mapped[1]!;
  if (!address.includes(":")) return address;
  const [head = "", tail] = address.toLowerCase().split("::");
  const start = head ? head.split(":") : [],
    end = tail ? tail.split(":") : [];
  const groups =
    tail === undefined
      ? start
      : [...start, ...Array<string>(Math.max(0, 8 - start.length - end.length)).fill("0"), ...end];
  return (
    groups
      .slice(0, 4)
      .map(group => group.replace(/^0+(?=.)/, ""))
      .join(":") + "::/64"
  );
}
