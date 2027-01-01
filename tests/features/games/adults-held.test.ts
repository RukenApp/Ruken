import { expect, it } from "bun:test";
import { visibleAges } from "../../../src/features/games/page.ts";
import { mayPlay, type PlayGame, type PlayViewer } from "../../../src/features/play/may-play.ts";
import { answering } from "../../../src/lib/server/answering.ts";

// 18+ games are held back on ruken.io until a lawyer has read how the face check asks first.
const held = <T>(work: () => T) => answering({ language: "en", hides: new Set(["adults" as const]) }, work);
const game = {
  id: "g",
  publicId: "p",
  state: "live",
  releasedAt: null,
  testPullId: "new",
  livePullId: "live",
  connectHosts: [],
  ageRating: "age_18",
  freeToPlay: true,
  makerUserId: "maker",
} satisfies PlayGame;
const grown: PlayViewer = { userId: "ana", isStaff: false, isMember: true, ageBand: "adult", ageVerified: true };

it("shows 18+ games to nobody while they are held back, and to grown-ups when they aren't", () => {
  expect(visibleAges({ ageBand: "adult" })).toContain("age_18");
  expect(held(() => visibleAges({ ageBand: "adult" }))).toEqual(["age_3", "age_7", "age_12", "age_16"]);
});

it("opens a held 18+ game for its maker alone, and asks nobody for their face", () => {
  const unchecked = { ...grown, ageVerified: false };
  expect(mayPlay(game, unchecked)).toEqual({ refused: "age-check" });
  for (const viewer of [
    grown,
    unchecked,
    { ...unchecked, isStaff: true },
    { ...grown, isPlaytester: true, tries: true },
  ])
    expect(held(() => mayPlay(game, viewer))).toEqual({ refused: "missing" });
  expect(held(() => mayPlay(game, { ...unchecked, userId: "maker" }))).toMatchObject({ basis: "own_game" });
  // A younger game is as it was.
  expect(held(() => mayPlay({ ...game, ageRating: "age_16" }, unchecked))).toMatchObject({ basis: "free_game" });
});
