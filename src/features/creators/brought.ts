import type { Clock } from "../../lib/clock.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { notBuilt } from "./not-built.ts";
import type { Person } from "./states.ts";

/** Keeps which post brought somebody who had never played this game: section 7.2 of the Slice 10a spec. It never stops or slows a play. Unit C4. */
export const broughtBy: (root: AppRoot, player: Person, postId: string, play: { gameId: string; session: string }, clock?: Clock) => Promise<void> = notBuilt;
