import { expect, it } from "bun:test";
import { lookOf, NO_LOOK } from "../../../src/features/playtest/look.ts";
import { mayPlay, type PlayGame } from "../../../src/features/play/may-play.ts";

it("the maker sees no ask and turning asking off keeps answers visible", () => {
  expect(lookOf(null, { asking: true, isMaker: true })).toEqual(NO_LOOK);
  for (const state of ["asked", "declined", "in"] as const)
    expect(lookOf({ state, takenBackAt: null }, { asking: false, isMaker: false })).toEqual({
      badge: false,
      action: state === "in" ? "play" : state,
    });
});

it("playtest precedes membership, follows own, staff and free, and never bypasses age checks", () => {
  const game: PlayGame = {
    id: "game",
    publicId: "test",
    state: "live",
    livePullId: "pull",
    releasedAt: new Date("2030-01-01"),
    makerUserId: "maker",
    ageRating: "age_16",
    freeToPlay: false,
    connectHosts: [],
  };
  const viewer = {
    userId: "tester",
    ageBand: "under18",
    isPlaytester: true,
    isStaff: false,
    isMember: true,
    ageVerified: false,
  } as const;
  const now = new Date("2026-12-18");
  expect(mayPlay(game, viewer, now)).toMatchObject({ basis: "playtest" });
  expect(mayPlay(game, { ...viewer, isMember: false }, now)).toMatchObject({ basis: "playtest" });
  expect(mayPlay(game, { ...viewer, isPlaytester: false }, now)).toEqual({ refused: "not-out" });
  expect(mayPlay(game, { ...viewer, userId: "maker" }, now)).toMatchObject({ basis: "own_game" });
  expect(mayPlay(game, { ...viewer, isStaff: true }, now)).toMatchObject({ basis: "staff" });
  expect(mayPlay({ ...game, freeToPlay: true }, viewer, now)).toMatchObject({ basis: "free_game" });
  expect(mayPlay(game, { ...viewer, ageBand: "under16" }, now)).toEqual({ refused: "missing" });
  expect(mayPlay({ ...game, ageRating: "age_18" }, viewer, now)).toEqual({ refused: "missing" });
  expect(mayPlay({ ...game, ageRating: "age_18" }, { ...viewer, ageBand: "adult" }, now)).toEqual({
    refused: "age-check",
  });
});
