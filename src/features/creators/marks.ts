import { systemClock } from "../../lib/clock.ts";
import type { Mark } from "../actions/actions.ts";
import { setMark } from "./store/marks.ts";
import type { SeenPost } from "./ports.ts";

/** Likes, saves or reposts a post, or takes that back. Pressing twice changes nothing. Unit B7. */
export async function markPost(userId: string, seen: SeenPost, kind: Mark, on: boolean, clock = systemClock) {
  if (seen.hidden || !["shown", "live", "ended"].includes(seen.state)) return null;
  return setMark(userId, seen.post, kind, on, new Date(clock.epochMs()));
}
