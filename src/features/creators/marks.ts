import type { Clock } from "../../lib/clock.ts";
import type { Mark } from "../actions/actions.ts";
import { notBuilt } from "./not-built.ts";
import type { SeenPost } from "./ports.ts";

/** Likes, saves or reposts a post, or takes that back. Pressing twice changes nothing. Unit B7. */
export const markPost: (userId: string, seen: SeenPost, kind: Mark, on: boolean, clock?: Clock) => Promise<void> = notBuilt;
