import { systemClock, type Clock } from "../../lib/clock.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { fakeStreams } from "./fake-streams.ts";
import { PLACE_WAIT_MS, STREAM_TITLE_MOST } from "./limits.ts";
import type { Live, Place, Streams } from "./ports.ts";

/** Whoever calls this forgot to ask `gate(root, "streams")` first. */
const no = (): never => { throw new Error("Streams are off"); };
const off: Streams = { name: "off", signIn: no, who: no, live: no, pages: no };

/** The answer, or `down` when it fails or takes too long. Why isn't said anywhere, as an error of a sign-in can hold its code. */
async function orDown<T>(ask: () => Promise<T>, ms: number): Promise<T | "down"> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<"down">(resolve => { timer = setTimeout(() => resolve("down"), ms); });
  try {
    return await Promise.race([ask(), late]);
  } catch {
    return "down";
  } finally {
    clearTimeout(timer);
  }
}
/** A title as the database takes it: one line, cut to its length, or none. */
const titleOf = (said: string | null) => [...(said ?? "").replace(/[\p{Cc}\s]+/gu, " ").trim()].slice(0, STREAM_TITLE_MOST).join("").trim() || null;

/** A place that may fail, be slow, leave an id out or send a blank title, as the port promises it. */
export const promised = (place: Streams, ms = PLACE_WAIT_MS): Streams => ({
  ...place,
  who: (code, verifier) => orDown(() => place.who(code, verifier), ms),
  async live(ids) {
    const found = await orDown(() => place.live(ids), ms);
    return new Map(ids.map((id): [string, Live | "not-live" | "gone" | "down"] => {
      const one = found === "down" ? found : found.get(id) ?? "down";
      return [id, typeof one === "string" ? one : { ...one, title: titleOf(one.title) }];
    }));
  },
});

/** Production asks nobody until Ruken has an app of its own at a place, and never uses the fake. Anything but a clear no is production, as in `gate()`. */
export const streamsOf = (root: { auth: Pick<AppRoot["auth"], "production" | "baseURL"> }, place: Place, clock: Clock = systemClock): Streams =>
  root.auth.production === false ? promised(fakeStreams(place, root.auth.baseURL, clock)) : off;
