import { systemClock, type Clock } from "../../lib/clock.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { fakeStreams } from "./fake-streams.ts";
import { CHANNEL_NAME_MOST, PLACE_WAIT_MS, STREAM_TITLE_MOST } from "./limits.ts";
import type { Live, Place, Streams } from "./ports.ts";
export { fakeCode } from "./fake-streams.ts";

/** Whoever calls this forgot to ask `gate(root, "streams")` first. */
const no = (): never => {
  throw new Error("Streams are off");
};
const off: Streams = { name: "off", signIn: no, who: no, live: no, pages: no };

/** The answer, or `down` when it fails or takes too long. Why isn't said anywhere, as an error of a sign-in can hold its code. */
async function orDown<T>(ask: () => Promise<T>, ms: number): Promise<T | "down"> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<"down">(resolve => {
    timer = setTimeout(() => resolve("down"), ms);
  });
  try {
    return await Promise.race([ask(), late]);
  } catch {
    return "down";
  } finally {
    clearTimeout(timer);
  }
}
/** A title as the database takes it: one line, cut to its length, or none. */
const titleOf = (said: string | null) =>
  [...(said ?? "").replace(/[\p{Cc}\s]+/gu, " ").trim()].slice(0, STREAM_TITLE_MOST).join("").trim() || null;

/** Whether the database takes it as a channel's name or its id there. Without one we don't know whose channel it is, so that is no answer. */
const isName = (said: string) => said.trim() !== "" && [...said].length <= CHANNEL_NAME_MOST;

/**
 * A place that may fail, be slow, leave an id out, or send a blank title or a name that can't be one, as the port promises it. Each call is
 * named here, so a place can be a class.
 */
export const promised = (place: Streams, ms = PLACE_WAIT_MS): Streams => ({
  name: place.name,
  signIn: (state, challenge) => place.signIn(state, challenge),
  pages: (name, host) => place.pages(name, host),
  async who(code, verifier) {
    const one = await orDown(() => place.who(code, verifier), ms);
    return typeof one === "string" || (isName(one.id) && isName(one.name)) ? one : "down";
  },
  async live(ids) {
    const found = await orDown(() => place.live(ids), ms);
    return new Map(
      ids.map((id): [string, Live | "not-live" | "gone" | "down"] => {
        const one = found === "down" ? found : (found.get(id) ?? "down");
        if (typeof one === "string") return [id, one];
        if (!isName(one.name)) return [id, "down"];
        const { watching } = one;
        const valid = watching !== null && Number.isInteger(watching) && watching >= 0 && watching <= 2_147_483_647;
        return [id, { ...one, title: titleOf(one.title), watching: valid ? watching : null }];
      }),
    );
  },
});

/** Production asks nobody until Ruken has an app of its own at a place, and never uses the fake. Anything but a clear no is production, as in `gate()`. */
export const streamsOf = (
  root: { auth: Pick<AppRoot["auth"], "production" | "baseURL"> },
  place: Place,
  clock: Clock = systemClock,
): Streams => (root.auth.production === false ? promised(fakeStreams(place, root.auth.baseURL, clock)) : off);
