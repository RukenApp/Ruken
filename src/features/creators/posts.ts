import type { Clock } from "../../lib/clock.ts";
import type { FileStore } from "../../lib/files/store.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import type { Viewer } from "../accounts/accounts.ts";
import { notBuilt } from "./not-built.ts";
import type { PostCard, SeenPost } from "./ports.ts";
import type { Asker } from "./states.ts";

// Posting a fan clip, and reading posts for a page. Unit A5, and B4 the reads.

/**
 * Why no clip can be posted now. `age`: they are under 18 and that isn't open. `game`: they can't post a clip of this one, which never says
 * why. `off`: it isn't taking any. `at_once`, `hour`, `day`, `kept`: their own limits. `busy`: Ruken's own. `break`: nobody could look at it.
 */
export type NoClip = "age" | "game" | "off" | "size" | "type" | "at_once" | "hour" | "day" | "kept" | "busy" | "break";
/** Makes the draft, and counts it. */
export const startClip: (root: AppRoot, viewer: Viewer, wanted: { game: string; bytes: number; type: string }, clock?: Clock) =>
  Promise<{ id: string } | { problem: NoClip }> = notBuilt;
/** Keeps the words, and with `send` sends the clip to be made and looked at. `changed`: it isn't in a state that can be sent. */
export const sendClip: (root: AppRoot, viewer: Viewer, postId: string, wanted: { says: string | null; send: boolean }, clock?: Clock) =>
  Promise<"kept" | "sent" | "missing" | "changed" | { problem: NoClip }> = notBuilt;

/** Adds one to what happened with a post today: it played for 3 seconds, or Play was tapped on it. It never says who. */
export const countPost: (seen: SeenPost, what: "watched" | "played", clock?: Clock) => Promise<void> = notBuilt;

/** The clips whose sizes aren't made, as the hourly job puts them on their line. */
export const fanClipsToEncode: (files: FileStore, clock?: Clock) => Promise<string[]> = notBuilt;

/** One post, for its own address. Null when they can't see it, whatever the reason. */
export const postForAddress: (root: AppRoot, asker: Asker, postId: string, clock?: Clock) => Promise<PostCard | null> = notBuilt;
/** What they can see of some games: who is live, then the newest clips. The feed picks from it, and a game's page shows it. */
export const postsOfGame: (root: AppRoot, asker: Asker, gameIds: readonly string[], most: number, clock?: Clock) => Promise<PostCard[]> = notBuilt;
/** What they can see of one creator. Their own come with their states. */
export const postsOfPerson: (root: AppRoot, asker: Asker, creatorId: string, clock?: Clock) => Promise<PostCard[]> = notBuilt;
