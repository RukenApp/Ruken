import { systemClock, type Clock } from "../../lib/clock.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { fakeStreams } from "./fake-streams.ts";
import type { Place, Streams } from "./ports.ts";

/** Whoever calls this forgot to ask `gate(root, "streams")` first. */
const no = (): never => { throw new Error("Streams are off"); };
const off: Streams = { name: "off", signIn: no, who: no, live: no, pages: no };

/** Production asks nobody until Ruken has an app of its own at a place, and never uses the fake. */
export const streamsOf = (root: { auth: Pick<AppRoot["auth"], "production" | "baseURL"> }, place: Place, clock: Clock = systemClock): Streams =>
  root.auth.production ? off : fakeStreams(place, root.auth.baseURL, clock);
