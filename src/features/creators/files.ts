import type { Clock } from "../../lib/clock.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { notBuilt } from "./not-built.ts";
import type { SignedPost } from "./ports.ts";

// The files of fan clips, under `fan/<post>/<round>/`: section 3.3 of the Slice 10a spec. Unit A3.

/** Where this person's browser gets one file of a clip that others see too: signed for five minutes and for them alone. `cookie` is null when they aren't signed in. */
export const fileAddress: (root: Pick<AppRoot, "auth">, seen: SignedPost, file: string, cookie: string | null, clock?: Clock) => string = notBuilt;

/** Whether an address was made for this reader and is still good. It asks the database nothing. */
export const isGoodAddress: (root: Pick<AppRoot, "auth">, address: URL, cookie: string | null, clock?: Clock) => boolean = notBuilt;

/**
 * `missing`: no such post of theirs that takes a file. `size`: over 95 MB, or not the size that was said. `type`: no MP4, MOV or WebM.
 * `sample`: outside production only Ruken's own sample clips are taken.
 */
export type FileAnswer = "taken" | "missing" | "size" | "type" | "sample";
/** Takes a clip as it comes in, the first of a post or a new one, and never holds it whole. */
export const takeClipFile: (root: Pick<AppRoot, "auth" | "files">, userId: string, postId: string, body: ReadableStream<Uint8Array>, bytes: number,
  clock?: Clock) => Promise<FileAnswer> = notBuilt;
