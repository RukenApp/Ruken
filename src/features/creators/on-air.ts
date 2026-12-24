import type { Clock } from "../../lib/clock.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { notBuilt } from "./not-built.ts";
import type { SeenPost } from "./ports.ts";

// Whether a creator who plays is live at that moment: section 4.2 of the Slice 10a spec. Unit A12.

/** The play page of somebody with a channel says that they play. The session's token proves it. `no`: the token isn't good. */
export const onAir: (root: AppRoot, userId: string, play: { session: string; token: string }, clock?: Clock) => Promise<"live" | "not-live" | "no"> = notBuilt;
/** Whether a stream that somebody can see is still live, and how many watch it. Unit B10. */
export const isLive: (seen: SeenPost, clock?: Clock) => Promise<{ live: boolean; watching: number | null }> = notBuilt;
