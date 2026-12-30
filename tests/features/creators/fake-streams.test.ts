import { expect, it } from "bun:test";
import { promised, streamsOf } from "../../../src/features/creators/adapters.ts";
import { fakeCode } from "../../../src/features/creators/fake-streams.ts";
import { CHANNEL_NAME_MOST, STREAM_TITLE_MOST } from "../../../src/features/creators/limits.ts";
import type { Live, Streams } from "../../../src/features/creators/ports.ts";
import { PLACES } from "../../../src/features/creators/states.ts";
import { params } from "../../../src/params/index.ts";
import { TestClock } from "../../support/test-clock.ts";

const clock = new TestClock("2027-06-01T15:20:00Z"),
  home = "https://ruken.test";
const preview = { auth: { production: false, baseURL: home } };
const twitch = streamsOf(preview, "twitch", clock),
  kick = streamsOf(preview, "kick", clock);
// The pair that RFC 7636 prints in its appendix B.
const verifier = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk",
  challenge = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";

it("has the same places in an address and in the list, and no other", () => {
  for (const place of PLACES) expect(params.place["~standard"].validate(place)).toEqual({ value: place });
  for (const bad of ["Twitch", "twitch ", "youtube", "off", "fake", ""])
    expect(params.place["~standard"].validate(bad), bad).toHaveProperty("issues");
});

it("sends somebody to a page of Ruken's own, with the state and the proof and nothing more", () => {
  for (const [place, streams] of [
    ["twitch", twitch],
    ["kick", kick],
  ] as const) {
    const go = streams.signIn("a&b=c", challenge);
    expect(go.origin + go.pathname).toBe(home + "/studio/creator/streams/fake/sign-in");
    expect(Object.fromEntries(go.searchParams)).toEqual({ place, state: "a&b=c", challenge });
  }
});

it("says who they are only for a code of that same trip", async () => {
  expect(await twitch.who(fakeCode("rosa", challenge), verifier)).toEqual({ id: "fake-rosa", name: "rosa" });
  for (const [code, proof] of [
    [fakeCode("rosa", challenge), verifier + "x"],
    [fakeCode("rosa", "other"), verifier],
    ["rosa", verifier],
    ["", verifier],
    [fakeCode("Rosa!", challenge), verifier],
    [fakeCode("", challenge), verifier],
  ] as const)
    expect(await twitch.who(code, proof), code).toBe("stale");
  expect(await twitch.who("no", verifier)).toBe("said-no");
  expect(await twitch.who("down", verifier)).toBe("down");
});

it("has a channel do what its name says, with one answer for each id asked", async () => {
  const ids = ["rosa", "rosa_ended", "rosa_gone", "rosa_grownups", "rosa_unsure", "rosa_renamed", "rosa_missing"].map(
    name => "fake-" + name,
  );
  const answers = await twitch.live([...ids, "123"]);
  expect([...answers.keys()]).toEqual([...ids, "123"]);
  const said = [...answers.values()].map(answer =>
    typeof answer === "string" ? answer : [answer.name, answer.grownUps],
  );
  expect(said).toEqual([
    ["rosa", "no"],
    "not-live",
    "gone",
    ["rosa_grownups", "yes"],
    ["rosa_unsure", "unknown"],
    ["rosa", "no"],
    "down",
    "gone",
  ]);
  expect([...(await twitch.live(["fake-rosa", "fake-rosa_down"]))]).toEqual([
    ["fake-rosa", "down"],
    ["fake-rosa_down", "down"],
  ]);
  expect((await twitch.live(["fake-rosa_untitled"])).get("fake-rosa_untitled")).toMatchObject({
    name: "rosa_untitled",
    title: null,
  });
  expect(await twitch.live([])).toEqual(new Map());
});

it("keeps one stream all day, and what it says fits the database", async () => {
  const at = new TestClock("2027-06-01T00:00:00Z"),
    streams = streamsOf(preview, "kick", at);
  const ask = async () => {
    const live = (await streams.live(["fake-rosa"])).get("fake-rosa");
    if (!live || typeof live === "string") throw new Error("rosa isn't live");
    return live;
  };
  const first = await ask();
  expect(first.startedAt).toEqual(new Date("2027-06-01T00:00:00Z"));
  expect(first.title).toBe('rosa plays <b>one more level</b> & "talks"');
  expect(first.name.length).toBeLessThanOrEqual(CHANNEL_NAME_MOST);
  at.advance({ hours: 23, minutes: 59 });
  expect(await ask()).toEqual(first);
  at.advance({ minutes: 1 });
  expect((await ask()).startedAt).toEqual(new Date("2027-06-02T00:00:00Z"));
});

it("never rejects, never waits long, and takes no answer for no", async () => {
  const live: Live = { name: "rosa", startedAt: new Date(0), title: "Level 4", watching: null, grownUps: "no" };
  const place = (change: Partial<Streams>, ms?: number) => promised({ ...twitch, ...change }, ms);
  const fails = () => Promise.reject(new Error("the code was 123")),
    never = () => new Promise<never>(() => {});
  for (const broken of [
    place({ who: fails, live: fails }),
    place({ who: never, live: never }, 5),
    place({
      who: () => {
        throw new Error("at once");
      },
      live: () => {
        throw new Error("at once");
      },
    }),
  ]) {
    expect(await broken.who("code", "verifier")).toBe("down");
    expect([...(await broken.live(["1", "2"]))]).toEqual([
      ["1", "down"],
      ["2", "down"],
    ]);
  }
  // One that is left out is down, one that nobody asked for is nobody's, and the others keep their answer.
  const some = place({
    live: async () =>
      new Map<string, Live | "not-live">([
        ["1", live],
        ["3", "not-live"],
        ["9", "not-live"],
      ]),
  });
  expect([...(await some.live(["1", "2", "3"]))]).toEqual([
    ["1", live],
    ["2", "down"],
    ["3", "not-live"],
  ]);
});

it("keeps zero viewers and drops counts outside a nonnegative database integer", async () => {
  for (const watching of [null, -1, 1.5, NaN, Infinity, 2_147_483_648, 0, 42, 2_147_483_647]) {
    const live: Live = { name: "rosa", startedAt: new Date(0), title: null, watching, grownUps: "no" };
    const place = promised({ ...twitch, live: async () => new Map([["1", live]]) });
    expect((await place.live(["1"])).get("1")).toEqual({
      ...live,
      watching: watching === 0 || watching === 42 || watching === 2_147_483_647 ? watching : null,
    });
  }
});

it("hands on a title that the database takes, or none", async () => {
  const said = async (title: string | null) => {
    const one = (
      await promised({
        ...twitch,
        live: async () =>
          new Map<string, Live>([["1", { name: "rosa", startedAt: new Date(0), title, watching: 1, grownUps: "no" }]]),
      }).live(["1"])
    ).get("1");
    return typeof one === "object" ? one.title : one;
  };
  for (const none of [null, "", "  ", "\n\t \u0000"]) expect(await said(none)).toBeNull();
  expect(await said(" Level\u0000 4\r\n now ")).toBe("Level 4 now");
  // By letters as Postgres counts them, so no picture is cut in half.
  expect(await said("🎮".repeat(STREAM_TITLE_MOST + 1))).toBe("🎮".repeat(STREAM_TITLE_MOST));
});

it("takes a name that can't be one for no answer, and keeps the calls of a place that is a class", async () => {
  class Named implements Streams {
    readonly name = "twitch";
    #said: string;
    constructor(said: string) {
      this.#said = said;
    }
    signIn() {
      return new URL("https://place.test/" + this.#said);
    }
    async who() {
      return { id: "1", name: this.#said };
    }
    async live() {
      return new Map<string, Live>([
        ["1", { name: this.#said, startedAt: new Date(0), title: null, watching: null, grownUps: "no" }],
      ]);
    }
    pages() {
      return { channel: this.signIn(), frame: null };
    }
  }
  const longest = "é".repeat(CHANNEL_NAME_MOST);
  for (const [said, fine] of [
    ["rosa", true],
    [longest, true],
    ["", false],
    [" \t", false],
    [longest + "é", false],
  ] as const) {
    const place = promised(new Named(said));
    expect(await place.who("code", "verifier")).toEqual(fine ? { id: "1", name: said } : "down");
    expect((await place.live(["1"])).get("1")).toEqual(
      fine ? { name: said, startedAt: new Date(0), title: null, watching: null, grownUps: "no" } : "down",
    );
    expect([place.name, place.signIn("state", "challenge").origin, place.pages("rosa", "ruken.test").frame]).toEqual([
      "twitch",
      "https://place.test",
      null,
    ]);
  }
  expect(await promised({ ...twitch, who: async () => ({ id: " ", name: "rosa" }) }).who("code", "verifier")).toBe(
    "down",
  );
});

it("has its channel page and player on Ruken, and no player for Kick", () => {
  const { channel, frame } = twitch.pages("rosa", "ruken.test"),
    theirs = kick.pages("rosa", "ruken.test");
  expect([channel.origin, channel.pathname, channel.search]).toEqual([
    home,
    "/studio/creator/streams/fake/channel",
    "?place=twitch&name=rosa",
  ]);
  expect([frame?.origin, frame?.pathname, frame?.search]).toEqual([
    home,
    "/studio/creator/streams/fake/player",
    "?place=twitch&name=rosa&parent=ruken.test",
  ]);
  expect(theirs.channel.search).toBe("?place=kick&name=rosa");
  expect(theirs.frame).toBeNull();
});
