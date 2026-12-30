import type { Clock } from "../../lib/clock.ts";
import type { Live, Place, Streams } from "./ports.ts";

// Twitch and Kick as every place but production has them. The sign-in, the channel and the player are pages of Ruken's own (unit A11), so
// nothing of theirs is ever loaded or called. It remembers nothing: a channel's name says what it does, by its last word.
//   rosa            is live
//   rosa_ended      isn't live
//   rosa_gone       isn't there any more
//   rosa_grownups   is live, and marked for grown-ups
//   rosa_unsure     is live, and the place doesn't say whom it is for
//   rosa_renamed    is live, and now has the name `rosa`
//   rosa_untitled   is live, with only spaces for a title
//   rosa_missing    is left out of the answer
//   rosa_down       makes the place fail, for every channel asked about with it
// It is a place as it comes, so `streamsOf()` hands it out with what the port promises.

const DAY_MS = 24 * 60 * 60_000,
  ID = "fake-";
const isName = (name: string) => /^[a-z0-9_]{1,25}$/.test(name);
const lastWord = (name: string) => /_([a-z]+)$/.exec(name)?.[1];

/** What the fake's sign-in page sends back for a name that somebody picks there. Its other two codes are `no` and `down`. */
export const fakeCode = (name: string, challenge: string) => `${name}.${challenge}`;

export function fakeStreams(place: Place, baseURL: string, clock: Clock): Streams {
  const page = (name: string, query: Record<string, string>) => {
    const url = new URL(`/studio/creator/streams/fake/${name}`, baseURL);
    url.search = new URLSearchParams({ place, ...query }).toString();
    return url;
  };
  function one(id: string): Live | "not-live" | "gone" {
    const name = id.slice(ID.length),
      does = lastWord(name);
    if (!id.startsWith(ID) || !isName(name) || does === "gone") return "gone";
    if (does === "ended") return "not-live";
    return {
      name: does === "renamed" ? name.slice(0, -"_renamed".length) || name : name,
      // The same all day, so asking again finds the same stream.
      startedAt: new Date(Math.floor(clock.epochMs() / DAY_MS) * DAY_MS),
      title: does === "untitled" ? "  " : `${name} plays <b>one more level</b> & "talks"`,
      watching: 1234,
      grownUps: does === "grownups" ? "yes" : does === "unsure" ? "unknown" : "no",
    };
  }
  return {
    name: "fake",
    signIn: (state, challenge) => page("sign-in", { state, challenge }),
    async who(code, verifier) {
      if (code === "no") return "said-no";
      if (code === "down") return "down";
      const [name = "", challenge] = code.split(".");
      const proof = Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))).toString(
        "base64url",
      );
      return isName(name) && challenge === proof && code === fakeCode(name, proof) ? { id: ID + name, name } : "stale";
    },
    async live(ids) {
      if (ids.some(id => lastWord(id) === "down")) throw new Error("The fake is down");
      return new Map(ids.filter(id => lastWord(id) !== "missing").map(id => [id, one(id)]));
    },
    // Kick's player isn't used, so its fake has none either.
    pages: (name, host) => ({
      channel: page("channel", { name }),
      frame: place === "twitch" ? page("player", { name, parent: host }) : null,
    }),
  };
}
