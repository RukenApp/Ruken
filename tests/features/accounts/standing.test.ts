import { expect, it } from "bun:test";
import {
  daysAfter,
  fadesAfter,
  nextStep,
  saidReason,
  STEP_REASONS,
  STRIKE_REASONS,
  strikeState,
} from "../../../src/features/accounts/standing.ts";

const given = new Date("2026-12-22T10:00:00Z"),
  later = (days: number) => daysAfter(given, days);
const strike = (at = given, liftedAt: Date | null = null) => ({ fadesAt: fadesAfter(at), liftedAt });

it("goes from a warning to 7 days, 30 days and gone for good", () => {
  const steps = [0, 1, 2, 3, 4].map(count =>
    nextStep(
      Array.from({ length: count }, () => strike()),
      later(1),
    ),
  );
  expect(steps).toEqual(["warning", "seven", "thirty", "forGood", "forGood"]);
});

it("counts no strike that faded or was lifted", () => {
  const strikes = [strike(), strike(later(100)), strike(later(1), later(2))];
  expect(nextStep(strikes, later(101))).toBe("thirty");
  // The first one fades at the same moment a year on, and not a moment before.
  const fades = fadesAfter(given);
  expect(fades.toISOString()).toBe("2027-12-22T10:00:00.000Z");
  expect(nextStep(strikes, new Date(fades.getTime() - 1))).toBe("thirty");
  expect(nextStep(strikes, fades)).toBe("seven");
  expect(strikes.map(one => strikeState(one, fades))).toEqual(["faded", "counts", "lifted"]);
});

it("gives no strike for the three reasons that go straight to gone for good", () => {
  expect(STRIKE_REASONS.filter(reason => !STEP_REASONS.includes(reason))).toEqual(["child_safety", "fraud", "threats"]);
});

it("never says out loud that an account was suspended for harming a child", () => {
  expect(saidReason("child_safety")).toBe("other");
  for (const reason of STRIKE_REASONS.filter(reason => reason !== "child_safety"))
    expect(saidReason(reason)).toBe(reason);
});
