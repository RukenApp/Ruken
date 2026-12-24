import { notBuilt } from "./not-built.ts";
import type { Streams } from "./ports.ts";

/** Twitch and Kick as a preview has them. Its pages are Ruken's own, so nothing outside production ever loads anything of theirs. Unit A10. */
export const fakeStreams: Streams = { name: "fake", signIn: notBuilt, who: notBuilt, live: notBuilt, pages: notBuilt };
