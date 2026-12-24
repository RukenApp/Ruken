import { expect, it } from "bun:test";
import { fakeCode, fakeStreams } from "../../../src/features/creators/fake-streams.ts";
import { CHANNEL_NAME_MOST, STREAM_TITLE_MOST } from "../../../src/features/creators/limits.ts";
import { PLACES } from "../../../src/features/creators/states.ts";
import { params } from "../../../src/params/index.ts";
import { TestClock } from "../../support/test-clock.ts";

const clock = new TestClock("2027-06-01T15:20:00Z"), home = "https://ruken.test";
const twitch = fakeStreams("twitch", home, clock), kick = fakeStreams("kick", home, clock);
// The pair that RFC 7636 prints in its appendix B.
const verifier = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk", challenge = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";

it("has the same places in an address and in the list, and no other", () => {
  for (const place of PLACES) expect(params.place["~standard"].validate(place)).toEqual({ value: place });
  for (const bad of ["Twitch", "twitch ", "youtube", "off", "fake", ""]) expect(params.place["~standard"].validate(bad), bad).toHaveProperty("issues");
});

it("sends somebody to a page of Ruken's own, with the state and the proof and nothing more", () => {
  for (const [place, streams] of [["twitch", twitch], ["kick", kick]] as const) {
    const go = streams.signIn("a&b=c", challenge);
    expect(go.origin + go.pathname).toBe(home + "/studio/creator/streams/fake/sign-in");
    expect(Object.fromEntries(go.searchParams)).toEqual({ place, state: "a&b=c", challenge });
  }
});

it("says who they are only for a code of that same trip", async () => {
  expect(await twitch.who(fakeCode("rosa", challenge), verifier)).toEqual({ id: "fake-rosa", name: "rosa" });
  for (const [code, proof] of [[fakeCode("rosa", challenge), verifier + "x"], [fakeCode("rosa", "other"), verifier], ["rosa", verifier], ["", verifier],
    [fakeCode("Rosa!", challenge), verifier], [fakeCode("", challenge), verifier]] as const) expect(await twitch.who(code, proof), code).toBe("stale");
  expect(await twitch.who("no", verifier)).toBe("said-no");
  expect(await twitch.who("down", verifier)).toBe("down");
});

it("has a channel do what its name says, with one answer for each id asked", async () => {
  const ids = ["rosa", "rosa_ended", "rosa_gone", "rosa_grownups", "rosa_unsure", "rosa_renamed"].map(name => "fake-" + name);
  const answers = await twitch.live([...ids, "123"]);
  if (answers === "down") throw new Error("it is down");
  expect([...answers.keys()]).toEqual([...ids, "123"]);
  const said = [...answers.values()].map(answer => typeof answer === "string" ? answer : [answer.name, answer.grownUps]);
  expect(said).toEqual([["rosa", "no"], "not-live", "gone", ["rosa_grownups", "yes"], ["rosa_unsure", "unknown"], ["rosa", "no"], "gone"]);
  expect(await twitch.live(["fake-rosa", "fake-rosa_down"])).toBe("down");
  expect(await twitch.live([])).toEqual(new Map());
});

it("keeps one stream all day, and what it says fits the database", async () => {
  const at = new TestClock("2027-06-01T00:00:00Z"), streams = fakeStreams("kick", home, at);
  const ask = async () => {
    const answers = await streams.live(["fake-rosa"]), live = answers === "down" ? answers : answers.get("fake-rosa");
    if (!live || typeof live === "string") throw new Error("rosa isn't live");
    return live;
  };
  const first = await ask();
  expect(first.startedAt).toEqual(new Date("2027-06-01T00:00:00Z"));
  expect(first.title.length).toBeLessThanOrEqual(STREAM_TITLE_MOST);
  expect(first.name.length).toBeLessThanOrEqual(CHANNEL_NAME_MOST);
  at.advance({ hours: 23, minutes: 59 });
  expect(await ask()).toEqual(first);
  at.advance({ minutes: 1 });
  expect((await ask()).startedAt).toEqual(new Date("2027-06-02T00:00:00Z"));
});

it("has its channel page and player on Ruken, and no player for Kick", () => {
  const { channel, frame } = twitch.pages("rosa", "ruken.test"), theirs = kick.pages("rosa", "ruken.test");
  expect([channel.origin, channel.pathname, channel.search]).toEqual([home, "/studio/creator/streams/fake/channel", "?place=twitch&name=rosa"]);
  expect([frame?.origin, frame?.pathname, frame?.search]).toEqual([home, "/studio/creator/streams/fake/player", "?place=twitch&name=rosa&parent=ruken.test"]);
  expect(theirs.channel.search).toBe("?place=kick&name=rosa");
  expect(theirs.frame).toBeNull();
});
