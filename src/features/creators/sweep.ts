import type { Clock } from "../../lib/clock.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { notBuilt } from "./not-built.ts";

/** What the hourly job clears and finishes: section 9.3 of the Slice 10a spec. Unit A8. */
export const sweepCreators: (root: AppRoot, clock?: Clock) => Promise<void> = notBuilt;
