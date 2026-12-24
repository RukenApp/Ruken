import type { Clock } from "../../lib/clock.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { notBuilt } from "./not-built.ts";

/**
 * What the hourly job clears and finishes: section 9.3 of the Slice 10a spec. It clears whatever is there, also once a gate is shut again. Only
 * before it puts a clip on its line to be made does it ask `uploads`. Unit A8.
 */
export const sweepCreators: (root: AppRoot, clock?: Clock) => Promise<void> = notBuilt;
