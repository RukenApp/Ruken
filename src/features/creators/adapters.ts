import type { AppRoot } from "../../lib/server/root.ts";
import { fakeStreams } from "./fake-streams.ts";
import type { Place, Streams } from "./ports.ts";

/** Whoever calls this forgot to ask `gate(root, "streams")` first. */
const no = (): never => { throw new Error("Streams are off"); };
const off: Streams = { name: "off", signIn: no, who: no, live: no, pages: no };
const fakes: Record<Place, Streams> = { twitch: fakeStreams, kick: fakeStreams };

/** Production asks nobody until Ruken has an app of its own at a place, and never uses the fake. */
export const streamsOf = (root: { auth: Pick<AppRoot["auth"], "production"> }, place: Place): Streams => root.auth.production ? off : fakes[place];
