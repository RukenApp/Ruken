import { describe, expect, it } from "bun:test";
import {
  askingFor,
  askingOf,
  CROWD,
  FEED_PUBLIC_DEFAULTS,
  readFeedPublic,
  type FeedPublic,
  type Person,
} from "../../../src/features/feed/feed-public.ts";

function read(raw: string | undefined) {
  const lines: string[] = [];
  return { settings: readFeedPublic(raw, (line) => lines.push(line)), lines };
}

describe("FEED_PUBLIC", () => {
  it("missing or empty: every setting on its safe side, quietly", () => {
    for (const raw of [undefined, ""]) {
      expect(read(raw)).toEqual({
        settings: { learned: false, teenPersonal: false, windowDays: 7 },
        lines: [],
      });
    }
    expect(FEED_PUBLIC_DEFAULTS).toEqual({ learned: false, teenPersonal: false, windowDays: 7 });
  });

  it("not JSON, or not a list of settings: every setting on its safe side, one line with no value", () => {
    for (const raw of ["{learned:true", "[true]", "true", "null", '"learned"']) {
      const { settings, lines } = read(raw);
      expect(settings).toEqual(FEED_PUBLIC_DEFAULTS);
      expect(lines).toHaveLength(1);
      expect(lines[0]).not.toContain(raw);
    }
  });

  it("whole and good: every setting read", () => {
    expect(read(JSON.stringify({ learned: true, teenPersonal: true, windowDays: 30 }))).toEqual({
      settings: { learned: true, teenPersonal: true, windowDays: 30 },
      lines: [],
    });
  });

  it("a bad or missing setting falls to its safe side alone, and the line names it and not its value", () => {
    const { settings, lines } = read(
      JSON.stringify({ learned: "yes", teenPersonal: true, windowDays: 4321 }),
    );

    expect(settings).toEqual({ learned: false, teenPersonal: true, windowDays: 7 });
    expect(lines).toEqual([
      "feed: FEED_PUBLIC learned is missing or bad; it is on its safe side.",
      "feed: FEED_PUBLIC windowDays is missing or bad; it is on its safe side.",
    ]);
    expect(lines.join(" ")).not.toContain("4321");
    expect(lines.join(" ")).not.toContain("yes");
  });

  it("windowDays must be a whole number of days from 1 to 365", () => {
    for (const bad of [0, -1, 1.5, 366, "30", null]) {
      expect(
        read(JSON.stringify({ learned: true, teenPersonal: false, windowDays: bad })).settings.windowDays,
      ).toBe(7);
    }
    for (const good of [1, 365]) {
      expect(
        read(JSON.stringify({ learned: true, teenPersonal: false, windowDays: good })).settings.windowDays,
      ).toBe(good);
    }
  });
});

describe("who the feed may learn from", () => {
  const ON: FeedPublic = { learned: true, teenPersonal: true, windowDays: 7 };
  const adult: Person = {
    userId: "user-1",
    consented: true,
    adult: true,
    parentSaidYes: false,
    learnFromMe: true,
  };

  it("a signed-in adult who said yes to cookies, while learned is on", () => {
    expect(askingFor(ON, adult)).toEqual({ kind: "full", id: "user-1" });
  });

  it("nobody, with FEED_PUBLIC missing or bad", () => {
    expect(askingFor(read(undefined).settings, adult)).toEqual(CROWD);
    expect(askingFor(read("nope").settings, adult)).toEqual(CROWD);
  });

  it("not a browser without a yes to cookies, a visitor, or an under-18 without a parent's yes", () => {
    expect(askingFor(ON, { ...adult, consented: false })).toEqual(CROWD);
    expect(askingFor(ON, { ...adult, userId: null })).toEqual(CROWD);
    expect(askingFor(ON, { ...adult, adult: false })).toEqual(CROWD);
  });

  it("nobody who turned Learn from what I do off, adult or teen with a yes", () => {
    expect(askingFor(ON, { ...adult, learnFromMe: false })).toEqual(CROWD);
    expect(askingFor(ON, { ...adult, adult: false, parentSaidYes: true, learnFromMe: false })).toEqual(CROWD);
  });

  it("an under-18 with a parent's yes only while teenPersonal is on", () => {
    const teen = { ...adult, adult: false, parentSaidYes: true };
    expect(askingFor(ON, teen)).toEqual({ kind: "full", id: "user-1" });
    expect(askingFor({ ...ON, teenPersonal: false }, teen)).toEqual(CROWD);
  });

  it("nobody while learned is off", () => {
    expect(askingFor({ ...ON, learned: false }, adult)).toEqual(CROWD);
  });
});

describe("who is asking, from the browser and the account", () => {
  const ON: FeedPublic = { learned: true, teenPersonal: true, windowDays: 7 };
  const reads: string[] = [];
  const learning =
    (answer: "on" | "off" | "locked", adult = true) =>
    (userId: string): Promise<{ learning: "on" | "off" | "locked"; adult: boolean }> => {
      reads.push(userId);
      return Promise.resolve({ learning: answer, adult });
    };

  it("an adult with Learn from what I do on, in a browser that said yes to cookies, is the full viewer", async () => {
    expect(await askingOf(ON, { userId: "user-1", consented: true }, learning("on"))).toEqual({
      kind: "full",
      id: "user-1",
    });
  });

  it("Learn from what I do off, or an account locked off (under 18, or of unknown age), is the crowd", async () => {
    expect(await askingOf(ON, { userId: "user-1", consented: true }, learning("off"))).toEqual(CROWD);
    expect(await askingOf(ON, { userId: "user-1", consented: true }, learning("locked", false))).toEqual(
      CROWD,
    );
  });

  it("a teen with a parent's yes is the full viewer only while teenPersonal is on", async () => {
    expect(await askingOf(ON, { userId: "teen-1", consented: true }, learning("on", false))).toEqual({
      kind: "full",
      id: "teen-1",
    });
    expect(
      await askingOf(
        { ...ON, teenPersonal: false },
        { userId: "teen-1", consented: true },
        learning("on", false),
      ),
    ).toEqual(CROWD);
    // Learn from what I do off is the crowd for a teen with a yes too.
    expect(await askingOf(ON, { userId: "teen-1", consented: true }, learning("off", false))).toEqual(CROWD);
  });

  it("a browser without a yes to cookies is the crowd even signed in, and the account is never read", async () => {
    reads.length = 0;
    expect(await askingOf(ON, { userId: "user-1", consented: false }, learning("on"))).toEqual(CROWD);
    expect(await askingOf(ON, { userId: null, consented: true }, learning("on"))).toEqual(CROWD);
    expect(
      await askingOf({ ...ON, learned: false }, { userId: "user-1", consented: true }, learning("on")),
    ).toEqual(CROWD);
    expect(reads).toEqual([]);
  });

  it("an account that cannot be read is the crowd", async () => {
    const broken = (): Promise<{ learning: "on"; adult: boolean }> =>
      Promise.reject(new Error("no database"));
    expect(await askingOf(ON, { userId: "user-1", consented: true }, broken)).toEqual(CROWD);
  });
});
