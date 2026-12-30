import { expect, it } from "bun:test";
import { paidHow } from "../../../src/features/money/pay-page.ts";
import type { ShownWay } from "../../../src/features/money/store/ways.ts";

const bank = (addedAt: string, more: Partial<ShownWay> = {}): ShownWay => ({
  id: "bank-" + addedAt,
  kind: "bank",
  last4: "4410",
  network: null,
  addedAt: new Date(addedAt),
  refusedAt: null,
  confirmAskedAt: null,
  confirmedAt: null,
  ...more,
});
const wallet = (addedAt: string, more: Partial<ShownWay> = {}) =>
  bank(addedAt, { id: "wallet-" + addedAt, kind: "usdc", last4: "eAed", network: "Base", ...more });
const done = { under18: false, check: "passed", tax: "done" } as const,
  pay = (on: string, kind: "bank" | "usdc", last4 = kind === "bank" ? "4410" : "eAed") => ({
    cents: 35_304,
    on,
    way: { kind, last4 },
  }),
  at = (time: string) => new Date(time);

it("shows someone who has added nothing where to start", () => {
  expect(paidHow([], { ...done, check: "none", tax: "none" }, at("2026-12-12T18:00:00Z"), null)).toEqual({
    state: "no-way",
    check: "none",
    tax: "none",
    bank: null,
    wallet: null,
    now: null,
    next: null,
    set: null,
  });
});

it("names the next pay and the newest bank and wallet, and pays the newest of all", () => {
  const ways = [
    wallet("2026-12-02T12:00:00Z"),
    bank("2026-11-02T12:00:00Z", { last4: "0912", refusedAt: at("2026-11-16T12:00:00Z") }),
    bank("2026-10-02T12:00:00Z"),
  ];
  expect(paidHow(ways, done, at("2026-12-03T18:00:00Z"), pay("2026-12-15", "usdc"))).toMatchObject({
    state: "ready",
    now: "usdc",
    wallet: { last4: "eAed", refused: false },
    bank: { way: "bank-2026-11-02T12:00:00Z", last4: "0912", refused: true },
    next: { day: "2026-12-15", kind: "usdc", last4: "eAed", cents: 35_304 },
    set: null,
  });
});

it("says a payday is already set from the 10th until it is over, and with which way", () => {
  const before = bank("2026-11-20T12:00:00Z"),
    after = wallet("2026-12-11T12:00:00Z"),
    set = { day: "2026-12-15", kind: "bank", last4: "4410", from: "2027-01-15" } as const;
  // The 10th begins in Chicago at 06:00 in UTC.
  expect(paidHow([before], done, at("2026-12-10T05:59:59Z"), pay("2026-12-15", "bank")).set).toBeNull();
  expect(paidHow([before], done, at("2026-12-10T06:00:00Z"), pay("2026-12-15", "bank")).set).toEqual(set);
  // A change since then waits, so this payday still goes to the bank.
  expect(paidHow([after, before], done, at("2026-12-12T12:00:00Z"), pay("2026-12-15", "bank"))).toMatchObject({
    now: "usdc",
    set,
    next: { day: "2026-12-15", kind: "bank" },
  });
  expect(paidHow([after, before], done, at("2026-12-16T18:00:00Z"), pay("2027-01-15", "usdc"))).toMatchObject({
    set: null,
    next: { day: "2027-01-15", kind: "usdc" },
  });
});

it("calls no payday set for someone who is paid on the next one, and names no day while none is sure", () => {
  const ways = [bank("2026-11-20T12:00:00Z")],
    now = at("2026-12-12T12:00:00Z");
  expect(paidHow(ways, done, now, pay("2027-01-15", "bank"))).toMatchObject({ set: null, next: { day: "2027-01-15" } });
  // Nothing is owed, a statement is late or payday is paused, so nobody can say that this day pays them.
  expect(paidHow(ways, done, now, null)).toMatchObject({ state: "ready", now: "bank", set: null, next: null });
});

it("calls no payday set that would pay nothing", () => {
  const ways = [bank("2026-11-20T12:00:00Z")],
    now = at("2026-12-12T12:00:00Z");
  expect(
    [
      paidHow(ways, { ...done, check: "waiting" }, now, null),
      paidHow(ways, { ...done, tax: "none" }, now, null),
      paidHow([bank("2026-12-11T12:00:00Z")], done, now, null),
    ].map(({ state, set }) => [state, set]),
  ).toEqual([
    ["checking", null],
    ["tax", null],
    ["ready", null],
  ]);
});

it("promises someone under 18 no payday, whatever else is right", () => {
  // The second time is after the 10th, when everyone else's payday is set.
  for (const time of ["2026-12-03T18:00:00Z", "2026-12-12T12:00:00Z"])
    expect(paidHow([bank("2026-11-20T12:00:00Z")], { ...done, under18: true }, at(time), null)).toMatchObject({
      state: "under-18",
      now: "bank",
      bank: { last4: "4410" },
      next: null,
      set: null,
    });
});
