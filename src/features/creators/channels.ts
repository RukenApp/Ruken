import type { Clock } from "../../lib/clock.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import type { Viewer } from "../accounts/accounts.ts";
import { notBuilt } from "./not-built.ts";
import type { Place } from "./ports.ts";

// A creator's own channel on Twitch or Kick: section 4.1 of the Slice 10a spec. Unit A11.

/** Starts the trip to the place's own sign-in, which is good once, for ten minutes and for this session. `kept`: a person has to look at a report first. */
export const linkChannel: (root: AppRoot, viewer: Viewer, place: Place, clock?: Clock) => Promise<{ go: URL } | { problem: "age" | "kept" | "linked" }> = notBuilt;
/** What the way back came to. `taken`: another member linked that channel. */
export const finishLink: (root: AppRoot, viewer: Viewer, place: Place, back: { state: string; code: string | null }, clock?: Clock) =>
  Promise<"linked" | "said-no" | "stale" | "taken" | "kept" | "down"> = notBuilt;
/** Ends any stream of it and forgets the channel. False when there was none. It asks no gate, so it works also once that is shut again. */
export const unlinkChannel: (userId: string, place: Place, clock?: Clock) => Promise<boolean> = notBuilt;
/** Lets a creator's streams show again after one was taken down or locked. `postId` is that stream. False when they weren't stopped. Unit A9. */
export const letChannelOn: (staffId: string, postId: string, clock?: Clock) => Promise<boolean> = notBuilt;
