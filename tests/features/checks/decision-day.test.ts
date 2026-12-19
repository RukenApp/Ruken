import { expect, it } from "bun:test";
import { lapsed } from "../../../src/features/checks/decision-day.ts";

it("frees a seat as soon as the game stops waiting, changes pull or is edited", () => {
  const at = new Date("2026-11-20T16:00:00Z");
  const review = { pullId: "first", decidedAt: at };
  const game = { state: "waiting", pendingSince: at, pendingPullId: "first", changedAt: null } as const;
  expect(lapsed(review, game)).toBe(false);
  expect(lapsed(review, { ...game, changedAt: at })).toBe(false);
  expect(lapsed(review, { ...game, changedAt: new Date(+at + 1) })).toBe(true);
  expect(lapsed(review, { ...game, pendingPullId: "second" })).toBe(true);
  expect(lapsed(review, { ...game, pendingSince: null })).toBe(true);
  expect(lapsed(review, { ...game, state: "thrown_away" })).toBe(true);
});
