import { describe, expect, it } from "bun:test";
import {
  aboutProblem,
  connectHostsFrom,
  factsFrom,
  filesFrom,
  freeSlug,
  languageNames,
  MADE_WITH,
  nameProblem,
  oneLineProblem,
  playsOnFromControls,
  RESERVED_GAME_SLUGS,
  serverAreas,
  slugOf,
  slugProblem,
} from "../../../src/features/games/fields.ts";
import {
  QUESTIONS,
  counterOf,
  firstUnanswered,
  isAnswered,
  partOf,
  questionBefore,
} from "../../../src/features/games/questions.ts";
import {
  ageFrom,
  contentFrom,
  contentLine,
  contentMarks,
  type ContentAnswers,
} from "../../../src/features/games/content.ts";
import { releaseAt } from "../../../src/features/games/release.ts";
import { kinds, kindsFrom } from "../../../src/features/games/kinds.ts";
import { clearedHeld, mergedAnswers, withoutHeld } from "../../../src/features/games/held.ts";
import { gamesRepository } from "../../../src/features/games/repository.ts";
import { ownGameOr404 } from "../../../src/features/games/own-game.ts";
import { canPutBack, liveSendOf } from "../../../src/features/games/live-send.ts";
import { testPlayPullId } from "../../../src/features/games/test-play.ts";
import { hasAgreed, recordAgreement } from "../../../src/features/games/agreement.ts";
import { TestClock } from "../../support/test-clock.ts";

const clock = new TestClock("2026-12-18T18:00:00Z");
const none: ContentAnswers = {
  fighting: "none",
  scary: "none",
  language: "none",
  drugs: "none",
  nudity: "none",
  gambling: "none",
  jokes: "none",
  lootBoxes: "none",
};

it("resumes at the first unanswered question, accepting an empty About and a no to offline play", () => {
  const ready = {
    name: "Fox",
    oneLine: "Hop",
    hasFiles: true,
    encodedClips: 1,
    pictures: 3,
    about: "",
    genres: [],
    moods: ["cute"],
    playerModes: ["alone"],
    playsOffline: false,
    contentAnswers: none,
    releaseAnswered: true,
  };
  expect(firstUnanswered(ready)).toBeNull();
  const missing = [
    { name: "" },
    { oneLine: null },
    { hasFiles: false },
    { pictures: 2 },
    { about: null },
    { moods: [] },
    { playsOffline: null },
    { contentAnswers: null },
    { releaseAnswered: false },
  ];
  for (const [index, q] of QUESTIONS.entries()) {
    expect(isAnswered(q, ready)).toBe(true);
    expect(firstUnanswered({ ...ready, ...missing[index] })).toBe(q);
    expect(counterOf(q)).toEqual({ n: index + 1, of: 9 });
    expect(questionBefore(q)).toBe(QUESTIONS[index - 1] ?? null);
  }
  expect(QUESTIONS.map(partOf)).toEqual([
    "name",
    "one_line",
    "files",
    "pictures",
    "about",
    "kind",
    "facts",
    "age_rating",
    "release",
  ]);
  expect(partOf("websites")).toBe("other_websites");
});
import { words } from "../../../src/lib/words/maker/en.ts";

const { areas } = words.studio;

describe("fields", () => {
  it("counts letters and numbers and offers a free, bounded address", async () => {
    for (const name of ["", "A-b", "123" + "a".repeat(58)]) expect(nameProblem(name)).toBeDefined();
    expect(nameProblem("Büro 1")).toBeUndefined();
    expect(slugOf("  Büro 1!")).toBe("buro-1");
    for (const invalid of ["xy", "A-b", "abc-", "-abc", "x--y", "x".repeat(41)])
      expect(slugProblem(invalid)).toBeDefined();
    for (const slug of RESERVED_GAME_SLUGS) expect(await freeSlug(slug, async () => [])).toBe(slug + "-2");
    const slug = "x".repeat(40);
    expect(await freeSlug(slug, async values => values.slice(0, 2))).toBe("x".repeat(38) + "-3");
  });

  it("counts code points and keeps links out of About", () => {
    expect(oneLineProblem("")).toBeDefined();
    expect(oneLineProblem("🌲".repeat(60))).toBeUndefined();
    expect(oneLineProblem("x".repeat(61))).toBeDefined();
    expect(aboutProblem("🌲".repeat(280))).toBeUndefined();
    expect(aboutProblem("x".repeat(281))).toBeDefined();
    for (const link of ["WWW.example.test", "https://example.test", "game://fox"])
      expect(aboutProblem(link)).toBe("Take the link out. Your links go on your own page.");
  });

  it("accepts the seven tools and V1 host names, rejecting duplicate, malformed or excess sites", () => {
    const files = { repoFullName: "a/b", repoBranch: "main" };
    expect(MADE_WITH).toHaveLength(7);
    for (const madeWith of MADE_WITH) expect(filesFrom({ ...files, madeWith }).madeWith).toBe(madeWith);
    expect(() => filesFrom({ ...files, madeWith: "bad" })).toThrow();
    expect(() => filesFrom({ ...files, repoFolder: "../bad", madeWith: "godot" })).toThrow();
    expect(connectHostsFrom(" A.test:99 \n\nb.example")).toEqual({ hosts: ["a.test:99", "b.example"] });
    for (const bad of ["bad", "a.b\nA.B", "https://x.test", "a-.test", "a.b\nb.c\nc.d\nd.e\ne.f\nf.g"])
      expect(connectHostsFrom(bad)).toEqual({ problem: "Write each website like api.example.com. Five at most." });
  });

  it("keeps English and gamepad, and clears servers together with online", () => {
    const online = { playerModes: ["online"], playsOffline: false };
    expect(() => factsFrom(online)).toThrow("Choose at least one.");
    expect(() => factsFrom({ ...online, serverAreas: ["anywhere", "africa"] })).toThrow("Not both.");
    for (const area of serverAreas) expect(factsFrom({ ...online, serverAreas: [area] }).serverAreas).toEqual([area]);
    expect(Object.keys(languageNames("en"))).toHaveLength(20);
    expect(languageNames("en")).toMatchObject({ de: "German", "pt-BR": "Portuguese (Brazil)" });
    expect(languageNames("fr")).toMatchObject({ de: "Allemand", en: "Anglais" });
    expect(serverAreas).toEqual(Object.keys(areas));
    expect(serverAreas).toHaveLength(13);
    const facts = { playerModes: ["alone"], serverAreas: ["africa"], languages: ["zh-Hant", "en"], playsOffline: true };
    expect(factsFrom(facts)).toMatchObject({
      controls: ["gamepad"],
      languages: ["en", "zh-Hant"],
      serverAreas: [],
      playsOn: "computer_only",
    });
    expect(playsOnFromControls(["touch"])).toBe("phone_and_computer");
    for (const bad of [
      { playerModes: [] },
      { languages: ["xyz"] },
      { goodToKnow: ["unknown"] },
      { controls: ["mouse"] },
      { playsOffline: "no" },
    ])
      expect(() => factsFrom({ ...facts, ...bad })).toThrow();
  });
});

it("splits one to three distinct chips between the two fixed homes", () => {
  expect(kinds.genres).toHaveLength(8);
  expect(kinds.moods).toHaveLength(7);
  expect(kindsFrom(["cute", "jumping", "hard"])).toEqual({ genres: ["jumping"], moods: ["cute", "hard"] });
  for (const bad of [[], ["cute", "cute"], ["bad"], ["cute", "cozy", "story", "cards"]])
    expect(() => kindsFrom(bad)).toThrow();
});

it("uses the highest content floor, lists player warnings in order, and writes marks only at 18", () => {
  const floors = {
    age_3: [{}, { fighting: "cartoon" }, { scary: "little" }],
    age_12: [{ fighting: "realistic" }, { language: "mild" }, { drugs: "drinking" }, { jokes: "some" }],
    age_16: [
      { fighting: "blood" },
      { scary: "very" },
      { language: "strong" },
      { drugs: "drugs" },
      { nudity: "nudity" },
      { gambling: "play" },
      { lootBoxes: "yes" },
    ],
    age_18: [{ nudity: "sex_or_nudity" }],
    refused: [{ nudity: "explicit" }, { gambling: "real" }],
  } as const;
  for (const age of Object.keys(floors) as (keyof typeof floors)[])
    for (const choice of floors[age]) expect(ageFrom({ ...none, ...choice })).toBe(age);
  const answers = { ...none, fighting: "blood", drugs: "drugs", jokes: "some" } as const;
  expect(contentFrom(answers)).toMatchObject({ ageRating: "age_16", contentMarks: [] });
  expect(contentMarks("age_18", none)).toEqual(["none"]);
  expect(contentLine(answers, "Loud")).toBe("16+ · With blood · Drugs · Some · Loud");
  expect(() => contentFrom({ ...answers, nudity: "explicit" })).toThrow("show sex in detail");
  expect(() => contentFrom({ ...answers, gambling: "real" })).toThrow("real-money gambling");
  expect(() => contentFrom({ ...none, jokes: "constructor" })).toThrow();
  expect(() => contentFrom(none, "x".repeat(101))).toThrow();
  expect(contentFrom(none, "🌲".repeat(100)).ageRating).toBe("age_3");
});

it("accepts Central times from one hour to one calendar year, including daylight saving", () => {
  expect(releaseAt(null, clock)).toBeNull();
  expect(releaseAt("2026-12-18T13:00", clock)).toEqual(new Date("2026-12-18T19:00Z"));
  expect(releaseAt("2027-12-18T12:00", clock)).toEqual(new Date("2027-12-18T18:00Z"));
  expect(releaseAt("2027-06-01T12:00", clock)).toEqual(new Date("2027-06-01T17:00Z"));
  for (const bad of ["2026-12-18T12:59", "2027-12-18T12:01", "2027-03-14T02:30", "2027-02-29T12:00", ""])
    expect(() => releaseAt(bad, clock)).toThrow();
});

it("previews changes by part without touching the live answers", () => {
  const held = {
    ...clearedHeld,
    heldAgeRating: "age_16" as const,
    heldAnswers: { one_line: "Hop", about: "", release: null },
  };
  expect(mergedAnswers(held)).toEqual({
    about: "",
    oneLine: "Hop",
    releasedAt: null,
    ageRating: "age_16",
    contentMarks: [],
  });
  expect(withoutHeld(held, "about").heldAnswers).toEqual({ one_line: "Hop", release: null });
  expect(held.heldAnswers.about).toBe("");
});

it("rejects malformed game addresses before a lookup or lock can reach Postgres", async () => {
  const games = gamesRepository();
  const missing = { status: 404, message: "We can't find that game." };
  for (const slug of ["bad--slug", "bad%00slug", "bad\0slug"]) {
    await expect(ownGameOr404(games, slug, "me")).rejects.toMatchObject(missing);
    await expect(games.locked(slug, "me", async () => {})).rejects.toMatchObject(missing);
  }
});

it("gives the same 404 for lost, discarded and other makers' games", async () => {
  for (const game of [null, { state: "live", makerUserId: "other" }, { state: "thrown_away", makerUserId: "me" }])
    await expect(ownGameOr404({ gameForMaker: async () => game }, "test", "me")).rejects.toMatchObject({
      status: 404,
      message: "We can't find that game.",
    });
});

it("offers a fresh version for files, a resend after fixes and direct restoration only when unchanged", () => {
  const game = { hasPending: false, sentBackLast: true, pullProblem: null, toFix: [] };
  expect(liveSendOf(game)).toBe("again");
  expect(liveSendOf({ ...game, toFix: [{ part: "files" }] })).toBe("new_version");
  expect(liveSendOf({ ...game, toFix: [{ part: "name" }] })).toBe("none");
  const off = { state: "taken_off", livePullId: "live", changedAt: null };
  expect(canPutBack(off)).toBe(true);
  expect(canPutBack({ ...off, changedAt: new Date(0) })).toBe(false);
});

it("test plays the waiting copy first, and never a removed game", () => {
  const game = { state: "live", pendingPullId: "next", livePullId: "old", newestPullId: "latest" };
  expect(testPlayPullId(game)).toBe("next");
  expect(testPlayPullId({ state: "waiting", pendingPullId: "p1", livePullId: "p1", newestPullId: "p1" })).toBe("p1");
  expect(testPlayPullId({ ...game, pendingPullId: null })).toBe("old");
  expect(testPlayPullId({ ...game, pendingPullId: null, state: "draft" })).toBe("latest");
  for (const state of ["taken_down", "taken_off", "thrown_away"]) expect(testPlayPullId({ ...game, state })).toBeNull();
});

it("records only version 4 and does not accept version 3", async () => {
  const versions = new Set(["3"]);
  const store = {
    agreed: async (_: string, version: string) => versions.has(version),
    record: async (_: string, version: string) => {
      versions.add(version);
    },
  };
  expect(await hasAgreed(store, "me")).toBe(false);
  await recordAgreement(store, clock, "me");
  expect(await hasAgreed(store, "me")).toBe(true);
  expect([...versions]).toEqual(["3", "4"]);
});
