import { expect, it } from "bun:test";
import { mineOf, writtenBy, type Own } from "../../../src/features/membership/mine.ts";

const now = new Date("2026-12-18T00:00:00Z"), later = new Date("2027-01-11T00:00:00Z");
const row: Own = { state: "active", currentPeriodEnd: later, pastDueSince: null, user: { membershipCharges: [], membershipRefunds: [], _count: { membershipCharges: 0 } } };

it("a membership with no payment kept shows no price", () => {
  expect(mineOf(row, +now, true)).toEqual({ state: "paid", cents: 0, until: later.toISOString(), renews: true, back: 0 });
});

it("a free membership is never told a day or a price", () => {
  // A free one keeps the day it began as its period end.
  expect(mineOf({ ...row, isBetaFree: true, currentPeriodEnd: now }, +later, true)).toEqual({ state: "free" });
});

it("a press writes nothing where there is nothing to change", () => {
  for (const state of ["active", "past_due", "ended"] as const) expect(writtenBy("keep", { ...row, state }, now)).toBeNull();
  for (const state of ["canceling", "ended"] as const) expect(writtenBy("cancel", { ...row, state }, now)).toBeNull();
  for (const press of ["cancel", "keep"] as const) expect(writtenBy(press, { ...row, state: "canceling" }, later)).toBeNull();
});
