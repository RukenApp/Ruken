import { unlink } from "./store/unlink.ts";
import { systemClock, type Clock } from "../../lib/clock.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import type { Viewer } from "../accounts/accounts.ts";
import { notBuilt } from "./not-built.ts";
import type { Place } from "./ports.ts";

// A creator's own channel on Twitch or Kick: section 4.1 of the Slice 10a spec. Unit A11.

/** Starts the trip to the place's own sign-in, which is good once, for ten minutes and for this session. */
export const linkChannel: (root: AppRoot, viewer: Viewer, place: Place, clock?: Clock) => Promise<{ go: URL } | { problem: "age" | "linked" }> = notBuilt;
/**
 * What the way back came to. It deletes the trip's row first, so an address works once. `taken`: another member linked that channel. `kept`: another
 * member unlinked it, and it is still here. The same member links theirs again at once. The code in that address never reaches a log or an error.
 */
export const finishLink: (root: AppRoot, viewer: Viewer, place: Place, back: { state: string; code: string | null }, clock?: Clock) =>
  Promise<"linked" | "said-no" | "stale" | "taken" | "kept" | "down"> = notBuilt;
/** Ends any stream of it and hides the channel. The sweep deletes it once `CHANNEL_KEPT_MS` have passed and nothing about a stream of it is open. False when there was none. It asks no gate, so it works also once that is shut again. */
export const unlinkChannel = (userId: string, place: Place, clock: Clock = systemClock) => unlink(userId, place, new Date(clock.epochMs()));
/**
 * Ends the stop that one stream brought, `postId`. It takes the creator's own lock, then the post and then the stop, so of two people who end the
 * last two, one sees that none is left. `on`: their streams show again, and only then does `streams_on` go out. `others`: another stream still
 * stops them. `locked`: the Owner answers first. `none`: this one doesn't stop them. Unit A9.
 */
export const letChannelOn: (staffId: string, postId: string, clock?: Clock) => Promise<"on" | "others" | "locked" | "none"> = notBuilt;
