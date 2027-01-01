// The most one place on the internet may ask of Ruken in a minute. Cloudflare counts it, so a script that asks without end is told
// no before anything reads the database.
import { placeOf } from "./rate-limit.ts";

export interface FloodCount {
  limit(ask: { key: string }): Promise<{ success: boolean }>;
}

/** Files are many to a page, and each game being played says so twice a minute: a school's would add up. What our own jobs and other companies' servers send comes from few places. */
const NOT_COUNTED = /^\/(?:media|api\/play|jobs|webhooks|health)(?:\/|$)/;

/** Whether this ask is over the most. One that can't be counted goes through. */
export async function floods(count: FloodCount | undefined, path: string, address: () => string): Promise<boolean> {
  if (!count || NOT_COUNTED.test(path)) return false;
  try {
    return !(await count.limit({ key: placeOf(address()) })).success;
  } catch {
    return false;
  }
}
