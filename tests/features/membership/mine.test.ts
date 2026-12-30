import { expect, it } from "bun:test";
import { mineOf, writtenBy, type Own } from "../../../src/features/membership/mine.ts";

const now = new Date("2026-12-18T00:00:00Z"),
  later = new Date("2027-01-11T00:00:00Z");
const row: Own = {
  state: "active",
  currentPeriodEnd: later,
  pastDueSince: null,
  user: { membershipCharges: [], membershipRefunds: [] },
};
const charge = { id: "one", cents: 999, periodStart: now, periodEnd: later, refundIntent: null, membershipRefunds: [] };
const paid = (...membershipCharges: Own["user"]["membershipCharges"]): Own => ({
  ...row,
  user: { membershipCharges, membershipRefunds: [] },
});

it("a membership with no payment kept shows no price", () => {
  expect(mineOf(row, +now, true)).toEqual({
    state: "paid",
    cents: 0,
    until: later.toISOString(),
    renews: true,
    back: 0,
  });
});

it("a free membership is never told a day or a price", () => {
  // A free one keeps the day it began as its period end.
  expect(mineOf({ ...row, isBetaFree: true, currentPeriodEnd: now }, +later, true)).toEqual({ state: "free" });
});

it("a refund that started and has no answer is said, whether they cancelled or not, and one of an older payment is not", () => {
  const started = { ...charge, refundIntent: { id: "try" } },
    until = later.toISOString();
  expect(mineOf(paid(started), +now, true)).toEqual({
    state: "paid",
    cents: 999,
    until,
    renews: true,
    back: 999,
    started: true,
  });
  expect(mineOf({ ...paid(started), state: "canceling" }, +now, true)).toEqual({
    state: "canceling",
    until,
    started: true,
  });
  const old = { ...started, id: "old", periodStart: new Date(+now - 864e5), periodEnd: now };
  expect(mineOf(paid(charge, old), +now, true)).toEqual({ state: "paid", cents: 999, until, renews: true, back: 0 });
});

it("money back for one of two payments for the same days leaves them a member, unless the other went back too", () => {
  const other = { ...charge, id: "other" };
  expect(mineOf(paid(charge, other), +now, true)).toMatchObject({ back: 999, stays: true });
  expect(mineOf(paid(charge, { ...other, membershipRefunds: [{ id: "gone" }] }), +now, true)).not.toHaveProperty(
    "stays",
  );
  expect(mineOf(paid(charge, { ...other, periodEnd: now }), +now, true)).not.toHaveProperty("stays");
});

it("a press writes nothing where there is nothing to change", () => {
  for (const state of ["active", "past_due", "ended"] as const)
    expect(writtenBy("keep", { ...row, state }, now)).toBeNull();
  for (const state of ["canceling", "ended"] as const) expect(writtenBy("cancel", { ...row, state }, now)).toBeNull();
  for (const press of ["cancel", "keep"] as const)
    expect(writtenBy(press, { ...row, state: "canceling" }, later)).toBeNull();
});
